import { describe, expect, it } from 'vitest'
import { soundFor } from './moveSounds'

describe('soundFor', () => {
  it('knocks for a plain move', () => {
    expect(soundFor('e4')).toBe('move')
    expect(soundFor('Nf3')).toBe('move')
    expect(soundFor('e8=Q')).toBe('move')
  })

  it('tells captures, castling and check apart', () => {
    expect(soundFor('Bxf7')).toBe('capture')
    expect(soundFor('O-O')).toBe('castle')
    expect(soundFor('O-O-O')).toBe('castle')
    expect(soundFor('Qh5+')).toBe('check')
  })

  it('lets check (or mate) win over capture and castling', () => {
    expect(soundFor('Qxf7#')).toBe('check')
    expect(soundFor('Nxe5+')).toBe('check')
    expect(soundFor('O-O+')).toBe('check')
  })
})
