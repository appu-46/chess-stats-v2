import { beforeEach, expect, it, vi } from 'vitest'
import { reportGame } from './engineAnalysis'
import { buildReplay } from './gameReplay'

const replay = buildReplay('1. e4 e5 2. Nf3 Nc6')
const evaluations = [20, 30, 30, 25, 400].map((cp) => ({
  cp,
  mate: null,
  line: Array.from({ length: 12 }, () => 'e2e4'),
}))

let stored: Map<string, string>
let full: boolean
const events = new EventTarget()

// As after a reload: only what was stored is left.
async function reload() {
  vi.resetModules()
  return import('./analysedGames')
}

beforeEach(() => {
  stored = new Map()
  full = false
  vi.stubGlobal('window', events)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error('QuotaExceededError')
      stored.set(key, value)
    },
    removeItem: (key: string) => stored.delete(key),
  })
})

it('keeps a game over a reload, and says when one is added', async () => {
  const games = await reload()
  const listener = vi.fn()
  const stop = games.onAnalysed(listener)
  expect(games.keptReport('a')).toBeUndefined()
  games.keepAnalysis('a', replay, evaluations)
  expect(listener).toHaveBeenCalledTimes(1)
  stop()

  const later = await reload()
  expect(later.keptReport('a')).toEqual(reportGame(replay.moves, evaluations))
  expect(later.keptReport('b')).toBeUndefined()
  const kept = later.keptEvaluations('a', 5)
  expect(kept?.map(({ cp }) => cp)).toEqual([20, 30, 30, 25, 400])
  expect(kept?.[0].line).toHaveLength(8)
})

it("doesn't trust stored evaluations that don't fit the game", async () => {
  ;(await reload()).keepAnalysis('a', replay, evaluations)
  expect((await reload()).keptEvaluations('a', 9)).toBeUndefined()
  for (const key of stored.keys()) stored.set(key, '{oops')
  const games = await reload()
  expect(games.keptEvaluations('a', 5)).toBeUndefined()
  expect(games.keptReport('a')).toBeUndefined()
})

it('lets go of the oldest past two hundred', async () => {
  const games = await reload()
  for (let i = 0; i <= 200; i++)
    games.keepAnalysis(`game ${i}`, replay, evaluations)
  expect(games.keptReport('game 0')).toBeUndefined()
  expect(games.keptReport('game 1')).toBeDefined()
  // Each game's evaluations, and the reports.
  expect(stored.size).toBe(201)
})

it('still knows a game when it could not be stored', async () => {
  full = true
  const games = await reload()
  games.keepAnalysis('a', replay, evaluations)
  expect(games.keptReport('a')).toBeDefined()
  expect(games.keptEvaluations('a', 5)).toBe(evaluations)
})

it('hears of games analysed in another tab', async () => {
  const games = await reload()
  const stop = games.onAnalysed(() => {})
  expect(games.keptReport('a')).toBeUndefined()
  ;(await reload()).keepAnalysis('a', replay, evaluations)
  events.dispatchEvent(
    Object.assign(new Event('storage'), { key: 'analysed-games' }),
  )
  expect(games.keptReport('a')).toBeDefined()
  stop()
})
