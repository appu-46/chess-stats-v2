// Board sounds for the game viewer, made in the browser with the Web Audio
// API rather than shipped as files: a dry wooden "tock" for a move, a
// sharper clack for a capture, a brighter tock for check, a deeper one for
// castling and a soft, low chime when the game ends. Off when the user has muted them.

export type MoveSound = 'move' | 'capture' | 'check' | 'castle' | 'end'

// Which sound a move makes, from its notation ("Nxf7+", "O-O").
export function soundFor(san: string): MoveSound {
  if (san.includes('#') || san.includes('+')) return 'check'
  if (san.startsWith('O-O')) return 'castle'
  if (san.includes('x')) return 'capture'
  return 'move'
}

const MUTED_KEY = 'board-sounds-muted'

export function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === 'true'
  } catch {
    return false
  }
}

export function storeMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTED_KEY, String(muted))
  } catch {
    // Private mode etc.: the choice lasts until the page closes.
  }
}

let context: AudioContext | null = null

// One context for the page, started on the first sound (browsers only
// allow audio after the user has interacted, which stepping through a game
// always is).
function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  return context
}

// The "strike" that sets the wood ringing: a smooth pulse a couple of
// milliseconds long. The same every time, so every hit is as loud as the
// last (noise here made some hits twice as loud as others).
function strike(ctx: AudioContext, length = 0.0015) {
  const buffer = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * length),
    ctx.sampleRate,
  )
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++)
    data[i] = Math.sin((Math.PI * i) / data.length)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  return source
}

// A piece landing on a wooden board: a strike rings a few resonances
// tuned like a small block of wood (a woodblock, as drum machines make
// it), with a crisp click on top. `tone` sets how high the wood sounds;
// each hit is nudged a little so repeated moves don't sound mechanical.
function tock(
  ctx: AudioContext,
  at: number,
  { tone, volume, click }: { tone: number; volume: number; click: number },
) {
  const pitch = tone * (0.97 + Math.random() * 0.06)
  const source = strike(ctx)
  const destination = ctx.destination

  // The wood: three resonances, damped quickly as wood is.
  for (const [ratio, q, level] of [
    [1, 9, 1],
    [2.3, 11, 0.45],
    [3.9, 13, 0.2],
  ]) {
    const mode = ctx.createBiquadFilter()
    mode.type = 'bandpass'
    mode.frequency.value = pitch * ratio
    mode.Q.value = q
    const gain = ctx.createGain()
    gain.gain.value = volume * level * 6
    source.connect(mode).connect(gain).connect(destination)
  }

  // The contact: only the very top of the strike.
  const high = ctx.createBiquadFilter()
  high.type = 'highpass'
  high.frequency.value = 3000
  const clickGain = ctx.createGain()
  clickGain.gain.value = volume * click
  source.connect(high).connect(clickGain).connect(destination)

  source.start(at)
}

// Two soft, low bell notes for the end of the game.
function chime(ctx: AudioContext, at: number) {
  for (const [offset, frequency] of [
    [0, 392],
    [0.16, 587.33],
  ]) {
    const tone = ctx.createOscillator()
    tone.type = 'sine'
    tone.frequency.value = frequency
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at + offset)
    gain.gain.exponentialRampToValueAtTime(0.22, at + offset + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + offset + 0.9)
    tone.connect(gain).connect(ctx.destination)
    tone.start(at + offset)
    tone.stop(at + offset + 0.95)
  }
}

export function playSound(sound: MoveSound) {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime + 0.005
  switch (sound) {
    case 'move':
      tock(ctx, now, { tone: 620, volume: 0.55, click: 0.25 })
      break
    // One sound per move, even when two pieces move: a second hit made
    // it feel like two moves had gone by. Told apart by tone instead.
    case 'capture':
      // Firmer and sharper.
      tock(ctx, now, { tone: 760, volume: 0.75, click: 0.6 })
      break
    case 'check':
      tock(ctx, now, { tone: 820, volume: 1, click: 0.45 })
      break
    case 'castle':
      // Deeper and softer.
      tock(ctx, now, { tone: 480, volume: 0.6, click: 0.15 })
      break
    case 'end':
      chime(ctx, now)
      break
  }
}
