import styled from 'styled-components'
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useRouter,
  useSearch,
} from '@tanstack/react-router'
import dayjs from 'dayjs'
import { Fragment, useEffect, useRef, useState } from 'react'

import { FaChevronDown, FaChevronLeft, FaChevronRight } from 'react-icons/fa6'
import { FaChartPie, FaGamepad } from 'react-icons/fa'
import { MdGames } from 'react-icons/md'
import { SiTarget } from 'react-icons/si'
import { FiArrowLeft } from 'react-icons/fi'
import { TbArrowDown, TbArrowUp, TbPlayerPlay, TbX } from 'react-icons/tb'
import { useMediaQuery } from '@mantine/hooks'
import { Modal } from '@mantine/core'
import useProfile from '../hooks/useProfile'
import usePlatform from '../hooks/usePlatform'
import { platformSearch } from '../helpers/platform'
import useArchiveMonths from '../hooks/useArchiveMonths'
import useGames from '../hooks/useGames'
import { brandModalStyles } from '../ui/modalStyles'
import ActivityCalendar from '../ui/ActivityCalendar'
import { monthsToLoad } from '../helpers/activityCalendar'
import { useProgressiveTransform } from '../hooks/useProgressiveTransform'
import Spinner from '../ui/Spinner'
import { headerControlStyles, listHeaderStyles } from '../ui/listHeaderStyles'
import { parseDayKey } from '../helpers/DateFormat'
import PageHeader from '../ui/PageHeader'
import {
  RESULT_COLORS,
  RESULT_LABELS,
  RatingChangeBadge,
  RatingGapBadge,
  ResultIcon,
  ResultPill,
  SideDot,
  UpsetTag,
  ratingGap,
} from '../ui/GameResult'
import { formatTimeControl, shortTermination } from '../helpers/gameFormat'
import PageError from '../ui/PageError'
import { gameId } from '../helpers/gameLink'
import GameViewerModal, { opensViewer } from '../ui/GameViewerModal'
import FilterMenu, { filterLabel } from '../ui/FilterMenu'
import useYearActivity from '../hooks/useYearActivity'
import {
  LIST_FILTERS,
  hasListFilter,
  matchesFilters,
  pickFilters,
} from '../helpers/gameFilters'
import type { FilterKind, GameFilters } from '../helpers/gameFilters'
import type { Result } from '../ui/GameResult'
import type { PlayerProfile } from '../helpers/normalizePlayer'
import type { TransformedGame } from '../helpers/transformGame'

// ─── Game list styled components ──────────────────────────────────────────────

// The result with how the game ended under it ("Win" over "Resignation").
const RowResultPill = styled(ResultPill)`
  justify-self: stretch;

  small {
    max-width: 100%;
    text-align: center;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  @media (max-width: 768px) {
    grid-area: result;
    padding: 0.25rem 0.3rem;
  }
`

const PageContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  max-width: 72rem;
  margin: 0 auto;
  padding: 0.5rem 1rem 1rem;

  @media (max-width: 768px) {
    padding: 0.5rem 0 1rem;
  }
`

// Styles the router <Link> inside it; styled(Link) would lose the route
// typing of its params and search.
const BackLink = styled.div`
  a {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
    color: inherit;
    text-decoration: none;
    opacity: 0.6;
  }

  a:hover,
  a:focus-visible {
    opacity: 1;
  }
`

const Summary = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 1.75rem;
`

// Icon badge beside a label-over-value stack, like the dashboard's cards.
const SummaryItem = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.65rem;

  /* Faint hairline between stats, centred in the gap. Hidden on phones,
     where the stats wrap and a divider could end up at a line end. */
  & + &::before {
    content: '';
    position: absolute;
    left: -0.875rem;
    top: 20%;
    bottom: 20%;
    width: 1px;
    background: rgba(255, 255, 255, 0.12);
  }

  [data-mantine-color-scheme='light'] & + &::before {
    background: rgba(0, 0, 0, 0.12);
  }

  @media (max-width: 768px) {
    & + &::before {
      display: none;
    }
  }
`

// Label and value centred on each other, so the short labels sit over the
// middle of wider values like "41.5 / 42".
const SummaryText = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
  text-align: center;
`

const SummaryIcon = styled.span<{ $accent: string }>`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 10px;
  color: ${({ $accent }) => $accent};
  background: color-mix(in srgb, ${({ $accent }) => $accent} 16%, transparent);
`

const SummaryLabel = styled.span`
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.68;
`

const SummaryValue = styled.span`
  font-size: 1.35rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`

// A little extra: the summary's numbers double as the result filter.
// Clicking 46 wins shows only the wins (again to show all); the games
// count shows all. They look like plain numbers until hovered.
const SummaryPick = styled.button<{ $color?: string; $dim: boolean }>`
  padding: 0 0.1rem;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font: inherit;
  cursor: pointer;
  opacity: ${({ $dim }) => ($dim ? 0.35 : 1)};

  && {
    color: ${({ $color }) => $color ?? 'inherit'};
  }

  &:hover {
    opacity: 1;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }

  &:focus-visible {
    outline: 2px solid var(--brand);
    outline-offset: 2px;
  }
`

// Above the table once filters are set: how many games they leave, a way
// to clear them, and (from a day) the same filters across the year.
const ListBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
  min-height: 2rem;
  font-size: 0.88rem;
`

const ListCount = styled.span`
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
`

const ClearFilters = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 2rem;
  padding: 0 0.4rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;

  &&& span {
    color: inherit;
  }

  &:hover {
    background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.06));
  }
`

const YearLink = styled.span`
  margin-left: auto;
  font-weight: 600;

  a {
    color: light-dark(var(--brand), var(--brand-soft));
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }
`

// Phones have no header row: the same filters sit above the cards.
const PhoneFilters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
`

const HeaderCell = styled.span`
  display: flex;
  align-items: center;
  min-width: 0;
`

const SortButton = styled.button<{ $active: boolean }>`
  ${headerControlStyles}
  margin-left: -0.6rem;

  svg {
    opacity: ${({ $active }) => ($active ? 1 : 0.45)};
  }

  &:hover svg {
    opacity: 1;
  }
`

// A day's games in a year list start under a heading with the day's
// tally. Sticks to the top of the list while its games scroll past.
const DayHeading = styled.div`
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  padding: 0.75rem 0.5rem 0.4rem;
  /* The page shows through the list now: the page's own green, frosted
     over the rows scrolling under it. */
  background: light-dark(rgba(225, 242, 234, 0.85), rgba(11, 27, 21, 0.85));
  backdrop-filter: blur(10px);
  font-size: 0.85rem;

  &:first-child {
    padding-top: 0.25rem;
  }

  @media (max-width: 768px) {
    position: static;
  }
`

const DayName = styled.span`
  font-weight: 700;
`

const DayTally = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.75rem;
  font-variant-numeric: tabular-nums;
`

const MissingNote = styled.p`
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.75;
`

const ShowMore = styled.button`
  display: block;
  width: 100%;
  margin-top: 0.5rem;
  min-height: 2.75rem;
  border-radius: 10px;
  border: 1px dashed var(--brand-border);
  background: transparent;
  color: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;

  &&& span {
    color: inherit;
    opacity: 0.65;
    font-weight: 500;
  }

  &:hover {
    background: light-dark(rgba(52, 163, 126, 0.06), rgba(110, 231, 183, 0.06));
  }
`

// No backdrop: the header bar and the tinted rows sit straight on the
// page.
const Panel = styled.div``

const COLUMNS =
  '7rem minmax(0, 1.4fr) minmax(0, 1.6fr) 5.5rem 5rem 5.5rem 1.5rem'
// Mid widths: narrower numeric columns so names and openings keep room.
const COLUMNS_MID =
  '6.5rem minmax(0, 1.5fr) minmax(0, 1.3fr) 4.75rem 4.75rem 5rem 1rem'

const TableHeader = styled.div`
  display: grid;
  grid-template-columns: ${COLUMNS};
  gap: 1rem;
  padding: 0.7rem 1rem;
  ${listHeaderStyles}
  /* Bigger than other lists' headers: these are the filters and sorts. */
  font-size: 0.8rem;

  @media (max-width: 1100px) {
    grid-template-columns: ${COLUMNS_MID};
    gap: 0.75rem;
  }

  @media (max-width: 768px) {
    display: none;
  }
`

const GamesList = styled.div`
  display: flex;
  flex-direction: column;
  max-height: 68vh;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.15) transparent;

  @media (max-width: 768px) {
    max-height: none;
    overflow: visible;
  }
`

const GameRow = styled.a<{ $result: Result }>`
  display: grid;
  grid-template-columns: ${COLUMNS};
  align-items: center;
  gap: 1rem;
  padding: 0.7rem 1rem;
  color: inherit;
  text-decoration: none;
  /* Flat rows: a hairline between them and the result colour as a bar on
     the left edge; a wash of that colour on hover. */
  border-bottom: 1px solid
    light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.07));
  box-shadow: inset 3px 0 0 ${({ $result }) => RESULT_COLORS[$result]};

  &:hover,
  &:focus-visible {
    background: color-mix(
      in srgb,
      ${({ $result }) => RESULT_COLORS[$result]} 9%,
      transparent
    );
  }

  @media (max-width: 1100px) {
    grid-template-columns: ${COLUMNS_MID};
    gap: 0.75rem;
  }

  @media (max-width: 768px) {
    grid-template-columns: 5.5rem minmax(0, 1fr) 1.25rem;
    grid-template-areas:
      'result opponent open'
      'result meta open';
    gap: 0.25rem 0.75rem;
    padding: 0.7rem 0.8rem;
  }
`

const Cell = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
`

const OpponentCell = styled(Cell)`
  @media (max-width: 768px) {
    grid-area: opponent;
  }
`

const Ellipsis = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const Secondary = styled.span`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  font-size: 0.78rem;
  opacity: 0.72;
`

const Rating = styled.span`
  flex-shrink: 0;
  font-size: 0.85rem;
  font-weight: 500;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
`

// The opponent's line is the bold one; the viewed player's is muted.
const PlayerLine = styled.span<{ $isPlayer: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  font-size: ${({ $isPlayer }) => ($isPlayer ? '0.85rem' : '0.95rem')};
  font-weight: ${({ $isPlayer }) => ($isPlayer ? 400 : 600)};

  & > :not([data-colour]) {
    opacity: ${({ $isPlayer }) => ($isPlayer ? 0.72 : 1)};
  }
`

const DesktopCell = styled(Cell)`
  @media (max-width: 768px) {
    display: none;
  }
`

const Numeric = styled(DesktopCell)`
  font-variant-numeric: tabular-nums;
`

// Phones fold time, time control and moves into one line, with the
// opening on a line of its own under it.
const MobileMeta = styled(Secondary)`
  display: none;

  @media (max-width: 768px) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.1rem;
    grid-area: meta;
  }
`

const OpenIcon = styled(TbPlayerPlay)`
  opacity: 0.35;
  justify-self: end;

  /* && outranks the global "* { transition: ... !important }" theme rule,
     which would otherwise drop the transform transition. */
  && {
    transition:
      transform 0.2s ease,
      opacity 0.2s ease !important;
  }

  /* Nudge toward where the arrow points: this opens the game off-site. */
  ${GameRow}:hover &,
  ${GameRow}:focus-visible & {
    opacity: 0.9;
    transform: translate(2px, -2px);
  }

  @media (max-width: 768px) {
    grid-area: open;
  }
`

const EmptyFilter = styled.p`
  margin: 0;
  padding: 2rem 1rem;
  text-align: center;
  opacity: 0.6;
`

// ─── YearView styled components ─────────────────────────────────────────────

const YearPage = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.1rem;
  min-height: 100vh;
  /* Beside the sidebar, the page area pads only its left side; match it
     on the right so the wide layout doesn't run into the screen's edge.
     Phones already pad both sides. */
  @media (min-width: 769px) {
    padding-right: 1rem;
  }
`

// The header and the grid share one width; wide, so the year's squares
// are big enough to read and click.
const HeaderSlot = styled.div`
  width: 100%;
  max-width: 88rem;
  padding-top: 0.5rem;
`

// A clear step down from the header, without drifting away from it.
const GridSlot = styled.div`
  width: 100%;
  max-width: 88rem;

  @media (min-width: 769px) {
    margin-top: 1.25rem;
  }
`

const YearNav = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
`

const YearNavButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  transition: all 0.15s;

  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
    border-color: rgba(255, 255, 255, 0.25);
  }

  &:disabled {
    opacity: 0.25;
    cursor: not-allowed;
  }

  [data-mantine-color-scheme='light'] & {
    border-color: rgba(0, 0, 0, 0.12);
    background: rgba(0, 0, 0, 0.04);
    color: rgba(0, 0, 0, 0.6);

    &:hover:not(:disabled) {
      background: rgba(0, 0, 0, 0.08);
      color: #000;
    }
  }
`

// The year itself: opens the list of the player's years.
const YearDisplay = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0.9rem;
  border-radius: 0.75rem;
  border: 1px solid transparent;
  background: none;
  cursor: pointer;
  font-size: 1.2rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #fff;
  transition: all 0.15s;

  svg {
    opacity: 0.5;
  }

  &:hover,
  &:focus-visible {
    border-color: var(--brand-border);
    background: rgba(255, 255, 255, 0.05);

    svg {
      opacity: 1;
    }
  }

  [data-mantine-color-scheme='light'] & {
    color: #0f172a;

    &:hover,
    &:focus-visible {
      background: rgba(0, 0, 0, 0.04);
    }
  }
`

const YearGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.6rem;
`

const MonthButton = styled.button<{ $selected: boolean; $disabled: boolean }>`
  padding: 0.55rem 0;
  border-radius: 0.6rem;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: ${(props) => (props.$disabled ? 'not-allowed' : 'pointer')};
  transition: all 0.15s;
  border: 1px solid
    ${(props) =>
      props.$selected ? 'var(--brand-border)' : 'rgba(255, 255, 255, 0.08)'};
  background: ${(props) =>
    props.$selected ? 'var(--brand-fill)' : 'rgba(255, 255, 255, 0.04)'};
  color: ${(props) => {
    if (props.$disabled) return 'rgba(255, 255, 255, 0.2)'
    if (props.$selected) return '#fff'
    return 'rgba(255, 255, 255, 0.75)'
  }};
  box-shadow: ${(props) =>
    props.$selected ? '0 0 16px var(--brand-glow)' : 'none'};

  &:hover:not(:disabled) {
    background: ${(props) =>
      props.$selected ? 'var(--brand-fill)' : 'rgba(255, 255, 255, 0.1)'};
    border-color: ${(props) =>
      props.$selected ? 'var(--brand-border)' : 'rgba(255, 255, 255, 0.2)'};
    color: #fff;
  }

  [data-mantine-color-scheme='light'] & {
    border-color: ${(props) =>
      props.$selected ? 'var(--brand-border)' : 'rgba(0, 0, 0, 0.1)'};
    background: ${(props) =>
      props.$selected ? 'var(--brand-fill)' : 'rgba(0, 0, 0, 0.03)'};
    color: ${(props) => {
      if (props.$disabled) return 'rgba(0, 0, 0, 0.2)'
      if (props.$selected) return '#fff'
      return 'rgba(0, 0, 0, 0.7)'
    }};
    &:hover:not(:disabled) {
      background: ${(props) =>
        props.$selected ? 'var(--brand-fill)' : 'rgba(0, 0, 0, 0.1)'};
      border-color: ${(props) =>
        props.$selected ? 'var(--brand-border)' : 'rgba(0, 0, 0, 0.2)'};
      color: #111;
    }
  }
`

const ErrorContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 4rem 2rem;
`

// ─── Types ────────────────────────────────────────────────────────────────────

type StandardGame = TransformedGame

interface LocationState {
  games?: Array<StandardGame>
}

// ─── Component ────────────────────────────────────────────────────────────────

function Games() {
  const { username } = useParams({ from: '/games/$username' })
  const location = useLocation()
  const stateGames = (location.state as LocationState).games
  const search = useSearch({ from: '/games/$username' })

  const platform = usePlatform()
  const {
    data: profile,
    isPending: isFetchingProfile,
    error: errorProfile,
  } = useProfile(username, platform)

  if (isFetchingProfile) return <Spinner />

  if (errorProfile) return <PageError error={errorProfile} />

  function YearView() {
    const joinedDate = profile?.joined
      ? dayjs.unix(profile.joined)
      : dayjs('2007-01-01')
    const minYear = joinedDate.year()
    const maxYear = dayjs().year()

    // chess.com only; undefined (still loading, or lichess) falls back to
    // the joined-date range alone.
    const archiveMonths = useArchiveMonths(username, platform)
    // Until the user steps through years, open on the latest year that has
    // games, not a current year the player may not have played in.
    const latestArchiveYear = archiveMonths?.size
      ? Math.max(...[...archiveMonths].map((key) => Number(key.slice(0, 4))))
      : null
    const [pickedYear, setPickedYear] = useState<number | null>(null)
    const year = pickedYear ?? latestArchiveYear ?? maxYear
    const setYear = (step: number) => setPickedYear(year + step)
    const [yearListOpen, setYearListOpen] = useState(false)
    // Newest first. chess.com's archive list says which years have games.
    const years = Array.from(
      { length: maxYear - minYear + 1 },
      (_, i) => maxYear - i,
    )
    const hasGames = (candidate: number) =>
      !archiveMonths ||
      [...archiveMonths].some((key) => key.startsWith(`${candidate}-`))

    // One click: picking a month opens it.

    return (
      <YearPage>
        <HeaderSlot>
          <PageHeader
            icon={MdGames}
            section="Games"
            username={username}
            platform={platform}
            profile={profile}
            subtitle="Pick a day or a month to see its games"
          />
        </HeaderSlot>

        <GridSlot>
          {/* On chess.com the months come from the archive list; until it
            arrives the grid shows as loading (null). */}
          <ActivityCalendar
            key={`${platform}:${username}`}
            username={username}
            platform={platform}
            year={year}
            months={
              platform === 'chess.com' && !archiveMonths
                ? null
                : monthsToLoad(
                    year,
                    profile?.joined ? joinedDate : null,
                    archiveMonths,
                  )
            }
            yearSwitch={
              <>
                <YearNav>
                  <YearNavButton
                    aria-label="Previous year"
                    onClick={() => setYear(-1)}
                    disabled={year <= minYear}
                  >
                    <FaChevronLeft size={14} />
                  </YearNavButton>
                  <YearDisplay
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`${year}, pick another year`}
                    onClick={() => setYearListOpen(true)}
                  >
                    {year}
                    <FaChevronDown size={12} />
                  </YearDisplay>
                  <YearNavButton
                    aria-label="Next year"
                    onClick={() => setYear(1)}
                    disabled={year >= maxYear}
                  >
                    <FaChevronRight size={14} />
                  </YearNavButton>
                </YearNav>

                <Modal
                  opened={yearListOpen}
                  onClose={() => setYearListOpen(false)}
                  title="Pick a year"
                  size="sm"
                  radius="lg"
                  centered
                  zIndex={300}
                  styles={{ ...brandModalStyles, title: { fontWeight: 700 } }}
                >
                  <YearGrid>
                    {years.map((candidate) => {
                      const disabled = !hasGames(candidate)
                      return (
                        <MonthButton
                          key={candidate}
                          $selected={candidate === year}
                          $disabled={disabled}
                          disabled={disabled}
                          aria-pressed={candidate === year}
                          title={disabled ? 'No games this year' : undefined}
                          onClick={() => {
                            setPickedYear(candidate)
                            setYearListOpen(false)
                          }}
                        >
                          {candidate}
                        </MonthButton>
                      )
                    })}
                  </YearGrid>
                </Modal>
              </>
            }
          />
        </GridSlot>
      </YearPage>
    )
  }

  // An opponent, opening or time control without a day: every game of
  // the year that matches (the recap's cards link here).
  if (username && search.year && !search.day && hasListFilter(search)) {
    return (
      <YearGames
        username={username}
        year={search.year}
        profile={profile}
        platform={platform}
      />
    )
  }

  if (!username || !search.year || !search.month || !search.day) {
    return <YearView />
  }

  const dayKey = `${search.year}.${search.month}.${search.day}`
  const playerName = profile?.name || profile?.username || username

  // Opened from the chart: the day's games came along in router state, so
  // show them straight away. Otherwise (reload, shared link) load them.
  if (stateGames?.length && stateGames[0].gameEndDate === dayKey) {
    return (
      <GameList
        games={stateGames}
        username={username}
        profile={profile}
        platform={platform}
      />
    )
  }

  return (
    <DayGames
      username={username}
      year={search.year}
      month={search.month}
      dayKey={dayKey}
      playerName={playerName}
      profile={profile}
      platform={platform}
    />
  )
}

// Loads every month of the year (the same downloads the year grid and
// recap use, so they're often cached) and lists the games that match.
function YearGames({
  username,
  year,
  profile,
  platform,
}: {
  username: string
  year: string
  profile: PlayerProfile | undefined
  platform: ReturnType<typeof usePlatform>
}) {
  const archiveMonths = useArchiveMonths(username, platform)
  // chess.com says which months have games; until it does, load nothing.
  const ready = platform !== 'chess.com' || Boolean(archiveMonths)
  const months = ready
    ? monthsToLoad(
        Number(year),
        profile?.joined ? dayjs.unix(profile.joined) : null,
        archiveMonths,
      )
    : []
  const { games, loaded, failed, total } = useYearActivity(
    username,
    platform,
    Number(year),
    months,
  )

  if (!ready || loaded + failed < total) {
    return (
      <Spinner
        loadingMsg={
          total
            ? `Loading ${year}: ${loaded} of ${total} months`
            : `Loading ${year}`
        }
      />
    )
  }
  if (failed === total && total > 0) {
    return <PageError error={new Error(`Couldn't load ${year}'s games.`)} />
  }

  return (
    <GameList
      // Newest first, like a day's list.
      games={[...games].reverse()}
      username={username}
      profile={profile}
      platform={platform}
      year={year}
      missingMonths={failed}
    />
  )
}

// Loads the month's archive and keeps the requested day's games.
function DayGames({
  username,
  year,
  month,
  dayKey,
  playerName,
  profile,
  platform,
}: {
  username: string
  year: string
  month: string
  dayKey: string
  playerName: string
  profile: PlayerProfile | undefined
  platform: ReturnType<typeof usePlatform>
}) {
  const { games, isPending, error } = useGames(username, year, month, platform)
  const { transformedData, progress } = useProgressiveTransform(
    games,
    username,
    platform,
  )

  if (error) return <PageError error={error} />
  if (isPending || progress < 100) return <Spinner />

  const dayGames = transformedData.standardgamesData.filter(
    (game) => game.gameEndDate === dayKey,
  )

  if (dayGames.length === 0) {
    return (
      <ErrorContainer>
        <h1>No games</h1>
        <p>{playerName} has no finished games on this day.</p>
      </ErrorContainer>
    )
  }

  return (
    <GameList
      games={dayGames}
      username={username}
      profile={profile}
      platform={platform}
    />
  )
}

// Rows drawn at first, and added per "Show more": a busy year runs to
// thousands of games.
const PAGE_SIZE = 100

type SortKey = 'date' | 'moves'
type Sort = { key: SortKey; dir: 'asc' | 'desc' }

// One day's games in a year list, for its heading.
type DayTotals = {
  games: number
  win: number
  loss: number
  draw: number
  // Net rating change, when the games say.
  change: number | null
}

const RESULT_PLURALS: Record<Result, string> = {
  win: 'wins',
  loss: 'losses',
  draw: 'draws',
}

const FILTER_COLUMNS: Array<FilterKind> = [
  'result',
  'opponent',
  'opening',
  'tc',
]

// The part of the opening's name after its family ("Alapin Variation" of
// "Sicilian Defense Alapin Variation"), shown under the family.
function openingVariation(game: StandardGame) {
  const { opening, openingFamily } = game
  if (!opening || !openingFamily || !opening.startsWith(openingFamily))
    return ''
  return opening.slice(openingFamily.length).replace(/^[\s:,-]+/, '')
}

function GameList({
  games,
  username,
  profile,
  platform,
  year,
  missingMonths = 0,
}: {
  games: Array<StandardGame>
  username: string
  profile: PlayerProfile | undefined
  platform: ReturnType<typeof usePlatform>
  // Set when the list is a year's matches rather than one day's games.
  year?: string
  missingMonths?: number
}) {
  const router = useRouter()
  const navigate = useNavigate({ from: '/games/$username' })

  // The game open in the viewer is named in the URL (?game=<id>), so the
  // address can be shared and Back closes the viewer. So are the filters.
  const search = useSearch({ from: '/games/$username' })
  const openGameId = search.game
  const filters = pickFilters(search)
  const filtersKey = JSON.stringify(filters)
  const [visible, setVisible] = useState(PAGE_SIZE)
  useEffect(() => setVisible(PAGE_SIZE), [filtersKey])
  const [sortState, setSort] = useState<Sort | null>(null)
  const isPhone = useMediaQuery('(max-width: 768px)')

  function setFilters(patch: GameFilters) {
    navigate({
      search: (previous) => ({ ...previous, ...patch, game: undefined }),
      // Keep the day's games that came along from the dashboard chart.
      state: true,
      replace: true,
      resetScroll: false,
    })
  }
  const viewedGame =
    (openGameId && games.find((game) => gameId(game.url) === openGameId)) ||
    null
  // Whether the viewer was opened from this list (rather than by landing
  // on a link to a game): only then is there a list entry to go Back to.
  const openedHere = useRef(false)
  // Where the list was scrolled to when the viewer opened. Going Back
  // closes the viewer, but the router then scrolls to the top; this puts
  // the list back where it was.
  const scrollBeforeOpen = useRef<number | null>(null)

  useEffect(() => {
    if (openGameId || scrollBeforeOpen.current === null) return
    const top = scrollBeforeOpen.current
    scrollBeforeOpen.current = null
    openedHere.current = false
    // After the router's own scroll handling for this navigation.
    const frame = requestAnimationFrame(() => window.scrollTo({ top }))
    return () => cancelAnimationFrame(frame)
  }, [openGameId])

  function openGame(game: TransformedGame) {
    openedHere.current = true
    scrollBeforeOpen.current = window.scrollY
    navigate({
      search: (previous) => ({ ...previous, game: gameId(game.url) }),
      // Keep the day's games that came along from the dashboard chart.
      state: true,
      resetScroll: false,
    })
  }

  function closeGame() {
    if (openedHere.current) {
      openedHere.current = false
      router.history.back()
      return
    }
    navigate({
      search: (previous) => ({ ...previous, game: undefined }),
      state: true,
      replace: true,
      resetScroll: false,
    })
  }

  // The summary counts the games the other filters leave, so the result
  // filter narrows the list without zeroing the score.
  const scoped = games.filter((game) =>
    matchesFilters(game, filters, username, 'result'),
  )
  const counts: Record<Result, number> = { win: 0, loss: 0, draw: 0 }
  for (const game of scoped) counts[game.resultForPlayer as Result]++
  const points = counts.win + counts.draw / 2

  // Every game here is from the one day that was clicked on the chart.
  const day = year
    ? [
        year,
        ...LIST_FILTERS.flatMap((kind) => {
          const value = filters[kind]
          return value ? [filterLabel(kind, value)] : []
        }),
      ].join(' · ')
    : games[0]?.gameEndDate
      ? parseDayKey(games[0].gameEndDate).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : ''

  const matching = filters.result
    ? scoped.filter((game) => game.resultForPlayer === filters.result)
    : scoped

  // A day reads in the order it was played; a year newest first.
  const sort: Sort = sortState ?? { key: 'date', dir: year ? 'desc' : 'asc' }
  function sortBy(key: SortKey) {
    setSort(
      sort.key === key
        ? { key, dir: sort.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'desc' },
    )
  }
  const sorted = [...matching].sort((a, b) => {
    const delta =
      sort.key === 'moves' ? a.moveCount - b.moveCount : a.endTime - b.endTime
    return sort.dir === 'asc' ? delta : -delta
  })
  const shown = sorted.slice(0, visible)

  // A year's list, in date order, comes in days, each under a heading.
  const grouped = Boolean(year) && sort.key === 'date'
  const days = new Map<string, DayTotals>()
  if (grouped) {
    for (const game of matching) {
      let totals = days.get(game.gameEndDate)
      if (!totals) {
        totals = { games: 0, win: 0, loss: 0, draw: 0, change: null }
        days.set(game.gameEndDate, totals)
      }
      totals.games++
      totals[game.resultForPlayer as Result]++
      if (game.ratingChange != null) {
        totals.change = (totals.change ?? 0) + game.ratingChange
      }
    }
  }

  const lowerUsername = username.toLowerCase()
  // From a day, the same filters across its whole year.
  const dayYear = games[0]?.gameEndDate.slice(0, 4)
  const anyFilter = Object.values(filters).some(Boolean)
  const filterProps = { games, filters, username, onChange: setFilters }

  function sortHeader(key: SortKey, label: string) {
    const active = sort.key === key
    const Arrow = active && sort.dir === 'asc' ? TbArrowUp : TbArrowDown
    return (
      <HeaderCell>
        <SortButton
          type="button"
          $active={active}
          onClick={() => sortBy(key)}
          aria-label={`Sort by ${label.toLowerCase()}${active ? `, now ${sort.dir === 'asc' ? 'ascending' : 'descending'}` : ''}`}
        >
          <span>{label}</span>
          <Arrow size={15} aria-hidden />
        </SortButton>
      </HeaderCell>
    )
  }

  return (
    <PageContainer>
      <BackLink>
        <Link
          to="/dashboard/$username"
          params={{ username }}
          search={{
            range: '90D',
            year: undefined,
            month: undefined,
            ...platformSearch(platform),
          }}
          onClick={(event) => {
            // Return to the dashboard exactly as it was left (its range,
            // tab and scroll); the link is the fallback for direct visits.
            if (window.history.length > 1 && !event.metaKey && !event.ctrlKey) {
              event.preventDefault()
              router.history.back()
            }
          }}
        >
          <FiArrowLeft size={14} /> {year ? 'Back' : 'Back to dashboard'}
        </Link>
      </BackLink>

      <PageHeader
        icon={MdGames}
        section="Games"
        username={username}
        platform={platform}
        profile={profile}
        subtitle={day}
        aside={
          <Summary>
            <SummaryItem>
              <SummaryIcon $accent="#5fd2e6">
                <FaGamepad size={17} aria-hidden />
              </SummaryIcon>
              <SummaryText>
                <SummaryLabel>Games</SummaryLabel>
                <SummaryValue>
                  <SummaryPick
                    type="button"
                    $dim={false}
                    aria-label={`Show all ${scoped.length} games`}
                    title="Show all games"
                    onClick={() => setFilters({ result: undefined })}
                  >
                    {scoped.length}
                  </SummaryPick>
                </SummaryValue>
              </SummaryText>
            </SummaryItem>
            <SummaryItem>
              <SummaryIcon $accent="#f59e0b">
                <SiTarget size={16} aria-hidden />
              </SummaryIcon>
              <SummaryText>
                <SummaryLabel>Score</SummaryLabel>
                <SummaryValue>
                  {points}
                  <span style={{ opacity: 0.5, fontWeight: 500 }}>
                    {' '}
                    / {scoped.length}
                  </span>
                </SummaryValue>
              </SummaryText>
            </SummaryItem>
            <SummaryItem>
              <SummaryIcon $accent="#a855f7">
                <FaChartPie size={15} aria-hidden />
              </SummaryIcon>
              <SummaryText>
                <SummaryLabel>W · L · D</SummaryLabel>
                <SummaryValue>
                  {(['win', 'loss', 'draw'] as const).map((key, index) => (
                    <Fragment key={key}>
                      {index > 0 && <span style={{ opacity: 0.4 }}> · </span>}
                      <SummaryPick
                        type="button"
                        $color={RESULT_COLORS[key]}
                        // With one result picked, the others fade.
                        $dim={Boolean(filters.result) && filters.result !== key}
                        aria-pressed={filters.result === key}
                        aria-label={`Show only the ${counts[key]} ${RESULT_PLURALS[key]}`}
                        title={`Show only ${RESULT_PLURALS[key]}`}
                        onClick={() =>
                          setFilters({
                            result: filters.result === key ? undefined : key,
                          })
                        }
                      >
                        {counts[key]}
                      </SummaryPick>
                    </Fragment>
                  ))}
                </SummaryValue>
              </SummaryText>
            </SummaryItem>
          </Summary>
        }
      />

      {isPhone && (
        <PhoneFilters role="group" aria-label="Filters">
          {FILTER_COLUMNS.map((kind) => (
            <FilterMenu key={kind} kind={kind} chip {...filterProps} />
          ))}
        </PhoneFilters>
      )}

      {(anyFilter || missingMonths > 0) && (
        <ListBar>
          {anyFilter && (
            <>
              <ListCount>
                {matching.length === games.length
                  ? `All ${games.length} games`
                  : `${matching.length} of ${games.length} games`}
              </ListCount>
              <ClearFilters
                type="button"
                onClick={() =>
                  setFilters({
                    result: undefined,
                    opponent: undefined,
                    opening: undefined,
                    tc: undefined,
                  })
                }
              >
                <TbX size={14} aria-hidden />
                <span>Clear filters</span>
              </ClearFilters>
            </>
          )}
          {missingMonths > 0 && (
            <MissingNote>
              {missingMonths === 1 ? 'One month' : `${missingMonths} months`} of{' '}
              {year} couldn't load, so some games may be missing.
            </MissingNote>
          )}
          {!year && dayYear && hasListFilter(filters) && (
            <YearLink>
              <Link
                to="/games/$username"
                params={{ username }}
                search={{
                  year: dayYear,
                  month: undefined,
                  day: undefined,
                  ...filters,
                  ...platformSearch(platform),
                }}
              >
                All {dayYear} games like this →
              </Link>
            </YearLink>
          )}
        </ListBar>
      )}

      <Panel>
        {/* The column names are the filters (and the sorts). */}
        <TableHeader>
          <HeaderCell>
            <FilterMenu kind="result" {...filterProps} />
          </HeaderCell>
          <HeaderCell>
            <FilterMenu kind="opponent" {...filterProps} />
          </HeaderCell>
          <HeaderCell>
            <FilterMenu kind="opening" {...filterProps} />
          </HeaderCell>
          <HeaderCell>
            <FilterMenu kind="tc" {...filterProps} />
          </HeaderCell>
          {sortHeader('moves', 'Moves')}
          {sortHeader('date', year && !grouped ? 'Played' : 'Ended')}
          <span />
        </TableHeader>
        <GamesList>
          {shown.length === 0 && (
            <EmptyFilter>No games match these filters.</EmptyFilter>
          )}
          {shown.map((game, index) => {
            const result = game.resultForPlayer as Result
            const isWhite = game.whitePlayer.toLowerCase() === lowerUsername
            const opponent = isWhite ? game.blackPlayer : game.whitePlayer
            const reason = shortTermination(game.Termination)
            const timeControl = formatTimeControl(game.TimeControl)
            // In day groups (and a day's list) the date is in the heading.
            const endedAt =
              year && !grouped
                ? dayjs.unix(game.endTime).format('MMM D')
                : (game.date_time.split(' ')[1]?.slice(0, 5) ?? '')

            const { gap, showGap, isUpset } = ratingGap(
              isWhite ? game.WhiteElo : game.BlackElo,
              isWhite ? game.BlackElo : game.WhiteElo,
              result,
            )
            // Older links hold games saved before this was worked out.
            const change = game.ratingChange ?? null
            const variation = openingVariation(game)

            const newDay =
              grouped && shown[index - 1]?.gameEndDate !== game.gameEndDate
            const totals = newDay ? days.get(game.gameEndDate) : undefined

            return (
              <Fragment key={game.url}>
                {totals && (
                  <DayHeading>
                    <DayName>
                      {parseDayKey(game.gameEndDate).toLocaleDateString(
                        'en-US',
                        { weekday: 'short', month: 'short', day: 'numeric' },
                      )}
                    </DayName>
                    <DayTally>
                      <span>
                        {totals.games} {totals.games === 1 ? 'game' : 'games'}
                      </span>
                      <span>
                        {(['win', 'loss', 'draw'] as const)
                          .filter((key) => totals[key] > 0)
                          .map((key) => (
                            <b
                              key={key}
                              style={{
                                color: RESULT_COLORS[key],
                                marginLeft: '0.4rem',
                              }}
                            >
                              {totals[key]}
                              {key === 'win' ? 'W' : key === 'loss' ? 'L' : 'D'}
                            </b>
                          ))}
                      </span>
                      {totals.change !== null && (
                        <RatingChangeBadge change={totals.change} />
                      )}
                    </DayTally>
                  </DayHeading>
                )}
                <GameRow
                  href={game.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  $result={result}
                  // A click replays the game here; the link is still there
                  // for opening it on the site in a new tab.
                  onClick={(event) => {
                    if (opensViewer(event)) openGame(game)
                  }}
                  aria-label={`${RESULT_LABELS[result]} against ${opponent}, ${reason.toLowerCase()}, ${game.moveCount} moves${isUpset ? ', an upset' : ''}. Replay the game.`}
                >
                  <RowResultPill $result={result}>
                    <span>
                      <ResultIcon result={result} />
                      {RESULT_LABELS[result]}
                    </span>
                    <small title={game.Result}>{reason}</small>
                  </RowResultPill>

                  <OpponentCell>
                    {/* The opponent, then the player's own rating and how it
                        moved; the square shows which colour they had. */}
                    <PlayerLine $isPlayer={false}>
                      <Ellipsis>{opponent}</Ellipsis>
                      <Rating>{isWhite ? game.BlackElo : game.WhiteElo}</Rating>
                      {showGap && <RatingGapBadge gap={gap} />}
                      {isUpset && <UpsetTag $result={result}>Upset</UpsetTag>}
                    </PlayerLine>
                    <PlayerLine $isPlayer>
                      <SideDot
                        data-colour
                        $side={isWhite ? 'white' : 'black'}
                        title={isWhite ? 'You had White' : 'You had Black'}
                      />
                      <span>You</span>
                      <Rating>{isWhite ? game.WhiteElo : game.BlackElo}</Rating>
                      {change !== null && <RatingChangeBadge change={change} />}
                    </PlayerLine>
                  </OpponentCell>

                  <DesktopCell>
                    <Ellipsis title={game.opening ?? undefined}>
                      {game.openingFamily ?? game.opening ?? '—'}
                    </Ellipsis>
                    {(variation || game.eco) && (
                      <Secondary title={game.eco ?? undefined}>
                        <Ellipsis>{variation || game.eco}</Ellipsis>
                      </Secondary>
                    )}
                  </DesktopCell>

                  <Numeric>
                    <span>{timeControl}</span>
                    <Secondary style={{ textTransform: 'capitalize' }}>
                      {game.time_class}
                    </Secondary>
                  </Numeric>
                  <Numeric>{game.moveCount}</Numeric>
                  <Numeric>{endedAt}</Numeric>

                  <MobileMeta>
                    <span>
                      {endedAt} · {timeControl} · {game.moveCount}
                      {' '}moves
                    </span>
                    {game.opening && <Ellipsis>{game.opening}</Ellipsis>}
                  </MobileMeta>

                  <OpenIcon size={15} aria-hidden />
                </GameRow>
              </Fragment>
            )
          })}
        </GamesList>
        {sorted.length > shown.length && (
          <ShowMore
            type="button"
            onClick={() => setVisible((count) => count + PAGE_SIZE)}
          >
            Show {Math.min(PAGE_SIZE, sorted.length - shown.length)} more
            <span> · {sorted.length - shown.length} left</span>
          </ShowMore>
        )}
      </Panel>

      <GameViewerModal
        game={viewedGame}
        username={username}
        platform={platform}
        onClose={closeGame}
      />
    </PageContainer>
  )
}

export default Games
