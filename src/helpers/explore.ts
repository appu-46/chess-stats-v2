// Trying other moves in the game viewer. The viewer is always somewhere in
// the game (`ply` moves in); the visitor's own line, when there is one,
// branches off from there. One line at a time: a new one replaces it.
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import type { Evaluation } from './engineAnalysis'
import type { GameEnding, Replay, ReplayMove } from './gameReplay'

export interface Line {
  moves: Array<ReplayMove>
  // How many of them are on the board; 0 is where the line branches off.
  at: number
}

export interface Place {
  ply: number
  line: Line | null
}

export function placeFen(replay: Replay, { ply, line }: Place): string {
  if (line && line.at > 0) return line.moves[line.at - 1].fen
  return ply > 0 ? replay.moves[ply - 1].fen : replay.startFen
}

// The move that led to the position shown; null at the start of the game.
export function placeMove(
  replay: Replay,
  { ply, line }: Place,
): ReplayMove | null {
  if (line && line.at > 0) return line.moves[line.at - 1]
  return ply > 0 ? replay.moves[ply - 1] : null
}

// Where the piece on a square can go, and which of those are captures.
export function legalTargets(
  fen: string,
  square: string,
): Array<{ to: string; capture: boolean }> {
  try {
    return new Chess(fen)
      .moves({ square: square as Square, verbose: true })
      .map((move) => ({ to: move.to, capture: Boolean(move.captured) }))
  } catch {
    return []
  }
}

// Plays a move ("e2e4") from the place shown, or null when it isn't legal.
// The move that comes next anyway, in the game or in the line, just steps
// on to it. A pawn reaching the end becomes a queen unless the move says
// otherwise ("e7e8n").
export function playMove(
  replay: Replay,
  place: Place,
  uci: string,
): Place | null {
  const from = uci.slice(0, 2)
  const to = uci.slice(2, 4)
  let played: ReplayMove
  try {
    const move = new Chess(placeFen(replay, place)).move({
      from,
      to,
      promotion: uci.charAt(4) || 'q',
    })
    played = {
      san: move.san,
      from: move.from,
      to: move.to,
      fen: move.after,
      color: move.color,
      clock: null,
    }
  } catch {
    return null
  }

  const { ply, line } = place
  if (line && line.moves.at(line.at)?.san === played.san)
    return { ply, line: { ...line, at: line.at + 1 } }
  if (!line?.at && replay.moves.at(ply)?.san === played.san)
    return { ply: ply + 1, line: null }
  const moves = [...(line?.moves.slice(0, line.at) ?? []), played]
  return { ply, line: { moves, at: moves.length } }
}

export function stepBack({ ply, line }: Place): Place {
  if (line && line.at > 0) return { ply, line: { ...line, at: line.at - 1 } }
  return { ply: Math.max(0, ply - 1), line: null }
}

export function stepForward(total: number, { ply, line }: Place): Place {
  if (line)
    return {
      ply,
      line: { ...line, at: Math.min(line.moves.length, line.at + 1) },
    }
  return { ply: Math.min(total, ply + 1), line: null }
}

// The end of the line being tried, or else of the game.
export function lastPlace(total: number, { ply, line }: Place): Place {
  return line
    ? { ply, line: { ...line, at: line.moves.length } }
    : { ply: total, line: null }
}

export function atLastMove(total: number, { ply, line }: Place): boolean {
  return line ? line.at === line.moves.length : ply >= total
}

// How the game would end in this position, by the rules alone; null while
// there's play left.
export function settledEnding(fen: string): GameEnding | null {
  const chess = new Chess(fen)
  if (chess.isCheckmate())
    return {
      winner: chess.turn() === 'w' ? 'black' : 'white',
      reason: 'checkmate',
    }
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' }
  if (chess.isInsufficientMaterial())
    return { winner: null, reason: 'insufficientMaterial' }
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fiftyMoves' }
  return null
}

// The evaluation of a position the rules have already settled, which the
// engine has nothing to say about; null while there's play left.
export function settledPosition(fen: string): Evaluation | null {
  const ending = settledEnding(fen)
  if (!ending) return null
  const { winner } = ending
  return { cp: 0, mate: winner && { winner, moves: 0 }, line: [] }
}
