import { g, trace, toss, mat_at, is_sky, after } from './g.js'
import { add, sub, mul, ma, len, norm, rnd, irnd, pick, rvec, m34, clamp } from './vec.js'
import { MATERIALS } from './content.js'

export const parts = [], sprs = [], junk = [], dls = []

export const wipe = () => { for (const a of [parts, sprs, junk, dls]) a.length = 0 }

const part = (p, v, c, life, o = {}) => { if (parts.length < 2500) parts.push({ p: [...p], v, c, t: life, life, gr: .6, sz: .7, ...o }) }

export const spr = (n, p, sz, life, o = {}) => { const s = { n, p: [...p], sz, t: life, life, c: [1, 1, 1, 1], rot: 0, fr0: 0, fr1: 0, ...o }; sprs.push(s); return s }
export const dlight = (p, rad, col, life, decay = 0) => { const d = { pos: p, rad, col, t: life, decay }; dls.push(d); return d }
export const bolt = (a, b, c, life, o = {}) => sprs.push({ n: 'beam', beam: 1, a, b, w: 3, noise: 0, c: [...c, 1], t: life, life, add: 1, ...o })

export function tracer(a, b) {
  const d = sub(b, a), l = len(d)
  if (l < 60) return
  sprs.push({ n: 'beam', trc: 1, a, d: mul(d, 1 / l), l, at: rnd(20), w: 1.1, c: [1, .8, .5, .75], t: l / 5000, life: 1, add: 1 })
}

export function sparks(p, n, cnt = 10) {
  for (let i = 0; i < cnt; i++) part(p, add(mul(n, rnd(40, 160)), rvec(110)), pick([[1, .9, .5], [1, .7, .25], [1, 1, .85]]), rnd(.2, .7), { sz: .45, add: 1, gr: 1 })
  spr('flare', p, 7, .08, { add: 1, c: [1, .85, .5, 1] })
}

export function blood(p, dir, dmg, yel) {
  const c = yel ? [.62, .56, .12] : [.45, .02, .02], n = clamp(dmg, 6, 40)
  for (let i = 0; i < n; i++) part(p, add(mul(dir, rnd(20, 130)), rvec(50)), c.map(x => x * rnd(.6, 1.2)), rnd(.4, 1.1), { sz: rnd(.6, 1.3), gr: .8 })
  spr('blood', p, clamp(5 + dmg / 5, 6, 14), .35, { fr1: 4.99, c: yel ? [.8, .75, .2, .9] : [.75, .04, .04, .9], rot: rnd(6) })
}

export function bleed(p, dir, yel) {
  const t = trace(p, ma(p, 172, norm(add(dir, rvec(.25)))), 0, { no_mon: 1 })
  if (t.frac < 1 && !t.ent) g.r.add_decal(yel ? 'yblood' : 'blood', t.end, t.n, rnd(9, 18))
}

export function bullet_hit(tr) {
  if (tr.frac === 1 || is_sky(tr.end, tr.n)) return
  const mk = tr.ent?.mat || mat_at(tr.end, tr.n), mat = MATERIALS[mk] || MATERIALS.conc || {}
  if (mat.decal && !tr.ent) g.r.add_decal(mat.decal, tr.end, tr.n, rnd(2.6, 3.6))
  if (mk !== 'glass') spr('puff', ma(tr.end, 2, tr.n), 5, .35, { fr1: 4.99, v: mul(tr.n, 22), grow: 14, c: mk === 'dirt' ? [.8, .62, .44, .7] : [.9, .9, .9, .6], rot: rnd(6) })
  const c = mat.color || [.6, .6, .57]
  for (let i = 0; i < 7; i++) part(tr.end, add(mul(tr.n, rnd(30, 90)), rvec(40)), c.map(x => x * rnd(.6, 1.1)), rnd(.3, .8), { gr: 1 })
  if (mat.sparks && Math.random() < .6) sparks(tr.end, tr.n, 5)
  g.snd.play(mat.hit || 'hit_conc', { pos: tr.end, vol: .5, pitch: rnd(.9, 1.1) })
}

export function explode(p, big = 1) {
  spr('boom', add(p, [0, 0, 20 * big]), 70 * big, .85, { fr1: 13.99, add: 1, rot: rnd(6), c: [1, 1, 1, 1] })
  spr('boom', add(p, [rnd(-20, 20), rnd(-20, 20), 40 * big]), 44 * big, .7, { fr1: 13.99, add: 1, rot: rnd(6) })
  spr('glow', add(p, [0, 0, 12]), 160 * big, .18, { add: 1, c: [1, .8, .5, .8] })
  after(.35, () => { for (let i = 0; i < 4; i++) spr('smoke', add(p, [rnd(-24, 24), rnd(-24, 24), rnd(16, 50)]), 34 * big, rnd(1.4, 2.4), { fr1: 7.99, v: [rnd(-8, 8), rnd(-8, 8), rnd(18, 40)], grow: 16, rot: rnd(6), c: [.6, .6, .6, .7] }) })
  dlight(add(p, [0, 0, 16]), 320 * big, [1.6, 1, .45], .5, 600)
  for (let i = 0; i < 40; i++) part(p, add(rvec(260), [0, 0, 160]), pick([[1, .8, .3], [1, .5, .15], [.9, .9, .6]]), rnd(.3, 1), { add: 1, sz: .8, gr: 1 })
  const t = trace(add(p, [0, 0, 8]), add(p, [0, 0, -48]), 0, { no_mon: 1 })
  if (t.frac < 1 && !t.ent) g.r.add_decal('scorch', t.end, t.n, 44 * big)
  g.snd.play('boom' + irnd(1, 2), { pos: p, vol: 1, att: .4 })
  shake(p, 8 * big, 1, 700)
}

export function shake(p, amp, dur, rad) { g.shake.push({ p, amp, t: dur, dur, rad }) }

export function splash(p, sz = 12) {
  spr('splash', p, sz, .4, { fr1: 4.99, c: [.8, .95, .95, .5], add: 1 })
  for (let i = 0; i < 12; i++) part(p, add(rvec(40), [0, 0, rnd(50, 120)]), [.6, .75, .75], rnd(.3, .6), { gr: 1 })
}

export function throw_junk(mdl, p, v, o = {}) {
  if (junk.length > 70) junk.shift()
  junk.push({ mdl, pos: [...p], vel: [...v], ang: [rnd(360), rnd(360), 0], av: rvec(400), t: 14, no_mon: 1, b: .4, mats: new Float32Array(12), ...o })
}

export function gib(e, dir = [0, 0, 1], yel = e.yel) {
  const c = e.mid()
  for (let i = 0; i < 7; i++) throw_junk(i ? pick(['gib1', 'gib2']) : 'gib_skull', add(c, rvec(10)), add(add(mul(dir, rnd(100, 260)), rvec(160)), [0, 0, rnd(120, 300)]), { blood: 1, yel })
  for (let i = 0; i < 4; i++) bleed(c, norm(rvec(1)), yel)
  blood(c, [0, 0, 1], 40, yel)
  g.snd.play('gib', { pos: c, vol: 1 })
}

export function tick(dt) {
  for (let i = parts.length; i--;) {
    const q = parts[i]
    if ((q.t -= dt) <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue }
    q.v[2] -= 800 * q.gr * dt
    q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt
  }
  for (let i = sprs.length; i--;) {
    const q = sprs[i]
    if ((q.t -= dt) <= 0) { sprs.splice(i, 1); continue }
    if (q.v) q.p = ma(q.p, dt, q.v)
    if (q.grow) q.sz += q.grow * dt
    if (q.trc) q.at += 5000 * dt
  }
  for (let i = dls.length; i--;) { const d = dls[i]; d.rad -= d.decay * dt; if ((d.t -= dt) <= 0 || d.rad <= 4) dls.splice(i, 1) }
  for (let i = junk.length; i--;) {
    const j = junk[i]
    if ((j.t -= dt) <= 0) { junk.splice(i, 1); continue }
    if (j.rest) continue
    const sp = len(j.vel), tr = toss(j, dt, 1, j.b)
    j.ang = ma(j.ang, dt, j.av)
    if (tr) {
      j.av = mul(j.av, .5)
      if (j.blood && sp > 120 && !tr.ent && !tr.all_solid) g.r.add_decal(j.yel ? 'yblood' : 'blood', tr.end, tr.n, rnd(7, 13))
      if (j.snd && sp > 60) g.snd.play(j.snd + irnd(1, 2), { pos: j.pos, vol: .3, pitch: rnd(.9, 1.15) })
      if (j.rest) j.ang = [0, j.ang[1], 0]
    }
  }
  for (let i = g.shake.length; i--;) if ((g.shake[i].t -= dt) <= 0) g.shake.splice(i, 1)
}

export function gather(sc, eye) {
  for (const q of parts) sc.sprs.push({ n: 'dot', p: q.p, sz: q.sz, c: [...q.c, Math.min(1, q.t * 3)], add: q.add })
  for (const q of sprs) {
    const f = 1 - q.t / q.life
    if (q.trc) {
      const e = Math.min(q.l, q.at + 90)
      if (q.at < q.l) sc.sprs.push({ n: 'beam', a: ma(q.a, q.at, q.d), b: ma(q.a, e, q.d), w: q.w, c: q.c, add: 1 })
    } else if (q.beam) {
      const n = q.noise ? 14 : 1, d = mul(sub(q.b, q.a), 1 / n)
      let p = q.a
      for (let i = 1; i <= n; i++) { const e = i === n ? q.b : add(ma(q.a, i, d), rvec(q.noise)); sc.sprs.push({ n: 'beam', a: p, b: e, w: q.w, c: q.c, add: 1 }); p = e }
    } else sc.sprs.push({ ...q, fr: q.fr0 + (q.fr1 - q.fr0) * f, c: [q.c[0], q.c[1], q.c[2], q.c[3] * (q.fr1 ? 1 : 1 - f)] })
  }
  for (const j of junk) {
    if (len(sub(j.pos, eye)) > 1500) continue
    m34(j.ang, j.pos, j.mats)
    sc.mdls.push({ mdl: j.mdl, mats: j.mats, pos: j.pos, lpos: add(j.pos, [0, 0, 4]), amt: Math.min(1, j.t) })
  }
}
