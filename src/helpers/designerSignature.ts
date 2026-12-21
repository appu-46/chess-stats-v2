// "Designer's signature": clicking the sidebar's knight 7 times within 5
// seconds swaps it for a pencil sketch of itself (and back). A nod to the
// author's years as a graphic designer and pencil portrait artist.

export const CLICKS_TO_TOGGLE = 7
// All of the clicks that toggle must fall within this window...
export const BURST_WINDOW_MS = 5000
// ...and a click this soon after the last one continues the burst rather
// than starting a new one. Only a burst's first click goes home; the rest
// just count. Kept short so a normal "back home" click a few seconds
// after another still navigates.
export const FOLLOW_UP_MS = 1000

export const NOTE_MS = 3500

export const SKETCH_NOTE = 'Before the code, there was the pencil. — AP'
export const PIXELS_NOTE = 'Back to pixels.'

export type Burst = { times: Array<number>; last: number | null }

export const EMPTY_BURST: Burst = { times: [], last: null }

// Counts one click. `followUp`: part of a burst already under way, so it
// shouldn't navigate. `toggle`: this click completes the burst.
export function registerClick(burst: Burst, now: number) {
  const followUp = burst.last !== null && now - burst.last <= FOLLOW_UP_MS
  const times = (followUp ? [...burst.times, now] : [now]).filter(
    (time) => now - time <= BURST_WINDOW_MS,
  )
  const toggle = times.length >= CLICKS_TO_TOGGLE
  return {
    // A finished burst starts counting again from nothing; clicks that
    // follow it closely still don't navigate.
    burst: { times: toggle ? [] : times, last: now },
    followUp,
    toggle,
  }
}

const STORAGE_KEY = 'designer-signature'

// Storage can throw (private modes, blocked cookies): the sketch then
// just doesn't survive a reload.
export function readSketched() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'sketch'
  } catch {
    return false
  }
}

export function storeSketched(sketched: boolean) {
  try {
    if (sketched) localStorage.setItem(STORAGE_KEY, 'sketch')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Not saved; it still works for this visit.
  }
}
