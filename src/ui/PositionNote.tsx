// What the engine says about the position on the board: whether the move
// that led to it was brilliant or a mistake, who is better, and the best line from here.
// The line's moves are buttons that play it out on the board.
import { useMemo } from 'react'
import styled from 'styled-components'
import {
  JUDGEMENTS,
  formatEvaluation,
  lineToSans,
  moveLabels,
} from '../helpers/engineAnalysis'
import JudgementIcon from './JudgementIcon'
import type { Evaluation, Judgement } from '../helpers/engineAnalysis'

const Verdict = styled.span<{ $judgement: Judgement }>`
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  vertical-align: bottom;
  font-weight: 700;

  && {
    color: ${({ $judgement }) => JUDGEMENTS[$judgement].color};
  }
`

// A card like the players' above it. Always two lines high, so stepping
// through the game doesn't make the moves below jump.
const Note = styled.div`
  box-sizing: content-box;
  min-height: 2.8em;
  padding: 0.5rem 0.7rem;
  border-radius: 10px;
  border: 1px solid var(--brand-ring-faint);
  background: light-dark(rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.03));
  line-height: 1.4;
  overflow-wrap: anywhere;
`

const Faint = styled.span`
  opacity: 0.65;
`

const LineMove = styled.button`
  padding: 0 0.15rem;
  border: 0;
  border-radius: 4px;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
  opacity: 0.75;

  &:hover,
  &:focus-visible {
    opacity: 1;
    background: light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.12));
  }
`

function PositionNote({
  fen,
  evaluation,
  judgement,
  before,
  waiting,
  onPlay,
}: {
  fen: string
  evaluation: Evaluation | undefined
  // For the move that led here: null when it was fine.
  judgement: Judgement | null
  // The position that move was played in, for what was best instead.
  before: { fen: string; evaluation: Evaluation } | null
  // Said while there is no evaluation.
  waiting: string
  onPlay: (moves: Array<string>) => void
}) {
  const best = useMemo(() => {
    const sans = evaluation ? lineToSans(fen, evaluation.line, 6) : []
    const labels = moveLabels(fen, sans.length)
    return sans.map((san, index) => labels[index] + san)
  }, [fen, evaluation])
  const better = useMemo(
    () =>
      judgement && judgement !== 'brilliant' && before
        ? lineToSans(before.fen, before.evaluation.line, 1).at(0)
        : undefined,
    [judgement, before],
  )

  return (
    <Note>
      {judgement && (
        <div>
          <Verdict $judgement={judgement}>
            <JudgementIcon judgement={judgement} />
            {JUDGEMENTS[judgement].label}.
          </Verdict>
          {judgement === 'brilliant' && ' A sacrifice that works.'}
          {better && (
            <>
              {' '}
              Best was <strong>{better}</strong>.
            </>
          )}
        </div>
      )}
      {!evaluation && <Faint>{waiting}</Faint>}
      {evaluation && (
        <div>
          <strong>{formatEvaluation(evaluation)}</strong>{' '}
          {best.map((move, index) => (
            <LineMove
              key={index}
              type="button"
              title="Play the line up to here"
              onClick={() => onPlay(evaluation.line.slice(0, index + 1))}
            >
              {move}
            </LineMove>
          ))}
        </div>
      )}
    </Note>
  )
}

export default PositionNote
