import { cv, set } from './console.js'
import { CONFIG, MAPS } from './content.js'

const $ = s => document.querySelector(s)
const OPTS = [
  ['sensitivity', 'Mouse sensitivity', 'range', .5, 12, .1], ['volume', 'Sound volume', 'range', 0, 1, .05], ['fov', 'Field of view', 'range', 70, 110, 1],
  ['brightness', 'Brightness', 'range', 0, 2, .1], ['gamma', 'Gamma', 'range', 1.8, 3, .1],
  ['gl_texturemode', 'Texture filter', 'sel', [['GL_LINEAR_MIPMAP_LINEAR', 'OpenGL (smooth)'], ['GL_NEAREST', 'Software (chunky)']]],
  ['m_pitch_inv', 'Invert mouse', 'chk'], ['hud_draw', 'HUD', 'chk'], ['cl_crosshair', 'Crosshair', 'chk'], ['hud_fastswitch', 'Fast weapon switch', 'chk'], ['sv_autohop', 'Auto bunnyhop', 'chk'], ['cl_showfps', 'Show fps', 'chk']
]

export const menu = { open: true }

const dlg = n => { for (const d of document.querySelectorAll('.dlg')) d.hidden = d.id !== n }

function opt_row([k, label, type, ...o]) {
  const l = document.createElement('label'), s = document.createElement('span'), out = document.createElement('output')
  const i = document.createElement(type === 'sel' ? 'select' : 'input')
  s.textContent = label
  if (type === 'sel') { for (const [v, n] of o[0]) i.add(new Option(n, v)); i.value = cv[k] }
  else if (type === 'chk') { i.type = 'checkbox'; i.checked = !!cv[k] }
  else { i.type = 'range'; [i.min, i.max, i.step] = o; i.value = cv[k] }
  const show = () => { out.textContent = type === 'range' ? (+cv[k]).toFixed(o[2] < .1 ? 2 : o[2] < 1 ? 1 : 0) : '' }
  i.addEventListener(type === 'range' ? 'input' : 'change', () => { set(k, type === 'chk' ? +i.checked : i.value); show() })
  show()
  l.append(s, i, out)
  return l
}

function collect_ids(list, out = new Set()) {
  for (const e of list) {
    if (e.items) collect_ids(e.items, out)
    else if (e.map) out.add(e.map.toLowerCase())
  }
  return out
}

function render_tree(entries, container, pick_map) {
  for (const e of entries) {
    if (e.items) {
      const wrap = document.createElement('div')
      const btn = document.createElement('button'), arr = document.createElement('span'), sub = document.createElement('div')
      btn.className = 'grp-btn'; arr.className = 'arr'
      let open = !!e.open
      const sync = () => { arr.textContent = open ? '\u25BE' : '\u25B8'; sub.hidden = !open }
      btn.append(arr, ' ' + e.group)
      sub.className = 'sub'
      render_tree(e.items, sub, pick_map)
      btn.addEventListener('click', () => { open = !open; sync() })
      sync()
      wrap.append(btn, sub)
      container.append(wrap)
    } else if (e.map) {
      const btn = document.createElement('button')
      btn.textContent = e.name || e.map
      if (e.desc) { const d = document.createElement('span'); d.className = 'desc'; d.textContent = e.desc; btn.append(d) }
      btn.addEventListener('click', () => pick_map(e))
      container.append(btn)
    }
  }
}

async function discover_maps() {
  try {
    const r = await fetch('maps/?list=1')
    if (!r.ok) return []
    const ct = r.headers.get('content-type') || ''
    return ct.includes('application/json') ? await r.json() : []
  } catch { return [] }
}

export async function refresh_maps(pick_map) {
  const box = $('#maplist')
  const found = await discover_maps()
  const known = collect_ids(MAPS)
  const extra = found.filter(n => !known.has(n.toLowerCase())).map(n => ({ name: n, map: n }))
  const tree = [...MAPS]
  if (extra.length) {
    if (tree.length) tree.push({ group: 'maps/', open: true, items: extra })
    else tree.push(...extra)
  }
  box.replaceChildren()
  if (!tree.length) {
    const msg = document.createElement('div')
    msg.className = 'empty'
    msg.textContent = 'No maps registered yet. Add entries to MAPS in src/content.js, put .bsp files in maps/, or browse below.'
    const br = document.createElement('button')
    br.textContent = 'Browse .bsp / .wad...'
    br.addEventListener('click', () => $('#pick').click())
    box.append(msg, br)
  } else render_tree(tree, box, pick_map)
  return tree.length > 0
}

export function init_menu({ pick_map, resume, files, toggle_con }) {
  if (CONFIG.title) {
    const [a, b] = Array.isArray(CONFIG.title) ? CONFIG.title : ['', CONFIG.title]
    document.title = a + (b || '')
    const h1 = $('#brand')
    h1.textContent = a
    if (b) { const el = document.createElement('b'); el.textContent = b; h1.append(el) }
  }

  const mbtn = $('[data-a=maps]'), mbox = $('#maplist'), marr = mbtn.querySelector('.arr')
  const set_exp = on => { mbox.hidden = !on; mbtn.setAttribute('aria-expanded', '' + on); marr.textContent = on ? '\u25BE' : '\u25B8' }

  const act = {
    resume,
    maps: async () => {
      const open = mbox.hidden
      if (open) await refresh_maps(e => { dlg(); pick_map(e) })
      set_exp(open)
    },
    opts: () => { $('#opts .body').replaceChildren(...OPTS.map(opt_row)); dlg('opts') },
    keys: () => dlg('keys'),
    con: toggle_con,
    file: () => $('#pick').click()
  }
  for (const b of document.querySelectorAll('[data-a]')) b.addEventListener('click', () => act[b.dataset.a]())
  for (const b of document.querySelectorAll('.dlg .x, .dlg .ok')) b.addEventListener('click', () => dlg())
  $('#pick').addEventListener('change', e => { files([...e.target.files]); e.target.value = '' })
  addEventListener('dragover', e => e.preventDefault())
  addEventListener('drop', e => { e.preventDefault(); files([...e.dataTransfer.files]) })

  for (const t of document.querySelectorAll('.bar')) t.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return
    const d = t.parentElement, r = d.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top
    const mv = q => { d.style.left = Math.max(0, q.clientX - ox) + 'px'; d.style.top = Math.max(0, q.clientY - oy) + 'px'; d.style.transform = 'none' }
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up) }
    addEventListener('pointermove', mv); addEventListener('pointerup', up)
  })

  refresh_maps(e => { dlg(); pick_map(e) }).then(has => { if (has) set_exp(true) })
}

export function show_menu(on, playing) {
  menu.open = on
  $('#menu').hidden = !on
  $('[data-a=resume]').hidden = !playing
  if (!on) dlg()
}
