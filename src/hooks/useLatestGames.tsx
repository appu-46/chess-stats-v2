import { useQuery } from '@tanstack/react-query'
import { fetchLatestGames } from '../services/apiPlayer'
import { DEFAULT_PLATFORM } from '../helpers/platform'
import type { Platform } from '../helpers/platform'

function useLatestGames(
  username: string,
  count: number,
  platform: Platform = DEFAULT_PLATFORM,
  enabled = true,
) {
  const { data, isPending, error } = useQuery({
    queryKey: ['latestGames', platform, username, count],
    queryFn: () => fetchLatestGames(platform, username, count),
    enabled,
    staleTime: 2 * 60 * 1000,
  })

  return { games: data, isPending, error }
}

export default useLatestGames
