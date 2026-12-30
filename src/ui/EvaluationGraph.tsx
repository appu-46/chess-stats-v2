// The game as a line around an even middle: above it White is better, below
// it Black, each side filled in its pieces' colour. The moves the engine
// marked are dots, filled for the player who made them and ringed for how
// bad they were. While the engine works, the graph fills from the left and
// so shows how far it's got. While the visitor tries a line of their own,
// all but the move they left the game at steps back. Hovering reads out a move; clicking shows it on the board.
import { useState } from 'react'
import styled, { css, keyframes } from 'styled-components'
import {
  JUDGEMENTS,
  formatEvaluation,
  moveLabels,
  winPercent,
} from '../helpers/engineAnalysis'
import { smoothLine } from '../helpers/smoothLine'
import { DULLED, DULLED_TOUCH } from '../styles/dulled'
import JudgementIcon from './JudgementIcon'
import type { PointerEvent } from 'react'
import type { Evaluation, Judgement } from '../helpers/engineAnalysis'
import type { Replay } from '../helpers/gameReplay'

const LINE = 'light-dark(#2a9470, #6ee7b7)'

const Frame = styled.div<{ $tall: boolean }>`
  position: relative;
  height: ${({ $tall }) => ($tall ? '7rem' : '4.5rem')};
  cursor: pointer;
`

// Long enough to run into the next move, so it moves on steadily.
const PACE = '0.35s linear'

// How the graph steps back, and returns.
const fading = css<{ $faded: boolean }>`
  opacity: ${({ $faded }) => ($faded ? DULLED_TOUCH : 1)};

  @media (hover: hover) {
    opacity: ${({ $faded }) => ($faded ? DULLED : 1)};
  }

  && {
    transition: opacity 0.3s ease !important;
  }
`

const Plot = styled.div<{ $faded: boolean }>`
  ${fading}
  position: relative;
  height: 100%;
  border-radius: 10px;
  overflow: hidden;
  background: light-dark(rgba(52, 163, 126, 0.13), rgba(110, 231, 183, 0.16));

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
`

// Uncovers the drawing up to the move the engine has got to.
const Drawing = styled.svg`
  && {
    transition: clip-path ${PACE} !important;
  }
`

// The part still to come, dimmed, with a bright edge where it starts.
const Ahead = styled.div`
  position: absolute;
  inset: 0;
  border-left: 2px solid ${LINE};
  background: light-dark(rgba(255, 255, 255, 0.6), rgba(0, 0, 0, 0.3));
  pointer-events: none;

  && {
    transition: left ${PACE} !important;
  }
`

const appear = keyframes`
  from {
    opacity: 0;
  }
`

// The markers sit on top as plain elements, since the drawing is stretched
// to fit and would squash them.
const Upright = styled.div<{ $faint?: boolean }>`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  margin-left: -0.5px;
  background: ${LINE};
  opacity: ${({ $faint }) => ($faint ? 0.35 : 0.8)};
  pointer-events: none;

  /* Outranks the global "* { transition: ... !important }" rule. */
  && {
    transition: ${({ $faint }) =>
      $faint ? 'none' : 'left 0.3s cubic-bezier(0.22, 1, 0.36, 1)'} !important;
  }
`

const Here = styled.i`
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: ${LINE};
  pointer-events: none;

  && {
    transition:
      left 0.3s cubic-bezier(0.22, 1, 0.36, 1),
      top 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important;
  }
`

// Whole pixels: fractions of one come out slightly oval.
const Spot = styled.i<{
  $color: string
  $white: boolean
  $active: boolean
  $drawing: boolean
  $faded: boolean
}>`
  ${fading}
  /* Waits for the line to reach it. */
  ${({ $drawing }) =>
    $drawing &&
    css`
      animation: ${appear} 0.15s 0.3s backwards;
    `}
  position: absolute;
  z-index: ${({ $active }) => ($active ? 1 : 'auto')};
  width: ${({ $active }) => ($active ? '12px' : '7px')};
  height: ${({ $active }) => ($active ? '12px' : '7px')};
  border-radius: 50%;
  border: ${({ $active }) => ($active ? '3px' : '2px')} solid
    ${({ $color }) => $color};
  transform: translate(-50%, -50%);
  background: ${({ $white }) => ($white ? '#fffdf5' : '#0b231a')};
  pointer-events: none;
`

// Under the graph, held within its width.
const Reading = styled.div`
  position: absolute;
  z-index: 2;
  top: calc(100% + 0.3rem);
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.6rem;
  border-radius: 8px;
  white-space: nowrap;
  font-size: 0.88rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background: light-dark(#fff, #1b3a2e);
  box-shadow:
    0 0 0 1px var(--brand-border-soft),
    0 4px 14px rgba(0, 0, 0, 0.25);
  pointer-events: none;
`

const Mark = styled.span<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;

  && {
    color: ${({ $color }) => $color};
  }
`

// Never quite touches the edges, where the line would be cut in half.
const heightOf = (entry: Evaluation) => 4 + (100 - winPercent(entry)) * 0.92

function EvaluationGraph({
  replay,
  evaluations,
  judgements,
  ply,
  running,
  away,
  tall,
  onPick,
}: {
  replay: Replay
  // The start position's, then one after each move, as far as it's got.
  evaluations: Array<Evaluation>
  // One for each move the engine has got to: null when it was fine.
  judgements: Array<Judgement | null>
  ply: number
  // The engine is still going through the game.
  running: boolean
  // The board has left the game after `ply`, for a line of the visitor's.
  away: boolean
  // With room to spare (full screen).
  tall: boolean
  // Shows the position after this many moves.
  onPick: (ply: number) => void
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const total = replay.moves.length
  const reached = evaluations.length - 1
  const done = running ? Math.max(0, reached) / total : 1
  const line = smoothLine(evaluations.map(heightOf))
  const left = (at: number) => `${(at / total) * 100}%`

  function plyAt(event: { currentTarget: HTMLElement; clientX: number }) {
    const box = event.currentTarget.getBoundingClientRect()
    const share = (event.clientX - box.left) / box.width
    return Math.max(0, Math.min(total, Math.round(share * total)))
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    // A finger has no hover: its tap picks the move.
    if (event.pointerType !== 'touch') setHovered(plyAt(event))
  }

  // Back in full under the mouse, to be read and clicked.
  const faded = away && hovered === null

  const markOf = (at: number) => (at > 0 ? judgements.at(at - 1) : null)
  const here = evaluations.at(ply)

  function reading(at: number) {
    const evaluation = evaluations.at(at)
    const mark = markOf(at)
    const before = at > 1 ? replay.moves[at - 2].fen : replay.startFen
    return (
      <Reading
        style={{ left: left(at), transform: `translateX(-${left(at)})` }}
      >
        <span>
          {at === 0
            ? 'Start'
            : moveLabels(before, 1)[0] + replay.moves[at - 1].san}
        </span>
        {evaluation && <span>{formatEvaluation(evaluation)}</span>}
        {mark && (
          <Mark $color={JUDGEMENTS[mark].color}>
            <JudgementIcon judgement={mark} size={14} />
            {JUDGEMENTS[mark].label}
          </Mark>
        )}
      </Reading>
    )
  }

  // For the mouse; the moves below do the same by keyboard.
  return (
    <Frame
      $tall={tall}
      onClick={(event) => onPick(plyAt(event))}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setHovered(null)}
      role="img"
      aria-label="Evaluation through the game: the higher, the better for White"
    >
      <Plot $faded={faded}>
        {/* One unit wide per move and 100 high, stretched to fit. */}
        <Drawing
          viewBox={`0 0 ${total} 100`}
          preserveAspectRatio="none"
          style={{ clipPath: `inset(0 ${(1 - done) * 100}% 0 0)` }}
        >
          <defs>
            <linearGradient
              id="graph-sides"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="0"
              y2="100"
            >
              <stop
                offset="0.5"
                style={{
                  stopColor:
                    'light-dark(rgba(255, 253, 245, 0.9), rgba(240, 232, 210, 0.6))',
                }}
              />
              <stop
                offset="0.5"
                style={{
                  stopColor: 'light-dark(rgba(47, 109, 86, 0.9), #06190f)',
                }}
              />
            </linearGradient>
          </defs>
          {reached >= 0 && (
            <path
              d={`M0,50 L${line} L${reached},50 Z`}
              fill="url(#graph-sides)"
            />
          )}
          <path
            d={`M0,50 H${total}`}
            style={{
              stroke:
                'light-dark(rgba(15, 53, 40, 0.3), rgba(255, 255, 255, 0.22))',
            }}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {reached >= 0 && (
            <path
              d={`M${line}`}
              fill="none"
              style={{ stroke: LINE }}
              strokeWidth={1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </Drawing>
        {running && <Ahead style={{ left: `${done * 100}%` }} />}
      </Plot>

      {hovered !== null && hovered !== ply && (
        <Upright $faint style={{ left: left(hovered) }} />
      )}
      <Upright style={{ left: left(ply) }} />
      {here && !markOf(ply) && (
        <Here style={{ left: left(ply), top: `${heightOf(here)}%` }} />
      )}
      {judgements.map((entry, index) => {
        const active = index + 1 === ply
        // Inaccuracies are too many to all show; the current one does.
        if (!entry || (entry === 'inaccuracy' && !active)) return null
        return (
          <Spot
            key={index}
            $color={JUDGEMENTS[entry].color}
            $white={replay.moves[index].color === 'w'}
            $active={active}
            $drawing={running}
            $faded={faded && !active}
            style={{
              left: left(index + 1),
              top: `${heightOf(evaluations[index + 1])}%`,
            }}
          />
        )
      })}
      {hovered !== null && reading(hovered)}
    </Frame>
  )
}

export default EvaluationGraph
