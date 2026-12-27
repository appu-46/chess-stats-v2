// A player's year in review, as a column of story cards: one fact each,
// big, in its own colour, made to be shown off. Each card that points at
// games has a quiet way into them. Built from the same month downloads as
// the Games page's year grid. Until the year is over it's "so far".
import { useEffect, useRef, useState } from 'react'
import styled, { css } from 'styled-components'
import { Link, useParams, useSearch } from '@tanstack/react-router'
import dayjs from 'dayjs'
import {
  FaArrowLeft,
  FaChevronLeft,
  FaChevronRight,
  FaLink,
} from 'react-icons/fa6'
import { TbChartLine, TbCheck, TbDownload, TbShare } from 'react-icons/tb'
import useProfile from '../hooks/useProfile'
import usePlatform from '../hooks/usePlatform'
import useArchiveMonths from '../hooks/useArchiveMonths'
import useUpsertChessUser from '../hooks/useUpsertChessUser'
import useYearActivity from '../hooks/useYearActivity'
import { countsFor, monthsToLoad } from '../helpers/activityCalendar'
import { recapFacts, recapYear } from '../helpers/recap'
import { getTimeControls } from '../helpers/timeControls'
import { platformSearch } from '../helpers/platform'
import { gameSearch } from '../helpers/gameLink'
import { contactHref } from '../helpers/contact'
import { cardImage, shareOrDownload } from '../helpers/cardImage'
import PageError from '../ui/PageError'
import Spinner from '../ui/Spinner'
import { RESULT_COLORS } from '../ui/GameResult'
import type { ReactNode } from 'react'
import type { DayActivity } from '../helpers/activityCalendar'
import type { RecapFacts } from '../helpers/recap'
import type { Platform } from '../helpers/platform'

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

// Each card's colours: a deep background and one accent. Greens lead, as
// on the rest of the site; the others keep a run of cards from blurring.
const THEMES = {
  green: { from: '#0d4733', to: '#05221a', accent: '#6ee7b7' },
  teal: { from: '#0c4250', to: '#05202a', accent: '#5eead4' },
  indigo: { from: '#26215e', to: '#100d30', accent: '#a5b4fc' },
  plum: { from: '#4a1640', to: '#210a1d', accent: '#f9a8d4' },
  amber: { from: '#4a3009', to: '#1f1404', accent: '#fcd34d' },
  sky: { from: '#123a5c', to: '#071b2e', accent: '#7dd3fc' },
} as const

type Theme = keyof typeof THEMES

// ─── Page frame ──────────────────────────────────────────────────────────────

const Page = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.75rem;
  /* Room for the action bar fixed at the bottom. */
  padding: 0.5rem 0 7rem;

  @media (min-width: 769px) {
    padding-right: 1rem;
  }
`

const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  width: 100%;
  max-width: 26rem;
`

const Back = styled.span`
  min-width: 0;

  a {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    color: inherit;
    font-weight: 600;
    text-decoration: none;
    opacity: 0.75;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  a:hover,
  a:focus-visible {
    opacity: 1;
  }
`

const YearSwitch = styled.nav`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.5rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;

  a,
  span[aria-disabled] {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    color: inherit;
    border: 1px solid light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.12));
  }

  span[aria-disabled] {
    opacity: 0.25;
  }

  a:hover,
  a:focus-visible {
    border-color: var(--brand-border);
  }
`

// ─── The story card ──────────────────────────────────────────────────────────

const Story = styled.section<{ $theme: Theme }>`
  display: flex;
  flex-direction: column;
  width: min(26rem, 100%);
  aspect-ratio: 9 / 16;
  padding: 1.75rem 1.75rem 1.5rem;
  border-radius: 1.5rem;
  color: #fff;
  ${({ $theme }) => {
    const { from, to, accent } = THEMES[$theme]
    return css`
      --accent: ${accent};
      background:
        radial-gradient(
          90% 60% at 100% 0%,
          color-mix(in srgb, ${accent} 22%, transparent),
          transparent 70%
        ),
        linear-gradient(160deg, ${from}, ${to});
    `
  }}
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35);

  /* The site's theme colours text elements directly; on these cards the
     text is always light. */
  && :is(span, p, strong, small, h2, a, dt, dd, b) {
    color: inherit;
  }

  @media (max-width: 480px) {
    padding: 1.5rem 1.35rem 1.25rem;
  }
`

const StoryTop = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  opacity: 0.6;
`

const StoryBody = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.9rem;
  min-height: 0;
`

const Eyebrow = styled.span`
  /* Beats the card's "text is light" rule. */
  &&& {
    color: var(--accent);
  }
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
`

const Big = styled.strong<{ $size?: 'huge' | 'large' }>`
  display: block;
  font-size: ${({ $size }) =>
    $size === 'large'
      ? 'clamp(2.4rem, 10vw, 3.2rem)'
      : 'clamp(4.5rem, 20vw, 6rem)'};
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
`

const Unit = styled.span`
  font-size: 1.35rem;
  font-weight: 700;
  line-height: 1.25;
`

const Line = styled.p`
  margin: 0;
  font-size: 1rem;
  line-height: 1.5;
  opacity: 0.8;
`

const StoryFoot = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.9rem;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 0.75rem;
  opacity: 0.6;
`

// The way into a card's games. Kept quiet: the card is the point, and
// left out of the saved image.
const GoTo = styled.span.attrs({ 'data-capture': 'skip' } as Record<
  string,
  string
>)`
  a {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    width: fit-content;
    padding: 0.4rem 0.85rem;
    border-radius: 999px;
    font-size: 0.85rem;
    font-weight: 700;
    text-decoration: none;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.18);
    transition: background 0.15s;
  }

  a:hover,
  a:focus-visible {
    background: rgba(255, 255, 255, 0.18);
    outline: none;
  }
`

// A card and its save button: beside it on wide screens, under it on
// phones. Outside the card, so it isn't in the picture.
const Frame = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
  width: min(26rem, 100%);

  @media (min-width: 769px) {
    & > button {
      position: absolute;
      top: 0;
      left: calc(100% + 0.75rem);
    }
  }
`

const SaveButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-width: 2.5rem;
  height: 2.5rem;
  padding: 0 0.75rem;
  border-radius: 999px;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 700;
  color: inherit;
  background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.06));
  border: 1px solid light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.14));

  &:hover:not(:disabled),
  &:focus-visible {
    border-color: var(--brand-border);
  }

  &:disabled {
    cursor: progress;
    opacity: 0.6;
  }

  @media (min-width: 769px) {
    padding: 0;
    width: 2.5rem;

    span {
      display: none;
    }
  }
`

// ─── Card contents ───────────────────────────────────────────────────────────

const ResultBar = styled.div`
  display: flex;
  height: 0.7rem;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
`

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.25rem;
  font-size: 0.95rem;
  font-variant-numeric: tabular-nums;

  span {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  i {
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
  }

  b {
    font-weight: 800;
  }
`

const Pairs = styled.dl`
  display: grid;
  gap: 0.85rem;
  margin: 0.5rem 0 0;

  div {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
    padding-top: 0.85rem;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }

  dt {
    font-size: 0.9rem;
    opacity: 0.7;
  }

  dd {
    margin: 0;
    font-weight: 800;
    font-size: 1.05rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
`

const SummaryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.1rem 1rem;

  div {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  small {
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.6;
  }

  strong {
    font-size: 1.6rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
`

// ─── Action bar ──────────────────────────────────────────────────────────────

const Actions = styled.div`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.9rem 0.75rem calc(0.9rem + env(safe-area-inset-bottom));
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.55) 40%);
  pointer-events: none;

  & > * {
    pointer-events: auto;
  }

  /* Phones: above the bottom tab bar. */
  @media (max-width: 768px) {
    bottom: 4rem;
  }
`

const actionStyles = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.1rem;
  border-radius: 0.75rem;
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  color: #fff;
  background: rgba(20, 30, 26, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(8px);
  white-space: nowrap;

  /* Phones: three of them side by side, on one line each. */
  @media (max-width: 480px) {
    gap: 0.4rem;
    padding: 0.6rem 0.7rem;
    font-size: 0.85rem;
  }

  &:hover,
  &:focus-visible {
    border-color: var(--brand-border);
  }
`

const ActionButton = styled.button`
  ${actionStyles}

  &:disabled {
    cursor: progress;
    opacity: 0.7;
  }
`

// The one to press: share the summary card.
const PrimaryAction = styled(ActionButton)`
  border-color: transparent;
  background: linear-gradient(135deg, #17785a, #239c78 55%, #2fb58c);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);

  && span {
    color: #fff;
  }
`

const ActionLink = styled.span`
  a {
    ${actionStyles}
  }

  && a {
    color: #fff;
  }
`

// After the last card, while people are still pleased: an easy way to say
// what they think. On the page, not on a card, so it isn't in a saved image.
const Feedback = styled.p`
  margin: 0;
  width: min(26rem, 100%);
  text-align: center;
  font-size: 0.95rem;
  line-height: 1.5;
  opacity: 0.85;

  && a {
    font-weight: 700;
    text-decoration: none;
    color: light-dark(var(--brand), var(--brand-soft));
  }

  && a:hover,
  && a:focus-visible {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

const Waiting = styled(Story)`
  justify-content: center;
`

const Progress = styled.div`
  height: 0.4rem;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);

  span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.3s ease;
  }
`

// ─── Helpers ─────────────────────────────────────────────────────────────────

const keyDate = (key: string) => dayjs(key.replaceAll('.', '-'))

const plural = (count: number, word: string) =>
  `${count.toLocaleString()} ${count === 1 ? word : `${word}s`}`

function hourRange(hour: number) {
  const from = dayjs().hour(hour)
  const to = from.add(1, 'hour')
  return from.format('A') === to.format('A')
    ? `${from.format('h')}–${to.format('h A')}`
    : `${from.format('h A')}–${to.format('h A')}`
}

// What a card's save button is doing.
type SaveState = 'idle' | 'saving' | 'done' | 'failed'

const SAVE_LABELS: Record<SaveState, string> = {
  idle: 'Save image',
  saving: 'Saving…',
  done: 'Saved',
  failed: "Couldn't save",
}

// Saves (or shares) a card as an image, and reports how it went.
function useSaveCard() {
  const [state, setState] = useState<SaveState>('idle')

  async function save(
    card: HTMLElement | null,
    fileName: string,
    title: string,
  ) {
    if (!card || state === 'saving') return
    setState('saving')
    try {
      await shareOrDownload(await cardImage(card), fileName, title)
      setState('done')
    } catch (error) {
      console.error(error)
      setState('failed')
    }
    setTimeout(() => setState('idle'), 2000)
  }

  return { state, save }
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function StoryCard({
  theme,
  label,
  handle,
  dataNote,
  yearTitle,
  year,
  summary = false,
  children,
}: {
  theme: Theme
  label: string
  handle: string
  dataNote: string
  yearTitle: string
  year: number
  // The card the action bar's "Share image" shares.
  summary?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const { state, save } = useSaveCard()
  const fileName = `${slug(handle)}-${year}-${slug(label) || 'recap'}.png`

  return (
    <Frame>
      <Story
        ref={ref}
        $theme={theme}
        aria-label={label}
        data-recap-summary={summary || undefined}
      >
        <StoryTop>
          <span>Chess Stats</span>
          <span>{yearTitle}</span>
        </StoryTop>
        <StoryBody>{children}</StoryBody>
        <StoryFoot>
          <span>
            @{handle} · {dataNote}
          </span>
          <span>{window.location.host}</span>
        </StoryFoot>
      </Story>
      <SaveButton
        type="button"
        aria-label={`${SAVE_LABELS[state]}: ${label}`}
        title={SAVE_LABELS[state]}
        disabled={state === 'saving'}
        onClick={() =>
          void save(ref.current, fileName, `${label} · ${yearTitle}`)
        }
      >
        {state === 'done' ? (
          <TbCheck size={18} aria-hidden />
        ) : (
          <TbDownload size={18} aria-hidden />
        )}
        <span>{SAVE_LABELS[state]}</span>
      </SaveButton>
    </Frame>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function Recap() {
  const { username } = useParams({ from: '/recap/$username' })
  const search = useSearch({ from: '/recap/$username' })
  const platform = usePlatform()
  const profile = useProfile(username, platform)
  const archive = useArchiveMonths(username, platform)
  const [copied, setCopied] = useState(false)
  const shareSummary = useSaveCard()
  const { mutate: saveProfile } = useUpsertChessUser()

  // Count recap visitors in chess_profile like profile visitors, once
  // per player (the row is keyed by platform and player id).
  useEffect(() => {
    if (profile.data) saveProfile(profile.data)
  }, [profile.data?.platform, profile.data?.playerId])

  // The action bar floats over the bottom of the page: leave room under
  // the footer for it, so the footer isn't covered.
  useEffect(() => {
    document.body.classList.add('recap-actions-shown')
    return () => document.body.classList.remove('recap-actions-shown')
  }, [])

  const thisYear = dayjs().year()
  const joined = profile.data?.joined ? dayjs.unix(profile.data.joined) : null
  const requested = Number(search.year)
  const year =
    Number.isInteger(requested) && requested > 2000 && requested <= thisYear
      ? requested
      : recapYear()

  const months =
    profile.isPending || (platform === 'chess.com' && !archive)
      ? null
      : monthsToLoad(year, joined, archive)
  const activity = useYearActivity(username, platform, year, months ?? [])

  if (profile.isPending) return <Spinner />
  if (profile.error) return <PageError error={profile.error} />

  const soFar = year === thisYear
  const yearTitle = soFar ? `${year} so far` : `${year} in review`
  const done =
    months !== null && activity.loaded + activity.failed >= activity.total
  const facts = recapFacts(activity.games, year)
  const firstYear = joined?.year() ?? 2007
  const name = profile.data?.name || profile.data?.username || username
  const handle = profile.data?.username || username
  const dataNote = soFar ? `to ${dayjs().format('D MMM')}` : 'all year'

  async function copyLink() {
    const url = new URL(window.location.href)
    url.searchParams.set('ref', 'recap')
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard (an insecure page, say): nothing to do.
    }
  }

  const yearLink = (to: number, label: string, children: ReactNode) => (
    <Link
      to="/recap/$username"
      params={{ username }}
      search={{ year: String(to), ...platformSearch(platform) }}
      aria-label={label}
    >
      {children}
    </Link>
  )

  return (
    <Page>
      <TopBar>
        <Back>
          <Link
            to="/profile/$username"
            params={{ username }}
            search={platformSearch(platform)}
          >
            <FaArrowLeft size={13} aria-hidden />
            {name}
          </Link>
        </Back>
        <YearSwitch aria-label="Year">
          {year > firstYear ? (
            yearLink(year - 1, 'Previous year', <FaChevronLeft size={11} />)
          ) : (
            <span aria-disabled>
              <FaChevronLeft size={11} />
            </span>
          )}
          {year}
          {year < thisYear ? (
            yearLink(year + 1, 'Next year', <FaChevronRight size={11} />)
          ) : (
            <span aria-disabled>
              <FaChevronRight size={11} />
            </span>
          )}
        </YearSwitch>
      </TopBar>

      {!done ? (
        <Waiting $theme="green" aria-busy>
          <StoryBody>
            <Eyebrow>Rewinding {year}</Eyebrow>
            <Unit>Gathering {name}'s games…</Unit>
            {months !== null && activity.total > 0 && (
              <>
                <Progress aria-hidden>
                  <span
                    style={{
                      width: `${(activity.loaded / activity.total) * 100}%`,
                    }}
                  />
                </Progress>
                <Line>
                  {activity.loaded} of {plural(activity.total, 'month')}
                </Line>
              </>
            )}
          </StoryBody>
        </Waiting>
      ) : facts.totals.games === 0 ? (
        <StoryCard
          theme="green"
          label={`${name}'s ${yearTitle}`}
          handle={handle}
          dataNote={dataNote}
          yearTitle={yearTitle}
          year={year}
        >
          <Eyebrow>{yearTitle}</Eyebrow>
          <Unit>No games in {year}.</Unit>
        </StoryCard>
      ) : (
        <Cards
          username={username}
          platform={platform}
          year={year}
          yearTitle={yearTitle}
          name={name}
          handle={handle}
          dataNote={dataNote}
          facts={facts}
          days={activity.days}
          failed={activity.failed}
        />
      )}

      {done && facts.totals.games > 0 && (
        <Feedback>
          Enjoyed your recap?{' '}
          <a href={contactHref(`Chess Stats ${year} recap feedback`)}>
            Tell me what you think →
          </a>
        </Feedback>
      )}

      <Actions>
        {done && facts.totals.games > 0 && (
          <PrimaryAction
            type="button"
            disabled={shareSummary.state === 'saving'}
            onClick={() =>
              void shareSummary.save(
                document.querySelector<HTMLElement>('[data-recap-summary]'),
                `${slug(handle)}-${year}-recap.png`,
                `${name}'s ${yearTitle} · Chess Stats`,
              )
            }
          >
            <TbShare size={16} aria-hidden />
            <span>
              {shareSummary.state === 'idle'
                ? 'Share image'
                : SAVE_LABELS[shareSummary.state]}
            </span>
          </PrimaryAction>
        )}
        <ActionButton type="button" onClick={copyLink}>
          <FaLink size={14} aria-hidden />
          {copied ? 'Link copied' : 'Copy link'}
        </ActionButton>
        <ActionLink>
          <Link
            to="/profile/$username"
            params={{ username }}
            search={platformSearch(platform)}
          >
            <TbChartLine size={16} aria-hidden />
            Full stats
          </Link>
        </ActionLink>
      </Actions>
    </Page>
  )
}

function Cards({
  username,
  platform,
  year,
  yearTitle,
  name,
  handle,
  dataNote,
  facts,
  days,
  failed,
}: {
  username: string
  platform: Platform
  year: number
  yearTitle: string
  name: string
  handle: string
  dataNote: string
  facts: RecapFacts
  days: DayActivity
  failed: number
}) {
  const { totals } = facts
  const controls = getTimeControls(platform)
  const control = (timeClass: string) =>
    controls.find((entry) => entry.timeClass === timeClass)
  const share = (count: number) => `${(count / totals.games) * 100}%`
  const winRate = Math.round((totals.win / totals.games) * 100)
  const main = facts.mainTimeClass && control(facts.mainTimeClass.timeClass)
  const journey =
    facts.ratings.find(
      (entry) => entry.timeClass === facts.mainTimeClass?.timeClass,
    ) ?? facts.ratings.at(0)
  const busiest = facts.busiestDay
  const busiestCounts = busiest ? countsFor(days.get(busiest.key), null) : null
  const first = name.split(' ')[0]
  const card = { handle, dataNote, yearTitle, year }

  const dayLink = (key: string, label: string) => {
    const [y, m, d] = key.split('.')
    return (
      <GoTo>
        <Link
          to="/games/$username"
          params={{ username }}
          search={{ year: y, month: m, day: d, ...platformSearch(platform) }}
        >
          {label} →
        </Link>
      </GoTo>
    )
  }

  return (
    <>
      {/* The year */}
      <StoryCard theme="green" label={`${name}'s ${yearTitle}`} {...card}>
        <Eyebrow>{yearTitle}</Eyebrow>
        <Big $size="large">{first}'s year in chess</Big>
        <Line>
          {plural(totals.games, 'game')} across{' '}
          {plural(facts.daysPlayed, 'day')}
          {main ? `, mostly ${main.label.toLowerCase()}` : ''}. Here's how it
          went.
        </Line>
        {failed > 0 && (
          <Line>
            ({plural(failed, 'month')} couldn't be loaded, so some numbers may
            be low.)
          </Line>
        )}
      </StoryCard>

      {/* Results */}
      <StoryCard theme="teal" label="Results" {...card}>
        <Eyebrow>Results</Eyebrow>
        <Big>{winRate}%</Big>
        <Unit>of {plural(totals.games, 'game')} won</Unit>
        <ResultBar aria-hidden>
          <span
            style={{ width: share(totals.win), background: RESULT_COLORS.win }}
          />
          <span
            style={{
              width: share(totals.draw),
              background: RESULT_COLORS.draw,
            }}
          />
          <span
            style={{
              width: share(totals.loss),
              background: RESULT_COLORS.loss,
            }}
          />
        </ResultBar>
        <Legend>
          <span>
            <i style={{ background: RESULT_COLORS.win }} />
            Won <b>{totals.win.toLocaleString()}</b>
          </span>
          <span>
            <i style={{ background: RESULT_COLORS.draw }} />
            Drawn <b>{totals.draw.toLocaleString()}</b>
          </span>
          <span>
            <i style={{ background: RESULT_COLORS.loss }} />
            Lost <b>{totals.loss.toLocaleString()}</b>
          </span>
        </Legend>
      </StoryCard>

      {/* Biggest day */}
      {busiest && busiestCounts && (
        <StoryCard theme="indigo" label="Biggest day" {...card}>
          <Eyebrow>Biggest day</Eyebrow>
          <Big>{busiest.games}</Big>
          <Unit>games on {keyDate(busiest.key).format('dddd D MMMM')}</Unit>
          <Line>
            {busiestCounts.win} won, {busiestCounts.draw} drawn,{' '}
            {busiestCounts.loss} lost.
          </Line>
          {dayLink(busiest.key, 'See that day')}
        </StoryCard>
      )}

      {/* Longest run */}
      {facts.longestRun && (
        <StoryCard theme="plum" label="Longest run" {...card}>
          <Eyebrow>Longest run</Eyebrow>
          <Big>{facts.longestRun.days}</Big>
          <Unit>
            {facts.longestRun.days === 1 ? 'day' : 'days in a row'} at the board
          </Unit>
          <Line>
            {facts.longestRun.days === 1
              ? keyDate(facts.longestRun.from).format('D MMMM')
              : `From ${keyDate(facts.longestRun.from).format('D MMMM')} to ${keyDate(facts.longestRun.to).format('D MMMM')}, without missing a day.`}
          </Line>
          {dayLink(facts.longestRun.from, 'Where it started')}
        </StoryCard>
      )}

      {/* Rhythm */}
      {facts.favouriteWeekday && (
        <StoryCard theme="amber" label="Rhythm" {...card}>
          <Eyebrow>Rhythm</Eyebrow>
          <Big $size="large">{WEEKDAYS[facts.favouriteWeekday.weekday]}s</Big>
          <Unit>are for chess</Unit>
          <Pairs>
            {facts.favouriteHour && (
              <div>
                <dt>Favourite hour (your time zone)</dt>
                <dd>{hourRange(facts.favouriteHour.hour)}</dd>
              </div>
            )}
            {facts.busiestMonth && (
              <div>
                <dt>Busiest month</dt>
                <dd>
                  {dayjs(
                    new Date(year, Number(facts.busiestMonth.month) - 1),
                  ).format('MMMM')}{' '}
                  · {facts.busiestMonth.games.toLocaleString()}
                </dd>
              </div>
            )}
            <div>
              <dt>Days at the board</dt>
              <dd>
                {facts.daysPlayed} of {facts.daysSoFar}
              </dd>
            </div>
          </Pairs>
        </StoryCard>
      )}

      {/* Rating journey */}
      {journey && (
        <StoryCard theme="sky" label="Rating journey" {...card}>
          <Eyebrow>Rating journey</Eyebrow>
          <Big>
            {journey.end - journey.start >= 0 ? '+' : '−'}
            {Math.abs(journey.end - journey.start)}
          </Big>
          <Unit>
            in {control(journey.timeClass)?.label ?? journey.timeClass}
          </Unit>
          <Line>
            {journey.start} → {journey.end}, peaking at {journey.peak} on{' '}
            {keyDate(journey.peakGame.gameEndDate).format('D MMMM')}.
          </Line>
          {facts.ratings.length > 1 && (
            <Pairs>
              {facts.ratings
                .filter((entry) => entry !== journey)
                .slice(0, 2)
                .map((entry) => (
                  <div key={entry.timeClass}>
                    <dt>
                      {control(entry.timeClass)?.label ?? entry.timeClass}
                    </dt>
                    <dd>
                      {entry.start} → {entry.end}
                    </dd>
                  </div>
                ))}
            </Pairs>
          )}
          <GoTo>
            <Link
              to="/games/$username"
              params={{ username }}
              search={gameSearch(journey.peakGame, platform)}
            >
              Replay the peak game →
            </Link>
          </GoTo>
        </StoryCard>
      )}

      {/* Summary */}
      <StoryCard
        theme="green"
        label={`${name}'s ${yearTitle} in short`}
        summary
        {...card}
      >
        <Eyebrow>{yearTitle}</Eyebrow>
        <Big $size="large">{name}</Big>
        <SummaryGrid>
          <div>
            <small>Games</small>
            <strong>{totals.games.toLocaleString()}</strong>
          </div>
          <div>
            <small>Won</small>
            <strong>{winRate}%</strong>
          </div>
          <div>
            <small>Days played</small>
            <strong>{facts.daysPlayed}</strong>
          </div>
          {busiest && (
            <div>
              <small>Most in a day</small>
              <strong>{plural(busiest.games, 'game')}</strong>
            </div>
          )}
          {facts.longestRun && (
            <div>
              <small>Longest run</small>
              <strong>{plural(facts.longestRun.days, 'day')}</strong>
            </div>
          )}
          {journey && (
            <div>
              <small>
                Peak {control(journey.timeClass)?.label.toLowerCase()}
              </small>
              <strong>{journey.peak}</strong>
            </div>
          )}
        </SummaryGrid>
      </StoryCard>
    </>
  )
}

export default Recap
