// The home page's one big button: the year recap in season, the game
// analysis the rest of the year.
import styled, { keyframes } from 'styled-components'

const glow = keyframes`
  0%,
  100% {
    box-shadow:
      0 0 0 1px rgba(110, 231, 183, 0.35),
      0 6px 24px rgba(52, 163, 126, 0.35);
  }

  50% {
    box-shadow:
      0 0 0 1px rgba(110, 231, 183, 0.6),
      0 8px 36px rgba(52, 163, 126, 0.6);
  }
`

// A band of light passing over the button now and then.
const shine = keyframes`
  0%,
  65% {
    transform: translateX(-120%) skewX(-20deg);
  }

  100% {
    transform: translateX(320%) skewX(-20deg);
  }
`

export const HeroButton = styled.button`
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.8rem 1.5rem 0.8rem 1.1rem;
  border: none;
  border-radius: 999px;
  cursor: pointer;
  color: #fff;
  text-align: left;
  text-decoration: none;
  /* Deeper than the site's usual green fill, so white text reads well. */
  background: linear-gradient(135deg, #17785a, #239c78 55%, #2fb58c);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  animation: ${glow} 2.6s ease-in-out infinite;
  transition: transform 0.15s ease;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 35%;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.35),
      transparent
    );
    animation: ${shine} 3.8s ease-in-out infinite;
    pointer-events: none;
  }

  &:hover {
    transform: translateY(-2px) scale(1.02);
  }

  &:active {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;

    &::after {
      animation: none;
      display: none;
    }
  }
`

// The global theme colours every span directly (styles.css), so the
// button's white has to be asked for again on its inner spans.
export const HeroIcon = styled.span`
  flex-shrink: 0;
  color: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
`

export const HeroWords = styled.span`
  color: inherit;
  display: flex;
  flex-direction: column;
  line-height: 1.2;

  strong {
    font-size: 1.15rem;
    font-weight: 800;
  }

  small {
    font-size: 0.82rem;
    opacity: 0.9;
  }
`
