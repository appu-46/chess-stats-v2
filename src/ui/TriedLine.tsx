// The line the visitor is trying out on the game viewer's board, with a way
// back to the game. Without one, a word on how to start.
import styled from 'styled-components'
import { TbArrowBackUp } from 'react-icons/tb'
import { moveLabels } from '../helpers/engineAnalysis'
import type { Line } from '../helpers/explore'

const Hint = styled.p`
  margin: 0;
  font-size: 0.82rem;
  opacity: 0.65;
`

const Box = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.55rem 0.7rem;
  border-radius: 10px;
  font-size: 0.9rem;
  background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.06));
`

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-weight: 700;
`

const Back = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 2rem;
  padding: 0 0.6rem;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  color: inherit;
  background: light-dark(rgba(0, 0, 0, 0.07), rgba(255, 255, 255, 0.1));

  &:hover,
  &:focus-visible {
    background: light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.16));
  }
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
  onLeave,
}: {
  line: Line | null
  // The game position the line branches off from.
  startFen: string
  // Shows the line after this many of its moves.
  onPick: (at: number) => void
  onLeave: () => void
}) {
  if (!line) return <Hint>Move any piece to try a line of your own.</Hint>
  const labels = moveLabels(startFen, line.moves.length)
  return (
    <Box role="group" aria-label="Your line">
      <Head>
        Your line
        <Back type="button" onClick={onLeave}>
          <TbArrowBackUp size={15} aria-hidden />
          Back to game
        </Back>
      </Head>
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
