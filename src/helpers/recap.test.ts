import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { recapFacts, recapSeasonYear, recapYear } from './recap'
import type { TransformedGame } from './transformGame'

// A game that ended at local time `when`, as the transform would make it.
function game(
  when: string,
  result: 'win' | 'loss' | 'draw',
  timeClass: string,
  rating: number,
): TransformedGame {
  const ended = dayjs(when)
  return {
    gameEndDate: ended.format('YYYY.MM.DD'),
    endTime: ended.unix(),
    resultForPlayer: result,
    time_class: timeClass,
    PlayerELO: String(rating),
    url: `https://www.chess.com/game/live/${ended.unix()}`,
  } as TransformedGame
}

const games = [
  game('2026-01-05 20:10', 'win', 'blitz', 1500), // Mon
  game('2026-01-06 20:40', 'loss', 'blitz', 1492), // Tue
  game('2026-01-06 21:15', 'win', 'blitz', 1530),
  game('2026-01-07 09:00', 'draw', 'rapid', 1700), // Wed
  game('2026-03-02 20:05', 'win', 'blitz', 1510), // Mon
]

describe('recapFacts', () => {
  const facts = recapFacts(games, 2026, dayjs('2026-03-10'))

  it('totals the year', () => {
    expect(facts.totals).toEqual({ games: 5, win: 3, loss: 1, draw: 1 })
    expect(facts.daysPlayed).toBe(4)
    expect(facts.daysSoFar).toBe(69)
  })

  it('finds the busiest day and month', () => {
    expect(facts.busiestDay).toEqual({ key: '2026.01.06', games: 2 })
    expect(facts.busiestMonth).toEqual({ month: '01', games: 4 })
  })

  it('finds the longest run of days in a row', () => {
    expect(facts.longestRun).toEqual({
      days: 3,
      from: '2026.01.05',
      to: '2026.01.07',
    })
  })

  it('finds the favourite weekday and hour', () => {
    expect(facts.favouriteWeekday).toEqual({ weekday: 0, games: 2 })
    expect(facts.favouriteHour).toEqual({ hour: 20, games: 3 })
  })

  it("follows each time control's rating through the year", () => {
    expect(facts.mainTimeClass).toEqual({ timeClass: 'blitz', games: 4 })
    const [blitz, rapid] = facts.ratings
    expect(blitz).toMatchObject({
      timeClass: 'blitz',
      games: 4,
      start: 1500,
      end: 1510,
      peak: 1530,
    })
    expect(blitz.peakGame.gameEndDate).toBe('2026.01.06')
    expect(rapid).toMatchObject({ timeClass: 'rapid', games: 1, peak: 1700 })
  })

  it('counts a past year in full', () => {
    expect(recapFacts([], 2025, dayjs('2026-03-10')).daysSoFar).toBe(365)
  })

  it('is empty without games', () => {
    const empty = recapFacts([], 2026, dayjs('2026-03-10'))
    expect(empty.busiestDay).toBeNull()
    expect(empty.longestRun).toBeNull()
    expect(empty.ratings).toEqual([])
  })
})

describe('recapSeasonYear', () => {
  it('is the current year in December', () => {
    expect(recapSeasonYear(dayjs('2026-12-01'))).toBe(2026)
    expect(recapSeasonYear(dayjs('2026-12-31'))).toBe(2026)
  })

  it('is the year just ended until mid-January', () => {
    expect(recapSeasonYear(dayjs('2027-01-15'))).toBe(2026)
  })

  it('is out of season otherwise', () => {
    expect(recapSeasonYear(dayjs('2027-01-16'))).toBeNull()
    expect(recapSeasonYear(dayjs('2026-11-30'))).toBeNull()
  })
})

it('recaps the last full year until December', () => {
  expect(recapYear(dayjs('2026-12-01'))).toBe(2026)
  expect(recapYear(dayjs('2027-01-10'))).toBe(2026)
  expect(recapYear(dayjs('2027-01-16'))).toBe(2026)
  expect(recapYear(dayjs('2027-11-30'))).toBe(2026)
  expect(recapYear(dayjs('2027-12-01'))).toBe(2027)
})
