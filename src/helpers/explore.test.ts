import { describe, expect, it } from 'vitest'
import {
  atLastMove,
  legalTargets,
  placeFen,
  playMove,
  settledEnding,
  settledPosition,
  stepBack,
  stepForward,
} from './explore'
import { buildReplay } from './gameReplay'
import type { Place } from './explore'

const replay = buildReplay('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6')
const total = replay.moves.length

function play(place: Place, ...moves: Array<string>): Place {
  return moves.reduce((at, move) => {
    const next = playMove(replay, at, move)
    if (!next) throw new Error(`${move} was refused`)
    return next
  }, place)
}

describe('playMove', () => {
  it("steps on when it is the game's own next move", () => {
    expect(play({ ply: 0, line: null }, 'e2e4')).toEqual({ ply: 1, line: null })
  })

  it('branches off on a different move, and goes on from there', () => {
    const place = play({ ply: 2, line: null }, 'f1c4', 'g8f6')
    expect(place.ply).toBe(2)
    expect(place.line?.moves.map((move) => move.san)).toEqual(['Bc4', 'Nf6'])
    expect(place.line?.at).toBe(2)
  })

  it('replaces what followed when changing course inside the line', () => {
    const back = stepBack(play({ ply: 2, line: null }, 'f1c4', 'g8f6'))
    // The same move again keeps the line; another one replaces the rest.
    expect(play(back, 'g8f6').line?.moves).toHaveLength(2)
    expect(play(back, 'f8c5').line?.moves.map((move) => move.san)).toEqual([
      'Bc4',
      'Bc5',
    ])
  })

  it('refuses illegal moves', () => {
    expect(playMove(replay, { ply: 0, line: null }, 'e2e5')).toBeNull()
    expect(playMove(replay, { ply: 0, line: null }, 'e7e5')).toBeNull()
  })

  it('can branch off after the last move', () => {
    expect(play({ ply: total, line: null }, 'b5a4').line?.at).toBe(1)
  })

  it('promotes to a queen unless told otherwise', () => {
    const ending = buildReplay(
      '[SetUp "1"]\n[FEN "8/P6k/8/8/8/8/8/K7 w - - 0 1"]\n\n1. Kb1 Kg7',
    )
    const place = { ply: 2, line: null }
    expect(playMove(ending, place, 'a7a8')?.line?.moves[0].san).toBe('a8=Q')
    expect(playMove(ending, place, 'a7a8n')?.line?.moves[0].san).toBe('a8=N')
  })
})

describe('stepping', () => {
  it('goes back through the line, then on back through the game', () => {
    const line = play({ ply: 2, line: null }, 'f1c4')
    const start = stepBack(line)
    expect(start.line?.at).toBe(0)
    expect(placeFen(replay, start)).toBe(replay.moves[1].fen)
    expect(stepForward(total, start)).toEqual(line)
    expect(stepBack(start)).toEqual({ ply: 1, line: null })
  })

  it('stops at both ends', () => {
    expect(stepBack({ ply: 0, line: null }).ply).toBe(0)
    expect(stepForward(total, { ply: total, line: null }).ply).toBe(total)
    const line = play({ ply: 2, line: null }, 'f1c4')
    expect(atLastMove(total, line)).toBe(true)
    expect(stepForward(total, line)).toEqual(line)
  })
})

it('lists where a piece can go', () => {
  expect(legalTargets(replay.startFen, 'g1').map(({ to }) => to)).toEqual(
    expect.arrayContaining(['f3', 'h3']),
  )
  expect(legalTargets(replay.startFen, 'e7')).toEqual([])
  // Bxc6
  expect(legalTargets(replay.moves[5].fen, 'b5')).toContainEqual({
    to: 'c6',
    capture: true,
  })
})

it('knows how a settled position ends the game', () => {
  const mate = buildReplay('1. f3 e5 2. g4 Qh4#').moves[3].fen
  expect(settledEnding(mate)).toEqual({ winner: 'black', reason: 'checkmate' })
  expect(settledEnding('7k/5Q2/8/8/8/8/8/K7 b - - 0 1')).toEqual({
    winner: null,
    reason: 'stalemate',
  })
  expect(settledEnding('7k/8/8/8/8/8/8/K7 w - - 0 1')?.reason).toBe(
    'insufficientMaterial',
  )
  expect(settledEnding('7k/7p/8/8/8/8/8/K6R w - - 100 90')?.reason).toBe(
    'fiftyMoves',
  )
  expect(settledEnding(replay.startFen)).toBeNull()
})

it('knows a settled position', () => {
  const mate = buildReplay('1. f3 e5 2. g4 Qh4#').moves[3].fen
  expect(settledPosition(mate)?.mate).toEqual({ winner: 'black', moves: 0 })
  expect(settledPosition('7k/5Q2/8/8/8/8/8/K7 b - - 0 1')).toEqual({
    cp: 0,
    mate: null,
    line: [],
  })
  expect(settledPosition(replay.startFen)).toBeNull()
})
