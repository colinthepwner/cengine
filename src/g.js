import { add, sub, mul, ma, dot, len, dist, norm, m34, m34_ipt, m34_rot, clamp } from './vec.js'
import { HULLS, C_EMPTY, C_SOLID, C_WATER, C_LAVA } from './bsp.js'
import { mdls } from './mdl.js'
import { clip_vel } from './pm.js'
import { MATERIALS, ENTITY_ALIASES } from './content.js'

export const g = { time: 0, ents: [], p: null, bsp: null, cv: null, snd: null, r: null, hud: null, noise: null, timers: [], plugs: {}, shake: [], fade: null, over: null }

export const reg = {}

export class Ent {
  constructor(cls, kv = {}) {
    this.cls = cls; this.kv = kv
    this.name = kv.targetname || ''; this.target = kv.target || ''
    this.pos = (kv.origin || '0 0 0').split(' ').map(Number)
    this.vel = [0, 0, 0]
    this.ang = kv.angles ? kv.angles.split(' ').map(Number) : [0, +(kv.angle || 0), 0]
    this.mins = [0, 0, 0]; this.maxs = [0, 0, 0]
    this.solid = 0
    this.hull = 0; this.model = 0; this.mdl = null
    this.hp = 0; this.sf = +(kv.spawnflags || 0)
    this.rendermode = +(kv.rendermode || 0); this.renderamt = +(kv.renderamt ?? 255)
    this.frame = 0; this.next = 0; this.dead = false; this.gone = false
  }

  brush(solid = 3) {
    const i = +this.kv.model?.slice(1)
    if (!i || !g.bsp.models[i]) { this.gone = true; return this }
    const m = g.bsp.models[i]

    this.mang = this.ang; this.ang = [0, 0, 0]
    this.model = i; this.solid = solid; this.mins = m.mins; this.maxs = m.maxs
    return this
  }
  mid() { return [0, 1, 2].map(k => this.pos[k] + (this.mins[k] + this.maxs[k]) / 2) }
}

export function spawn(cls, kv = {}) {
  const key = ENTITY_ALIASES[cls] || cls
  const e = new Ent(key, kv)
  const f = reg[key] || (cls.startsWith('func_') ? reg.func_wall : null)
  if (!f) return null
  f(e, kv)
  if (!e.gone) g.ents.push(e)
  return e
}

export const after = (t, f) => g.timers.push({ t: g.time + t, f })

const ov = (amn, amx, bmn, bmx) => amn[0] <= bmx[0] && amx[0] >= bmn[0] && amn[1] <= bmx[1] && amx[1] >= bmn[1] && amn[2] <= bmx[2] && amx[2] >= bmn[2]
export const bb = e => [add(e.pos, e.mins), add(e.pos, e.maxs)]
export const touching = (a, b, pad = 0) => { const [p, q] = bb(a), [r, s] = bb(b); return ov(p.map(x => x - pad), q.map(x => x + pad), r, s) }

export function ray_box(a, b, mn, mx) {
  let lo = -1, hi = 1, ax = -1
  for (let k = 0; k < 3; k++) {
    const d = b[k] - a[k]
    if (Math.abs(d) < 1e-9) { if (a[k] < mn[k] || a[k] > mx[k]) return null; continue }
    let t0 = (mn[k] - a[k]) / d, t1 = (mx[k] - a[k]) / d
    if (t0 > t1) [t0, t1] = [t1, t0]
    if (t0 > lo) { lo = t0; ax = k }
    hi = Math.min(hi, t1)
    if (lo > hi) return null
  }
  if (ax < 0 || hi < 0) return null
  return { frac: lo, ax, sg: -Math.sign(b[ax] - a[ax]) }
}

export function trace(a, b, hull = 0, o = {}) {
  const tr = g.bsp.trace(a, b, hull), h = HULLS[hull]
  const mn = [0, 1, 2].map(k => Math.min(a[k], b[k]) - h[k] - 1), mx = [0, 1, 2].map(k => Math.max(a[k], b[k]) + h[k] + 1)
  for (const e of g.ents) {
    if (e.gone || e === o.skip || e === o.skip2 || (e.solid < 2 && !(o.bones && e.dead))) continue
    if (e.solid === 2 && o.no_mon) continue
    if (!hull && e.rendermode === 4 && e.solid === 3) continue
    const [emn, emx] = bb(e)
    if (e.solid === 3) {
      const spin = e.ang[0] || e.ang[1] || e.ang[2]
      if (!spin && !ov(mn, mx, emn, emx)) continue
      let p = sub(a, e.pos), q = sub(b, e.pos), m = null
      if (spin) { m = m34(e.ang, e.pos); p = m34_ipt(m, a); q = m34_ipt(m, b) }
      const t = g.bsp.trace(p, q, hull, e.model)
      if (t.all_solid) tr.all_solid = true
      if (t.start_solid) { tr.start_solid = true; tr.ent ||= e }
      if (t.frac < tr.frac || t.all_solid) { tr.frac = t.frac; tr.n = m ? m34_rot(m, t.n) : t.n; tr.ent = e; tr.pi = -1; tr.end = ma(a, t.frac, sub(b, a)) }
      continue
    }
    if (o.bones && e.mdl && e.mats && mdls[e.mdl]) {
      if (!ray_box(a, b, emn.map(x => x - 24), emx.map(x => x + 24)) && !ov(mn, mx, emn, emx)) continue
      const t = mdls[e.mdl].ray(e.mats, a, b, .6)
      if (t && t.frac < tr.frac) { tr.frac = t.frac; tr.n = t.n; tr.ent = e; tr.grp = t.grp; tr.pi = -1; tr.end = ma(a, t.frac, sub(b, a)) }
      continue
    }
    if (!ov(mn, mx, emn, emx)) continue
    const t = ray_box(a, b, emn.map((x, k) => x - h[k]), emx.map((x, k) => x + h[k]))

    if (!t || t.frac < 0 || t.frac >= tr.frac) continue
    const d = sub(b, a)
    tr.frac = Math.max(0, t.frac - .03 / Math.max(.03, len(d))); tr.ent = e; tr.pi = -1
    tr.n = [0, 1, 2].map(k => k === t.ax ? t.sg : 0); tr.end = ma(a, tr.frac, d)
  }
  return tr
}

export function cont(p) {
  const c = g.bsp.cont(0, g.bsp.models[0].root[0], p[0], p[1], p[2])
  if (c !== C_EMPTY) return c
  for (const e of g.ents) if (e.water && e.model) {
    const q = sub(p, e.pos), k = g.bsp.cont(0, g.bsp.models[e.model].root[0], q[0], q[1], q[2])
    if (k !== C_EMPTY) return k === C_SOLID ? C_WATER : k
  }
  return c
}
export const in_water = p => { const c = cont(p); return c <= C_WATER && c >= C_LAVA }
export const visible = (a, b, skip) => { const t = trace(a, b, 0, { no_mon: 1, skip }); return t.frac === 1 || (t.ent?.rendermode === 2) }

export function fire(name, act) {
  if (!name) return
  for (const e of [...g.ents]) if (e.name === name && !e.gone) e.use?.(act, true)
  for (const k in g.lights) if (k === name) toggle_light(k)
}

export function use_targets(e, act) {
  const go = () => {
    if (e.kv.killtarget) for (const q of g.ents) if (q.name === e.kv.killtarget) q.gone = true
    fire(e.target, act)
  }
  +e.kv.delay ? after(+e.kv.delay, go) : go()
}

export const is_lit = n => !!g.lights[n]?.on && ready(g.lights[n].needs) && (!n.includes('/') || is_lit(n.split('/')[0]))

export const ready = s => !s || s.split(' ').every(q => { const n = q.replace('!', ''); return (g.plugs[n] ? g.plugs[n].live() : is_lit(n)) === (n === q) })

const FLICK = 'mmamammmmmlkammamamaaamammmmaammmkaaammmmmmmamm'
export const flick_on = () => FLICK.charCodeAt((g.time * 10 | 0) % FLICK.length) > 102
export function sync_lights() { for (const k in g.lights) if (g.lights[k].sty) g.r.set_style(g.lights[k].sty, is_lit(k) ? g.lights[k].flick ? FLICK : 'm' : 'a') }

export function toggle_light(n) {
  const l = g.lights[n]
  l.on = !l.on
  sync_lights()
}

export function hurt(e, dmg, src, o = {}) {
  if (!e || e.gone || !e.on_hurt) return
  e.on_hurt(dmg, src, o)
}

export function blast(p, dmg, rad, src, skip) {
  for (const e of [...g.ents]) {
    if (e === skip || !e.on_hurt || e.gone) continue
    const c = e.mid(), [mn, mx] = bb(e), near = p.map((x, k) => clamp(x, mn[k], mx[k])), d = dist(p, near)
    if (d > rad) continue
    if (d > 8) { const t = trace(p, c, 0, { no_mon: 1, skip }); if (t.frac < 1 && t.ent !== e) continue }
    const k = dmg * (1 - d / rad * .8), dir = norm(sub(c, p))
    if (e.vel && e.solid === 2) e.vel = ma(e.vel, k * 4, norm(add(dir, [0, 0, .4])))
    if (e.solid === 2) e.ground = null
    hurt(e, k, src, { dir, pos: near, type: 'blast' })
  }
}

export function toss(e, dt, grav = 1, bounce = 0, hull = 0) {
  if (e.rest) return null
  if (in_water(e.pos)) { e.vel = mul(e.vel, 1 - 1.5 * dt); grav *= .3 }
  e.vel[2] -= g.cv.sv_gravity * grav * dt
  const tr = trace(e.pos, ma(e.pos, dt, e.vel), hull, { skip: e, skip2: e.owner, no_mon: e.no_mon })
  if (tr.all_solid) { e.vel = [0, 0, 0]; e.rest = true; return tr }
  e.pos = tr.end
  if (tr.frac === 1) return null
  if (bounce) {
    e.vel = mul(clip_vel(e.vel, tr.n, 1 + bounce), .72)
    if (tr.n[2] > .7 && Math.abs(e.vel[2]) < 46) { e.vel = [0, 0, 0]; e.rest = !tr.ent }
  } else if (tr.n[2] > .7) { e.vel = [0, 0, 0]; e.rest = !tr.ent }
  else e.vel = clip_vel(e.vel, tr.n)
  return tr
}

export const mat_at = (p, n) => {
  const f = g.bsp?.face_at(p, n, 1), t = f ? g.bsp.texs[f.tex].name : ''
  for (const [k, m] of Object.entries(MATERIALS)) if (m.match.test(t)) return k
  return 'conc'
}
export const is_sky = (p, n) => !!g.bsp.face_at(p, n, 1)?.sky
export const face_dir = e => { const y = e.ang[1] * Math.PI / 180; return [Math.cos(y), Math.sin(y), 0] }
export const facing = (e, p) => dot(face_dir(e), norm([p[0] - e.pos[0], p[1] - e.pos[1], 0]))
