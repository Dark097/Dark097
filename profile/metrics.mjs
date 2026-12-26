import { readFile } from 'node:fs/promises'

export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

export const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']

// Fixed example year so two offline builds produce the same files.
function example() {
  const next = random(97)
  const days = Array.from({ length: 365 }, (_, i) => {
    const active = (i >= 190 && i <= 210) || i >= 358 || next() < (0.35 + i / 700)
    const contributionCount = active ? 1 + Math.floor(next() ** 2 * 12) : 0
    return {
      date: new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
      contributionCount, contributionLevel: levels[Math.ceil(contributionCount / 3)]
    }
  })
  return {
    sample: true, days, total: days.reduce((n, d) => n + d.contributionCount, 0),
    commits: 742, prs: 38, issues: 16, stars: 52, repos: 21,
    languages: { Python: 56, 'Jupyter Notebook': 19, Java: 11, HTML: 7, CSS: 5, Other: 2 }
  }
}

export async function loadData(login) {
  try {
    const data = JSON.parse(await readFile(new URL('data/github.json', import.meta.url)))
    if (data.login === login) return data
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  console.log('No matching GitHub data. Using labeled sample charts.')
  return example()
}

// Allocate the leftover squares by largest remainder, preserving exactly 100.
export function percentages(sizes) {
  const sorted = Object.entries(sizes).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  const total = sorted.reduce((sum, [, n]) => sum + n, 0)
  if (sorted.length > 6) sorted.push(['Other', sorted.splice(5).reduce((n, [, size]) => n + size, 0)])
  const parts = sorted.map(([name, size]) => {
    const share = 100 * size / total
    return { name, count: Math.floor(share), remainder: share % 1 }
  })
  const left = 100 - parts.reduce((n, p) => n + p.count, 0)
  parts.toSorted((a, b) => b.remainder - a.remainder).slice(0, left).forEach(p => p.count++)
  return parts.filter(p => p.count)
}

export function streaks(days) {
  let active = [], longest = [], current = []
  for (const { date, contributionCount } of days) {
    if (Date.parse(date) - Date.parse(active.at(-1)) > 86400000) active = []
    if (contributionCount) active.push(date)
    else active = []
    if (active.length > longest.length) longest = active
    // Today's empty cell doesn't break a streak until the day is over.
    if (contributionCount || date !== days.at(-1).date) current = active
  }
  return { current, longest }
}
