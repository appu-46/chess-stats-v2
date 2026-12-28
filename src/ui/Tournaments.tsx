// The profile's "Tournaments": how many the player finished, won and
// placed in, then their latest or best ones, each opening on Chess.com.
import { useState } from 'react'
import styled from 'styled-components'
import dayjs from 'dayjs'
import { ordinal } from '../helpers/tournaments'
import type { TournamentRecord } from '../helpers/tournaments'

const SHOWN = 6

// Gold, silver, bronze; none below that.
const MEDALS: Record<number, string> = {
  1: 'light-dark(#a16207, #f5c542)',
  2: 'light-dark(#64748b, #cbd5e1)',
  3: 'light-dark(#9a4a16, #e0935a)',
}

const Top = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem 2rem;
  margin-bottom: 1rem;
`

const Figures = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 2.25rem;
  margin: 0;

  div {
    display: flex;
    flex-direction: column-reverse;
  }

  dt {
    font-size: 0.78rem;
    opacity: 0.8;
  }

  dd {
    margin: 0;
    font-size: 1.6rem;
    font-weight: 800;
    line-height: 1.2;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
  }

  @media (max-width: 768px) {
    display: grid;
    grid-template-columns: repeat(4, auto);
    gap: 0.5rem;
    width: 100%;

    dd {
      font-size: 1.3rem;
    }
  }
`

const Views = styled.div`
  display: flex;
  gap: 0.25rem;
`

const View = styled.button<{ $active: boolean }>`
  min-height: 2rem;
  padding: 0 0.8rem;
  border: 0;
  border-radius: 999px;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  color: inherit;
  cursor: pointer;
  opacity: ${({ $active }) => ($active ? 1 : 0.8)};
  background: ${({ $active }) =>
    $active
      ? 'light-dark(rgba(52, 163, 126, 0.2), rgba(110, 231, 183, 0.18))'
      : 'transparent'};

  &:hover {
    opacity: 1;
  }
`

const List = styled.ul`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 2rem;
  margin: 0;
  padding: 0;
  list-style: none;

  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const Row = styled.a`
  display: grid;
  grid-template-columns: 4.25rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.9rem;
  padding: 0.6rem 0.5rem;
  border-bottom: 1px solid
    light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.07));
  color: inherit;
  text-decoration: none;

  /* The score goes under the name, which needs the width. */
  @media (max-width: 768px) {
    grid-template-columns: 3.75rem minmax(0, 1fr);
    gap: 0.1rem 0.8rem;
    padding: 0.6rem 0;
  }

  &:hover,
  &:focus-visible {
    background: light-dark(rgba(0, 0, 0, 0.035), rgba(255, 255, 255, 0.04));
  }
`

const Place = styled.span<{ $medal: string | undefined }>`
  padding: 0.3rem 0;
  border-radius: 8px;

  @media (max-width: 768px) {
    grid-row: span 2;
  }

  text-align: center;
  font-size: 0.95rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: ${({ $medal }) =>
    $medal
      ? `color-mix(in srgb, ${$medal} 17%, transparent)`
      : 'light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.06))'};

  && {
    color: ${({ $medal }) => $medal ?? 'inherit'};
  }
`

const Lines = styled.span`
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
`

const Name = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.95rem;
  font-weight: 600;
`

const Small = styled.span`
  font-size: 0.78rem;
  opacity: 0.8;
  font-variant-numeric: tabular-nums;
`

// Wins, draws and losses, as chess scores are written.
const Score = styled(Small)`
  font-size: 0.85rem;
  white-space: nowrap;

  @media (max-width: 768px) {
    grid-column: 2;
    font-size: 0.78rem;
  }
`

function Tournaments({ record }: { record: TournamentRecord }) {
  const { played, won, podiums, score, latest, best } = record
  // Daily tournaments have no date: nothing to be the latest of.
  const [view, setView] = useState<'latest' | 'best'>(
    latest.length > 0 ? 'latest' : 'best',
  )
  const shown = (view === 'latest' ? latest : best).slice(0, SHOWN)
  const figures: Array<[string, string]> = [
    ['Played', played.toLocaleString('en-IN')],
    ['Won', won.toLocaleString('en-IN')],
    ['Top 3', podiums.toLocaleString('en-IN')],
    ['Score', `${Math.round(score)}%`],
  ]

  return (
    <div>
      <Top>
        <Figures>
          {figures.map(([label, value]) => (
            <div
              key={label}
              title={
                label === 'Score'
                  ? 'Points won out of those played for: 1 for a win, ½ for a draw.'
                  : undefined
              }
            >
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </Figures>
        {latest.length > 0 && played > 1 && (
          <Views role="group" aria-label="Show">
            {(['latest', 'best'] as const).map((option) => (
              <View
                key={option}
                type="button"
                $active={view === option}
                aria-pressed={view === option}
                onClick={() => setView(option)}
              >
                {option === 'latest' ? 'Latest' : 'Best'}
              </View>
            ))}
          </Views>
        )}
      </Top>

      <List>
        {shown.map((event) => (
          <li key={event.url}>
            <Row href={event.url} target="_blank" rel="noopener noreferrer">
              <Place $medal={MEDALS[event.place]}>{ordinal(event.place)}</Place>
              <Lines>
                <Name title={event.name}>{event.name}</Name>
                <Small>
                  {event.players.toLocaleString('en-IN')} players
                  {event.day && ` · ${dayjs(event.day).format('D MMM YYYY')}`}
                  {event.withdrew && ' · withdrew'}
                </Small>
              </Lines>
              <Score
                title={`${event.wins} won, ${event.draws} drawn, ${event.losses} lost`}
              >
                {event.wins}W {event.draws}D {event.losses}L
              </Score>
            </Row>
          </li>
        ))}
      </List>
    </div>
  )
}

export default Tournaments
