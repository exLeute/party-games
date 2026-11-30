// Tiny synthesized sound effects: no audio files to download or cache.
import { settings } from './store.svelte'

let ctx: AudioContext | null = null

/** iOS only allows audio after a user gesture, so main.ts calls this on every tap. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* no Web Audio: stay silent */
  }
}

type Note = [freq: number, at: number, dur: number, type?: OscillatorType, vol?: number]

function play(notes: Note[]) {
  if (!settings.sound || !ctx) return
  const now = ctx.currentTime
  for (const [freq, at, dur, type = 'square', vol = 0.06] of notes) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now + at)
    gain.gain.setValueAtTime(vol, now + at)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + at)
    osc.stop(now + at + dur + 0.02)
  }
}

export function buzz(pattern: number | number[]) {
  if (settings.vibration && 'vibrate' in navigator) navigator.vibrate(pattern)
}

export const sfx = {
  tap: () => play([[520, 0, 0.035, 'triangle', 0.08]]),
  correct: () => { play([[660, 0, 0.08], [990, 0.07, 0.12]]); buzz(20) },
  skip: () => { play([[300, 0, 0.09, 'sawtooth', 0.04], [200, 0.07, 0.12, 'sawtooth', 0.04]]); buzz(10) },
  tick: () => play([[1200, 0, 0.03, 'square', 0.04]]),
  count: () => play([[440, 0, 0.09, 'square', 0.05]]),
  go: () => play([[880, 0, 0.18, 'square', 0.06]]),
  timeUp: () => { play([[220, 0, 0.18, 'sawtooth', 0.07], [165, 0.16, 0.3, 'sawtooth', 0.07]]); buzz([120, 60, 120]) },
  win: () => { play([[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.3]]); buzz([40, 40, 40, 40, 80]) },
}
