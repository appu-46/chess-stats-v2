// What a player has captured, beside their name, and how far ahead that
// puts them. The pieces fly here from the board (see hooks/useCaptureFlight).
import styled from 'styled-components'
import { boardPieces } from './boardPieces'
import type { Side } from '../helpers/engineAnalysis'
import type { Captured } from '../helpers/pieceJourneys'

const Tray = styled.span<{ $pieces: number; $kinds: number }>`
  /* Gives way before the player's name does, its pieces closing up, until
     they're as close as they go. */
  flex: 0 100 auto;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  min-width: ${({ $pieces, $kinds }) =>
    $pieces ? $pieces * 0.2 + ($kinds - 1) * 0.3 + 0.4 : 0}rem;
  /* The last piece is wider than its place. */
  padding-right: ${({ $pieces }) => ($pieces ? 0.4 : 0)}rem;
  height: 1.35rem;
  margin-left: 0.4rem;
`

// Narrower than the piece in it, so they overlap; more so between two of a
// kind than between kinds.
const Slot = styled.span<{ $first: boolean }>`
  position: relative;
  /* Over the board as it flies in. */
  z-index: 20;
  flex: 0 1 auto;
  width: 0.62rem;
  min-width: 0.2rem;
  height: 1.35rem;
  margin-left: ${({ $first }) => ($first ? '0.3rem' : 0)};
  pointer-events: none;
`

const Piece = styled.span`
  position: absolute;
  top: 0;
  left: 50%;
  width: 1.35rem;
  height: 1.35rem;
  margin-left: -0.675rem;
  /* An edge, to tell the dark pieces from a dark page. */
  filter: drop-shadow(0 0 0.6px light-dark(transparent, #a9d8c2))
    drop-shadow(0 0 0.6px light-dark(transparent, #a9d8c2));
`

const Lead = styled.span`
  flex-shrink: 0;
  margin-left: 0.2rem;
  font-size: 0.8rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  opacity: 0.75;
`

const NAMES: Record<string, string> = {
  P: 'pawn',
  N: 'knight',
  B: 'bishop',
  R: 'rook',
  Q: 'queen',
}

function describe(captured: Array<Captured>) {
  const counts = new Map<string, number>()
  for (const { piece } of captured) {
    const name = NAMES[piece[1]]
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return [...counts]
    .map(([name, count]) => `${count} ${name}${count > 1 ? 's' : ''}`)
    .join(', ')
}

function CapturedPieces({
  side,
  captured,
  lead,
}: {
  // Whose captures these are.
  side: Side
  captured: Array<Captured>
  // Points ahead; nothing is shown at 0 or behind.
  lead: number
}) {
  return (
    <>
      <Tray
        data-tray={side}
        $pieces={captured.length}
        $kinds={new Set(captured.map(({ piece }) => piece)).size}
        role="img"
        aria-label={
          captured.length ? `Captured: ${describe(captured)}` : 'No captures'
        }
      >
        {captured.map(({ id, piece }, index) => (
          <Slot
            key={id}
            $first={index > 0 && captured[index - 1].piece !== piece}
          >
            <Piece data-captured={id}>{boardPieces[piece]()}</Piece>
          </Slot>
        ))}
      </Tray>
      {lead > 0 && <Lead title={`${lead} points ahead`}>+{lead}</Lead>}
    </>
  )
}

export default CapturedPieces
