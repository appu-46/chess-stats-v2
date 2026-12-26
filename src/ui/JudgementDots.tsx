// How bad a move was, as dots: one for an inaccuracy, two for a mistake,
// three for a blunder. The count says it without relying on the colour.
import styled from 'styled-components'
import { JUDGEMENTS } from '../helpers/engineAnalysis'
import type { Judgement } from '../helpers/engineAnalysis'

const Dots = styled.span<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.13rem;
  vertical-align: middle;

  && {
    color: ${({ $color }) => $color};
  }

  i {
    width: 0.32rem;
    height: 0.32rem;
    border-radius: 50%;
    background: currentColor;
  }
`

function JudgementDots({
  judgement,
  inherit = false,
}: {
  judgement: Judgement
  // Takes the text's colour, for a background its own wouldn't show on.
  inherit?: boolean
}) {
  const { label, dots, color } = JUDGEMENTS[judgement]
  return (
    <Dots
      $color={inherit ? 'inherit' : color}
      role="img"
      aria-label={label}
      title={label}
    >
      {Array.from({ length: dots }, (_, index) => (
        <i key={index} />
      ))}
    </Dots>
  )
}

export default JudgementDots
