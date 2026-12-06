// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import {
  lichessBoardUrl,
  lichessGameId,
  lichessGameUrl,
  pgnKey,
  rememberImport,
  rememberedImport,
} from './lichessAnalysis'

describe('lichessGameId', () => {
  it('reads the id from a game address', () => {
    expect(lichessGameId('https://lichess.org/AbCd1234')).toBe('AbCd1234')
    expect(lichessGameId('https://lichess.org/AbCd1234/black')).toBe('AbCd1234')
    expect(lichessGameId('https://lichess.org/AbCd1234wXyZ#40')).toBe(
      'AbCd1234',
    )
  })

  it('ignores other addresses', () => {
    expect(lichessGameId('https://www.chess.com/game/live/12345678')).toBe(null)
    expect(lichessGameId('https://lichess.org/analysis')).toBeNull()
    expect(lichessGameId('https://lichess.org/@/someone')).toBeNull()
    expect(lichessGameId('')).toBeNull()
  })
})

describe('lichessGameUrl', () => {
  it('opens at the move, from the side shown', () => {
    expect(lichessGameUrl('AbCd1234', 'white', 0)).toBe(
      'https://lichess.org/AbCd1234#0',
    )
    expect(lichessGameUrl('AbCd1234', 'black', 17)).toBe(
      'https://lichess.org/AbCd1234/black#17',
    )
  })
})

describe('lichessBoardUrl', () => {
  it('numbers the moves and escapes checks and mates', () => {
    const url = lichessBoardUrl(
      ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'],
      'white',
      7,
    )
    expect(url).toBe(
      'https://lichess.org/analysis/pgn/' +
        encodeURIComponent('1.e4_e5_2.Qh5_Nc6_3.Bc4_Nf6_4.Qxf7#') +
        '#7',
    )
    expect(url).not.toContain('Qxf7#')
  })

  it('turns the board for Black', () => {
    expect(lichessBoardUrl(['e4'], 'black', 1)).toMatch(/\?color=black#1$/)
  })
})

describe('remembered imports', () => {
  beforeEach(() => localStorage.clear())

  it('remembers a PGN by its text', () => {
    rememberImport('1. e4 e5', 'AbCd1234')
    expect(rememberedImport('1. e4 e5')).toBe('AbCd1234')
    expect(rememberedImport(' 1. e4 e5\n')).toBe('AbCd1234')
    expect(rememberedImport('1. d4')).toBeNull()
  })

  it('keeps only the latest hundred', () => {
    for (let i = 0; i < 105; i++) rememberImport(`game ${i}`, `id${i}`)
    expect(rememberedImport('game 0')).toBeNull()
    expect(rememberedImport('game 104')).toBe('id104')
    expect(
      Object.keys(JSON.parse(localStorage.getItem('lichess-imports')!)),
    ).toHaveLength(100)
  })

  it('tells different games apart', () => {
    expect(pgnKey('1. e4 e5')).not.toBe(pgnKey('1. e4 e6'))
  })
})
