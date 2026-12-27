import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { placeFen, playMove } from './explore'
import { buildReplay } from './gameReplay'
import { capturesAt, pieceJourneys } from './pieceJourneys'
import type { Place } from './explore'

const at = (ply: number): Place => ({ ply, line: null })
const squares = (fen: string) =>
  new Chess(fen)
    .board()
    .flat()
    .flatMap((cell) => (cell ? [cell.square as string] : []))
    .sort()

// Castling both ways, en passant (exd6) and plenty of captures.
const replay = buildReplay(
  '1. e4 Nf6 2. e5 d5 3. exd6 Qxd6 4. Nf3 Bg4 5. Be2 Nc6 6. O-O O-O-O ' +
    '7. h3 Bxf3 8. Bxf3 h5 9. g4 hxg4 10. hxg4 Qh2#',
)

describe('pieceJourneys', () => {
  it('leaves single moves that take nothing to the board', () => {
    expect(pieceJourneys(replay, at(3), at(4))).toBeNull()
    expect(pieceJourneys(replay, at(4), at(3))).toBeNull()
    expect(pieceJourneys(replay, at(3), at(3))).toBeNull()
  })

  it('accounts for every piece, whatever the jump', () => {
    for (let from = 0; from <= replay.moves.length; from++)
      for (let to = 0; to <= replay.moves.length; to++) {
        const journeys = pieceJourneys(replay, at(from), at(to))
        if (!journeys) continue
        const pieces = new Set(squares(placeFen(replay, at(from))))
        for (const { square } of journeys.gone) pieces.delete(square)
        for (const move of journeys.moved)
          expect(pieces.delete(move.from)).toBe(true)
        for (const move of journeys.moved) pieces.add(move.to)
        for (const { square } of journeys.back) pieces.add(square)
        expect([...pieces].sort()).toEqual(squares(placeFen(replay, at(to))))
      }
  })

  it('says what is captured, and what is given back', () => {
    const pawn = { id: 'e2', piece: 'wP', square: 'd6' }
    expect(pieceJourneys(replay, at(5), at(6))).toEqual({
      distance: 1,
      moved: [{ from: 'd8', to: 'd6' }],
      gone: [{ ...pawn, hit: { from: 'd8', to: 'd6' } }],
      back: [],
    })
    expect(pieceJourneys(replay, at(6), at(5))).toEqual({
      distance: 1,
      moved: [{ from: 'd6', to: 'd8' }],
      gone: [],
      back: [pawn],
    })
  })

  it('follows en passant and castling', () => {
    expect(pieceJourneys(replay, at(3), at(5))).toMatchObject({
      moved: [{ from: 'e5', to: 'd6' }],
      gone: [
        { id: 'd7', piece: 'bP', square: 'd7', hit: { from: 'e5', to: 'd6' } },
      ],
    })
    const moved = pieceJourneys(replay, at(10), at(12))?.moved
    expect(moved).toContainEqual({ from: 'h1', to: 'f1' })
    expect(moved).toContainEqual({ from: 'a8', to: 'd8' })
  })

  it("goes from the visitor's line back to the game", () => {
    let place: Place = at(1)
    for (const move of ['e7e5', 'g1f3'])
      place = playMove(replay, place, move) ?? place
    expect(pieceJourneys(replay, place, at(1))).toEqual({
      distance: 2,
      moved: expect.arrayContaining([
        { from: 'e5', to: 'e7' },
        { from: 'f3', to: 'g1' },
      ]),
      gone: [],
      back: [],
    })
  })
})

describe('capturesAt', () => {
  it('lists each side by kind, and who is ahead', () => {
    expect(capturesAt(replay, at(4))).toEqual({ white: [], black: [], lead: 0 })
    const end = capturesAt(replay, at(replay.moves.length))
    expect(end.white.map(({ piece }) => piece)).toEqual(['bP', 'bP', 'bB'])
    expect(end.black.map(({ piece }) => piece)).toEqual(['wP', 'wP', 'wN'])
    expect(end.lead).toBe(0)
  })

  it('counts a promotion, and a promoted piece when it is taken', () => {
    const game = buildReplay(
      '1. h4 g5 2. hxg5 h6 3. gxh6 Nf6 4. h7 Ng8 5. hxg8=Q Rxg8',
    )
    expect(capturesAt(game, at(9)).lead).toBe(1 + 1 + 3 + 8)
    const { black, lead } = capturesAt(game, at(10))
    expect(black).toEqual([{ id: 'h2', piece: 'wQ' }])
    expect(lead).toBe(1 + 1 + 3 - 1)
  })
})
