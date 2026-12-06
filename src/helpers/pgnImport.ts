// Reads games pasted or uploaded on the Analyse page: splits a PGN file
// into its games, and turns each into the shape the game viewer takes.
// Only headers and a move count here; the moves themselves are checked by
// chess.js when a game is opened (see gameReplay).
import { lichessGameId } from './lichessAnalysis'
import { parseChessComOpening } from './openings'
import type { PgnHeaders } from './PgnParseLite'
import type { Platform } from './platform'
import type { TransformedGame } from './transformGame'

export interface ImportedGame {
  // The game's own text, as it was given: headers and moves.
  pgn: string
  headers: PgnHeaders
  white: string
  black: string
  // "1-0", "0-1", "1/2-1/2" or "*" (unfinished or unknown).
  result: string
  // "2024.03.15", or null when the PGN doesn't say.
  date: string | null
  event: string | null
  // Full moves, as a game list counts them.
  moveCount: number
}

const HEADER_LINE_RE = /^\s*\[\w+\s+"(?:[^"\\]|\\.)*"\]\s*$/
const HEADER_RE = /\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/g

// Splits text holding any number of games. A new game starts at a header
// line that follows moves. Text with no headers at all (a bare move list)
// is one game.
export function splitPgn(text: string): Array<string> {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')

  const games: Array<string> = []
  let current: Array<string> = []
  let sawMoves = false
  for (const line of lines) {
    const isHeader = HEADER_LINE_RE.test(line)
    if (isHeader && sawMoves) {
      games.push(current.join('\n'))
      current = []
      sawMoves = false
    }
    if (!isHeader && line.trim()) sawMoves = true
    current.push(line)
  }
  games.push(current.join('\n'))

  return games.map((game) => game.trim()).filter((game) => countPlies(game) > 0)
}

export function readHeaders(pgn: string): PgnHeaders {
  const headers: PgnHeaders = {}
  for (const line of pgn.split('\n')) {
    if (!HEADER_LINE_RE.test(line)) continue
    for (const match of line.matchAll(HEADER_RE)) {
      headers[match[1]] = match[2].replace(/\\(["\\])/g, '$1')
    }
  }
  return headers
}

// The moves of the main line, without headers, comments, side lines,
// annotations, move numbers or the result.
function movetext(pgn: string): string {
  let text = pgn
    .split('\n')
    .filter((line) => !HEADER_LINE_RE.test(line))
    .join(' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/;[^\n]*/g, ' ')
  // Side lines nest, so peel them from the inside out.
  let previous = ''
  while (previous !== text) {
    previous = text
    text = text.replace(/\([^()]*\)/g, ' ')
  }
  return text
    .replace(/\$\d+/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ' ')
}

// Half-moves in the main line. Counts tokens, so it doesn't check that the
// moves are legal; chess.js does that when the game is opened.
export function countPlies(pgn: string): number {
  return movetext(pgn)
    .split(/\s+/)
    .filter((token) => /^(?:[a-hKQRBNO]|0-0)/.test(token)).length
}

function known(value: string | undefined): string | null {
  if (!value) return null
  const text = value.trim()
  return text && !/^\?+$/.test(text) && !/^[?.]+$/.test(text) ? text : null
}

export function readGame(pgn: string): ImportedGame {
  const headers = readHeaders(pgn)
  const plies = countPlies(pgn)
  // A date with unknown parts ("2024.??.??") still says something.
  const date = known(headers.UTCDate) ?? known(headers.Date)
  return {
    pgn,
    headers,
    white: known(headers.White) ?? 'White',
    black: known(headers.Black) ?? 'Black',
    result: known(headers.Result) ?? '*',
    date,
    event: known(headers.Event),
    moveCount: Math.ceil(plies / 2),
  }
}

// Every game in the text, in order.
export function readGames(text: string): Array<ImportedGame> {
  return splitPgn(text).map(readGame)
}

// Where the game was played, from its link or "Site" header: the viewer
// then links the players to their pages here.
export function gamePlatform(headers: PgnHeaders): Platform | null {
  // join() writes a missing header as ''.
  const site = [headers.Link, headers.Site].join(' ').toLowerCase()
  if (site.includes('lichess.org')) return 'lichess'
  if (site.includes('chess.com')) return 'chess.com'
  return null
}

// The game's address on the site it came from, when the PGN gives one.
export function gameSourceUrl(headers: PgnHeaders): string {
  for (const value of [headers.Link, headers.Site]) {
    if (value && /^https?:\/\//i.test(value)) return value
  }
  return ''
}

// Lichess writes "Normal" for a game decided on the board, which says
// nothing; the viewer then reads the ending from the final position.
function termination(headers: PgnHeaders): string {
  const text = known(headers.Termination)
  return text && text.toLowerCase() !== 'normal' ? text : ''
}

// The game in the shape the viewer takes. Fields the viewer doesn't use
// (whose game it is, the result for them) get neutral values.
export function toViewerGame(game: ImportedGame): TransformedGame {
  const { headers } = game
  const opening = known(headers.Opening) ?? parseChessComOpening(headers.ECOUrl)
  return {
    BlackElo: known(headers.BlackElo) ?? '',
    WhiteElo: known(headers.WhiteElo) ?? '',
    PlayerELO: '',
    Result: game.result,
    TimeControl: known(headers.TimeControl) ?? '',
    blackPlayer: game.black,
    whitePlayer: game.white,
    date_time: game.date ?? '',
    gameEndDate: game.date ?? '',
    endTime: 0,
    moveCount: game.moveCount,
    resultForPlayer: 'draw',
    time_class: '',
    url: gameSourceUrl(headers),
    Termination: termination(headers),
    opening,
    openingFamily: null,
    eco: known(headers.ECO),
    moves: game.pgn,
    ratingChange: null,
  }
}

// What was pasted, when it is a link rather than a PGN.
export type PastedLink =
  | { kind: 'lichess'; id: string }
  | { kind: 'chess.com' }
  | null

export function pastedLink(text: string): PastedLink {
  const trimmed = text.trim()
  if (/\s/.test(trimmed) || !/^https?:\/\//i.test(trimmed)) return null
  const id = lichessGameId(trimmed)
  if (id) return { kind: 'lichess', id }
  if (/^https?:\/\/(?:www\.)?chess\.com\//i.test(trimmed))
    return { kind: 'chess.com' }
  return null
}

// A Lichess game's PGN, by its id. Lichess allows this from any site.
export async function fetchLichessPgn(id: string): Promise<string> {
  const response = await fetch(
    `https://lichess.org/game/export/${id}?clocks=true&evals=false`,
    { headers: { Accept: 'application/x-chess-pgn' } },
  )
  if (response.status === 404)
    throw new Error('Lichess has no game at that link.')
  if (!response.ok)
    throw new Error(`Lichess didn't send the game (${response.status}).`)
  return response.text()
}
