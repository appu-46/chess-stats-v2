// The game viewer's "Analyse on Lichess" button: opens the game on Lichess
// at the move on the board, where its free computer analysis is a click
// away. It searches deeper than the engine here (GameAnalysis), so this is
// the second opinion. See helpers/lichessAnalysis for how a game gets there.
import { useState } from 'react'
import styled from 'styled-components'
import { SiLichess } from 'react-icons/si'
import { FiExternalLink } from 'react-icons/fi'
import {
  importToLichess,
  lichessBoardUrl,
  lichessGameId,
  lichessGameUrl,
  rememberImport,
  rememberedImport,
} from '../helpers/lichessAnalysis'
import { dulled } from '../styles/dulled'
import type { BoardSide } from '../helpers/lichessAnalysis'

const Wrapper = styled.div`
  ${dulled}
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
`

const Action = styled.a`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border: 1.5px solid var(--brand-border);
  border-radius: 10px;
  cursor: pointer;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 700;
  text-decoration: none;
  background: transparent;

  && {
    color: inherit;
  }

  &:hover,
  &:focus-visible {
    background: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.07));
  }

  &[aria-busy='true'] {
    opacity: 0.7;
    cursor: progress;
  }

  svg:last-child {
    opacity: 0.75;
  }
`

const Note = styled.span`
  font-size: 0.8rem;
  opacity: 0.65;
  text-align: center;
`

type Status = 'idle' | 'sending' | 'blocked' | 'fallback'

function AnalyseOnLichess({
  pgn,
  sourceUrl,
  sans,
  side,
  ply,
}: {
  // The game's full PGN, as imported. Not needed for a Lichess game.
  pgn: string
  // The game's address on its site: a Lichess game is opened as it is.
  sourceUrl: string
  // The moves, for Lichess's analysis board if the import fails.
  sans: Array<string>
  side: BoardSide
  ply: number
}) {
  const [importedId, setImportedId] = useState<string | null>(
    () => lichessGameId(sourceUrl) ?? rememberedImport(pgn),
  )
  const [status, setStatus] = useState<Status>('idle')

  const title =
    'Opens on Lichess, which has a free computer analysis. ' +
    'Sign in there to request the full analysis.'

  // Already on Lichess (or imported before): a plain link.
  if (importedId) {
    return (
      <Wrapper>
        <Action
          href={lichessGameUrl(importedId, side, ply)}
          target="_blank"
          rel="noopener noreferrer"
          title={title}
        >
          <SiLichess size={17} aria-hidden />
          Analyse on Lichess
          <FiExternalLink size={14} aria-hidden />
        </Action>
        {status === 'blocked' && (
          <Note>Your browser blocked the new tab. Click again to open it.</Note>
        )}
      </Wrapper>
    )
  }

  async function analyse() {
    if (status === 'sending') return
    // Opened now, while the click still counts, as a tab opened after the
    // import would be taken for a popup and blocked.
    const tab = window.open('', '_blank')
    if (tab) {
      tab.opener = null
      tab.document.title = 'Sending to Lichess…'
      tab.document.body.textContent = 'Sending the game to Lichess…'
      tab.document.body.style.cssText =
        'font: 16px system-ui, sans-serif; padding: 2rem; color: #666'
    }
    setStatus('sending')
    try {
      const id = await importToLichess(pgn)
      rememberImport(pgn, id)
      setImportedId(id)
      if (tab) {
        tab.location.replace(lichessGameUrl(id, side, ply))
        setStatus('idle')
      } else {
        setStatus('blocked')
      }
    } catch (error) {
      console.error(error)
      // Still the moves, on Lichess's own board, with its browser engine.
      const fallback = lichessBoardUrl(sans, side, ply)
      if (tab) tab.location.replace(fallback)
      else window.open(fallback, '_blank', 'noopener')
      setStatus('fallback')
    }
  }

  return (
    <Wrapper>
      <Action
        as="button"
        type="button"
        onClick={analyse}
        aria-busy={status === 'sending'}
        title={title}
      >
        <SiLichess size={17} aria-hidden />
        {status === 'sending' ? 'Sending to Lichess…' : 'Analyse on Lichess'}
      </Action>
      {status === 'fallback' && (
        <Note>
          Lichess didn't take the import just now, so the moves opened on its
          analysis board instead.
        </Note>
      )}
    </Wrapper>
  )
}

export default AnalyseOnLichess
