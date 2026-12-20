import fs from 'node:fs'
import { spawnSync } from 'node:child_process'

const n = process.argv[2] || 'bench'
let t = null
const go = () => {
  const run = (...a) => spawnSync(process.execPath, a, { stdio: 'inherit' }).status === 0
  if (run(`tools/maps/${n}.js`) && run('tools/compile.js', `maps/${n}.map`, '-fast')) console.log('ok, waiting')
}
fs.watch('tools', { recursive: true }, (_, f) => { if (/\.js$/.test(f || '')) { clearTimeout(t); t = setTimeout(go, 200) } })
go()
