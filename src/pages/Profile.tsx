import styled from 'styled-components'
import { FaGamepad, FaHourglassHalf, FaTrophy, FaTwitch } from 'react-icons/fa'
import { BsClockHistory } from 'react-icons/bs'
import { SiChessdotcom, SiLichess } from 'react-icons/si'
import { RiVipDiamondFill } from 'react-icons/ri'
import { MdDateRange } from 'react-icons/md'
import { FiExternalLink } from 'react-icons/fi'
import { HiUserGroup } from 'react-icons/hi'
import { CgProfile } from 'react-icons/cg'
import { TbChevronDown } from 'react-icons/tb'
import { Link, useParams } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Modal } from '@mantine/core'
import { rememberPlayer } from '../helpers/playerSuggestions'
import useProfile from '../hooks/useProfile'
import PlatformBadge from '../ui/PlatformBadge'
import Spinner from '../ui/Spinner'
import { formatDate, formatDay, formatLastActive } from '../helpers/DateFormat'
import useStats from '../hooks/useStats'
import { upsertChessUser } from '../services/apiUser'
import usePlatform from '../hooks/usePlatform'
import { PLATFORM_LABELS, platformSearch } from '../helpers/platform'
import RatingCards from '../ui/RatingCards'
import RecentGames from '../ui/RecentGames'
import Tournaments from '../ui/Tournaments'
import useTournaments from '../hooks/useTournaments'
import { PageEyebrow } from '../ui/PageHeader'
import ProfileActions from '../ui/ProfileActions'
import SwitchPlayer from '../ui/SwitchPlayer'
import PageError from '../ui/PageError'
import CountryFlag from '../ui/CountryFlag'
import { brandModalStyles } from '../ui/modalStyles'
import type { ReactNode } from 'react'
import type { Platform } from '../helpers/platform'
// ── Layout ──────────────────────────────────────────────────────────
// Everything full width, one under the other: who the player is, then
// their ratings, tournaments and games.
const PageWrapper = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.75rem;
  padding: 0.5rem 2rem 1.5rem;

  @media (max-width: 768px) {
    padding: 1rem;
    gap: 1.5rem;
  }
`

const Panel = styled.div`
  background: rgba(255, 255, 255, 0.03);
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  border-radius: 16px;
  padding: 1.75rem;

  @media (max-width: 768px) {
    padding: 1.25rem;
  }

  [data-mantine-color-scheme='light'] & {
    background: rgba(255, 255, 255, 0.5);
    border: 1.5px solid rgba(0, 0, 0, 0.22);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  }
`

const ProfileCard = styled(Panel)`
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
`

const SectionHeading = styled.h3`
  margin: 0 0 0.85rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.8;
`

// "<icon> PROFILE" above the cards. The identity card below already is
// the player header, so this page takes only the eyebrow.
const EyebrowRow = styled.div`
  margin-bottom: -0.75rem;
`

const WidePanel = styled(Panel)`
  padding-top: 1.4rem;
  padding-bottom: 1.4rem;
`

const SeeAll = styled.span`
  a {
    font-size: 0.82rem;
    font-weight: 600;
    color: light-dark(var(--brand), var(--brand-soft));
    text-decoration: none;
    opacity: 0.85;
  }

  a:hover,
  a:focus-visible {
    opacity: 1;
    text-decoration: underline;
  }
`

// ── Identity header ─────────────────────────────────────────────────

const Identity = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.25rem;

  @media (max-width: 768px) {
    flex-direction: column;
    text-align: center;
    gap: 1rem;
  }
`

// The photo opens a larger view; without one (lichess has no avatars)
// it's just the ring around the platform icon.
const AvatarFrame = styled.button`
  flex-shrink: 0;
  border-radius: 50%;
  /* Thin ring with a gap, so the photo reads as a clean circle against
     the card instead of blending into it. */
  padding: 4px;
  border: 1.5px solid rgba(187, 247, 208, 0.35);
  background: none;
  color: inherit;
  transition: border-color 0.2s ease;

  &:enabled {
    cursor: zoom-in;
  }

  &:enabled:hover,
  &:focus-visible {
    border-color: rgba(187, 247, 208, 0.7);
  }

  [data-mantine-color-scheme='light'] & {
    border-color: rgba(20, 83, 45, 0.35);
  }
`

// chess.com only stores avatars at 200x200, so the large view stops a
// little past that rather than blowing it up into a blur.
const LargeAvatar = styled.img`
  display: block;
  width: min(16rem, 70vw);
  aspect-ratio: 1;
  margin: 0 auto;
  border-radius: 20px;
  object-fit: cover;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.35);
`

const AvatarCaption = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  margin-top: 1rem;
  text-align: center;

  strong {
    font-size: 1.1rem;
  }

  a {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.85rem;
    font-weight: 600;
    color: light-dark(var(--brand), var(--brand-soft));
    text-decoration: none;
  }

  a:hover,
  a:focus-visible {
    text-decoration: underline;
  }
`

const Avatar = styled.img`
  display: block;
  width: 6.5rem;
  height: 6.5rem;
  border-radius: 50%;
  object-fit: cover;

  @media (max-width: 768px) {
    width: 6rem;
    height: 6rem;
  }
`

const AvatarPlaceholder = styled.div`
  width: 6.5rem;
  height: 6.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);

  @media (max-width: 768px) {
    width: 6rem;
    height: 6rem;
  }
`

const IdentityText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  /* Can narrow (its handle/country line wraps) so the 2×2 action grid
     fits beside it on wide screens; below that the grid wraps under. */
  flex: 1 1 16rem;

  /* Phones stack the header in a column, where that basis would be a
     16rem height. */
  @media (max-width: 768px) {
    flex: none;
    align-items: center;
  }
`

// The name (a link to the player's page on the platform) and the switch
// button beside it, which can't sit inside the link.
const NameRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem 0.75rem;

  @media (max-width: 768px) {
    justify-content: center;
  }
`

const NameLine = styled.a`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  text-decoration: none;
  color: inherit;

  @media (max-width: 768px) {
    justify-content: center;
  }
`

const DisplayName = styled.h1`
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.01em;

  @media (max-width: 768px) {
    font-size: 1.75rem;
  }
`

const ChessTitle = styled.span`
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  background: #7d2828;
  color: white;
  font-size: 0.85rem;
  font-weight: 800;
  letter-spacing: 0.04em;
`

const SubLine = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem 0.75rem;
  font-size: 0.95rem;

  @media (max-width: 768px) {
    justify-content: center;
  }
`

const Muted = styled.span`
  opacity: 0.8;
`

const Country = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  opacity: 0.9;

  img {
    width: 20px;
    height: 20px;
    object-fit: contain;
  }
`

const RatingsNote = styled.p`
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.6;
`

// ── Recent games ────────────────────────────────────────────────────

// On the page itself rather than in a box: most of the time it's one line.
const GamesHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.25rem;

  ${SectionHeading} {
    margin: 0 auto 0 0;
  }
`

const ShowGames = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 2.25rem;
  padding: 0 1rem;
  border-radius: 999px;
  border: 1px solid light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.12));
  background: light-dark(rgba(0, 0, 0, 0.03), rgba(255, 255, 255, 0.04));
  color: inherit;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.08));
  }

  /* Under the heading and the link, easy to tap. */
  @media (max-width: 768px) {
    order: 1;
    width: 100%;
    min-height: 2.75rem;
  }
`

const GamesList = styled.div`
  margin-top: 1rem;
`

// The games are only fetched once they're asked for.
function GamesOnDemand({
  username,
  platform,
}: {
  username: string
  platform: Platform
}) {
  const [asked, setAsked] = useState(false)
  return (
    <section aria-label="Recent games">
      <GamesHeader>
        <SectionHeading>Recent games</SectionHeading>
        {!asked && (
          <ShowGames type="button" onClick={() => setAsked(true)}>
            <TbChevronDown size={16} aria-hidden />
            Show recent games
          </ShowGames>
        )}
        <SeeAll>
          <Link
            to="/games/$username"
            params={{ username }}
            search={{
              year: undefined,
              month: undefined,
              day: undefined,
              ...platformSearch(platform),
            }}
          >
            See all games →
          </Link>
        </SeeAll>
      </GamesHeader>
      {asked && (
        <GamesList>
          <RecentGames username={username} platform={platform} />
        </GamesList>
      )}
    </section>
  )
}

// ── Details ─────────────────────────────────────────────────────────

// A strip along the bottom of the player's card.
const DetailList = styled.dl`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 1rem 2rem;
  margin: 0;
  padding-top: 1.3rem;
  border-top: 1px solid
    light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.08));

  /* Not enough room for six in a row: three to a row, in line. */
  @media (max-width: 1200px) {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @media (max-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem 0.75rem;
  }
`

const Detail = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: 0.7rem;
  min-width: 0;

  @media (max-width: 360px) {
    display: block;
  }
`

const DetailIcon = styled.span<{ $accent: string }>`
  grid-row: span 2;
  width: 2.1rem;
  height: 2.1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  color: ${({ $accent }) => $accent};
  background: color-mix(in srgb, ${({ $accent }) => $accent} 14%, transparent);

  /* The narrowest phones have no width to spare for it. */
  @media (max-width: 360px) {
    display: none;
  }
`

const DetailLabel = styled.dt`
  font-size: 0.75rem;
  line-height: 1.3;
  opacity: 0.8;
  white-space: nowrap;
`

const DetailValue = styled.dd`
  grid-column: 2;
  margin: 0;
  min-width: 0;
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  a {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: inherit;
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }
`

// ── Shared with Favorites / Games ───────────────────────────────────

export const ProfileInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  flex: 1;
  min-width: 0;
`

export const TitleBadge = styled.span`
  font-size: 1rem;
  padding: 0.25rem 0.65rem;
  border-radius: 12px;
  background: #7d2828;
  font-weight: 1000;
  color: white;
  width: fit-content;

  [data-mantine-color-scheme='light'] & {
    color: white;
  }
`

export const Username = styled.div`
  font-size: 0.95rem;
  opacity: 0.6;
  display: flex;
  align-items: center;
  gap: 0.5rem;
`

export const MetaRow = styled.div`
  display: flex;
  gap: 1.5rem;
  flex-wrap: wrap;
`

function formatPlayTime(seconds: number) {
  const hours = Math.round(seconds / 3600)
  return `${hours.toLocaleString('en-IN')} hours`
}

function Profile() {
  const { username } = useParams({ from: '/profile/$username' })
  const platform = usePlatform()
  const {
    data: profile,
    isPending: isFetchingProfile,
    error: errorProfile,
  } = useProfile(username, platform)
  const upsertMutation = useMutation({ mutationFn: upsertChessUser })
  const [avatarOpen, setAvatarOpen] = useState(false)
  // Where the avatar sits relative to the screen's centre, so the popup
  // can grow out of it and shrink back into it.
  const [avatarOffset, setAvatarOffset] = useState({ x: 0, y: 0 })
  const {
    data: stats,
    isPending: isFetchingStats,
    error: errorStats,
  } = useStats(username, platform)
  const tournaments = useTournaments(username, platform)

  useEffect(() => {
    if (!profile) return
    upsertMutation.mutate(profile)
    rememberPlayer(profile.platform, profile)
  }, [profile?.platform, profile?.playerId])

  // Without the profile there's no page; without the stats (chess.com's
  // /stats fails for some accounts) only the ratings are missing.
  if (errorProfile) return <PageError error={errorProfile} />

  if (isFetchingProfile || isFetchingStats) return <Spinner />

  const {
    avatar: playerAvatar = null,
    url = undefined,
    name: playerName = null,
    title = null,
    followers = null,
    lastOnline = null,
    joined = null,
    status = null,
    league = null,
    totalGames = null,
    playTimeSeconds = null,
    streamUrl = null,
    country = null,
  } = profile ?? {}

  const PlatformIcon = platform === 'lichess' ? SiLichess : SiChessdotcom

  // Rows render only when the platform actually reports that value, so
  // chess.com shows League/Status and lichess shows Games/Play Time.
  const details: Array<{
    icon: ReactNode
    label: string
    accent: string
    value: ReactNode
    title?: string
    show: boolean
  }> = [
    {
      icon: <HiUserGroup size={16} />,
      label: 'Followers',
      accent: '#06b6d4',
      value: followers?.toLocaleString('en-IN'),
      show: followers != null,
    },
    {
      icon: <MdDateRange size={16} />,
      label: 'Joined',
      accent: '#22c55e',
      value: joined ? formatDay(joined) : '—',
      title: joined ? formatDate(joined).formattedDateTime : undefined,
      show: true,
    },
    {
      icon: <FaTrophy size={14} />,
      label: 'League',
      accent: '#f59e0b',
      value: league || '—',
      show: platform === 'chess.com',
    },
    {
      icon: <RiVipDiamondFill size={15} />,
      label: 'Status',
      accent: '#3b82f6',
      value: status ? status.charAt(0).toUpperCase() + status.slice(1) : '—',
      show: platform === 'chess.com',
    },
    {
      icon: <FaGamepad size={16} />,
      label: 'Games played',
      accent: '#22c55e',
      value: totalGames?.toLocaleString('en-IN'),
      show: totalGames != null,
    },
    {
      icon: <FaHourglassHalf size={14} />,
      label: 'Play time',
      accent: '#3b82f6',
      value: playTimeSeconds != null ? formatPlayTime(playTimeSeconds) : '—',
      show: playTimeSeconds != null,
    },
    {
      icon: <BsClockHistory size={15} />,
      label: 'Last active',
      accent: '#eab308',
      value: lastOnline ? formatLastActive(lastOnline) : '—',
      title: lastOnline ? formatDate(lastOnline).formattedDateTime : undefined,
      show: true,
    },
    {
      icon: <FaTwitch size={15} />,
      label: 'Stream',
      accent: '#a855f7',
      value: streamUrl ? (
        <a href={streamUrl} target="_blank" rel="noopener noreferrer">
          {
            /* The icon says Twitch already. */ streamUrl.replace(
              /^https?:\/\/(www\.)?(twitch\.tv\/)?/,
              '',
            )
          }
          <FiExternalLink size={12} />
        </a>
      ) : null,
      show: streamUrl != null,
    },
  ]

  const handle = profile?.username ?? username

  return (
    <PageWrapper>
      <EyebrowRow>
        <PageEyebrow icon={CgProfile} section="Profile" />
      </EyebrowRow>

      <ProfileCard>
        <Identity>
          <AvatarFrame
            type="button"
            disabled={!playerAvatar}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              setAvatarOffset({
                x: rect.left + rect.width / 2 - window.innerWidth / 2,
                y: rect.top + rect.height / 2 - window.innerHeight / 2,
              })
              setAvatarOpen(true)
            }}
            aria-label={
              playerAvatar
                ? `View ${playerName || handle}'s photo larger`
                : undefined
            }
          >
            {playerAvatar ? (
              <Avatar src={playerAvatar} alt={playerName || handle} />
            ) : (
              <AvatarPlaceholder>
                <PlatformIcon size={40} />
              </AvatarPlaceholder>
            )}
          </AvatarFrame>
          {playerAvatar && (
            <Modal
              opened={avatarOpen}
              onClose={() => setAvatarOpen(false)}
              centered
              radius="lg"
              size="auto"
              withCloseButton={false}
              styles={brandModalStyles}
              classNames={{
                content: 'avatar-zoom',
                overlay: 'avatar-zoom-overlay',
              }}
              transitionProps={{
                duration: 320,
                transition: {
                  in: { opacity: 1, transform: 'translate(0, 0) scale(1)' },
                  out: {
                    opacity: 0,
                    transform: `translate(${avatarOffset.x}px, ${avatarOffset.y}px) scale(0.3)`,
                  },
                  transitionProperty: 'transform, opacity',
                },
              }}
              aria-label={`${playerName || handle}'s photo`}
            >
              <LargeAvatar src={playerAvatar} alt={playerName || handle} />
              <AvatarCaption>
                <strong>{playerName || handle}</strong>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  Open on {PLATFORM_LABELS[platform]}
                  <FiExternalLink size={12} aria-hidden />
                </a>
              </AvatarCaption>
            </Modal>
          )}

          <IdentityText>
            <NameRow>
              <NameLine href={url} target="_blank" rel="noopener noreferrer">
                {title && <ChessTitle>{title}</ChessTitle>}
                <DisplayName>{playerName || handle}</DisplayName>
              </NameLine>
              <SwitchPlayer platform={platform} />
            </NameRow>
            <SubLine>
              {playerName && <Muted>@{handle}</Muted>}
              <PlatformBadge platform={platform} />
              {country && (
                <>
                  <Country>
                    <CountryFlag country={country} size={20} />
                    {country.name}
                  </Country>
                </>
              )}
            </SubLine>
          </IdentityText>

          {profile && (
            <ProfileActions
              profile={profile}
              stats={stats}
              username={username}
            />
          )}
        </Identity>

        <DetailList aria-label="Details">
          {details
            .filter((detail) => detail.show)
            .map((detail) => (
              <Detail key={detail.label}>
                <DetailIcon $accent={detail.accent}>{detail.icon}</DetailIcon>
                <DetailLabel>{detail.label}</DetailLabel>
                <DetailValue title={detail.title}>{detail.value}</DetailValue>
              </Detail>
            ))}
        </DetailList>
      </ProfileCard>

      <section aria-label="Ratings and results">
        <SectionHeading>Ratings and results</SectionHeading>
        {errorStats && (
          <RatingsNote>
            {PLATFORM_LABELS[platform]} didn't return this player's ratings
            right now.
          </RatingsNote>
        )}
        <RatingCards stats={stats} platform={platform} />
      </section>

      {/* Most players have never finished one. */}
      {tournaments && (
        <WidePanel as="section">
          <SectionHeading>Tournaments</SectionHeading>
          <Tournaments
            // A new player starts on the first list again.
            key={`${platform}:${username}`}
            record={tournaments}
          />
        </WidePanel>
      )}

      <GamesOnDemand
        // A new player starts with them put away again.
        key={`${platform}:${username}`}
        username={username}
        platform={platform}
      />
    </PageWrapper>
  )
}

export default Profile
