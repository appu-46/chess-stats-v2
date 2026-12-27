import { useEffect, useState } from 'react'
import { useController, useForm } from 'react-hook-form'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { TbTrophy } from 'react-icons/tb'
import { FcGoogle } from 'react-icons/fc'
import {
  IconChartLine,
  IconChessKnight,
  IconHeart,
  IconListDetails,
} from '@tabler/icons-react'
import styled from 'styled-components'
import ErrorMessage from '../ui/ErrorMessage'
import { signInWithGoogle } from '../services/OAuth'
import useGoogleUser from '../hooks/useGoogleUser'
import useUpdateChessUsername from '../hooks/useUpdateChessUsername'
import useGetUser from '../hooks/useGetUser'
import useFamousPlayers from '../hooks/useFamousPlayers'
import Header, { StyledHeader } from '../components/Header'
import PlayerSearchBar from '../ui/PlayerSearchBar'
import AnalyseButton from '../ui/AnalyseButton'
import RecapButton from '../ui/RecapButton'
import { recapSeasonYear } from '../helpers/recap'
import {
  DEFAULT_PLATFORM,
  parsePlatform,
  platformSearch,
} from '../helpers/platform'
import type { Platform } from '../helpers/platform'
import type { Icon as TablerIcon } from '@tabler/icons-react'

// ── Layout ──────────────────────────────────────────────────────────

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2.5rem;
  width: 100%;
  max-width: 56rem;
  margin: 0 auto;
  padding: 0 1rem 2rem;

  @media (max-width: 768px) {
    gap: 2rem;
    padding: 0 0 2rem;
  }
`

const Hero = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  width: 100%;
  text-align: center;
`

const Subtitle = styled.p`
  max-width: 34rem;
  margin: 0;
  font-size: 1.05rem;
  line-height: 1.6;
  opacity: 0.75;
`

export const Panel = styled.div`
  width: 100%;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);

  [data-mantine-color-scheme='light'] & {
    background: rgba(255, 255, 255, 0.55);
    border: 1px solid rgba(0, 0, 0, 0.08);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  }
`

// ── Search ──────────────────────────────────────────────────────────

// The original gradient ring: a 2px gradient frame around an opaque panel.
const SearchRing = styled.div`
  width: 100%;
  padding: 2px;
  border-radius: 18px;
  background: linear-gradient(
    135deg,
    #34a37e 0%,
    #6ee7b7 40%,
    white 65%,
    #99f6e4 100%
  );
`

const SearchPanel = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
  padding: 2.25rem 2.5rem 2rem;
  border-radius: 16px;
  background: radial-gradient(110% 110% at 50% 10%, #0c2018 0%, #04120c 100%);

  [data-mantine-color-scheme='light'] & {
    background: radial-gradient(110% 110% at 50% 10%, #dcefe6 0%, #f1faf6 100%);
  }

  @media (max-width: 768px) {
    padding: 1.5rem 1.1rem;
  }
`

const SearchHeading = styled.h2`
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  text-align: center;

  @media (max-width: 768px) {
    font-size: 1.4rem;
  }
`

const QuickStart = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 0.85rem;
`

const QuickLabel = styled.span`
  opacity: 0.7;
`

const Chip = styled.button`
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  border: 1px solid var(--brand-border);
  background: transparent;
  color: inherit;
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  opacity: 0.85;

  &:hover,
  &:focus-visible {
    opacity: 1;
    background: light-dark(rgba(20, 83, 45, 0.08), rgba(187, 247, 208, 0.08));
  }

  small {
    opacity: 0.6;
  }
`

// A styled wrapper rather than styled(Link), which would lose the
// router's typing of `search`.
const BrowseLink = styled.span`
  margin-top: -0.4rem;
  font-size: 0.85rem;

  a {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: light-dark(var(--brand), var(--brand-soft));
    font-weight: 600;
    text-decoration: none;
  }

  a:hover,
  a:focus-visible {
    text-decoration: underline;
  }
`

const SignInLine = styled.p`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin: 0;
  font-size: 0.9rem;

  & > span {
    opacity: 0.75;
  }
`

const GoogleButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.06);
  color: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: rgba(255, 255, 255, 0.12);
  }

  [data-mantine-color-scheme='light'] & {
    border-color: rgba(0, 0, 0, 0.15);
    background: #fff;
  }
`

const Welcome = styled.p`
  margin: 0;
  font-size: 0.95rem;

  strong {
    color: var(--brand-soft);
  }

  [data-mantine-color-scheme='light'] & strong {
    color: var(--brand);
  }
`

// ── Features ────────────────────────────────────────────────────────

export const FeatureGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  width: 100%;

  @media (max-width: 768px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const FeatureCard = styled(Panel)`
  display: flex;
  gap: 0.9rem;
  padding: 1.1rem 1.2rem;
  text-align: left;

  /* && outranks the global "* { transition: ... !important }" theme rule,
     which would otherwise drop the lift's transition. */
  && {
    transition:
      transform 0.2s ease,
      background-color 0.2s ease,
      border-color 0.2s ease !important;
  }

  &:hover {
    transform: translateY(-2px);
    background: rgba(255, 255, 255, 0.06);
    border-color: rgba(187, 247, 208, 0.3);
  }

  [data-mantine-color-scheme='light'] &:hover {
    background: rgba(255, 255, 255, 0.85);
    border-color: rgba(20, 83, 45, 0.3);
  }
`

export const FeatureIcon = styled.span<{ $bg: string; $fg: string }>`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 10px;
  color: ${({ $fg }) => $fg};
  background: ${({ $bg }) => $bg};
`

export const FeatureTitle = styled.h3`
  margin: 0 0 0.25rem;
  font-size: 0.98rem;
  font-weight: 600;
`

export const FeatureDesc = styled.p`
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.5;
  opacity: 0.75;
`

// The original feature colours (indigo, purple, green), plus pink for the
// fourth card.
const FEATURES: Array<{
  icon: TablerIcon
  title: string
  desc: string
  bg: string
  fg: string
}> = [
  {
    icon: IconChartLine,
    bg: '#3b3f8c',
    fg: '#818cf8',
    title: 'Rating over time',
    desc: 'Every time control on one chart, from the last week to all time, with a day-by-day breakdown.',
  },
  {
    icon: IconChessKnight,
    bg: '#5b2d6e',
    fg: '#c084fc',
    title: 'Openings & streaks',
    desc: 'Your best and worst openings with each colour, win streaks and how you bounce back after a loss.',
  },
  {
    icon: IconListDetails,
    bg: '#1e4d3b',
    fg: '#34d399',
    title: 'Match history',
    desc: 'Any day’s games with opponents, openings and how each one ended, linked to the original game.',
  },
  {
    icon: IconHeart,
    bg: '#6b2340',
    fg: '#f472b6',
    title: 'Tracked players',
    desc: 'Follow friends, rivals and favourite streamers across Chess.com and Lichess in one list.',
  },
]

// How many of the famous players the "Try:" line shows, so it stays a
// line or two on a phone.
const TRY_COUNT = 5

type Inputs = { username: string }

function Login() {
  const navigate = useNavigate()
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Inputs>({ defaultValues: { username: '' } })
  const { field: usernameField } = useController({
    name: 'username',
    control,
    rules: { required: true, validate: (v) => !!v.trim() },
  })
  const { data: googleUser } = useGoogleUser()
  const { data: dbUser } = useGetUser(googleUser?.sub)
  const { mutateAsync } = useUpdateChessUsername()
  const { changeUsername } = useSearch({ from: '/' })
  const famous = useFamousPlayers()

  const firstName: string | undefined = googleUser?.given_name
  const savedPlatform = parsePlatform(dbUser?.chessPlatform)
  const [platform, setPlatform] = useState<Platform>(DEFAULT_PLATFORM)

  // Start on whichever platform the signed-in user last saved.
  useEffect(() => {
    if (dbUser?.chessPlatform) setPlatform(savedPlatform)
  }, [dbUser?.chessPlatform])

  // Signed-in users with a saved username go straight to their profile,
  // unless they came here to change it.
  useEffect(() => {
    if (dbUser?.chessUserId && !changeUsername) {
      navigate({
        to: '/profile/$username',
        params: { username: dbUser.chessUserId },
        search: platformSearch(savedPlatform),
      })
    }
  }, [dbUser?.chessUserId, changeUsername])

  function openPlayer(username: string, playerPlatform: Platform) {
    navigate({
      to: '/profile/$username',
      params: { username },
      search: platformSearch(playerPlatform),
    })
  }

  async function onSubmit(data: Inputs) {
    const username = data.username.trim()
    if (googleUser) {
      await mutateAsync({
        sub: googleUser.sub,
        chessUsername: username,
        platform,
      })
    }
    openPlayer(username, platform)
  }

  const isChanging = !!googleUser && !!changeUsername

  return (
    <PageWrapper>
      <Hero>
        <StyledHeader style={{ margin: 0 }}>
          <Header />
        </StyledHeader>
        <Subtitle>
          Ratings, openings and game history for any Chess.com or Lichess
          player, in one place.
        </Subtitle>
        {/* The recap from December to mid-January, then the analysis. */}
        {!isChanging &&
          (recapSeasonYear() !== null ? (
            <RecapButton username={usernameField.value} platform={platform} />
          ) : (
            <AnalyseButton />
          ))}
        {firstName && (
          <Welcome>
            Welcome back, <strong>{firstName}</strong> 👋
          </Welcome>
        )}
      </Hero>

      <SearchRing>
        <SearchPanel>
          <SearchHeading>
            {isChanging
              ? 'Change your saved username'
              : googleUser
                ? 'Your username'
                : 'Look up a player'}
          </SearchHeading>

          <PlayerSearchBar
            platform={platform}
            onPlatformChange={setPlatform}
            name={usernameField.name}
            value={usernameField.value}
            onChange={usernameField.onChange}
            onBlur={usernameField.onBlur}
            submitLabel={isChanging ? 'Save' : 'Analyze'}
            onSubmit={handleSubmit(onSubmit)}
          />

          {errors.username && <ErrorMessage message="Enter a username." />}

          {!isChanging && (
            <>
              <QuickStart>
                <QuickLabel>Try:</QuickLabel>
                {famous.slice(0, TRY_COUNT).map((player) => (
                  <Chip
                    key={`${player.platform}:${player.username}`}
                    type="button"
                    onClick={() => openPlayer(player.username, player.platform)}
                  >
                    {player.name}
                    {player.platform === 'lichess' && <small> · Lichess</small>}
                  </Chip>
                ))}
              </QuickStart>
              <BrowseLink>
                <Link to="/leaderboard" search={{}}>
                  <TbTrophy size={15} aria-hidden />
                  Or browse the top 100 players
                </Link>
              </BrowseLink>
            </>
          )}
        </SearchPanel>
      </SearchRing>

      {!googleUser && (
        <SignInLine>
          <span>Save your username and track players —</span>
          <GoogleButton type="button" onClick={signInWithGoogle}>
            <FcGoogle size={16} aria-hidden />
            Sign in with Google
          </GoogleButton>
        </SignInLine>
      )}

      <FeatureGrid>
        {FEATURES.map(({ icon: Icon, title, desc, bg, fg }) => (
          <FeatureCard key={title}>
            <FeatureIcon $bg={bg} $fg={fg}>
              <Icon size={19} stroke={1.7} aria-hidden />
            </FeatureIcon>
            <div>
              <FeatureTitle>{title}</FeatureTitle>
              <FeatureDesc>{desc}</FeatureDesc>
            </div>
          </FeatureCard>
        ))}
      </FeatureGrid>
    </PageWrapper>
  )
}

export default Login
