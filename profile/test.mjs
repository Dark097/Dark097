import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { SaxesParser } from 'saxes'
import { collect } from './fetch.mjs'
import { percentages, streaks, loadData } from './metrics.mjs'
import config from './config.json' with { type: 'json' }

test('all cards are valid standalone SVGs with embedded WOFF2 fonts and motion preferences', async () => {
  const dir = new URL('cards/', import.meta.url)
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8')
  const files = (await readdir(dir)).filter(file => file.endsWith('.svg'))
  const data = await loadData(config.username)
  assert.equal(files.length, (8 + config.links.length + config.projects.length) * 2)
  assert.equal(readme.match(/<picture>/g).length, files.length / 2)
  assert.equal(readme.match(/<img [^>]*alt="[^"]+"/g).length, files.length / 2)
  assert.equal(readme.match(/<a href=/g).length, config.projects.length + config.links.length)
  for (const file of files) {
    const svg = await readFile(new URL(file, dir), 'utf8')
    const parser = new SaxesParser({ xmlns: true })
    parser.on('opentag', node => {
      assert.equal(node.uri, 'http://www.w3.org/2000/svg')
      assert.ok(['svg', 'title', 'style', 'g', 'rect', 'text', 'path'].includes(node.local), file)
      assert.ok(!Object.keys(node.attributes).some(k => /^(on|href|xlink)/i.test(k)))
    })
    parser.write(svg).close()
    assert.ok(readme.includes('profile/cards/' + file))
    assert.match(svg, /@keyframes/)
    assert.match(svg, /prefers-reduced-motion:reduce/)
    assert.match(svg, /font\/woff2;base64,d09GMg/)
    assert.doesNotMatch(svg, /:hover|@import|url\((?!data:)|NaN|undefined/)
    assert.equal(svg.includes('Sample data'), Boolean(data.sample && /^(stats|languages|streak)-/.test(file)))
  }
})

test('square allocation handles ties, tiny languages, and missing sizes', () => {
  assert.deepEqual(percentages({}), [])
  for (const sample of [[1,1,1], [99999,1], [5,5,5,4,3,2,1,1]]) {
    const parts = percentages({ ...sample })
    assert.ok(parts.length <= 6)
    assert.equal(parts.reduce((n,p) => n + p.count, 0), 100)
  }
})

test('an unfinished day preserves yesterday’s streak, a missed day ends it', () => {
  const days = [1,1,1,0,1,1,0,0].map((contributionCount, i) => ({
    date: '2026-01-0' + (i + 1), contributionCount
  }))
  assert.equal(streaks(days).longest.length, 3)
  assert.equal(streaks(days.slice(0, 7)).current.length, 2)
  assert.equal(streaks(days).current.length, 0)
  assert.equal(streaks(days.slice(0, 3)).current.length, 3)
})

test('fetch paginates owned public repositories and language sizes', async () => {
  const list = (size, cursor) => ({ edges: [{ node: { name: 'Python' }, size }],
    pageInfo: { hasNextPage: !!cursor, endCursor: cursor } })
  const response = await collect(async (query, variables) => {
    if (variables.id) {
      assert.equal(variables.after, 'language')
      return { node: { languages: list(7) } }
    }
    assert.match(query, /privacy: PUBLIC/)
    assert.equal(variables.cursor, variables.first ? null : 'repo')
    return { user: {
      followers: { totalCount: 3 },
      contributionsCollection: { totalCommitContributions: 7, totalPullRequestContributions: 1,
        totalIssueContributions: 1, contributionCalendar: {
          totalContributions: 9, weeks: [{ contributionDays: [{ date: '2026-01-01', contributionCount: 9 }] }]
        } },
      repositories: { totalCount: 2, nodes: [{ id: 'id', stargazerCount: 3,
        languages: list(12, variables.first && 'language') }],
        pageInfo: { hasNextPage: variables.first, endCursor: 'repo' } }
    } }
  })
  assert.equal(response.languages.Python, 31)
  assert.equal(response.stars, 6)
  assert.equal(response.followers, 3)
  assert.equal(response.days.length, 1)
})
