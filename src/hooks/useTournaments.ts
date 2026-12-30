import { useQuery } from '@tanstack/react-query'
import { apiTournaments } from '../services/apiStats'
import { tournamentRecord } from '../helpers/tournaments'
import type { Platform } from '../helpers/platform'

// A player's finished tournaments: undefined until they've come, null when
// there are none. Only Chess.com lists them.
function useTournaments(username: string, platform: Platform) {
  const { data } = useQuery({
    queryKey: ['tournaments', platform, username],
    queryFn: () => apiTournaments(username),
    select: tournamentRecord,
    enabled: platform === 'chess.com',
    staleTime: 60 * 60 * 1000,
  })
  return data
}

export default useTournaments
