import { g, bb, ray_box } from './g.js'
import { add, sub, mul, ma, dot, len, ang_vecs, clamp, m34, m34_pt, m34_ipt, m34_rot } from './vec.js'
import { mdls } from './mdl.js'
import { full } from './hands.js'

const P = (i, m, r, l, th) => [...i, ...m, ...r, ...l, ...th], A = (f, th) => P(f, f, f, f, th)
const POSE = {
  relax: P([16, 22, 12], [20, 26, 14], [24, 30, 16], [28, 32, 18], [4, -6, 0, -12, -12]),
  open: P([4, 14, 10], [6, 16, 10], [8, 18, 12], [10, 20, 12], [6, 8, 0, -4, -6]),
  flat: P([-6, 5, 2], [-5, 4, 2], [-5, 5, 2], [-3, 7, 3], [0, 6, 0, 0, -2]),
  knob: P([34, 46, 26], [36, 50, 28], [42, 54, 30], [50, 58, 32], [34, -22, 0, -22, -30]),
  pinch: P([44, 46, 22], [50, 52, 26], [58, 62, 30], [64, 66, 34], [38, -30, 0, -16, -20]),
  point: P([4, 10, 6], [70, 84, 44], [76, 86, 46], [80, 86, 46], [40, -36, 0, -30, -34]),
  fist: P([62, 76, 40], [66, 80, 42], [70, 82, 44], [74, 84, 44], [42, -34, 0, -28, -34])
}

const K = {
  knob: { h: [4.4, .2, -2], a: [-36, 14, -8], fire: .34, end: .66, keys: [[0, 'relax'], [.13, 'open'], [.2, 'open'], [.26, 'knob'], [.38, 'knob', [.15, 0, 0], [0, 0, 48]], [.5, 'knob', [.15, 0, 0], [0, 0, 40]], [.62, 'knob', [0, 0, 0], [0, 0, 6]]] },
  yank: { h: [4.4, .2, -2], a: [-36, 14, -8], fire: .3, end: .62, keys: [[0, 'relax'], [.13, 'open'], [.2, 'open'], [.27, 'knob'], [.36, 'knob', [-.5, 0, 0], [-8, 0, 8]], [.6, 'knob', [-.2, 0, 0], [-3, 0, 4]]] },
  pull: { h: [5, .8, -2.4], a: [-24, 14, -8], fire: .29, end: .62, keys: [[0, 'relax'], [.12, 'open'], [.2, 'open', [-.2, 0, .2]], [.26, 'pinch'], [.34, 'pinch', [-.5, 0, 0], [-12, 0, 0]], [.6, 'pinch', [-.2, 0, 0], [-5, 0, 0]]] },
  shove: { h: [2.7, 0, -.7], a: [-58, 0, -6], fire: .18, end: .46, keys: [[0, 'relax'], [.14, 'open', [-.5, 0, 0], [8, 0, 0]], [.19, 'flat'], [.28, 'flat', [.5, 0, 0], [-10, 0, 0]], [.45, 'flat', [.2, 0, 0], [6, 0, 0]]] },
  flick: { h: [6.75, 1.4, -.75], a: [-30, 12, -8], fire: .25, end: .36, keys: [[0, 'relax'], [.13, 'point', [-.8, 0, -1.3], [10, 0, 0]], [.19, 'point', [0, 0, -1.2], [10, 0, 0]], [.27, 'point', [.15, 0, 1.2], [-18, 0, 0]], [.35, 'point', [-.9, 0, 1.8], [-20, 0, 0]]] },
  twist: { h: [5.1, .8, -2.4], a: [-26, 14, -20], fire: .31, end: .46, keys: [[0, 'relax'], [.13, 'open'], [.19, 'open'], [.25, 'pinch'], [.36, 'pinch', [0, 0, 0], [0, 0, 44]], [.45, 'pinch', [0, 0, 0], [0, 0, 40]]] },
  tug: { h: [4.5, .2, -1.9], a: [-24, 12, -6], fire: .3, end: .58, keys: [[0, 'relax'], [.12, 'open'], [.2, 'open'], [.27, 'fist'], [.5, 'fist', [-.4, 0, 5], [-10, 0, 0]], [.58, 'fist', [-.4, 0, 5], [-8, 0, 0]]] },
  take: { h: [4.8, .3, -1.9], a: [-2, 12, -8], fire: .28, end: .3, keys: [[0, 'relax'], [.13, 'open', [0, 0, 1]], [.2, 'open', [0, 0, 0]], [.28, 'fist'], [.3, 'fist', [0, 0, .3]]] },
  poke: { h: [6.75, 1.4, -.75], a: [-28, 12, -8], fire: .22, end: .32, keys: [[0, 'relax'], [.14, 'point', [-1.2, 0, 0]], [.22, 'point', [.4, 0, 0], [4, 0, 0]], [.31, 'point', [-1, 0, 0]]] },
  miss: { h: [6, .5, -.8], a: [-12, 10, -8], fire: 9, end: .27, keys: [[0, 'relax'], [.17, 'open'], [.27, 'open', [.6, 0, 0], [6, 0, 0]]] },
  hold: { h: [2.7, 0, -.7], a: [-46, 8, -10], fire: 0, end: .25, stay: true, keys: [[0, 'relax'], [.14, 'open', [-.5, 0, 0], [8, 0, 0]], [.2, 'flat'], [.25, 'flat', [.2, 0, 0], [-6, 0, 0]]] }
}

const R = .2, BACK = .27, FAR = 21, AWAY = [3, -9, -19], AW_ANG = [34, 10, -14], SHLD = [4, -11, -15]
const eye_of = p => add(p.pos, [0, 0, p.eye])
const flat = (v, k, s) => { const o = [0, 0, 0]; o[k] = s; return o }
const wide = (mn, mx) => mx[0] - mn[0] < mx[1] - mn[1] ? [0, 1] : [1, 0]

const ARM = 44
export const in_arm = (p, c, lim = ARM) => { const d = sub(c, eye_of(p)); return Math.hypot(d[0], d[1], d[2] < 0 ? d[2] * .55 : d[2]) < lim }
function can_reach(p, s, slack = 0) {
  if (!in_arm(p, s.c, (s.lim || ARM) + slack)) return false
  if (!s.see) return true
  const eye = eye_of(p), q = add(s.c, s.n), d = sub(q, eye)
  return dot(d, ang_vecs(g.view_ang).f) > len(d) * .5 && g.bsp.trace(eye, q).frac === 1
}

function aimed(p, e) {
  const eye = eye_of(p), [mn, mx] = bb(e), f = ang_vecs(g.view_ang).f, t = ray_box(eye, ma(eye, 72, f), mn, mx)
  if (t && t.frac >= 0 && t.ax < 2) return { c: ma(eye, 72 * t.frac, f), n: flat(0, t.ax, t.sg) }
  const c = eye.map((x, k) => clamp(x + f[k] * 30, mn[k], mx[k])), k = wide(mn, mx)[0]
  const s = Math.sign(eye[k] - (mn[k] + mx[k]) / 2) || 1
  c[k] = s > 0 ? mx[k] : mn[k]
  return { c, n: flat(0, k, s) }
}

function door_spot(p, e) {
  const M = m34(e.ang, e.pos), eye = m34_ipt(M, eye_of(p)), [mn, mx] = e.slab, [k, w] = wide(mn, mx)
  const side = Math.sign(eye[k] - (mn[k] + mx[k]) / 2) || 1, far = Math.abs(mx[w]) > Math.abs(mn[w]) ? mx[w] : mn[w], h = mx[2] - mn[2]
  const cab = e.sf & 8, opening = e.st === 0 || e.st === 3, c = [0, 0, 0], n = flat(0, k, side), out = x => ({ ...x, c: m34_pt(M, c), n: m34_rot(M, n) })
  c[k] = side > 0 ? mx[k] : mn[k]; c[w] = far * .92
  c[2] = !cab ? mn[2] + h * .445 : e.kv.grab ? mn[2] + h * e.kv.grab : h > 80 ? mn[2] + 46 : mx[2] < eye[2] - 6 ? mx[2] - 5 : mn[2] + 5
  if (opening) return h > 150 ? { kind: 'shove', ...aimed(p, e) } : out({ kind: cab ? 'pull' : 'knob' })

  const away = -e.sg * far * (w ? -1 : 1) * side < 0
  if (!away) return h > 150 ? { kind: 'shove', ...aimed(p, e) } : out({ kind: cab ? 'pull' : 'yank', lim: ARM + 5, see: !cab })

  c[2] = clamp(eye[2] - 12, mn[2] + h * .15, mx[2] - h * .1)
  for (const x of [.85, .7, .55, .4]) {
    c[w] = far * x
    const q = out({ kind: 'shove', see: true })
    if (can_reach(p, q)) return q
  }
  return out({ kind: 'shove', see: true })
}

function spot(p, e) {
  if (e.loot) return { kind: 'take', c: add(e.pos, [0, 0, .7]), n: mul(ang_vecs([0, g.view_ang[1], 0]).f, -1) }
  if (e.slab) return door_spot(p, e)
  if (e.box) return { kind: 'hold', ...aimed(p, e) }
  const [mn, mx] = bb(e), sz = sub(mx, mn), at = aimed(p, e), big = Math.max(...sz) > 40, mid = big ? at.c : e.mid()
  if (big) at.c[2] = clamp(Math.min(at.c[2], eye_of(p)[2] + 24), mn[2], mx[2])
  if (e.cls === 'func_door' && e.mang[1] >= 0) {
    const n = ang_vecs([0, e.mang[1], 0]).f, c = mid === at.c ? mid : ma(mid, Math.abs(dot(n, sz)) / 2, n)
    if (dot(n, sub(eye_of(p), c)) > 0) return { kind: e.st === 'shut' || e.st === 'closing' ? 'pull' : 'shove', c, n }
  }
  if (e.cls === 'func_blind') {
    const rail = g.ents.find(q => q.name === e.kv.rail), up = e.down() > .5, z = rail ? rail.mid()[2] : mn[2]
    return { kind: 'tug', c: [at.c[0], at.c[1], z], n: at.n, on: rail, sg: up ? 1 : -1 }
  }
  if (e.cls === 'func_button') {
    const c = [0, 1, 2].map(k => at.n[k] ? at.c[k] + at.n[k] * .5 : mid[k])
    if (g.ents.some(q => q.cls === 'func_blind' && q.name === e.target)) return { kind: 'tug', c, n: at.n, sg: -1 }
    if (e.sf & 32) return Math.max(...sz) < 2 ? { kind: 'twist', c, n: at.n } : { kind: 'flick', c, n: at.n, sg: g.lights[e.target]?.on ? -1 : 1 }
    return { kind: 'poke', c, n: at.n }
  }
  return { kind: Math.max(...sz) < 14 ? 'poke' : 'shove', ...at }
}

function miss(p, c) {
  const eye = eye_of(p), d = sub(c, eye), q = add(ma(eye, 18 / len(d), d), [0, 0, -5])
  g.snd.play('deny', { vol: .35 })
  return { kind: 'miss', c: q, n: mul(d, -1 / len(d)), on: { pos: [0, 0, 0], ang: [0, 0, 0] } }
}

export function reach_for(p, e, done) {
  const t = p.tool, old = t.act
  const bare = p.gun || p.dead || full(p) || !g.cv.cl_hands || g.cv.cl_thirdperson
  if (done && bare) return
  let s = e.busy || e.socket ? { kind: 'plug', c: e.pos } : spot(p, e)
  if (!can_reach(p, s)) {
    if (done) return
    if (bare) { g.snd.play('deny', { vol: .35 }); return }
    s = miss(p, s.c)
  } else if (bare || s.kind === 'plug') { e.use?.(p); return }
  if (old && (!old.fired || done)) { if (done) return; old.fired = true; old.e.use?.(p) }
  const on = s.on || e, M = m34(on.ang, on.pos)
  t.act = {
    ...s, e, on, t: 0, out: -1, fired: !!done || s.kind === 'hold' || s.kind === 'miss', c: m34_ipt(M, s.c), n: m34_ipt(M, add(on.pos, s.n)), sg: s.sg || 1,
    from: old?.now || { at: AWAY, ang: AW_ANG, pose: POSE.relax }, mdl: null
  }
}

export function reach_tick(p, dt) {
  const t = p.tool
  if (p.grab && !t.act) reach_for(p, p.grab.e)
  const a = t.act
  if (!a) return
  if (p.dead) { t.act = null; return }

  if (t.up > .3) return
  const k = K[a.kind]
  a.t += dt

  if (a.out < 0 && a.kind !== 'miss' && !(a.stay = k.stay && p.grab?.e === a.e)) {
    const M = m34(a.on.ang, a.on.pos)
    if (!can_reach(p, { ...a, c: m34_pt(M, a.c), n: m34_rot(M, a.n) }, 3)) { a.fired = true; a.out = 0; a.rest = a.now || a.from }
  }
  if (!a.fired && a.t >= k.fire) {
    a.fired = true
    if (!a.e.gone) {
      if (a.kind === 'take') a.mdl = a.e.mdl
      a.e.use(p)
      if (a.kind === 'knob' && !a.e.st) a.stuck = true
    }
  }
  if (a.out < 0 && a.t >= k.end + (a.stuck ? .12 : 0) && !a.stay) { a.out = 0; a.rest = a.now }
  if (a.out >= 0 && (a.out += dt / BACK) >= 1) t.act = null
}

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = k => k * k * (3 - 2 * k), wrap = d => ((d + 180) % 360 + 360) % 360 - 180
const O = [0, 0, 0], st = { seq: 'idle', t: 0, ctl: {} }, it = { seq: 'idle', t: 0 }, mats = new Float32Array(64 * 12), imat = new Float32Array(64 * 12)
function keyed(ks, t) {
  let i = 0
  while (i < ks.length - 1 && ks[i + 1][0] <= t) i++
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)], f = a === b ? 0 : ease(clamp((t - a[0]) / (b[0] - a[0]), 0, 1))
  return [mix(POSE[a[1]], POSE[b[1]], f), mix(a[2] || O, b[2] || O, f), mix(a[3] || O, b[3] || O, f)]
}

function hand_now(a, v, eye, ang) {
  if (a.out >= 0) {

    const r = a.rest, k = ease(a.out), q = ease(clamp(a.out * 2.6, 0, 1)), back = Math.sin(Math.min(1, a.out * 1.5) * Math.PI) * 1.4
    return { at: add(mix(r.at, AWAY, k), [-back, 0, back * .4]), ang: mix(r.ang, AW_ANG, k), pose: mix(r.pose, a.mdl ? POSE.fist : POSE.relax, q) }
  }
  const k = K[a.kind], M = m34(a.on.ang, a.on.pos), n = m34_rot(M, a.n), c = m34_pt(M, a.c)
  let [pose, off, rot] = keyed(k.keys, a.t)
  const up = a.sg * (a.kind === 'flick' || a.kind === 'tug' ? 1 : 0)
  if (up) { off = [off[0], off[1], off[2] * up]; rot = [rot[0] * up, rot[1], rot[2]] }
  if (a.on !== a.e) off = O
  if (a.stuck) rot = [rot[0], rot[1], rot[2] + Math.sin((a.t - k.fire) * 48) * 13]
  const yaw = clamp(wrap(Math.atan2(-n[1], -n[0]) * 180 / Math.PI - ang[1]), -55, 55), fr = ang_vecs([0, ang[1] + yaw, 0])
  const w = [ang[0] * .45 + k.a[0] + rot[0], ang[1] + yaw + k.a[1] + rot[1], k.a[2] + rot[2]]
  const tip = ma(ma(ma(c, off[0], fr.f), -off[1], fr.r), off[2], [0, 0, 1])

  const s0 = m34_ipt(v, tip), l0 = Math.min(1, FAR / len(s0)), arm = sub(mul(s0, l0), SHLD), ay = Math.atan2(arm[1], arm[0]) * 180 / Math.PI, ap = -Math.atan2(arm[2], Math.hypot(arm[0], arm[1])) * 180 / Math.PI
  w[1] = ang[1] + clamp(w[1] - ang[1], ay - 32, ay + 32); w[0] = ang[0] + clamp(w[0] - ang[0], ap - 45, ap + 50)
  const d = sub(tip, eye)
  const to = { at: m34_ipt(v, sub(add(eye, mul(d, Math.min(1, FAR / len(d)))), m34_rot(m34(w, O), k.h))), ang: [w[0] - ang[0], w[1] - ang[1], w[2]], pose }
  if (a.t >= R) return to

  const x = a.t / R, s = 1 - (1 - x) ** 2.4, b = Math.sin(x * Math.PI)
  return { at: add(mix(a.from.at, to.at, s), [0, -b * .8, b * 1.6]), ang: mix(a.from.ang, to.ang, ease(x)), pose: mix(a.from.pose, pose, ease(Math.min(1, x * 1.6))) }
}

const FING = [0, 1, 2, 3].flatMap(i => ['a', 'b', 'c'].map(j => 'f' + i + j))
export function pose_arm(pose, at, a, shld, out) {

  const d = m34_ipt(m34(a, at), shld), l = len(d), y = Math.atan2(-d[1], -d[0]) * 180 / Math.PI, q = Math.asin(clamp(d[2] / l, -1, 1)) * 180 / Math.PI, c = st.ctl = {}
  for (const [b, x] of [['el', 13], ['el2', 9], ['el3', 4.5]]) c[b] = [q, y, 0, ...add(mul(d, x / 13), [x, 0, 0])]
  c.wr = [q / 2, y / 2, 0]
  FING.forEach((b, i) => { c[b] = [pose[i], 0, 0] })
  c.t1 = pose.slice(12, 15); c.t2 = [0, pose[15], 0]; c.t3 = [0, pose[16], 0]
  return mdls.v_arm.pose(st, at, a, out)
}

export function reach_view(p, eye, ang) {
  const a = p.tool.act
  if (!a || (p.tool.up > .3 && !a.t)) return null
  const v = m34(ang, eye), h = a.now = hand_now(a, v, eye, ang), at = m34_pt(v, h.at), w = [ang[0] + h.ang[0], ang[1] + h.ang[1], h.ang[2]]
  pose_arm(h.pose, at, w, m34_pt(v, SHLD), mats)
  const and = []
  if (a.mdl && mdls[a.mdl]) {
    const M = m34(w, at)
    mdls[a.mdl].pose(it, m34_pt(M, [4.7, a.mdl === 'cell' ? .8 : 0, -2.3]), [0, w[1] + 90, 0], imat)
    and.push({ mdl: a.mdl, mats: imat, pos: eye, lpos: p.pos })
  }
  return { mdl: 'v_arm', mats, pos: eye, lpos: p.pos, and }
}
