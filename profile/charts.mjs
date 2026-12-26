import { group, box, pixel, repeat, fit } from './art.mjs'
import { levels, percentages, streaks } from './metrics.mjs'

const fmt = n => n.toLocaleString('en-US')
const label = data => data.sample ? 'Sample data' : ''
const prefix = data => data.sample ? 'Sample data. ' : ''

export function stats({ heading, text, ink, secondary, s, border }, data) {
  const names = ['Commits', 'PRs', 'Issues', 'Stars', 'Repos']
  const counts = [data.commits, data.prs, data.issues, data.stars, data.repos]
  let body = heading('GitHub stats', label(data), 630)
  const max = Math.log1p(Math.max(1, ...counts))
  counts.forEach((n, i) => {
    const x = 87 + i * 114
    const rows = n ? Math.max(1, Math.round(Math.log1p(n) / max * 8)) : 0
    body += repeat(rows * 3, j => {
      const row = Math.floor(j / 3)
      return pixel(x - 31 + j % 3 * 22, 289 - row * 22, 19,
        s[1 + Math.floor(row * 4 / rows)], i * 130 + j * 34, 'drop')
    })
    body += group(text(x, 293 - rows * 22, fmt(n), fit(fmt(n), 29, 105), ink, 700, 'middle'), i * 130 + rows * 100)
    body += text(x, 345, names[i], 20, secondary, 500, 'middle')
  })
  body += box(37, 366, 556, 2, border)
  body += text(315, 401, 'Past year / current stars & repos', 19, secondary, 500, 'middle')
  return { body, height: 430, alt: prefix(data) + 'GitHub stats. ' +
    names.map((name, i) => name + ' ' + fmt(counts[i])).join(', ') + '. Activity over the past year, current stars and repos.' }
}

export function languages({ heading, s, ink, text, secondary }, data) {
  const parts = percentages(data.languages)
  const colors = [s[4], s[3], s[2], s[1], secondary, ink]
  const cells = parts.flatMap(({ count }, i) => Array(count).fill(colors[i]))
  let body = heading('Languages', label(data), 630)
  body += repeat(100, i => pixel(38 + i % 10 * 27, 100 + Math.floor(i / 10) * 27, 23, cells[i] ?? s[0], 100 + i * 15))
  if (!cells.length) body += text(338, 234, 'No language data', 21, secondary)
  parts.forEach(({ name, count }, i) => {
    const y = 239 + (i - (parts.length - 1) / 2) * 44
    body += group(pixel(335, y - 15, 17, colors[i])
      + text(364, y, name, fit(name, 21, 171))
      + text(593, y, count + '%', 21, ink, 700, 'end'), 145 + i * 175)
  })
  body += text(315, 401, '1 square = 1% of code by size', 19, secondary, 500, 'middle')
  return { body, height: 430, alt: prefix(data) + 'Languages by size. ' +
    (parts.map(p => p.name + ' ' + p.count + '%').join(', ') || 'No language data') }
}

function dateLabel(date, year = false) {
  return new Date(date).toLocaleDateString('en-US', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: year ? 'numeric' : undefined
  })
}
function range(dates) {
  if (!dates.length) return 'No active days'
  if (dates.length === 1) return dateLabel(dates[0], true)
  return dateLabel(dates[0], dates[0].slice(0, 4) !== dates.at(-1).slice(0, 4)) + ' – ' + dateLabel(dates.at(-1), true)
}

export function streak({ heading, text, s, ink, secondary, card, border }, data) {
  const { days } = data
  const { longest, current } = streaks(days)
  const first = days[0].date, last = days.at(-1).date
  const start = new Date(first).getUTCDay()
  const columns = Math.ceil((start + days.length) / 7)
  const step = 846 / columns
  let body = heading('Contribution streak', label(data))
  let previous = -4
  days.forEach(({ date, contributionLevel }, i) => {
    const col = Math.floor((i + start) / 7), row = (i + start) % 7
    const x = 91 + col * step, y = 141 + row * 18
    if ((i === 0 || date.endsWith('-01')) && col - previous >= 3 && col <= columns - 3) {
      body += text(x, 122, dateLabel(date).split(' ')[0], 16, secondary)
      previous = col
    }
    body += pixel(x, y, 13, s[levels.indexOf(contributionLevel)], col * 16 + row * 19)
    const run = longest.indexOf(date)
    if (run >= 0) {
      body += group(box(x - .5, y - .5, 14, 14, s[4], 2, ink) + pixel(x + 4, y + 4, 5, card),
        1210 + run * Math.min(55, 730 / longest.length), 'pop')
    }
  })
  const weekdays = ['Mon', 'Wed', 'Fri']
  weekdays.forEach((name, i) => {
    body += text(39, 171 + i * 36, name, 17, secondary)
  })
  body += text(39, 308, 'Less', 17, secondary)
    + repeat(5, i => pixel(92 + i * 19, 295, 14, s[i]))
    + text(195, 308, 'More', 17, secondary)
    + box(738, 294, 14, 14, s[4], 2, ink) + pixel(742.5, 298.5, 5, card)
    + text(765, 308, 'Longest streak', 18, secondary)
    + box(965, 92, 2, 235, border)
  const summary = [
    [fmt(data.total) + ' contributions', range([first, last])],
    ['Current · ' + current.length + (current.length === 1 ? ' day' : ' days'), range(current)],
    ['Longest · ' + longest.length + (longest.length === 1 ? ' day' : ' days'), range(longest)]
  ]
  summary.forEach(([name, dates], i) => {
    body += group(text(994, 120 + 85 * i, name, fit(name, 22, 255), i === 2 ? s[4] : ink, 700)
      + text(994, 149 + 85 * i, dates, fit(dates, 18, 250), secondary), 390 + 420 * i)
  })
  return { body, height: 366, alt: prefix(data) + summary.map(p => p.join(', ')).join('. ') }
}
