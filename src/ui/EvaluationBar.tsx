// The bar beside the board: how much of it is white is White's chance of
// winning in the position shown.
import styled from 'styled-components'
import { formatEvaluation, winPercent } from '../helpers/engineAnalysis'
import type { Evaluation, Side } from '../helpers/engineAnalysis'

const Bar = styled.div<{ $flipped: boolean }>`
  display: flex;
  flex-direction: ${({ $flipped }) => ($flipped ? 'column' : 'column-reverse')};
  position: relative;
  flex-shrink: 0;
  width: 1.6rem;
  border-radius: 6px;
  overflow: hidden;
  background: #3b3f3d;
  box-shadow: 0 0 0 1px
    light-dark(rgba(0, 0, 0, 0.18), rgba(255, 255, 255, 0.14));
`

const White = styled.div`
  background: #f4f7f5;
`

// At the end of whoever is better, in the colour that reads on it.
const Score = styled.span<{ $top: boolean; $onWhite: boolean }>`
  position: absolute;
  left: 0;
  right: 0;
  ${({ $top }) => ($top ? 'top' : 'bottom')}: 0.25rem;
  text-align: center;
  font-size: 0.62rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;

  && {
    color: ${({ $onWhite }) => ($onWhite ? '#26302b' : '#f4f7f5')};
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
  // A decided game fills the bar.
  const share = evaluation?.mate ? (chance > 50 ? 100 : 0) : chance
  const label = evaluation ? formatEvaluation(evaluation) : null
  const whiteAhead = chance >= 50
  return (
    <Bar
      $flipped={orientation === 'black'}
      role="img"
      aria-label={label ? `Evaluation: ${label}` : 'Not evaluated yet'}
      title={label ?? undefined}
    >
      <White style={{ height: `${share}%` }} />
      {label && (
        <Score
          $top={whiteAhead === (orientation === 'black')}
          $onWhite={whiteAhead}
          aria-hidden
        >
          {label.replace(/^[+-]/, '')}
        </Score>
      )}
    </Bar>
  )
}

export default EvaluationBar
