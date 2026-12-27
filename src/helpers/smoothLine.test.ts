import { expect, it } from 'vitest'
import { smoothLine } from './smoothLine'

// Every point of the path, control points included.
const heightsOf = (path: string) =>
  [...path.matchAll(/,(-?[\d.]+)/g)].map((match) => Number(match[1]))

it('goes through every point without passing the highest or lowest', () => {
  const values = [50, 52, 90, 20, 20, 45, 60, 10]
  const path = smoothLine(values)
  values.forEach((value, index) => expect(path).toContain(`${index},${value}`))
  expect(Math.max(...heightsOf(path))).toBe(90)
  expect(Math.min(...heightsOf(path))).toBe(10)
})

it('copes with nothing, or one point', () => {
  expect(smoothLine([])).toBe('')
  expect(smoothLine([50])).toBe('0,50')
})
