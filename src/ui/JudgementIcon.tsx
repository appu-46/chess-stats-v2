// What a move was, as a picture: a light bulb for a brilliant one, off target
// for an inaccuracy, a banana peel for a mistake, a bomb for a blunder. Takes
// the colour of the text around it, which JUDGEMENTS gives for each.
import { useId } from 'react'
import { TbBombFilled, TbTargetOff } from 'react-icons/tb'
import type { SVGProps } from 'react'
import type { Judgement } from '../helpers/engineAnalysis'

type IconProps = SVGProps<SVGSVGElement> & { size: number }

function BananaPeel({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      {...props}
    >
      <path d="M9.6 2.9 12.9 2c.3 2 .7 3.6 1.5 5 1.3 2.5 3.6 4.6 6.3 5.3.9.2 1.3-.4 1.9-.9.5-.4 1.2 0 1.2.7-.1 3-3 5-6.2 4.3-1.5-.3-2.7-1-3.7-2 .6 2 1.5 3.5 2.9 4.5.8.6.6 1.7-.3 2-2.7.9-5.3-1.3-5.9-5.5-1.3 2.4-3.5 4-6 4.2C2.1 19.8.2 18.2.2 15.9c0-.7.8-1.1 1.3-.6.6.6 1.2.9 2.1.6 3.9-1.2 6.5-4.2 6.7-8.2.1-1.6-.1-3.2-.7-4.8z" />
    </svg>
  )
}

const GLASS =
  'M12 1.2C7.5 1.2 4.2 4.4 4.2 8.5c0 2.5 1.2 4.2 2.5 5.8 1 1.2 1.6 2.2 1.8 3.5h7c.2-1.3.8-2.3 1.8-3.5 1.3-1.6 2.5-3.3 2.5-5.8C19.8 4.4 16.5 1.2 12 1.2z'

// An old bulb: the loop of its filament is cut out of the glass, so whatever
// is behind shows through.
function EdisonBulb({ size, ...props }: IconProps) {
  const cut = `filament-${useId().replace(/\W/g, '')}`
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      {...props}
    >
      <mask id={cut}>
        <path d={GLASS} fill="#fff" />
        <path
          d="M10.2 18V12.5C6.9 8.3 11 6 12 10.3 13 6 17.1 8.3 13.8 12.5V18"
          fill="none"
          stroke="#000"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </mask>
      <path d={GLASS} mask={`url(#${cut})`} />
      <rect x="8.4" y="18.7" width="7.2" height="1.7" rx="0.85" />
      <rect x="9.4" y="21.2" width="5.2" height="1.7" rx="0.85" />
    </svg>
  )
}

const ICONS = {
  brilliant: EdisonBulb,
  inaccuracy: TbTargetOff,
  mistake: BananaPeel,
  blunder: TbBombFilled,
} satisfies Record<Judgement, unknown>

function JudgementIcon({
  judgement,
  size = 16,
}: {
  judgement: Judgement
  size?: number
}) {
  const Icon = ICONS[judgement]
  return <Icon size={size} aria-hidden style={{ flexShrink: 0 }} />
}

export default JudgementIcon
