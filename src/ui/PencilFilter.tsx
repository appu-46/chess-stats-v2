// The pencil every icon is redrawn with while the designer's signature is
// on (GlobalStyle points icons at it under html[data-sketch]). One SVG
// filter, so react-icons, Tabler and Mantine's own icons all change
// without swapping a single component:
//   - outline: the shape minus its eroded core, so thin stroked icons stay
//     whole lines and solid ones become outlines;
//   - hatching: diagonal lines laid over that core, shading filled shapes;
//   - a hand's wobble (displaced by low noise) and graphite grain.
// The icon keeps its own colour; only the drawing changes.

// One 4px tile of a diagonal line, tiled across the icon.
const HATCH = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4">' +
    '<path d="M-1,5 L5,-1" stroke="black" stroke-width="1.25"/></svg>',
)}`

export const PENCIL_FILTER_ID = 'pencil-icons'

function PencilFilter() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden
      focusable="false"
      style={{ position: 'absolute' }}
    >
      <filter
        id={PENCIL_FILTER_ID}
        x="-15%"
        y="-15%"
        width="130%"
        height="130%"
        colorInterpolationFilters="sRGB"
      >
        <feMorphology
          in="SourceAlpha"
          operator="erode"
          radius="1.25"
          result="core"
        />
        <feComposite
          in="SourceGraphic"
          in2="core"
          operator="out"
          result="edge"
        />

        <feImage href={HATCH} x="0" y="0" width="4" height="4" result="tile" />
        <feTile in="tile" result="hatch" />
        <feComposite
          in="SourceGraphic"
          in2="hatch"
          operator="in"
          result="shaded"
        />
        <feComposite in="shaded" in2="core" operator="in" result="fill" />

        <feMerge result="drawn">
          <feMergeNode in="edge" />
          <feMergeNode in="fill" />
        </feMerge>

        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.3"
          numOctaves="2"
          seed="46"
          result="wobble"
        />
        <feDisplacementMap
          in="drawn"
          in2="wobble"
          scale="1.8"
          xChannelSelector="R"
          yChannelSelector="G"
          result="wobbly"
        />

        <feTurbulence
          type="fractalNoise"
          baseFrequency="1.4"
          numOctaves="1"
          seed="7"
          result="noise"
        />
        <feColorMatrix
          in="noise"
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1 1.4"
          result="grain"
        />
        <feComposite in="wobbly" in2="grain" operator="in" />
      </filter>
    </svg>
  )
}

export default PencilFilter
