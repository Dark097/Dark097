import { readFile } from 'node:fs/promises'
import subsetFont from 'subset-font'
import * as icons from 'simple-icons'

export const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
export const round = n => Math.round(n * 100) / 100
export const fit = (value, size, width) => Math.min(size, Math.floor(width / (String(value).length * 0.6)))
export const box = (x, y, w, h, fill, r = 0, stroke) =>
  `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="2"` : ''}/>`
export const group = (body, delay = 0, type = 'rise') =>
  `<g class="${type}" style="animation-delay:${Math.round(delay)}ms">${body}</g>`
export const pixel = (x, y, size, color, delay, type = 'pop') =>
  `<rect x="${round(x)}" y="${round(y)}" width="${size}" height="${size}" rx="${round(size * 0.15)}" fill="${color}"${delay == null ? '' : ` class="${type}" style="animation-delay:${Math.round(delay)}ms"`}/>`

const paths = {
  chromadb: 'M2 6Q12 -1 22 6V18Q12 25 2 18ZM2 6Q12 13 22 6M2 12Q12 19 22 12',
  networkx: 'M2 3h5v5H2zM16 2h5v5h-5zM10 16h5v5h-5zM7 5h9M5 8l6 8M19 7l-5 9',
  fastembed: 'M2 5h9M1 10h6M3 15h4M16 2 8 13h6l-2 9 10-13h-7Z',
  linkedin: 'M2 2h20v20H2zM7 10v7M7 6v1M11 10v7M11 13c0-4 6-4 6 0v4',
  repositories: 'M5 3h14v18H5a2 2 0 0 1 0-4h14M3 19V5q0-2 2-2M9 3v8l3-2 3 2V3',
  arrow: 'M5 19 19 5M6 5h13v13',
  location: 'M12 22C10 19 4 14 4 9a8 8 0 1 1 16 0c0 5-6 10-8 13ZM10 7h4v4h-4z',
  generic: 'M7 5 1 12l6 7m10-14 6 7-6 7M14 3l-4 18'
}

export function icon(name, x, y, size, color) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '')
  const logo = icons['si' + slug[0]?.toUpperCase() + slug.slice(1)]
  const path = logo ? `fill="${color}" d="${logo.path}"` :
    `fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round" d="${paths[slug] ?? paths.generic}"`
  return `<path transform="translate(${x} ${y}) scale(${size / 24})" ${path}/>`
}

const moves = {
  rise: 'translateY(10px)', pop: 'scale(.12)', flip: 'rotateY(90deg)',
  drop: 'translateY(-40px)', draw: 'scaleY(0)'
}
const motion = Object.entries(moves).map(([name, transform]) => `
.${name}{animation:${name} 12s ease-out infinite both;transform-box:fill-box;transform-origin:${name === 'draw' ? 'top' : 'center'}}
@keyframes ${name}{0%,100%{opacity:0;transform:${transform}}3%,79%{opacity:1;transform:none}83%{opacity:0;transform:scale(.85)}}`).join('')

const font = weight => readFile(new URL(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`, import.meta.url))
const fonts = { 500: await font(500), 700: await font(700) }
const cache = new Map()

// Subset each weight independently. The two themes share the same font bytes.
async function face(weight, chars) {
  const alphabet = [...new Set(chars)].sort().join('')
  if (!alphabet) return ''
  const key = weight + alphabet
  if (!cache.has(key)) {
    const bytes = await subsetFont(fonts[weight], alphabet, { targetFormat: 'woff2' })
    cache.set(key, `@font-face{font-family:"JetBrains Mono";font-weight:${weight};src:url(data:font/woff2;base64,${bytes.toString('base64')}) format("woff2")}`)
  }
  return cache.get(key)
}

export function drawing(theme) {
  const { card, border, secondary, text: ink, squares: s } = theme
  const chars = { 500: '', 700: '' }
  function text(x, y, value, size = 23, fill = ink, weight = 500, anchor = 'start') {
    // JetBrains Mono's Latin set lacks the Indian rupee. Draw it in one monospace cell.
    const [before, after] = String(value).split('₹')
    if (after !== undefined) {
      const at = x + before.length * size * 0.6
      return text(x, y, before, size, fill, weight) +
        `<path transform="translate(${at} ${y - .73 * size}) scale(${size / 20})" fill="none" stroke="${fill}" stroke-width="1.6" d="M1 1h10M1 4.5h10M2 1h2a3.5 3.5 0 0 1 0 7H2l7 7"/>` +
        text(at + size * 0.6, y, after, size, fill, weight)
    }
    chars[weight] += value
    return `<text x="${round(x)}" y="${round(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escape(value)}</text>`
  }
  function heading(title, right = '', width = 1280) {
    const pattern = [1, 3, 4, 3, 4, 2, 4, 2, 1]
    return repeat(9, i => pixel(38 + i % 3 * 11, 35 + Math.floor(i / 3) * 11, 9, s[pattern[i]], i * 30))
      + group(text(86, 62, title, 32, ink, 700), 90)
      + (right ? text(width - 38, 60, right, 20, secondary, 500, 'end') : '')
  }
  async function svg(width, height, title, body, css = '') {
    const faces = await Promise.all([500, 700].map(w => face(w, chars[w])))
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<title>${escape(title)}</title>
<style>
${faces.join('\n')}
text{font-family:"JetBrains Mono",monospace;font-variant-ligatures:none}
@media (prefers-reduced-motion:no-preference){
${motion}
${css}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
${box(1, 1, width - 2, height - 2, card, 22, border)}
${body}
</svg>\n`
  }
  return { ...theme, s, ink, text, heading, svg }
}
