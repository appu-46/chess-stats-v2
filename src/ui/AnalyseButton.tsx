// The home page's way into the game analysis. Takes the recap button's place
// outside recap season.
import { useNavigate } from '@tanstack/react-router'
import { TbMicroscope } from 'react-icons/tb'
import { HeroButton, HeroIcon, HeroWords } from './HeroButton'
import type { MouseEvent } from 'react'

function AnalyseButton() {
  const navigate = useNavigate()

  return (
    <HeroButton
      as="a"
      href="/analyse"
      onClick={(event: MouseEvent) => {
        // Ctrl/cmd/shift-click still opens a new tab.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        void navigate({ to: '/analyse' })
      }}
    >
      <HeroIcon>
        <TbMicroscope size={22} aria-hidden />
      </HeroIcon>
      <HeroWords>
        <strong>Analyse any game, free</strong>
        <small>Find your blunders. No sign-up →</small>
      </HeroWords>
    </HeroButton>
  )
}

export default AnalyseButton
