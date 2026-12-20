import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { exec } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const port = +process.env.PORT || 2701
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json'
}

http.createServer((rq, rs) => {
  const url = new URL(rq.url, 'http://x')
  let u = decodeURIComponent(url.pathname)
  if (u === '/maps/' && url.searchParams.get('list')) {
    const dir = path.join(root, 'maps')
    const list = fs.existsSync(dir)
      ? fs.readdirSync(dir).filter(n => /\.bsp$/i.test(n)).map(n => n.replace(/\.bsp$/i, '')).sort()
      : []
    rs.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    return rs.end(JSON.stringify(list))
  }

  const tm = u === '/maps/' && url.searchParams.get('time')
  if (tm) {
    const f = path.join(root, 'maps', path.basename(tm) + '.bsp')
    rs.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' })
    return rs.end(fs.existsSync(f) ? '' + fs.statSync(f).mtimeMs : '')
  }
  if (u.endsWith('/')) u += 'index.html'
  const f = path.join(root, u)
  if (f !== root && !f.startsWith(root + path.sep)) return rs.writeHead(403).end()
  fs.readFile(f, (err, buf) => {
    if (err) return rs.writeHead(404).end('404')
    rs.writeHead(200, { 'content-type': mime[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' })
    rs.end(buf)
  })
}).listen(port, '127.0.0.1', () => {
  const addr = `http://localhost:${port}`
  console.log(`cEngine running at ${addr}`)
  if (process.argv.includes('--open')) {
    const cmd = process.platform === 'win32' ? `start "" "${addr}"` : process.platform === 'darwin' ? `open "${addr}"` : `xdg-open "${addr}"`
    exec(cmd)
  }
})
