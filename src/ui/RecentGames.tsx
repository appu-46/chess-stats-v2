// The profile's "Recent games": the player's newest games in the same
// table as the Games page (ui/GameTable.tsx), each opening the game in the
// viewer. The column names filter here too, searching the newest 100 games
// rather than only the eight on show ("See all games" has the rest). Loads
// on its own, so the rest of the profile doesn't wait for it.
import styled from 'styled-components'
import { useMemo, useState } from 'react'
import { useMediaQuery } from '@mantine/hooks'
import { TbX } from 'react-icons/tb'
import useLatestGames from '../hooks/useLatestGames'
import { RECENT_POOL, firstFetch, newestGames } from '../helpers/newestGames'
import { FILTER_KINDS, matchesFilters } from '../helpers/gameFilters'
import { formatAgoShort, formatDate } from '../helpers/DateFormat'
import { Pulse } from './DashboardSkeleton'
import FilterMenu from './FilterMenu'
import GameTableRow, {
  AccuracyHeader,
  ClearFilters,
  EmptyFilter,
  GameTableBody,
  GameTableHeader,
  HeaderCell,
  ListBar,
  ListCount,
  PhoneFilters,
  ShowMore,
} from './GameTable'
import GameViewerModal from './GameViewerModal'
import type { GameFilters } from '../helpers/gameFilters'
import type { Platform } from '../helpers/platform'
import type { TransformedGame } from '../helpers/transformGame'

// Rows shown at first, and added per "Show more" while filtering.
const SHOWN = 8

const Skeleton = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
`

const Message = styled.p`
  margin: 0;
  padding: 1.25rem 0.5rem;
  opacity: 0.6;
`

function RecentGames({
  username,
  platform,
}: {
  username: string
  platform: Platform
}) {
  const [viewedGame, setViewedGame] = useState<TransformedGame | null>(null)
  const [filters, setFilters] = useState<GameFilters>({})
  const [visible, setVisible] = useState(SHOWN)
  const isPhone = useMediaQuery('(max-width: 768px)')

  const first = useLatestGames(username, firstFetch(platform), platform)
  // On Chess.com this is the same cached request. On Lichess it's the rest
  // of the pool, after the first rows; if it fails, those rows still stand.
  const pool = useLatestGames(
    username,
    RECENT_POOL,
    platform,
    Boolean(first.games),
  )
  const raw = pool.games ?? first.games
  const lowerUsername = username.toLowerCase()
  const games = useMemo(
    () => newestGames(raw ?? [], lowerUsername, platform, RECENT_POOL),
    [raw, lowerUsername, platform],
  )

  if (first.error) return <Message>Couldn't load recent games.</Message>

  if (first.isPending) {
    return (
      <Skeleton aria-busy="true" aria-label="Loading recent games">
        {Array.from({ length: 5 }, (_, i) => (
          <Pulse key={i} $h="3.3rem" $radius="6px" />
        ))}
      </Skeleton>
    )
  }

  if (games.length === 0) return <Message>No games played yet.</Message>

  function changeFilters(patch: GameFilters) {
    setFilters((previous) => ({ ...previous, ...patch }))
    setVisible(SHOWN)
  }

  const anyFilter = Object.values(filters).some(Boolean)
  const matching = games.filter((game) =>
    matchesFilters(game, filters, username),
  )
  const shown = matching.slice(0, visible)
  const left = matching.length - shown.length
  const filterProps = { games, filters, username, onChange: changeFilters }

  return (
    <div>
      {isPhone && (
        <PhoneFilters
          role="group"
          aria-label="Filters"
          style={{ marginBottom: '0.75rem' }}
        >
          {FILTER_KINDS.map((kind) => (
            <FilterMenu key={kind} kind={kind} chip {...filterProps} />
          ))}
        </PhoneFilters>
      )}

      {anyFilter && (
        <ListBar style={{ marginBottom: '0.5rem' }}>
          <ListCount>
            {matching.length} of the last {games.length} games
          </ListCount>
          <ClearFilters
            type="button"
            onClick={() => {
              setFilters({})
              setVisible(SHOWN)
            }}
          >
            <TbX size={14} aria-hidden />
            <span>Clear filters</span>
          </ClearFilters>
        </ListBar>
      )}

      <GameTableHeader>
        {FILTER_KINDS.map((kind) => (
          <HeaderCell key={kind}>
            <FilterMenu kind={kind} {...filterProps} />
          </HeaderCell>
        ))}
        <HeaderCell>Moves</HeaderCell>
        <HeaderCell>Played</HeaderCell>
        <AccuracyHeader />
      </GameTableHeader>
      <GameTableBody>
        {shown.length === 0 && (
          <EmptyFilter>No games match these filters.</EmptyFilter>
        )}
        {shown.map((game) => (
          <GameTableRow
            key={game.url}
            game={game}
            lowerUsername={lowerUsername}
            ended={formatAgoShort(game.endTime)}
            endedTitle={formatDate(game.endTime).formattedDateTime}
            onOpen={setViewedGame}
          />
        ))}
      </GameTableBody>
      {/* Unfiltered, "See all games" is the way to more. */}
      {anyFilter && left > 0 && (
        <ShowMore
          type="button"
          onClick={() => setVisible((count) => count + SHOWN)}
        >
          Show {Math.min(SHOWN, left)} more
          <span> · {left} left</span>
        </ShowMore>
      )}

      <GameViewerModal
        game={viewedGame}
        username={username}
        platform={platform}
        onClose={() => setViewedGame(null)}
      />
    </div>
  )
}

export default RecentGames
