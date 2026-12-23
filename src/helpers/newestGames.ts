import {
  ratingChangeTracker,
  transformChessComGame,
  transformLichessGame,
} from './transformGame'
import type {
  ChessComGame,
  LichessGame,
  TransformedGame,
} from './transformGame'
import type { RawGame } from '../services/apiPlayer'
import type { Platform } from './platform'

// How many of the newest games the profile's filters search.
export const RECENT_POOL = 100

// How many to ask for first. Chess.com sends whole months whatever the
// count, so all of them; Lichess sends games one by one, so just enough
// to fill the profile's table, with a couple spare in case one can't be
// parsed. The share card asks for the same, to share the cached request.
export function firstFetch(platform: Platform) {
  return platform === 'lichess' ? 10 : RECENT_POOL
}

// The newest `count` of a handful of raw games (as fetchLatestGames returns
// them, oldest first), transformed, newest first. Small lists only: this
// runs inline rather than through useProgressiveTransform's chunked loop.
export function newestGames(
  games: Array<RawGame>,
  lowerUsername: string,
  platform: Platform,
  count: number,
): Array<TransformedGame> {
  const transformed: Array<TransformedGame> = []
  const trackRatingChange = ratingChangeTracker()
  for (const game of games) {
    try {
      const result =
        platform === 'lichess'
          ? transformLichessGame(game as LichessGame, lowerUsername)
          : transformChessComGame(game as ChessComGame, lowerUsername)
      if (!result) continue
      if (platform === 'chess.com') trackRatingChange(result)
      transformed.push(result)
    } catch (error) {
      console.error(error)
    }
  }
  return transformed.slice(-count).reverse()
}
