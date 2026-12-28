import { StrictMode, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import {
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
  stringifySearchWith,
  useLocation,
} from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider, createTheme } from '@mantine/core'

import './styles.css'
import App from './App.tsx'
import PageNotFound from './ui/PageNotFound.tsx'
import { CompactHeader } from './components/Header.tsx'
import Footer from './components/Footer.tsx'
import SideBar from './components/SideBar.tsx'
import { StyledAppLayout } from './ui/AppLayout.tsx'
import RecapBanner from './ui/RecapBanner.tsx'
import { recapYear } from './helpers/recap.ts'
import { GlobalStyle } from './styles/GlobalStyle.ts'
import { supabase } from './services/supabase.ts'
import { RouteError } from './ui/PageError.tsx'
import { validatePlatformSearch } from './helpers/platform.ts'
import { validateCompareSearch } from './helpers/compareSearch.ts'
import { validateLeaderboardSearch } from './helpers/leaderboardSearch.ts'
import { parseResult, pickFilters } from './helpers/gameFilters.ts'
import type { MantineColorsTuple } from '@mantine/core'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      // A missing player won't appear on a retry, so say so straight away;
      // other failures (a flaky network, a 5xx) get one more try.
      retry: (failureCount, error) =>
        !/not found/i.test(error.message) && failureCount < 1,
    },
  },
})

// Re-read the signed-in user whenever the session starts or ends (including
// in another tab). Deferred, as supabase-js warns against calling back into
// the client from inside this callback.
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
    setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ['googleUser'] })
      queryClient.invalidateQueries({ queryKey: ['user'] })
    }, 0)
  }
})

const SECTION_TITLES: Record<string, string> = {
  profile: 'Profile',
  dashboard: 'Dashboard',
  games: 'Games',
  favourites: 'Favorites',
  compare: 'Compare',
  leaderboard: 'Leaderboard',
  recap: 'Recap',
  analyse: 'Analyse',
}

const DEFAULT_DESCRIPTION =
  'Ratings over time, openings, streaks and game history for any Chess.com or Lichess player, plus head-to-head comparisons and the top 100 by country. Free, no sign-up.'

// Search results show this; index.html holds the default.
function sectionDescription(section: string, username: string) {
  const who = username || 'any player'
  switch (section) {
    case 'profile':
      return `${who}'s ratings, peak ratings, win, draw and loss record and recent games on Chess.com or Lichess. Free, no sign-up.`
    case 'dashboard':
      return `${who}'s rating over time, openings, streaks and results by colour.`
    case 'games':
      return `${who}'s games by month and day, with openings and results.`
    case 'compare':
      return 'Compare two Chess.com or Lichess players: ratings, records and rating history side by side.'
    case 'recap':
      return username
        ? `${username}'s year in chess: games played, win rate, biggest day, longest streak and rating journey, as story cards to share.`
        : 'Your year in chess on Chess.com or Lichess: games played, win rate, biggest day, longest streak and rating journey. Free, no sign-up.'
    case 'analyse':
      return "Free chess game analysis with Stockfish: paste a PGN or open a .pgn file to find the blunders, the best moves and each player's accuracy. No sign-up, no daily limit."
    case 'leaderboard':
      return 'The top 100 players on Chess.com and Lichess in every time control, by country and title.'
    default:
      return DEFAULT_DESCRIPTION
  }
}

function usePageTitle(pathname: string) {
  useEffect(() => {
    const [, section = '', param] = pathname.split('/')
    const label = section ? SECTION_TITLES[section] : undefined

    // /favourites/$sub carries a route id, not a username — skip it.
    const username =
      param && section !== 'favourites' ? decodeURIComponent(param) : ''

    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', sectionDescription(section, username))

    if (!label) {
      document.title = 'Chess Stats: free stats for Chess.com and Lichess'
      return
    }

    // The recap's front page is meant to come up in searches for a chess
    // year in review, so its title says so (as the link preview's does).
    if (section === 'recap' && !username) {
      document.title = `Chess Recap ${recapYear()}: your year on Chess.com and Lichess · Chess Stats`
      return
    }

    // So is the Analyse page, for free game analysis.
    if (section === 'analyse') {
      document.title =
        'Free Chess Game Analysis with Stockfish, no sign-up · Chess Stats'
      return
    }

    document.title = username
      ? `${username} · ${label} · Chess Stats`
      : `${label} · Chess Stats`
  }, [pathname])
}

const rootRoute = createRootRoute({
  component: () => {
    const { pathname } = useLocation()
    usePageTitle(pathname)

    return (
      <>
        <StyledAppLayout>
          <CompactHeader showBrand={pathname !== '/'} />
          <SideBar />
          <main style={{ padding: '1.25rem 0 0 1rem' }}>
            <Outlet />
          </main>
          <Footer />
          <RecapBanner />
          <TanStackRouterDevtools />
        </StyledAppLayout>
      </>
    )
  },
  notFoundComponent: PageNotFound,
})

// Search value as a string, whether the URL held 2026, "2026" (older,
// quoted links) or nothing.
function searchString(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  return String(value)
}

// Months and days are kept zero-padded ("09"), as the APIs and day keys use.
function searchPadded(value: unknown): string | undefined {
  const text = searchString(value)
  return text?.padStart(2, '0')
}

// The home page ships in the main bundle; every other page (and the chart
// code only they use) is its own chunk, fetched when first visited, or on
// hovering a link to it (defaultPreload: 'intent').
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: App,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      changeUsername: search.changeUsername as boolean | undefined,
    }
  },
})

// The stats used to have a page of their own; they're on the profile now.
const statRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stats/$username',
  validateSearch: validatePlatformSearch,
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/profile/$username', params, search, replace: true })
  },
})

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile/$username',
  component: lazyRouteComponent(() => import('./pages/Profile.tsx')),
  validateSearch: validatePlatformSearch,
})

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard/$username',
  component: lazyRouteComponent(() => import('./pages/DashBoard.tsx')),
  validateSearch: (search: Record<string, unknown>) => {
    return {
      range: searchString(search.range) || '30D',
      year: searchString(search.year),
      month: searchPadded(search.month),
      ...validatePlatformSearch(search),
    }
  },
})

const gamesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/games/$username',
  component: lazyRouteComponent(() => import('./pages/Games.tsx')),
  validateSearch: (search: Record<string, unknown>) => {
    return {
      year: searchString(search.year),
      month: searchPadded(search.month),
      // Set when opened from a day on the dashboard chart: the page then
      // lists that day's games (and can be reloaded or shared).
      day: searchPadded(search.day),
      // The one game of that day open in the viewer, by its site's id.
      // Left out when unset, so links to the page needn't mention it.
      ...(searchString(search.game)
        ? { game: searchString(search.game) }
        : ({} as { game?: string })),
      // Filters (helpers/gameFilters.ts). With an opponent, opening or
      // time control and no day, the page lists the whole year's matches.
      // Left out when unset, like `game`.
      ...pickFilters({
        result: parseResult(search.result),
        opponent: searchString(search.opponent),
        opening: searchString(search.opening),
        tc: searchString(search.tc),
      }),
      ...validatePlatformSearch(search),
    }
  },
})

// The recap's front page: whose year to show.
const recapHomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/recap',
  component: lazyRouteComponent(() => import('./pages/RecapHome.tsx')),
  validateSearch: validatePlatformSearch,
})

// A player's year in review. `year` defaults to the latest recap's.
const recapRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/recap/$username',
  component: lazyRouteComponent(() => import('./pages/Recap.tsx')),
  validateSearch: (search: Record<string, unknown>) => ({
    year: searchString(search.year),
    ...validatePlatformSearch(search),
  }),
})

const compareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compare',
  component: lazyRouteComponent(() => import('./pages/Compare.tsx')),
  validateSearch: validateCompareSearch,
})

const leaderboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/leaderboard',
  component: lazyRouteComponent(() => import('./pages/Leaderboard.tsx')),
  validateSearch: validateLeaderboardSearch,
})

// A game from anywhere (a pasted PGN or a .pgn file), replayed here and
// analysed here or sent on to Lichess.
const analyseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/analyse',
  component: lazyRouteComponent(() => import('./pages/Analyse.tsx')),
})

const favouritesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/favourites/$sub',
  component: lazyRouteComponent(() => import('./pages/Favorites.tsx')),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session)
      throw redirect({ to: '/', search: { changeUsername: false } })
  },
})

// Soft sage-mint scale (0 lightest → 9 darkest) used as the Mantine primary
// color, so focus rings, tooltips and other accents blend with the theme.
const mint: MantineColorsTuple = [
  '#e7f9f1',
  '#c6f0df',
  '#9ae6c8',
  '#6dd9b0',
  '#48cd9d',
  '#2fbd8b',
  '#2fa07d',
  '#278066',
  '#1f6a54',
  '#144d3d',
]

const theme = createTheme({
  colors: { mint },
  primaryColor: 'mint',
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  statRoute,
  profileRoute,
  dashboardRoute,
  gamesRoute,
  recapHomeRoute,
  recapRoute,
  compareRoute,
  leaderboardRoute,
  analyseRoute,
  favouritesRoute,
])

const router = createRouter({
  routeTree,
  // Without a parser argument, plain strings are written unquoted
  // (?year=2026 rather than ?year="2026"). Reading still JSON-parses, so
  // number-like values come back as numbers; validateSearch turns the ones
  // we keep as strings back with searchString.
  stringifySearch: stringifySearchWith(JSON.stringify),
  context: {},
  defaultPreload: 'intent',
  scrollRestoration: true,
  defaultStructuralSharing: true,
  defaultPreloadStaleTime: 0,
  // Anything that throws while rendering a page lands here instead of
  // blanking the app.
  defaultErrorComponent: RouteError,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

declare global {
  interface Window {
    goatcounter?: { count?: (vars: { path: string }) => void }
  }
}

// GoatCounter's script only sees the first page load, so count each move to
// a new page here. The first load has no fromLocation and is already counted.
router.subscribe('onResolved', ({ fromLocation, toLocation, pathChanged }) => {
  if (fromLocation && pathChanged)
    window.goatcounter?.count?.({ path: toLocation.pathname })
})

const rootElement = document.getElementById('app')
if (rootElement && !rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <StrictMode>
      <GlobalStyle />
      <QueryClientProvider client={queryClient}>
        <MantineProvider theme={theme} defaultColorScheme="dark">
          <RouterProvider router={router} />
        </MantineProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}
