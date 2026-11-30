// The Games page: a year of days, each shaded by how many games were
// finished that day. Clicking a day opens its games; clicking a month's
// name opens that month. Months fill in as they load (Lichess sends them
// one at a time). The year switch comes from the page and sits in the
// card's header. With room, the
// year is one strip of weeks (Monday to Sunday down, weeks across); on
// narrow screens it's twelve small month blocks instead.
import { useMemo, useState } from 'react'
import styled, { css, keyframes } from 'styled-components'
import { Link } from '@tanstack/react-router'
import { useElementSize } from '@mantine/hooks'
import dayjs from 'dayjs'
import useYearActivity from '../hooks/useYearActivity'
import {
  activityLevel,
  calendarYear,
  countsFor,
} from '../helpers/activityCalendar'
import { getTimeControls } from '../helpers/timeControls'
import { platformSearch } from '../helpers/platform'
import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import type {
  CalendarDay,
  CalendarMonth,
  DayCounts,
} from '../helpers/activityCalendar'
import type { Platform } from '../helpers/platform'

const CELL = '0.8rem'
const GAP = '3px'

// The page's layout decides the width.
const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  width: 100%;
  min-width: 0;
  padding: 1.5rem 2rem;

  @media (min-width: 1024px) {
    padding: 1.75rem 2.25rem;
  }
  border-radius: 1.5rem;
  background: light-dark(rgb(255, 255, 255, 0.3), rgb(0, 0, 0, 0.2));
  box-shadow:
    0 0 0 1px var(--brand-ring),
    0 8px 32px light-dark(rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.4));
  /* The months grid lays itself out by the card's width, not the screen's. */
  container-type: inline-size;

  @media (max-width: 480px) {
    padding: 1.25rem 1rem;
  }
`

// Title, year switch and game count: in one row, the year centred, when
// the card is wide; on phones the year goes on its own line below.
const Head = styled.div`
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-areas:
    'title total'
    'year year';
  align-items: center;
  row-gap: 0.75rem;

  @container (min-width: 40rem) {
    grid-template-columns: 1fr auto 1fr;
    grid-template-areas: 'title year total';
  }
`

const YearSlot = styled.div`
  grid-area: year;
  justify-self: center;
`

const Title = styled.h2`
  grid-area: title;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
`

const Total = styled.span`
  grid-area: total;
  justify-self: end;
  font-size: 0.85rem;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
`

const Filters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`

const Chip = styled.button<{ $active: boolean }>`
  padding: 0.25rem 0.7rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  color: inherit;
  border: 1px solid
    ${({ $active }) =>
      $active
        ? 'var(--brand-border)'
        : 'light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1))'};
  background: ${({ $active }) =>
    $active
      ? 'light-dark(rgba(52, 163, 126, 0.14), rgba(110, 231, 183, 0.12))'
      : 'transparent'};
  opacity: ${({ $active }) => ($active ? 1 : 0.7)};

  &:hover {
    opacity: 1;
  }
`

// A month's name: a link to the month when it has games. Hovering it
// lights up the month's squares (see Cell's $dim).
const monthNameStyles = css`
  white-space: nowrap;
  font-size: 0.75rem;
  font-weight: 600;

  & > span {
    opacity: 0.45;
  }

  a {
    color: inherit;
    text-decoration: none;
    opacity: 0.75;
    border-radius: 4px;
    outline: none;
    transition: opacity 0.15s;
  }

  a:hover,
  a:focus-visible {
    opacity: 1;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

// The month blocks, for when the strip doesn't fit: four a row, three
// when the card is narrow.
const Months = styled.div`
  --cell: ${CELL};
  display: grid;
  grid-template-columns: repeat(4, max-content);
  justify-content: space-between;
  row-gap: 1rem;

  @container (max-width: 25rem) {
    grid-template-columns: repeat(3, max-content);
  }
`

const Month = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
`

const MonthLabel = styled.span`
  ${monthNameStyles}
`

// A day with games is a link around its square.
const dayLinks = css`
  a {
    display: block;
    border-radius: 3px;
    outline: none;
  }

  a:hover > span,
  a:focus-visible > span {
    outline: 2px solid light-dark(#111, #fff);
    outline-offset: 1px;
  }
`

// A month block: columns are weeks, rows are Monday to Sunday.
const Days = styled.div`
  display: grid;
  grid-template-rows: repeat(7, var(--cell));
  grid-auto-columns: var(--cell);
  grid-auto-flow: column;
  gap: ${GAP};
  ${dayLinks}
`

// The whole year in one strip: a column per week, with month names above
// and the days of the week on the left. Squares grow with the card's width.
const Strip = styled.div`
  display: grid;
  gap: ${GAP};
  align-items: center;
  ${dayLinks}

  & > a,
  & > span[data-day] {
    aspect-ratio: 1;
  }
`

const StripMonth = styled.span`
  grid-row: 1;
  padding-bottom: 0.2rem;
  ${monthNameStyles}
`

const StripWeekday = styled.span`
  grid-column: 1;
  font-size: 0.68rem;
  line-height: 1;
  opacity: 0.5;
`

// Below this width the strip's squares get too small to click.
const STRIP_MIN_WIDTH = 720

// Months still downloading show a soft band of light sweeping left to
// right, so they read as loading rather than as days without games. Every
// square runs the same short glow; each starts a little later the further
// right it sits (--sweep, 0 at the left edge to 1 at the right), which
// makes the band travel. The rest of each cycle is a pause before the
// next sweep.
const SWEEP_SECONDS = 2.2
const SWEEP_TRAVEL = 1.1

// Only a tinted layer's opacity is animated: animating the colours
// themselves (set with light-dark()) crashed Chrome with a year of squares.
const sweep = keyframes`
  0%,
  30%,
  100% {
    opacity: 0;
  }

  12% {
    opacity: 1;
  }
`

// A day's square appears when its month arrives: fade it in.
const appear = keyframes`
  from {
    opacity: 0;
  }
`

const Cell = styled.span<{
  $level: number
  $future?: boolean
  $loading?: boolean
  $today?: boolean
  // Another month's name is hovered: step back so that month stands out.
  $dim?: boolean
}>`
  display: block;
  height: 100%;
  border-radius: 3px;
  box-shadow: ${({ $today }) =>
    $today
      ? 'inset 0 0 0 1.5px light-dark(rgba(0, 0, 0, 0.55), rgba(255, 255, 255, 0.7))'
      : 'none'};
  background-color: ${({ $level }) =>
    $level === 0
      ? 'light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.06))'
      : `color-mix(in srgb, light-dark(#2f9e7a, #6ee7b7) ${[0, 30, 52, 76, 100][$level]}%, transparent)`};
  opacity: ${({ $future, $dim }) => ($dim ? 0.2 : $future ? 0.35 : 1)};
  /* Shades are relative to the busiest day, so they shift as busier
     months arrive: ease into the new shade rather than jump. */
  transition:
    background-color 0.35s ease,
    opacity 0.15s ease;
  ${({ $level, $loading }) =>
    $loading
      ? css`
          position: relative;

          &::after {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: inherit;
            background: light-dark(
              rgba(52, 163, 126, 0.28),
              rgba(110, 231, 183, 0.2)
            );
            opacity: 0;
            animation: ${sweep} ${SWEEP_SECONDS}s ease-in-out infinite;
            animation-delay: calc(var(--sweep, 0) * ${SWEEP_TRAVEL}s);
          }
        `
      : $level > 0
        ? css`
            animation: ${appear} 0.35s ease-out;
          `
        : ''}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    transition: none;

    &::after {
      animation: none;
    }
  }
`

// The grid's box: the tooltip is placed inside it.
const GridArea = styled.div`
  position: relative;
`

// The hovered day's details, just above its square.
const Bubble = styled.div`
  position: absolute;
  z-index: 2;
  transform: translate(-50%, calc(-100% - 8px));
  padding: 0.4rem 0.65rem;
  border-radius: 0.5rem;
  pointer-events: none;
  white-space: nowrap;
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  line-height: 1.35;
  background: light-dark(#ffffff, #0d1f18);
  border: 1px solid var(--brand-ring);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);

  strong {
    display: block;
    font-weight: 700;
  }

  span {
    opacity: 0.75;
  }
`

const Footer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 1.2rem;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
`

// Pushes the legend to the right.
const Info = styled.span`
  margin-right: auto;
  opacity: 0.75;
`

const Legend = styled.span`
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 0.72rem;
  opacity: 0.6;

  span[data-swatch] {
    width: 0.7rem;
    height: 0.7rem;
  }
`

// "14 games · 9W 4L 1D", or "No games".
function summary(counts: DayCounts) {
  if (!counts.games) return 'No games'
  const games =
    counts.games === 1 ? '1 game' : `${counts.games.toLocaleString()} games`
  return `${games} · ${counts.win}W ${counts.loss}L ${counts.draw}D`
}

function describe(date: dayjs.Dayjs, counts: DayCounts) {
  return `${date.format('ddd D MMM YYYY')} · ${summary(counts)}`
}

function ActivityCalendar({
  username,
  platform,
  year,
  months,
  yearSwitch,
  title = 'Pick a day',
}: {
  username: string
  platform: Platform
  year: number
  // The months ('MM') of this year the player has games in, or could have;
  // null while that isn't known yet (chess.com's archive list loading).
  months: Array<string> | null
  // The page's year switch, shown centred in the header.
  yearSwitch?: ReactNode
  title?: string
}) {
  // null for all time controls. Kept when the year changes.
  const [timeClass, setTimeClass] = useState<string | null>(null)
  // The day under the pointer (or focused), and where its square is
  // within the grid, for the tooltip.
  const [hovered, setHovered] = useState<{
    key: string
    x: number
    y: number
  } | null>(null)
  // The month whose name is under the pointer ('MM').
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null)
  const { days, pending, loaded, failed, total } = useYearActivity(
    username,
    platform,
    year,
    months ?? [],
  )
  const calendar = useMemo(() => calendarYear(year), [year])
  // Each day's week column in the strip, counted from the week of 1 Jan.
  const strip = useMemo(() => {
    const columns = new Map<string, number>()
    const offset = calendar[0].days[0].weekday
    let index = 0
    for (const month of calendar)
      for (const day of month.days)
        columns.set(day.key, Math.floor((index++ + offset) / 7))
    return { columns, weeks: Math.floor((index - 1 + offset) / 7) + 1 }
  }, [calendar])
  const { ref: sizeRef, width } = useElementSize()
  const useStrip = width >= STRIP_MIN_WIDTH
  const today = dayjs().format('YYYY.MM.DD')

  let busiest = 0
  let yearTotal = 0
  for (const day of days.values()) {
    const { games } = countsFor(day, timeClass)
    busiest = Math.max(busiest, games)
    yearTotal += games
  }

  const waiting = months === null
  const loading = waiting || loaded + failed < total
  const hoveredDay = hovered
    ? calendar.flatMap((month) => month.days).find((d) => d.key === hovered.key)
    : null
  // Months that can be opened: known to have (or possibly have) games.
  const openable = new Set(months ?? [])

  // Where a square sits within the grid's box, for the tooltip.
  function pointAt(element: HTMLElement, key: string) {
    const box = element.closest('[data-grid-area]')?.getBoundingClientRect()
    const square = element.getBoundingClientRect()
    if (!box) return null
    return {
      key,
      x: square.left + square.width / 2 - box.left,
      y: square.top - box.top,
    }
  }

  // One listener for the whole grid rather than one per square.
  function onHover(event: MouseEvent) {
    const target = event.target as HTMLElement
    const square = target.closest<HTMLElement>('[data-day]')
    setHovered(square ? pointAt(square, square.dataset.day!) : null)
    setHoveredMonth(
      target.closest<HTMLElement>('[data-month-name]')?.dataset.monthName ??
        null,
    )
  }

  // A month's name: a link to its games when it has any.
  function monthName(month: CalendarMonth) {
    if (
      waiting ||
      !openable.has(month.month) ||
      `${year}.${month.month}` > today
    )
      return <span>{month.label}</span>
    const counts = month.days.reduce(
      (sum, day) => {
        const c = countsFor(days.get(day.key), timeClass)
        return {
          games: sum.games + c.games,
          win: sum.win + c.win,
          loss: sum.loss + c.loss,
          draw: sum.draw + c.draw,
        }
      },
      { games: 0, win: 0, loss: 0, draw: 0 },
    )
    return (
      <Link
        to="/dashboard/$username"
        params={{ username }}
        search={{
          year: String(year),
          month: month.month,
          range: '30D',
          ...platformSearch(platform),
        }}
        data-month-name={month.month}
        aria-label={`${month.days[0].date.format('MMMM YYYY')} · ${summary(counts)}. Open the month.`}
        onFocus={() => setHoveredMonth(month.month)}
        onBlur={() => setHoveredMonth(null)}
      >
        {month.label}
      </Link>
    )
  }

  // One day's square: a link to its games, or a plain square. `place` puts
  // it in the strip's grid; the month blocks flow it into place instead.
  // `across` is the square's position from the grid's left edge (0) to its
  // right edge (1), which times the loading sweep.
  function renderDay(
    day: CalendarDay,
    month: string,
    across: number,
    place?: CSSProperties,
  ) {
    const counts = countsFor(days.get(day.key), timeClass)
    const label = describe(day.date, counts)
    const dim = hoveredMonth !== null && hoveredMonth !== month
    if (!counts.games) {
      const future = day.key > today
      return (
        <Cell
          key={day.key}
          data-day={day.key}
          style={{ ...place, ['--sweep' as string]: across }}
          $level={0}
          $future={future}
          $today={day.key === today}
          $dim={dim}
          $loading={!future && (waiting || pending.has(month))}
          aria-label={label}
        />
      )
    }
    const [y, m, d] = day.key.split('.')
    return (
      <Link
        key={day.key}
        to="/games/$username"
        params={{ username }}
        search={{ year: y, month: m, day: d, ...platformSearch(platform) }}
        data-day={day.key}
        style={place}
        aria-label={label}
        onFocus={(event) => setHovered(pointAt(event.currentTarget, day.key))}
        onBlur={() => setHovered(null)}
      >
        <Cell
          $level={activityLevel(counts.games, busiest)}
          $today={day.key === today}
          $dim={dim}
        />
      </Link>
    )
  }

  let info: string
  const monthShown = hoveredMonth
    ? calendar.find((month) => month.month === hoveredMonth)
    : null
  if (monthShown) {
    const counts = monthShown.days.reduce<DayCounts>(
      (sum, day) => {
        const c = countsFor(days.get(day.key), timeClass)
        return {
          games: sum.games + c.games,
          win: sum.win + c.win,
          loss: sum.loss + c.loss,
          draw: sum.draw + c.draw,
        }
      },
      { games: 0, win: 0, loss: 0, draw: 0 },
    )
    info = `${monthShown.days[0].date.format('MMMM YYYY')} · ${summary(counts)} · click to open`
  } else if (waiting) info = 'Loading games…'
  else if (loading) info = `Loading games… ${loaded} of ${total} months`
  else if (failed)
    info = `${failed} ${failed === 1 ? 'month' : 'months'} couldn't be loaded`
  else info = 'Click a day, or a month’s name, to see its games'

  return (
    <Card aria-label={`Games played in ${year}`}>
      <Head>
        <Title>{title}</Title>
        <YearSlot>{yearSwitch}</YearSlot>
        <Total>
          {loading && loaded === 0
            ? 'Loading…'
            : `${yearTotal.toLocaleString()} ${yearTotal === 1 ? 'game' : 'games'}${loading ? '…' : ''}`}
        </Total>
      </Head>

      <Filters role="group" aria-label="Time control">
        <Chip
          type="button"
          $active={timeClass === null}
          aria-pressed={timeClass === null}
          onClick={() => setTimeClass(null)}
        >
          All
        </Chip>
        {getTimeControls(platform).map((control) => (
          <Chip
            key={control.timeClass}
            type="button"
            $active={timeClass === control.timeClass}
            aria-pressed={timeClass === control.timeClass}
            onClick={() => setTimeClass(control.timeClass)}
          >
            {control.label}
          </Chip>
        ))}
      </Filters>

      <GridArea
        ref={sizeRef}
        data-grid-area
        onMouseOver={onHover}
        onMouseLeave={() => {
          setHovered(null)
          setHoveredMonth(null)
        }}
      >
        {useStrip ? (
          <Strip
            aria-busy={waiting || pending.size > 0}
            style={{
              gridTemplateColumns: `1.9rem repeat(${strip.weeks}, minmax(0, 1fr))`,
            }}
          >
            {calendar.map((month) => (
              <StripMonth
                key={`label-${month.month}`}
                style={{
                  gridColumn: `${(strip.columns.get(month.days[0].key) ?? 0) + 2} / span 4`,
                }}
              >
                {monthName(month)}
              </StripMonth>
            ))}
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
              (label, i) => (
                <StripWeekday key={label} style={{ gridRow: i + 2 }}>
                  {label}
                </StripWeekday>
              ),
            )}
            {calendar.flatMap((month) =>
              month.days.map((day) =>
                renderDay(
                  day,
                  month.month,
                  (strip.columns.get(day.key) ?? 0) / (strip.weeks - 1),
                  {
                    gridColumn: (strip.columns.get(day.key) ?? 0) + 2,
                    gridRow: day.weekday + 2,
                  },
                ),
              ),
            )}
          </Strip>
        ) : (
          <Months>
            {calendar.map((month, monthIndex) => (
              <Month key={month.month}>
                <MonthLabel>{monthName(month)}</MonthLabel>
                <Days aria-busy={waiting || pending.has(month.month)}>
                  {/* Blank squares push the 1st onto its weekday's row. */}
                  {Array.from({ length: month.days[0].weekday }, (_, i) => (
                    <span key={`pad-${i}`} aria-hidden />
                  ))}
                  {month.days.map((day) =>
                    renderDay(
                      day,
                      month.month,
                      // Across a row of four month blocks of up to six
                      // weeks each: the block's place, then the week's.
                      ((monthIndex % 4) * 6 +
                        Math.floor(
                          (day.date.date() - 1 + month.days[0].weekday) / 7,
                        )) /
                        23,
                    ),
                  )}
                </Days>
              </Month>
            ))}
          </Months>
        )}

        {hovered && hoveredDay && (
          <Bubble
            role="tooltip"
            style={{
              // Kept inside the card near its left and right edges.
              left: Math.min(Math.max(hovered.x, 90), width - 90),
              top: hovered.y,
            }}
          >
            <strong>{hoveredDay.date.format('ddd D MMM YYYY')}</strong>
            <span>
              {summary(countsFor(days.get(hoveredDay.key), timeClass))}
            </span>
          </Bubble>
        )}
      </GridArea>

      <Footer>
        <Info aria-live="polite">{info}</Info>
        <Legend aria-hidden>
          Less
          {[0, 1, 2, 3, 4].map((level) => (
            <Cell key={level} data-swatch $level={level} />
          ))}
          More
        </Legend>
      </Footer>
    </Card>
  )
}

export default ActivityCalendar
