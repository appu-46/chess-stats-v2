// Replays one game on a board: step through the moves, jump to any of
// them, or let it play. Opened from a row of a game list. Loaded on
// demand (see GameViewerModal), as it brings chess.js and the board.
import { useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import { createPortal } from 'react-dom'
import { useReducedMotion } from '@mantine/hooks'
import { Chessboard } from 'react-chessboard'
import {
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
} from '../helpers/gameReplay'
import { formatTimeControl, isDailyGame } from '../helpers/gameFormat'
import { getTimeControls } from '../helpers/timeControls'
import useProfile from '../hooks/useProfile'
import { PLATFORM_LABELS } from '../helpers/platform'
import {
  playSound,
  readMuted,
  soundFor,
  storeMuted,
} from '../helpers/moveSounds'
import { judgeMove } from '../helpers/engineAnalysis'
import useFullScreen from '../hooks/useFullScreen'
import useGameAnalysis from '../hooks/useGameAnalysis'
import { RESULT_COLORS, SideDot } from './GameResult'
import PlayerHoverCard from './PlayerHoverCard'
import AnalyseOnLichess from './AnalyseOnLichess'
import { boardPieces } from './boardPieces'
import JudgementDots from './JudgementDots'
import EvaluationBar from './EvaluationBar'
import GameAnalysis from './GameAnalysis'
import type { ReactNode } from 'react'
import type { EndReason, Replay } from '../helpers/gameReplay'
import type { TransformedGame } from '../helpers/transformGame'
import type { Platform } from '../helpers/platform'

const AUTOPLAY_MS = 900
// How long a piece takes to glide to its square.
const GLIDE_MS = 260

// `$large`: a page with the room for it (Analyse) gives the board more
// space than the game popup can.
const Layout = styled.div<{ $large?: boolean; $full?: boolean }>`
  display: grid;
  grid-template-columns: ${({ $large, $full }) =>
    $full
      ? 'minmax(0, calc(100dvh - 13rem)) minmax(18rem, 28rem)'
      : $large
        ? 'minmax(0, 40rem) minmax(15rem, 1fr)'
        : 'minmax(0, 26rem) minmax(13rem, 1fr)'};
  gap: 1.25rem;
  align-items: stretch;
  ${({ $full }) =>
    $full &&
    'gap: 2rem; justify-content: center; align-content: center; min-height: 100%;'}

  /* Phones and narrow windows: the moves go under the board. */
  @media (max-width: 768px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
  }
`

const BoardColumn = styled.div<{ $large?: boolean; $full?: boolean }>`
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
      ? 'calc(100dvh - 13rem)'
      : $large
        ? 'min(40rem, 100dvh - 16rem)'
        : 'min(26rem, 100dvh - 19rem)'};
  margin: 0 auto;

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
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  font-size: 0.95rem;
  font-weight: 600;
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
  padding: 0.15rem 0.5rem;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
  background: light-dark(rgba(0, 0, 0, 0.07), rgba(255, 255, 255, 0.08));
  opacity: ${({ $active }) => ($active ? 1 : 0.6)};
  box-shadow: ${({ $active }) =>
    $active ? 'inset 0 0 0 1.5px var(--brand-border)' : 'none'};
`

const BoardFrame = styled.div`
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.18);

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

  /* The king badges size their symbols by the board's width. */
  container-type: inline-size;
  /* Stops the page scrolling or zooming when the board is touched. */
  touch-action: manipulation;
`

// On the last move, a round marker in the top-right corner of each king's
// square: a crown for the winner, how they lost for the loser, and the
// kind of draw on both. Placed by the square's column and row (0-7 from
// the top-left as the board is shown).
const KingBadge = styled.span<{
  $column: number
  $row: number
  $color: string
}>`
  position: absolute;
  left: ${({ $column }) => ($column + 1) * 12.5}%;
  top: ${({ $row }) => $row * 12.5}%;
  width: 6.5%;
  aspect-ratio: 1;
  transform: translate(-108%, 8%);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: ${({ $color }) => $color};
  /* The ring keeps it apart from a square tinted the same colour. */
  border: 1.5px solid white;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  /* Scales with the board (the popup's or the bigger Analyse one), so the
     symbol always fills its circle. */
  font-size: max(0.55rem, 3.7cqi);
  font-weight: 800;
  line-height: 1;
  pointer-events: auto;
  /* Once the last piece has landed. */
  animation: king-badge-pop 0.25s ease-out ${GLIDE_MS}ms backwards;

  && {
    color: white;
  }

  svg {
    width: 72%;
    height: 72%;
  }

  @keyframes king-badge-pop {
    from {
      transform: translate(-108%, 8%) scale(0.3);
      opacity: 0;
    }
  }
`

const Controls = styled.div`
  display: flex;
  justify-content: center;
  gap: 0.4rem;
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

const Summary = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.88rem;

  & > span:last-child {
    opacity: 0.65;
  }
`

// Fills the space beside the board on wide screens; a fixed-height strip
// under it on phones.
const MoveList = styled.ol`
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
  font-size: 0.85rem;
  opacity: 0.45;
`

const MoveTime = styled.span`
  float: right;
  font-size: 0.78rem;
  font-weight: 400;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
`

// The dots after a move the engine marked.
const MoveMark = styled.span`
  margin-left: 0.45rem;
`

const MoveButton = styled.button<{ $active: boolean }>`
  width: 100%;
  padding: 0.3rem 0.5rem;
  border: none;
  border-radius: 6px;
  text-align: left;
  font: inherit;
  font-size: 0.92rem;
  font-weight: ${({ $active }) => ($active ? 700 : 500)};
  cursor: pointer;
  color: ${({ $active }) => ($active ? 'var(--on-brand)' : 'inherit')};
  background: ${({ $active }) => ($active ? 'var(--brand-fill)' : 'none')};

  &:hover {
    background: ${({ $active }) =>
      $active
        ? 'var(--brand-fill)'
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

const Links = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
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

// A player's title (GM, IM...) beside their name. Games from chess.com
// don't carry titles, so they're looked up with the profile (cached, so
// it's shared with the profile pages and the hover card). Lichess games
// don't need the lookup, but it costs nothing from the cache.
const TitleBadge = styled.span`
  flex-shrink: 0;
  padding: 0.1rem 0.4rem;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: #fff;
  background: #7d2828;
`

function PlayerTitle({
  name,
  platform,
}: {
  name: string
  platform: Platform | null
}) {
  const { data } = useProfile(
    platform ? name : undefined,
    platform ?? undefined,
  )
  if (!data?.title) return null
  return <TitleBadge>{data.title}</TitleBadge>
}

function squareTint(color: string) {
  return { background: `color-mix(in srgb, ${color} 62%, transparent)` }
}

function GameViewer({
  game,
  username,
  platform,
  shareUrl,
  onClose,
  large = false,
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
            ? judgeMove(evaluations[index], after, replay.moves[index])
            : null,
        ),
    [evaluations, replay],
  )

  const playerIsBlack =
    game.blackPlayer.toLowerCase() === username.toLowerCase()
  const [orientation, setOrientation] = useState<'white' | 'black'>(
    playerIsBlack ? 'black' : 'white',
  )
  // How many moves have been played on the board: 0 is the start.
  const [ply, setPly] = useState(0)
  // The last move whose piece has arrived; the arrow waits for it.
  const [landedPly, setLandedPly] = useState(0)
  const reducedMotion = useReducedMotion()
  const { full, toggle: toggleFull } = useFullScreen(onFullChange)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(readMuted)
  const total = replay?.moves.length ?? 0
  const daily = isDailyGame(game.time_class, game.TimeControl)
  const activeMove = useRef<HTMLButtonElement>(null)
  const moveList = useRef<HTMLOListElement>(null)

  useEffect(() => {
    if (!playing) return
    if (ply >= total) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => setPly((value) => value + 1), AUTOPLAY_MS)
    return () => clearTimeout(timer)
  }, [playing, ply, total])

  useEffect(() => {
    const timer = setTimeout(() => setLandedPly(ply), GLIDE_MS + 40)
    return () => clearTimeout(timer)
  }, [ply])

  // A sound for each move shown, as on the chess sites: the move's own
  // (capture, check, castling...), and a chime on reaching the end.
  // Nothing on first showing the game, or when going back to the start.
  const shownPly = useRef(ply)
  useEffect(() => {
    if (shownPly.current === ply) return
    shownPly.current = ply
    if (muted || !replay || ply === 0) return
    playSound(soundFor(replay.moves[ply - 1].san))
    if (ply === total) setTimeout(() => playSound('end'), 250)
  }, [ply, muted, replay, total])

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
      const go = (next: number) => {
        event.preventDefault()
        setPlaying(false)
        setPly(Math.max(0, Math.min(total, next)))
      }
      if (event.key === 'ArrowLeft') go(ply - 1)
      else if (event.key === 'ArrowRight') go(ply + 1)
      else if (event.key === 'Home') go(0)
      else if (event.key === 'End') go(total)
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
        setPlaying((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ply, total, toggleFull])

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

  const current = ply > 0 ? replay.moves[ply - 1] : null
  const clocks = clocksAt(replay.moves, ply)
  // Whose move it is in the position shown.
  const toMove = current ? (current.color === 'w' ? 'black' : 'white') : 'white'
  const atEnd = ply >= total
  const analysing = analysis.status === 'running' || analysis.status === 'done'
  // Not while the game plays by itself, when it would only flicker.
  const bestMove =
    playing || landedPly !== ply ? undefined : evaluations.at(ply)?.line.at(0)

  function step(next: number) {
    setPlaying(false)
    setPly(Math.max(0, Math.min(total, next)))
  }

  function playerBar(side: 'white' | 'black') {
    // Daily games: the clock comments are time spent per move, shown on the
    // moves themselves instead of as a clock.
    const clock = daily ? null : clocks[side]
    const name = side === 'white' ? game.whitePlayer : game.blackPlayer
    const rating = side === 'white' ? game.WhiteElo : game.BlackElo
    return (
      <PlayerBar>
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
        {clock && (
          <Clock $active={!atEnd && toMove === side}>
            {formatClock(clock)}
          </Clock>
        )}
      </PlayerBar>
    )
  }

  const top = orientation === 'white' ? 'black' : 'white'

  // "Blitz · 3+2", "Daily · 3 days per move", or just the class when the
  // platform's own names aren't known (a pasted PGN).
  const controlLabel =
    (platform &&
      getTimeControls(platform).find(
        (entry) => entry.timeClass === game.time_class,
      )?.label) ||
    game.time_class.charAt(0).toUpperCase() + game.time_class.slice(1)
  const timeFormat = daily
    ? `${controlLabel} · ${formatTimeControl(game.TimeControl)} per move`
    : formatTimeControl(game.TimeControl) === '—'
      ? controlLabel
      : `${controlLabel} · ${formatTimeControl(game.TimeControl)}`

  // The final position marks the kings: green for the winner, red for the
  // loser, blue-grey for a draw, each with how it ended.
  // An unfinished game ("*") has no result to mark.
  const finished = ['1-0', '0-1', '1/2-1/2'].includes(game.Result)
  const ending =
    atEnd && finished
      ? gameEnding(game.Result, game.Termination, replay.finalPosition)
      : null
  const kings = ending && current ? kingSquares(current.fen) : null
  const kingMarks =
    ending && kings
      ? (['white', 'black'] as const).map((side) => {
          const isDraw = ending.winner === null
          const won = ending.winner === side
          const square = kings[side]
          const file = 'abcdefgh'.indexOf(square[0])
          const rank = Number(square[1])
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
            column: orientation === 'white' ? file : 7 - file,
            row: orientation === 'white' ? 8 - rank : rank - 1,
          }
        })
      : []

  const viewer = (
    <Layout $large={large} $full={full}>
      <BoardColumn $large={large} $full={full}>
        {playerBar(top)}
        <BoardFrame>
          <Chessboard
            options={{
              id: 'game-viewer',
              position: current ? current.fen : replay.startFen,
              boardOrientation: orientation,
              allowDragging: false,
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
              squareStyles: current
                ? {
                    [current.from]: LAST_MOVE_STYLE,
                    [current.to]: LAST_MOVE_STYLE,
                    // After the last move's highlight, so a king that just
                    // moved still shows its result colour.
                    ...Object.fromEntries(
                      kingMarks.map((mark) => [
                        mark.square,
                        squareTint(mark.color),
                      ]),
                    ),
                  }
                : {},
            }}
          />
          {kingMarks.map((mark) => (
            <KingBadge
              key={mark.side}
              $column={mark.column}
              $row={mark.row}
              $color={mark.color}
              title={mark.label}
              role="img"
              aria-label={`${mark.side === 'white' ? 'White' : 'Black'}: ${mark.label}`}
            >
              {mark.icon}
            </KingBadge>
          ))}
        </BoardFrame>
        {playerBar(orientation)}
        {analysing && (
          <EvaluationBar
            evaluation={evaluations.at(ply)}
            orientation={orientation}
          />
        )}

        <Controls>
          <ControlButton
            onClick={() => step(0)}
            disabled={ply === 0}
            aria-label="First move"
          >
            <TbPlayerSkipBackFilled size={18} />
          </ControlButton>
          <ControlButton
            onClick={() => step(ply - 1)}
            disabled={ply === 0}
            aria-label="Previous move"
          >
            <TbPlayerTrackPrevFilled size={18} />
          </ControlButton>
          <ControlButton
            $primary
            onClick={() => {
              // Playing from the last move starts the game over.
              if (!playing && atEnd) setPly(0)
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
            onClick={() => step(ply + 1)}
            disabled={atEnd}
            aria-label="Next move"
          >
            <TbPlayerTrackNextFilled size={18} />
          </ControlButton>
          <ControlButton
            onClick={() => step(total)}
            disabled={atEnd}
            aria-label="Last move"
          >
            <TbPlayerSkipForwardFilled size={18} />
          </ControlButton>
          <ControlButton
            onClick={() =>
              setOrientation((value) => (value === 'white' ? 'black' : 'white'))
            }
            aria-label="Flip board"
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
        </Controls>
      </BoardColumn>

      <Side>
        <Summary>
          <strong>
            {[game.Result, game.Termination].filter(Boolean).join(' · ')}
          </strong>
          <span>{timeFormat}</span>
          {game.opening && <span>{game.opening}</span>}
        </Summary>

        <GameAnalysis
          replay={replay}
          evaluations={evaluations}
          judgements={judgements}
          status={analysis.status}
          ply={ply}
          players={{ white: game.whitePlayer, black: game.blackPlayer }}
          onStart={() => void analysis.start()}
          onStop={analysis.stop}
          onPick={step}
        />

        <MoveList ref={moveList} aria-label="Moves">
          {replay.moves.map((move, index) => {
            const active = index + 1 === ply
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
                  aria-current={active ? 'step' : undefined}
                  onClick={() => step(index + 1)}
                >
                  {move.san}
                  {judgement && (
                    <MoveMark>
                      <JudgementDots judgement={judgement} inherit={active} />
                    </MoveMark>
                  )}
                  {daily && move.clock && (
                    <MoveTime>{formatMoveTime(move.clock)}</MoveTime>
                  )}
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
