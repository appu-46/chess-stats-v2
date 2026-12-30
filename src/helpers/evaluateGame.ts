// Goes through a game's positions with the engine: a quick look at each, and
// a longer one at those on either side of any move it would mark, so that a
// mark rests on more than a passing doubt.
import { judgeMove, staysBrilliant } from './engineAnalysis'
import type { Evaluation } from './engineAnalysis'
import type { ReplayMove } from './gameReplay'

export async function evaluateGame({
  startFen,
  moves,
  ending,
  evaluate,
  onProgress,
}: {
  startFen: string
  moves: Array<ReplayMove>
  // The final position's, when the rules have settled it.
  ending: Evaluation | null
  evaluate: (fen: string, closely?: boolean) => Promise<Evaluation>
  // Called with all there is so far; false stops the work.
  onProgress: (evaluations: Array<Evaluation>) => boolean
}): Promise<Array<Evaluation>> {
  const fens = [startFen, ...moves.map((move) => move.fen)]
  const results: Array<Evaluation> = []
  // The longer looks taken, by position.
  const close = new Map<number, Evaluation>()
  if (ending) close.set(fens.length - 1, ending)

  async function lookClosely(index: number): Promise<Evaluation> {
    const known = close.get(index)
    if (known) return known
    const evaluation = await evaluate(fens[index], true)
    close.set(index, evaluation)
    return evaluation
  }

  // Makes sure of the move that led to this position.
  async function makeSure(index: number): Promise<void> {
    if (index < 1 || (close.has(index - 1) && close.has(index))) return
    const move = moves[index - 1]
    const fen = fens[index - 1]
    const mark = judgeMove(results[index - 1], results[index], move, fen)
    if (!mark) return
    const before = await lookClosely(index - 1)
    const after = await lookClosely(index)
    // Still brilliant, if only about as good as the engine's own choice:
    // shown as that choice, so the mark holds from one analysis to the next.
    const played = move.from + move.to
    results[index - 1] =
      mark === 'brilliant' &&
      before.line.at(0)?.slice(0, 4) !== played &&
      staysBrilliant(before, after, move, fen)
        ? { ...before, line: [played, ...after.line] }
        : before
    results[index] = after
    // The move before shares a position with this one.
    await makeSure(index - 1)
  }

  for (const [index, fen] of fens.entries()) {
    results.push(close.get(index) ?? (await evaluate(fen)))
    await makeSure(index)
    if (!onProgress([...results])) break
  }
  return results
}
