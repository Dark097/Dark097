import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
async function preview() {
  const readme = await readFile(new URL('README.md', root), 'utf8')
  const panel = theme => readme.replace(/<source [^>]+>\s*/g, '').replaceAll('-light.svg', '-' + theme + '.svg')
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README preview</title>
<style>
body{margin:0;background:#fff;color:#1f2328;font:16px system-ui,sans-serif}
body:has(#dark:checked){background:#0d1117;color:#f0f6fc;color-scheme:dark}
main{max-width:830px;margin:auto;padding:0 16px 20px}
nav{display:flex;align-items:center;padding:18px 0;gap:4px;font-size:14px}
strong{margin-right:auto;font:600 14px monospace}
label{display:flex;gap:6px;cursor:pointer;padding:7px 12px;border-radius:6px}
label:has(:checked){background:#8882;box-shadow:inset 0 0 0 1px #8886}
input{margin:0;accent-color:#E1141A}
p{margin:0 0 14px;line-height:0}
a{text-decoration:none}
img{vertical-align:top;max-width:100%}
main:has(#light:checked) .dark,main:has(#dark:checked) .light{display:none}
</style>
<main>
<nav><strong>README.md</strong>
<label><input type="radio" name="theme" id="light" checked>Light</label>
<label><input type="radio" name="theme" id="dark">Dark</label>
</nav>
<section class="light">${panel('light')}</section>
<section class="dark">${panel('dark')}</section>
</main>
</html>`
}

if (process.argv.includes('--export')) {
  let html = await preview()
  for (const [, path] of html.matchAll(/src="(profile\/cards\/[a-z0-9-]+\.svg)"/g)) {
    const bytes = await readFile(new URL(path, root))
    html = html.replace('src="' + path + '"', 'src="data:image/svg+xml;base64,' + bytes.toString('base64') + '"')
  }
  await mkdir(new URL('data/', import.meta.url), { recursive: true })
  await writeFile(new URL('data/preview.html', import.meta.url), html)
} else createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (path === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      return res.end(await preview())
    }
    if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(path)) {
      res.setHeader('Content-Type', 'image/svg+xml')
      return res.end(await readFile(new URL(path.slice(1), root)))
    }
    res.writeHead(404).end()
  } catch {
    res.writeHead(500).end('Run npm run render first.')
  }
}).listen(3000, '127.0.0.1', () => console.log('README preview on http://localhost:3000'))
