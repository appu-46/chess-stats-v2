// The year-at-a-glance grid on the Games page: how many games a player
// finished on each day, split by time control and result. Built from the
// same month archives and the same transform as the day's game list, so a
// day's square always counts exactly the games that clicking it shows.
import dayjs from 'dayjs'
import { transformChessComGame, transformLichessGame } from './transformGame'
import type { ChessComGame, LichessGame } from './transformGame'
import type { RawGame } from '../services/apiPlayer'
import type { Platform } from './platform'

export type DayCounts = {
  games: number
  win: number
  loss: number
  draw: number
}

// dayKey ('YYYY.MM.DD', as TransformedGame.gameEndDate) -> time class -> counts.
export type DayActivity = Map<string, Partial<Record<string, DayCounts>>>

const EMPTY: DayCounts = { games: 0, win: 0, loss: 0, draw: 0 }

// One month's games, counted per day. Variants are skipped as in the game
// list (chess.com sends them without a usable PGN).
export function countMonth(
  games: Array<RawGame>,
  username: string,
  platform: Platform,
): DayActivity {
  const lower = username.toLowerCase()
  const days: DayActivity = new Map()
  for (const raw of games) {
    let game
    try {
      if (platform === 'chess.com') {
        const chessCom = raw as ChessComGame
        if (chessCom.rules && chessCom.rules !== 'chess') continue
        game = transformChessComGame(chessCom, lower)
      } else {
        game = transformLichessGame(raw as LichessGame, lower)
      }
    } catch {
      continue
    }
    if (!game) continue

    let day = days.get(game.gameEndDate)
    if (!day) days.set(game.gameEndDate, (day = {}))
    const counts = (day[game.time_class] ??= { ...EMPTY })
    counts.games++
    counts[game.resultForPlayer]++
  }
  return days
}

// A day's counts for one time control, or all of them added up.
export function countsFor(
  day: Partial<Record<string, DayCounts>> | undefined,
  timeClass: string | null,
): DayCounts {
  if (!day) return EMPTY
  if (timeClass) return day[timeClass] ?? EMPTY
  const total = { ...EMPTY }
  for (const counts of Object.values(day)) {
    if (!counts) continue
    total.games += counts.games
    total.win += counts.win
    total.loss += counts.loss
    total.draw += counts.draw
  }
  return total
}

// How dark a day's square is: 0 for no games, then 1-4 by its share of the
// year's busiest day, so a light player's few games still show.
export function activityLevel(games: number, busiest: number) {
  if (games <= 0 || busiest <= 0) return 0
  return Math.min(4, Math.max(1, Math.ceil((games / busiest) * 4)))
}

export type CalendarDay = {
  key: string
  date: dayjs.Dayjs
  // 0 = Monday ... 6 = Sunday: the square's row.
  weekday: number
}

export type CalendarMonth = {
  // 'MM', as in the month archives and the page's search params.
  month: string
  label: string
  days: Array<CalendarDay>
}

// The year's months, each with its days in order.
export function calendarYear(year: number): Array<CalendarMonth> {
  return Array.from({ length: 12 }, (_, index) => {
    const start = dayjs(new Date(year, index, 1))
    const days: Array<CalendarDay> = []
    for (let day = 1; day <= start.daysInMonth(); day++) {
      const date = start.date(day)
      days.push({
        key: date.format('YYYY.MM.DD'),
        date,
        weekday: (date.day() + 6) % 7,
      })
    }
    return {
      month: start.format('MM'),
      label: start.format('MMM'),
      days,
    }
  })
}
