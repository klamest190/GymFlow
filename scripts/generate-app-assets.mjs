// Source images for the native app icons and splash screens, drawn from the same weight plate as
// public/icon.svg. Writes assets/*.png; `npm run cap:assets` then renders every size for iOS and
// Android from them. Run again after changing the plate: node scripts/generate-app-assets.mjs
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'

const PLATE = '#f2c200'
const RING = '#1c1f22'
const HUB = '#2a2f33'
const ICON_BG = '#16191b'
const SPLASH_BG = '#0c1120' // the dark theme's page colour

/** The plate on a 512 grid, `r` = outer radius. */
const plate = (r) => {
  const k = r / 176
  return `<circle cx="256" cy="256" r="${r}" fill="${PLATE}"/>
    <circle cx="256" cy="256" r="${147 * k}" fill="none" stroke="${RING}" stroke-opacity="0.28" stroke-width="${6 * k}"/>
    <circle cx="256" cy="256" r="${56 * k}" fill="${HUB}"/>
    <circle cx="256" cy="256" r="${24 * k}" fill="${ICON_BG}"/>`
}
const svg = (body, background) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${
    background ? `<rect width="512" height="512" fill="${background}"/>` : ''
  }${body}</svg>`)

mkdirSync('assets', { recursive: true })
const png = (input, size, file, flatten) => {
  let image = sharp(input, { density: 600 }).resize(size, size)
  // The App Store rejects icons with an alpha channel.
  if (flatten) image = image.flatten({ background: flatten }).removeAlpha()
  return image.png().toFile(`assets/${file}`)
}

await Promise.all([
  // iOS masks the corners itself: full-bleed square, no transparency.
  png(svg(plate(176), ICON_BG), 1024, 'icon-only.png', ICON_BG),
  // Android adaptive icon: the plate inside the 66 % safe zone, on its own background layer.
  png(svg(plate(150)), 1024, 'icon-foreground.png'),
  png(svg('', ICON_BG), 1024, 'icon-background.png', ICON_BG),
  // Splash: a small plate in the middle of the app's background.
  png(svg(plate(48), SPLASH_BG), 2732, 'splash.png', SPLASH_BG),
  png(svg(plate(48), SPLASH_BG), 2732, 'splash-dark.png', SPLASH_BG),
])
console.log('assets/: icon-only, icon-foreground, icon-background, splash, splash-dark')
