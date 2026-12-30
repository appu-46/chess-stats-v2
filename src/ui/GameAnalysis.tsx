// The engine's report in the game viewer: "Analyse here" until it's asked
// for, then the evaluation through the game, each player's accuracy and
// mistakes, and the best line from the position on the board.
import { useMemo } from 'react'
import styled from 'styled-components'
import { Tooltip } from '@mantine/core'
import { TbCpu, TbX } from 'react-icons/tb'
import { JUDGEMENTS, nextMarked, reportGame } from '../helpers/engineAnalysis'
import { dulled } from '../styles/dulled'
import { SideDot } from './GameResult'
import EvaluationGraph from './EvaluationGraph'
import JudgementIcon from './JudgementIcon'
import PlayerTitle from './PlayerTitle'
import PositionNote from './PositionNote'
import type { ComponentProps } from 'react'
import type { Evaluation, Judgement, Side } from '../helpers/engineAnalysis'
import type { AnalysisStatus } from '../hooks/useGameAnalysis'
import type { Replay } from '../helpers/gameReplay'
import type { Platform } from '../helpers/platform'

const RED = 'light-dark(#b91c1c, #fca5a5)'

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

const Percent = styled.span`
  font-variant-numeric: tabular-nums;
`

const CancelButton = styled.button`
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

  && {
    color: ${RED};
  }

  &:hover,
  &:focus-visible {
    background: color-mix(in srgb, ${RED} 16%, transparent);
  }
`

const Cards = styled.div`
  ${dulled}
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
  display: grid;
  grid-template-columns: repeat(4, auto);
  justify-content: start;
  gap: 0.1rem;
  /* Lines the first icon up with the text above. */
  margin-left: -0.4rem;
  font-size: 0.85rem;
  font-weight: 600;

  /* Two pairs, rather than three and one left over. */
  @media (max-width: 768px) {
    grid-template-columns: repeat(2, auto);
    column-gap: 0.75rem;
  }
`

// Goes to the next of those moves on the board.
const Count = styled.button<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 1.75rem;
  padding: 0 0.35rem 0 0.4rem;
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
    color: ${RED};
  }
`

const KINDS: Array<Judgement> = [
  'brilliant',
  'inaccuracy',
  'mistake',
  'blunder',
]

// "3 blunders: click for the next one"
function countLabel(kind: Judgement, count: number) {
  const { label, plural } = JUDGEMENTS[kind]
  if (count === 0) return `No ${plural.toLowerCase()}`
  if (count === 1)
    return `1 ${label.toLowerCase()}${kind === 'brilliant' ? ' move' : ''}: click to see it`
  return `${count} ${plural.toLowerCase()}: click for the next one`
}

function GameAnalysis({
  replay,
  evaluations,
  judgements,
  status,
  ply,
  away,
  shown,
  players,
  platform,
  tall,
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
  // The board shows a line of the visitor's, not the game.
  away: boolean
  // The position on the board, which may be in a line of the visitor's.
  shown: Omit<ComponentProps<typeof PositionNote>, 'onPlay'>
  players: Record<Side, string>
  // Where the players' titles are looked up; null for a pasted game.
  platform: Platform | null
  // A taller graph, where there's room for it.
  tall: boolean
  onStart: () => void
  onStop: () => void
  // Shows the position after this many moves.
  onPick: (ply: number) => void
  // Plays moves ("e2e4") from the position on the board.
  onPlay: (moves: Array<string>) => void
}) {
  // Of the start position and the one after each move.
  const percent = Math.floor(
    (evaluations.length / (replay.moves.length + 1)) * 100,
  )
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

  return (
    <Wrapper aria-label="Computer analysis">
      <EvaluationGraph
        replay={replay}
        evaluations={evaluations}
        judgements={judgements}
        ply={ply}
        away={away}
        running={status === 'running'}
        tall={tall}
        onPick={onPick}
      />

      {/* Where the players' cards go once it's done. */}
      {status === 'running' && (
        <Row>
          <Percent
            role="progressbar"
            aria-label="Analysis progress"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {evaluations.length ? `Analysing… ${percent}%` : 'Starting engine…'}
          </Percent>
          <CancelButton type="button" onClick={onStop}>
            <TbX size={15} aria-hidden />
            Cancel
          </CancelButton>
        </Row>
      )}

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
