import { t } from './i18n'
import { backOut, cubicIn } from 'svelte/easing'

export const TEAM_COLORS = ['var(--yellow)', 'var(--blue)', 'var(--green)', 'var(--pink)', 'var(--orange)', 'var(--purple)']

/** Svelte action for a screen: every `.scroll` area in it gets the app's own scroll look, the same on every
 *  phone: a hard ledge on each edge that has more content past it, a chunky thumb while scrolling, and a
 *  "More" chip until the first scroll. The parts are fixed overlays in <body>, so they never shift the layout. */
const KNOB = 7 // thumb width, as in app.css

export function scrollbars(page: HTMLElement) {
  // Screens that switch phases in place (the player games) add and drop scroll areas later, so keep in sync.
  const attached = new Map<HTMLElement, () => void>()
  const sync = () => {
    for (const [node, off] of attached) if (!page.contains(node)) { off(); attached.delete(node) }
    for (const node of page.querySelectorAll<HTMLElement>('.scroll')) if (!attached.has(node)) attached.set(node, attach(node))
  }
  sync()
  const mo = new MutationObserver(sync)
  mo.observe(page, { childList: true, subtree: true })
  return { destroy: () => { mo.disconnect(); attached.forEach((off) => off()) } }
}

function attach(node: HTMLElement) {
  {
    const el = (tag: string, cls: string) => {
      const e = document.createElement(tag)
      e.className = cls
      if (tag === 'div') e.setAttribute('aria-hidden', 'true')
      document.body.appendChild(e)
      return e
    }
    const top = el('div', 'ledge up')
    const bottom = el('div', 'ledge down')
    const knob = el('div', 'knob')
    const more = el('button', 'more-chip') as HTMLButtonElement
    more.type = 'button'
    more.innerHTML = `<span></span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`
    more.onclick = () => node.scrollBy({ top: node.clientHeight * 0.7, behavior: reduced() ? 'auto' : 'smooth' })
    let scrolled = false
    let hide: ReturnType<typeof setTimeout> | undefined

    const place = () => {
      const { scrollTop, scrollHeight, clientHeight } = node
      const r = node.getBoundingClientRect()
      const extra = scrollHeight - clientHeight
      Object.assign(top.style, { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px` })
      Object.assign(bottom.style, { top: `${r.bottom}px`, left: `${r.left}px`, width: `${r.width}px` })
      top.classList.toggle('on', scrollTop > 2)
      bottom.classList.toggle('on', extra - scrollTop > 2)
      if (extra > 1) {
        const h = Math.max(40, (clientHeight * clientHeight) / scrollHeight)
        const y = r.top + 10 + ((clientHeight - h - 20) * scrollTop) / extra
        // Centred in the gap between the cards' 5px shadows and the screen edge, so both gaps match.
        const gap = (parseFloat(getComputedStyle(node).paddingRight) - 5 - KNOB) / 2
        Object.assign(knob.style, { top: `${y}px`, left: `${r.right - gap - KNOB}px`, height: `${h}px` })
      }
      ;(more.firstChild as HTMLElement).textContent = t('moreBelow')
      Object.assign(more.style, { top: `${r.bottom - 62}px`, left: `${r.left + r.width / 2}px` })
      more.classList.toggle('on', !scrolled && extra - scrollTop > 40)
    }
    const onScroll = () => {
      scrolled = true
      place()
      knob.classList.add('on')
      clearTimeout(hide)
      hide = setTimeout(() => knob.classList.remove('on'), 900)
    }
    // Follow the screen's slide-in, then re-place whenever sizes or content change.
    let frame = 0
    const until = performance.now() + 450
    const follow = () => { place(); if (performance.now() < until) frame = requestAnimationFrame(follow) }
    follow()
    const ro = new ResizeObserver(place)
    ro.observe(node)
    const watch = () => { for (const c of node.children) ro.observe(c) }
    watch()
    const mo = new MutationObserver(() => { watch(); place() })
    mo.observe(node, { childList: true, subtree: true })
    node.addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', place)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(hide)
      ro.disconnect()
      mo.disconnect()
      node.removeEventListener('scroll', onScroll)
      removeEventListener('resize', place)
      for (const e of [top, bottom, knob, more]) e.remove()
    }
  }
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
export function toss(_: Element, { dir = 1, x = 0 } = {}) {
  // x: where a swiped card was let go, in px, so it carries on from the finger instead of jumping back.
  return {
    duration: reduced() ? 0 : 230,
    easing: cubicIn,
    css: (_t: number, u: number) =>
      `transform: translate(calc(${x}px + ${u * dir * 115}%), ${-u * 40}px) rotate(${x / 18 + u * dir * 22}deg); opacity: ${1 - u * 0.3}`,
  }
}
