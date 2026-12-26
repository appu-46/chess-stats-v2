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

const Graph = styled.svg`
  display: block;
  width: 100%;
  height: 4rem;
  border-radius: 8px;
  background: #3b3f3d;
  cursor: pointer;
`

const Table = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(4, auto);
  align-items: center;
  gap: 0.2rem 0.8rem;
  font-variant-numeric: tabular-nums;
`

const Player = styled.span`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;

  & > span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`

const Accuracy = styled.strong`
  text-align: right;
`

const Mark = styled.span<{ $judgement: Judgement }>`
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

  // The graph is one unit wide per move and 100 high, stretched to fit.
  const area = evaluations.length
    ? `M0,100 ${evaluations
        .map((entry, index) => `L${index},${100 - winPercent(entry)}`)
        .join(' ')} L${evaluations.length - 1},100 Z`
    : ''

  function pick(event: MouseEvent<SVGSVGElement>) {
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
        viewBox={`0 0 ${total} 100`}
        preserveAspectRatio="none"
        onClick={pick}
        role="img"
        aria-label="Evaluation through the game: the higher, the better for White"
      >
        <path d={area} fill="#f4f7f5" />
        <line
          x1={0}
          x2={total}
          y1={50}
          y2={50}
          stroke="#8a938e"
          strokeWidth={1}
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={ply}
          x2={ply}
          y1={0}
          y2={100}
          stroke="#34a37e"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      </Graph>

      {report && (
        <Table>
          {(['white', 'black'] as const).map((side) => {
            const { accuracy, counts } = report[side]
            return (
              <div key={side} style={{ display: 'contents' }}>
                <Player>
                  <SideDot $side={side} />
                  <span>{players[side]}</span>
                </Player>
                {KINDS.map((kind) => (
                  <Mark
                    key={kind}
                    $judgement={kind}
                    title={JUDGEMENTS[kind].plural}
                    aria-label={`${JUDGEMENTS[kind].plural}: ${counts[kind]}`}
                  >
                    {counts[kind]}
                    {JUDGEMENTS[kind].symbol}
                  </Mark>
                ))}
                <Accuracy title="Accuracy">
                  {accuracy === null ? '—' : `${Math.round(accuracy)}%`}
                </Accuracy>
              </div>
            )
          })}
        </Table>
      )}

      <Position>
        {judgement && (
          <div>
            <Mark $judgement={judgement}>{JUDGEMENTS[judgement].label}.</Mark>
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
