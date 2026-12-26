import { createHash } from 'node:crypto'
import config from './config.json' with { type: 'json' }
import { repeat, group, box, pixel, fit, icon } from './art.mjs'
import { random } from './metrics.mjs'

export function about({ heading, text, s, ink, secondary, border, card }) {
  let body = heading('About me', '$ git log --graph')
  body += box(40, 91, 1200, 2, border)
  config.about.forEach(({ message, date }, i) => {
    const y = 137 + i * 84, delay = 180 + i * 365
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7)
    if (i) body += group(box(55, y - 91, 4, 84, s[2]), delay - 275, 'draw')
    const split = message.indexOf(':') + 1
    const size = fit(message, 23, 1142)
    body += group(box(47, y - 17, 20, 20, i ? card : s[4], 4, s[4])
      + (i ? pixel(53, y - 11, 8, s[3]) : pixel(53, y - 11, 8, card))
      + text(95, y, hash, 21, s[4], 700)
      + (i ? '' : text(211, y, '(HEAD -> main)', 21, s[4], 700))
      + text(1240, y, date, 20, secondary, 500, 'end')
      + text(95, y + 34, message.slice(0, split), size, ink, 700)
      + text(95 + (split + 1) * .6 * size, y + 34, message.slice(split).trim(), size), delay)
  })
  return { body, height: 128 + config.about.length * 84,
    alt: 'About me. ' + config.about.map(a => a.date + ' — ' + a.message).join('. ') }
}

export function stack({ text, heading, s, ink, border, card }) {
  const items = config.stack, rows = Math.ceil(items.length / 8)
  let body = heading('Tech stack')
  const noise = random(123)
  for (let row = 0; row < rows; row++) {
    const count = Math.min(8, items.length - row * 8)
    const margin = (8 - count) * 76
    const y = 96 + row * 152
    if (margin) {
      const cols = Math.floor((margin - 16) / 20)
      body += repeat(cols * 7, i => {
        const col = i % cols, r = Math.floor(i / cols)
        const fill = s[noise() < .68 ? 0 : noise() < .84 ? 1 : 2]
        const x = 40 + col * 20
        return pixel(x, y + r * 20, 16, fill, 600 + 22 * col + 30 * r)
          + pixel(1264 - x, y + r * 20, 16, fill, 1180 + 22 * col + 30 * r)
      })
    }
    body += repeat(count, col => {
      const i = row * 8 + col, name = items[i], x = margin + 40 + col * 152
      return group(box(x, y, 136, 136, card, 14, border)
        + icon(name, x + 40, y + 21, 56, s[4])
        + text(x + 68, y + 111, name, fit(name, 21, 124), ink, 700, 'middle'), 120 + 105 * i, 'flip')
    })
  }
  return { body, height: 120 + rows * 152, alt: 'Tech stack — ' + items.join(', ') }
}

export function projects({ heading, s }) {
  const noise = random(71)
  const body = heading('Selected projects') + repeat(78, i =>
    pixel(692 + i % 26 * 21, 23 + Math.floor(i / 26) * 21, 15,
      s[Math.floor(noise() * (1 + i % 26 / 6.5))], i % 26 * 38 + Math.floor(i / 26) * 54))
  return { body, height: 102, alt: 'Selected projects' }
}

function wrap(value, length) {
  const lines = ['']
  for (const word of value.split(' ')) {
    const line = (lines.at(-1) + ' ' + word).trim()
    if (line.length > length && lines.at(-1)) lines.push(word)
    else lines[lines.length - 1] = line
  }
  return lines
}

export function project({ text, s, ink, secondary, border }, i) {
  const { name, description, language, tags, url } = config.projects[i]
  const repo = new URL(url).pathname.split('/').filter(Boolean).at(-1)
  const title = wrap(name, 30)
  const lines = wrap(description, 42)
  const row = config.projects.slice(i - i % 2, i - i % 2 + 2)
  const textY = 116 + (Math.max(...row.map(p => wrap(p.name, 30).length)) - 1) * 34
  const height = textY + Math.max(...row.map(p => wrap(p.description, 42).length)) * 30 + 117
  let body = group(icon('repositories', 32, 30, 32, s[4])
    + text(77, 55, repo, fit(repo, 21, 465), s[4], 700)
    + icon('arrow', 565, 29, 32, secondary), 90)
  const hasSubtitle = name !== repo
  if (hasSubtitle) {
    body += group(title.map((line, j) => text(34, 105 + j * 34, line, fit(line, 28, 560), ink, 700)).join(''), 240)
  } else {
    body = group(icon('repositories', 32, 30, 32, s[4])
      + text(77, 56, name, fit(name, 29, 465), ink, 700)
      + icon('arrow', 565, 29, 32, secondary), 90)
  }
  const start = hasSubtitle ? textY + 34 : 110
  body += lines.map((line, j) => group(text(34, start + j * 30, line, 22, ink), 330 + 95 * j)).join('')
  body += box(34, height - 91, 562, 2, border)
  body += group(pixel(35, height - 56, 17, s[3]) + text(64, height - 40, language, 19, ink, 700), 730)
  let x = 596
  for (let j = tags.length - 1; j >= 0; j--) {
    const w = tags[j].length * 10.8 + 19
    x -= w
    body += group(box(x, height - 66, w, 37, s[0], 6) + text(x + w / 2, height - 41, tags[j], 18, s[4], 500, 'middle'), 870 + j * 100, 'pop')
    x -= 8
  }
  return { body, height, url, alt: `${name} — ${description} ${language} · ${tags.join(', ')}` }
}

export function link({ text, s, ink, secondary }, i) {
  const { name, url } = config.links[i]
  const body = group(icon(name, 22, 26, 36, s[4]), 100 + i * 95, 'flip')
    + group(text(73, 53, name, fit(name, 24, 173), ink, 700)
      + icon('arrow', 250, 31, 26, secondary), 220 + i * 95)
  return { body, height: 88, alt: name + ' — ' + url.replace('mailto:', ''), url }
}

export function footer({ text, s, secondary, ink }) {
  const { command, result } = config.footer
  const body = group(text(38, 62, '$', 27, s[4], 700) + text(71, 62, command, 25, ink, 700))
    + repeat(21, i => pixel(420 + i * 22, 44, 17, s[0]) + pixel(420 + i * 22, 44, 17, s[1 + Math.floor(i * 4 / 21)], 120 + i * 67))
    + group(text(1240, 61, result, 24, secondary, 500, 'end'), 1630)
  return { body, height: 105, alt: command + ' — ' + result }
}
