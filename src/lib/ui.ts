import { backOut, cubicIn } from 'svelte/easing'

export const TEAM_COLORS = ['var(--yellow)', 'var(--blue)', 'var(--green)', 'var(--pink)', 'var(--orange)', 'var(--purple)']

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function screenIn(_: Element) {
  return {
    duration: reduced() ? 0 : 260,
    easing: backOut,
    css: (t: number) => `transform: translateX(${(1 - t) * 36}px) scale(${0.97 + 0.03 * t}); opacity: ${t}`,
  }
}

export function popIn(_: Element, { delay = 0 } = {}) {
  return {
    delay,
    duration: reduced() ? 0 : 300,
    easing: backOut,
    css: (t: number) => `transform: scale(${0.5 + 0.5 * t}) rotate(${(1 - t) * -8}deg); opacity: ${t}`,
  }
}

/** Word card leaving: thrown right for "got it", left for "skip". */
export function toss(_: Element, { dir = 1 } = {}) {
  return {
    duration: reduced() ? 0 : 230,
    easing: cubicIn,
    css: (_t: number, u: number) =>
      `transform: translate(${u * dir * 115}%, ${-u * 40}px) rotate(${u * dir * 22}deg); opacity: ${1 - u * 0.3}`,
  }
}
