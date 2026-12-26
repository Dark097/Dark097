import sharp from 'sharp'
import config from './config.json' with { type: 'json' }
import { pixel, repeat, group, icon, fit } from './art.mjs'
import { random } from './metrics.mjs'

// Each row is a five-bit mask. Keep the whole alphabet so the config can be edited.
const letters = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[31,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,27,17], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31]
}
const { photo } = config
const image = sharp(new URL(photo.file, import.meta.url).pathname).autoOrient()
if (photo.crop) image.extract(photo.crop)
const luminance = await image.resize(40, 40).greyscale().raw().toBuffer()

function inside(x, y, outline) {
  if (!outline) return true
  let hit = false
  outline.forEach(([a,b], i) => {
    const [c,d] = outline.at(i - 1)
    if ((b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b)) hit = !hit
  })
  return hit
}

function mix(a, b) {
  return '#' + [1, 3, 5].map(i => {
    const channel = hex => parseInt(hex.slice(i, i + 2), 16)
    return Math.round((channel(a) + channel(b)) / 2).toString(16).padStart(2, '0')
  }).join('')
}

function portrait({ s, ink }, dark) {
  const shades = [mix(s[0], s[1]), s[1], mix(s[1], s[2]), s[2], s[3], s[4], mix(ink, s[4])]
  if (dark) {
    shades[1] = mix(s[1], s[2])
    shades[2] = s[2]
    shades[3] = s[3]
    shades[4] = mix(s[3], s[4])
  } else shades.reverse()
  const diagonals = Array(79).fill('')
  luminance.forEach((v, i) => {
    const x = i % 40, y = Math.floor(i / 40)
    const shade = [36, 63, 96, 133, 165, 200].filter(n => v >= n).length
    const fill = inside(x + .5, y + .5, photo.silhouette) ? shades[shade] : s[0]
    diagonals[x + y] += pixel(40 + x * 8.6, 39 + y * 8.6, 7.45, fill)
  })
  return diagonals.map((body, i) => group(body, i * 15, 'pop')).join('')
}

export function header(d, dark) {
  const { s, ink, secondary, text } = d
  const name = config.name.trim().toUpperCase()
  const cols = Math.max(31, name.length * 6 + 3)
  const step = 806 / cols, offset = (cols - (6 * name.length - 1)) / 2
  const noise = random(908)
  let body = portrait(d, dark)
  const size = Math.floor(step * .85)
  const pos = (x, y, color, delay, type) => pixel(438 + x * step, 177 + (y - 5) * step - size / 2, size, color, delay, type)
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < 11; y++) {
      const i = x - offset
      const bit = letters[name[Math.floor(i / 6)]]?.[y - 2] & (16 >> (i % 6))
      const level = noise()
      const background = level < .76 ? s[0] : level < .965 ? mix(s[0], s[1]) : s[1]
      body += pos(x, y, background, 11 * x + 16 * y, level < .86 ? 'pop' : 'spark')
      if (bit) body += pos(x, y, dark ? s[4] : s[3], 420 + x * 40 + y * 6, 'lit')
    }
  }
  const css = `.spark{animation:spark 12s ease-out infinite both;transform-box:fill-box;transform-origin:center}
@keyframes spark{0%,100%{opacity:0;transform:scale(.2)}3%,5%{fill:${s[2]}}3%,82%{opacity:1;transform:none}10%,82%{fill:${mix(s[0], s[1])}}86%{opacity:0}}
.lit{animation:lit 12s ease-in-out infinite both;transform-box:fill-box;transform-origin:center}
@keyframes lit{0%,100%{opacity:0;transform:scale(.2)}3%,82%{opacity:1;transform:none}9%,16%{fill:${dark ? s[4] : s[3]}}12%{fill:${dark ? mix(s[4], ink) : s[2]}}86%{opacity:0}}`
  body += group(text(439, 378, '>', 38, s[4], 700)
    + text(480, 378, config.role, fit(config.role, 35, 310), ink, 700)
    + text(912, 376, '@' + config.username, 27, secondary, 500, 'middle')
    + icon('location', 1100, 349, 31, s[4]) + text(1143, 376, config.location, 29), 840)
  return { body, css, height: 420, alt: `${name} (@${config.username}) · ${config.role} · ${config.location}` }
}
