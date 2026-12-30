// What marks an analysed game in the lists: the player's accuracy as a ring
// at the end of the row and, on hover, a rubber stamp with their mistakes.
import styled, { keyframes } from 'styled-components'
import { JUDGEMENTS } from '../helpers/engineAnalysis'
import JudgementIcon from './JudgementIcon'
import type { Judgement, SideReport } from '../helpers/engineAnalysis'

const INK = 'light-dark(#1d6b50, var(--brand-soft))'

const RingCell = styled.span`
  justify-self: end;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;

  /* No hover there, so no stamp: it says so in words. */
  small {
    display: none;
    font-size: 0.6rem;
    font-weight: 600;
    opacity: 0.75;
  }

  @media (max-width: 768px), (hover: none) {
    small {
      display: block;
    }
  }

  @media (max-width: 768px) {
    grid-area: open;
  }
`

const Ring = styled.svg`
  display: block;
  width: 2.6rem;
  height: 2.6rem;

  circle {
    fill: none;
    stroke-width: 3.5;
  }

  text {
    fill: ${INK};
    font-size: 11.5px;
    font-weight: 700;
    text-anchor: middle;
    font-variant-numeric: tabular-nums;
  }
`

export function AccuracyRing({ accuracy }: { accuracy: number }) {
  const percent = Math.round(accuracy)
  return (
    <RingCell>
      <Ring viewBox="0 0 42 42" aria-hidden>
        <circle
          cx="21"
          cy="21"
          r="18.5"
          stroke="light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.12))"
        />
        <circle
          cx="21"
          cy="21"
          r="18.5"
          stroke="light-dark(var(--brand), var(--brand-soft))"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${percent} 100`}
          transform="rotate(-90 21 21)"
        />
        <text x="21" y="25">
          {percent}%
        </text>
      </Ring>
      <small>Analysed</small>
    </RingCell>
  )
}

// Comes down hard, then settles.
const thud = keyframes`
  from {
    opacity: 0;
    transform: translateY(-50%) rotate(-16deg) scale(2.1);
  }
  55% {
    opacity: 1;
    transform: translateY(-50%) rotate(-4deg) scale(0.92);
  }
  75% {
    transform: translateY(-50%) rotate(-7deg) scale(1.04);
  }
`

// Over the Moves and date columns, next to the ring.
const Stamp = styled.span`
  position: absolute;
  top: 50%;
  right: 6.6rem;
  display: none;
  flex-direction: column;
  align-items: center;
  gap: 0.05rem;
  padding: 0.2rem 0.7rem 0.25rem;
  border: 2px solid ${INK};
  border-radius: 7px;
  outline: 1px solid ${INK};
  outline-offset: -5px;
  background: light-dark(#eef9f3, #15291f);
  transform: translateY(-50%) rotate(-6deg);
  pointer-events: none;

  @media (hover: hover) and (min-width: 769px) {
    a:hover > &,
    a:focus-visible > & {
      display: flex;
      /* The wait keeps it quiet as the pointer passes over the list. */
      animation: ${thud} 0.32s 0.09s ease-out backwards;
    }
  }

  @media (max-width: 1100px) {
    right: 4.3rem;
  }

  @media (prefers-reduced-motion: reduce) {
    && {
      animation: none;
    }
  }
`

const Word = styled.span`
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  line-height: 1.3;
  text-transform: uppercase;

  && {
    color: ${INK};
  }
`

const Tally = styled.span`
  display: flex;
  gap: 0.6rem;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
`

const Count = styled.span<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;

  && {
    color: ${({ $color }) => $color};
  }
`

const KINDS: Array<Judgement> = ['blunder', 'mistake', 'inaccuracy']

export function AnalysedStamp({ counts }: { counts: SideReport['counts'] }) {
  const made = KINDS.filter((kind) => counts[kind] > 0)
  return (
    <Stamp aria-hidden data-stamp>
      <Word>Analysed</Word>
      <Tally>
        {made.length === 0 && <Count $color={INK}>No mistakes</Count>}
        {made.map((kind) => (
          <Count key={kind} $color={JUDGEMENTS[kind].color}>
            <JudgementIcon judgement={kind} />
            {counts[kind]}
          </Count>
        ))}
      </Tally>
    </Stamp>
  )
}
