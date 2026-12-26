// The board's own pieces: a Staunton set in ivory and deep emerald, turned
// on the same plinth, with gold where a carved set would have it: the
// collars, the crowns and the king's cross.
import type { ComponentProps, ReactNode } from 'react'
import type { Chessboard } from 'react-chessboard'

type Pieces = NonNullable<
  NonNullable<ComponentProps<typeof Chessboard>['options']>['pieces']
>

type Color = 'w' | 'b'

const COLORS = {
  w: { light: '#fffdf5', deep: '#e6d6b2', stroke: '#3d2f16', line: '#8a6d35' },
  b: { light: '#2f6d56', deep: '#0b231a', stroke: '#03100b', line: '#a9d8c2' },
}
const GOLD = { light: '#f8dc8c', deep: '#c08c2c' }

// Fills by name. Every piece on the board carries its own copy, and the
// copies are identical, so it doesn't matter which one an id finds.
const body = (color: Color) => `url(#piece-body-${color})`
const GOLD_FILL = 'url(#piece-gold)'

// The plinth every piece stands on, with a gold band.
const PLINTH = (
  <>
    <path d="M13.6 36.4c.2-1.9 1.4-2.9 2.9-3.6h12c1.5.7 2.7 1.7 2.9 3.6z" />
    <rect x="10.6" y="36.3" width="23.8" height="3.9" rx="1.5" />
    <rect
      x="12.9"
      y="35.2"
      width="19.2"
      height="1.9"
      rx=".95"
      fill={GOLD_FILL}
    />
  </>
)

// A gold collar where a head meets its stem.
const collar = (y: number, half: number) => (
  <rect
    x={22.5 - half}
    y={y}
    width={half * 2}
    height="2"
    rx="1"
    fill={GOLD_FILL}
  />
)

const SHAPES: Record<string, (line: string) => ReactNode> = {
  P: () => (
    <>
      <path d="M20.2 20.5h4.6c.2 5.3 1.6 9 5 12.7H15.2c3.4-3.7 4.8-7.4 5-12.7z" />
      <circle cx="22.5" cy="14.2" r="4.9" />
      {collar(19, 4.9)}
      {PLINTH}
    </>
  ),
  // An arched neck with a cut mane, the head tucked in.
  N: (line) => (
    <>
      <path d="M15.3 33.6C15.2 28.8 18.3 26.3 20.3 23.4C21.2 22.1 21.5 20.9 21.4 19.7C19.7 20.9 17.9 21.3 16.2 21.7C15.3 22.7 14.5 24 13.3 24.7C12.3 25.2 11.3 24.8 10.7 24C9.9 23 9.7 21.9 10.2 20.8C11.3 18.3 12.7 16.2 13.6 13.7C14.1 12.1 15 10.9 16.4 9.9L17.3 5.4L20 8.3C22.4 8.2 24.7 8.9 26.5 10.1L26.3 11.4C28 12.1 29.4 13.4 30.3 14.9L29.7 16C31 17.3 31.8 19 32.1 20.8L31.2 21.8C32 23.4 32.2 25.2 32 27L31 27.8C31.2 29.9 30.7 31.9 29.7 33.6Z" />
      <path
        fill="none"
        stroke={line}
        d="M21.3 11.6C25.7 13.7 28 18.3 27.3 24.3C27 26.7 26.4 28.6 25.5 30.3"
      />
      <path
        fill="none"
        stroke={line}
        strokeWidth=".9"
        d="M21.4 19.7C22.3 18.6 22.5 17.4 22.3 16.2"
      />
      <circle cx="17.1" cy="14.4" r="1.1" fill={line} stroke="none" />
      <path
        fill="none"
        stroke={line}
        strokeWidth=".9"
        d="M11.9 21.8q.3-.7.9-.8"
      />
      {PLINTH}
    </>
  ),
  B: (line) => (
    <>
      <path d="M19.8 25h5.4c.3 3.5 1.6 5.9 4.2 8.2H15.6c2.6-2.3 3.9-4.7 4.2-8.2z" />
      <path d="M22.5 8.3c4.4 3.5 6.7 7 6.7 10.5 0 2.4-1 4.3-2.7 5.7h-8c-1.7-1.4-2.7-3.3-2.7-5.7 0-3.5 2.3-7 6.7-10.5z" />
      <path fill="none" stroke={line} strokeWidth="1.5" d="M25.7 12.7l-4 5.5" />
      <circle cx="22.5" cy="6.7" r="1.9" fill={GOLD_FILL} />
      {collar(23.7, 5.6)}
      {PLINTH}
    </>
  ),
  R: (line) => (
    <>
      <path d="M17.3 17h10.4c.1 7.2.8 12.2 2.7 16.2H14.6c1.9-4 2.6-9 2.7-16.2z" />
      <path d="M13.4 8.2h4v2.5h3V8.2h4.2v2.5h3V8.2h4v6.3c0 1.5-1.4 2.7-3.4 2.7H16.8c-2 0-3.4-1.2-3.4-2.7z" />
      <path fill="none" stroke={line} d="M15.2 13.3h14.6" />
      {collar(16.2, 6.3)}
      {PLINTH}
    </>
  ),
  Q: () => (
    <>
      <path d="M19.4 25h6.2c.3 3.5 1.7 5.9 4.5 8.2H14.9c2.8-2.3 4.2-4.7 4.5-8.2z" />
      <path d="M10.7 12.5l5.3 12h13l5.3-12-6 4.7-1.9-7.5-3.9 6.9-3.9-6.9-1.9 7.5z" />
      <g fill={GOLD_FILL}>
        <circle cx="10.5" cy="11.4" r="1.7" />
        <circle cx="18.5" cy="8.6" r="1.7" />
        <circle cx="26.5" cy="8.6" r="1.7" />
        <circle cx="34.5" cy="11.4" r="1.7" />
      </g>
      {collar(23.6, 7.3)}
      {PLINTH}
    </>
  ),
  K: (line) => (
    <>
      <path d="M19.2 25h6.6c.3 3.5 1.7 5.9 4.5 8.2H14.7c2.8-2.3 4.2-4.7 4.5-8.2z" />
      <path d="M15.7 24.5c-1-3.4-4.2-5-4.2-8.3 0-2.7 2.1-4.7 4.9-4.7 2.5 0 4.6 1.1 6.1 3 1.5-1.9 3.6-3 6.1-3 2.8 0 4.9 2 4.9 4.7 0 3.3-3.2 4.9-4.2 8.3z" />
      <path
        fill="none"
        stroke={line}
        d="M22.5 15v8.3M18 22.7c-.6-2.6-3-3.8-3.2-6M27 22.7c.6-2.6 3-3.8 3.2-6"
      />
      <path
        fill={GOLD_FILL}
        d="M21.2 3.6h2.6v2.6h2.7v2.6h-2.7v4.3l-1.3 1.4-1.3-1.4V8.8h-2.7V6.2h2.7z"
      />
      {collar(23.6, 7.3)}
      {PLINTH}
    </>
  ),
}

function Fill({
  id,
  light,
  deep,
}: {
  id: string
  light: string
  deep: string
}) {
  return (
    <linearGradient
      id={id}
      gradientUnits="userSpaceOnUse"
      x1="12"
      y1="5"
      x2="32"
      y2="40"
    >
      <stop offset="0" stopColor={light} />
      <stop offset="1" stopColor={deep} />
    </linearGradient>
  )
}

function draw(color: Color, shape: string) {
  const { light, deep, stroke, line } = COLORS[color]
  return function BoardPiece() {
    return (
      <svg
        viewBox="0 0 45 45"
        width="100%"
        height="100%"
        fill={body(color)}
        stroke={stroke}
        strokeWidth={1.1}
        strokeLinejoin="round"
        strokeLinecap="round"
        style={{ display: 'block' }}
      >
        <defs>
          <Fill id={`piece-body-${color}`} light={light} deep={deep} />
          <Fill id="piece-gold" {...GOLD} />
        </defs>
        {SHAPES[shape](line)}
      </svg>
    )
  }
}

// Keyed as react-chessboard asks: "wP", "bN"...
export const boardPieces: Pieces = Object.fromEntries(
  (['w', 'b'] as const).flatMap((color) =>
    Object.keys(SHAPES).map((shape) => [color + shape, draw(color, shape)]),
  ),
)
