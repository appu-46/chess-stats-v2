import { describe, expect, it } from 'vitest'
import { evaluateGame } from './evaluateGame'
import { judgeMove } from './engineAnalysis'
import { buildReplay } from './gameReplay'
import type { Evaluation } from './engineAnalysis'

const replay = buildReplay('1. e4 e5 2. Nf3 Nc6 *')
const cp = (value: number): Evaluation => ({ cp: value, mate: null, line: [] })

// An engine that sees `quick` at first and `longer` when it looks closely.
async function analyse(
  quick: Array<number>,
  longer: Array<number>,
  ending: Evaluation | null = null,
) {
  const fens = [replay.startFen, ...replay.moves.map((move) => move.fen)]
  const closely: Array<number> = []
  const results = await evaluateGame({
    startFen: replay.startFen,
    moves: replay.moves,
    ending,
    evaluate: (fen, close) => {
      const index = fens.indexOf(fen)
      if (close) closely.push(index)
      return Promise.resolve(cp((close ? longer : quick)[index]))
    },
    onProgress: () => true,
  })
  const marks = replay.moves.map((move, index) =>
    judgeMove(results[index], results[index + 1], move, fens[index]),
  )
  return { closely, marks }
}

describe('evaluateGame', () => {
  it('looks once at a game with nothing to mark', async () => {
    const quick = [20, 20, 20, 20, 20]
    expect((await analyse(quick, quick)).closely).toEqual([])
  })

  it('drops a mark the longer look does not bear out', async () => {
    const { closely, marks } = await analyse(
      [20, 20, 20, -60, 20],
      [20, 20, 20, 20, 20],
    )
    expect(closely).toEqual([2, 3])
    expect(marks).toEqual([null, null, null, null])
  })

  it('keeps a mark it does, with no second longer look', async () => {
    const { closely, marks } = await analyse(
      [20, 20, 20, -300, 20],
      [20, 20, 20, -300, 20],
    )
    expect(marks).toEqual([null, null, 'blunder', 'blunder'])
    expect(closely).toEqual([2, 3, 4])
  })

  it('makes sure of the move before when its position changes', async () => {
    // The longer look at 1... e5 finds it was a mistake after all.
    const { closely, marks } = await analyse(
      [20, 20, 20, -80, -80],
      [20, 20, 200, 200, 200],
    )
    expect(closely).toEqual([2, 3, 1])
    expect(marks[1]).toBe('blunder')
  })

  it('never searches a position the rules have settled', async () => {
    const quick = [20, 20, 20, 20, 0]
    const { closely } = await analyse(quick, quick, cp(400))
    expect(closely).toEqual([3])
  })
})
