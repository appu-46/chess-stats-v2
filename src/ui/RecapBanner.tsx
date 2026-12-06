// In recap season (December to mid-January), a small strip at the bottom
// of every page pointing to the year's recap: the player being viewed,
// else the signed-in user's own account, else a picker. Dismissed, it stays
// away until next season. Not on the home page (which has its own big
// button) or on the recap pages themselves.
import { useEffect, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import { Link, useParams, useRouterState } from '@tanstack/react-router'
import { TbPlayerTrackPrevFilled, TbX } from 'react-icons/tb'
import useGoogleUser from '../hooks/useGoogleUser'
import useGetUser from '../hooks/useGetUser'
import usePlatform from '../hooks/usePlatform'
import { recapSeasonYear } from '../helpers/recap'
import { parsePlatform, platformSearch } from '../helpers/platform'

const rise = keyframes`
  from {
    opacity: 0;
    transform: translate(-50%, 1rem);
  }
`

const Strip = styled.aside`
  position: fixed;
  left: 50%;
  bottom: 1.25rem;
  z-index: 150;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.35rem;
  max-width: calc(100vw - 2rem);
  padding: 0.35rem 0.35rem 0.35rem 0.4rem;
  border-radius: 999px;
  color: #fff;
  background: linear-gradient(135deg, #17785a, #239c78 55%, #2fb58c);
  box-shadow:
    0 0 0 1px rgba(110, 231, 183, 0.35),
    0 10px 30px rgba(0, 0, 0, 0.35);
  animation: ${rise} 0.4s ease-out 0.6s backwards;

  /* The site's theme colours text elements directly. */
  && :is(span, a, button) {
    color: #fff;
  }

  /* Phones: above the bottom tab bar. */
  @media (max-width: 768px) {
    bottom: calc(4.6rem + env(safe-area-inset-bottom));
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`

const goStyles = `
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
  padding: 0.3rem 0.5rem 0.3rem 0.25rem;
  border: none;
  border-radius: 999px;
  background: none;
  cursor: pointer;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 700;
  text-decoration: none;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);

  &:hover span:last-child,
  &:focus-visible span:last-child {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

// Shrinks (and its text ends in "…") rather than pushing under the close
// button on a narrow screen.
const GoLink = styled.span`
  display: flex;
  min-width: 0;
  overflow: hidden;

  a {
    max-width: 100%;
    ${goStyles}
  }
`

const Icon = styled.span`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
`

const Text = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const Close = styled.button`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.9rem;
  height: 1.9rem;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.15);
  opacity: 0.85;

  &:hover,
  &:focus-visible {
    opacity: 1;
    background: rgba(0, 0, 0, 0.3);
  }
`

const dismissedKey = (year: number) => `recap-banner-dismissed-${year}`

function readDismissed(year: number) {
  try {
    return localStorage.getItem(dismissedKey(year)) === 'true'
  } catch {
    return false
  }
}

function RecapBanner() {
  const year = recapSeasonYear()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const params = useParams({ strict: false })
  const routePlatform = usePlatform()
  const { data: googleUser } = useGoogleUser()
  const { data: dbUser } = useGetUser(googleUser?.sub)
  const [dismissed, setDismissed] = useState(() =>
    year === null ? true : readDismissed(year),
  )

  const section = pathname.split('/').filter(Boolean)[0] ?? ''
  const hidden =
    year === null || dismissed || section === '' || section === 'recap'

  // While the strip floats over the bottom of the page, leave room under
  // the page for it, so nothing (a board's controls, say) stays covered.
  useEffect(() => {
    if (hidden) return
    document.body.classList.add('recap-strip-shown')
    return () => document.body.classList.remove('recap-strip-shown')
  }, [hidden])

  if (hidden) return null

  const viewed = params.username
  const own: string | undefined = dbUser?.chessUserId ?? undefined
  const ownPlatform = parsePlatform(dbUser?.chessPlatform)
  const isOwn =
    !!own &&
    (!viewed ||
      (viewed.toLowerCase() === own.toLowerCase() &&
        routePlatform === ownPlatform))
  const target = viewed
    ? { username: viewed, platform: routePlatform }
    : own
      ? { username: own, platform: ownPlatform }
      : null

  const label = isOwn
    ? `Your ${year} recap is ready`
    : target
      ? `Rewind ${target.username}'s ${year}`
      : `${year} recaps are here: rewind any player's year`

  function dismiss() {
    setDismissed(true)
    try {
      localStorage.setItem(dismissedKey(year!), 'true')
    } catch {
      // Private mode etc.: it just comes back next visit.
    }
  }

  const content = (
    <>
      <Icon>
        <TbPlayerTrackPrevFilled size={15} aria-hidden />
      </Icon>
      <Text>{label} →</Text>
    </>
  )

  return (
    <Strip aria-label={`${year} recap`}>
      {target ? (
        <GoLink>
          <Link
            to="/recap/$username"
            params={{ username: target.username }}
            search={{ year: String(year), ...platformSearch(target.platform) }}
          >
            {content}
          </Link>
        </GoLink>
      ) : (
        <GoLink>
          <Link to="/recap" search={platformSearch(routePlatform)}>
            {content}
          </Link>
        </GoLink>
      )}
      <Close type="button" aria-label="Hide until next year" onClick={dismiss}>
        <TbX size={15} />
      </Close>
    </Strip>
  )
}

export default RecapBanner
