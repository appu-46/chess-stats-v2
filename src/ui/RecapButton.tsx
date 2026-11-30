// The home page's way into the year recap: a button that can't be missed,
// which asks whose year to show (a recap is always one player's) and then
// opens it. Starts from whatever was typed in the page's own search.
import { useState } from 'react'
import styled, { keyframes } from 'styled-components'
import { useNavigate } from '@tanstack/react-router'
import { Modal } from '@mantine/core'
import { TbPlayerTrackPrevFilled } from 'react-icons/tb'
import dayjs from 'dayjs'
import useFamousPlayers from '../hooks/useFamousPlayers'
import { platformSearch } from '../helpers/platform'
import { recapSeasonYear } from '../helpers/recap'
import PlayerSearchBar from './PlayerSearchBar'
import { brandModalStyles } from './modalStyles'
import type { FormEvent } from 'react'
import type { Platform } from '../helpers/platform'

const glow = keyframes`
  0%,
  100% {
    box-shadow:
      0 0 0 1px rgba(110, 231, 183, 0.35),
      0 6px 24px rgba(52, 163, 126, 0.35);
  }

  50% {
    box-shadow:
      0 0 0 1px rgba(110, 231, 183, 0.6),
      0 8px 36px rgba(52, 163, 126, 0.6);
  }
`

// A band of light passing over the button now and then.
const shine = keyframes`
  0%,
  65% {
    transform: translateX(-120%) skewX(-20deg);
  }

  100% {
    transform: translateX(320%) skewX(-20deg);
  }
`

const Button = styled.button`
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.8rem 1.5rem 0.8rem 1.1rem;
  border: none;
  border-radius: 999px;
  cursor: pointer;
  color: #fff;
  text-align: left;
  /* Deeper than the site's usual green fill, so white text reads well. */
  background: linear-gradient(135deg, #17785a, #239c78 55%, #2fb58c);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  animation: ${glow} 2.6s ease-in-out infinite;
  transition: transform 0.15s ease;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 35%;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.35),
      transparent
    );
    animation: ${shine} 3.8s ease-in-out infinite;
    pointer-events: none;
  }

  &:hover {
    transform: translateY(-2px) scale(1.02);
  }

  &:active {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;

    &::after {
      animation: none;
      display: none;
    }
  }
`

// The global theme colours every span directly (styles.css), so the
// button's white has to be asked for again on its inner spans.
const Icon = styled.span`
  color: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
`

const Words = styled.span`
  color: inherit;
  display: flex;
  flex-direction: column;
  line-height: 1.2;

  strong {
    font-size: 1.15rem;
    font-weight: 800;
  }

  small {
    font-size: 0.82rem;
    opacity: 0.9;
  }
`

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`

const Lead = styled.p`
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.75;
`

const Picks = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;

  > span {
    opacity: 0.6;
    margin-right: 0.2rem;
  }

  button {
    padding: 0.25rem 0.7rem;
    border-radius: 999px;
    cursor: pointer;
    color: inherit;
    font-weight: 600;
    background: transparent;
    border: 1px solid light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.12));
  }

  button:hover {
    border-color: var(--brand-border);
  }
`

const PICKS = 4

// Pick any player and open their recap: a username box and a few famous
// names. In the "Whose year?" window and on the /recap page.
export function RecapPickerForm({
  year,
  username: startName = '',
  platform: startPlatform,
  onOpen,
}: {
  year: number
  username?: string
  platform: Platform
  // Before going to the recap (the window closes itself).
  onOpen?: () => void
}) {
  const navigate = useNavigate()
  const famous = useFamousPlayers()
  const [username, setUsername] = useState(startName.trim())
  const [platform, setPlatform] = useState<Platform>(startPlatform)

  function openFor(name: string, on: Platform) {
    onOpen?.()
    navigate({
      to: '/recap/$username',
      params: { username: name },
      search: { year: String(year), ...platformSearch(on) },
    })
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = username.trim()
    if (name) openFor(name, platform)
  }

  return (
    <>
      <PlayerSearchBar
        platform={platform}
        onPlatformChange={setPlatform}
        value={username}
        onChange={setUsername}
        submitLabel="Rewind"
        onSubmit={onSubmit}
      />
      {famous.length > 0 && (
        <Picks>
          <span>Or try:</span>
          {famous.slice(0, PICKS).map((player) => (
            <button
              key={`${player.platform}:${player.username}`}
              type="button"
              onClick={() => openFor(player.username, player.platform)}
            >
              {player.name}
            </button>
          ))}
        </Picks>
      )}
    </>
  )
}

// "Whose year?": the picker in a window. Shared by the home page's button
// and the recap strip.
export function RecapPicker({
  opened,
  onClose,
  year,
  username,
  platform,
}: {
  opened: boolean
  onClose: () => void
  year: number
  // What to start from (the home page's search box).
  username?: string
  platform: Platform
}) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`Whose ${year}?`}
      size="lg"
      radius="lg"
      centered
      zIndex={300}
      styles={{ ...brandModalStyles, title: { fontWeight: 700 } }}
    >
      {/* Only mounted while open, so each opening starts from the given
          username. */}
      <Body>
        <Lead>
          Games, busiest days, rating journey and more, for any Chess.com or
          Lichess player.
        </Lead>
        <RecapPickerForm
          year={year}
          username={username}
          platform={platform}
          onOpen={onClose}
        />
      </Body>
    </Modal>
  )
}

function RecapButton({
  username,
  platform,
}: {
  // What's in the page's search box, to start from.
  username: string
  platform: Platform
}) {
  const year = recapSeasonYear() ?? dayjs().year()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Icon>
          <TbPlayerTrackPrevFilled size={20} aria-hidden />
        </Icon>
        <Words>
          <strong>Your {year} Recap</strong>
          <small>Rewind any player's year in chess →</small>
        </Words>
      </Button>

      <RecapPicker
        opened={open}
        onClose={() => setOpen(false)}
        year={year}
        username={username}
        platform={platform}
      />
    </>
  )
}

export default RecapButton
