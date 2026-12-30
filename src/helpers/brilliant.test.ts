import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { materialOffered } from './brilliant'
import { judgeMove, staysBrilliant } from './engineAnalysis'
import type { Evaluation } from './engineAnalysis'

// What the last of these moves offered.
function offered(moves: string) {
  const chess = new Chess()
  chess.loadPgn(moves)
  const last = chess.history({ verbose: true }).at(-1)!
  return { offer: materialOffered(last.before, last), last }
}

const OPERA =
  '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+'

describe('materialOffered', () => {
  it('sees a piece given up, less what it took', () => {
    expect(offered(OPERA).offer).toBe(9)
    expect(offered(OPERA.split(' Rxd7 14.')[0]).offer).toBe(2)
  })

  it('sees nothing in a trade or a safe move', () => {
    expect(offered('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6').offer).toBe(0)
    expect(offered('1. e4 e5 2. Nf3').offer).toBeLessThanOrEqual(0)
    expect(offered('1. e4 d5 2. d4 dxe4').offer).toBeLessThanOrEqual(0)
  })

  it('does not call a piece left hanging an offer, unless a big one', () => {
    // A knight on d5, then a queen, attacked by the e4 pawn; the king moves.
    const at = (piece: string) => `7k/8/8/3${piece}4/4P3/8/8/K7 b - - 0 1`
    expect(materialOffered(at('n'), { from: 'h8', to: 'g8' })).toBe(0)
    expect(materialOffered(at('q'), { from: 'h8', to: 'g8' })).toBe(9)
  })

  it('counts a promoted pawn that is taken back as a pawn', () => {
    expect(
      materialOffered('2r4k/1P6/8/8/8/8/8/K7 w - - 0 1', {
        from: 'b7',
        to: 'b8',
      }),
    ).toBe(1)
  })

  it('says nothing of a position it cannot read', () => {
    expect(materialOffered('nonsense', { from: 'e2', to: 'e4' })).toBe(0)
  })
})

describe('a brilliant move', () => {
  const { last } = offered(OPERA.split(' Rxd7 14.')[0])
  const cp = (value: number): Evaluation => ({
    cp: value,
    mate: null,
    line: [],
  })
  const judge = (before: number, after: number) =>
    judgeMove(cp(before), cp(after), last, last.before)

  it('is a sacrifice that keeps the advantage', () => {
    expect(judge(300, 300)).toBe('brilliant')
  })

  it('survives a wobble in the score when it is the engine’s choice', () => {
    const choice = { ...cp(100), line: [last.from + last.to] }
    expect(judgeMove(choice, cp(60), last, last.before)).toBe('brilliant')
    expect(judge(100, 60)).toBeNull()
  })

  it('is not one that fails, or was not needed', () => {
    expect(judge(300, 0)).toBe('blunder')
    expect(judge(-200, -200)).toBeNull()
    expect(judge(900, 900)).toBeNull()
  })
})

describe('staysBrilliant', () => {
  // 9...Nxe4 gives up a knight that a queen can take.
  const fen =
    'r1bq1rk1/pp1pbpp1/2n2n1p/4p3/Q3P2B/2N5/PPP2PPP/1K1R1BNR b - - 3 9'
  const move = { from: 'f6', to: 'e4', color: 'b' } as const
  const at = (cp: number, line: Array<string>) => ({ cp, mate: null, line })

  it('holds when a move about as good comes first', () => {
    const before = at(-10, ['g7g5'])
    expect(staysBrilliant(before, at(20, []), move, fen)).toBe(true)
  })

  it('falls when the longer look finds a flaw', () => {
    const before = at(-10, ['f6e4'])
    expect(staysBrilliant(before, at(150, []), move, fen)).toBe(false)
  })
})
