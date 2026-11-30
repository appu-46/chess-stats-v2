import { useCallback, useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { fetchMonthGames } from '../services/apiPlayer'
import { countDays, transformMonth } from '../helpers/activityCalendar'
import { limitConcurrency } from '../helpers/limitConcurrency'
import type { DayActivity } from '../helpers/activityCalendar'
import type { TransformedGame } from '../helpers/transformGame'
import type { UseQueryResult } from '@tanstack/react-query'
import type { RawGame } from '../services/apiPlayer'
import type { Platform } from '../helpers/platform'

// chess.com serves each month as one file and copes with a few at once;
// lichess streams games and wants one request at a time.
const limiters: Record<Platform, ReturnType<typeof limitConcurrency>> = {
  'chess.com': limitConcurrency(4),
  lichess: limitConcurrency(1),
}

// Each month is transformed and counted once per download, however often
// the page renders.
const perMonth = new WeakMap<
  Array<RawGame>,
  { games: Array<TransformedGame>; days: DayActivity }
>()

function monthOf(games: Array<RawGame>, username: string, platform: Platform) {
  let month = perMonth.get(games)
  if (!month) {
    const transformed = transformMonth(games, username, platform)
    month = { games: transformed, days: countDays(transformed) }
    perMonth.set(games, month)
  }
  return month
}

// A year of games, and their counts per day, for the activity grid and the
// recap. Loads the given months ('MM') newest first, under the same cache
// keys as useGames, so a day opened from the grid shows its games without
// downloading anything.
function useYearActivity(
  username: string,
  platform: Platform,
  year: number,
  months: Array<string>,
) {
  const limit = limiters[platform]
  const monthsKey = [...months].reverse().join(',')
  const newestFirst = useMemo(
    () => (monthsKey ? monthsKey.split(',') : []),
    [monthsKey],
  )

  // Kept stable, so React Query only re-combines when a month's download
  // changes, not on every render (the grid re-renders on each hover).
  const combine = useCallback(
    (results: Array<UseQueryResult<Array<RawGame>>>) => {
      const days: DayActivity = new Map()
      // Oldest first, across months.
      const games: Array<TransformedGame> = []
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
        const month = monthOf(result.data, username, platform)
        for (const [key, day] of month.days) days.set(key, day)
        games.push(...month.games)
      }
      games.sort((a, b) => a.endTime - b.endTime)
      return { days, games, pending, loaded, failed, total: results.length }
    },
    [username, platform, newestFirst],
  )

  return useQueries({
    queries: newestFirst.map((month) => ({
      queryKey: ['games', platform, username, month, String(year)],
      queryFn: () =>
        limit(() => fetchMonthGames(platform, username, String(year), month)),
      // Finished months don't change; the current one gets new games.
      staleTime: 30 * 60 * 1000,
    })),
    combine,
  })
}

export default useYearActivity
