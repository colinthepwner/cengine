export const cv = {}
const defs = {}, cmds = {}, binds = {}, hist = []
let hi = 0, el, log_el, inp
export const con = { open: false, on_toggle: () => {} }

export function cvar(n, v, help = '', cb) {
  defs[n] = { v, help, cb }
  const s = localStorage.getItem('cv_' + n)
  cv[n] = s === null ? v : typeof v === 'number' ? +s : s
}
export const cmd = (n, f, help = '') => { cmds[n] = { f, help } }

export function set(n, v) {
  const d = defs[n], x = typeof d.v === 'number' ? +v : '' + v
  if (Number.isNaN(x)) return
  cv[n] = x
  if (!['god', 'notarget'].includes(n)) localStorage.setItem('cv_' + n, x)
  d.cb?.(x)
}

export function print(s, c) {
  for (const l of ('' + s).split('\n')) { const d = document.createElement('div'); d.textContent = l; if (c) d.className = c; log_el.append(d) }
  while (log_el.childElementCount > 400) log_el.firstChild.remove()
  log_el.scrollTop = 1e9
}

export function exec(line) {
  for (const part of line.split(';')) {
    const a = [...part.matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2])
    if (!a.length) continue
    const n = a[0].toLowerCase()
    if (cmds[n]) cmds[n].f(a.slice(1))
    else if (defs[n]) a.length > 1 ? set(n, a[1]) : print(`"${n}" is "${cv[n]}"` + (defs[n].help ? `\n - ${defs[n].help}` : ''))
    else print(`Unknown command: ${a[0]}`)
  }
}

export const bind = (k, c) => { binds[k.toLowerCase()] = c }
export const bound = k => binds[k.toLowerCase()]

export function toggle(on = !con.open) {
  con.open = on
  el.hidden = !on
  if (on) { inp.value = ''; setTimeout(() => inp.focus(), 0) } else inp.blur()
  con.on_toggle(on)
}

function complete() {
  const m = [...Object.keys(cmds), ...Object.keys(defs)].filter(k => k.startsWith(inp.value.toLowerCase())).sort()
  if (m.length === 1) inp.value = m[0] + ' '
  if (m.length < 2) return
  print('] ' + inp.value)
  m.forEach(k => print('  ' + k))
  let p = m[0]
  while (!m.every(k => k.startsWith(p))) p = p.slice(0, -1)
  inp.value = p
}

export function init() {
  el = document.getElementById('con'); log_el = el.querySelector('.log'); inp = el.querySelector('input')
  el.querySelector('form').addEventListener('submit', e => {
    e.preventDefault()
    const s = inp.value.trim()
    inp.value = ''
    if (!s) return
    print('] ' + s); hist.push(s); hi = hist.length
    exec(s)
  })
  el.querySelector('.x').addEventListener('click', () => toggle(false))
  inp.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.code === 'Backquote' || e.key === 'Escape') { e.preventDefault(); toggle(false) }
    else if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); inp.value = hist[hi] || '' }
    else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || '' }
    else if (e.key === 'Tab') { e.preventDefault(); complete() }
  })
  cmd('clear', () => log_el.replaceChildren())
  cmd('echo', a => print(a.join(' ')))
  cmd('cvarlist', () => { for (const k of Object.keys(defs).sort()) print(`${k.padEnd(20)} ${cv[k]}`) })
  cmd('cmdlist', () => { for (const k of Object.keys(cmds).sort()) print(`${k.padEnd(14)} ${cmds[k].help}`) })
  cmd('bind', a => {
    if (a.length < 2) return print(`"${a[0] || ''}" = "${bound(a[0] || '') || ''}"`)
    bind(a[0], a[1]); localStorage.setItem('bind_' + a[0].toLowerCase(), a[1])
  }, 'bind <key> <command>')
  cmd('cvar_reset', () => { for (const k in defs) { localStorage.removeItem('cv_' + k); cv[k] = defs[k].v; defs[k].cb?.(cv[k]) } }, 'everything back to stock')
}
