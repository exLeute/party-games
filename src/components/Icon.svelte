<script lang="ts">
  const PATHS = {
    settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
    back: 'M19 12H5M11 6l-6 6 6 6',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
    eyeOff: 'M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.9 0 3.5-.6 4.9-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2',
    pause: 'M9 6v12M15 6v12',
    check: 'M5 12.5l4.5 4.5L19 7',
    bubble: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    person: 'M12 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM12 8v7M12 15l-3.5 6M12 15l3.5 6M12 10.5L6.5 8M12 10.5L17 6',
    trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z',
    play: 'M8 5l11 7-11 7V5z',
    phone: 'M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM11 18.5h2',
    tiles: 'M2 8h5.5v8H2zM9.25 8h5.5v8h-5.5zM16.5 8H22v8h-5.5z',
    mini: 'M9 3h12v12h-6v6H3V9h6zM3 15h12M9 9h12M9 9v12M15 3v18',
    crossword: 'M9 3h6v6H9zM3 9h6v6H3zM9 9h6v6H9zM15 9h6v6h-6zM9 15h6v6H9z',
    help: 'M9.2 9.2a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2 1-1.2 1.9v.4M12 18v.1',
    prev: 'M15 6l-6 6 6 6',
    next: 'M9 6l6 6-6 6',
    erase: 'M9 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-7-7zM13 10l4 4M17 10l-4 4',
    enter: 'M20 5v6a3 3 0 0 1-3 3H6M10 10l-4 4 4 4',
    hat: 'M3.5 15.5h17a1.75 1.75 0 0 1 0 3.5h-17a1.75 1.75 0 0 1 0-3.5zM7 15.5V9.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v6M7 12.5h10',
    letter: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 17l3.5-10 3.5 10M9.7 13.5h4.6',
    medal: 'M8 3h8l-2 6h-4zM12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 13v4',
    bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
    snail: 'M3 18h14a4 4 0 0 0 4-4V9M14 18a5 5 0 1 1 0-10 3 3 0 0 1 0 6M19 9V5M21 9V6',
    skipicon: 'M5 5l8 7-8 7zM15 5v14',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.6.6.8 1.4.8 2.4h6c0-1 .2-1.8.8-2.4A6 6 0 0 0 12 3z',
    dice: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
    snake: 'M4 6h13a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h13M4 6h.01',
    exit: 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10',
    flame: 'M12 3c.5 3.5 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2.2 1.1-3.7 2.3-4.8.1 2 .9 3.1 2 3.3-.5-3 .1-6 .7-9z',
  }
  let { name, size = 22, stroke = 2.6 }: { name: keyof typeof PATHS; size?: number; stroke?: number } = $props()
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={PATHS[name]} />
</svg>
