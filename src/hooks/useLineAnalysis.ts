// Evaluates the positions of a line the visitor is trying out, with an
// engine of its own that starts on the first move tried and then stays
// ready until the game is closed.
import { useEffect, useRef, useState } from 'react'
import { startEngine } from '../services/engine'
import { settledPosition } from '../helpers/explore'
import type { Engine } from '../services/engine'
import type { Evaluation } from '../helpers/engineAnalysis'

// `fens`: the positions wanted, the most pressing first.
function useLineAnalysis(fens: Array<string>) {
  const [known, setKnown] = useState<ReadonlyMap<string, Evaluation>>(new Map())
  const [failed, setFailed] = useState(false)
  // What the running search reads, as the visitor moves on while it works.
  const wanted = useRef(fens)
  const done = useRef(new Map<string, Evaluation>())
  const engine = useRef<Engine | null>(null)
  // One search at a time: the closing signal of the one under way.
  const running = useRef<AbortSignal | null>(null)
  const closed = useRef(new AbortController())

  // Closing the game stops the engine, whatever it is doing.
  useEffect(() => {
    // React's development double-run closes once before it really starts.
    if (closed.current.signal.aborted) closed.current = new AbortController()
    return () => {
      closed.current.abort()
      running.current = null
      engine.current = null
    }
  }, [])

  const key = fens.join('|')
  useEffect(() => {
    wanted.current = key ? key.split('|') : []

    async function work() {
      const next = () => wanted.current.find((fen) => !done.current.has(fen))
      if (running.current || !next()) return
      const { signal } = closed.current
      running.current = signal
      setFailed(false)
      try {
        for (let fen = next(); fen; fen = next()) {
          let evaluation = settledPosition(fen)
          if (!evaluation) {
            engine.current ??= await startEngine(signal)
            evaluation = await engine.current.evaluate(fen)
          }
          if (signal.aborted) return
          done.current.set(fen, evaluation)
          setKnown(new Map(done.current))
        }
      } catch (error) {
        if (signal.aborted) return
        console.error(error)
        // The next move tried starts a fresh one.
        engine.current?.stop()
        engine.current = null
        setFailed(true)
      } finally {
        if (running.current === signal) running.current = null
      }
    }
    void work()
  }, [key])

  return { known, failed }
}

export default useLineAnalysis
