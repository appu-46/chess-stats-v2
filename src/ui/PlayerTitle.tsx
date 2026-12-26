import styled from 'styled-components'
import useProfile from '../hooks/useProfile'
import type { Platform } from '../helpers/platform'

// A player's title (GM, IM...) beside their name. Games from chess.com
// don't carry titles, so they're looked up with the profile (cached, so
// it's shared with the profile pages and the hover card). Lichess games
// don't need the lookup, but it costs nothing from the cache.
const TitleBadge = styled.span`
  flex-shrink: 0;
  padding: 0.1rem 0.4rem;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: #fff;
  background: #7d2828;
`

function PlayerTitle({
  name,
  platform,
}: {
  name: string
  platform: Platform | null
}) {
  const { data } = useProfile(
    platform ? name : undefined,
    platform ?? undefined,
  )
  if (!data?.title) return null
  return <TitleBadge>{data.title}</TitleBadge>
}

export default PlayerTitle
