// The engine's report in the game viewer: "Analyse here" until it's asked
// for, then the evaluation through the game, each player's accuracy and
// mistakes, and the best line from the position on the board.
import { useMemo } from 'react'
import styled from 'styled-components'
import { Tooltip } from '@mantine/core'
import { TbCpu, TbPlayerStopFilled } from 'react-icons/tb'
import {
  JUDGEMENTS,
  nextMarked,
  reportGame,
  winPercent,
} from '../helpers/engineAnalysis'
import { SideDot } from './GameResult'
import JudgementIcon from './JudgementIcon'
import PlayerTitle from './PlayerTitle'
import PositionNote from './PositionNote'
import type { ComponentProps, MouseEvent } from 'react'
import type { Evaluation, Judgement, Side } from '../helpers/engineAnalysis'
import type { AnalysisStatus } from '../hooks/useGameAnalysis'
import type { Replay } from '../helpers/gameReplay'
import type { Platform } from '../helpers/platform'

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

// A shade lighter for White, a shade darker for Black.
const CARD_TINTS: Record<Side, string> = {
  white: 'light-dark(rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0.085))',
  black: 'light-dark(rgba(15, 53, 40, 0.09), rgba(0, 0, 0, 0.28))',
}

const Card = styled.div<{ $side: Side }>`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  padding: 0.55rem 0.7rem;
  border-radius: 10px;
  border: 1px solid var(--brand-ring-faint);
  background: ${({ $side }) => CARD_TINTS[$side]};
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
  gap: 0.1rem 0.2rem;
  /* Lines the first icon up with the text above. */
  margin-left: -0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
`

// Goes to the next of those moves on the board.
const Count = styled.button<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 1.75rem;
  padding: 0 0.4rem;
  border: 0;
  border-radius: 6px;
  background: none;
  font: inherit;
  font-variant-numeric: tabular-nums;
  cursor: pointer;

  && {
    color: ${({ $color }) => $color};
  }

  &[aria-disabled='true'] {
    opacity: 0.4;
    cursor: default;
  }

  &:not([aria-disabled='true']):hover,
  &:focus-visible {
    background: color-mix(in srgb, ${({ $color }) => $color} 18%, transparent);
  }
`

const Problem = styled.span`
  && {
    color: light-dark(#b91c1c, #fca5a5);
  }
`

const KINDS: Array<Judgement> = ['inaccuracy', 'mistake', 'blunder']

// "3 blunders: click for the next one"
function countLabel(kind: Judgement, count: number) {
  const { label, plural } = JUDGEMENTS[kind]
  if (count === 0) return `No ${plural.toLowerCase()}`
  if (count === 1) return `1 ${label.toLowerCase()}: click to see it`
  return `${count} ${plural.toLowerCase()}: click for the next one`
}

function GameAnalysis({
  replay,
  evaluations,
  judgements,
  status,
  ply,
  shown,
  players,
  platform,
  onStart,
  onStop,
  onPick,
  onPlay,
}: {
  replay: Replay
  // The start position's, then one after each move, as far as it's got.
  evaluations: Array<Evaluation>
  // One for each move the engine has got to: null when it was fine.
  judgements: Array<Judgement | null>
  status: AnalysisStatus
  ply: number
  // The position on the board, which may be in a line of the visitor's.
  shown: Omit<ComponentProps<typeof PositionNote>, 'onPlay'>
  players: Record<Side, string>
  // Where the players' titles are looked up; null for a pasted game.
  platform: Platform | null
  onStart: () => void
  onStop: () => void
  // Shows the position after this many moves.
  onPick: (ply: number) => void
  // Plays moves ("e2e4") from the position on the board.
  onPlay: (moves: Array<string>) => void
}) {
  const total = replay.moves.length
  const report = useMemo(
    () => (status === 'done' ? reportGame(replay.moves, evaluations) : null),
    [status, replay, evaluations],
  )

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
              <Card key={side} $side={side}>
                <Player>
                  <SideDot $side={side} />
                  <PlayerTitle name={players[side]} platform={platform} />
                  <span>{players[side]}</span>
                </Player>
                <Accuracy>
                  {accuracy === null ? '—' : `${Math.round(accuracy)}%`}
                  <small>accuracy</small>
                </Accuracy>
                <Counts>
                  {KINDS.map((kind) => (
                    <Tooltip
                      key={kind}
                      label={countLabel(kind, counts[kind])}
                      // Above the popup and the full screen view.
                      zIndex={400}
                      withArrow
                      openDelay={150}
                      events={{ hover: true, focus: true, touch: false }}
                    >
                      <Count
                        type="button"
                        $color={JUDGEMENTS[kind].color}
                        // Not `disabled`, which would keep the tooltip away.
                        aria-disabled={counts[kind] === 0}
                        aria-label={countLabel(kind, counts[kind])}
                        onClick={() => {
                          const next = nextMarked(
                            replay.moves,
                            judgements,
                            side,
                            kind,
                            ply,
                          )
                          if (next !== null) onPick(next)
                        }}
                      >
                        <JudgementIcon judgement={kind} />
                        {counts[kind]}
                      </Count>
                    </Tooltip>
                  ))}
                </Counts>
              </Card>
            )
          })}
        </Cards>
      )}

      <PositionNote {...shown} onPlay={onPlay} />
    </Wrapper>
  )
}

export default GameAnalysis
