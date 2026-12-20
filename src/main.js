import { g, reg, spawn, sync_lights, touching } from './g.js'
import { Bsp } from './bsp.js'
import { rd_wad } from './wad.js'
import { Rend } from './render.js'
import { Snd } from './snd.js'
import { Hud } from './hud.js'
import { cv, cvar, cmd, set, exec, print, bind, bound, toggle, con, init as con_init } from './console.js'
import { init_menu, show_menu, menu } from './menu.js'
import { mdls } from './mdl.js'
import { load_glb } from './glb.js'
import { mk_player, player_tick, view_calc, give } from './player.js'
import { use_lamp, pick_tool } from './hands.js'
import { GUNS, AMMO } from './guns.js'
import { define_prop } from './ents.js'
import './mobs.js'
import { CONFIG, MODELS, ENTITY_ALIASES } from './content.js'
import * as fx from './fx.js'
import * as PM from './pm.js'
import { dist, clamp, ma } from './vec.js'

const $ = s => document.querySelector(s)
const cvs = $('#gl')

cvar('sensitivity', 3); cvar('m_yaw', .022); cvar('m_pitch', .022); cvar('m_pitch_inv', 0); cvar('fov', 90); cvar('volume', .7)
cvar('gamma', 2.5, '', () => g.r?.regamma()); cvar('brightness', 1, '', () => g.r?.regamma())
cvar('fps_max', 0, '0 = monitor refresh')
cvar('gl_texturemode', 'GL_LINEAR_MIPMAP_LINEAR', 'GL_NEAREST for software look', () => g.r?.refilter())
cvar('r_wateralpha', .78); cvar('r_decals', 256); cvar('r_fullbright', 0); cvar('r_lightmap', 0); cvar('r_drawviewmodel', 1); cvar('cl_hands', 1, 'see what you are holding')
cvar('sv_gravity', 800); cvar('sv_maxspeed', 320); cvar('sv_friction', 4); cvar('sv_stopspeed', 100); cvar('sv_accelerate', 10); cvar('sv_airaccelerate', 10); cvar('edgefriction', 2)
cvar('sv_autohop', 0, 'hold jump to hop'); cvar('sv_bhopcap', 0, '1.7x speed cap'); cvar('sv_airgain', 0, '1 = strafing can build up speed like it used to')
cvar('cl_forwardspeed', 400); cvar('cl_walkscale', .3, 'speed when shift is up'); cvar('cl_sidespeed', 400); cvar('cl_bob', .01); cvar('cl_bobcycle', .8); cvar('cl_bobup', .5); cvar('cl_rollangle', .65)
cvar('cl_thirdperson', 0, 'see yourself'); cvar('r_dark', 1, 'static + pitch black where there\'s no light, 0 = off'); cvar('cl_camdist', 110); cvar('cl_showfps', 0, '', v => { $('#fps').hidden = !v }); cvar('cl_crosshair', 1); cvar('hud_draw', 0); cvar('map_live', /^(localhost|127\.)/.test(location.hostname) ? 1 : 0, 'reload the map when it gets rebaked'); cvar('cl_batt', 1, '1 = flashlight runs out'); cvar('hud_fastswitch', 1)
cvar('host_timescale', 1); cvar('god', 0); cvar('notarget', 0)

const held = {}
const BTN = { jump: PM.JUMP, duck: PM.DUCK, forward: PM.FWD, back: PM.BACK, moveleft: PM.LEFT, moveright: PM.RIGHT, use: PM.USE, attack: PM.ATK, attack2: PM.ATK2, reload: PM.RELOAD, speed: PM.RUN }
for (const k in BTN) { cmd('+' + k, () => { held[k] = 1 }); cmd('-' + k, () => { held[k] = 0 }) }
for (const [k, c] of Object.entries({
  KeyW: '+forward', KeyS: '+back', KeyA: '+moveleft', KeyD: '+moveright', Space: '+jump', ControlLeft: '+duck', KeyC: '+duck', ShiftLeft: '+speed', KeyE: '+use', KeyR: '+reload',
  KeyF: 'impulse 100', KeyV: 'thirdperson', KeyQ: 'lastinv', Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', Digit4: 'slot4', Digit5: 'slot5', Mouse1: '+attack', Mouse3: '+attack2', WheelUp: 'invprev', WheelDown: 'invnext',
  ArrowUp: '+forward', ArrowDown: '+back', ArrowLeft: '+moveleft', ArrowRight: '+moveright'
})) bind(k, c)
for (const k of Object.keys(localStorage)) if (k.startsWith('bind_')) bind(k.slice(5), localStorage.getItem(k))

const need_map = () => { if (!g.bsp || !g.p) { print('load a map first'); return false } return true }

for (let i = 1; i < 6; i++) cmd('slot' + i, () => { if (g.p) CONFIG.weapons ? g.hud.slot(i) : i < 3 && pick_tool(g.p, i === 2) })
cmd('invnext', () => { if (g.p) CONFIG.weapons ? g.hud.cycle(1) : pick_tool(g.p) }); cmd('invprev', () => { if (g.p) CONFIG.weapons ? g.hud.cycle(-1) : pick_tool(g.p) })
cmd('lastinv', () => { if (g.p) CONFIG.weapons ? g.p.last && g.p.sel(g.p.last) : pick_tool(g.p) })
cmd('impulse', ([n]) => {
  if (!need_map()) return
  if (n === '100') use_lamp(g.p)
  if (n === '101') {
    if (!CONFIG.weapons) return print('weapons are off, see CONFIG.weapons in src/content.js')
    for (const k in GUNS) give(k)
    for (const [a, max] of Object.entries(AMMO)) give(null, a, max)
    g.p.ap = 100
  }
}, '100 flashlight, 101 all weapons & ammo')

function spawn_front([n]) {
  if (!need_map()) return
  if (!n) return print('usage: give <classname or model> (try entlist / mdllist)')
  const cls = ENTITY_ALIASES[n] || n
  const f = g.view_ang[1] * Math.PI / 180, p = g.p.pos
  const kv = { origin: `${p[0] + Math.cos(f) * 68} ${p[1] + Math.sin(f) * 68} ${p[2]}`, angle: g.view_ang[1] + 180 }
  if (reg[cls]) return spawn(cls, kv)
  if (mdls[n]) return spawn('prop_dynamic', { ...kv, model: n })
  print(`unknown entity/model "${n}" (try entlist or mdllist)`)
}
cmd('give', spawn_front, 'give <classname or model>'); cmd('spawn', spawn_front, 'spawn <classname or model>')
cmd('entlist', () => print([...new Set([...Object.keys(reg), ...Object.keys(ENTITY_ALIASES)])].sort().join(', ')), 'list spawnable entities')
cmd('mdllist', () => { for (const k of Object.keys(mdls).sort()) print(`${k.padEnd(16)} seqs: ${Object.keys(mdls[k].seqs).join(', ')}`) }, 'list loaded models & animations')

const flip = (n, s) => cmd(n, () => { set(n, cv[n] ? 0 : 1); print(`${s} ${cv[n] ? 'ON' : 'OFF'}`) })
cmd('thirdperson', () => set('cl_thirdperson', cv.cl_thirdperson ? 0 : 1), 'flip between first and third person')
flip('god', 'godmode'); flip('notarget', 'notarget')
cmd('noclip', () => { if (need_map()) { g.p.noclip = !g.p.noclip; print('noclip ' + (g.p.noclip ? 'ON' : 'OFF')) } })
cmd('kill', () => { if (!need_map()) return; const o = cv.god; cv.god = 0; g.p.ap = 0; g.p.on_hurt(999, null, { type: 'kill' }); cv.god = o })
cmd('map', async ([n]) => {
  if (!/^[\w/-]+$/.test(n || '')) return print('map <name>')
  try { await load_url(n); play() } catch (e) { print(e.message, 'err') }
}, 'loads maps/<name>.bsp')
cmd('restart', () => { if (need_map()) { start_map(); play() } })
cmd('getpos', () => { if (need_map()) print(`setpos ${[...g.p.pos, ...g.view_ang.slice(0, 2)].map(x => x.toFixed(1)).join(' ')}`) })
cmd('setpos', a => { if (need_map()) { g.p.pos = a.slice(0, 3).map(Number); g.p.vel = [0, 0, 0]; if (a.length > 4) g.view_ang = [+a[3], +a[4], 0] } }, 'setpos x y z [pitch yaw]')
cmd('fire', ([n]) => { if (need_map()) for (const e of [...g.ents]) if (e.name === n) e.use?.(g.p, true) }, 'trigger a targetname')

let quiet = false
const bar = (f, t) => {
  $('#load').hidden = f >= 1 || quiet; $('#load b').style.width = f * 100 + '%'
  if (t) $('#load p').textContent = t
  return new Promise(r => setTimeout(r, 0))
}

let bsp = null, bsp_buf = null, map_n = '', map_title = null
const loaded_wads = [], wad_cache = new Map()

async function fetch_wad(url) {
  if (wad_cache.has(url)) return wad_cache.get(url)
  const r = await fetch(url)
  if (!r.ok) throw Error(`wad ${url} not found`)
  const w = rd_wad(await r.arrayBuffer())
  wad_cache.set(url, w)
  return w
}

async function load_entry(entry) {
  try {
    const extra = []
    for (const u of entry.wads || []) extra.push(await fetch_wad(u))
    await load_url(entry.map, extra, entry.title)
    play()
  } catch (e) { toggle(true); print(e.message, 'err') }
}

async function load_url(n, extra_wads = [], title = null) {
  await bar(.2, `Loading ${n}...`)
  const r = await fetch(`maps/${n}.bsp`)
  if (!r.ok) { await bar(1); throw Error(`maps/${n}.bsp not found`) }
  await use_bsp(await r.arrayBuffer(), n, extra_wads, title)
}

let baked = null, live_n = ''
setInterval(async () => {
  if (!cv.map_live || !map_n || !g.p) return
  const n = map_n, t = await fetch(`maps/?time=${n}`).then(r => r.ok ? r.text() : null).catch(() => null)
  if (!t || n !== map_n) return
  if (live_n !== n) { live_n = n; baked = t }
  if (t === baked) return
  baked = t
  const { pos, noclip, light } = g.p, ang = [...g.view_ang], on = Object.fromEntries(Object.entries(g.lights).map(([k, l]) => [k, l.on]))
  await load_url(n, [...wad_cache.values()], map_title).catch(e => print(e.message, 'err'))
  Object.assign(g.p, { pos: [...pos], noclip, light }); g.view_ang = ang
  for (const k in g.lights) g.lights[k].on = on[k] ?? g.lights[k].on
  sync_lights()
}, 1000)

async function use_bsp(buf, n, wads = [], title = null) {
  try {
    const b = new Bsp(buf)
    await bar(.5)
    const pool = [...wads, ...loaded_wads]
    for (const t of b.texs) if (!t.pix) { const q = pool.find(w => w.has(t.name))?.get(t.name); if (q) { t.pix = q.pix; t.pal = q.pal } }
    const miss = b.texs.filter(t => t.name && !t.pix).length
    if (miss) print(`${miss} textures missing — drop the matching .wad onto the window`)
    bsp = b; bsp_buf = buf; map_n = n; map_title = title
    await bar(.85)
    g.r.load(b)
    start_map()
  } finally { await bar(1) }
}

function apply_loadout() {
  const lo = CONFIG.loadout
  if (!lo || !g.p || !CONFIG.weapons) return
  for (const id of lo.guns || []) give(id)
  for (const [a, n] of Object.entries(lo.ammo || {})) give(null, a, n)
  if (lo.ap) g.p.ap = lo.ap
  g.hud.pk = []
}

function start_map() {
  g.snd.stop_all(); fx.wipe()
  Object.assign(g, { bsp, ents: [], timers: [], shake: [], fade: null, over: null, leave: null, noise: null, msg: null, time: 1, lights: {}, plugs: {}, view_ang: [0, 0, 0] })
  g.r.decs = []; g.r.d_n = 0
  for (let i = 32; i < 128; i++) g.r.set_style(i, 'm')
  g.hud.reset()
  g.p = mk_player()
  const un = new Set()
  for (const kv of bsp.ents) {
    if (kv.targetname && kv.classname.startsWith('light') && +kv.style >= 32) {
      const off = +kv.spawnflags & 1
      g.lights[kv.targetname] = { ...g.lights[kv.targetname], sty: +kv.style, on: !off }
      const by = kv.targetname.split('/')
      if (by[1]) g.lights[by[0]] ||= { on: true }
      continue
    }
    if (/^(light|worldspawn|info_player|info_node|path_|multisource)/.test(kv.classname)) continue
    if (!spawn(kv.classname, kv)) un.add(kv.classname)
  }
  sync_lights()
  const by_m = {}
  for (const e of g.ents) if (e.slab) by_m[e.kv.model?.slice(1)] = e
  g.r.gap = ms => Math.max(...ms.map(m => { const e = by_m[m]; return e && !e.gone ? Math.min(1, e.t / (+e.kv.distance || 90) * 1.2) : 0 }))
  if (un.size) print('unhandled entities: ' + [...un].join(', '))
  const s = bsp.ents.find(e => e.classname === 'info_player_start') || bsp.ents.find(e => e.classname === 'info_player_deathmatch') || { origin: '0 0 0' }
  g.p.pos = s.origin.split(' ').map(Number)
  g.view_ang = [0, +(s.angle || (s.angles || '0 0 0').split(' ')[1] || 0), 0]
  g.ents.push(g.p)
  apply_loadout()
  const ttl = map_title || bsp.ents[0]?.message
  if (ttl) g.hud.title(ttl)
  save_check()
}

const CK = ['hp', 'ap', 'pos', 'ammo', 'has_lj', 'ducked', 'eye', 'hull', 'mins', 'maxs']
function save_check() {
  const p = g.p
  g.check = { t: g.time, ang: [...g.view_ang], gun: p.gun?.id, guns: structuredClone(p.guns), s: structuredClone(Object.fromEntries(CK.map(k => [k, p[k]]))) }
}
function try_check() {
  const p = g.p
  if (g.time - g.check.t < 12 || p.dead || p.hp < 30 || p.ground !== 'world' || p.water || p.noclip || g.over) return
  if (!g.ents.some(e => e.mob && !e.dead && e.en === p)) save_check()
}
g.restart = () => {
  const c = g.check, i = g.ents.indexOf(g.p), { lamp, batt, cells } = g.p, out = g.p.out || !!g.p.tool.back
  g.p = mk_player()
  Object.assign(g.p, structuredClone(c.s), { guns: structuredClone(c.guns), lamp, out, batt, cells })
  for (const w of Object.values(g.p.guns)) Object.assign(w, { next: 0, next2: 0, rl: 0 })
  g.p.hp = Math.max(50, g.p.hp); g.view_ang = [...c.ang]
  g.ents[i] = g.p
  if (c.gun) g.p.set_gun(c.gun)
  for (const e of g.ents) if (e.mob) { e.en = null; e.st = null; e.spot = null }
  g.hud.reset(); g.check.t = g.time
  g.fade = { c: [0, 0, 0], a: 1, t: 1, life: 1 }
}

g.on_changelevel = next => { if (!g.leave) g.leave = { t: 0, next } }
async function swap_level(next) {
  const { lamp, out, batt, cells, tool } = g.p
  quiet = true
  try { await load_url(next) } catch { quiet = false; g.leave = null; g.on_end(); return }
  quiet = false
  Object.assign(g.p, { lamp, out, batt, cells }); g.p.tool.sw = tool.sw; g.p.light = tool.sw && batt > 0
  g.fade = { c: [0, 0, 0], a: 1, t: 1.2, life: 1.2 }
}
g.on_end = () => { g.over = { t: 0 } }

function tick(dt) {
  g.time += dt
  for (let i = 0; i < g.timers.length;) g.timers[i].t <= g.time ? g.timers.splice(i, 1)[0].f() : i++
  const h = document.pointerLockElement === cvs || g.auto ? held : {}, on = k => h[k] ? 1 : 0
  let btn = 0
  for (const k in BTN) if (h[k]) btn |= BTN[k]
  const f = on('forward') - on('back'), r = on('moveright') - on('moveleft')

  const s = g.over || g.leave ? 0 : (h.speed ? 1 : cv.cl_walkscale * (g.p.ducked ? 1.9 : 1)) / Math.max(1, Math.hypot(f, r))
  player_tick(dt, {
    ang: g.view_ang, fm: s * f * cv.cl_forwardspeed, sm: s * r * cv.cl_sidespeed,
    um: g.p.noclip ? 300 * (on('jump') - on('duck')) : 0, btn: g.over ? 0 : btn, raw: btn
  })
  for (const e of [...g.ents]) {
    if (e.gone || e === g.p) continue
    e.tick?.(dt)
    if (e.next && g.time >= e.next && e.think) { e.next = 0; e.think() }
    if (e.mob && !e.dead) for (const q of g.ents) if (q.touch && q.solid === 3 && touching(q, e, 3)) q.touch(e)
  }
  if (g.ents.some(e => e.gone)) g.ents = g.ents.filter(e => !e.gone)
  fx.tick(dt)
  try_check()
}

let room_t = 0
function scene(dt) {
  if (!g.bsp || !g.p) return { bsp: null }
  const sc = { eye: [0, 0, 0], ang: [0, 0, 0], fov: cv.fov, time: g.time, bents: [], mdls: [], dls: fx.dls.map(d => ({ ...d })), sprs: [], fades: [], view: null, hud: null }
  if (!g.playing) {
    sc.eye = [g.p.pos[0], g.p.pos[1], g.p.pos[2] + 28]
    sc.ang = [0, g.view_ang[1] + Math.sin(performance.now() / 9000) * 12, 0]
  } else view_calc(sc, dt)
  for (const e of g.ents) {
    if (e.gone || e.hide || e.off) continue
    const ex = e.extra && dist(e.pos, sc.eye) < 1500 && e.extra(sc.eye)
    if (ex) sc.mdls.push(ex)
    if (e.model) sc.bents.push({ i: e.model, pos: e.pos, ang: e.ang, ent: e })
    else if (e.row) {
      if (dist(e.mid_p, sc.eye) < 2500) sc.mdls.push({ mdl: e.mdl, mats: e.mats, pos: e.mid_p, lpos: ma(e.mid_p, 12, [0, 0, 1]), part: e.row / 8 })
    } else if (e.mdl && !e.in_hand && mdls[e.mdl] && dist(e.pos, sc.eye) < 3500) {
      const m = mdls[e.mdl]
      e.mats ||= new Float32Array(Math.max(64, m.bones.length) * 12)
      m.pose(e.an || { seq: 'idle', t: 0 }, e.pos, e.ang, e.mats)
      sc.mdls.push({ mdl: e.mdl, mats: e.mats, pos: e.pos, lpos: e.lpos || ma(e.pos, 6, [0, 0, 1]) })
    }
    if (e.glow && e.on) sc.sprs.push({ n: 'glow', p: e.pos, sz: e.glow.sz, c: [...e.glow.c, e.renderamt / 255], add: 1 })
  }
  fx.gather(sc, sc.eye)
  if (sc.wet) sc.fades.push([.1, .32, .3, .42])
  if (g.fade) { sc.fades.push([...g.fade.c, g.fade.a * Math.max(0, g.fade.t / g.fade.life)]); g.fade.t -= dt; if (g.fade.t <= 0) g.fade = null }
  if (g.hud.red > 0) sc.fades.push([.7, 0, 0, g.hud.red])
  if (g.p.dead && g.playing) sc.fades.push([.4, 0, 0, clamp((g.time - g.p.died) * .3, 0, .35)])
  if (g.leave) {
    const L = g.leave
    sc.fades.push([0, 0, 0, clamp(L.t / .8, 0, 1)])
    if ((L.t += dt) > .8 && !L.go) { L.go = 1; swap_level(L.next) }
  }
  if (g.over) {
    g.over.t += dt
    sc.fades.push([0, 0, 0, clamp(g.over.t / 3, 0, 1)])
    if (g.over.t > 5) { g.playing = false; document.exitPointerLock(); show_menu(true, false); start_map() }
  }
  g.msg = g.p.dead && g.time > g.p.died + 1.5 ? 'click to respawn' : null
  if (g.playing) sc.hud = g.hud.draw(g.r.w || 1, g.r.h || 1, dt)
  if ((room_t -= dt) < 0) {
    room_t = .25
    let b = null, bd = 1
    for (const e of g.ents) if (e.room !== undefined) { const d = dist(e.pos, sc.eye) / e.rad; if (d < bd) { bd = d; b = e } }
    if (b) g.snd.set_room(b.room)
  }
  g.snd.listen(sc.eye, sc.ang, sc.wet)
  return sc
}

let last = performance.now(), fps = 60
function loop(now) {
  requestAnimationFrame(loop)
  if (cv.fps_max && now - last < 1000 / cv.fps_max - .5) return
  const real = clamp((now - last) / 1000, 0, .1)
  last = now
  const dt = !g.bsp || !g.playing || menu.open || con.open ? 0 : real * cv.host_timescale
  fps += (1 / Math.max(.001, real) - fps) * .05
  if (cv.cl_showfps) $('#fps').textContent = `${fps.toFixed(0)} fps`
  for (let left = dt; left > 1e-6;) { const s = Math.min(left, .025); tick(s); left -= s }
  g.r.frame(scene(dt))
}

function play() {
  if (!g.bsp) return
  g.playing = true
  $('#hint').hidden = true
  if (con.open) toggle(false)
  show_menu(false)
  g.snd.start()
  lock()
}
async function lock() {
  if (g.auto) return
  try { await cvs.requestPointerLock({ unadjustedMovement: true }) } catch { try { await cvs.requestPointerLock() } catch {  } }
}
const let_go = () => { for (const k in held) held[k] = 0 }
function pause() { let_go(); show_menu(true, g.playing); g.snd.ac?.suspend() }

async function files(fs) {
  const b = fs.find(f => /\.bsp$/i.test(f.name))
  const wfiles = fs.filter(f => /\.wad$/i.test(f.name))
  const gfiles = fs.filter(f => /\.glb$/i.test(f.name))

  try {
    for (const f of wfiles) loaded_wads.unshift(rd_wad(await f.arrayBuffer()))
    for (const f of gfiles) {
      const id = f.name.replace(/\.glb$/i, '').toLowerCase().replace(/\W+/g, '_')
      const u = URL.createObjectURL(f)
      const m = await load_glb(id, u, { height: 42, floor: 0 })
      URL.revokeObjectURL(u)
      define_prop('prop_' + id, { mdl: id, mat: 'wood', wid: 10, h: 42, hp: 40, pushable: true })
      print(`loaded .glb "${id}" (${m.bones.length} bones, seqs: ${Object.keys(m.seqs).join(', ')})`)
      if (g.bsp && g.p) spawn_front(['prop_' + id])
    }
    if (b) {
      await use_bsp(await b.arrayBuffer(), b.name.replace(/\.bsp$/i, ''))
      play()
    } else if (wfiles.length && bsp_buf) {
      await use_bsp(bsp_buf, map_n, [], map_title)
      print(`applied ${wfiles.length} .wad file(s) to ${map_n}`)
    } else if (!wfiles.length && !gfiles.length) {
      toggle(true); print('drop a .bsp, .wad, or .glb file')
    }
  } catch (e) { toggle(true); print(e.message, 'err') }
}

document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && g.playing && !con.open && !g.auto) pause() })
cvs.addEventListener('click', () => { if (g.playing && document.pointerLockElement !== cvs) lock() })
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== cvs || g.p?.dead || g.over) return
  g.view_ang[1] -= e.movementX * cv.sensitivity * cv.m_yaw
  g.view_ang[0] = clamp(g.view_ang[0] + e.movementY * cv.sensitivity * cv.m_pitch * (cv.m_pitch_inv ? -1 : 1), -89, 89)
})
const key = (k, dn) => {
  const c = bound(k)
  if (c?.[0] === '+') exec((dn ? '+' : '-') + c.slice(1)); else if (c && dn) exec(c)
}
addEventListener('keydown', e => {
  if (e.code === 'Backquote') { e.preventDefault(); return toggle() }
  if (!g.playing || menu.open || con.open) return
  if (document.pointerLockElement === cvs) e.preventDefault()
  if (!e.repeat) key(e.code, true)
})
addEventListener('keyup', e => key(e.code, false))
addEventListener('mousedown', e => {
  if (document.pointerLockElement !== cvs || (e.button === 0 && g.hud.confirm())) return
  key('Mouse' + (e.button + 1), true)
})
addEventListener('mouseup', e => key('Mouse' + (e.button + 1), false))
addEventListener('contextmenu', e => { if (g.playing && !menu.open) e.preventDefault() })
addEventListener('wheel', e => { if (document.pointerLockElement === cvs) exec(bound(e.deltaY < 0 ? 'WheelUp' : 'WheelDown') || '') })
addEventListener('blur', let_go)
addEventListener('beforeunload', e => { if (g.playing && document.pointerLockElement) e.preventDefault() })

con.on_toggle = on => {
  let_go()
  if (on) document.exitPointerLock()
  else if (g.playing && !menu.open) lock()
}

async function boot() {
  con_init()
  print('Engine console ready. Try cmdlist, cvarlist, entlist, mdllist.')
  g.cv = cv
  await bar(.1, 'Initializing engine...')
  g.r = new Rend(cvs, cv); g.snd = new Snd(cv);

  g.snd.blocked = q => { const t = g.bsp?.trace(g.snd.pos, q); return !!t && t.frac < 1 && dist(t.end, q) > 14 }
  g.hud = new Hud(g.r)
  $('#fps').hidden = !cv.cl_showfps

  const tasks = []
  for (const u of CONFIG.default_wads || []) tasks.push(fetch_wad(u).then(w => loaded_wads.push(w)).catch(e => print(e.message, 'err')))
  for (const [id, cfg] of Object.entries(MODELS)) if (cfg?.url) tasks.push(load_glb(id, cfg.url, cfg).catch(e => print(`model ${id}: ${e.message}`, 'err')))
  if (tasks.length) { await bar(.4, 'Loading assets...'); await Promise.all(tasks) }

  init_menu({ pick_map: load_entry, resume: play, files, toggle_con: () => toggle(true) })
  if (CONFIG.default_map) await load_url(CONFIG.default_map).catch(e => print(e.message, 'err'))
  await bar(1)

  window.cl = { g, exec, held, fx, mdls, load_glb, play, step: s => { for (; s > 0; s -= 1 / 60) { tick(1 / 60); scene(1 / 60) } } }
  requestAnimationFrame(loop)
}
boot().catch(e => { console.error(e); $('#load').hidden = false; $('#load p').textContent = e.message })
