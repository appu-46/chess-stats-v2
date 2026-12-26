// Runs the engine over every position of a game, handing back the
// evaluations as they come so the viewer fills in while it works.
import { useCallback, useEffect, useRef, useState } from 'react'
import { startEngine } from '../services/engine'
import type { Engine } from '../services/engine'
import type { Evaluation } from '../helpers/engineAnalysis'
import type { Replay } from '../helpers/gameReplay'

export type AnalysisStatus = 'idle' | 'running' | 'done' | 'error'

// Games already analysed, so reopening one shows it at once. Kept until the
// page is reloaded, by the game's moves.
const finished = new Map<string, Array<Evaluation>>()
const MAX_KEPT = 50

function keep(key: string, evaluations: Array<Evaluation>) {
  finished.set(key, evaluations)
  const oldest = finished.keys().next().value
  if (finished.size > MAX_KEPT && oldest !== undefined) finished.delete(oldest)
}

// The final position when the rules have settled it; the engine only sees
// the board, so it can't know about a repetition.
function settledEnding(replay: Replay): Evaluation | null {
  const { finalPosition, moves } = replay
  if (finalPosition.checkmate) {
    const winner = moves[moves.length - 1].color === 'w' ? 'white' : 'black'
    return { cp: 0, mate: { winner, moves: 0 }, line: [] }
  }
  if (
    finalPosition.stalemate ||
    finalPosition.insufficientMaterial ||
    finalPosition.repetition ||
    finalPosition.fiftyMoves
  )
    return { cp: 0, mate: null, line: [] }
  return null
}

// `key` identifies the game: its moves as the site gave them.
function useGameAnalysis(replay: Replay | null, key: string) {
  // The start position's evaluation, then one after each move, as far as
  // the engine has got.
  const [evaluations, setEvaluations] = useState<Array<Evaluation>>(
    () => finished.get(key) ?? [],
  )
  const [status, setStatus] = useState<AnalysisStatus>(() =>
    finished.has(key) ? 'done' : 'idle',
  )
  const running = useRef<AbortController | null>(null)

  const stop = useCallback(() => {
    running.current?.abort()
    running.current = null
    setEvaluations([])
    setStatus('idle')
  }, [])

  const start = useCallback(async () => {
    if (!replay || running.current) return
    const controller = new AbortController()
    running.current = controller
    setStatus('running')
    setEvaluations([])

    let engine: Engine | null = null
    try {
      engine = await startEngine(controller.signal)
      const fens = [replay.startFen, ...replay.moves.map((move) => move.fen)]
      const ending = settledEnding(replay)
      const results: Array<Evaluation> = []
      for (const [index, fen] of fens.entries()) {
        const last = index === fens.length - 1
        results.push((last && ending) || (await engine.evaluate(fen)))
        if (controller.signal.aborted) return
        setEvaluations([...results])
      }
      keep(key, results)
      setStatus('done')
    } catch (error) {
      if (controller.signal.aborted) return
      console.error(error)
      setEvaluations([])
      setStatus('error')
    } finally {
      engine?.stop()
      if (running.current === controller) running.current = null
    }
  }, [replay, key])

  // Closing the game stops the engine.
  useEffect(
    () => () => {
      running.current?.abort()
      running.current = null
    },
    [],
  )

  return { evaluations, status, start, stop }
}

export default useGameAnalysis
