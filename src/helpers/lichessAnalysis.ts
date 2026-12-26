// Hands a game to Lichess for its free computer analysis, which goes deeper
// than the engine here (services/engine.ts). It opens there at the move being
// looked at. Lichess games are opened directly. Any other game is imported
// with Lichess's import API, which needs no account. Lichess then shows
// the game with its analysis board and a button that requests the full
// server analysis. If an import fails (Lichess limits how many a visitor
// may import), the moves open on Lichess's analysis board instead, where
// its in-browser engine still works.

const LICHESS = 'https://lichess.org'

// Remembers which games were already imported, so a second click opens the
// same Lichess game rather than importing a copy.
const IMPORTS_KEY = 'lichess-imports'
const MAX_REMEMBERED = 100

export type BoardSide = 'white' | 'black'

// Lichess pages whose addresses look like a game's (eight letters).
const NOT_GAMES = new Set([
  'analysis',
  'training',
  'practice',
  'tutorial',
  'streamer',
  'settings',
  'features',
  'insights',
  'timeline',
])

// A Lichess game's id from its address: "https://lichess.org/AbCd1234",
// with "/black" or a player suffix ("AbCd1234wXyZ") after it. null for any
// other address.
export function lichessGameId(url: string): string | null {
  const match = url
    .trim()
    .match(
      /^https?:\/\/(?:www\.)?lichess\.org\/([a-zA-Z0-9]{8})(?:[a-zA-Z0-9]{4})?(?:\/(?:white|black))?\/?(?:[?#].*)?$/,
    )
  return match && !NOT_GAMES.has(match[1].toLowerCase()) ? match[1] : null
}

// A Lichess game opened from `side`, at `ply` half-moves in (0 is the
// start).
export function lichessGameUrl(id: string, side: BoardSide, ply: number) {
  return `${LICHESS}/${id}${side === 'black' ? '/black' : ''}#${ply}`
}

// Lichess's analysis board with these moves (SAN, in order) played. Used
// when an import fails: it keeps the moves but not the players' names.
export function lichessBoardUrl(
  sans: Array<string>,
  side: BoardSide,
  ply: number,
) {
  const movetext = sans
    .map((san, index) => (index % 2 === 0 ? `${index / 2 + 1}.${san}` : san))
    .join('_')
  const color = side === 'black' ? '?color=black' : ''
  return `${LICHESS}/analysis/pgn/${encodeURIComponent(movetext)}${color}#${ply}`
}

// Imports a PGN into Lichess and returns the new game's id.
export async function importToLichess(pgn: string): Promise<string> {
  const response = await fetch(`${LICHESS}/api/import`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: new URLSearchParams({ pgn }),
  })
  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? 'Lichess has had too many imports from here for now.'
        : `Lichess couldn't import the game (${response.status}).`,
    )
  }
  const data = (await response.json()) as { id?: string }
  if (!data.id) throw new Error("Lichess didn't return the imported game.")
  return data.id
}

// A short fingerprint of a PGN, to remember its import by. FNV-1a: not
// for security, just to keep the stored keys small.
export function pgnKey(pgn: string): string {
  let hash = 0x811c9dc5
  const text = pgn.trim()
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return `${(hash >>> 0).toString(36)}-${text.length.toString(36)}`
}

function readImports(): Record<string, string> {
  try {
    const stored = JSON.parse(localStorage.getItem(IMPORTS_KEY) ?? '{}')
    return stored && typeof stored === 'object' ? stored : {}
  } catch {
    return {}
  }
}

// The Lichess id this PGN was imported as earlier, if it was.
export function rememberedImport(pgn: string): string | null {
  return readImports()[pgnKey(pgn)] ?? null
}

export function rememberImport(pgn: string, id: string) {
  const imports = readImports()
  delete imports[pgnKey(pgn)]
  imports[pgnKey(pgn)] = id
  // Objects keep insertion order, so the oldest go first.
  const entries = Object.entries(imports).slice(-MAX_REMEMBERED)
  try {
    localStorage.setItem(
      IMPORTS_KEY,
      JSON.stringify(Object.fromEntries(entries)),
    )
  } catch {
    // Private mode etc.: the next click imports again, which still works.
  }
}
