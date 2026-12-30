// What a game was: how it ended, then the opening and the time control. The
// game popup's title, and the top of the viewer's panel where there is none.
import styled from 'styled-components'
import { formatTimeControl, isDailyGame } from '../helpers/gameFormat'
import { getTimeControls } from '../helpers/timeControls'
import { dulled } from '../styles/dulled'
import type { Platform } from '../helpers/platform'
import type { TransformedGame } from '../helpers/transformGame'

const Heading = styled.div`
  ${dulled}
  display: flex;
  flex-direction: column;
  line-height: 1.35;
`

const Outcome = styled.strong`
  font-size: 1.1rem;
  font-weight: 700;
`

const Details = styled.span`
  font-size: 0.85rem;
  font-weight: 400;
  opacity: 0.75;
`

// "Blitz · 3+2", "Daily · 3 days per move", or as much of that as is
// known: a pasted PGN doesn't name the class.
function timeFormat(game: TransformedGame, platform: Platform | null) {
  const daily = isDailyGame(game.time_class, game.TimeControl)
  const label =
    (platform &&
      getTimeControls(platform).find(
        (entry) => entry.timeClass === game.time_class,
      )?.label) ||
    (daily ? 'Daily' : '') ||
    game.time_class.charAt(0).toUpperCase() + game.time_class.slice(1)
  const control = formatTimeControl(game.TimeControl)
  return [label, daily ? `${control} per move` : control === '—' ? '' : control]
    .filter(Boolean)
    .join(' · ')
}

function GameHeading({
  game,
  platform,
}: {
  game: TransformedGame
  // null for a game from elsewhere (a pasted PGN).
  platform: Platform | null
}) {
  return (
    <Heading>
      <Outcome>
        {[game.Result, game.Termination].filter(Boolean).join(' · ')}
      </Outcome>
      <Details>
        {[game.opening, timeFormat(game, platform)].filter(Boolean).join(' · ')}
      </Details>
    </Heading>
  )
}

export default GameHeading
