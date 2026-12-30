// Replays one game on a board: step through the moves, jump to any of
// them, let it play, or move the pieces to try something else. Opened from a row of a game list. Loaded on
// demand (see GameViewerModal), as it brings chess.js and the board.
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import styled, { css, keyframes } from 'styled-components'
import { createPortal } from 'react-dom'
import { useReducedMotion } from '@mantine/hooks'
import { Chessboard } from 'react-chessboard'
import {
  TbArrowBackUp,
  TbCheck,
  TbClock,
  TbCrown,
  TbDoorExit,
  TbFlag,
  TbLink,
  TbLock,
  TbMaximize,
  TbMinimize,
  TbPlayerPauseFilled,
  TbPlayerPlayFilled,
  TbPlayerSkipBackFilled,
  TbPlayerSkipForwardFilled,
  TbPlayerTrackNextFilled,
  TbPlayerTrackPrevFilled,
  TbRepeat,
  TbVolume,
  TbVolumeOff,
  TbX,
} from 'react-icons/tb'
import { FiExternalLink } from 'react-icons/fi'
import {
  END_REASON_LABELS,
  buildReplay,
  clocksAt,
  formatClock,
  formatMoveTime,
  gameEnding,
  kingSquares,
  moveTimes,
} from '../helpers/gameReplay'
import { capturesAt, pieceJourneys } from '../helpers/pieceJourneys'
import { isDailyGame } from '../helpers/gameFormat'
import { PLATFORM_LABELS } from '../helpers/platform'
import {
  playSound,
  readMuted,
  soundFor,
  storeMuted,
} from '../helpers/moveSounds'
import { JUDGEMENTS, judgeMove, sideToMove } from '../helpers/engineAnalysis'
import {
  atLastMove,
  lastPlace,
  legalTargets,
  placeFen,
  placeMove,
  playMove,
  settledEnding,
  stepBack,
  stepForward,
} from '../helpers/explore'
import useFullScreen from '../hooks/useFullScreen'
import useCaptureFlight from '../hooks/useCaptureFlight'
import useGameAnalysis from '../hooks/useGameAnalysis'
import useLineAnalysis from '../hooks/useLineAnalysis'
import { dulled } from '../styles/dulled'
import { RESULT_COLORS, SideDot } from './GameResult'
import JudgementIcon from './JudgementIcon'
import BrilliantMark, { BRILLIANT_SQUARE, WAVE_MS } from './BrilliantMark'
import PlayerTitle from './PlayerTitle'
import PlayerHoverCard from './PlayerHoverCard'
import AnalyseOnLichess from './AnalyseOnLichess'
import { boardPieces } from './boardPieces'
import CapturedPieces from './CapturedPieces'
import EvaluationBar, { BAR_ROOM } from './EvaluationBar'
import GameAnalysis from './GameAnalysis'
import GameHeading from './GameHeading'
import TriedLine from './TriedLine'
import type { CSSProperties, ReactNode } from 'react'
import type { EndReason, Replay } from '../helpers/gameReplay'
import type { Place } from '../helpers/explore'
import type { Journeys } from '../helpers/pieceJourneys'
import type { TransformedGame } from '../helpers/transformGame'
import type { Platform } from '../helpers/platform'

const AUTOPLAY_MS = 900
// How much longer it stays on a brilliant move, for its wave and bulb.
const BRILLIANT_PAUSE_MS = WAVE_MS + 700
// How long a piece takes to glide to its square.
const GLIDE_MS = 260
// The same when jumping over several moves, with many on their way.
const JUMP_MS = 450

// `$large`: a page with the room for it (Analyse) gives the board more
// space than the game popup can.
// `$bar`: room beside the board for the evaluation bar.
const Layout = styled.div<{
  $large?: boolean
  $full?: boolean
  $bar: boolean
}>`
  --bar-room: ${({ $bar }) => ($bar ? BAR_ROOM : '0rem')};
  display: grid;
  grid-template-columns: ${({ $large, $full }) =>
    $full
      ? 'minmax(0, calc(100dvh - 13rem + var(--bar-room))) minmax(18rem, 28rem)'
      : $large
        ? 'minmax(0, calc(40rem + var(--bar-room))) minmax(15rem, 1fr)'
        : 'minmax(0, calc(min(32rem, 100dvh - 19rem) + var(--bar-room))) minmax(17rem, 1fr)'};
  gap: 1.25rem;
  align-items: stretch;
  ${({ $full }) =>
    $full &&
    'gap: 2rem; justify-content: center; align-content: center; min-height: 100%;'}

  /* Phones and narrow windows: the moves go under the board. */
  @media (max-width: 768px) {
    --bar-room: 0rem;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
  }
`

const BoardColumn = styled.div<{ $large?: boolean; $full?: boolean }>`
  /* Keeps flying pieces under the popup's own header. */
  isolation: isolate;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  /* On a short, wide screen the board is sized by the height left over:
     in the popup, under its title; on a page, under the page's own
     header (and the controls below the board either way). */
  width: 100%;
  max-width: ${({ $large, $full }) =>
    $full
      ? 'calc(100dvh - 13rem + var(--bar-room))'
      : $large
        ? 'calc(min(40rem, 100dvh - 16rem) + var(--bar-room))'
        : 'calc(min(32rem, 100dvh - 19rem) + var(--bar-room))'};
  margin: 0 auto;
  padding-right: var(--bar-room);

  /* Phones: the moves sit under the board, so leave them room too. */
  @media (max-width: 768px) {
    max-width: min(26rem, 100dvh - 23rem);
  }
`

// Over everything on the page, in the page's own colours.
const FullScreen = styled.div`
  position: fixed;
  inset: 0;
  /* Above the game popup (300), below the hover cards (400). */
  z-index: 350;
  padding: 1rem 2rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: light-dark(#e6f4ed, #0a1813);

  @media (max-width: 768px) {
    padding: 0.75rem;
  }
`

const PlayerBar = styled.div`
  /* The same height with a clock, or what takes its place, as without. */
  min-height: 1.8rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  font-size: 0.95rem;
  font-weight: 600;
`

const Who = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  ${dulled}
`

const PlayerName = styled.span`
  display: flex;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const Muted = styled.span`
  flex-shrink: 0;
  font-weight: 400;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
`

const Clock = styled.span<{ $active: boolean }>`
  margin-left: auto;
  flex-shrink: 0;
  padding: 0.15rem 0.55rem;
  border-radius: 6px;
  font-size: 1.15rem;
  /* Fits the bar's height, so games with and without clocks line up. */
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  background: light-dark(rgba(0, 0, 0, 0.07), rgba(255, 255, 255, 0.08));
  opacity: ${({ $active }) => ($active ? 1 : 0.6)};
  box-shadow: ${({ $active }) =>
    $active ? 'inset 0 0 0 1.5px var(--brand-border)' : 'none'};
`

// In the clocks' places while the visitor tries a line, which has no times.
const OwnLine = styled.span`
  margin-left: auto;
  flex-shrink: 0;
  font-size: 0.85rem;

  && {
    color: var(--own-line);
  }
`

const BackToGame = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-left: auto;
  flex-shrink: 0;
  height: 1.8rem;
  padding: 0 0.7rem;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  background: var(--own-line);

  && {
    color: light-dark(#fff, #2b1f05);
  }

  &:hover,
  &:focus-visible {
    filter: brightness(1.1);
  }
`

// What the evaluation bar is placed against.
const BoardRow = styled.div`
  position: relative;
`

const fadePiece = keyframes`
  to {
    opacity: 0.5;
  }
`

// `$own`: framed, as it shows a line of the visitor's and not the game.
// `$marked`: squares filled by a mark, whose pieces fade to let it show.
const BoardFrame = styled.div<{ $own: boolean; $marked: Array<string> }>`
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  box-shadow:
    0 0 0 ${({ $own }) => ($own ? '3px' : '0')} var(--own-line),
    0 6px 24px rgba(0, 0, 0, 0.18);

  /* A moving piece. The global "* { transition: ... !important }" theme
     rule replaces the board's own transition, which made pieces jump; this
     outranks it. Only while moving, so nothing slides back afterwards. */
  && [data-piece][style*='translate'] {
    transition: transform ${GLIDE_MS}ms cubic-bezier(0.3, 0.7, 0.25, 1) !important;
  }

  /* The coordinates keep their square's colour; the theme recolours every
     span. */
  && [data-square] span span {
    color: inherit;
  }

  ${({ $marked }) =>
    $marked.map(
      (square) => css`
        [data-square='${square}'] [data-piece] svg {
          animation: ${fadePiece} 0.25s ease-out var(--landing) both;
        }
      `,
    )}

  /* Stops the page scrolling or zooming when the board is touched. */
  touch-action: manipulation;
`

// A jump over several moves: each piece glides from where it was, wherever
// the moves in between took it. A capture is the same, for one move.
const arrive = keyframes`
  from {
    transform: translate(var(--from-x), var(--from-y));
  }
`

const Jumping = styled.div<{ $arrivals: Array<Arrival> }>`
  ${({ $arrivals }) =>
    $arrivals.map(
      ({ square, x, y }) => css`
        [data-square='${square}'] [data-piece] {
          --from-x: ${x * 100}%;
          --from-y: ${y * 100}%;
          position: relative;
          z-index: 10;
          animation: ${arrive} var(--landing) cubic-bezier(0.3, 0.7, 0.25, 1);
        }
      `,
    )}
`

// On top of a mark's own colour, which is pale on the dark theme.
const ON_MARK = 'light-dark(#fff, #14231c)'

// Over the board. A layer of its own, as a size container would hold a
// dragged piece inside it, and off the pointer.
const Marks = styled.div`
  position: absolute;
  inset: 0;
  /* Above the board's arrows (20), which would cross the symbols out. */
  z-index: 21;
  pointer-events: none;
  /* The marks size their symbols by the board's width. */
  container-type: inline-size;
`

const popMark = keyframes`
  from {
    transform: scale(0.3);
    opacity: 0;
  }
`

// What the engine made of the move: its picture alone, in the top-right corner
// of the square it landed on, clear of the piece. Placed by the square's
// column and row (0-7 from the top-left as the board is shown).
const CornerMark = styled.span<{
  $column: number
  $row: number
  $color: string
}>`
  position: absolute;
  left: ${({ $column }) => ($column + 1) * 12.5 - 5.3}%;
  top: ${({ $row }) => $row * 12.5 + 0.4}%;
  width: 5%;
  aspect-ratio: 1;
  /* An edge in the square's shade, to tell it from the piece where they
     touch. */
  filter: ${({ $color }) => {
    const edge = `drop-shadow(0 0 0.2cqi light-dark(#fff, ${$color}))`
    return `${edge} ${edge} ${edge}`
  }};
  /* Once the piece has landed. */
  animation: ${popMark} 0.25s ease-out var(--landing) backwards;

  && {
    color: ${({ $color }) => `light-dark(${$color}, #14231c)`};
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
`

// At the end of the game, a symbol filling each king's square, over the faded
// king: a crown for the winner, how they lost for the loser, and the kind of
// draw on both. Placed as above.
const SquareMark = styled.span<{
  $column: number
  $row: number
  $color: string
}>`
  position: absolute;
  left: ${({ $column }) => $column * 12.5}%;
  top: ${({ $row }) => $row * 12.5}%;
  width: 12.5%;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Scales with the board, whatever its size. */
  font-size: 7.5cqi;
  /* An edge in the square's colour, to tell the symbol from a piece as
     light or dark as it is. */
  filter: ${({ $color }) =>
    `drop-shadow(0 0 0.25cqi ${$color}) drop-shadow(0 0 0.25cqi ${$color}) drop-shadow(0 0 0.25cqi ${$color})`};
  font-weight: 800;
  line-height: 1;
  /* Once the last piece has landed. */
  animation: ${popMark} 0.25s ease-out var(--landing) backwards;

  && {
    color: white;
  }

  svg {
    width: 62%;
    height: 62%;
  }
`

const Controls = styled.div`
  display: flex;
  justify-content: center;
  gap: 0.4rem;
`

// Flip, sound and full screen: apart from the playback buttons and plainer,
// so a click meant for one group doesn't land on the other.
const Toggles = styled.div`
  flex: 3;
  display: flex;
  gap: 0.2rem;
  max-width: 11rem;
  margin-left: 0.4rem;
  padding-left: 0.8rem;
  border-left: 1px solid
    light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.12));

  button:not(:hover, :focus-visible) {
    background: none;
  }

  @media (max-width: 768px) {
    margin-left: 0.2rem;
    padding-left: 0.6rem;
  }
`

const ControlButton = styled.button<{ $primary?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  max-width: 4rem;
  height: 2.75rem;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  color: ${({ $primary }) => ($primary ? 'var(--on-brand)' : 'inherit')};
  background: ${({ $primary }) =>
    $primary
      ? 'var(--brand-fill)'
      : 'light-dark(rgba(0, 0, 0, 0.07), rgba(255, 255, 255, 0.08))'};

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }

  &:not(:disabled):hover,
  &:focus-visible {
    background: ${({ $primary }) =>
      $primary
        ? 'var(--brand-fill-hover)'
        : 'light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.14))'};
  }
`

const Side = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  min-height: 0;
`

// Fills the space beside the board on wide screens; a fixed-height strip
// under it on phones.
const MoveList = styled.ol`
  ${dulled}
  flex: 1 1 0;
  min-height: 7rem;
  margin: 0;
  padding: 0.4rem;
  list-style: none;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 2.25rem 1fr 1fr;
  align-content: start;
  gap: 0.1rem 0.25rem;
  border-radius: 10px;
  background: light-dark(rgba(0, 0, 0, 0.04), rgba(0, 0, 0, 0.22));
  font-variant-numeric: tabular-nums;

  @media (max-width: 768px) {
    flex: none;
    height: 6.5rem;
  }
`

const MoveNumber = styled.li`
  padding: 0.3rem 0.25rem;
  text-align: right;
  font-size: 0.9rem;
  font-weight: 500;
  opacity: 0.75;
`

const MoveTime = styled.span`
  float: right;
  font-size: 0.88rem;
  font-weight: 400;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;

  && {
    color: inherit;
  }

  /* On the current move's fill, faint would be unreadable. */
  [aria-current] > & {
    opacity: 0.95;
  }
`

// `$mark`: the colour of a move the engine marked. It colours the move, or
// fills its box while it's the one on the board.
const MoveButton = styled.button<{ $active: boolean; $mark?: string }>`
  width: 100%;
  padding: 0.3rem 0.5rem;
  border: none;
  border-radius: 6px;
  text-align: left;
  font: inherit;
  font-size: 0.92rem;
  font-weight: ${({ $active, $mark }) => ($active || $mark ? 700 : 500)};
  cursor: pointer;
  color: ${({ $active, $mark }) =>
    $active ? ($mark ? ON_MARK : 'var(--on-brand)') : ($mark ?? 'inherit')};
  background: ${({ $active, $mark }) =>
    $active ? ($mark ?? 'var(--brand-fill)') : 'none'};

  &:hover {
    background: ${({ $active, $mark }) =>
      $active
        ? ($mark ?? 'var(--brand-fill)')
        : 'light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.08))'};
  }
`

const SiteLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  align-self: flex-start;
  font-size: 0.88rem;
  font-weight: 600;
  color: light-dark(var(--brand), var(--brand-soft));
  text-decoration: none;

  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`

// The last row of the panel, set off by a line, its actions sharing it.
const Links = styled.div`
  ${dulled}
  display: flex;
  gap: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1));

  & > * {
    flex: 1;
    align-self: auto;
    justify-content: center;
    min-height: 2.25rem;
    padding: 0 0.5rem;
    border-radius: 8px;
    font-size: 0.85rem;
    white-space: nowrap;
  }

  & > *:hover,
  & > *:focus-visible {
    text-decoration: none;
    background: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.07));
  }
`

// Looks like SiteLink, but copies this game's address on this site.
const LinkButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  color: light-dark(var(--brand), var(--brand-soft));

  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`

const Problem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem 0;
`

// The engine's best move.
const ARROW_COLOR = '#f2b84b'

const LAST_MOVE_STYLE = { background: 'rgba(110, 231, 183, 0.6)' }
// The piece picked up, and where it can go: a dot, or a ring on a capture.
const PICKED_STYLE = { background: 'rgba(242, 184, 75, 0.55)' }
const TARGET_COLOR = 'rgba(8, 40, 28, 0.38)'
const TARGET_DOT = `radial-gradient(circle, ${TARGET_COLOR} 22%, transparent 24%)`
const TARGET_RING = `radial-gradient(circle, transparent 58%, ${TARGET_COLOR} 60%)`

// Jade squares, deeper on the dark theme.
const DARK_SQUARE = 'light-dark(#74b49b, #3f7f69)'
const LIGHT_SQUARE = 'light-dark(#e6f6ee, #c3e4d5)'
const NOTATION = {
  position: 'absolute',
  fontSize: '0.68rem',
  fontWeight: 600,
  opacity: 0.6,
} as const

// The losing king's marker says how the game was lost; in a draw both
// kings carry the kind of draw ("½" where there's no better picture).
const END_ICONS: Record<EndReason, ReactNode> = {
  checkmate: '#',
  resignation: <TbFlag />,
  timeout: <TbClock />,
  abandonment: <TbDoorExit />,
  stalemate: <TbLock />,
  repetition: <TbRepeat />,
  fiftyMoves: '50',
  timeoutVsInsufficient: <TbClock />,
  insufficientMaterial: '½',
  agreement: '½',
  other: <TbX />,
}

// "https://www.example.com/game/1" -> "example.com"
function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'the site'
  }
}

// A square's column and row (0-7 from the top-left as the board is shown).
function cellOf(square: string, orientation: 'white' | 'black') {
  const file = 'abcdefgh'.indexOf(square[0])
  const rank = Number(square[1])
  return orientation === 'white'
    ? { column: file, row: 8 - rank }
    : { column: 7 - file, row: rank - 1 }
}

// A piece on its way to a square, from so many squares across and down the
// board as shown.
interface Arrival {
  square: string
  x: number
  y: number
}

function arrivals(
  { moved }: Journeys,
  orientation: 'white' | 'black',
): Array<Arrival> {
  return moved.map(({ from, to }) => {
    const start = cellOf(from, orientation)
    const end = cellOf(to, orientation)
    return { square: to, x: start.column - end.column, y: start.row - end.row }
  })
}

type NextPlace = Place | ((place: Place) => Place)

function squareTint(color: string) {
  return { background: `color-mix(in srgb, ${color} 85%, transparent)` }
}

// Under a move's mark. Lighter on the light theme, whose mark colours are
// deep enough to swallow a dark piece.
function markTint(color: string) {
  const mix = (share: number) =>
    `color-mix(in srgb, ${color} ${share}%, transparent)`
  return { background: `light-dark(${mix(40)}, ${mix(85)})` }
}

function GameViewer({
  game,
  username,
  platform,
  shareUrl,
  onClose,
  large = false,
  titled = false,
  onFullChange,
}: {
  game: TransformedGame
  // The player whose games these are: the board starts from their side.
  username: string
  // The site the game was played on, which the players' names link to.
  // null for a game from elsewhere (a pasted PGN): the names are plain.
  platform: Platform | null
  // The address on this site that reopens the game, when there is one.
  shareUrl?: string
  // Closes the popup, as a player's name is followed to their profile.
  onClose?: () => void
  // On a page with room to spare: a bigger board.
  large?: boolean
  // The popup's title already says how the game went; full screen, which
  // covers it, says it again.
  titled?: boolean
  // Told as the viewer starts or stops filling the screen.
  onFullChange?: (full: boolean) => void
}) {
  const [copied, setCopied] = useState(false)

  // Copies the link; where the clipboard isn't available, hands it to the
  // device's share sheet instead.
  async function copyLink() {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      if ('share' in navigator) {
        await navigator
          .share({
            url: shareUrl,
            title: `${game.whitePlayer} vs ${game.blackPlayer}`,
          })
          .catch(() => {})
      }
    }
  }

  const replay = useMemo((): Replay | null => {
    try {
      return buildReplay(game.moves)
    } catch (error) {
      console.error(error)
      return null
    }
  }, [game.moves])

  const analysis = useGameAnalysis(replay, game.moves)
  const { evaluations } = analysis
  const judgements = useMemo(
    () =>
      evaluations
        .slice(1)
        .map((after, index) =>
          replay
            ? judgeMove(
                evaluations[index],
                after,
                replay.moves[index],
                index > 0 ? replay.moves[index - 1].fen : replay.startFen,
              )
            : null,
        ),
    [evaluations, replay],
  )

  const playerIsBlack =
    game.blackPlayer.toLowerCase() === username.toLowerCase()
  const [orientation, setOrientation] = useState<'white' | 'black'>(
    playerIsBlack ? 'black' : 'white',
  )
  // Where the board is: how many moves into the game (0 is the start), and
  // the visitor's own line from there, if they're trying one.
  const reducedMotion = useReducedMotion()
  // `journeys`: how the pieces got there, for captures and jumps over
  // several moves.
  const [{ place, journeys, jumps }, travel] = useReducer(
    (
      now: { place: Place; journeys: Journeys | null; jumps: number },
      { next, dropped }: { next: NextPlace; dropped: boolean },
    ) => {
      const to = typeof next === 'function' ? next(now.place) : next
      const travelled = replay && pieceJourneys(replay, now.place, to)
      // Already where it was dropped, so only what it took still moves.
      if (travelled && dropped) travelled.moved = []
      return {
        place: to,
        journeys: travelled,
        jumps: now.jumps + (travelled ? 1 : 0),
      }
    },
    { place: { ply: 0, line: null }, journeys: null, jumps: 0 },
  )
  // `dropped`: the piece was dragged there by hand.
  const setPlace = useCallback(
    (next: NextPlace, dropped = false) => travel({ next, dropped }),
    [],
  )
  const { ply, line } = place
  const fen = replay ? placeFen(replay, place) : ''
  // In the visitor's line, past the point where it leaves the game.
  const trying = Boolean(line && line.at > 0)
  // How the visitor's line ends the game, when it does.
  const ownEnding = useMemo(
    () => (trying ? settledEnding(fen) : null),
    [trying, fen],
  )
  // The last position whose piece has arrived; the arrow waits for it.
  const [landedFen, setLandedFen] = useState(fen)
  const landing = journeys && journeys.distance > 1 ? JUMP_MS : GLIDE_MS
  // Struck as the other piece gets there; at once by a dropped one, or in a
  // jump, where there's no telling which comes first.
  const hitAt =
    journeys?.distance === 1 && journeys.moved.length ? landing * 0.45 : 0
  const boardArea = useCaptureFlight(reducedMotion ? null : journeys, {
    hitAt,
    landing,
  })
  const captures = useMemo(
    () => (replay ? capturesAt(replay, place) : null),
    [replay, place],
  )
  // The square of the piece picked by a click or a drag.
  const [picked, setPicked] = useState<string | null>(null)
  const { full, toggle: toggleFull } = useFullScreen(onFullChange)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(readMuted)
  const total = replay?.moves.length ?? 0
  const daily = isDailyGame(game.time_class, game.TimeControl)
  // How long each move took. A daily game's clock comments already say so.
  const times = useMemo(
    () =>
      daily
        ? (replay?.moves ?? []).map(
            (move) => move.clock && formatMoveTime(move.clock),
          )
        : moveTimes(replay?.moves ?? [], game.TimeControl),
    [replay, daily, game.TimeControl],
  )
  const activeMove = useRef<HTMLButtonElement>(null)
  const moveList = useRef<HTMLOListElement>(null)

  // The brilliant moves of the game whose wave has been seen: it comes once
  // for each while the game is open. Never in the visitor's own line, whose
  // moves don't get the longer look that makes sure of them.
  const celebrated = useRef(new Set<number>())
  const onCelebrated = useCallback(() => {
    celebrated.current.add(ply)
  }, [ply])
  const onBrilliant = !reducedMotion && judgements[ply - 1] === 'brilliant'

  useEffect(() => {
    if (!playing) return
    if (ply >= total) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(
      () => setPlace({ ply: ply + 1, line: null }),
      AUTOPLAY_MS + (onBrilliant ? BRILLIANT_PAUSE_MS : 0),
    )
    return () => clearTimeout(timer)
  }, [playing, ply, total, setPlace, onBrilliant])

  useEffect(() => {
    setPicked(null)
    const timer = setTimeout(() => setLandedFen(fen), landing + 40)
    return () => clearTimeout(timer)
  }, [fen, landing])

  // A sound for each move shown, as on the chess sites: the move's own
  // (capture, check, castling...), and a chime on reaching the end.
  // Nothing on first showing the game, or when going back to the start.
  const shownFen = useRef(fen)
  useEffect(() => {
    if (shownFen.current === fen) return
    shownFen.current = fen
    const move = replay && placeMove(replay, place)
    if (muted || !move) return
    playSound(soundFor(move.san))
    const ended = place.line?.at ? ownEnding : place.ply === total
    if (ended) setTimeout(() => playSound('end'), 250)
  }, [fen, place, muted, replay, total, ownEnding])

  const goTo = useCallback(
    (next: Place, dropped = false) => {
      setPlaying(false)
      setPlace(next, dropped)
    },
    [setPlace],
  )

  // Arrow keys step, Home/End jump, Space plays, as on the chess sites;
  // M mutes, F fills the screen.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      // Typing in a box on the page (the Analyse page's PGN) isn't a move.
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      )
        return
      const go = (next: Place) => {
        event.preventDefault()
        goTo(next)
      }
      if (event.key === 'ArrowLeft') go(stepBack(place))
      else if (event.key === 'ArrowRight') go(stepForward(total, place))
      else if (event.key === 'Home') go({ ply: 0, line: null })
      else if (event.key === 'End') go(lastPlace(total, place))
      else if (event.key === 'f' || event.key === 'F') {
        event.preventDefault()
        toggleFull()
      } else if (event.key === 'm' || event.key === 'M') {
        event.preventDefault()
        setMuted((value) => {
          storeMuted(!value)
          return !value
        })
      } else if (
        event.key === ' ' &&
        !(event.target instanceof HTMLButtonElement)
      ) {
        event.preventDefault()
        // Playing goes on with the game, not the visitor's line.
        setPlace((value) => ({ ...value, line: null }))
        setPlaying((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [place, total, goTo, setPlace, toggleFull])

  // Keep the current move in view by scrolling the list itself.
  // scrollIntoView would also scroll the popup, and on a short phone that
  // pushes the board off the top of the screen.
  useEffect(() => {
    const list = moveList.current
    if (!list) return
    const move = activeMove.current
    if (!move) {
      list.scrollTop = 0
      return
    }
    const top = move.offsetTop - list.offsetTop
    if (top < list.scrollTop) list.scrollTop = top - 4
    else if (top + move.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = top + move.offsetHeight - list.clientHeight + 4
    // `full`: the list starts from the top again as the screen fills.
  }, [ply, full])

  const analysing = analysis.status === 'running' || analysis.status === 'done'
  // The position shown comes first, then the ones before it, which say
  // whether each move of the line was any good.
  const lineAnalysis = useLineAnalysis(
    analysing && line && !playing
      ? [
          ...line.moves
            .slice(0, line.at)
            .map((move) => move.fen)
            .reverse(),
          // The game's analysis may not have got to where the line starts.
          ...(evaluations.at(ply) || !replay
            ? []
            : [placeFen(replay, { ply, line: null })]),
        ]
      : [],
  )

  const targets = useMemo(
    () => (picked ? legalTargets(fen, picked) : []),
    [fen, picked],
  )

  const siteLink = game.url ? (
    <SiteLink href={game.url} target="_blank" rel="noopener noreferrer">
      Open on {platform ? PLATFORM_LABELS[platform] : hostOf(game.url)}{' '}
      <FiExternalLink size={14} />
    </SiteLink>
  ) : null

  if (!replay) {
    return (
      <Problem>
        <span>This game's moves couldn't be read here.</span>
        {siteLink}
      </Problem>
    )
  }

  const current = placeMove(replay, place)
  const clocks = clocksAt(replay.moves, ply)
  // Whose move it is in the position shown.
  const toMove = sideToMove(fen)
  // At the end of the game itself, and of whatever the arrows step through.
  const atEnd = ply >= total && !trying
  const atLast = atLastMove(total, place)

  const evaluationAt = (spot: Place) =>
    (spot.line?.at ? undefined : evaluations.at(spot.ply)) ??
    lineAnalysis.known.get(placeFen(replay, spot))
  const evaluation = evaluationAt(place)
  // The move shown, judged against the position it was played in.
  const previous = current ? stepBack(place) : null
  const previousEvaluation = previous ? evaluationAt(previous) : undefined
  const shownNote = {
    fen,
    evaluation,
    judgement:
      current && evaluation && previous && previousEvaluation
        ? judgeMove(
            previousEvaluation,
            evaluation,
            current,
            placeFen(replay, previous),
          )
        : null,
    before:
      previous && previousEvaluation
        ? { fen: placeFen(replay, previous), evaluation: previousEvaluation }
        : null,
    waiting: !trying
      ? 'This position is still to come.'
      : lineAnalysis.failed
        ? "The engine couldn't look at this one. Try another move."
        : 'Thinking…',
  }
  // Not while the game plays by itself, when it would only flicker.
  const bestMove =
    playing || picked || landedFen !== fen ? undefined : evaluation?.line.at(0)

  function step(next: number) {
    goTo({ ply: Math.max(0, Math.min(total, next)), line: null })
  }

  // Plays moves on the board, as far as they're legal; false if none was.
  function play(moves: Array<string>, dropped = false): boolean {
    if (!replay) return false
    let next = place
    for (const move of moves) {
      const after = playMove(replay, next, move)
      if (!after) break
      next = after
    }
    if (next === place) return false
    goTo(next, dropped)
    return true
  }

  const ownPiece = (piece: string | undefined) =>
    piece?.startsWith(toMove === 'white' ? 'w' : 'b') ?? false

  // Click a piece, then where it goes.
  function clickSquare(square: string, piece: string | undefined) {
    if (picked && picked !== square && play([picked + square])) return
    setPicked(ownPiece(piece) && picked !== square ? square : null)
  }

  function playerBar(side: 'white' | 'black') {
    // Daily games: the clock comments are time spent per move, shown on the
    // moves themselves instead of as a clock.
    const clock = daily ? null : clocks[side]
    const name = side === 'white' ? game.whitePlayer : game.blackPlayer
    const rating = side === 'white' ? game.WhiteElo : game.BlackElo
    return (
      <PlayerBar>
        <Who>
          <SideDot $side={side} title={side === 'white' ? 'White' : 'Black'} />
          <PlayerTitle name={name} platform={platform} />
          <PlayerName>
            {platform ? (
              <PlayerHoverCard
                username={name}
                platform={platform}
                timeClass={game.time_class}
                gameRating={rating ? Number(rating) : null}
                onOpen={onClose}
                fallback={name}
              />
            ) : (
              name
            )}
          </PlayerName>
          <Muted>{rating}</Muted>
        </Who>
        {captures && (
          <CapturedPieces
            side={side}
            captured={captures[side]}
            lead={side === 'white' ? captures.lead : -captures.lead}
          />
        )}
        {line &&
          (side === orientation ? (
            <BackToGame type="button" onClick={() => step(ply)}>
              <TbArrowBackUp size={16} aria-hidden />
              Back to game
            </BackToGame>
          ) : (
            <OwnLine>Your line</OwnLine>
          ))}
        {clock && !line && (
          <Clock $active={!atEnd && toMove === side}>
            {formatClock(clock)}
          </Clock>
        )}
      </PlayerBar>
    )
  }

  const top = orientation === 'white' ? 'black' : 'white'

  // Pieces still on their way.
  const jumping = landedFen !== fen && !reducedMotion ? journeys : null

  // The final position, of the game or of the visitor's line, marks the
  // kings: green for the winner, red for the
  // loser, blue-grey for a draw, each with how it ended.
  // An unfinished game ("*") has no result to mark.
  const finished = ['1-0', '0-1', '1/2-1/2'].includes(game.Result)
  const ending =
    atEnd && finished
      ? gameEnding(game.Result, game.Termination, replay.finalPosition)
      : ownEnding
  const kings = ending && current ? kingSquares(current.fen) : null
  const kingMarks =
    ending && kings
      ? (['white', 'black'] as const).map((side) => {
          const isDraw = ending.winner === null
          const won = ending.winner === side
          const square = kings[side]
          return {
            side,
            square,
            color: isDraw
              ? RESULT_COLORS.draw
              : won
                ? RESULT_COLORS.win
                : RESULT_COLORS.loss,
            icon: won ? <TbCrown /> : END_ICONS[ending.reason],
            label: isDraw
              ? `Draw: ${END_REASON_LABELS[ending.reason]}`
              : won
                ? 'Winner'
                : `Lost: ${END_REASON_LABELS[ending.reason]}`,
            ...cellOf(square, orientation),
          }
        })
      : []

  // The engine's mark on the move shown, unless the game's end is marked on
  // that same square.
  const { judgement: shownJudgement } = shownNote
  const moveMark =
    current &&
    shownJudgement &&
    !kingMarks.some((mark) => mark.square === current.to)
      ? {
          judgement: shownJudgement,
          square: current.to,
          ...JUDGEMENTS[shownJudgement],
          ...cellOf(current.to, orientation),
        }
      : null

  const viewer = (
    <Layout
      $large={large}
      $full={full}
      $bar={analysing}
      data-own-line={trying || undefined}
    >
      <BoardColumn ref={boardArea} $large={large} $full={full}>
        {playerBar(top)}
        <BoardRow>
          <BoardFrame
            $own={trying}
            style={
              {
                '--landing': `${landing}ms`,
              } as CSSProperties
            }
            $marked={kingMarks.map((mark) => mark.square)}
          >
            <Jumping $arrivals={jumping ? arrivals(jumping, orientation) : []}>
              <Chessboard
                // A fresh board for each jump, or it would guess at the pieces'
                // ways itself.
                key={jumps}
                options={{
                  id: 'game-viewer',
                  position: fen,
                  boardOrientation: orientation,
                  canDragPiece: ({ piece }) => ownPiece(piece.pieceType),
                  onPieceDrag: ({ square }) => {
                    setPlaying(false)
                    setPicked(square)
                  },
                  onPieceDragCancel: () => setPicked(null),
                  onPieceDrop: ({ sourceSquare, targetSquare }) => {
                    setPicked(null)
                    return targetSquare !== null &&
                      targetSquare !== sourceSquare
                      ? play([sourceSquare + targetSquare], true)
                      : false
                  },
                  onSquareClick: ({ square, piece }) =>
                    clickSquare(square, piece?.pieceType),
                  allowDrawingArrows: false,
                  arrows: bestMove
                    ? [
                        {
                          startSquare: bestMove.slice(0, 2),
                          endSquare: bestMove.slice(2, 4),
                          color: ARROW_COLOR,
                        },
                      ]
                    : [],
                  animationDurationInMs: GLIDE_MS,
                  showAnimations: !reducedMotion,
                  pieces: boardPieces,
                  darkSquareStyle: { backgroundColor: DARK_SQUARE },
                  lightSquareStyle: { backgroundColor: LIGHT_SQUARE },
                  darkSquareNotationStyle: { color: '#eafff5' },
                  lightSquareNotationStyle: { color: '#174536' },
                  alphaNotationStyle: { ...NOTATION, bottom: 2, right: 4 },
                  numericNotationStyle: { ...NOTATION, top: 2, left: 3 },
                  squareStyles: {
                    ...(current && {
                      [current.from]: LAST_MOVE_STYLE,
                      [current.to]: LAST_MOVE_STYLE,
                    }),
                    ...(moveMark && {
                      [moveMark.square]:
                        moveMark.judgement === 'brilliant'
                          ? BRILLIANT_SQUARE
                          : markTint(moveMark.color),
                    }),
                    // After the last move's highlight, so a king that just
                    // moved still shows its result colour.
                    ...Object.fromEntries(
                      kingMarks.map((mark) => [
                        mark.square,
                        squareTint(mark.color),
                      ]),
                    ),
                    ...Object.fromEntries(
                      targets.map(({ to, capture }) => [
                        to,
                        { background: capture ? TARGET_RING : TARGET_DOT },
                      ]),
                    ),
                    ...(picked && { [picked]: PICKED_STYLE }),
                  },
                }}
              />
            </Jumping>
            <Marks>
              {moveMark?.judgement === 'brilliant' && (
                <BrilliantMark
                  key={fen}
                  column={moveMark.column}
                  row={moveMark.row}
                  label={`${current?.san}: ${moveMark.label}`}
                  celebrate={!trying && !celebrated.current.has(ply)}
                  onCelebrated={onCelebrated}
                />
              )}
              {moveMark && moveMark.judgement !== 'brilliant' && (
                <CornerMark
                  key={fen}
                  $column={moveMark.column}
                  $row={moveMark.row}
                  $color={moveMark.color}
                  role="img"
                  aria-label={`${current?.san}: ${moveMark.label}`}
                >
                  <JudgementIcon judgement={moveMark.judgement} />
                </CornerMark>
              )}
              {kingMarks.map((mark) => (
                <SquareMark
                  key={mark.side}
                  $column={mark.column}
                  $row={mark.row}
                  $color={mark.color}
                  role="img"
                  aria-label={`${mark.side === 'white' ? 'White' : 'Black'}: ${mark.label}`}
                >
                  {mark.icon}
                </SquareMark>
              ))}
            </Marks>
          </BoardFrame>
          {analysing && (
            <EvaluationBar evaluation={evaluation} orientation={orientation} />
          )}
        </BoardRow>
        {playerBar(orientation)}

        <Controls>
          <ControlButton
            onClick={() => step(0)}
            disabled={ply === 0 && !trying}
            aria-label="First move"
          >
            <TbPlayerSkipBackFilled size={18} />
          </ControlButton>
          <ControlButton
            onClick={() => goTo(stepBack(place))}
            disabled={ply === 0 && !trying}
            aria-label="Previous move"
          >
            <TbPlayerTrackPrevFilled size={18} />
          </ControlButton>
          <ControlButton
            $primary
            onClick={() => {
              // Playing from the last move starts the game over.
              // It goes on with the game, not the visitor's line.
              setPlace({ ply: !playing && atEnd ? 0 : ply, line: null })
              setPlaying((value) => !value)
            }}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? (
              <TbPlayerPauseFilled size={18} />
            ) : (
              <TbPlayerPlayFilled size={18} />
            )}
          </ControlButton>
          <ControlButton
            onClick={() => goTo(stepForward(total, place))}
            disabled={atLast}
            aria-label="Next move"
          >
            <TbPlayerTrackNextFilled size={18} />
          </ControlButton>
          <ControlButton
            onClick={() => goTo(lastPlace(total, place))}
            disabled={atLast}
            aria-label="Last move"
          >
            <TbPlayerSkipForwardFilled size={18} />
          </ControlButton>
          <Toggles>
            <ControlButton
              onClick={() =>
                setOrientation((value) =>
                  value === 'white' ? 'black' : 'white',
                )
              }
              aria-label="Flip board"
              title="Flip board"
            >
              <TbRepeat size={18} />
            </ControlButton>
            <ControlButton
              onClick={() =>
                setMuted((value) => {
                  storeMuted(!value)
                  return !value
                })
              }
              aria-label={muted ? 'Turn sounds on' : 'Turn sounds off'}
              aria-pressed={!muted}
              aria-keyshortcuts="M"
              title={muted ? 'Unmute sounds (M)' : 'Mute sounds (M)'}
            >
              {muted ? <TbVolumeOff size={18} /> : <TbVolume size={18} />}
            </ControlButton>
            <ControlButton
              onClick={toggleFull}
              aria-label={full ? 'Leave full screen' : 'Full screen'}
              aria-keyshortcuts="F"
              title={full ? 'Leave full screen (F)' : 'Full screen (F)'}
            >
              {full ? <TbMinimize size={18} /> : <TbMaximize size={18} />}
            </ControlButton>
          </Toggles>
        </Controls>
      </BoardColumn>

      <Side>
        {(full || !titled) && <GameHeading game={game} platform={platform} />}

        <GameAnalysis
          replay={replay}
          evaluations={evaluations}
          judgements={judgements}
          status={analysis.status}
          ply={ply}
          away={trying}
          shown={shownNote}
          players={{ white: game.whitePlayer, black: game.blackPlayer }}
          platform={platform}
          tall={full}
          onStart={() => void analysis.start()}
          onStop={analysis.stop}
          onPick={step}
          onPlay={play}
        />

        <TriedLine
          line={line}
          startFen={placeFen(replay, { ply, line: null })}
          onPick={(at) => line && goTo({ ply, line: { ...line, at } })}
        />

        <MoveList ref={moveList} aria-label="Moves">
          {replay.moves.map((move, index) => {
            const active = index + 1 === ply && !trying
            const judgement = judgements.at(index)
            return (
              <li key={index} style={{ display: 'contents' }}>
                {move.color === 'w' && (
                  <MoveNumber as="span">{index / 2 + 1}.</MoveNumber>
                )}
                {/* A game that starts with Black to move (rare: set-up
                    positions) leaves White's first cell empty. */}
                {index === 0 && move.color === 'b' && (
                  <>
                    <MoveNumber as="span">1.</MoveNumber>
                    <span />
                  </>
                )}
                <MoveButton
                  ref={active ? activeMove : undefined}
                  $active={active}
                  $mark={judgement ? JUDGEMENTS[judgement].color : undefined}
                  title={judgement ? JUDGEMENTS[judgement].label : undefined}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => step(index + 1)}
                >
                  {move.san}
                  {times[index] && <MoveTime>{times[index]}</MoveTime>}
                </MoveButton>
              </li>
            )
          })}
        </MoveList>

        <AnalyseOnLichess
          pgn={game.moves}
          sourceUrl={game.url}
          sans={replay.moves.map((move) => move.san)}
          side={orientation}
          ply={ply}
        />

        {(siteLink || shareUrl) && (
          <Links>
            {siteLink}
            {shareUrl && (
              <LinkButton type="button" onClick={copyLink}>
                {copied ? <TbCheck size={15} /> : <TbLink size={15} />}
                {copied ? 'Link copied' : 'Copy link'}
              </LinkButton>
            )}
          </Links>
        )}
      </Side>
    </Layout>
  )

  // Moved to the end of the page, as the popup it may be in would hold it.
  return full
    ? createPortal(<FullScreen>{viewer}</FullScreen>, document.body)
    : viewer
}

export default GameViewer
