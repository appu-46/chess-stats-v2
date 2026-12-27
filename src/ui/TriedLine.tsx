// The line the visitor is trying out on the game viewer's board. Without
// one, a word on how to start. (The way back to the game is by the board.)
import styled, { keyframes } from 'styled-components'
import { moveLabels } from '../helpers/engineAnalysis'
import type { Line } from '../helpers/explore'

const Hint = styled.p`
  margin: 0;
  font-size: 0.82rem;
  opacity: 0.65;
`

const glow = keyframes`
  30% {
    box-shadow:
      0 0 0 2px var(--own-line),
      0 0 22px color-mix(in srgb, var(--own-line) 50%, transparent);
  }
`

// Glows once as it appears, to say where the visitor's moves are going.
const Box = styled.div`
  box-shadow: 0 0 0 1.5px var(--own-line);
  animation: ${glow} 1.4s ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.55rem 0.7rem;
  border-radius: 10px;
  font-size: 0.9rem;
  background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.06));
`

const Head = styled.div`
  font-weight: 700;
`

const Moves = styled.div`
  max-height: 5.5rem;
  overflow-y: auto;
  line-height: 1.7;
`

const Move = styled.button<{ $active: boolean }>`
  padding: 0.05rem 0.35rem;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font: inherit;
  font-weight: ${({ $active }) => ($active ? 700 : 500)};
  color: ${({ $active }) => ($active ? 'var(--on-brand)' : 'inherit')};
  background: ${({ $active }) => ($active ? 'var(--brand-fill)' : 'none')};

  &:not([aria-current]):hover {
    background: light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.1));
  }
`

function TriedLine({
  line,
  startFen,
  onPick,
}: {
  line: Line | null
  // The game position the line branches off from.
  startFen: string
  // Shows the line after this many of its moves.
  onPick: (at: number) => void
}) {
  if (!line) return <Hint>Move any piece to try a line of your own.</Hint>
  const labels = moveLabels(startFen, line.moves.length)
  return (
    <Box role="group" aria-label="Your line">
      <Head>Your line</Head>
      <Moves>
        {line.moves.map((move, index) => {
          const active = index + 1 === line.at
          return (
            <Move
              key={index}
              type="button"
              $active={active}
              aria-current={active ? 'step' : undefined}
              onClick={() => onPick(index + 1)}
            >
              {labels[index]}
              {move.san}
            </Move>
          )
        })}
      </Moves>
    </Box>
  )
}

export default TriedLine
