// The games table: one row per game, the same on the Games page and the
// profile's "Recent games". Flat rows with a hairline between them and
// the result's colour as a bar down the left edge; a click replays the
// game here, while the link still opens it on the site in a new tab.
// The pages bring their own header cells (filters, and sorts on the Games
// page) inside GameTableHeader.
import { useSyncExternalStore } from 'react'
import styled from 'styled-components'
import { TbPlayerPlay } from 'react-icons/tb'
import { keptReport, onAnalysed } from '../helpers/analysedGames'
import { formatTimeControl, shortTermination } from '../helpers/gameFormat'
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
} from './GameResult'
import { AccuracyRing, AnalysedStamp } from './AnalysedMark'
import { listHeaderStyles } from './listHeaderStyles'
import { opensViewer } from './GameViewerModal'
import type { ReactNode } from 'react'
import type { Result } from './GameResult'
import type { TransformedGame } from '../helpers/transformGame'

const COLUMNS = '7rem minmax(0, 1.4fr) minmax(0, 1.6fr) 5.5rem 5rem 5.5rem 5rem'
// Mid widths: narrower numeric columns so names and openings keep room.
const COLUMNS_MID =
  '6.5rem minmax(0, 1.5fr) minmax(0, 1.3fr) 4.25rem 4.5rem 4.5rem 2.75rem'

// Result, Opponent, Opening, Time, Moves, the date column, and Accuracy. Phones have no header: their rows fold the
// columns into lines.
export const GameTableHeader = styled.div`
  display: grid;
  grid-template-columns: ${COLUMNS};
  gap: 1rem;
  padding: 0.7rem 1rem;
  ${listHeaderStyles}
  font-size: 0.8rem;

  @media (max-width: 1100px) {
    grid-template-columns: ${COLUMNS_MID};
    gap: 0.75rem;
  }

  @media (max-width: 768px) {
    display: none;
  }
`

export const GameTableBody = styled.div`
  display: flex;
  flex-direction: column;
`

// Above the table once filters are set: how many games they leave, a way
// to clear them, and (from a day) the same filters across the year.
export const ListBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
  min-height: 2rem;
  font-size: 0.88rem;
`

export const ListCount = styled.span`
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
`

export const ClearFilters = styled.button`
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

// Phones have no header row: the same filters sit above the cards.
export const PhoneFilters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
`

export const HeaderCell = styled.span`
  display: flex;
  align-items: center;
  min-width: 0;
`

// Over the rings of the games that have been analysed. Where the column is
// at its narrowest the rings speak for themselves.
const AccuracyLabel = styled(HeaderCell)`
  justify-content: flex-end;

  @media (max-width: 1100px) {
    visibility: hidden;
  }
`

export function AccuracyHeader() {
  return <AccuracyLabel>Accuracy</AccuracyLabel>
}

export const ShowMore = styled.button`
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

export const EmptyFilter = styled.p`
  margin: 0;
  padding: 2rem 1rem;
  text-align: center;
  opacity: 0.6;
`

const Row = styled.a<{ $result: Result; $analysed: boolean }>`
  position: relative;
  display: grid;
  grid-template-columns: ${COLUMNS};
  align-items: center;
  gap: 1rem;
  padding: 0.7rem 1rem;
  color: inherit;
  text-decoration: none;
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
    grid-template-columns: 5.5rem minmax(0, 1fr) ${({ $analysed }) =>
        $analysed ? '3.25rem' : '1.25rem'};
    grid-template-areas:
      'result opponent open'
      'result meta open';
    gap: 0.25rem 0.75rem;
    padding: 0.7rem 0.8rem;
  }
`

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

// Keeps a few letters of a long name in view: without it the rating-gap
// and upset badges can squeeze the name away entirely.
const Name = styled(Ellipsis)`
  min-width: 5ch;
`

// Phones have no room for the rating gap; the Upset tag still says when
// it mattered.
const GapSlot = styled.span`
  display: contents;

  @media (max-width: 768px) {
    display: none;
  }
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

// Phones fold the date, time control and moves into one line, with the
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
  ${Row}:hover &,
  ${Row}:focus-visible & {
    opacity: 0.9;
    transform: translate(2px, -2px);
  }

  @media (max-width: 768px) {
    grid-area: open;
  }
`

// The part of the opening's name after its family ("Alapin Variation" of
// "Sicilian Defense Alapin Variation"), shown under the family.
function openingVariation(game: TransformedGame) {
  const { opening, openingFamily } = game
  if (!opening || !openingFamily || !opening.startsWith(openingFamily))
    return ''
  return opening.slice(openingFamily.length).replace(/^[\s:,-]+/, '')
}

type Props = {
  game: TransformedGame
  // The viewed player, lower-cased.
  lowerUsername: string
  // The date column: a date, a time of day or "2 hours ago", as the page
  // needs; endedTitle can spell it out on hover.
  ended: ReactNode
  endedTitle?: string
  onOpen: (game: TransformedGame) => void
}

function GameTableRow({
  game,
  lowerUsername,
  ended,
  endedTitle,
  onOpen,
}: Props) {
  const result = game.resultForPlayer as Result
  const isWhite = game.whitePlayer.toLowerCase() === lowerUsername
  const opponent = isWhite ? game.blackPlayer : game.whitePlayer
  const reason = shortTermination(game.Termination)
  const timeControl = formatTimeControl(game.TimeControl)
  const { gap, showGap, isUpset } = ratingGap(
    isWhite ? game.WhiteElo : game.BlackElo,
    isWhite ? game.BlackElo : game.WhiteElo,
    result,
  )
  // Older links hold games saved before this was worked out.
  const change = game.ratingChange ?? null
  const variation = openingVariation(game)
  const report = useSyncExternalStore(onAnalysed, () => keptReport(game.moves))
  const own = report?.[isWhite ? 'white' : 'black']
  const accuracy = own?.accuracy ?? null

  return (
    <Row
      href={game.url}
      target="_blank"
      rel="noopener noreferrer"
      $result={result}
      $analysed={accuracy !== null}
      onClick={(event) => {
        if (opensViewer(event)) onOpen(game)
      }}
      aria-label={`${RESULT_LABELS[result]} against ${opponent}, ${reason.toLowerCase()}, ${game.moveCount} moves${isUpset ? ', an upset' : ''}${accuracy === null ? '' : `, analysed, ${Math.round(accuracy)}% accuracy`}. Replay the game.`}
    >
      <RowResultPill $result={result}>
        <span>
          <ResultIcon result={result} />
          {RESULT_LABELS[result]}
        </span>
        <small title={game.Result}>{reason}</small>
      </RowResultPill>

      <OpponentCell>
        {/* The opponent, then the player's own rating and how it moved;
            the square shows which colour they had. */}
        <PlayerLine $isPlayer={false}>
          <Name>{opponent}</Name>
          <Rating>{isWhite ? game.BlackElo : game.WhiteElo}</Rating>
          {showGap && (
            <GapSlot>
              <RatingGapBadge gap={gap} />
            </GapSlot>
          )}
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
      <Numeric title={endedTitle}>{ended}</Numeric>

      <MobileMeta>
        <Ellipsis>
          {ended} · {timeControl} · {game.moveCount} moves
        </Ellipsis>
        {game.opening && <Ellipsis>{game.opening}</Ellipsis>}
      </MobileMeta>

      {own && accuracy !== null ? (
        <>
          <AnalysedStamp counts={own.counts} />
          <AccuracyRing accuracy={accuracy} />
        </>
      ) : (
        <OpenIcon size={15} aria-hidden />
      )}
    </Row>
  )
}

export default GameTableRow
