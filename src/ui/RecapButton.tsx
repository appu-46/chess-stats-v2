// The home page's way into the year recap: a button that can't be missed,
// which asks whose year to show (a recap is always one player's) and then
// opens it. Starts from whatever was typed in the page's own search.
import { useState } from 'react'
import styled from 'styled-components'
import { useNavigate } from '@tanstack/react-router'
import { Modal } from '@mantine/core'
import { TbPlayerTrackPrevFilled } from 'react-icons/tb'
import useFamousPlayers from '../hooks/useFamousPlayers'
import { platformSearch } from '../helpers/platform'
import { recapYear } from '../helpers/recap'
import { HeroButton, HeroIcon, HeroWords } from './HeroButton'
import PlayerSearchBar from './PlayerSearchBar'
import { brandModalStyles } from './modalStyles'
import type { FormEvent } from 'react'
import type { Platform } from '../helpers/platform'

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
  const year = recapYear()
  const [open, setOpen] = useState(false)

  return (
    <>
      <HeroButton type="button" onClick={() => setOpen(true)}>
        <HeroIcon>
          <TbPlayerTrackPrevFilled size={20} aria-hidden />
        </HeroIcon>
        <HeroWords>
          <strong>Your {year} Recap</strong>
          <small>Rewind any player's year in chess →</small>
        </HeroWords>
      </HeroButton>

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
