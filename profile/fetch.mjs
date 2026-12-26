import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import config from './config.json' with { type: 'json' }

const page = 'pageInfo { hasNextPage endCursor }'
const languages = (after = '') => `languages(first: 100${after}) { edges { size node { name } } ${page} }`
const query = `query Profile($login: String!, $cursor: String, $first: Boolean!) {
  user(login: $login) {
    followers @include(if: $first) { totalCount }
    contributionsCollection @include(if: $first) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 50, after: $cursor, privacy: PUBLIC, ownerAffiliations: [OWNER]) {
      totalCount ${page}
      nodes { id stargazerCount ${languages()} }
    }
  }
}`

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST', signal: AbortSignal.timeout(45000),
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      'Content-Type': 'application/json', 'User-Agent': 'profile-cards'
    },
    body: JSON.stringify({ query, variables })
  })
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`)
  const { errors, data } = await response.json()
  if (errors?.length) throw new Error(errors.map(e => e.message).join('\n'))
  return data
}

export async function collect(request = graphql) {
  const login = config.username
  const result = { login, stars: 0, languages: Object.create(null) }
  let cursor = null
  do {
    const { user } = await request(query, { login, cursor, first: cursor === null })
    if (!user) throw new Error(`GitHub user not found: ${login}`)
    const repos = user.repositories
    if (cursor === null) {
      const c = user.contributionsCollection
      Object.assign(result, {
        followers: user.followers.totalCount, repos: repos.totalCount,
        commits: c.totalCommitContributions, prs: c.totalPullRequestContributions,
        issues: c.totalIssueContributions, total: c.contributionCalendar.totalContributions,
        days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays)
      })
    }
    for (const repo of repos.nodes) {
      result.stars += repo.stargazerCount
      let list = repo.languages
      while (list) {
        for (const { size, node } of list.edges) {
          result.languages[node.name] = (result.languages[node.name] ?? 0) + size
        }
        if (!list.pageInfo.hasNextPage) break
        const more = await request(`query More($id: ID!, $after: String!) {
          node(id: $id) { ... on Repository { ${languages(', after: $after')} } }
        }`, { id: repo.id, after: list.pageInfo.endCursor })
        list = more.node.languages
      }
    }
    cursor = repos.pageInfo.hasNextPage ? repos.pageInfo.endCursor : null
  } while (cursor)
  if (!result.days.length) throw new Error('GitHub returned an empty calendar')
  return result
}

if (resolve(process.argv[1]) === import.meta.filename) {
  if (!process.env.GITHUB_TOKEN) {
    console.log('No GITHUB_TOKEN. Skipping fetch and keeping any cached data.')
  } else {
    const result = await collect()
    await mkdir(new URL('data/', import.meta.url), { recursive: true })
    await writeFile(new URL('data/github.json', import.meta.url), JSON.stringify(result, null, 2) + '\n')
    console.log(`Saved public GitHub data for ${result.login}.`)
  }
}
