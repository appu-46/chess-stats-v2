// The click counting, saved state and note for the knight logos'
// "designer's signature" (helpers/designerSignature.ts). Every knight
// (sidebar, home page title, phone header) shares one sketched state, so
// signing any of them sketches them all; each counts its own clicks and
// shows its own note.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  EMPTY_BURST,
  NOTE_MS,
  PIXELS_NOTE,
  SKETCH_NOTE,
  readSketched,
  registerClick,
  storeSketched,
} from '../helpers/designerSignature'
import type { MouseEvent } from 'react'

let sketchedNow = readSketched()
const listeners = new Set<() => void>()

// The rest of the app's icons follow the knight (GlobalStyle).
function markDocument() {
  document.documentElement.toggleAttribute('data-sketch', sketchedNow)
}
markDocument()

function setSketched(next: boolean) {
  sketchedNow = next
  storeSketched(next)
  markDocument()
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSketched = () => sketchedNow

// The note's handwriting, fetched only once someone is clicking away at
// a logo (a few clicks in), so nobody else downloads it.
const FONT_ID = 'designer-signature-font'
function loadHandwriting() {
  if (document.getElementById(FONT_ID)) return
  const link = document.createElement('link')
  link.id = FONT_ID
  link.rel = 'stylesheet'
  link.href =
    'https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap'
  document.head.appendChild(link)
}

export function useSketched() {
  return useSyncExternalStore(subscribe, getSketched)
}

function useDesignerSignature() {
  const sketched = useSketched()
  // Only the knight that was signed draws its sketch in; the others, and
  // a reload, show it finished.
  const [justToggled, setJustToggled] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const burst = useRef(EMPTY_BURST)
  const noteTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(noteTimer.current), [])

  function onLogoClick(event: MouseEvent) {
    // Opening home in a new tab isn't part of the game.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    const result = registerClick(burst.current, Date.now())
    burst.current = result.burst
    // Rapid follow-up clicks only count; the first one already went home.
    if (result.followUp) event.preventDefault()
    if (result.burst.times.length >= 3) loadHandwriting()
    if (!result.toggle) return

    const next = !sketchedNow
    setSketched(next)
    setJustToggled(true)
    setNote(next ? SKETCH_NOTE : PIXELS_NOTE)
    window.clearTimeout(noteTimer.current)
    noteTimer.current = window.setTimeout(() => setNote(null), NOTE_MS)
  }

  return { sketched, justToggled, note, onLogoClick }
}

export type DesignerSignature = ReturnType<typeof useDesignerSignature>

export default useDesignerSignature
