import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { sfx, unlockAudio } from './lib/sound'

document.addEventListener('pointerdown', unlockAudio)
// Every button clicks, except the ones with their own sound (data-quiet).
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest?.('button:not([data-quiet]):not(:disabled)')) sfx.tap()
})

export default mount(App, { target: document.getElementById('app')! })
