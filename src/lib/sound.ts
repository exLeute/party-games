// Tiny synthesized sound effects: no audio files to download or cache.
import { settings } from './store.svelte'

let ctx: AudioContext | null = null
let out: AudioNode | null = null

/** A limiter in front of the speaker, so sounds that land together can never add up to a loud blast. */
function output() {
  if (!out) {
    const c = ctx!.createDynamicsCompressor()
    c.threshold.value = -10
    c.knee.value = 0
    c.ratio.value = 20
    c.attack.value = 0.002
    c.release.value = 0.15
    c.connect(ctx!.destination)
    out = c
  }
  return out
}

// Some Android phones play the first sound after the speaker stream (re)starts much louder than usual.
// So the stream never goes quiet while the app is open (an inaudible hum keeps it open), and after it
// starts, effects wait a moment until it has settled. Sounds only play while the audio clock really runs.
let settledAt = 0
const ready = () => settings.sound && ctx?.state === 'running' && performance.now() >= settledAt

function start(c: AudioContext) {
  const hum = c.createOscillator()
  const gain = c.createGain()
  hum.frequency.value = 30 // below what phone speakers can play, and far below hearing at this level
  gain.gain.value = 0.0003
  hum.connect(gain).connect(c.destination)
  hum.start()
  c.onstatechange = () => { if (c.state === 'running') settledAt = performance.now() + 300 }
  if (c.state === 'running') settledAt = performance.now() + 300
}

// Rest the audio while the app is hidden; the next tap wakes it (unlockAudio).
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ctx?.state === 'running') void ctx.suspend()
})

/** iOS only allows audio after a user gesture, so main.ts calls this on every tap. */
export function unlockAudio() {
  try {
    if (!ctx) start((ctx = new AudioContext()))
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* no Web Audio: stay silent */
  }
}

type Note = [freq: number, at: number, dur: number, type?: OscillatorType, vol?: number]

// Sounds start a moment ahead of the audio clock. Scheduled exactly "now", a short sound on Android
// lost its start to clock jitter and came out quieter than usual, except right after the app woke up.
const lead = () => ctx!.currentTime + 0.03
/** Fade in over 4 ms (no click), then decay to silence. */
function envelope(gain: GainNode, at: number, dur: number, vol: number) {
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.linearRampToValueAtTime(vol, at + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur)
}

function play(notes: Note[]) {
  if (!ready()) return
  const c = ctx!
  const now = lead()
  for (const [freq, at, dur, type = 'square', vol = 0.06] of notes) {
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now + at)
    envelope(gain, now + at, dur, vol)
    osc.connect(gain).connect(output())
    osc.start(now + at)
    osc.stop(now + at + dur + 0.02)
  }
}

/** Band-passed white noise sweeping from → to Hz: whooshes, swishes and crashes. */
function noise(at: number, dur: number, from: number, to: number, vol = 0.08) {
  if (!ready()) return
  const c = ctx!
  const now = lead()
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  const filter = c.createBiquadFilter()
  const gain = c.createGain()
  src.buffer = buf
  filter.type = 'bandpass'
  filter.Q.value = 1.2
  filter.frequency.setValueAtTime(from, now + at)
  filter.frequency.exponentialRampToValueAtTime(to, now + at + dur)
  envelope(gain, now + at, dur, vol)
  src.connect(filter).connect(gain).connect(output())
  src.start(now + at)
}

export function buzz(pattern: number | number[]) {
  if (settings.vibration && 'vibrate' in navigator) navigator.vibrate(pattern)
}

const semi = (f: number, n: number) => f * 2 ** (n / 12)

export const sfx = {
  // Up where phone speakers are loud (a 520 Hz blip barely came through), still softer than the countdown.
  tap: () => play([[1050, 0, 0.06, 'triangle', 0.13], [2100, 0, 0.025, 'sine', 0.025]]),
  /** Climbs a semitone per word in a streak, so a hot run audibly builds. */
  correct: (streak = 1) => {
    const up = Math.min(streak - 1, 12)
    play([[semi(660, up), 0, 0.08], [semi(990, up), 0.07, 0.12], [semi(1320, up), 0.07, 0.1, 'triangle', 0.03]])
    buzz(streak >= 3 ? [15, 30, 25] : 18)
  },
  fire: () => {
    noise(0, 0.35, 400, 4000, 0.07)
    play([[784, 0.05, 0.08], [988, 0.12, 0.08], [1319, 0.19, 0.18, 'square', 0.05], [1568, 0.19, 0.18, 'triangle', 0.04]])
    buzz([20, 40, 20, 40, 60])
  },
  skip: () => {
    noise(0, 0.16, 2500, 500, 0.05)
    play([[300, 0, 0.09, 'sawtooth', 0.035], [200, 0.07, 0.12, 'sawtooth', 0.035]])
    buzz([10, 50, 10])
  },
  /** A soft low bonk for a wrong guess: noticeable, never harsh. */
  miss: () => play([[392, 0, 0.08, 'triangle', 0.13], [294, 0.06, 0.12, 'triangle', 0.12], [784, 0, 0.04, 'square', 0.015]]),
  /** Last seconds: higher ticks plus a light tap so the holder feels the pressure. */
  tick: (s: number) => { play([[s <= 3 ? 1500 : 1200, 0, 0.03, 'square', 0.04]]); if (s <= 3) buzz(12) },
  count: () => { play([[440, 0, 0.09, 'square', 0.05]]); buzz(15) },
  go: () => { play([[880, 0, 0.18, 'square', 0.06], [1320, 0, 0.18, 'triangle', 0.03]]); noise(0, 0.25, 600, 3000, 0.05); buzz(40) },
  timeUp: () => {
    noise(0, 0.5, 1500, 120, 0.12)
    play([[220, 0, 0.18, 'sawtooth', 0.07], [165, 0.16, 0.3, 'sawtooth', 0.07], [82, 0, 0.45, 'sine', 0.12]])
    buzz([200, 80, 120, 80, 300])
  },
  /** The bomb's clock: alternating tick and tock, so it sounds mechanical rather than like the round timer. */
  bomb: (tock: boolean) => play([[tock ? 1400 : 1900, 0, 0.022, 'square', 0.045], [tock ? 700 : 950, 0, 0.03, 'triangle', 0.08]]),
  boom: () => {
    noise(0, 1.3, 1800, 50, 0.3)
    noise(0.02, 0.5, 300, 60, 0.25)
    play([[110, 0, 0.6, 'sawtooth', 0.12], [55, 0, 1.1, 'sine', 0.3], [80, 0.05, 0.8, 'square', 0.06]])
    buzz([500, 80, 250])
  },
  win: () => {
    noise(0, 0.4, 500, 5000, 0.05)
    play([[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.3], [1319, 0.3, 0.3, 'triangle', 0.04]])
    buzz([40, 40, 40, 40, 80, 60, 160])
  },
}
