// What the nosey get (helpers/nosey.ts): a moment of "access granted",
// then Rick Astley. replace(), so Back returns them to wherever they were
// before they went poking about.
import { useEffect, useState } from 'react'
import styled from 'styled-components'
import { RICKROLL_URL } from '../helpers/nosey'

const LINES = [
  'Verifying clearance…',
  'Bypassing two-factor…',
  'Access granted ✔',
  'Opening admin panel…',
]
const LINE_MS = 650

const Terminal = styled.div`
  max-width: 30rem;
  margin: 4rem auto;
  padding: 1.25rem 1.5rem;
  border-radius: 12px;
  border: 1px solid light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1));
  background: #050b08;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.95rem;
  line-height: 1.8;

  &&& p {
    margin: 0;
    color: #6ee7b7;
  }

  &&& p::before {
    content: '$ ';
    opacity: 0.5;
  }
`

function Rickroll() {
  const [shown, setShown] = useState(1)

  useEffect(() => {
    if (shown < LINES.length) {
      const timer = window.setTimeout(() => setShown(shown + 1), LINE_MS)
      return () => window.clearTimeout(timer)
    }
    const timer = window.setTimeout(
      () => window.location.replace(RICKROLL_URL),
      LINE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [shown])

  return (
    <Terminal role="status">
      {LINES.slice(0, shown).map((line) => (
        <p key={line}>{line}</p>
      ))}
    </Terminal>
  )
}

export default Rickroll
