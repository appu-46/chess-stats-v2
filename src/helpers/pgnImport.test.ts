import { describe, expect, it } from 'vitest'
import {
  countPlies,
  gamePlatform,
  gameSourceUrl,
  pastedLink,
  readGame,
  readGames,
  splitPgn,
  toViewerGame,
} from './pgnImport'

const CHESS_COM = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2024.03.15"]
[White "hikaru"]
[Black "someone"]
[Result "0-1"]
[WhiteElo "3200"]
[BlackElo "?"]
[ECOUrl "https://www.chess.com/openings/Sicilian-Defense-2.Nf3"]
[Termination "someone won by resignation"]
[Link "https://www.chess.com/game/live/123456"]

1. e4 {[%clk 0:02:59.9]} 1... c5 {[%clk 0:02:59.1]} 2. Nf3 {[%clk 0:02:58]} 0-1`

const LICHESS = `[Event "Rated blitz game"]
[Site "https://lichess.org/AbCd1234"]
[White "DrNykterstein"]
[Black "Anonymous"]
[Result "1-0"]
[Termination "Normal"]
[Opening "Italian Game"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 1-0`

describe('splitPgn', () => {
  it('splits a file into its games', () => {
    expect(splitPgn(`${CHESS_COM}\n\n${LICHESS}\n`)).toEqual([
      CHESS_COM,
      LICHESS,
    ])
  })

  it('splits games with no blank line between them', () => {
    const games = splitPgn(
      '[White "a"]\n1. e4 e5 1-0\n[White "b"]\n1. d4 d5 0-1',
    )
    expect(games).toHaveLength(2)
    expect(games[1]).toContain('[White "b"]')
  })

  it('reads a bare move list as one game', () => {
    expect(splitPgn('1. e4 e5 2. Nf3')).toEqual(['1. e4 e5 2. Nf3'])
  })

  it('handles Windows line ends and a byte-order mark', () => {
    const text = '﻿' + `${CHESS_COM}\n\n${LICHESS}`.replace(/\n/g, '\r\n')
    expect(splitPgn(text)).toHaveLength(2)
  })

  it('drops text with no moves', () => {
    expect(splitPgn('[White "a"]\n[Black "b"]')).toEqual([])
    expect(splitPgn('   ')).toEqual([])
  })
})

describe('countPlies', () => {
  it('counts the main line only', () => {
    expect(countPlies(CHESS_COM)).toBe(3)
    expect(
      countPlies('1. e4 (1. d4 d5 (1... Nf6)) 1... e5 $1 2. O-O-O; note\n*'),
    ).toBe(3)
  })

  it('counts castling written with zeros', () => {
    expect(countPlies('1. e4 e5 2. 0-0')).toBe(3)
  })
})

describe('readGame', () => {
  it('reads the players, result and date', () => {
    const game = readGame(CHESS_COM)
    expect(game).toMatchObject({
      white: 'hikaru',
      black: 'someone',
      result: '0-1',
      date: '2024.03.15',
      event: 'Live Chess',
      moveCount: 2,
    })
  })

  it('names unknown players by colour', () => {
    const game = readGame('[White "?"]\n\n1. e4')
    expect(game.white).toBe('White')
    expect(game.black).toBe('Black')
    expect(game.result).toBe('*')
    expect(game.date).toBeNull()
  })

  it('unescapes quotes in tags', () => {
    expect(readGame('[White "The \\"Best\\""]\n\n1. e4').white).toBe(
      'The "Best"',
    )
  })
})

describe('toViewerGame', () => {
  it('fills the viewer from a chess.com PGN', () => {
    const game = toViewerGame(readGame(CHESS_COM))
    expect(game).toMatchObject({
      whitePlayer: 'hikaru',
      WhiteElo: '3200',
      BlackElo: '',
      Result: '0-1',
      Termination: 'someone won by resignation',
      opening: 'Sicilian Defense',
      url: 'https://www.chess.com/game/live/123456',
      moves: CHESS_COM,
    })
  })

  it('drops lichess\'s uninformative "Normal" ending', () => {
    const game = toViewerGame(readGame(LICHESS))
    expect(game.Termination).toBe('')
    expect(game.opening).toBe('Italian Game')
    expect(game.url).toBe('https://lichess.org/AbCd1234')
  })
})

describe('gamePlatform / gameSourceUrl', () => {
  it('knows the two sites', () => {
    expect(gamePlatform(readGame(CHESS_COM).headers)).toBe('chess.com')
    expect(gamePlatform(readGame(LICHESS).headers)).toBe('lichess')
    expect(gamePlatform({ Site: 'Paris FRA' })).toBeNull()
  })

  it('only takes real addresses', () => {
    expect(gameSourceUrl({ Site: 'Chess.com' })).toBe('')
    expect(gameSourceUrl({ Site: 'Paris FRA' })).toBe('')
  })
})

describe('pastedLink', () => {
  it('recognises a Lichess game', () => {
    expect(pastedLink(' https://lichess.org/AbCd1234/black#12 ')).toEqual({
      kind: 'lichess',
      id: 'AbCd1234',
    })
    expect(pastedLink('https://lichess.org/AbCd1234wXyZ')).toEqual({
      kind: 'lichess',
      id: 'AbCd1234',
    })
  })

  it('recognises a chess.com link', () => {
    expect(pastedLink('https://www.chess.com/game/live/123')).toEqual({
      kind: 'chess.com',
    })
  })

  it('leaves everything else alone', () => {
    expect(pastedLink('https://lichess.org/training')).toBeNull()
    expect(pastedLink('1. e4 e5')).toBeNull()
    expect(pastedLink(CHESS_COM)).toBeNull()
  })
})

describe('readGames', () => {
  it('reads every game in order', () => {
    expect(
      readGames(`${CHESS_COM}\n\n${LICHESS}`).map((game) => game.white),
    ).toEqual(['hikaru', 'DrNykterstein'])
  })
})
