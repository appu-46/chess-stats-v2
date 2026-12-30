// What a move was, as a picture: a diamond for a brilliant one, off target for an inaccuracy, a banana
// peel for a mistake, a bomb for a blunder. Takes the colour of the text around
// it, which JUDGEMENTS gives for each.
import { TbBombFilled, TbDiamondFilled, TbTargetOff } from 'react-icons/tb'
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

const ICONS = {
  brilliant: TbDiamondFilled,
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
