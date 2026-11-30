import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  activityLevel,
  calendarYear,
  countMonth,
  countsFor,
  monthsToLoad,
} from './activityCalendar'
import type { ChessComGame } from './transformGame'

function chessComGame(
  endDate: string,
  result: string,
  timeClass: string,
  rules = 'chess',
): ChessComGame {
  return {
    url: `https://www.chess.com/game/live/${Math.random()}`,
    time_control: '180',
    white: { username: 'Hero', result: 'win' },
    black: { username: 'Villain', result: 'checkmated' },
    end_time: 0,
    time_class: timeClass,
    rules,
    fen: '',
    pgn: [
      '[White "Hero"]',
      '[Black "Villain"]',
      `[Result "${result}"]`,
      `[EndDate "${endDate}"]`,
      '',
      '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# ' + result,
    ].join('\n'),
  }
}

describe('countMonth', () => {
  it('counts games per day, time control and result for the player', () => {
    const days = countMonth(
      [
        chessComGame('2026.03.01', '1-0', 'blitz'),
        chessComGame('2026.03.01', '0-1', 'blitz'),
        chessComGame('2026.03.01', '1/2-1/2', 'rapid'),
        chessComGame('2026.03.02', '1-0', 'bullet'),
      ],
      'hero',
      'chess.com',
    )
    expect(days.get('2026.03.01')).toEqual({
      blitz: { games: 2, win: 1, loss: 1, draw: 0 },
      rapid: { games: 1, win: 0, loss: 0, draw: 1 },
    })
    expect(days.get('2026.03.02')?.bullet?.games).toBe(1)
  })

  it('skips variants, as the game list does', () => {
    const days = countMonth(
      [chessComGame('2026.03.01', '1-0', 'blitz', 'crazyhouse')],
      'hero',
      'chess.com',
    )
    expect(days.size).toBe(0)
  })
})

describe('countsFor', () => {
  const day = {
    blitz: { games: 2, win: 1, loss: 1, draw: 0 },
    rapid: { games: 1, win: 0, loss: 0, draw: 1 },
  }

  it('adds up every time control', () => {
    expect(countsFor(day, null)).toEqual({ games: 3, win: 1, loss: 1, draw: 1 })
  })

  it('picks one time control, or nothing', () => {
    expect(countsFor(day, 'rapid').games).toBe(1)
    expect(countsFor(day, 'bullet').games).toBe(0)
    expect(countsFor(undefined, null).games).toBe(0)
  })
})

describe('activityLevel', () => {
  it('is 0 without games and 4 on the busiest day', () => {
    expect(activityLevel(0, 10)).toBe(0)
    expect(activityLevel(10, 10)).toBe(4)
  })

  it('shows even a single game', () => {
    expect(activityLevel(1, 150)).toBe(1)
  })
})

describe('calendarYear', () => {
  it('lists every day with its Monday-first weekday', () => {
    const months = calendarYear(2026)
    expect(months).toHaveLength(12)
    expect(months.reduce((sum, m) => sum + m.days.length, 0)).toBe(365)
    // 1 Jan 2026 is a Thursday.
    expect(months[0].days[0]).toMatchObject({ key: '2026.01.01', weekday: 3 })
    expect(months[1]).toMatchObject({ month: '02', label: 'Feb' })
  })

  it('handles leap years', () => {
    expect(calendarYear(2028)[1].days).toHaveLength(29)
  })
})

describe('monthsToLoad', () => {
  const today = dayjs('2026-11-30')

  it('stops at the current month', () => {
    expect(monthsToLoad(2026, null, undefined, today)).toHaveLength(11)
  })

  it('starts at the month the player joined', () => {
    expect(monthsToLoad(2026, dayjs('2026-09-15'), undefined, today)).toEqual([
      '09',
      '10',
      '11',
    ])
  })

  it("keeps only chess.com's archive months", () => {
    const archive = new Set(['2025-02', '2025-07', '2026-01'])
    expect(monthsToLoad(2025, null, archive, today)).toEqual(['02', '07'])
  })
})
