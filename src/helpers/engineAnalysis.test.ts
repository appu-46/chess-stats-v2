import { describe, expect, it } from 'vitest'
import {
  formatEvaluation,
  judgeMove,
  lineToSans,
  nextMarked,
  numberLine,
  parseInfo,
  reportGame,
  winPercent,
} from './engineAnalysis'
import { buildReplay } from './gameReplay'
import type { Evaluation } from './engineAnalysis'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const cp = (value: number, line: Array<string> = []): Evaluation => ({
  cp: value,
  mate: null,
  line,
})

describe('parseInfo', () => {
  const info =
    'info depth 16 seldepth 28 multipv 1 score cp 30 nodes 108371 nps 576441 hashfull 40 time 188 pv d2d4 e5d4'

  it("scores from White's side whoever is to move", () => {
    expect(parseInfo(info, 'white')).toEqual(cp(30, ['d2d4', 'e5d4']))
    expect(parseInfo(info, 'black')?.cp).toBe(-30)
  })

  it('reads a mate for either side', () => {
    expect(
      parseInfo('info depth 9 score mate 2 pv d8h4', 'black')?.mate,
    ).toEqual({ winner: 'black', moves: 2 })
    expect(
      parseInfo('info depth 9 score mate -2 pv a2a3', 'black')?.mate,
    ).toEqual({ winner: 'white', moves: 2 })
  })

  it('skips lines without a settled score', () => {
    expect(parseInfo('bestmove d2d4 ponder e5d4', 'white')).toBeNull()
    expect(parseInfo('info string NNUE evaluation', 'white')).toBeNull()
    expect(
      parseInfo('info depth 9 score cp 30 lowerbound nodes 5', 'white'),
    ).toBeNull()
  })
})

describe('formatEvaluation', () => {
  it('writes pawns and mates', () => {
    expect(formatEvaluation(cp(130))).toBe('+1.3')
    expect(formatEvaluation(cp(-42))).toBe('-0.4')
    expect(formatEvaluation(cp(-3))).toBe('0.0')
    const mate = (winner: 'white' | 'black', moves: number) =>
      formatEvaluation({ cp: 0, mate: { winner, moves }, line: [] })
    expect(mate('white', 3)).toBe('M3')
    expect(mate('black', 3)).toBe('-M3')
    expect(mate('black', 0)).toBe('0-1')
  })
})

describe('judgeMove', () => {
  const white = { from: 'e2', to: 'e4', color: 'w' } as const
  const black = { from: 'e7', to: 'e5', color: 'b' } as const

  it('marks by the winning chances lost', () => {
    expect(judgeMove(cp(20), cp(0), white)).toBeNull()
    expect(judgeMove(cp(0), cp(-70), white)).toBe('inaccuracy')
    expect(judgeMove(cp(0), cp(-130), white)).toBe('mistake')
    expect(judgeMove(cp(0), cp(-300), white)).toBe('blunder')
  })

  it("judges Black's moves from Black's side", () => {
    expect(judgeMove(cp(0), cp(300), black)).toBe('blunder')
    expect(judgeMove(cp(0), cp(-300), black)).toBeNull()
  })

  it('forgives a pawn or two in a won game', () => {
    expect(judgeMove(cp(900), cp(750), white)).toBeNull()
  })

  it("never marks the engine's own choice", () => {
    expect(judgeMove(cp(0, ['e2e4']), cp(-300), white)).toBeNull()
  })
})

describe('winPercent', () => {
  it('is even at 0 and symmetric', () => {
    expect(winPercent(cp(0))).toBe(50)
    expect(winPercent(cp(200)) + winPercent(cp(-200))).toBeCloseTo(100)
  })
})

describe('reportGame', () => {
  const { moves } = buildReplay('1. f3 e5 2. g4 Qh4# 0-1')

  it('gives a flawless side 100 and counts the other side’s blunders', () => {
    const report = reportGame(moves, [
      cp(20),
      cp(-60),
      cp(-60),
      { cp: 0, mate: { winner: 'black', moves: 1 }, line: ['d8h4'] },
      { cp: 0, mate: { winner: 'black', moves: 0 }, line: [] },
    ])
    expect(report.black.accuracy).toBeCloseTo(100)
    expect(report.black.counts).toEqual({
      brilliant: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
    })
    expect(report.white.counts).toEqual({
      brilliant: 0,
      inaccuracy: 1,
      mistake: 0,
      blunder: 1,
    })
    expect(report.white.accuracy).toBeLessThan(60)
  })

  it('has no accuracy for a side that never moved', () => {
    const one = buildReplay('1. e4 *').moves
    expect(reportGame(one, [cp(20), cp(20)]).black.accuracy).toBeNull()
  })
})

describe('lines', () => {
  it('writes engine moves as a player would', () => {
    expect(lineToSans(START, ['g1f3', 'd7d5', 'e2e4'])).toEqual([
      'Nf3',
      'd5',
      'e4',
    ])
    expect(lineToSans('8/P6k/8/8/8/8/7K/8 w - - 0 1', ['a7a8q'])).toEqual([
      'a8=Q',
    ])
  })

  it('stops at a move that cannot be played', () => {
    expect(lineToSans(START, ['e2e4', 'e2e4'])).toEqual(['e4'])
  })

  it('numbers them from either side', () => {
    expect(numberLine(START, ['e4', 'e5', 'Nf3'])).toBe('1. e4 e5 2. Nf3')
    expect(numberLine(START.replace(' w ', ' b '), ['e5', 'Nf3'])).toBe(
      '1… e5 2. Nf3',
    )
  })
})

describe('nextMarked', () => {
  const moves = (['w', 'b', 'w', 'b', 'w'] as const).map((color) => ({ color }))
  const marks = ['blunder', 'blunder', null, 'mistake', 'blunder'] as const
  const next = (ply: number, side: 'white' | 'black' = 'white') =>
    nextMarked(moves, [...marks], side, 'blunder', ply)

  it("goes through one side's marks and starts over", () => {
    expect(next(0)).toBe(1)
    expect(next(1)).toBe(5)
    expect(next(5)).toBe(1)
    expect(next(3, 'black')).toBe(2)
  })

  it('has nowhere to go without any', () => {
    expect(nextMarked(moves, [...marks], 'white', 'mistake', 0)).toBeNull()
  })
})
