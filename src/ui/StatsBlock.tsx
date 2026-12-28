import styled from 'styled-components'

// One neutral outline for every card, clear enough to see, so the donut's
// colours are the only ones that say anything.
const StatsBlock = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.3rem 1rem;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.03);
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  &:hover {
    transform: translateY(-6px);
  }
  transition:
    transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.35s ease,
    border-color 0.35s ease;
  [data-mantine-color-scheme='light'] & {
    background: rgba(255, 255, 255, 0.5);
    border-color: rgba(0, 0, 0, 0.22);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  }
`

export default StatsBlock
