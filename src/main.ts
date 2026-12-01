import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { sfx, unlockAudio } from './lib/sound'

document.addEventListener('pointerdown', unlockAudio)
// Every button clicks, except the ones with their own sound (data-quiet).
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest?.('button:not([data-quiet]):not(:disabled)')) sfx.tap()
})

// No long-press menus, and no pinch zoom on iOS (it ignores user-scalable=no).
document.addEventListener('contextmenu', (e) => {
  if (!(e.target as Element).closest?.('input')) e.preventDefault()
})
document.addEventListener('gesturestart', (e) => e.preventDefault())

// Android, installed app: coming back from the app switcher can leave a black strip where the status bar
// sits until the system bars are toggled. Asking for fullscreen again on the next tap hides it
// (the browser only allows that during a tap).
let refullscreen = false
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement) refullscreen = true
})
document.addEventListener('pointerup', () => {
  if (!refullscreen) return
  refullscreen = false
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {})
})

export default mount(App, { target: document.getElementById('app')! })
