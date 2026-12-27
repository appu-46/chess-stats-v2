// Which piece is which in the game viewer: where each goes when the board
// moves on, and what has been captured. Comparing two positions can't tell
// one rook from the other; the moves in between can.
import { Chess } from 'chess.js'
import type { Place } from './explore'
import type { Side } from './engineAnalysis'
import type { Replay, ReplayMove } from './gameReplay'

// A captured piece: known by the square it started the game on, and what it
// was when it was taken, as the board writes it ("wP", "bN"...).
export interface Captured {
  id: string
  piece: string
}

// The squares of the move that took a piece.
interface Hit {
  from: string
  to: string
}

export interface Journeys {
  // How many moves apart the two places are.
  distance: number
  // On the board before and after, on another square.
  moved: Array<{ from: string; to: string }>
  // Only on the board before (captured in between)...
  gone: Array<Captured & { square: string; hit: Hit }>
  // ...or only after (the captures taken back).
  back: Array<Captured & { square: string }>
}

const movesTo = (replay: Replay, { ply, line }: Place): Array<ReplayMove> => [
  ...replay.moves.slice(0, ply),
  ...(line?.moves.slice(0, line.at) ?? []),
]

// The pieces by square, and the ones taken, in order, with what took each.
function track(startFen: string, moves: Array<ReplayMove>) {
  const pieces = new Map<string, Captured>()
  const taken: Array<Captured> = []
  const hits = new Map<string, Hit>()
  for (const cell of new Chess(startFen).board().flat())
    if (cell)
      pieces.set(cell.square, {
        id: cell.square,
        piece: cell.color + cell.type.toUpperCase(),
      })

  const carry = (from: string, to: string) => {
    const piece = pieces.get(from)
    if (!piece) return
    pieces.delete(from)
    pieces.set(to, piece)
  }
  const take = (square: string, hit: Hit) => {
    const piece = pieces.get(square)
    if (!piece) return
    pieces.delete(square)
    taken.push(piece)
    hits.set(piece.id, hit)
  }
  for (const { from, to, san, color } of moves) {
    // En passant: the pawn taken is beside the one that takes it.
    const pawn = pieces.get(from)?.piece[1] === 'P'
    if (pawn && from[0] !== to[0] && !pieces.has(to))
      take(to[0] + from[1], { from, to })
    take(to, { from, to })
    carry(from, to)
    if (san.startsWith('O-O-O')) carry(`a${from[1]}`, `d${from[1]}`)
    else if (san.startsWith('O-O')) carry(`h${from[1]}`, `f${from[1]}`)
    const promoted = /=([QRBN])/.exec(san)?.[1]
    const piece = pieces.get(to)
    if (promoted && piece) pieces.set(to, { ...piece, piece: color + promoted })
  }
  return { pieces, taken, hits }
}

// Null for a single move that takes nothing, which the board animates well
// by itself.
export function pieceJourneys(
  replay: Replay,
  before: Place,
  after: Place,
): Journeys | null {
  const old = movesTo(replay, before)
  const next = movesTo(replay, after)
  let shared = 0
  while (
    shared < Math.min(old.length, next.length) &&
    old[shared].fen === next[shared].fen
  )
    shared++
  const distance = old.length + next.length - 2 * shared
  if (distance === 0) return null

  const was = track(replay.startFen, old).pieces
  const { pieces: is, hits } = track(replay.startFen, next)
  const squareNow = new Map([...is].map(([square, { id }]) => [id, square]))
  const known = new Set([...was.values()].map(({ id }) => id))
  const journeys: Journeys = { distance, moved: [], gone: [], back: [] }
  for (const [square, piece] of was) {
    const to = squareNow.get(piece.id)
    const hit = hits.get(piece.id)
    if (hit) journeys.gone.push({ ...piece, square, hit })
    else if (to && to !== square) journeys.moved.push({ from: square, to })
  }
  for (const [square, piece] of is)
    if (!known.has(piece.id)) journeys.back.push({ ...piece, square })

  if (distance === 1 && !journeys.gone.length && !journeys.back.length)
    return null
  return journeys
}

const ORDER = 'PNBRQ'
const VALUES: Record<string, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 }

// What each side has captured so far, pawns first, and how many points
// White is ahead on the board (behind, when negative).
export function capturesAt(
  replay: Replay,
  place: Place,
): Record<Side, Array<Captured>> & { lead: number } {
  const { pieces, taken } = track(replay.startFen, movesTo(replay, place))
  const by = (color: string) =>
    taken
      .filter(({ piece }) => piece[0] === color)
      .sort((a, b) => ORDER.indexOf(a.piece[1]) - ORDER.indexOf(b.piece[1]))
  let lead = 0
  for (const { piece } of pieces.values())
    lead += (piece[0] === 'w' ? 1 : -1) * VALUES[piece[1]]
  return { white: by('b'), black: by('w'), lead }
}
