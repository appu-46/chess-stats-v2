// The engine's report in the game viewer: "Analyse here" until it's asked
// for, then the evaluation through the game, each player's accuracy and
// mistakes, and the best line from the position on the board.
import { useMemo } from 'react'
import styled from 'styled-components'
import { TbCpu, TbPlayerStopFilled } from 'react-icons/tb'
import {
  JUDGEMENTS,
  formatEvaluation,
  lineToSans,
  numberLine,
  reportGame,
  winPercent,
} from '../helpers/engineAnalysis'
import { SideDot } from './GameResult'
import JudgementDots from './JudgementDots'
import type { MouseEvent } from 'react'
import type { Evaluation, Judgement, Side } from '../helpers/engineAnalysis'
import type { AnalysisStatus } from '../hooks/useGameAnalysis'
import type { Replay } from '../helpers/gameReplay'

const StartButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 700;
  background: var(--brand-fill);

  && {
    color: var(--on-brand);
  }

  &:hover,
  &:focus-visible {
    background: var(--brand-fill-hover);
  }
`

const Wrapper = styled.section`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  font-size: 0.85rem;
`

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
`

const Progress = styled.div`
  flex: 1;
  min-width: 0;
  height: 0.4rem;
  border-radius: 999px;
  overflow: hidden;
  background: light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.12));

  & > div {
    height: 100%;
    background: var(--brand-fill);
  }
`

const StopButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.4rem;
  border: none;
  border-radius: 6px;
  background: none;
  cursor: pointer;
  font: inherit;
  font-weight: 600;

  &:hover,
  &:focus-visible {
    background: light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.08));
  }
`

// The game as a line around an even middle: above it White is better, below
// it Black. The marker and dots sit on top as plain elements, since the
// drawing is stretched to fit and would squash them.
const Graph = styled.div`
  position: relative;
  height: 4.5rem;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  background: light-dark(rgba(52, 163, 126, 0.09), rgba(110, 231, 183, 0.06));

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
`

const Playhead = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  border-radius: 1px;
  background: light-dark(var(--brand), var(--brand-soft));
  box-shadow: 0 0 10px var(--brand-glow-strong);
  pointer-events: none;

  /* Outranks the global "* { transition: ... !important }" rule. */
  && {
    transition: left 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important;
  }
`

const Spot = styled.i<{ $color: string }>`
  position: absolute;
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: ${({ $color }) => $color};
  pointer-events: none;
`

const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
`

const Card = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  padding: 0.55rem 0.7rem;
  border-radius: 10px;
  border: 1px solid var(--brand-ring-faint);
  background: light-dark(rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.03));
  font-variant-numeric: tabular-nums;
`

const Player = styled.span`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  font-size: 0.8rem;

  & > span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`

const Accuracy = styled.div`
  font-size: 1.45rem;
  font-weight: 700;
  line-height: 1.2;
  color: light-dark(var(--brand), var(--brand-soft));

  small {
    margin-left: 0.35rem;
    font-size: 0.72rem;
    font-weight: 500;
    opacity: 0.75;
  }
`

const Counts = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.1rem 0.7rem;
  font-size: 0.8rem;
  font-weight: 600;
`

const Count = styled.span<{ $none: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  opacity: ${({ $none }) => ($none ? 0.4 : 1)};
`

const Verdict = styled.span<{ $judgement: Judgement }>`
  font-weight: 700;

  && {
    color: ${({ $judgement }) => JUDGEMENTS[$judgement].color};
  }
`

// Always two lines high, so stepping through the game doesn't make the
// moves below jump.
const Position = styled.div`
  min-height: 2.7em;
  line-height: 1.35;
  overflow-wrap: anywhere;
`

const Faint = styled.span`
  opacity: 0.65;
`

const Problem = styled.span`
  && {
    color: light-dark(#b91c1c, #fca5a5);
  }
`

const KINDS: Array<Judgement> = ['inaccuracy', 'mistake', 'blunder']

function GameAnalysis({
  replay,
  evaluations,
  judgements,
  status,
  ply,
  players,
  onStart,
  onStop,
  onPick,
}: {
  replay: Replay
  // The start position's, then one after each move, as far as it's got.
  evaluations: Array<Evaluation>
  // One for each move the engine has got to: null when it was fine.
  judgements: Array<Judgement | null>
  status: AnalysisStatus
  ply: number
  players: Record<Side, string>
  onStart: () => void
  onStop: () => void
  // Shows the position after this many moves.
  onPick: (ply: number) => void
}) {
  const total = replay.moves.length
  const report = useMemo(
    () => (status === 'done' ? reportGame(replay.moves, evaluations) : null),
    [status, replay, evaluations],
  )

  const fen = ply > 0 ? replay.moves[ply - 1].fen : replay.startFen
  const evaluation = evaluations.at(ply)
  const bestLine = useMemo(
    () =>
      evaluation ? numberLine(fen, lineToSans(fen, evaluation.line, 6)) : '',
    [evaluation, fen],
  )
  // For a move that was marked: what should have been played instead.
  const judgement = ply > 0 ? (judgements.at(ply - 1) ?? null) : null
  const better = useMemo(() => {
    if (!judgement) return undefined
    const before = ply > 1 ? replay.moves[ply - 2].fen : replay.startFen
    return lineToSans(before, evaluations[ply - 1].line, 1).at(0)
  }, [judgement, evaluations, ply, replay])

  if (status === 'idle' || status === 'error') {
    return (
      <Wrapper aria-label="Computer analysis">
        <StartButton
          type="button"
          onClick={onStart}
          title="Finds the mistakes and best moves with Stockfish, in your browser."
        >
          <TbCpu size={18} aria-hidden />
          {status === 'error' ? 'Try again' : 'Analyse here'}
        </StartButton>
        {status === 'error' && (
          <Problem role="alert">
            The engine couldn't run just now. Check your connection, or analyse
            the game on Lichess.
          </Problem>
        )}
      </Wrapper>
    )
  }

  // The drawing is one unit wide per move and 100 high, stretched to fit.
  // Never quite touches the edges, where the line would be cut in half.
  const height = (entry: Evaluation) => 4 + (100 - winPercent(entry)) * 0.92
  const line = evaluations
    .map((entry, index) => `${index},${height(entry)}`)
    .join(' L')
  const reached = evaluations.length - 1

  function pick(event: MouseEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    onPick(Math.round(((event.clientX - box.left) / box.width) * total))
  }

  return (
    <Wrapper aria-label="Computer analysis">
      {status === 'running' && (
        <Row>
          <span>{evaluations.length ? 'Analysing…' : 'Starting engine…'}</span>
          <Progress
            role="progressbar"
            aria-label="Analysis progress"
            aria-valuenow={evaluations.length}
            aria-valuemin={0}
            aria-valuemax={total + 1}
          >
            <div
              style={{ width: `${(evaluations.length / (total + 1)) * 100}%` }}
            />
          </Progress>
          <StopButton type="button" onClick={onStop}>
            <TbPlayerStopFilled size={13} aria-hidden />
            Stop
          </StopButton>
        </Row>
      )}

      {/* A shortcut for the mouse; the moves below do the same by keyboard. */}
      <Graph
        onClick={pick}
        role="img"
        aria-label="Evaluation through the game: the higher, the better for White"
      >
        <svg viewBox={`0 0 ${total} 100`} preserveAspectRatio="none">
          <defs>
            <linearGradient
              id="analysis-tide"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="0"
              y2="100"
            >
              <stop offset="0" stopColor="#6ee7b7" stopOpacity="0.75" />
              <stop offset="0.5" stopColor="#6ee7b7" stopOpacity="0.12" />
              <stop offset="0.5" stopColor="#7f9cc9" stopOpacity="0.12" />
              <stop offset="1" stopColor="#7f9cc9" stopOpacity="0.75" />
            </linearGradient>
          </defs>
          {reached >= 0 && (
            <>
              <path
                d={`M0,50 L${line} L${reached},50 Z`}
                fill="url(#analysis-tide)"
              />
              <path
                d={`M${line}`}
                fill="none"
                stroke="#34a37e"
                strokeWidth={2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
        </svg>
        {judgements.map((entry, index) =>
          entry && entry !== 'inaccuracy' ? (
            <Spot
              key={index}
              $color={JUDGEMENTS[entry].color}
              style={{
                left: `${((index + 1) / total) * 100}%`,
                top: `${height(evaluations[index + 1])}%`,
              }}
            />
          ) : null,
        )}
        <Playhead style={{ left: `${(ply / total) * 100}%` }} />
      </Graph>

      {report && (
        <Cards>
          {(['white', 'black'] as const).map((side) => {
            const { accuracy, counts } = report[side]
            return (
              <Card key={side}>
                <Player>
                  <SideDot $side={side} />
                  <span>{players[side]}</span>
                </Player>
                <Accuracy>
                  {accuracy === null ? '—' : `${Math.round(accuracy)}%`}
                  <small>accuracy</small>
                </Accuracy>
                <Counts>
                  {KINDS.map((kind) => (
                    <Count
                      key={kind}
                      $none={counts[kind] === 0}
                      title={JUDGEMENTS[kind].plural}
                    >
                      <JudgementDots judgement={kind} />
                      {counts[kind]}
                    </Count>
                  ))}
                </Counts>
              </Card>
            )
          })}
        </Cards>
      )}

      <Position>
        {judgement && (
          <div>
            <Verdict $judgement={judgement}>
              {JUDGEMENTS[judgement].label}.
            </Verdict>
            {better && (
              <>
                {' '}
                Best was <strong>{better}</strong>.
              </>
            )}
          </div>
        )}
        {!evaluation && <Faint>This position is still to come.</Faint>}
        {evaluation && (
          <div>
            <strong>{formatEvaluation(evaluation)}</strong>{' '}
            <Faint>{bestLine}</Faint>
          </div>
        )}
      </Position>
    </Wrapper>
  )
}

export default GameAnalysis
