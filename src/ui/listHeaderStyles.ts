import { css } from 'styled-components'

// The column names above a list of rows (leaderboard, games, recent
// games): a faint brand-tinted bar, so they read as a header rather than
// a stray row of grey text. Each list adds its own grid columns and
// side padding. The outline is an inset shadow, not a border, to keep the
// columns lined up with the rows below.
export const listHeaderStyles = css`
  margin-bottom: 0.4rem;
  border-radius: 10px;
  background: light-dark(rgba(52, 163, 126, 0.08), rgba(110, 231, 183, 0.06));
  box-shadow: inset 0 0 0 1px
    light-dark(rgba(52, 163, 126, 0.2), rgba(110, 231, 183, 0.12));
  color: light-dark(var(--brand), var(--brand-soft));
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
`

// A column name that does something (filters or sorts the list): no
// outline, just a tint on hover and while its menu is open.
export const headerControlStyles = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: -0.3rem 0;
  padding: 0.3rem 0.6rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;

  &&& span {
    color: inherit;
  }

  &:hover,
  &:has([aria-expanded='true']) {
    background: light-dark(rgba(52, 163, 126, 0.14), rgba(110, 231, 183, 0.12));
  }

  &:focus-visible,
  &:has(:focus-visible) {
    outline: 2px solid var(--brand);
    outline-offset: 2px;
  }
`

// A set filter: tinted, so it stands out from the unset ones.
export const headerControlActiveStyles = css`
  &,
  &:hover {
    background: light-dark(rgba(52, 163, 126, 0.2), rgba(110, 231, 183, 0.18));
  }
`
