// /recap: the recap's front page. Says plainly what it is (it's the page
// meant to come up when people search for a chess year in review), and
// asks whose year to show.
import styled from 'styled-components'
import dayjs from 'dayjs'
import { TbPlayerTrackPrevFilled } from 'react-icons/tb'
import {
  IconCalendarStats,
  IconChartLine,
  IconClockHour4,
  IconFlame,
  IconPhotoShare,
  IconTrophy,
} from '@tabler/icons-react'
import usePlatform from '../hooks/usePlatform'
import { recapSeasonYear } from '../helpers/recap'
import { RecapPickerForm } from '../ui/RecapButton'
import {
  FeatureCard,
  FeatureDesc,
  FeatureGrid,
  FeatureIcon,
  FeatureTitle,
} from './Login'

// What a recap holds, as the home page's feature cards (same colours).
const INCLUDES = [
  {
    icon: IconCalendarStats,
    title: 'Games and days',
    desc: 'How many games, and on how many days of the year.',
    bg: '#1f4a3a',
    fg: '#6ee7b7',
  },
  {
    icon: IconTrophy,
    title: 'Results',
    desc: 'Win rate, with wins, draws and losses.',
    bg: '#3b3f8c',
    fg: '#818cf8',
  },
  {
    icon: IconFlame,
    title: 'Biggest day and longest run',
    desc: 'The day with the most games, and the most days in a row.',
    bg: '#6b2d2d',
    fg: '#fca5a5',
  },
  {
    icon: IconClockHour4,
    title: 'Rhythm',
    desc: 'Favourite day of the week, favourite hour and busiest month.',
    bg: '#5c4413',
    fg: '#fcd34d',
  },
  {
    icon: IconChartLine,
    title: 'Rating journey',
    desc: 'Where each rating started, ended and peaked, with the peak game.',
    bg: '#5b2d6e',
    fg: '#c084fc',
  },
  {
    icon: IconPhotoShare,
    title: 'Made to share',
    desc: 'Every card saves as a story-sized image.',
    bg: '#1e4a5c',
    fg: '#7dd3fc',
  },
]

const Page = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rem;
  max-width: 44rem;
  margin: 0 auto;
  padding: 2.5rem 1rem 4rem;
  text-align: center;
`

const Badge = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 50%;
  color: #fff;
  background: linear-gradient(135deg, #17785a, #239c78 55%, #2fb58c);
  box-shadow: 0 8px 28px rgba(52, 163, 126, 0.45);

  && svg {
    color: #fff;
  }
`

const Heading = styled.h1`
  margin: 0;
  font-size: clamp(2rem, 6vw, 3rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
`

const Intro = styled.p`
  max-width: 34rem;
  margin: 0;
  font-size: 1.05rem;
  line-height: 1.6;
  opacity: 0.8;
`

const Picker = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
  padding: 1.75rem;
  border-radius: 1.5rem;
  text-align: left;
  background: light-dark(rgb(255, 255, 255, 0.3), rgb(0, 0, 0, 0.2));
  box-shadow:
    0 0 0 1px var(--brand-ring),
    0 8px 32px light-dark(rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.4));

  h2 {
    margin: 0;
    font-size: 1.1rem;
    font-weight: 700;
  }

  @media (max-width: 480px) {
    padding: 1.25rem 1rem;
  }
`

function RecapHome() {
  const platform = usePlatform()
  const year = recapSeasonYear() ?? dayjs().year()

  return (
    <Page>
      <Badge>
        <TbPlayerTrackPrevFilled size={26} aria-hidden />
      </Badge>
      <Heading>Chess Recap {year}</Heading>
      <Intro>
        Rewind a year of chess on Chess.com or Lichess: how many games, how
        often you won, your biggest day, your longest streak and how your rating
        moved, as story cards made to share. Free for any player, no sign-up.
      </Intro>

      <Picker>
        <h2>Whose {year}?</h2>
        <RecapPickerForm year={year} platform={platform} />
      </Picker>

      <FeatureGrid aria-label="What's in a recap">
        {INCLUDES.map(({ icon: Icon, title, desc, bg, fg }) => (
          <FeatureCard key={title}>
            <FeatureIcon $bg={bg} $fg={fg}>
              <Icon size={19} stroke={1.7} aria-hidden />
            </FeatureIcon>
            <div>
              <FeatureTitle>{title}</FeatureTitle>
              <FeatureDesc>{desc}</FeatureDesc>
            </div>
          </FeatureCard>
        ))}
      </FeatureGrid>
    </Page>
  )
}

export default RecapHome
