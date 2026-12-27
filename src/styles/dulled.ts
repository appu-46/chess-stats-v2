import { css } from 'styled-components'

// How much is left of it. Touch screens can't hover to bring it back, so
// there it stays readable.
export const DULLED = 0.1
export const DULLED_TOUCH = 0.4

// For what belongs to the game and not to the line of their own a visitor
// is trying out in the game viewer: barely there for as long as they do, and back
// under the mouse or keyboard. The viewer sets the attribute. Looked for on
// the whole page, as the popup's title is outside the viewer.
export const dulled = css`
  && {
    transition: opacity 0.3s ease !important;
  }

  body:has([data-own-line]) && {
    opacity: ${DULLED_TOUCH};
  }

  /* Only the keyboard's focus: a clicked button keeps its focus, and would
     hold this bright. */
  body:has([data-own-line]) &&:has(:focus-visible) {
    opacity: 1;
  }

  /* Not on touch screens, where a tap leaves a hover behind. */
  @media (hover: hover) {
    body:has([data-own-line]) && {
      opacity: ${DULLED};
    }

    body:has([data-own-line]) &&:has(:focus-visible),
    body:has([data-own-line]) &&:hover {
      opacity: 1;
    }
  }
`
