// A player's finished Chess.com tournaments, read from what the site gives:
// an address, a place and a score. There are no names or dates in it, but
// the addresses hold the name, and for most live events the day too. Arenas
// aren't included.

export interface ChessComTournament {
  url: string
  wins: number
  losses: number
  draws: number
  placement?: number
  status: string
  total_players: number
}

export interface Tournament {
  url: string
  name: string
  // Midnight that day, on the visitor's clock; null when it isn't known.
  day: Date | null
  place: number
  players: number
  wins: number
  draws: number
  losses: number
  withdrew: boolean
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]
const DAY_RE = new RegExp(`-(${MONTHS.join('|')})-(\\d{1,2})-(20\\d\\d)$`)

const SMALL_WORDS = new Set(['a', 'and', 'for', 'in', 'of', 'on', 'the', 'vs'])
const SPELLINGS: Record<string, string> = {
  chesscom: 'Chess.com',
  scc: 'SCC',
  u: 'U',
}

function nameOf(slug: string): string {
  const words = slug
    .split('---')
    .map((part) =>
      part
        .split('-')
        .filter(Boolean)
        .map(
          (word) =>
            SPELLINGS[word] ??
            (SMALL_WORDS.has(word)
              ? word
              : word.charAt(0).toUpperCase() + word.slice(1)),
        )
        .join(' '),
    )
    .filter(Boolean)
    .join(' – ')
  return (
    (words.charAt(0).toUpperCase() + words.slice(1))
      // "First 3 0 Thursday": the time control. "1801 2000": the ratings.
      // Only the usual controls: "32 7 Rds" is something else.
      .replace(/\b(1|2|3|5|10|15) (0|1|2|3|5) (?=[A-Z])/g, '$1+$2 ')
      .replace(/\b(\d{3,4}) (\d{4})$/, '$1–$2')
  )
}

export function readTournament(raw: ChessComTournament): Tournament | null {
  const slug = raw.url.split('/').pop() ?? ''
  if (!raw.placement || !slug) return null
  // Live events end in a number of the site's own.
  const plain = raw.url.includes('/live/') ? slug.replace(/-\d{5,}$/, '') : slug
  const date = plain.match(DAY_RE)
  return {
    url: raw.url,
    name: nameOf(plain.replace(DAY_RE, '')),
    day: date
      ? new Date(Number(date[3]), MONTHS.indexOf(date[1]), Number(date[2]))
      : null,
    place: raw.placement,
    players: raw.total_players,
    wins: raw.wins,
    draws: raw.draws,
    losses: raw.losses,
    withdrew: raw.status === 'withdrew',
  }
}

const time = ({ day }: Tournament) => day?.getTime() ?? 0

export interface TournamentRecord {
  played: number
  won: number
  // First to third, the wins included.
  podiums: number
  // Of the points there were to win, 0-100.
  score: number
  // Newest first; only the ones whose day is known.
  latest: Array<Tournament>
  // Highest places first, and among those the biggest fields.
  best: Array<Tournament>
}

// null for a player who hasn't finished any.
export function tournamentRecord(
  raw: Array<ChessComTournament>,
): TournamentRecord | null {
  const all = raw.flatMap((entry) => readTournament(entry) ?? [])
  if (all.length === 0) return null
  let points = 0
  let games = 0
  for (const { wins, draws, losses } of all) {
    points += wins + draws / 2
    games += wins + draws + losses
  }
  return {
    played: all.length,
    won: all.filter(({ place }) => place === 1).length,
    podiums: all.filter(({ place }) => place <= 3).length,
    score: games ? (points / games) * 100 : 0,
    latest: all.filter(({ day }) => day).sort((a, b) => time(b) - time(a)),
    best: [...all].sort(
      (a, b) => a.place - b.place || b.players - a.players || time(b) - time(a),
    ),
  }
}

// 1st, 2nd, 3rd, 4th... 11th, 12th, 13th... 21st.
export function ordinal(value: number): string {
  const tens = value % 100
  const ending =
    tens >= 11 && tens <= 13
      ? 'th'
      : (['th', 'st', 'nd', 'rd'][value % 10] ?? 'th')
  return `${value.toLocaleString('en-IN')}${ending}`
}
