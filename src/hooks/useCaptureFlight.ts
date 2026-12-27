// Knocks captured pieces off their squares, the way they were hit, and round
// to the capturer's tray; and back again when the capture is taken back. The
// pieces are already where they end up; each is only shown on its way there.
import { useLayoutEffect, useRef } from 'react'
import type { Journeys } from '../helpers/pieceJourneys'

const FLIGHT_MS = 850
// Between one piece and the next, when a jump takes several.
const STAGGER_MS = 25
// How hard a piece is hit: it gets about two thirds as many squares away
// before it turns for the tray.
const KNOCK = 3.6
// The curve is drawn as this many straight pieces.
const STEPS = 28

interface Point {
  x: number
  y: number
}

const middle = (box: DOMRect): Point => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
})

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

// Shows `piece` going from `start` to where it is, by way of `pull`: a point
// the path bends towards, starting out straight at it.
function fly(
  piece: Element,
  start: DOMRect,
  pull: Point | null,
  { delay, duration }: { delay: number; duration: number },
) {
  const box = piece.getBoundingClientRect()
  if (!box.width) return
  const end = middle(box)
  const from = middle(start)
  const via = pull ?? { x: (from.x + end.x) / 2, y: (from.y + end.y) / 2 }
  const size = start.width / box.width
  const spin = via.x < from.x ? -360 : 360

  const frames = Array.from({ length: STEPS + 1 }, (_, step) => {
    // Quick off the square, gentle into place.
    const t = 1 - (1 - step / STEPS) ** 1.4
    const [a, b, c] = [(1 - t) ** 3, 3 * t * (1 - t), t ** 3]
    const x = a * from.x + b * via.x + c * end.x - end.x
    const y = a * from.y + b * via.y + c * end.y - end.y
    // Changes size on the way in, not while it's being knocked away.
    const scale = size + (1 - size) * t ** 2
    return {
      transform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${spin * t}deg)`,
    }
  })
  piece.animate(frames, { delay, duration, fill: 'backwards' })
}

// `hitAt`: when the capturing piece gets there, in milliseconds.
// `landing`: when the pieces on the board must have arrived.
function useCaptureFlight(
  journeys: Journeys | null,
  { hitAt, landing }: { hitAt: number; landing: number },
) {
  // Around the board and both trays.
  const area = useRef<HTMLDivElement>(null)

  // Once for each journey: not again as the timings around it change.
  useLayoutEffect(() => {
    const root = area.current
    if (!root || !journeys) return
    const room = root.getBoundingClientRect()
    const square = (name: string) =>
      root.querySelector(`[data-square="${name}"]`)

    journeys.gone.forEach(({ id, square: name, hit }, index) => {
      const piece = root.querySelector(`[data-captured="${id}"]`)
      const start = square(name)?.getBoundingClientRect()
      const hitFrom = square(hit.from)?.getBoundingClientRect()
      const hitTo = square(hit.to)?.getBoundingClientRect()
      if (!piece || !start || !hitFrom || !hitTo) return
      const x = hitTo.x - hitFrom.x
      const y = hitTo.y - hitFrom.y
      const push = (KNOCK * start.width) / Math.hypot(x, y)
      const at = middle(start)
      const half = start.width / 2
      // Kept inside, and the whole path with it, so nothing has to scroll.
      const pull = {
        x: clamp(at.x + x * push, room.left + half, room.right - half),
        y: clamp(at.y + y * push, room.top + half, room.bottom - half),
      }
      fly(piece, start, pull, {
        delay: hitAt + index * STAGGER_MS,
        duration: FLIGHT_MS,
      })
    })

    journeys.back.forEach(({ piece, square: name }) => {
      const tray = root.querySelector(
        `[data-tray="${piece[0] === 'w' ? 'black' : 'white'}"]`,
      )
      const element = square(name)?.querySelector('[data-piece]')
      if (!tray || !element) return
      const { right, y, height } = tray.getBoundingClientRect()
      const start = new DOMRect(right, y, height, height)
      fly(element, start, null, { delay: 0, duration: landing })
    })
  }, [journeys])

  return area
}

export default useCaptureFlight
