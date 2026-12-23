// Filters for the Games page: result, opponent, opening and time control.
// They live in the URL, so a recap card (or anyone) can link to "every
// 2026 game against X" and the link can be shared.
import type { TransformedGame } from './transformGame'

export type ResultFilter = 'win' | 'loss' | 'draw'

export type GameFilters = {
  result?: ResultFilter
  opponent?: string
  // An opening family ("Sicilian Defense"), not one variation, so the
  // count matches what the recap and opening stats call that opening.
  opening?: string
  // The site's time class: bullet, blitz, rapid, daily (or classical,
  // correspondence on Lichess).
  tc?: string
}

export type FilterKind = keyof GameFilters

// The filters besides the result: only these widen the page from one day
// to a whole year (the result alone isn't worth a year of downloads).
export const LIST_FILTERS = ['opponent', 'opening', 'tc'] as const

type FilterGame = Pick<
  TransformedGame,
  | 'whitePlayer'
  | 'blackPlayer'
  | 'resultForPlayer'
  | 'openingFamily'
  | 'time_class'
>

export function opponentOf(game: FilterGame, username: string) {
  return game.whitePlayer.toLowerCase() === username.toLowerCase()
    ? game.blackPlayer
    : game.whitePlayer
}

// The value a game has for one kind of filter.
function valueOf(game: FilterGame, kind: FilterKind, username: string) {
  switch (kind) {
    case 'result':
      return game.resultForPlayer
    case 'opponent':
      return opponentOf(game, username)
    case 'opening':
      return game.openingFamily
    case 'tc':
      return game.time_class
  }
}

// In the order of the table's columns.
export const FILTER_KINDS: Array<FilterKind> = [
  'result',
  'opponent',
  'opening',
  'tc',
]

// Whether the game passes every set filter, leaving out `skip`: a menu's
// options are counted against the other filters, so picking from it never
// leads to an empty list.
export function matchesFilters(
  game: FilterGame,
  filters: GameFilters,
  username: string,
  skip?: FilterKind,
) {
  return FILTER_KINDS.every((kind) => {
    const wanted = filters[kind]
    if (!wanted || kind === skip) return true
    const value = valueOf(game, kind, username)
    // Usernames differ only in case between the URL and the game.
    return kind === 'opponent'
      ? value?.toLowerCase() === wanted.toLowerCase()
      : value === wanted
  })
}

export type FilterOption = { value: string; count: number }

// The values a filter can take among the games that pass the others, most
// games first.
export function filterOptions(
  games: Array<FilterGame>,
  filters: GameFilters,
  username: string,
  kind: FilterKind,
): Array<FilterOption> {
  const counts = new Map<string, number>()
  for (const game of games) {
    if (!matchesFilters(game, filters, username, kind)) continue
    const value = valueOf(game, kind, username)
    if (!value) continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
}

export function hasListFilter(filters: GameFilters) {
  return LIST_FILTERS.some((kind) => Boolean(filters[kind]))
}

// The filters out of a search object, dropping anything unset.
export function pickFilters(search: GameFilters): GameFilters {
  const picked: GameFilters = {}
  for (const kind of FILTER_KINDS) {
    const value = search[kind]
    if (value) (picked as Record<string, string>)[kind] = value
  }
  return picked
}

const RESULTS: Array<string> = ['win', 'loss', 'draw']

export function parseResult(value: unknown): ResultFilter | undefined {
  return typeof value === 'string' && RESULTS.includes(value)
    ? (value as ResultFilter)
    : undefined
}
