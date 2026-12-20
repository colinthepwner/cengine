import fs from 'node:fs'
import { cross, sub, dot, norm } from '../src/vec.js'
import { rd_wad } from '../src/wad.js'

const DIM = { sky: [16, 16], '!water': [64, 64], '!flood': [64, 64], glass1: [64, 64], '~fluor1': [32, 32], '~fluor2': [32, 32], '~lite_r': [16, 16], '~lite_o': [16, 16] }

const WADS = ['wads/hometex.wad', 'wads/photos.wad']
for (const w of WADS) for (const [n, t] of rd_wad(new Uint8Array(fs.readFileSync(w)).buffer)) DIM[n] = [t.w, t.h]

const SC = {
  woodflr1: .375, woodflr1_s: .5, certile1_s: .25, bathtl1_s: .375, carpet1: .25, carpet2: .4, couch1: .32, matress1: .225, blanket1: .28, wool1: .28, rugstrp1: .25, greywod1: .2, seagras1: .19, tweed1: .28, ceil1: .4, drkwood1: .3, drkwood2: .28, ltwood1: .28, whtwood1: .2, railwd1: [.5, .2], brass1: .25, blind1: .25, blindtop: .25, paintwl1: .5, osb1: .375, osb2: .375, fibrgls1: .25, fibrgls2: .25,
  oak1: .25, stud1: .3, gypbak1: .25, romex1: [.056, .25], romex2: [.056, .25], condut1: [.14, .25],
  granite1: .25, granite1_s: .5, cntrtop1: .25, terrycl1_s: .25, cabface1: .5, granite1_e: [.25, .0625], cntrtop1_e: [.25, .0625],
  basebrd1: [.5, .25], trim1_h: [.5, .125], trim1: [.125, .5], doortrm1: [.25, .5], casing1: [.25, .5], crown1: [.5, .25],
  glass1: 1, '!water': 1, '!flood': 1, sky: 4
}
const TH = 16, f = x => +x.toFixed(4) + 0 + ''
const str = v => v.map(f).join(' ')

const SIDES = { px: [1, 0, 0], nx: [-1, 0, 0], py: [0, 1, 0], ny: [0, -1, 0], t: [0, 0, 1], u: [0, 0, -1] }
const DIRS = { px: [1, 0], nx: [-1, 0], py: [0, 1], ny: [0, -1] }
const side_of = v => Object.keys(SIDES).find(k => dot(SIDES[k], v) > .9)

function plane(p, n, bnd, tx, mul = 1) {
  const [tex, o] = Array.isArray(tx) ? tx : [tx, {}]
  const [tw, th] = DIM[tex] || [16, 16]
  let U = Math.abs(n[2]) > .7 ? [1, 0, 0] : norm(cross([0, 0, 1], n)), V = Math.abs(n[2]) > .7 ? [0, -1, 0] : [0, 0, -1]
  if (o.turn) [U, V] = [V, U]
  if (o.run) { U = norm(o.run); V = norm(cross(n, U)) }
  let s = o.s ?? SC[tex] ?? .5
  let [su, sv] = Array.isArray(s) ? s : [s, s]
  su *= mul; sv *= mul
  let ou = 0, ov = 0
  if (o.fit || o.px || o.at || o.mid) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [0, 1, 2].map(k => bnd[i >> k & 1][k]))
    const us = c.map(q => dot(q, U)), vs = c.map(q => dot(q, V))
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs)
    if (o.mid) { ou = -(u0 + u1) / 2 / su; ov = -(v0 + v1) / 2 / sv } else if (o.at) {
      ou = -u0 / su; ov = -v0 / sv
      if (o.flip) { U = U.map(x => -x); ou = u1 / su }
    } else {
      const [a, b, d, e] = o.px || [0, 0, tw, th]
      su = (u1 - u0) / (d - a); sv = (v1 - v0) / (e - b)
      ou = a - u0 / su; ov = b - v0 / sv
      if (o.flip) { U = U.map(x => -x); ou = a + u1 / su }
    }
  }
  if (o.pin) { ou = o.pin[1] - dot(o.pin[0], U) / su; ov = o.pin[2] - dot(o.pin[0], V) / sv }
  const a = Math.abs(n[2]) > .7 ? [1, 0, 0] : [0, 0, 1], b = norm(cross(a, n)), c = cross(n, b)
  const q = [p.map((x, i) => x + c[i] * 64), p, p.map((x, i) => x + b[i] * 64)]

  if (dot(cross(sub(q[0], p), sub(q[2], p)), n) < 0) q.reverse()
  return q.map(v => `( ${str(v)} )`).join(' ') + ` ${tex} [ ${str([...U, ou])} ] [ ${str([...V, ov])} ] 0 ${+su.toFixed(10)} ${+sv.toFixed(10)}`
}

const pick = (sp, k) => typeof sp === 'string' || Array.isArray(sp) ? sp : sp[k] ?? (k !== 't' && k !== 'u' ? sp.s : undefined) ?? sp.a ?? 'null'

export function mk_box(a, b, sp, mul = 1) {
  const lo = a.map((x, i) => Math.min(x, b[i])), hi = a.map((x, i) => Math.max(x, b[i]))
  if (lo.some((x, i) => hi[i] - x < .01)) throw Error(`flat box ${lo} ${hi}`)
  return Object.entries(SIDES).map(([k, n]) => plane(n.map((x, i) => x > 0 ? hi[i] : lo[i]), n, [lo, hi], pick(sp, k), mul))
}

const BEV = .5
const EDGES = ['px', 'nx', 'py', 'ny'].map(k => [k, 't']).concat([['px', 'py'], ['px', 'ny'], ['nx', 'py'], ['nx', 'ny']])
export function mk_soft(a, b, sp, r, es = EDGES, mul = 1) {
  const lo = a.map((x, i) => Math.min(x, b[i])), hi = a.map((x, i) => Math.max(x, b[i]))
  r = Math.min(r * mul * BEV, ...hi.map((x, i) => (x - lo[i]) * .45))
  return [...mk_box(a, b, sp, mul), ...es.map(([u, v]) => {
    const n = SIDES[u].map((x, i) => x + SIDES[v][i])
    const p = n.map((x, i) => (x > 0 ? hi[i] : lo[i]) - SIDES[u][i] * r)
    return plane(p, norm(n), [lo, hi], pick(sp, v === 't' || v === 'u' ? v : u), mul)
  })]
}

export function mk_disc([x, y], r, z0, z1, sp, n = 12) {
  const bnd = [[x - r, y - r, z0], [x + r, y + r, z1]], q = r * Math.cos(Math.PI / n)
  return [plane([x, y, z1], [0, 0, 1], bnd, pick(sp, 't')), plane([x, y, z0], [0, 0, -1], bnd, pick(sp, 'u')), ...Array.from({ length: n }, (_, i) => {
    const a = (i + .5) / n * Math.PI * 2, v = [Math.cos(a), Math.sin(a), 0]
    return plane([x + v[0] * q, y + v[1] * q, z0], v, bnd, pick(sp, 's'))
  })]
}

export function mk_drum([x, y], r, th, z0, z1, out, inn, rim, n = 12) {
  const bnd = [[x - r, y - r, z0], [x + r, y + r, z1]], q = r * Math.cos(Math.PI / n), w = 2 * r * Math.sin(Math.PI / n)
  return Array.from({ length: n }, (_, i) => {
    const at = k => { const a = (i + k) / n * Math.PI * 2; return [Math.cos(a), Math.sin(a), 0] }
    const v = at(0), e = [at(-.5), at(.5)].map((p, j) => j ? [-p[1], p[0], 0] : [p[1], -p[0], 0]), o = [x, y, z1]
    const p = [x + v[0] * q, y + v[1] * q, z1], p2 = p.map((c, k) => c - v[k] * th), sc = t => [w * n / 4 / DIM[t][0], (z1 - z0) / DIM[t][1]]
    return [plane([x, y, z1], SIDES.t, bnd, rim), plane([x, y, z0], SIDES.u, bnd, rim), ...e.map(d => plane(o, d, bnd, 'null')),
      plane(p, v, bnd, [out, { s: sc(out), pin: [p, (i + .5) * 4 / n * DIM[out][0], 0] }]), plane(p2, v.map(c => -c), bnd, [inn, { s: sc(inn), pin: [p2, (i + .5) * -4 / n * DIM[inn][0], 0] }])]
  })
}

export function mk_bar([x, y], a, r0, r1, w, z0, z1, sp) {
  const v = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180), 0], s = [-v[1], v[0], 0], bnd = [[x - r1, y - r1, z0], [x + r1, y + r1, z1]]
  const at = (d, k) => [x + d[0] * k, y + d[1] * k, z0]
  return [plane([x, y, z1], SIDES.t, bnd, sp), plane([x, y, z0], SIDES.u, bnd, sp), plane(at(v, r1), v, bnd, sp), plane(at(v, r0), v.map(c => -c), bnd, sp),
    plane(at(s, w / 2), s, bnd, sp), plane(at(s, -w / 2), s.map(c => -c), bnd, sp)]
}

export function mk_roof([x, y], h0, h1, z0, z1, sp) {
  const bnd = [[x - h0, y - h0, z0], [x + h0, y + h0, z1]]
  return [plane([x, y, z1], SIDES.t, bnd, sp), plane([x, y, z0], SIDES.u, bnd, sp),
    ...['px', 'nx', 'py', 'ny'].map(k => plane([x + SIDES[k][0] * h0, y + SIDES[k][1] * h0, z0], norm([SIDES[k][0] * (z1 - z0), SIDES[k][1] * (z1 - z0), h0 - h1]), bnd, sp))]
}

export function mk_prism(ax, pts, w0, w1, sp) {
  const P = (h, z, w) => ax === 'x' ? [h, w, z] : [w, h, z]
  const all = pts.flatMap(([h, z]) => [P(h, z, w0), P(h, z, w1)])
  const bnd = [Math.min, Math.max].map(m => [0, 1, 2].map(k => m(...all.map(p => p[k]))))
  const mid = [0, 1].map(k => pts.reduce((s, p) => s + p[k], 0) / pts.length)
  const out = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length]
    let n = norm([q[1] - p[1], p[0] - q[0], 0])
    if ((mid[0] - p[0]) * n[0] + (mid[1] - p[1]) * n[1] > 0) n = n.map(x => -x)
    const N = P(n[0], n[1], 0)
    return plane(P(p[0], p[1], w0), N, bnd, pick(sp, n[1] > .5 ? 't' : n[1] < -.5 ? 'u' : 's'))
  })
  const e = P(0, 0, 1)
  return [...out, plane(P(...pts[0], w1), e, bnd, pick(sp, 'f')), plane(P(...pts[0], w0), e.map(x => -x), bnd, pick(sp, 'f'))]
}

const PROF = [
  [[0, 5.66], [1.72, 5.66], [2.45, 6.5], [2.5, 8], [0, 8]],
  [[0, 2.1], [1.2, 2.1], [1.9, 4], [2.05, 4.7], [1.72, 5.66], [0, 5.66]],
  [[0, 0], [1.25, 0], [1.4, 1.3], [1.2, 2.1], [0, 2.1]]
]

function mk_mould(ax, wl, sg, z0, w0, w1, g) {
  const tx = ['crown1', { s: SC.crown1.map(v => v * g), pin: [ax === 'x' ? [wl, 0, z0 + 8 * g] : [0, wl, z0 + 8 * g], 0, 0] }]
  return PROF.map(pts => mk_prism(ax, pts.map(([o, z]) => [wl + sg * o * g, z0 + z * g]), w0, w1, { a: 'cabface1', s: tx, t: 'cabface1', u: tx }))
}

const RAIL = [[-.9, 0], [.9, 0], [1.4, .9], [1.35, 1.8], [.8, 2.6], [-.8, 2.6], [-1.35, 1.8], [-1.4, .9]]

function mk_tube(p0, p1, out, tex, n0, n1) {
  const d = sub(p1, p0), h = norm([d[0], d[1], 0]), s = [-h[1], h[0], 0], P = ([u, v]) => [p0[0] + s[0] * u, p0[1] + s[1] * u, p0[2] + v]
  const mid = P([0, 1.3]), bnd = [p0, p1]
  return [...out.map((q, i) => {
    const a = P(q), b = P(out[(i + 1) % out.length])
    let n = norm(cross(d, sub(b, a)))
    if (dot(n, sub(a, mid)) < 0) n = n.map(x => -x)
    return plane(a, n, bnd, [tex, { run: d, pin: [a, 0, i * 7] }])
  }), plane(p1, n1 || h, bnd, tex), plane(p0, n0 || h.map(x => -x), bnd, tex)]
}

export class Fr {
  constructor(k, dir, o, s = 1) {
    const [dx, dy] = DIRS[dir]
    Object.assign(this, { k, dir, o, s, d: [dx, dy, 0], r: [-dy, dx, 0] })
  }
  p(x, y, z) { return this.o.map((q, i) => q + (this.r[i] * x + this.d[i] * y + (i === 2 ? z : 0)) * this.s) }
  at(x, y = 0, z = 0) { return new Fr(this.k, this.dir, this.p(x, y, z), this.s) }

  spec(sp) {
    if (typeof sp === 'string' || Array.isArray(sp)) return sp
    const neg = v => v.map(x => -x), m = { a: sp.a, s: sp.s, t: sp.t, u: sp.u }
    for (const [k, v] of [['f', this.d], ['b', neg(this.d)], ['r', this.r], ['l', neg(this.r)]]) if (sp[k]) m[side_of(v)] = sp[k]
    return m
  }
  mk(a, b, sp) { return mk_box(this.p(...a), this.p(...b), this.spec(sp), this.s) }
  box(a, b, sp) { if (sp === 'clip') this.k.note(this.p(...a), this.p(...b)); this.k.brs.push(this.mk(a, b, sp)); return this }

  det(a, b, sp) {
    const es = this.lite(a, b, this.spec(sp))
    ;(this.s > 1 ? this.k.brs : this.k.dets).push(es.length ? this.mks(a, b, sp, .6, es.join(' ')) : this.mk(a, b, sp))
    return this
  }

  lite(a, b, m) {
    const d = a.map((x, i) => Math.abs(b[i] - x)), [lo, md, hi] = [...d].sort((p, q) => p - q), ok = k => ![].concat(pick(m, k))[0].match(/^null$|^[~{]/)
    if (lo < this.k.bev[0] || hi < this.k.bev[1]) return []
    const bk = Math.min(a[1], b[1]) < .1, ax = d.indexOf(hi)
    let es = ax === 2 ? ['fl', 'fr', 'bl', 'br'] : ax === 1 ? ['lt', 'rt', 'lu', 'ru'] : ['ft', 'fu', 'bt', 'bu']
    if (d[1] === lo && md > 4 * lo) es = ['ft', 'fu', 'fl', 'fr']
    const at = { f: side_of(this.d), b: side_of(this.d.map(x => -x)), r: side_of(this.r), l: side_of(this.r.map(x => -x)), t: 't', u: 'u' }
    return es.filter(e => !(bk && e[0] === 'b') && [...e].every(c => ok(at[c])))
  }

  soft(a, b, sp, r, es) { (this.s > 1 ? this.k.brs : this.k.dets).push(this.mks(a, b, sp, r, es)); return this }
  mks(a, b, sp, r = .5, es) {
    const neg = v => v.map(x => -x), m = { f: this.d, b: neg(this.d), r: this.r, l: neg(this.r), t: SIDES.t, u: SIDES.u }
    return mk_soft(this.p(...a), this.p(...b), this.spec(sp), r, es?.split(' ').map(e => [...e].map(c => side_of(m[c]))), this.s)
  }

  trim(W, H, r0, r1, th) {
    const ax = this.d[0] ? 'y' : 'x', k = ax === 'x' ? 0 : 1, C = 'cabface1', w = [0, th].map(y => this.p(0, y, 0)[1 - k])
    const put = (pts, f) => (this.s > 1 ? this.k.brs : this.k.dets).push(mk_prism(ax, pts.map(([x, z]) => { const p = this.p(x, 0, z); return [p[k], p[2]] }), Math.min(...w), Math.max(...w), { a: C, f: ['casing1', { at: 1, s: SC.casing1.map(v => v * this.s), ...f }] }))
    for (const e of [-1, 1]) put([[e * (W + r0), 0], [e * (W + r1), 0], [e * (W + r1), H + r1], [e * (W + r0), H + r0]], { flip: e > 0 })
    put([[-W - r0, H + r0], [W + r0, H + r0], [W + r1, H + r1], [-W - r1, H + r1]], { turn: 1 })
    return this
  }

  mould(x0, x1, z, h) {
    const k = this.d[0] ? 0 : 1, w = [x0, x1].map(x => this.p(x, 0, 0)[1 - k]).sort((a, b) => a - b), o = this.p(0, 0, z - h)
    ;(this.s > 1 ? this.k.brs : this.k.dets).push(...mk_mould('xy'[k], o[k], this.d[k], o[2], ...w, h / 8 * this.s))
    return this
  }
  clip(a, b) { return this.s > 1 ? this : this.box(a, b, 'clip') }
  yaw(off = 0) { return (Math.atan2(this.d[1], this.d[0]) * 180 / Math.PI + off + 360) % 360 }
  ent(cls, kv, brs) { this.k.ent(cls, kv, brs); return this }
  pt(cls, p, kv) { this.k.pt(cls, this.p(...p), kv); return this }
}

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)

export class Kit {
  constructor(kv) {
    this.kv = { classname: 'worldspawn', mapversion: '220', wad: WADS.join(';'), _minlight: '7', ...kv }
    Object.assign(this, { airs: [], brs: [], dets: [], ents: [], uid: 0, bev: [1, 5], lit: new Set(), sw: new Set(), rails: [], newels: [], clips: [] })
  }
  ent(cls, kv = {}, brs = []) { this.ents.push({ kv: { classname: cls, ...kv }, brs }); return this }
  tag() { return this.tags = (this.tags || 0) + 1 }
  pt(cls, p, kv = {}) { return this.ent(cls, { origin: str(p), ...kv }) }
  fr(dir, x, y, z = 0, s = 1) { return new Fr(this, dir, [x, y, z], s) }
  box(a, b, sp) { if (sp === 'clip') this.note(a, b); this.brs.push(mk_box(a, b, sp)); return this }

  note(a, b) { this.clips.push([a.map((v, i) => Math.min(v, b[i])), a.map((v, i) => Math.max(v, b[i]))]) }
  det(a, b, sp) { this.dets.push(mk_box(a, b, sp)); return this }
  soft(a, b, sp, r) { this.dets.push(mk_soft(a, b, sp, r)); return this }
  clip(a, b) { return this.box(a, b, 'clip') }
  prism(ax, pts, w0, w1, sp) { this.brs.push(mk_prism(ax, pts, w0, w1, sp)); return this }

  air(a, b, o = {}) { this.airs.push({ a, b, o }); return this }

  hole(ax, p0, p1, c, w, z, h, o = {}) {
    const j = o.jamb || 'cabface1', A = [p0, c - w / 2, z], B = [p1, c + w / 2, z + h], sw = p => ax === 'x' ? p : [p[1], p[0], p[2]]
    this.air(sw(A), sw(B), { hole: 1, f: o.f || (o.sill ? 'cabface1' : 'woodflr1'), c: j, w: j })
    const q = o.s || 1, W = w / 2 / q, H = h / q
    if (o.case !== false) for (const [side, pos] of [[-1, p0], [1, p1]]) {
      const fr = this.fr(ax === 'x' ? (side > 0 ? 'px' : 'nx') : side > 0 ? 'py' : 'ny', ...(ax === 'x' ? [pos, c] : [c, pos]), z, q)
      const b = o.sill ? -2 : 0

      fr.trim(W, H, 0, 8, 2).trim(W, H, 5.75, 8, 2.7)
      if (o.sill) fr.det([-W - 10, 0, -4], [W + 10, 4, 0], 'cabface1').mould(-W - 8, W + 8, -4, 5)
    }
    return this
  }

  door(ax, p0, p1, c, z, o = {}) {
    const s = o.s || 1, W = 56 * s, H = 112 * s, n = o.pair ? 2 : 1, m = (p0 + p1) / 2, th = 2 * s, id = 'pair' + this.uid++
    this.hole(ax, p0, p1, c, W * n + s, z, H + s, o).jambs(ax, p0, p1, c, W * n + s, z, H + s, s, o.pair ? 0 : o.hinge === 'hi' ? -1 : 1)
    for (let i = 0; i < n; i++) {
      const lo = c - W * n / 2 + i * W, hi = lo + W, hinge_lo = o.pair ? !i : o.hinge !== 'hi'
      const sw = p => ax === 'x' ? p : [p[1], p[0], p[2]], z0 = z + s / 2
      const h = hinge_lo ? lo + th : hi - th
      const fit = q => ['door1', { fit: 1, flip: q }]
      const sp = ax === 'x' ? { a: 'cabface1', px: fit(!hinge_lo), nx: fit(hinge_lo) } : { a: 'cabface1', ny: fit(!hinge_lo), py: fit(hinge_lo) }
      this.ent('func_door_rotating', { distance: '90', speed: s > 1 ? '45' : '150', wait: '-1', ...(o.pair ? { pair: id } : {}), ...o.kv }, [
        mk_box(sw([m - th, lo, z0]), sw([m + th, hi, z0 + H]), sp),

        mk_box(sw([m - .6 * s, lo - (i ? 0 : .9 * s), z0 - .9 * s]), sw([m + .6 * s, hi + (i < n - 1 ? 0 : .9 * s), z0 + H + .9 * s]), ax === 'x' ? { a: 'null', px: 'cabface1', nx: 'cabface1' } : { a: 'null', py: 'cabface1', ny: 'cabface1' }),
        mk_box(sw([m - 1, h - 1, z0]), sw([m + 1, h + 1, z0 + H]), 'origin')])
    }
    return this
  }

  jambs(ax, p0, p1, c, w, z, h, s, latch) {
    const m = (p0 + p1) / 2, q = (p1 - p0) / 2 / s, at = v => ax === 'x' ? [m, v] : [v, m]
    for (const e of [-1, 1]) {
      const fr = this.fr((e < 0 ? 'p' : 'n') + (ax === 'x' ? 'y' : 'x'), ...at(c + e * w / 2), z, s)
      const g = fr.r[ax === 'x' ? 0 : 1], flip = g > 0, H = h / s

      fr.det([g * 2, 0, 0], [g * q, .7, H], { a: 'cabface1', f: ['jamb1', { px: [0, 0, 24, 128], flip }] })
      fr.det([-g * q, 0, 0], [g * 2, .1, H], { a: 'cabface1', f: ['jamb1', { px: [24, 0, 64, 128], flip }] })
      if (latch === e) fr.ent('func_illusionary', {}, [fr.mk([-1.35, .1, 48.2], [1.35, .2, 51.8], { a: 'null', f: ['{strike1', { fit: 1, flip }] })])
    }
    const lo = [m + 2 * s, c - w / 2, z + h - .7 * s], hi = [p1, c + w / 2, z + h], sw = p => ax === 'x' ? p : [p[1], p[0], p[2]]
    return (s > 1 ? this.box : this.det).call(this, sw(lo), sw(hi), 'cabface1')
  }

  window(ax, p0, p1, c, w, z, h, o = {}) {
    const s = o.s || 1, dir = o.in || 'p' + ax, pos = dir[0] === 'p' ? p1 : p0, W = w / s, H = h / s, C = 'cabface1', T = 'track1'
    this.hole(ax, p0, p1, c, w, z, h, { sill: 1, ...o })
    const fr = this.fr(dir, ...(ax === 'x' ? [pos, c] : [c, pos]), z, s), n = Math.max(1, Math.round(W / 64)), gl = { a: 'null', f: 'glass1', b: 'glass1' }
    for (let i = 0; i < n; i++) {
      const x0 = -W / 2 + W * i / n + (i ? 1.5 : 0), x1 = -W / 2 + W * (i + 1) / n - (i < n - 1 ? 1.5 : 0), m = H / 2
      if (i) fr.det([x0 - 3, -12.5, 0], [x0, -6, H], C)
      fr.det([x0, -12, 0], [x0 + 1, -6.4, H], T).det([x1 - 1, -12, 0], [x1, -6.4, H], T)
      const sash = (y0, y1, z0, z1, st, bot, top) => {
        const a = x0 + 1, b = x1 - 1, g0 = a + st, g1 = b - st, rows = z1 - z0 > 30 ? 2 : 1, y = (y0 + y1) / 2
        fr.det([a, y0, z0], [g0, y1, z1], C).det([g1, y0, z0], [b, y1, z1], C)
        fr.det([g0, y0, z0], [g1, y1, z0 + bot], C).det([g0, y0, z1 - top], [g1, y1, z1], C)
        for (let k = 1; k < 3; k++) { const q = g0 + (g1 - g0) * k / 3; fr.det([q - .6, y - .7, z0 + bot], [q + .6, y + .7, z1 - top], C) }
        if (rows > 1) { const q = (z0 + bot + z1 - top) / 2; fr.det([g0, y - .7, q - .6], [g1, y + .7, q + .6], C) }
        return fr.mk([g0, y - .2, z0 + bot], [g1, y + .2, z1 - top], gl)
      }
      const pane = [sash(-11.6, -9.2, m - 1.2, H, 2.2, 2.4, 2.4), sash(-9, -6.6, 0, m + 1.2, 2.6, 3.6, 2.4)], q = (x0 + x1) / 2
      fr.det([q - 2.4, -8.8, m + 1.2], [q + 2.4, -7, m + 1.8], T).det([q - .6, -8.4, m + 1.8], [q + 2, -7.4, m + 2.5], T)
      fr.ent('func_breakable', { material: '0', health: '15', rendermode: '2', renderamt: '26' }, pane)
    }
    return this
  }

  glow(a, b, sp, name) {
    if (name) this.lit.add(name)
    return this.ent('func_wall', name ? { lit_by: name } : {}, [mk_box(a, b, sp)])
  }
  light(p, name, br = 180, c = '255 226 184', o = {}) {
    if (name) this.lit.add(name)
    return this.pt('light', p, { _light: `${c} ${f(br * (this.dim || .85))}`, ...(name ? { targetname: name } : {}), ...(o.off ? { spawnflags: '1' } : {}) })
  }

  lamp(x, y, z, name, o = {}) {
    const w = (o.w || 24) / 2, l = (o.l || o.w || 24) / 2, t = o.cold ? '~fluor1' : '~fluor2'
    this.det([x - w - 2, y - l - 2, z - 3], [x + w + 2, y + l + 2, z], 'cabface1')
    this.glow([x - w, y - l, z - 4], [x + w, y + l, z - 3], { a: t, t: 'null' }, name)
    return this.light([x, y, z - (o.dz || 36)], name, o.br, o.c || (o.cold ? '214 234 255' : undefined), o)
  }

  can(x, y, z, name, o = {}) {
    this.lit.add(name)
    this.ent('func_wall', { lit_by: name }, [mk_disc([x, y], 5, z - .6, z, { s: 'cabface1', t: 'null', u: ['+0~can', { fit: 1 }] })])
    this.pt('light_spot', [x, y, z - 3], { _light: `255 226 184 ${f((o.br || 180) * (this.dim || .85))}`, targetname: name, pitch: '-90', _cone: '50', _cone2: '84' })
    return this.light([x, y, z - 18], name, (o.br || 180) * .16, undefined, o)
  }

  pendant(x, y, z, drop, name, o = {}) {
    const w = (o.w || 20) / 2, q = z - drop

    this.ent('func_illusionary', {}, [mk_box([x - 4, y - 4, z - 2], [x + 4, y + 4, z], 'cabface1'), mk_box([x - .5, y - .5, q + 14], [x + .5, y + .5, z - 2], 'swgang_l'),
      mk_box([x - w - 1, y - w - 1, q + 12], [x + w + 1, y + w + 1, q + 14], 'swgang_l')])
    this.glow([x - w, y - w, q], [x + w, y + w, q + 12], '~fluor2', name)
    return this.light([x, y, q - 12], name, o.br, o.c, o).light([x + 6, y + 6, q + 34], name, (o.br || 180) * .35, o.c, o)
  }

  sw_plate(dir, wall, c, z, names, s = 1) {
    const ax = dir[1] === 'x', n = [names].flat(), fr = this.fr(dir, ...(ax ? [wall, c] : [c, wall]), z + 56 * s, s)
    for (const t of n) this.sw.add(t)
    return this.plate(fr, n.map(t => ({ target: t, spawnflags: '32' })))
  }

  plate(fr, btns) {
    const g = 3.5, e = .875, w = g * btns.length / 2 + e, plate = '' + this.uid++, a = ['swcap1', { px: [2, 8, 14, 12] }], f = ['swcap1', { px: [4, 0, 8, 32] }]
    const L = { a, f, b: 'null', r: 'null' }, R = { a, f, b: 'null', l: 'null' }, M = { a, f: ['+0swgngs', { fit: 1 }], b: 'null', l: 'null', r: 'null' }
    this.ent('func_illusionary', { plate }, [fr.mks([-w, 0, -3.5], [-w + e, 1, 3.5], L, .7, 'ft fu fl'), fr.mks([w - e, 0, -3.5], [w, 1, 3.5], R, .7, 'ft fu fr')])
    btns.forEach((kv, i) => this.ent('func_button', { ...kv, plate }, [fr.mks([-w + e + i * g, 0, -3.5], [-w + e + i * g + g, 1, 3.5], M, .7, 'ft fu')]))
    return this
  }

  outlet(dir, wall, c, z, s = 1, up = 18, kv = {}) {
    const fr = this.fr(dir, ...(dir[1] === 'x' ? [wall, c] : [c, wall]), z + up * s, s)
    if (s === 1) this.pt('info_outlet', fr.p(0, .75, 3.5), { dir: str(fr.d), ...kv })
    return this.ent('func_illusionary', { plate: '' + this.uid++ }, [fr.mks([-2.13, 0, 0], [2.13, .75, 7], { a: ['swcap1', { px: [2, 8, 14, 12] }], b: 'null', f: ['{outlts', { fit: 1 }] }, .6, 'ft fu fl fr')])
  }

  plug(p, name, kv = {}) { return this.pt('prop_plug', p, { targetname: name, length: '96', ...kv }) }
  needs(light, what, kv = {}) { return this.ent('logic_needs', { target: light, needs: what, origin: '0 0 0', ...kv }) }

  flood(a, b, needs) { return this.box(a, b, '!flood').ent('logic_shock', { box: str([...a, ...b]), needs, origin: '0 0 0' }) }

  breakers(dir, wall, c, z, names) {
    const ax = dir[1] === 'x', fr = this.fr(dir, ...(ax ? [wall, c] : [c, wall]), z + 34), M = 'blkmetl1', T = 'brkpan1', plate = '' + this.uid++

    const [x0, x1, z0, z1] = [-6.1, 6.1, 4.1, 37.9], p = [23.5, 17, 72.5, 158.5], S = { a: 'brkhnd1', b: 'null' }, f = px => ({ a: ['brkpan1', { px: [4, 10, 12, 18] }], b: 'null', f: [T, { px }] })

    for (const q of [[[-12, 0, 0], [x0, 4, 42], f([0, 0, p[0], 176])], [[x1, 0, 0], [12, 4, 42], f([p[2], 0, 96, 176])], [[x0, 0, 0], [x1, 4, z0], f([p[0], p[3], p[2], 176])],
      [[x0, 0, z1], [x1, 4, 42], f([p[0], 0, p[2], p[1]])], [[x0, 0, z0], [x1, 2.2, z1], { a: M, f: ['brkded1', { fit: 1 }] }]]) this.dets.push(fr.mk(...q))
    const H = z1 - z0, W = x1 - x0, at = (sd, i) => [x0 + W * (sd ? .512 : .165), z1 - H * (.197 + .0446 * i)], w = W * .293, h = H * .0425, still = [], on = {}
    names.forEach((n, i) => { on[(i & 1) + ':' + (1 + (i >> 1) * 2)] = n })
    for (const sd of [0, 1]) for (let i = 0; i < 10; i++) {
      const [x, t] = at(sd, i), n = on[sd + ':' + i], u = k => sd ? x + w * (1 - k) : x + w * k
      still.push(fr.mk([x, 2.2, t - h], [x + w, 3, t], { ...S, f: ['brkbod1', { fit: 1, flip: !!sd }] }))
      if (n) still.push(fr.mk([u(-.05), 3, t - h * .85], [u(.36), 3.15, t - h * .15], 'cabface1'))
      const hnd = fr.mk([u(.7), 3, t - h * .74], [u(.88), 3.9, t - h * .22], { ...S, f: ['brkhnd1', { fit: 1 }] })
      if (!n) still.push(hnd)
      else {
        const q = n.replace('-', '')
        this.ent('logic_state', { targetname: q, start: n[0] === '-' ? '0' : '1', origin: '0 0 0' })
        this.ent('func_button', { target: q, spawnflags: '32', plate, throw: str(fr.r.map(v => v * w * (sd ? .2 : -.2))) }, [hnd])
      }
    }
    this.ent('func_illusionary', { plate }, still)
    return this.ent('func_door_rotating', { distance: '125', speed: '170', wait: '-1', swing: '-1', spawnflags: '264', grab: '.51' }, [
      fr.mk([x0 + .05, 3.7, z0 + .05], [x1 - .05, 4.15, z1 - .05], { a: f([4, 10, 12, 18]).a, f: [T, { px: p }], b: ['brkdor1', { fit: 1 }] }),
      fr.mk([x0 - .2, 3.9, z0], [x0 + .3, 4.4, z1], 'origin')])
  }

  utility(dir, wall, c, w, z0, z1, pz) {
    const fr = this.fr(dir, ...(dir[1] === 'x' ? [wall, c] : [c, wall]), z0), h = z1 - z0, up = ['stud1', { turn: 1 }], x = w / 2, t = pz - z0 + 34
    fr.det([-x, 0, 0], [x, .3, h], { a: 'null', f: 'gypbak1' })
    for (const q of [-x, -15.5, 12.5, x - 3]) fr.det([q, 0, 2.5], [q + 3, 5, h - 2.5], up)
    fr.det([-x, 0, 0], [x, 5, 2.5], 'stud1').det([-x, 0, h - 2.5], [x, 5, h], 'stud1')
    for (const [q, u] of [[.36, -1], [.68, 1]]) for (const s of [-1, 1]) if (x - 18.5 > 4) fr.det([s < 0 ? -x + 3 : 15.5, 0, h * q + u * 2], [s < 0 ? -15.5 : x - 3, 5, h * q + u * 2 + 5.5], 'stud1')

    fr.det([-12.5, .3, 2.5], [12.5, 1.6, t + 1], up).det([-7.5, .3, t + 1], [8.5, 1.6, h - 2.5], up)
    fr.det([-11.2, .3, t + 41], [-8.6, 2.9, h], ['condut1', { mid: 1 }]).det([-3, .3, 0], [-1, 2.9, t], ['condut1', { mid: 1 }])
    for (const [q, n] of [[-5.6, 1], [-4.3, 1], [-3, 1], [3, 1], [4.3, 1], [5.6, 2]]) fr.det([q, 1.6, t + 41], [q + .9, 2.3, h - 2.5], { a: 'romex' + n, f: ['romex' + n, { at: 1 }] })
    fr.det([3, 1.6, 2.5], [3.9, 2.3, t], 'romex1').det([5.4, 1.6, 2.5], [6.9, 3.7, t], 'blkmetl1')
    return this.clip([...fr.p(-x, 0, 0)], [...fr.p(x, 5, h)])
  }

  vent(dir, wall, c, z, s = 1) {
    const fr = this.fr(dir, ...(dir[1] === 'x' ? [wall, c] : [c, wall]), z, s)
    return this.ent('func_illusionary', {}, [fr.mk([-7.5, 4, 0], [7.5, 9, .25 / Math.sqrt(s)], { a: 'null', t: ['{vent1', { fit: 1, turn: dir[1] === 'x' }] })])
  }

  stairs(dir, x0, y0, x1, y1, z0, z1, n, sp = {}) {
    const dz = (z1 - z0) / n, ax = dir[1] === 'x', up = dir[0] === 'p'
    const [a, b] = ax ? [x0, x1] : [y0, y1], st = (b - a) / n, rs = { px: 'nx', nx: 'px', py: 'ny', ny: 'py' }[dir]
    for (let i = 0; i < n; i++) {
      const lo = up ? a + i * st : b - (i + 1) * st, hi = lo + st, t = z0 + (i + 1) * dz
      const p = ax ? [lo, y0, z0] : [x0, lo, z0], q = ax ? [hi, y1, t] : [x1, hi, t], tx = { a: sp.side || 'paintwl1', t: sp.tread || 'woodflr1', [rs]: sp.riser || 'cabface1' }

      this.brs.push(sp.roll ? mk_soft(p, q, tx, 3, [[rs, 't']]) : mk_box(p, q, tx))
    }
    return this
  }

  rail(x0, y0, x1, y1, z, o = {}) {
    const ax = x1 - x0 > y1 - y0, L = ax ? x1 - x0 : y1 - y0, c = ax ? y0 : x0, a = ax ? x0 : y0, h = o.h || 42
    this.rails.push({ ax: ax ? 0 : 1, c: ax ? (y0 + y1) / 2 : (x0 + x1) / 2, z, h, e: [a, a + L] })
    return this.clip(ax ? [x0, c - 2, z] : [c - 2, y0, z], ax ? [x1, c + 2, z + h + (o.tall || 0)] : [c + 2, y1, z + h + (o.tall || 0)])
  }

  stair_rail(ax, c, a, za, b, zb, n) {
    const at = (p, z) => ax === 'x' ? [p, c, z] : [c, p, z], st = (b - a) / n, dz = (zb - za) / n, up = zb > za ? 1 : 0
    this.dets.push(mk_tube(at(a, za + 39.4), at(b, zb + 39.4), RAIL, 'railwd1'))

    const e = up ? -Math.sign(st) : Math.sign(st), [lo, hi] = up ? [[a, za], [b, zb]] : [[b, zb], [a, za]]
    this.newel(...at(lo[0] + e * 1.6, lo[1])); this.newel(...at(hi[0], hi[1]))

    for (const [k, m] of [[.25, 'spindle_s'], [.75, 'spindle_m']]) {
      const q = up ? k : 1 - k
      this.row(m, at(a + q * st, za + up * dz), at(st, dz).map((v, i) => i === (ax === 'x' ? 1 : 0) ? 0 : v), n)
    }
    this.brs.push(mk_prism(ax, [[a, za], [b, zb], [b, zb + 42], [a, za + 42]], c - 2, c + 2, 'clip'))
    return this
  }

  newel(x, y, z) {
    this.newels.push([x, y, z])
    this.soft([x - 1.7, y - 1.7, z], [x + 1.7, y + 1.7, z + 45], 'cabface1', 1).soft([x - 2.3, y - 2.3, z + 45], [x + 2.3, y + 2.3, z + 46.4], 'cabface1', 1)
  }

  railings() {
    const near = (a, b) => Math.abs(a - b) < 6, posts = new Set()
    const plan = this.rails.map(r => [0, 1].map(i => {
      const p = r.e[i], w = this.newels.find(n => Math.abs(n[2] - r.z) < 1 && near(n[r.ax], p) && near(n[1 - r.ax], r.c))
      if (w) return { p: w[r.ax], post: 0 }
      const o = this.rails.find(o => o.ax !== r.ax && o.z === r.z && near(o.c, p) && r.c > o.e[0] - 6 && r.c < o.e[1] + 6)
      if (!o) return { p, post: 1 }
      const j = [0, 1].find(j => near(o.e[j], r.c))
      if (j === undefined) return { p: o.c, post: 0 }
      const n = [0, 0, 0]
      n[r.ax] = i ? 1 : -1; n[o.ax] = j ? -1 : 1
      return { p: o.c, post: 2, n: norm(n) }
    }))
    this.rails.forEach((r, q) => {
      const [A, B] = plan[q], at = (p, z) => r.ax ? [r.c, p, z] : [p, r.c, z], u = r.z + r.h - 2.6, st3 = d => r.ax ? [0, d, 0] : [d, 0, 0]
      this.dets.push(mk_tube(at(A.p, u), at(B.p, u), RAIL, 'railwd1', A.n, B.n))
      const a = A.p + (A.post === 1 ? .95 : 0), b = B.p - (B.post === 1 ? .95 : 0), m = Math.max(1, Math.round((b - a) / 88))
      for (let i = 0; i <= m; i++) {
        const p = a + (b - a) * i / m, c = at(p, r.z), key = c.map(v => v.toFixed(1)).join()

        if ((i || A.post) && (i < m || B.post) && !posts.has(key)) { posts.add(key); this.det([c[0] - .95, c[1] - .95, r.z], [c[0] + .95, c[1] + .95, u + .3], 'cabface1') }
        if (i === m) break
        const w = (b - a) / m, n = Math.round(w / 7)
        this.row('spindle', at(p + w / n, r.z), st3(w / n), n - 1)
      }
    })
  }

  row(m, p, d, n) {
    for (let i = 0; i < n; i += 8) this.pt('prop_row', p.map((v, k) => v + d[k] * i), { model: m, step: str(d), count: '' + Math.min(8, n - i) })
    return this
  }

  wall_rail(ax, c, sg, a, za, b, zb) {
    const o = c + sg * 3.4, at = (p, q, z) => ax === 'x' ? [p, q, z] : [q, p, z], L = Math.abs(b - a), k = (zb - za) / (b - a), e = Math.sign(b - a) * 10
    this.dets.push(mk_tube(at(a + e, o, za + k * e + 38), at(b - e, o, zb - k * e + 38), RAIL, 'railwd1'))
    const m = Math.max(1, Math.round(L / 110))
    for (let i = 0; i <= m; i++) {
      const p = a + e * 2 + (b - a - e * 4) * i / m, z = za + k * (p - a) + 38
      this.det(at(p - .9, c, z - 5), at(p + .9, c + sg * .5, z - 1.8), 'brass1').det(at(p - .4, c + sg * .5, z - 4), at(p + .4, o + sg * .4, z - 3.2), 'brass1').det(at(p - .4, o - .4, z - 3.2), at(p + .4, o + .4, z + .5), 'brass1')
    }
    this.dets.push(mk_prism(ax, [[a, za], [b, zb], [b, zb + 13], [a, za + 13]], Math.min(c, c + sg), Math.max(c, c + sg), 'cabface1'))
    return this
  }

  shell() {
    const cuts = [0, 1, 2].map(k => [...new Set(this.airs.flatMap(r => [r.a[k] - TH, r.a[k], r.b[k], r.b[k] + TH]))].sort((p, q) => p - q))
    const n = cuts.map(c => c.length - 1), at = (x, y, z) => x + n[0] * (y + n[1] * z)
    const own = new Int32Array(n[0] * n[1] * n[2]).fill(-2), idx = cuts.map(c => new Map(c.map((v, i) => [v, i])))
    const each = (a, b, fn) => { for (let z = a[2]; z < b[2]; z++) for (let y = a[1]; y < b[1]; y++) for (let x = a[0]; x < b[0]; x++) fn(x, y, z, at(x, y, z)) }
    const rng = (r, g) => [r.a.map((v, k) => idx[k].get(v - g)), r.b.map((v, k) => idx[k].get(v + g))]
    for (const r of this.airs) if (r.a.some((v, k) => v >= r.b[k])) throw Error('inside out room ' + r.a)
    for (const r of this.airs) each(...rng(r, TH), (x, y, z, i) => { own[i] = -1 })
    this.airs.forEach((r, q) => each(...rng(r, 0), (x, y, z, i) => { own[i] = q }))

    const look = { px: 'nx', nx: 'px', py: 'ny', ny: 'py', t: 'f', u: 'c' }
    const ks = Object.keys(SIDES), get = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2] ? -2 : own[at(x, y, z)]
    const face = (x, y, z, k) => {
      const d = SIDES[k], q = get(x + d[0], y + d[1], z + d[2])
      if (q < 0) return null
      const r = this.airs[q], o = r.o, w = look[k]
      const slim = Math.min(r.b[0] - r.a[0], r.b[1] - r.a[1]) < 40
      return o[w] ?? (w === 'f' ? 'woodflr1' : w === 'c' ? slim ? 'paintwl1' : 'ceil1' : o.w ?? 'paintwl1')
    }
    const done = new Uint8Array(own.length)
    each([0, 0, 0], n, (x, y, z, i) => {
      if (own[i] !== -1 || done[i]) return
      const a = [x, y, z], b = [x + 1, y + 1, z + 1], tx = Object.fromEntries(ks.map(k => [k, face(x, y, z, k)]))
      for (const k of [0, 1, 2]) grow: while (b[k] < n[k]) {
        const p = [...a], q = [...b], nt = { ...tx }
        p[k] = b[k]; q[k] = b[k] + 1
        for (let c = p[2]; c < q[2]; c++) for (let v = p[1]; v < q[1]; v++) for (let u = p[0]; u < q[0]; u++) {
          const j = at(u, v, c)
          if (own[j] !== -1 || done[j]) break grow
          for (const s of ks) {
            const t = face(u, v, c, s)
            if (t && nt[s] && !same(t, nt[s])) break grow
            nt[s] ||= t
          }
        }
        Object.assign(tx, nt); b[k]++
      }
      each(a, b, (u, v, c, j) => { done[j] = 1 })
      this.brs.push(mk_box(a.map((v, k) => cuts[k][v]), b.map((v, k) => cuts[k][v]), Object.fromEntries(ks.map(k => [k, tx[k] || 'null']))))
    })

    this.airs.forEach((r, q) => {
      const [a, b] = rng(r, 0), o = r.o
      for (const [on, cz, zz] of [[o.base, a[2], 0], [o.crown, b[2] - 1, 1]]) if (on) for (const d of Object.keys(DIRS)) {
        const ax = d[1] === 'x' ? 0 : 1, w = 1 - ax, lo = d[0] === 'p'
        const c = lo ? a[ax] : b[ax] - 1, out = lo ? c - 1 : c + 1
        let st = null
        for (let i = a[w]; i <= b[w]; i++) {
          const A = [0, 0, cz], B = [0, 0, cz]
          A[ax] = c; A[w] = i; B[ax] = out; B[w] = i
          const ok = i < b[w] && own[at(...A)] === q && own[at(...B)] === -1 && face(...B, d) !== 'sky' && (zz || own[at(A[0], A[1], cz - 1)] === -1)
          if (ok) st ??= i
          else if (st !== null) {
            const s0 = cuts[w][st], s1 = cuts[w][i], wl = lo ? r.a[ax] : r.b[ax], g = o.ts || 1, t = (lo ? 1 : -1) * (zz ? 2.5 : 1.5) * g
            const z0 = zz ? r.b[2] - 8 * g : r.a[2], tx = 'basebrd1'
            const p = [0, 0, z0], e = [0, 0, z0 + 8 * g]
            p[ax] = wl; e[ax] = wl + t; p[w] = s0; e[w] = s1

            const T = Math.abs(t), out_c = j => { const f = (k, z) => { const C = [0, 0, cz]; C[ax] = k; C[w] = j; return own[at(...C)] }, s = [f(c), f(out)]; return s.every(v => v >= 0 && !this.airs[v].o.hole) }
            const m0 = out_c(st - 1), m1 = out_c(i), sp = { a: 'cabface1', [d]: [tx, { at: 1, s: SC[tx].map(v => v * g) }] }
            if (m0) p[w] -= T
            if (m1) e[w] += T
            const brs = zz ? mk_mould('xy'[ax], wl, Math.sign(t), z0, p[w], e[w], g) : [mk_box(p, e, sp)]
            for (const [on, k, s] of [[m0, s0, -1], [m1, s1, 1]]) if (on) {
              const n = [0, 0, 0], q = [0, 0, z0]
              n[w] = s; n[ax] = -Math.sign(t); q[w] = k; q[ax] = wl

              for (const br of brs) br[zz ? br.length - (s > 0 ? 2 : 1) : Object.values(SIDES).findIndex(v => v[w] === s)] = plane(q, norm(n), [p, e], 'null')
            }
            (g > 1 ? this.brs : this.dets).push(...brs)
            st = null
          }
        }
      }
    })
  }

  save(file) {
    this.railings()
    this.shell()
    for (const { kv } of this.ents) if (kv.classname === 'prop_plug') {
      const o = kv.origin.split(' ').map(Number), r = +kv.length + 4
      kv.solids = this.clips.filter(([a, b]) => o.every((v, i) => v > a[i] - r && v < b[i] + r)).map(([a, b]) => str([...a, ...b])).join(' ')
    }
    for (const l of this.lit) if (!this.sw.has(l)) console.log('  light with no switch:', l)
    for (const l of this.sw) if (!this.lit.has(l)) console.log('  switch with no light:', l)
    const wr = (kv, brs) => `{\n${Object.entries(kv).map(([k, v]) => `"${k}" "${v}"`).join('\n')}\n${brs.map(b => `{\n${b.join('\n')}\n}\n`).join('')}}\n`
    fs.writeFileSync(file, wr(this.kv, this.brs) + wr({ classname: 'func_detail' }, this.dets) + this.ents.map(e => wr(e.kv, e.brs)).join(''))
    console.log(file, this.brs.length, 'brushes', this.dets.length, 'detail', this.ents.length, 'ents')
  }
}
