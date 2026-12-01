import { backOut, cubicIn } from 'svelte/easing'

export const TEAM_COLORS = ['var(--yellow)', 'var(--blue)', 'var(--green)', 'var(--pink)', 'var(--orange)', 'var(--purple)']

/** Svelte action for a screen: gives every scrolling area in it the app's own scrollbar,
 *  shown while scrolling, so it looks the same on every phone. */
export function scrollbars(page: HTMLElement) {
  const cleanups = [...page.querySelectorAll<HTMLElement>('.screen, .scroll')].map((node) => {
    const thumb = document.createElement('div')
    thumb.className = 'thumb'
    document.body.appendChild(thumb)
    let hide: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      const { scrollTop, scrollHeight, clientHeight } = node
      if (scrollHeight <= clientHeight + 1) return
      const r = node.getBoundingClientRect()
      const h = Math.max(36, (clientHeight * clientHeight) / scrollHeight)
      const top = r.top + 6 + ((clientHeight - h - 12) * scrollTop) / (scrollHeight - clientHeight)
      Object.assign(thumb.style, { top: `${top}px`, left: `${r.right - 9}px`, height: `${h}px`, opacity: '1' })
      clearTimeout(hide)
      hide = setTimeout(() => (thumb.style.opacity = '0'), 800)
    }
    node.addEventListener('scroll', update, { passive: true })
    return () => {
      node.removeEventListener('scroll', update)
      clearTimeout(hide)
      thumb.remove()
    }
  })
  return { destroy: () => cleanups.forEach((c) => c()) }
}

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

/** Svelte action for a `.shade` box around one `.scroll`: marks which edges have more content past them,
 *  so CSS can show a soft ledge there instead of cutting the list off hard. */
export function shade(box: HTMLElement) {
  const sc = box.firstElementChild as HTMLElement
  const update = () => {
    box.classList.toggle('more-up', sc.scrollTop > 2)
    box.classList.toggle('more-down', sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2)
  }
  const ro = new ResizeObserver(update)
  ro.observe(sc)
  for (const child of sc.children) ro.observe(child)
  sc.addEventListener('scroll', update, { passive: true })
  update()
  return { destroy: () => { ro.disconnect(); sc.removeEventListener('scroll', update) } }
}
