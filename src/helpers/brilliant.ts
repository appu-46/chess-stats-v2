// Spots brilliant moves: a sacrifice that works. The engine only says how
// good a move is; whether it gives something up is worked out here from the
// captures it allows.
import { Chess } from 'chess.js'

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

// What the side to move wins by capturing on a square, with both sides
// taking back there, cheapest piece first, for as long as it pays.
function winsOn(chess: Chess, square: string): number {
  const captures = chess
    .moves({ verbose: true })
    .filter((move) => move.to === square && move.captured)
    .sort((a, b) => VALUES[a.piece] - VALUES[b.piece])
  const capture = captures.at(0)
  if (!capture?.captured) return 0
  chess.move(capture)
  const gain = VALUES[capture.captured] - winsOn(chess, square)
  chess.undo()
  return Math.max(0, gain)
}

// The most the side to move can win by a capture. Pawns don't count.
// `allowance` is taken off what's won on its square.
function mostWon(
  chess: Chess,
  allowance?: { square: string; value: number },
): number {
  const squares = new Set(
    chess
      .moves({ verbose: true })
      .filter((move) => move.captured && move.captured !== 'p')
      .map((move) => move.to),
  )
  return Math.max(
    0,
    ...[...squares].map(
      (square) =>
        winsOn(chess, square) -
        (allowance?.square === square ? allowance.value : 0),
    ),
  )
}

// What the opponent was already threatening to win before the move.
function alreadyLost(fen: string): number {
  const fields = fen.split(' ')
  // In check the threat is to the king, not to a piece.
  if (new Chess(fen).inCheck()) return 0
  fields[1] = fields[1] === 'w' ? 'b' : 'w'
  fields[3] = '-'
  return mostWon(new Chess(fields.join(' ')))
}

const ROOK = VALUES.r

// How much material a move offers, in pawns, less what it took: 3 for a
// knight left to be taken, 0 for an even trade. A minor piece that was
// hanging anyway isn't an offer (leaving a rook or queen to be taken is), nor
// is a move that was the only one there was.
export function materialOffered(
  fen: string,
  move: { from: string; to: string; promotion?: string },
): number {
  try {
    const chess = new Chess(fen)
    if (chess.moves().length < 2) return 0
    const { captured, promotion } = chess.move({ promotion: 'q', ...move })
    // A pawn just promoted and taken back only cost the pawn.
    const lost = mostWon(
      chess,
      promotion ? { square: move.to, value: VALUES[promotion] - 1 } : undefined,
    )
    if (lost === 0 || (lost < ROOK && alreadyLost(fen) >= lost)) return 0
    return lost - (captured ? VALUES[captured] : 0)
  } catch {
    // Not a position or move the rules allow: nothing to say.
    return 0
  }
}
