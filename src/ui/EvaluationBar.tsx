// The balance beside the board: a rail shared between the players, with the
// score riding where their winning chances meet. The player at the bottom
// of the board has the lower part, so the marker climbs as they do better.
// On phones, where the board needs the width, it lies flat under the board
// and the marker moves right instead.
import { useState } from 'react'
import styled from 'styled-components'
import { formatEvaluation, winPercent } from '../helpers/engineAnalysis'
import type { CSSProperties } from 'react'
import type { Evaluation, Side } from '../helpers/engineAnalysis'

const GLIDE = '0.55s cubic-bezier(0.22, 1, 0.36, 1)'

// The room it takes beside the board, gap included.
export const BAR_ROOM = '2.6rem'

const COLORS: Record<Side, string> = {
  white: '#bdf3da, #e9fff5',
  black: '#1d5a45, #0f3528',
}

// Stands just outside the board's right edge, as tall as the board.
const Slot = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(100% + 0.5rem);
  width: 2.1rem;

  @media (max-width: 768px) {
    position: relative;
    left: 0;
    width: auto;
    height: 0.5rem;
    margin: 0.95rem 0 0.45rem;
  }
`

const Rail = styled.div<{ $side: Side }>`
  position: absolute;
  inset: 0 0.75rem;
  display: flex;
  align-items: flex-end;
  border-radius: 999px;
  background: linear-gradient(0deg, ${({ $side }) => COLORS[$side]});
  box-shadow: 0 0 0 1px var(--brand-border-soft);

  @media (max-width: 768px) {
    inset: 0;
    background: linear-gradient(90deg, ${({ $side }) => COLORS[$side]});
  }
`

// The global "* { transition: ... !important }" rule would make these jump;
// the doubled class outranks it.
const Share = styled.div<{ $side: Side }>`
  width: 100%;
  height: var(--share);
  border-radius: 999px;
  background: linear-gradient(0deg, ${({ $side }) => COLORS[$side]});

  && {
    transition: height ${GLIDE} !important;
  }

  @media (max-width: 768px) {
    width: var(--share);
    height: 100%;
    background: linear-gradient(90deg, ${({ $side }) => COLORS[$side]});

    && {
      transition: width ${GLIDE} !important;
    }
  }
`

// Shifted back by as much of its own size as it is along the rail, so at
// either end it sits flush with the end instead of hanging off the board.
// `$waiting`: the score is still the last position's. Only shows if the
// engine takes a while, so quick answers don't make it blink.
const Score = styled.span<{ $waiting: boolean }>`
  position: absolute;
  bottom: var(--share);
  left: 50%;
  min-width: 2.1rem;
  padding: 0.15rem 0.2rem;
  border-radius: 999px;
  text-align: center;
  white-space: nowrap;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
  background: var(--brand-fill);
  box-shadow: 0 2px 10px var(--brand-glow);
  transform: translate(-50%, var(--share));

  && {
    color: var(--on-brand);
    opacity: ${({ $waiting }) => ($waiting ? 0.55 : 1)};
    transition:
      bottom ${GLIDE},
      transform ${GLIDE},
      opacity 0.2s ${({ $waiting }) => ($waiting ? '0.6s' : '0s')} !important;
  }

  @media (max-width: 768px) {
    bottom: 50%;
    left: var(--share);
    transform: translate(calc(-1 * var(--share)), 50%);
    min-width: 2.9rem;
    font-size: 0.75rem;

    && {
      transition:
        left ${GLIDE},
        transform ${GLIDE},
        opacity 0.2s ${({ $waiting }) => ($waiting ? '0.6s' : '0s')} !important;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    && {
      transition: none !important;
    }
  }
`

function EvaluationBar({
  evaluation,
  orientation,
}: {
  // Missing while the engine hasn't reached this position.
  evaluation: Evaluation | undefined
  // The side at the bottom of the board.
  orientation: Side
}) {
  // Stays where it was until the engine has something to say, rather than
  // swinging to the middle and back on every move.
  const [last, setLast] = useState(evaluation)
  if (evaluation && evaluation !== last) setLast(evaluation)
  const shown = evaluation ?? last

  const chance = shown ? winPercent(shown) : 50
  // A decided game fills the rail.
  const white = shown?.mate ? (chance > 50 ? 100 : 0) : chance
  const share = orientation === 'white' ? white : 100 - white
  const label = shown ? formatEvaluation(shown) : '…'
  const spots = { '--share': `${share}%` } as CSSProperties
  return (
    <Slot
      style={spots}
      role="img"
      aria-label={
        evaluation
          ? `Evaluation: ${label}, White's chances ${Math.round(white)}%`
          : 'Not evaluated yet'
      }
    >
      <Rail $side={orientation === 'white' ? 'black' : 'white'}>
        <Share $side={orientation} />
      </Rail>
      <Score $waiting={!evaluation}>{label}</Score>
    </Slot>
  )
}

export default EvaluationBar
