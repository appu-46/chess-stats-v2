// Games already analysed, so reopening one shows it at once and the lists
// can mark it. Kept in the visitor's own browser, by the game's moves as the
// site gave them; where it won't store anything, until the page is reloaded.
import { reportGame } from './engineAnalysis'
import type { Evaluation, Side, SideReport } from './engineAnalysis'
import type { Replay } from './gameReplay'

export type GameReport = Record<Side, SideReport>

// Each game's report, all in one entry, as the lists want them together...
const REPORTS_KEY = 'analysed-games'
// ...and the evaluations, much bigger, in an entry for each game.
const evaluationsKey = (id: string) => `analysed-game:${id}`
// A game takes about 5 KB, and browsers give a site 5 MB.
const MAX_KEPT = 200
// Moves kept of the engine's lines: more than are ever shown.
const LINE_MOVES = 8

// Also what's known when nothing can be stored. Oldest first.
let reports: Record<string, GameReport> | null = null
const evaluated = new Map<string, Array<Evaluation>>()
const listeners = new Set<() => void>()

// A short name for a game (the moves run to several KB with their clocks):
// 53 bits of hash, after the cyrb53 function.
function idOf(moves: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < moves.length; i++) {
    const code = moves.charCodeAt(i)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a =
    Math.imul(a ^ (a >>> 16), 2246822507) ^
    Math.imul(b ^ (b >>> 13), 3266489909)
  b =
    Math.imul(b ^ (b >>> 16), 2246822507) ^
    Math.imul(a ^ (a >>> 13), 3266489909)
  // The letter keeps objects from sorting an all-digit name first.
  return `g${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`
}

function readStored(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function readReports(): Record<string, GameReport> {
  const stored = readStored(REPORTS_KEY)
  return stored && typeof stored === 'object'
    ? (stored as Record<string, GameReport>)
    : {}
}

function tellAll() {
  listeners.forEach((listener) => listener())
}

export function keepAnalysis(
  moves: string,
  replay: Replay,
  evaluations: Array<Evaluation>,
) {
  const id = idOf(moves)
  // Read again: another tab may have added some.
  const { [id]: _, ...others } = { ...reports, ...readReports() }
  const kept = { ...others, [id]: reportGame(replay.moves, evaluations) }
  evaluated.set(id, evaluations)
  const extra = Object.keys(kept).slice(0, -MAX_KEPT)
  for (const old of extra) {
    delete kept[old]
    evaluated.delete(old)
  }
  reports = kept

  try {
    for (const old of extra) localStorage.removeItem(evaluationsKey(old))
    localStorage.setItem(
      evaluationsKey(id),
      JSON.stringify(
        evaluations.map((evaluation) => ({
          ...evaluation,
          line: evaluation.line.slice(0, LINE_MOVES),
        })),
      ),
    )
    localStorage.setItem(REPORTS_KEY, JSON.stringify(kept))
  } catch {
    // Full or not allowed: it's still known until the page is reloaded.
  }
  tellAll()
}

// `positions`: how many the game has, its start included.
export function keptEvaluations(
  moves: string,
  positions: number,
): Array<Evaluation> | undefined {
  const id = idOf(moves)
  const known = evaluated.get(id)
  if (known) return known
  const stored = readStored(evaluationsKey(id))
  if (!Array.isArray(stored) || stored.length !== positions) return undefined
  evaluated.set(id, stored)
  return stored
}

export function keptReport(moves: string): GameReport | undefined {
  reports ??= readReports()
  return reports[idOf(moves)]
}

function onStorage(event: StorageEvent) {
  if (event.key !== REPORTS_KEY) return
  reports = readReports()
  tellAll()
}

// Calls back whenever a game has been analysed, in another tab too; returns
// how to stop.
export function onAnalysed(listener: () => void) {
  // Adding the same one again does nothing.
  window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}
