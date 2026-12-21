// The knight logo as a graphite pencil sketch, for the "designer's
// signature" easter egg (helpers/designerSignature.ts).
//
// A hand-drawn /public/knight-sketch.png wins when there is one. Until
// then Rough.js (loaded only when the sketch is first shown) redraws the
// logo's own paths: a doubled, wobbly outline and hatched shading. The
// seed is fixed, so it's the same drawing every time.
import { useEffect, useRef, useState } from 'react'
import type { Options } from 'roughjs/bin/core'

const SKETCH_IMAGE = '/knight-sketch.png'
// The logo's paths are read from its SVG rather than copied here, so the
// sketch follows any change to the logo.
const SOURCE_SVG = '/knight-dark.svg'
const VIEW_BOX = '0 0 117 174'

// In the logo's own units (it's 117 × 174, drawn at about 2rem tall).
const PENCIL: Options = {
  seed: 46,
  roughness: 1.7,
  bowing: 1.2,
  maxRandomnessOffset: 3,
  // currentColor: the graphite shade comes from CSS, per theme.
  stroke: 'currentColor',
  strokeWidth: 4,
  fill: 'currentColor',
  fillStyle: 'hachure',
  hachureAngle: -52,
  hachureGap: 11,
  fillWeight: 2.2,
}

const DRAW_IN_MS = 800

// Asked once per visit: whether a hand-drawn sketch has been added. (A
// missing file comes back as the app's HTML, which fails to load as an
// image, so this is false until the PNG exists.)
let imageCheck: Promise<boolean> | null = null
function hasSketchImage() {
  imageCheck ??= new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image.naturalWidth > 0)
    image.onerror = () => resolve(false)
    image.src = SKETCH_IMAGE
  })
  return imageCheck
}

let pathsLoad: Promise<Array<string>> | null = null
function knightPaths() {
  pathsLoad ??= fetch(SOURCE_SVG)
    .then((response) => response.text())
    .then((text) =>
      [
        ...new DOMParser()
          .parseFromString(text, 'image/svg+xml')
          .querySelectorAll('path'),
      ]
        .map((path) => path.getAttribute('d') ?? '')
        .filter(Boolean),
    )
  return pathsLoad
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Each stroke drawn from start to end, as if the pencil were moving.
function drawIn(svg: SVGSVGElement) {
  for (const path of svg.querySelectorAll('path')) {
    const length = path.getTotalLength()
    // The Web Animations API, not a CSS transition: the theme's global
    // transition rule would override one.
    path.animate(
      [
        { strokeDasharray: `${length}`, strokeDashoffset: length },
        { strokeDasharray: `${length}`, strokeDashoffset: 0 },
      ],
      { duration: DRAW_IN_MS, easing: 'ease-out' },
    )
  }
}

function KnightSketch({
  className,
  fallbackSrc,
  animate = false,
}: {
  className?: string
  // Shown if neither the image nor the generated sketch can load.
  fallbackSrc: string
  // Draw the strokes in, for the moment it changes (not on page load).
  animate?: boolean
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  // Read once, at the first draw: later renders don't redraw.
  const animateFirstDraw = useRef(animate)
  const [source, setSource] = useState<'pending' | 'image' | 'rough' | 'none'>(
    'pending',
  )

  useEffect(() => {
    let cancelled = false
    void hasSketchImage().then((found) => {
      if (!cancelled) setSource(found ? 'image' : 'rough')
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (source !== 'rough') return
    let cancelled = false
    Promise.all([knightPaths(), import('roughjs')])
      .then(([paths, { default: rough }]) => {
        const svg = svgRef.current
        if (cancelled || !svg || paths.length === 0) return
        svg.replaceChildren()
        const pencil = rough.svg(svg)
        for (const d of paths) svg.appendChild(pencil.path(d, PENCIL))
        if (animateFirstDraw.current && !prefersReducedMotion()) drawIn(svg)
      })
      .catch(() => {
        if (!cancelled) setSource('none')
      })
    return () => {
      cancelled = true
    }
  }, [source])

  if (source === 'image') {
    return <img className={className} src={SKETCH_IMAGE} alt="" />
  }
  if (source === 'none') {
    return <img className={className} src={fallbackSrc} alt="" />
  }
  return (
    <svg
      ref={svgRef}
      className={className}
      viewBox={VIEW_BOX}
      aria-hidden="true"
      focusable="false"
    />
  )
}

export default KnightSketch
