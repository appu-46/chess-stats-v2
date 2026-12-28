// The profile's ratings and results: a card for each time control, with the
// rating now, how the games went, the best rating (which opens the game it
// was reached in) and how many games there were.
import styled from 'styled-components'
import { FaGamepad } from 'react-icons/fa'
import { FaCrown } from 'react-icons/fa6'
import { FiExternalLink } from 'react-icons/fi'
import { RecordPercentageCalc } from '../helpers/RecordPercentageCalc'
import { getTimeControls } from '../helpers/timeControls'
import PieGraph from './PieGraph'
import StatsBlock from './StatsBlock'
import type { Platform } from '../helpers/platform'
import type { PlayerStats } from '../helpers/normalizePlayer'

const CARD_WIDTH = '23rem'

const Room = styled.div`
  container-type: inline-size;
`

// Four cards are a grid: 4 across where the donut and its legend fit, else
// 2x2 (never 3 + a lone card). Three or five (lichess) go three to a row, and
// one or two keep to their own width. By the room there is, as the sidebar
// takes some.
const Cards = styled.div<{ $count: number }>`
  display: ${({ $count }) => ($count === 4 ? 'grid' : 'flex')};
  grid-template-columns: minmax(0, 1fr);
  flex-wrap: wrap;
  gap: 1.25rem;

  & > * {
    flex: ${({ $count }) =>
      $count <= 2 ? `0 1 ${CARD_WIDTH}` : '1 1 max(19rem, 30%)'};
    min-width: 0;
  }

  @container (min-width: 40rem) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @container (min-width: 77rem) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  @media (max-width: 768px) {
    gap: 1rem;

    & > * {
      flex-basis: 100%;
    }
  }
`

const MetaColumns = styled.div`
  display: flex;
  flex-direction: column;
`

const Title = styled.h2`
  font-size: 28px;
  text-align: center;
  font-weight: 500;
`
const Legend = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`
const LegendItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
`
const LegendLabel = styled.div<{ $color: string }>`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  opacity: 0.85;

  &::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${({ $color }) => $color};
  }
`
// Quieter than the win rate in the donut, which comes first.
const LegendPct = styled.div`
  font-size: 1rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
`
const LegendCount = styled.div`
  font-size: 0.75rem;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`
const Divider = styled.div`
  width: 100%;
  height: 1px;
  background: rgba(255, 255, 255, 0.1);

  [data-mantine-color-scheme='light'] & {
    background: rgba(0, 0, 0, 0.1);
  }
`
const StatTitle = styled.div`
  font-size: 0.85rem;
  opacity: 0.8;
`

const StatValue = styled.div`
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`

const TitleBadge = styled.div`
  display: flex;
  align-items: center;
  flex-direction: row;
  gap: 0.75rem;
  width: fit-content;
`
const RatingBadge = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
`
const CurrentRating = styled.div`
  font-size: 3.25rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
`
const Piesection = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;

  /* The donut and its legend are wider than the narrowest phones' cards. */
  @media (max-width: 360px) {
    zoom: 0.85;
  }
`
const Badge = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
`
const Statfooter = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
`

const PeakLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: inherit;
  text-decoration: none;

  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`

function RatingCards({
  stats,
  platform,
}: {
  stats: PlayerStats | undefined
  platform: Platform
}) {
  const timeControls = getTimeControls(platform)
  const count = timeControls.filter(
    ({ timeClass }) => stats?.[timeClass],
  ).length

  return (
    <Room>
      <Cards $count={count}>
        {timeControls.map(({ timeClass, label, color, icon: Icon }) => {
          const stat = stats?.[timeClass]
          if (!stat) return null

          const record = RecordPercentageCalc(stat.record)

          return (
            <StatsBlock key={timeClass}>
              <TitleBadge>
                <Icon size={32} color={color} />
                <Title>{label}</Title>
              </TitleBadge>
              <RatingBadge>
                <CurrentRating>{stat.current ?? '—'}</CurrentRating>
                <StatTitle>Current rating</StatTitle>
              </RatingBadge>
              <Piesection>
                <PieGraph record={record} />
                <Legend>
                  {/* Win rate is shown in the centre of the donut. */}
                  {[
                    {
                      label: 'Loss',
                      color: '#e74c3c',
                      pct: record.percentageLosses,
                      count: stat.record.loss,
                    },
                    {
                      label: 'Draw',
                      color: '#f1c40f',
                      pct: record.percentageDraws,
                      count: stat.record.draw,
                    },
                  ].map((part) => (
                    <LegendItem key={part.label}>
                      <LegendLabel $color={part.color}>
                        {part.label}
                      </LegendLabel>
                      <LegendPct>{part.pct.toFixed(1)}%</LegendPct>
                      <LegendCount>
                        {part.count.toLocaleString('en-IN')}
                      </LegendCount>
                    </LegendItem>
                  ))}
                </Legend>
              </Piesection>
              <Divider />
              <Statfooter>
                <Badge>
                  <FaCrown size={20} style={{ opacity: 0.7 }} />
                  <MetaColumns>
                    <StatTitle>Best rating</StatTitle>
                    <StatValue>
                      {stat.best?.gameUrl ? (
                        <PeakLink
                          href={stat.best.gameUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open the game it was reached in"
                        >
                          {stat.best.rating}
                          <FiExternalLink size={13} aria-hidden />
                        </PeakLink>
                      ) : (
                        (stat.best?.rating ?? '—')
                      )}
                    </StatValue>
                  </MetaColumns>
                </Badge>
                <Badge>
                  <FaGamepad size={20} style={{ opacity: 0.7 }} />
                  <MetaColumns>
                    <StatTitle>Games played</StatTitle>
                    <StatValue>
                      {record.totalGames.toLocaleString('en-IN')}
                    </StatValue>
                  </MetaColumns>
                </Badge>
              </Statfooter>
            </StatsBlock>
          )
        })}
      </Cards>
    </Room>
  )
}

export default RatingCards
