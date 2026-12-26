// The balance under the board: a rail shared between the players, with the
// score riding where their winning chances meet. The player at the bottom
// of the board is on the left, so the marker moves right as they do better.
import styled from 'styled-components'
import { formatEvaluation, winPercent } from '../helpers/engineAnalysis'
import type { Evaluation, Side } from '../helpers/engineAnalysis'

const GLIDE = '0.55s cubic-bezier(0.22, 1, 0.36, 1)'

const COLORS: Record<Side, string> = {
  white: 'linear-gradient(90deg, #bdf3da, #e9fff5)',
  black: 'linear-gradient(90deg, #1d5a45, #0f3528)',
}

const Rail = styled.div<{ $side: Side }>`
  position: relative;
  height: 0.5rem;
  margin: 0.45rem 0;
  border-radius: 999px;
  background: ${({ $side }) => COLORS[$side]};
  box-shadow: 0 0 0 1px var(--brand-border-soft);
`

// The global "* { transition: ... !important }" rule would make these jump;
// the doubled class outranks it.
const Share = styled.div<{ $side: Side }>`
  height: 100%;
  border-radius: 999px;
  background: ${({ $side }) => COLORS[$side]};

  && {
    transition: width ${GLIDE} !important;
  }
`

const Score = styled.span`
  position: absolute;
  top: 50%;
  min-width: 2.9rem;
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  text-align: center;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
  background: var(--brand-fill);
  box-shadow: 0 2px 10px var(--brand-glow);
  transform: translate(-50%, -50%);

  && {
    color: var(--on-brand);
    transition: left ${GLIDE} !important;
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
  const chance = evaluation ? winPercent(evaluation) : 50
  // A decided game fills the rail.
  const white = evaluation?.mate ? (chance > 50 ? 100 : 0) : chance
  const share = orientation === 'white' ? white : 100 - white
  const label = evaluation ? formatEvaluation(evaluation) : '…'
  return (
    <Rail
      $side={orientation === 'white' ? 'black' : 'white'}
      role="img"
      aria-label={
        evaluation
          ? `Evaluation: ${label}, White's chances ${Math.round(white)}%`
          : 'Not evaluated yet'
      }
    >
      <Share $side={orientation} style={{ width: `${share}%` }} />
      {/* Kept clear of the ends, so it never hangs off the board. */}
      <Score style={{ left: `${Math.max(7, Math.min(93, share))}%` }}>
        {label}
      </Score>
    </Rail>
  )
}

export default EvaluationBar
