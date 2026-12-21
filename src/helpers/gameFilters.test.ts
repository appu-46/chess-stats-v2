import { describe, expect, it } from 'vitest'
import {
  filterOptions,
  hasListFilter,
  matchesFilters,
  opponentOf,
  parseResult,
  pickFilters,
} from './gameFilters'

function game(
  white: string,
  black: string,
  result: 'win' | 'loss' | 'draw',
  opening: string | null,
  timeClass = 'blitz',
) {
  return {
    whitePlayer: white,
    blackPlayer: black,
    resultForPlayer: result,
    openingFamily: opening,
    time_class: timeClass,
  }
}

const games = [
  game('Hero', 'Rival', 'win', 'Sicilian Defense'),
  game('rival', 'hero', 'loss', 'Italian Game'),
  game('Hero', 'Other', 'draw', 'Sicilian Defense', 'rapid'),
  game('Other', 'Hero', 'win', null, 'bullet'),
]

describe('opponentOf', () => {
  it('names the other player, whatever the case of the username', () => {
    expect(opponentOf(games[0], 'hero')).toBe('Rival')
    expect(opponentOf(games[1], 'HERO')).toBe('rival')
  })
})

describe('matchesFilters', () => {
  it('passes every game with no filters', () => {
    expect(games.every((g) => matchesFilters(g, {}, 'hero'))).toBe(true)
  })

  it('matches the opponent ignoring case, and combines filters', () => {
    const vsRival = games.filter((g) =>
      matchesFilters(g, { opponent: 'RIVAL' }, 'hero'),
    )
    expect(vsRival).toHaveLength(2)
    const sicilianWins = games.filter((g) =>
      matchesFilters(g, { opening: 'Sicilian Defense', result: 'win' }, 'hero'),
    )
    expect(sicilianWins).toEqual([games[0]])
  })

  it('ignores the skipped filter', () => {
    expect(
      matchesFilters(
        games[1],
        { result: 'win', tc: 'blitz' },
        'hero',
        'result',
      ),
    ).toBe(true)
  })
})

describe('filterOptions', () => {
  it('counts each value among games passing the other filters, most first', () => {
    expect(filterOptions(games, {}, 'hero', 'opening')).toEqual([
      { value: 'Sicilian Defense', count: 2 },
      { value: 'Italian Game', count: 1 },
    ])
    // The opening filter itself doesn't narrow the opening options.
    expect(
      filterOptions(
        games,
        { opening: 'Italian Game', result: 'win' },
        'hero',
        'opening',
      ),
    ).toEqual([{ value: 'Sicilian Defense', count: 1 }])
  })
})

describe('search helpers', () => {
  it('keeps only set filters and valid results', () => {
    expect(pickFilters({ opponent: 'x', opening: '', tc: undefined })).toEqual({
      opponent: 'x',
    })
    expect(parseResult('loss')).toBe('loss')
    expect(parseResult('lose')).toBeUndefined()
    expect(hasListFilter({ result: 'win' })).toBe(false)
    expect(hasListFilter({ tc: 'blitz' })).toBe(true)
  })
})
