import { describe, expect, it } from 'vitest'
import { ordinal, readTournament, tournamentRecord } from './tournaments'
import type { ChessComTournament } from './tournaments'

const LIVE = 'https://www.chess.com/tournament/live/'
const DAILY = 'https://www.chess.com/tournament/'

const raw = (
  url: string,
  more: Partial<ChessComTournament> = {},
): ChessComTournament => ({
  url,
  wins: 5,
  losses: 2,
  draws: 1,
  placement: 4,
  status: 'registered',
  total_players: 100,
  ...more,
})

describe('readTournament', () => {
  it('finds the name and the day in the address', () => {
    const read = readTournament(
      raw(`${LIVE}first-3-0-thursday-december-17-2026-31273290`),
    )
    expect(read?.name).toBe('First 3+0 Thursday')
    expect(read?.day).toEqual(new Date(2026, 11, 17))
  })

  it('names the ones without a day', () => {
    const name = (url: string) => readTournament(raw(url))?.name
    expect(name(`${LIVE}-scc-grand-prix-titled-tuesday-blitz-1253603`)).toBe(
      'SCC Grand Prix Titled Tuesday Blitz',
    )
    expect(name(`${DAILY}10th-chesscom-quick-knockouts-1801-2000`)).toBe(
      '10th Chess.com Quick Knockouts 1801–2000',
    )
    expect(
      name(`${DAILY}100-years-of-chemotherapy---remembrance-tournament`),
    ).toBe('100 Years of Chemotherapy – Remembrance Tournament')
    expect(name(`${LIVE}gotham-32-7-rds-1234567`)).toBe('Gotham 32 7 Rds')
    expect(readTournament(raw(`${DAILY}fun-times`))?.day).toBeNull()
  })
})

describe('tournamentRecord', () => {
  it('adds up the finishes', () => {
    const record = tournamentRecord([
      raw(`${LIVE}a-may-01-2025-1111111`, { placement: 1, total_players: 50 }),
      raw(`${LIVE}b-may-09-2025-1111112`, { placement: 1, total_players: 90 }),
      raw(`${LIVE}c-june-02-2025-1111113`, { placement: 3 }),
      raw(`${DAILY}d`, { placement: 20, status: 'withdrew' }),
      // Not placed: nothing to say about it.
      raw(`${DAILY}e`, { placement: undefined }),
    ])
    expect(record).toMatchObject({
      played: 4,
      won: 2,
      podiums: 3,
      score: 68.75,
    })
    expect(record?.latest.map(({ name }) => name)).toEqual(['C', 'B', 'A'])
    expect(record?.best.map(({ name }) => name)).toEqual(['B', 'A', 'C', 'D'])
  })

  it('has nothing for a player without any', () => {
    expect(tournamentRecord([])).toBeNull()
  })
})

it('writes places', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 111].map(ordinal)).toEqual([
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '12th',
    '13th',
    '21st',
    '102nd',
    '111th',
  ])
})
