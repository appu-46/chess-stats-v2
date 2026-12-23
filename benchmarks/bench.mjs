// Times chess.js (which replays every move) against parsePgnLite (which only
// reads the metadata) on the same saved games, with no network involved.
//
//   node benchmarks/bench.mjs <folder>
//
// The folder holds Chess.com monthly archives saved as .json files, each the
// response of https://api.chess.com/pub/player/<name>/games/<YYYY>/<MM>.
// Needs a Node that runs TypeScript files directly (23.6 or newer).
import fs from 'node:fs'
import { Chess } from 'chess.js'
import { parsePgnLite } from '../src/helpers/PgnParseLite.ts'
const D = process.argv[2]
if (!D) {
  console.error('Usage: node benchmarks/bench.mjs <folder of monthly archives>')
  process.exit(1)
}
const all = fs
  .readdirSync(D)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8')).games)
const pgns = all.filter((g) => g.rules === 'chess' && g.pgn).map((g) => g.pgn)
console.log(
  'all games',
  all.length,
  '| standard games benchmarked',
  pgns.length,
)
const chess = new Chess()
const full = (p) => {
  try {
    chess.loadPgn(p)
    const h = chess.getHeaders()
    const m = Math.round(chess.history().length / 2)
    chess.reset()
    return h.Result ? m : -1
  } catch {
    chess.reset()
    return -1
  }
}
const lite = (p) => {
  const r = parsePgnLite(p)
  return r.isValid ? r.moveCount : -1
}
const time = (fn) => {
  const t = performance.now()
  const out = pgns.map(fn)
  return [(performance.now() - t) / 1000, out]
}
for (const p of pgns.slice(0, 500)) {
  full(p)
  lite(p)
} // warm up
const F = [],
  L = []
let a, b
for (let i = 0; i < 3; i++) {
  let t
  ;[t, a] = time(full)
  F.push(t)
  ;[t, b] = time(lite)
  L.push(t)
  console.log(
    `run ${i + 1}: chess.js ${F[i].toFixed(2)}s | custom ${L[i].toFixed(2)}s`,
  )
}
const med = (x) => [...x].sort((p, q) => p - q)[1]
console.log(
  `median: ${med(F).toFixed(2)}s vs ${med(L).toFixed(2)}s = ${(med(F) / med(L)).toFixed(1)}x`,
)
const diff = a.map((m, i) => i).filter((i) => a[i] !== b[i])
console.log(
  'chess.js failed:',
  a.filter((m) => m === -1).length,
  '| custom rejected:',
  b.filter((m) => m === -1).length,
  '| move counts differ:',
  diff.length,
)
for (const i of diff.slice(0, 5))
  console.log(
    a[i],
    b[i],
    pgns[i].match(/\[Link "([^"]*)/)?.[1],
    pgns[i].slice(-60).replace(/\n/g, ' '),
  )
