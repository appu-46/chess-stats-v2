import { useQueries } from '@tanstack/react-query'
import { fetchMonthGames } from '../services/apiPlayer'
import { countMonth } from '../helpers/activityCalendar'
import { limitConcurrency } from '../helpers/limitConcurrency'
import type { DayActivity } from '../helpers/activityCalendar'
import type { RawGame } from '../services/apiPlayer'
import type { Platform } from '../helpers/platform'

// chess.com serves each month as one file and copes with a few at once;
// lichess streams games and wants one request at a time.
const limiters: Record<Platform, ReturnType<typeof limitConcurrency>> = {
  'chess.com': limitConcurrency(4),
  lichess: limitConcurrency(1),
}

// Each month is counted once per download, however often the page renders.
const counted = new WeakMap<Array<RawGame>, DayActivity>()

function countedMonth(
  games: Array<RawGame>,
  username: string,
  platform: Platform,
) {
  let days = counted.get(games)
  if (!days) {
    days = countMonth(games, username, platform)
    counted.set(games, days)
  }
  return days
}

// A year of games, counted per day, for the activity grid. Loads the given
// months ('MM') newest first, under the same cache keys as useGames, so a
// day opened from the grid shows its games without downloading anything.
function useYearActivity(
  username: string,
  platform: Platform,
  year: number,
  months: Array<string>,
) {
  const limit = limiters[platform]
  const newestFirst = [...months].reverse()
  return useQueries({
    queries: newestFirst.map((month) => ({
      queryKey: ['games', platform, username, month, String(year)],
      queryFn: () =>
        limit(() => fetchMonthGames(platform, username, String(year), month)),
      // Finished months don't change; the current one gets new games.
      staleTime: 30 * 60 * 1000,
    })),
    combine: (results) => {
      const days: DayActivity = new Map()
      // Months ('MM') still downloading: the grid pulses them rather than
      // showing them as empty.
      const pending = new Set<string>()
      let loaded = 0
      let failed = 0
      results.forEach((result, index) => {
        if (result.isPending) pending.add(newestFirst[index])
      })
      for (const result of results) {
        if (result.isError) failed++
        if (!result.data) continue
        loaded++
        for (const [key, day] of countedMonth(result.data, username, platform))
          days.set(key, day)
      }
      return { days, pending, loaded, failed, total: results.length }
    },
  })
}

export default useYearActivity
