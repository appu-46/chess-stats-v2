// Turns a chess engine's output into what the game viewer shows: who is
// better in each position, which moves were mistakes, and how accurately
// each side played. The engine itself is in services/engine.ts.
//
// The formulas are Lichess's (https://lichess.org/page/accuracy), so the
// marks and accuracies read much like the ones there. They won't match
// exactly, as the engine there searches deeper.
import { Chess } from 'chess.js'
import { materialOffered } from './brilliant'
import type { ReplayMove } from './gameReplay'

export type Side = 'white' | 'black'

export interface Evaluation {
  // Centipawns from White's side: 100 is White a pawn up. Not used when
  // there is a forced mate.
  cp: number
  // A forced mate, in this many moves; 0 when it's already on the board.
  mate: { winner: Side; moves: number } | null
  // The engine's best line from here, as "e2e4" moves. Empty when the game
  // is over.
  line: Array<string>
}

export type Judgement = 'brilliant' | 'inaccuracy' | 'mistake' | 'blunder'

export const JUDGEMENTS: Record<
  Judgement,
  { label: string; plural: string; color: string }
> = {
  brilliant: {
    label: 'Brilliant',
    plural: 'Brilliant moves',
    color: 'light-dark(#0b7391, #86e1f7)',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    plural: 'Inaccuracies',
    color: 'light-dark(#8a6500, #ecd06f)',
  },
  mistake: {
    label: 'Mistake',
    plural: 'Mistakes',
    color: 'light-dark(#bd4b10, #f59a5c)',
  },
  blunder: {
    label: 'Blunder',
    plural: 'Blunders',
    color: 'light-dark(#c01f4a, #ff7d98)',
  },
}

export function sideToMove(fen: string): Side {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white'
}

const other = (side: Side): Side => (side === 'white' ? 'black' : 'white')

// Reads one "info" line of the engine's (UCI) output. The engine scores for
// the side to move; this turns it to White's side. null for lines without
// a settled score.
export function parseInfo(line: string, toMove: Side): Evaluation | null {
  if (!line.startsWith('info ') || /\b(lower|upper)bound\b/.test(line))
    return null
  const score = line.match(/\bscore (cp|mate) (-?\d+)/)
  if (!score) return null
  const value = Number(score[2])
  const pv = line.match(/\bpv (.+)$/)
  const moves = pv ? pv[1].trim().split(/\s+/) : []
  if (score[1] === 'mate') {
    return {
      cp: 0,
      mate: {
        winner: value > 0 ? toMove : other(toMove),
        moves: Math.abs(value),
      },
      line: moves,
    }
  }
  // `|| 0` turns -0 into 0.
  return {
    cp: (toMove === 'white' ? value : -value) || 0,
    mate: null,
    line: moves,
  }
}

// "+1.3", "-0.4", "0.0"; "M3" / "-M3" for a mate, "1-0" once it's mate.
export function formatEvaluation({ cp, mate }: Evaluation): string {
  if (mate) {
    if (mate.moves === 0) return mate.winner === 'white' ? '1-0' : '0-1'
    return `${mate.winner === 'white' ? '' : '-'}M${mate.moves}`
  }
  const pawns = (Math.abs(cp) / 100).toFixed(1)
  if (pawns === '0.0') return pawns
  return `${cp > 0 ? '+' : '-'}${pawns}`
}

const MAX_CP = 1000

// White's chance of winning, 0-100, from the evaluation. A pawn matters a
// lot in an even game and hardly at all in a won one. A mate counts as
// ten pawns, so missing one while still winning easily is no blunder.
export function winPercent({ cp, mate }: Evaluation): number {
  const capped = mate
    ? mate.winner === 'white'
      ? MAX_CP
      : -MAX_CP
    : Math.max(-MAX_CP, Math.min(MAX_CP, cp))
  return 100 / (1 + Math.exp(-0.00368208 * capped))
}

// How much of their winning chances a move cost the player who made it.
function winPercentLost(
  before: Evaluation,
  after: Evaluation,
  side: Side,
): number {
  const lost = winPercent(before) - winPercent(after)
  return side === 'white' ? lost : -lost
}

// Whether a move is the one the engine would have played.
function isChoice(
  before: Evaluation,
  move: Pick<ReplayMove, 'from' | 'to'>,
): boolean {
  return before.line.at(0)?.slice(0, 4) === move.from + move.to
}

// A sacrifice that works: it offers at least a rook for a knight, is as good
// as the engine's choice, and leaves the player no worse than level. In a
// game already won it only counts when it forces mate.
function isBrilliant(
  before: Evaluation,
  after: Evaluation,
  move: Pick<ReplayMove, 'from' | 'to' | 'color'>,
  fen: string,
): boolean {
  const side = move.color === 'w' ? 'white' : 'black'
  const chance = (evaluation: Evaluation) =>
    side === 'white' ? winPercent(evaluation) : 100 - winPercent(evaluation)
  // The score wobbles a little from one look to the next. That mustn't take
  // the mark off the engine's own choice, so it gets more leeway.
  const allowed = isChoice(before, move) ? 5 : 2
  if (winPercentLost(before, after, side) >= allowed || chance(after) < 45)
    return false
  const mates = after.mate?.winner === side
  if (chance(before) > 90 && !mates) return false
  return materialOffered(fen, move) >= (mates ? 3 : 2)
}

// Whether a move called brilliant still is after a longer look. Two moves
// about as good as each other can swap places between looks, so it gets the
// leeway of the engine's own choice: only a real flaw takes the mark away.
export function staysBrilliant(
  before: Evaluation,
  after: Evaluation,
  move: Pick<ReplayMove, 'from' | 'to' | 'color'>,
  fen: string,
): boolean {
  return isBrilliant(
    { ...before, line: [move.from + move.to] },
    after,
    move,
    fen,
  )
}

// null for a move that was fine. `fen` is the position it was played in;
// without it, no move is found brilliant.
export function judgeMove(
  before: Evaluation,
  after: Evaluation,
  move: Pick<ReplayMove, 'from' | 'to' | 'color'>,
  fen?: string,
): Judgement | null {
  if (fen && isBrilliant(before, after, move, fen)) return 'brilliant'
  // The engine's own choice is never a mistake, even when a look one move
  // further on changed its mind about the position.
  if (isChoice(before, move)) return null
  const lost = winPercentLost(
    before,
    after,
    move.color === 'w' ? 'white' : 'black',
  )
  if (lost >= 15) return 'blunder'
  if (lost >= 10) return 'mistake'
  if (lost >= 5) return 'inaccuracy'
  return null
}

// The next of a side's moves marked this way, after `ply` moves of the game,
// starting over from the first once past the last. Given as the number of
// moves to show; null when there is none.
export function nextMarked(
  moves: Array<Pick<ReplayMove, 'color'>>,
  judgements: Array<Judgement | null>,
  side: Side,
  kind: Judgement,
  ply: number,
): number | null {
  const plies = judgements.flatMap((judgement, index) =>
    judgement === kind &&
    (moves[index].color === 'w' ? 'white' : 'black') === side
      ? [index + 1]
      : [],
  )
  return plies.find((entry) => entry > ply) ?? plies.at(0) ?? null
}

function moveAccuracy(lost: number): number {
  if (lost <= 0) return 100
  const accuracy =
    103.1668100711649 * Math.exp(-0.04354415386753951 * lost) -
    3.166924740191411 +
    1
  return Math.max(0, Math.min(100, accuracy))
}

function deviation(values: Array<number>): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return Math.sqrt(
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  )
}

export interface SideReport {
  // 0-100, or null for a side that made no moves.
  accuracy: number | null
  counts: Record<Judgement, number>
}

// Both players' accuracy and mistakes. `evaluations` holds the start
// position's, then one for the position after each move.
export function reportGame(
  moves: Array<ReplayMove>,
  evaluations: Array<Evaluation>,
): Record<Side, SideReport> {
  const chances = evaluations.map(winPercent)
  // Moves made while the game was swinging count for more than those in a
  // position nobody could spoil.
  const size = Math.max(2, Math.min(8, Math.floor(moves.length / 10)))

  function report(side: Side): SideReport {
    const counts = { brilliant: 0, inaccuracy: 0, mistake: 0, blunder: 0 }
    let weighted = 0
    let weights = 0
    let inverses = 0
    let count = 0
    moves.forEach((move, index) => {
      if ((move.color === 'w' ? 'white' : 'black') !== side) return
      const before = evaluations[index]
      const after = evaluations[index + 1]
      const judgement = judgeMove(
        before,
        after,
        move,
        index > 0 ? moves[index - 1].fen : undefined,
      )
      if (judgement) counts[judgement]++

      const end = Math.max(size, index + 2)
      const weight = Math.max(
        0.5,
        Math.min(12, deviation(chances.slice(end - size, end))),
      )
      const accuracy = moveAccuracy(winPercentLost(before, after, side))
      weighted += accuracy * weight
      weights += weight
      inverses += 1 / Math.max(1, accuracy)
      count++
    })
    return {
      // Halfway between the weighted and the harmonic mean; the second
      // makes a few terrible moves tell.
      accuracy: count ? (weighted / weights + count / inverses) / 2 : null,
      counts,
    }
  }

  return { white: report('white'), black: report('black') }
}

// The engine's "g1f3" moves as a player writes them ("Nf3"), from the
// position given. Stops at a move that can't be played there.
export function lineToSans(
  fen: string,
  line: Array<string>,
  limit = 8,
): Array<string> {
  const sans: Array<string> = []
  try {
    const chess = new Chess(fen)
    for (const move of line.slice(0, limit)) {
      sans.push(
        chess.move({
          from: move.slice(0, 2),
          to: move.slice(2, 4),
          promotion: move[4],
        }).san,
      )
    }
  } catch {
    // What was read so far still stands.
  }
  return sans
}

// The number to write before each move of a line: "12. ", "" for Black's
// reply, or "12… " when the line starts with Black.
export function moveLabels(fen: string, count: number): Array<string> {
  let number = Number(fen.split(' ')[5]) || 1
  let white = sideToMove(fen) === 'white'
  return Array.from({ length: count }, (_, index) => {
    const label = white ? `${number}. ` : index === 0 ? `${number}… ` : ''
    if (!white) number++
    white = !white
    return label
  })
}

// A line with its move numbers: "12. Nf3 d5 13. e4", or "12… d5 13. e4"
// when Black is to move.
export function numberLine(fen: string, sans: Array<string>): string {
  const labels = moveLabels(fen, sans.length)
  return sans.map((san, index) => labels[index] + san).join(' ')
}
