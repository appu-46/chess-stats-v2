// An SVG path through points one unit apart, its corners slightly rounded.
// It goes through every point and never past one (a "monotone" curve, as
// Fritsch and Carlson describe), so a sudden swing still looks sudden and
// the line never shows a height the values didn't have.
export function smoothLine(heights: Array<number>): string {
  if (heights.length === 0) return ''
  const steps = heights.slice(1).map((height, index) => height - heights[index])
  const slopes = heights.map((_, index) => {
    const before = steps.at(index - 1)
    const after = steps.at(index)
    // Flat at both ends and at every peak and dip.
    if (index === 0 || before === undefined || after === undefined) return 0
    if (before * after <= 0) return 0
    return (2 * before * after) / (before + after)
  })
  const round = (value: number) => Number(value.toFixed(3))
  return heights
    .map((height, index) => {
      if (index === 0) return `0,${round(height)}`
      const from = heights[index - 1]
      const start = `${round(index - 2 / 3)},${round(from + slopes[index - 1] / 3)}`
      const end = `${round(index - 1 / 3)},${round(height - slopes[index] / 3)}`
      return `C${start} ${end} ${index},${round(height)}`
    })
    .join(' ')
}
