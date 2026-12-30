// Stockfish, running in the visitor's browser in a web worker, so the page
// stays responsive and no game leaves the device. Under 2 MB, downloaded
// the first time a game is analysed. See public/engine/README.md for the
// build used and its license.
import { parseInfo, sideToMove } from '../helpers/engineAnalysis'
import type { Evaluation } from '../helpers/engineAnalysis'

const ENGINE_URL = '/engine/stockfish-19.0.2/stockfish-19-lite-single.js'

// Each position is searched to this depth, or for this long on a slower
// device: about 20-30 seconds for a long game.
const DEPTH = 16
const MOVE_TIME_MS = 400
// A longer look, for the few positions where a wrong answer would show most.
const CLOSE_DEPTH = 20
const CLOSE_MOVE_TIME_MS = 1500

// Starting up, once downloaded.
const START_TIMEOUT_MS = 30_000
// A search ends by itself in its move time; well past that it's stuck.
const SEARCH_TIMEOUT_MS = 20_000

export interface Engine {
  // One position at a time: wait for each before asking for the next.
  // `closely`: takes a longer look.
  evaluate: (fen: string, closely?: boolean) => Promise<Evaluation>
  // Stops for good, once the last evaluation is in. To stop part-way,
  // abort the signal instead.
  stop: () => void
}

export async function startEngine(signal: AbortSignal): Promise<Engine> {
  // The worker downloads this file itself, but never says when that fails.
  // Asked for here first, a failure shows at once, and the worker then gets
  // it from the browser's cache.
  const download = await fetch(ENGINE_URL.replace(/\.js$/, '.wasm'), { signal })
  if (!download.ok) throw new Error("The engine couldn't be downloaded.")
  await download.arrayBuffer()
  signal.throwIfAborted()

  const worker = new Worker(ENGINE_URL)
  signal.addEventListener('abort', () => worker.terminate(), { once: true })

  // Sends commands, then hands each line that comes back to `onLine` until
  // it returns true.
  function run(
    commands: Array<string>,
    timeout: number,
    onLine: (line: string) => boolean,
  ) {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => finish(new Error('The engine stopped answering.')),
        timeout,
      )
      function finish(error?: Error) {
        clearTimeout(timer)
        signal.removeEventListener('abort', onAbort)
        worker.onmessage = null
        worker.onerror = null
        if (error) reject(error)
        else resolve()
      }
      const onAbort = () => finish(new Error('Analysis stopped.'))
      signal.addEventListener('abort', onAbort, { once: true })
      worker.onerror = () => finish(new Error("The engine couldn't start."))
      worker.onmessage = (event: MessageEvent<unknown>) => {
        for (const line of String(event.data).split('\n'))
          if (onLine(line)) return finish()
      }
      for (const command of commands) worker.postMessage(command)
    })
  }

  try {
    await run(['uci'], START_TIMEOUT_MS, (line) => line === 'uciok')
  } catch (error) {
    worker.terminate()
    throw error
  }

  return {
    async evaluate(fen, closely = false) {
      const depth = closely ? CLOSE_DEPTH : DEPTH
      const time = closely ? CLOSE_MOVE_TIME_MS : MOVE_TIME_MS
      const toMove = sideToMove(fen)
      // One for each depth reached, the last being the best informed.
      const seen: Array<Evaluation> = []
      await run(
        [`position fen ${fen}`, `go depth ${depth} movetime ${time}`],
        SEARCH_TIMEOUT_MS,
        (line) => {
          const evaluation = parseInfo(line, toMove)
          if (evaluation) seen.push(evaluation)
          return line.startsWith('bestmove')
        },
      )
      const latest = seen.at(-1)
      if (!latest) throw new Error('The engine gave no evaluation.')
      return latest
    },
    stop: () => worker.terminate(),
  }
}
