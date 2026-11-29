// A player's name in the game viewer: a link to their profile here, and on
// a mouse, a small card on hover with who they are and their rating now in
// this game's time control, next to what they were rated in the game.
// The card fetches only once it opens, after a short pause, so sweeping
// the pointer across both names doesn't send any requests.
import styled from 'styled-components'
import { HoverCard } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { Link } from '@tanstack/react-router'
import useProfile from '../hooks/useProfile'
import useCurrentRatings from '../hooks/useCurrentRatings'
import { getTimeControls } from '../helpers/timeControls'
import { platformSearch } from '../helpers/platform'
import CountryFlag from './CountryFlag'
import { Pulse } from './DashboardSkeleton'
import type { ReactNode } from 'react'
import type { Platform } from '../helpers/platform'

// A wrapper rather than styled(Link), which loses the router's typing.
const NameLink = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  a {
    color: inherit;
    text-decoration: none;
  }

  a:hover,
  a:focus-visible {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

const Card = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: 15rem;
`

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
`

const Avatar = styled.img`
  flex-shrink: 0;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 8px;
  object-fit: cover;
`

const AvatarFallback = styled.span`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 8px;
  font-weight: 700;
  background: light-dark(rgba(0, 0, 0, 0.07), rgba(255, 255, 255, 0.08));
`

const Who = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`

const Username = styled.div`
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  font-weight: 700;

  span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`

const Title = styled.span`
  flex-shrink: 0;
  padding: 0 0.3rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 800;
  color: #fff;
  background: #7d2828;
`

const RealName = styled.div`
  font-size: 0.8rem;
  opacity: 0.65;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const RatingRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  min-height: 1.4rem;
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;

  svg {
    flex-shrink: 0;
    align-self: center;
  }
`

const Now = styled.span`
  font-size: 1.05rem;
  font-weight: 700;
`

const Muted = styled.span`
  opacity: 0.6;
`

const Change = styled.span<{ $up: boolean }>`
  margin-left: auto;
  font-weight: 600;
  color: ${({ $up }) =>
    $up ? 'light-dark(#15803d, #4ade80)' : 'light-dark(#b91c1c, #f87171)'};
`

const Hint = styled.div`
  font-size: 0.75rem;
  opacity: 0.5;
`

function CardBody({
  username,
  platform,
  timeClass,
  gameRating,
}: {
  username: string
  platform: Platform
  timeClass: string
  gameRating: number | null
}) {
  const profile = useProfile(username, platform)
  const ratings = useCurrentRatings(username, platform, true)
  const control = getTimeControls(platform).find(
    (entry) => entry.timeClass === timeClass,
  )
  const now = ratings.data?.[timeClass]?.rating ?? null
  const change = now != null && gameRating != null ? now - gameRating : null

  const data = profile.data
  return (
    <Card>
      <Head>
        {profile.isPending ? (
          <Pulse $w="2.5rem" $h="2.5rem" $radius="8px" />
        ) : data?.avatar ? (
          <Avatar src={data.avatar} alt="" />
        ) : (
          <AvatarFallback aria-hidden>
            {username.charAt(0).toUpperCase()}
          </AvatarFallback>
        )}
        <Who>
          <Username>
            {data?.title && <Title>{data.title}</Title>}
            {data && <CountryFlag country={data.country} size={16} />}
            <span>{username}</span>
          </Username>
          {data?.name && <RealName>{data.name}</RealName>}
        </Who>
      </Head>

      {control && (
        <RatingRow>
          {ratings.isPending ? (
            <Pulse $w="9rem" $h="0.95rem" />
          ) : now == null ? (
            <Muted>No current {control.label.toLowerCase()} rating</Muted>
          ) : (
            <>
              <control.icon size={13} color={control.color} aria-hidden />
              <Now>{now}</Now>
              <Muted>{control.label.toLowerCase()} now</Muted>
              {change != null && change !== 0 && (
                <Change
                  $up={change > 0}
                  title={`Rated ${gameRating} in this game`}
                >
                  {change > 0 ? '+' : '−'}
                  {Math.abs(change)}
                </Change>
              )}
            </>
          )}
        </RatingRow>
      )}

      <Hint>Click to open their profile</Hint>
    </Card>
  )
}

function PlayerHoverCard({
  username,
  platform,
  timeClass,
  gameRating,
  onOpen,
  fallback,
}: {
  username: string
  platform: Platform
  // The game's time control, as in TransformedGame.time_class.
  timeClass: string
  // What they were rated in this game; null when unrated.
  gameRating: number | null
  // Runs as the link is followed, e.g. to close the popup it sits in.
  onOpen?: () => void
  // What to show for a name that isn't an account (Lichess's anonymous
  // players and Stockfish).
  fallback: ReactNode
}) {
  // Phones and tablets: no hover, so a tap just follows the link.
  const canHover = useMediaQuery('(hover: hover)')

  // Lichess's anonymous players and Stockfish have no account to link to,
  // and are the only players who come without a rating.
  if (gameRating == null) return <>{fallback}</>

  const link = (
    <NameLink>
      <Link
        to="/profile/$username"
        params={{ username }}
        search={platformSearch(platform)}
        onClick={onOpen}
      >
        {username}
      </Link>
    </NameLink>
  )

  if (!canHover) return link

  return (
    <HoverCard
      openDelay={350}
      closeDelay={150}
      position="bottom-start"
      shadow="md"
      radius="md"
      withinPortal
      // Above the game viewer's popup (zIndex 300).
      zIndex={400}
    >
      <HoverCard.Target>{link}</HoverCard.Target>
      <HoverCard.Dropdown
        style={{
          background: 'light-dark(#f6fcf9, #10261d)',
          border:
            '1px solid light-dark(rgba(52, 163, 126, 0.3), rgba(110, 231, 183, 0.18))',
        }}
      >
        <CardBody
          username={username}
          platform={platform}
          timeClass={timeClass}
          gameRating={gameRating}
        />
      </HoverCard.Dropdown>
    </HoverCard>
  )
}

export default PlayerHoverCard
