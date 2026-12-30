// A brilliant move's moment on the board: a wave of cyan bursts from the
// square the piece landed on, paints the board, and is drawn back in, and the
// bulb in the square's corner takes it up: it flickers, lights, and glows for
// as long as the move is shown. Seen again, only the bulb lights. The other
// marks just appear.
import { useEffect, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import JudgementIcon from './JudgementIcon'
import type { CSSProperties } from 'react'

// The square under it: deep enough for the lit bulb to stand out, light
// enough for a dark piece to.
export const BRILLIANT_SQUARE = { background: '#35a9cb' }

// The wave, there and back.
export const WAVE_MS = 1000

// Out fast, a breath with the board painted, and back in faster still.
const wave = keyframes`
  0% {
    clip-path: circle(0% at var(--x) var(--y));
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.3, 1);
  }
  52% {
    clip-path: circle(145% at var(--x) var(--y));
  }
  60% {
    clip-path: circle(145% at var(--x) var(--y));
    animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.5);
  }
  100% {
    clip-path: circle(0% at var(--x) var(--y));
  }
`

const Wave = styled.div`
  position: absolute;
  inset: 0;
  /* See-through, so the pieces can be followed under it. */
  background: radial-gradient(
    circle at var(--x) var(--y),
    rgba(214, 248, 255, 0.95),
    rgba(103, 218, 246, 0.78) 45%,
    rgba(43, 178, 219, 0.72)
  );
  clip-path: circle(0% at var(--x) var(--y));
  animation: ${wave} ${WAVE_MS}ms linear var(--landing) both;

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`

const appear = keyframes`
  from {
    transform: scale(0.3);
    opacity: 0;
  }
`

// Two false starts, as an old bulb has, then on.
const lightUp = keyframes`
  0%, 12%, 26%, 38% {
    color: #0d3a48;
  }
  6%, 32%, 50%, 100% {
    color: #f4fdff;
  }
`

const flash = keyframes`
  from {
    opacity: 0;
    transform: scale(0.4);
  }
  40% {
    opacity: 1;
    transform: scale(1.7);
  }
`

const breathe = keyframes`
  50% {
    opacity: 0.45;
    transform: scale(0.82);
  }
`

const Bulb = styled.span`
  position: absolute;
  left: calc(var(--x) + 0.35cqi);
  top: calc(var(--y) - 6.1cqi);
  width: 5.8cqi;
  height: 5.8cqi;
  animation: ${appear} 0.25s ease-out var(--landing) backwards;

  /* The glow behind the glass. */
  &::before {
    content: '';
    position: absolute;
    inset: -75%;
    border-radius: 50%;
    background: radial-gradient(
      closest-side,
      rgba(255, 255, 255, 0.95),
      rgba(150, 236, 255, 0.75) 38%,
      rgba(103, 218, 246, 0.28) 65%,
      transparent
    );
    animation:
      ${flash} 0.6s ease-out var(--light) backwards,
      ${breathe} 2.2s ease-in-out calc(var(--light) + 0.6s) infinite;
  }

  svg {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    color: #f4fdff;
    filter: drop-shadow(0 0 0.25cqi #0a4a5e) drop-shadow(0 0 0.15cqi #0a4a5e);
    animation: ${lightUp} 0.6s linear var(--light) backwards;
  }

  @media (prefers-reduced-motion: reduce) {
    &,
    &::before,
    svg {
      animation: none;
    }
  }
`

function BrilliantMark({
  column,
  row,
  label,
  celebrate,
  onCelebrated,
}: {
  // The square's place, 0-7 from the top-left as the board is shown.
  column: number
  row: number
  label: string
  // Whether to send out the wave, as it stands when the mark first shows.
  celebrate: boolean
  onCelebrated: () => void
}) {
  const [waving] = useState(celebrate)
  useEffect(() => {
    if (waving) onCelebrated()
  }, [waving, onCelebrated])

  const place = {
    '--x': `${column * 12.5 + 6.25}cqi`,
    '--y': `${row * 12.5 + 6.25}cqi`,
    // When the bulb comes on.
    '--light': waving
      ? `calc(var(--landing) + ${WAVE_MS - 50}ms)`
      : 'var(--landing)',
  } as CSSProperties
  return (
    <div style={place}>
      {waving && <Wave aria-hidden />}
      <Bulb role="img" aria-label={label}>
        <JudgementIcon judgement="brilliant" />
      </Bulb>
    </div>
  )
}

export default BrilliantMark
