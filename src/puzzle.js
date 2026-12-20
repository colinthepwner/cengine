import { g, reg, trace, ready, sync_lights, is_lit, toss, hurt } from './g.js'
import { add, sub, mul, ma, dot, cross, len, dist, norm, ang_vecs, clamp, m34, rnd } from './vec.js'
import * as fx from './fx.js'
import { full } from './hands.js'
import { in_arm } from './reach.js'

const num = (kv, k, d = 0) => kv[k] === undefined || kv[k] === '' ? d : +kv[k]
const vec = s => s.split(' ').map(Number)

reg.logic_state = (e, kv) => { g.lights[e.name] ||= { on: !!num(kv, 'start') } }

reg.logic_needs = (e, kv) => {
  let was
  e.tick = () => {
    const l = g.lights[e.target]
    if (!l) return
    l.needs = kv.needs; l.flick = !!num(kv, 'flick')
    const on = is_lit(e.target)
    if (on !== was) { was = on; sync_lights() }
  }
}

reg.logic_trip = (e, kv) => {
  let at = 0

  const over = () => kv.any ? kv.any.split(' ').filter(n => ready(n)).length > +kv.max : ready(kv.needs)
  e.tick = () => {
    if (!over()) { at = 0; return }
    if (!at) { at = g.time + .6; return }
    if (g.time < at) return
    at = 0
    if (g.lights[e.target]) g.lights[e.target].on = false
    sync_lights()
    g.snd.play('switch_off', { pitch: .7 })
  }
}

reg.logic_shock = (e, kv) => {
  const b = vec(kv.box)
  let dry = null, next = 0
  e.tick = () => {
    const p = g.p, f = p.pos[2] - (p.ducked ? 18 : 36)
    const wet = f < b[5] - 1 && f > b[2] - 8 && [0, 1].every(k => p.pos[k] > b[k] - 12 && p.pos[k] < b[k + 3] + 12)
    if (!wet) { if (p.ground === 'world') dry = [...p.pos]; return }
    if (p.dead || p.noclip || g.time < next || !ready(kv.needs)) return
    next = g.time + .4
    const d = dry ? sub(dry, p.pos) : [0, 0, 0], l = Math.hypot(d[0], d[1]) || 1, v = Math.min(300, 140 + l * 2)
    hurt(p, 14, null, { type: 'shock' })
    p.vel = [d[0] / l * v, d[1] / l * v, 170]; p.ground = null
    const q = [p.pos[0], p.pos[1], b[5] + 1]
    fx.sparks(q, [0, 0, 1], 22); fx.dlight(q, 170, [.6, .8, 1.2], .18); fx.shake(p.pos, 5, .35, 200)
    for (let i = 0; i < 3; i++) fx.bolt(q, add(q, [rnd(-60, 60), rnd(-60, 60), 0]), [.6, .8, 1], .15, { noise: 8 })
    g.fade = { c: [.75, .87, 1], a: .55, t: .18, life: .18 }
  }
}

const HOLES = [1.5, -1.4]
reg.info_outlet = (e, kv) => {
  e.socket = true; e.snug = .985; e.n = vec(kv.dir); e.used = [null, null]
  e.mins = [-3, -3, -4]; e.maxs = [3, 3, 4]
  e.hole = i => add(ma(e.pos, .05, e.n), [0, 0, HOLES[i]])
  Object.defineProperty(e, 'usable', { get: () => !!g.p?.plug && e.used.includes(null) })
  e.use = act => {
    act?.plug?.plug_in(e, e.aim(act))
  }
  e.aim = act => {
    const eye = add(act.pos, [0, 0, act.eye]), f = ang_vecs(g.view_ang).f
    const s = i => e.used[i] ? -2 : dot(norm(sub(e.hole(i), eye)), f)
    return s(0) > s(1) ? 0 : 1
  }

  e.close = act => {
    const eye = add(act.pos, [0, 0, act.eye]), d = sub(e.pos, eye), a = ang_vecs(g.view_ang).f, y = g.view_ang[1] * Math.PI / 180
    const flat = Math.hypot(d[0], d[1]), l = len(d)
    return in_arm(act, e.pos) && dot(d, e.n) < 0 && (d[0] * Math.cos(y) + d[1] * Math.sin(y)) / (flat || 1) > .9 && dot(d, a) / l > .65 &&
      g.bsp.trace(eye, ma(e.pos, 1, e.n)).frac === 1
  }
}

const SEGS = 24
const TAIL = 3, FAT = .45
reg.prop_plug = (e, kv) => {
  const root = [...e.pos], max = num(kv, 'length', 96), sl = max / SEGS
  const raw = kv.solids ? vec(kv.solids) : [], boxes = []
  for (let i = 0; i < raw.length; i += 6) boxes.push([raw.slice(i, i + 3).map(v => v - FAT), raw.slice(i + 3, i + 6).map(v => v + FAT)])
  Object.assign(e, { mdl: 'plug', usable: true, mins: [-4, -4, -3], maxs: [4, 4, 4], no_mon: 1, out: null, root })
  g.plugs[e.name] = e
  e.live = () => !!e.out && ready(e.out.kv.needs)

  const free = () => { if (e.out) { e.out.used[e.hole] = null; e.out = null; e.snug = 0; e.mins = [-4, -4, -3]; e.maxs = [4, 4, 4] } }
  const seat = (o, i) => {
    e.out = o; e.hole = i; o.used[i] = e

    e.snug = .985; e.mins = [-2, -2, -1.5]; e.maxs = [2, 2, 1.5]
    e.pos = o.hole(i); e.ang = [0, Math.atan2(-o.n[1], -o.n[0]) * 180 / Math.PI, 0]
  }
  e.let_go = () => {
    if (g.p.plug === e) g.p.plug = null
    lift = null; e.held = e.wait = false; e.usable = true; e.rest = false; e.vel = [0, 0, 0]
  }
  e.plug_in = (o, i) => {
    if (dist(o.hole(i), root) > max) return
    const was = { t: 0, pos: e.pos, ang: e.ang }
    e.let_go(); free(); seat(o, i); lift = was
    g.snd.play('switch_on', { pos: e.pos, pitch: .8 })
  }
  e.use = act => {
    if (act !== g.p || full(act)) return
    act.plug = e; e.held = e.wait = true; e.usable = false; e.reach = Infinity; taut = 0
    lift = { t: 0, pos: e.pos, ang: e.ang }
  }

  e.busy = () => e.held || !!(e.out && lift)

  let p = null, old, calm = 0, age = 0, pull = 0, taut = 0, lift = null, from = null
  const tail = () => ma(e.pos, -TAIL, ang_vecs(e.ang).f)
  const lay = () => {
    const o = kv.start && g.ents.find(q => q.name === kv.start)
    if (o) seat(o, o.used[0] ? 1 : 0)
    else { e.pos = kv.at ? vec(kv.at) : [...root]; e.ang = [0, Math.atan2(e.pos[1] - root[1], e.pos[0] - root[0]) * 180 / Math.PI, 0] }

    const c = tail(), b = [c[0], c[1], Math.max(c[2], root[2])], l0 = dist(root, b), l1 = dist(b, c), l = l0 + l1 || 1
    p = Array.from({ length: SEGS + 1 }, (_, i) => { const d = i / SEGS * l; return d < l0 ? ma(root, d / l0, sub(b, root)) : ma(b, (d - l0) / (l1 || 1), sub(c, b)) })
    old = p.map(q => [...q])
  }

  const inside = (q, [mn, mx]) => q[0] > mn[0] && q[0] < mx[0] && q[1] > mn[1] && q[1] < mx[1] && q[2] > mn[2] && q[2] < mx[2]
  const way_out = (q, [mn, mx]) => {
    let best = [2, mx[2] - q[2]]
    for (const k of [0, 1]) for (const d of [mn[k] - q[k], mx[k] - q[k]]) if (Math.abs(d) < Math.abs(best[1])) best = [k, d]
    return best
  }
  const near = []
  const furn = hit => {
    for (const b of near) {
      for (let i = 1; i < SEGS; i++) if (inside(p[i], b)) { const [k, d] = way_out(p[i], b); p[i][k] += d; hit[i] = 1 }

      for (let i = 1; i < SEGS - 1; i++) {
        const m = mul(add(p[i], p[i + 1]), .5)
        if (!inside(m, b)) continue
        const [k, d] = way_out(m, b)
        p[i][k] += d; p[i + 1][k] += d; hit[i] = hit[i + 1] = 1
      }
    }
  }
  const string = dt => {
    const end = tail()
    if (dist(end, p[SEGS]) > .05) calm = age = 0

    if (calm > .5 || (age += dt) > 1.8) return
    const was = p.map(q => [...q]), hit = []
    for (let i = 1; i < SEGS; i++) {

      const v = mul(sub(p[i], old[i]), .8), s = Math.min(1, 90 * dt / (Math.hypot(v[0], v[1]) || 1))
      old[i] = p[i]
      p[i] = add(p[i], [v[0] * s, v[1] * s, clamp(v[2], -260 * dt, 15 * dt) - 900 * dt * dt])
    }
    p[0] = [...root]; p[SEGS] = end
    const mn = [0, 1, 2].map(k => Math.min(...p.map(q => q[k]))), mx = [0, 1, 2].map(k => Math.max(...p.map(q => q[k])))
    near.length = 0
    for (const b of boxes) if ([0, 1, 2].every(k => b[0][k] < mx[k] && b[1][k] > mn[k])) near.push(b)
    for (let n = 0; n < (e.held ? 40 : 14); n++) {
      for (let i = 0; i < SEGS; i++) {
        const d = sub(p[i + 1], p[i]), l = len(d)
        if (l <= sl) continue
        const a = !i ? 0 : i + 1 < SEGS ? .5 : 1, b = i + 1 < SEGS ? 1 - a : 0, c = mul(d, (l - sl) / l)
        p[i] = add(p[i], mul(c, a)); p[i + 1] = sub(p[i + 1], mul(c, b))
      }
      furn(hit)
    }
    let moved = 0
    pull = 0
    for (let i = 1; i < SEGS; i++) {
      const t = g.bsp.trace(was[i], p[i])
      if (t.frac < 1 && !t.start_solid) {

        const q = ma(p[i], dot(sub(t.end, p[i]), t.n) + FAT, t.n), u = g.bsp.trace(ma(t.end, FAT, t.n), q)
        p[i] = u.start_solid ? was[i] : u.end; hit[i] = 1
      }

      if (hit[i]) { if (dist(p[i], was[i]) < 25 * dt) p[i] = was[i]; old[i] = [...p[i]] }
      moved = Math.max(moved, dist(p[i], was[i]))
    }
    for (let i = 0; i < SEGS; i++) pull += Math.max(0, dist(p[i], p[i + 1]) - sl)
    calm = moved < .12 ? calm + dt : 0
  }

  const rope = { mdl: 'cord', mats: new Float32Array(64 * 12), still: true }
  e.extra = eye => {
    if (!p) return null
    for (let i = 0; i < SEGS; i++) {
      const d = sub(p[i + 1], p[i]), l = len(d) || .01, x = mul(d, 1 / l), y = norm(cross(Math.abs(x[2]) > .95 ? [1, 0, 0] : [0, 0, 1], x)), z = cross(x, y), w = Math.max(1, dist(p[i], eye) / 95)
      for (let k = 0; k < 3; k++) rope.mats.set([x[k] * (l + .15), y[k] * w, z[k] * w, p[i][k]], i * 12 + k * 4)
    }
    rope.pos = p[SEGS >> 1]; rope.lpos = add(ma(e.pos, -6, ang_vecs(e.ang).f), [0, 0, 8])
    return rope
  }

  const glide = (dt, t) => {
    if (!lift) return
    if ((lift.t += dt / t) >= 1) { lift = null; return }
    const k = lift.t * lift.t * (3 - 2 * lift.t)
    e.pos = add(lift.pos, mul(sub(e.pos, lift.pos), k))
    e.ang = [0, 1, 2].map(i => lift.ang[i] + (((e.ang[i] - lift.ang[i] + 180) % 360 + 360) % 360 - 180) * k)
  }
  e.tick = dt => {
    if (!p) lay()
    if (e.out && lift && !e.held) {
      e.pos = e.out.hole(e.hole); e.ang = [0, Math.atan2(-e.out.n[1], -e.out.n[0]) * 180 / Math.PI, 0]
      glide(dt, .15)
    }
    if (e.held) {
      const q = g.p, ax = ang_vecs(g.view_ang), eye = add(q.pos, [0, 0, q.eye])
      const hand = add(ma(ma(eye, 15, ax.f), 5.8, ax.r), mul(ax.u, -5.4)), away = sub(hand, root), far = len(away)

      const over = dist(q.pos, root) - max
      e.reach = Math.min(e.reach, Math.max(30, over + 20))
      taut = pull > 24 ? taut + dt : 0
      if (e.wait && q.tool.rk === 1) {
        e.wait = false
        if (e.out) g.snd.play('switch_off', { pos: e.pos, pitch: .8 })
        from = e.out; free()
      }
      if (!e.wait) {
        e.pos = trace(eye, far > max ? ma(root, max / far, away) : hand, 0, { skip: q, no_mon: 1 }).end
        e.ang = [g.view_ang[0], g.view_ang[1], 0]
        glide(dt, .25)
      }
      if (q.dead || q.noclip || over > e.reach || taut > .4) e.let_go()
      else if (!e.wait && !lift) {

        if (from && !from.close(q)) from = null
        const o = g.ents.find(o => o.socket && o !== from && o.used.includes(null) && o.close(q) && dist(o.hole(o.aim(q)), root) <= max)
        if (o) e.plug_in(o, o.aim(q))
      }
    } else if (!e.out && !e.rest) {
      const was = e.pos
      e.ang[0] *= Math.exp(-dt * 14)
      toss(e, dt)
      for (const [mn, mx] of boxes) if (inside(e.pos, [mn, mx])) {
        if (was[2] >= mx[2] - .5) { e.pos[2] = mx[2] + .3; e.rest = true } else { const [k, d] = way_out(e.pos, [mn, mx]); e.pos[k] += d + Math.sign(d) }
      }
      if (e.rest) { e.pos[2] += .6; e.ang[0] = 0 }
    }
    string(dt)
  }
}

const PUSH = 72, DRAG = 50, HALF = 16
export const drag_spd = DRAG
reg.prop_box = e => {
  Object.assign(e, { mdl: 'box', mat: 'wood', solid: 2, hull: 3, mins: [-HALF, -HALF, -18], maxs: [HALF, HALF, 18], box: true, usable: true })
  e.ang = [0, 0, 0]
  e.pos[2] += 18.1
  const T = (a, b) => trace(a, b, 3, { skip: e })
  const side = p => {
    const d = sub(p.pos, e.pos), k = Math.abs(d[0]) > Math.abs(d[1]) ? 0 : 1
    return { k, sg: Math.sign(d[k]) || 1, gap: Math.abs(d[k]) - HALF * 2, off: Math.abs(d[1 - k]) }
  }
  const beside = p => p.ground && p.ground !== e && Math.abs(p.pos[2] - e.pos[2]) < (p.ducked ? 30 : 48)
  const slide = (k, d) => {
    const to = [...e.pos]
    to[k] += d
    let t = T(e.pos, to)

    if (t.frac < 1 && e.ground) {
      const up = [0, 0, 4], a = T(e.pos, add(e.pos, up)).end, b = [...a]
      b[k] += d
      const u = T(a, b)
      if (u.frac > t.frac) { t = u; t.end = T(u.end, sub(u.end, up)).end }
    }
    if (t.start_solid || t.all_solid) return 0
    const was = e.pos[k]
    e.pos = t.end
    return e.pos[k] - was
  }
  e.hold = () => {
    const p = g.p, s = side(p)
    if (!p.grab && beside(p) && s.gap < 20 && s.off < 26) p.grab = { e, k: s.k, sg: s.sg, gap: Math.max(1, s.gap) }
  }
  e.tick = dt => {
    const p = g.p, s = side(p), h = p.grab?.e === e ? p.grab : null
    if (h) {
      const gap = (p.pos[h.k] - e.pos[h.k]) * h.sg - HALF * 2, off = Math.abs(p.pos[1 - h.k] - e.pos[1 - h.k])
      if (!beside(p) || gap > h.gap + 10 || off > 30) p.grab = null
      else slide(h.k, clamp(gap - h.gap, -PUSH * dt, PUSH * dt) * h.sg)
      e.vel[0] = e.vel[1] = 0
    } else {
      const at = beside(p) && !p.noclip && s.gap < 1.5 && s.off < HALF * 2 - 4, shove = at && p.wish && -p.wish[s.k] * s.sg > .6
      for (const k of [0, 1]) {
        const want = shove && k === s.k ? -s.sg * PUSH : 0, a = (want ? 170 : 420) * dt
        e.vel[k] += clamp(want - e.vel[k], -a, a)
        if (!e.vel[k]) continue
        if (Math.abs(slide(k, e.vel[k] * dt)) < 1e-4) e.vel[k] = 0
        else if (shove && k === s.k) p.vel[k] = e.vel[k]
      }
    }
    e.vel[2] -= g.cv.sv_gravity * dt
    const t = T(e.pos, add(e.pos, [0, 0, e.vel[2] * dt]))
    if (t.all_solid) { e.vel[2] = 0; return }
    e.pos = t.end
    e.ground = t.frac < 1 ? t.ent || 'world' : null
    if (e.ground) e.vel[2] = 0
  }
}
