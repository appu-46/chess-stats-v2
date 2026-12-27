// The numbers behind a player's year recap, from that year's games (as the
// year grid loads them). Days are the games' end dates, as everywhere else
// on the site; hours and weekdays are in the viewer's time zone.
import dayjs from 'dayjs'
import type { DayCounts } from './activityCalendar'
import type { TransformedGame } from './transformGame'

export type RatingJourney = {
  timeClass: string
  games: number
  start: number
  end: number
  peak: number
  // The game that reached the peak, so the recap can open it.
  peakGame: TransformedGame
}

export type RecapFacts = {
  totals: DayCounts
  // Days with at least one game, out of the year's days up to today.
  daysPlayed: number
  daysSoFar: number
  // 'YYYY.MM.DD', as TransformedGame.gameEndDate.
  busiestDay: { key: string; games: number } | null
  // 'MM'.
  busiestMonth: { month: string; games: number } | null
  longestRun: { days: number; from: string; to: string } | null
  // 0 = Monday ... 6 = Sunday.
  favouriteWeekday: { weekday: number; games: number } | null
  // 0-23, in the viewer's time zone.
  favouriteHour: { hour: number; games: number } | null
  mainTimeClass: { timeClass: string; games: number } | null
  // Most played time control first.
  ratings: Array<RatingJourney>
}

const keyDate = (key: string) => dayjs(key.replaceAll('.', '-'))

// The largest entry of a count map, or null when it's empty.
function top<TKey>(counts: Map<TKey, number>) {
  let best: { key: TKey; count: number } | null = null
  for (const [key, count] of counts)
    if (!best || count > best.count) best = { key, count }
  return best
}

function bump<TKey>(counts: Map<TKey, number>, key: TKey) {
  counts.set(key, (counts.get(key) ?? 0) + 1)
}

export function recapFacts(
  // Oldest first.
  games: Array<TransformedGame>,
  year: number,
  today = dayjs(),
): RecapFacts {
  const totals: DayCounts = { games: 0, win: 0, loss: 0, draw: 0 }
  const perDay = new Map<string, number>()
  const perMonth = new Map<string, number>()
  const perWeekday = new Map<number, number>()
  const perHour = new Map<number, number>()
  const perTimeClass = new Map<string, number>()
  const journeys = new Map<string, RatingJourney>()

  for (const game of games) {
    totals.games++
    totals[game.resultForPlayer]++
    bump(perDay, game.gameEndDate)
    bump(perMonth, game.gameEndDate.slice(5, 7))
    const ended = dayjs.unix(game.endTime)
    bump(perWeekday, (ended.day() + 6) % 7)
    bump(perHour, ended.hour())
    bump(perTimeClass, game.time_class)

    const rating = Number(game.PlayerELO)
    if (!game.PlayerELO || !Number.isFinite(rating)) continue
    const journey = journeys.get(game.time_class)
    if (!journey) {
      journeys.set(game.time_class, {
        timeClass: game.time_class,
        games: 1,
        start: rating,
        end: rating,
        peak: rating,
        peakGame: game,
      })
      continue
    }
    journey.games++
    journey.end = rating
    if (rating > journey.peak) {
      journey.peak = rating
      journey.peakGame = game
    }
  }

  // The longest run of days in a row with a game.
  let longestRun: RecapFacts['longestRun'] = null
  const days = [...perDay.keys()].sort()
  let runStart = 0
  for (let i = 0; i < days.length; i++) {
    const continues =
      i > 0 && keyDate(days[i]).diff(keyDate(days[i - 1]), 'day') === 1
    if (!continues) runStart = i
    const length = i - runStart + 1
    if (!longestRun || length > longestRun.days)
      longestRun = { days: length, from: days[runStart], to: days[i] }
  }

  const yearEnd = dayjs(new Date(year, 11, 31))
  const lastDay = today.isBefore(yearEnd, 'day') ? today : yearEnd
  const daysSoFar = lastDay.isBefore(dayjs(new Date(year, 0, 1)), 'day')
    ? 0
    : lastDay.diff(dayjs(new Date(year, 0, 1)), 'day') + 1

  const busiestDay = top(perDay)
  const busiestMonth = top(perMonth)
  const weekday = top(perWeekday)
  const hour = top(perHour)
  const main = top(perTimeClass)

  return {
    totals,
    daysPlayed: perDay.size,
    daysSoFar,
    busiestDay: busiestDay && { key: busiestDay.key, games: busiestDay.count },
    busiestMonth: busiestMonth && {
      month: busiestMonth.key,
      games: busiestMonth.count,
    },
    longestRun,
    favouriteWeekday: weekday && { weekday: weekday.key, games: weekday.count },
    favouriteHour: hour && { hour: hour.key, games: hour.count },
    mainTimeClass: main && { timeClass: main.key, games: main.count },
    ratings: [...journeys.values()].sort((a, b) => b.games - a.games),
  }
}

// Recap season: from 1 December to 15 January. The year it's about is the
// one ending (in December) or just ended (in January). Null outside it.
export function recapSeasonYear(today = dayjs()): number | null {
  if (today.month() === 11) return today.year()
  if (today.month() === 0 && today.date() <= 15) return today.year() - 1
  return null
}

// The year a recap is about when nobody asked for one: this year's from
// December on, and last year's until then. A year barely begun has nothing
// to look back on, and people search for the last one well past January.
export function recapYear(today = dayjs()): number {
  return today.month() === 11 ? today.year() : today.year() - 1
}
