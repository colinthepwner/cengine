import { m34, m34_mul, m34_pt, m34_inv_pt, m34_rot, norm, cross, sub, add, mul, len } from './vec.js'

export const mdls = {}

export const HIT = {
  GENERIC: 0,
  HEAD: 1,
  CHEST: 2,
  STOMACH: 3,
  LEFT_ARM: 4,
  RIGHT_ARM: 5,
  LEFT_LEG: 6,
  RIGHT_LEG: 7
}

export function infer_hitgroup(name = '') {
  const s = name.toLowerCase()
  if (/head|neck|skull|jaw|face|helm|eye/.test(s)) return HIT.HEAD
  const left = /(^|[^a-z])(l|left)([^a-z]|$)|_l$|\.l$|left/i.test(name) || /^l(arm|fore|hand|leg|shin|foot|thigh|calf|shoulder|clav)/i.test(s)
  const right = /(^|[^a-z])(r|right)([^a-z]|$)|_r$|\.r$|right/i.test(name) || /^r(arm|fore|hand|leg|shin|foot|thigh|calf|shoulder|clav)/i.test(s)
  if (/arm|fore|hand|wrist|finger|thumb|clav|shoulder|elbow/.test(s)) return right ? HIT.RIGHT_ARM : HIT.LEFT_ARM
  if (/leg|thigh|upleg|shin|calf|knee|foot|ankle|toe/.test(s)) return right ? HIT.RIGHT_LEG : HIT.LEFT_LEG
  if (/hip|pelvis|stomach|belly|gut|abdom|waist|spine$/.test(s)) return HIT.STOMACH
  if (/chest|torso|rib|upper|spine[123]/.test(s)) return HIT.CHEST
  return HIT.GENERIC
}

const FALLBACKS = {
  die_head_fwd: ['die_head', 'die_fwd', 'die2', 'die1', 'die'],
  die_head: ['die1', 'die'],
  die_gut: ['die_fwd', 'die2', 'die1', 'die'],
  die_chest: ['die_back', 'die1', 'die'],
  die_fwd: ['die2', 'die1', 'die'],
  die_left: ['die1', 'die'],
  die_right: ['die2', 'die1', 'die'],
  die_leg_l: ['die_leg', 'die_left', 'die2', 'die1', 'die'],
  die_leg_r: ['die_leg', 'die_right', 'die2', 'die1', 'die'],
  die1: ['die_chest', 'die'],
  die2: ['die_fwd', 'die1', 'die'],
  flinch_head: ['flinch'],
  flinch_chest: ['flinch'],
  flinch_gut: ['flinch'],
  flinch_left: ['flinch'],
  flinch_right: ['flinch'],
  flinch_leg_l: ['flinch'],
  flinch_leg_r: ['flinch'],
  atk_right: ['attack', 'atk_melee'],
  atk_left: ['attack2', 'attack'],
  atk_heavy: ['attack2', 'attack'],
  atk_melee: ['attack', 'atk_right'],
  aim: ['idle'],
  shoot: ['attack', 'aim', 'idle'],
  run: ['walk', 'idle'],
  walk: ['run', 'idle']
}

export class Mdl {
  constructor(name) {
    this.name = name
    this.bones = []; this.bi = {}; this.tris = new Map(); this.seqs = {}; this.att = {}
    this.xf = null
    mdls[name] = this
  }

  bone(name, par, pos, grp = null) {
    this.bi[name] = this.bones.length
    this.bones.push({ name, par: par === null ? -1 : this.bi[par], pos, grp: grp ?? infer_hitgroup(name), box: null, bind: null })
    return this
  }

  pick_seq(name) {
    if (this.seqs[name]) return name
    for (const f of FALLBACKS[name] || []) if (this.seqs[f]) return f
    return this.seqs.idle ? 'idle' : Object.keys(this.seqs)[0]
  }

  at(pos = [0, 0, 0], ang = [0, 0, 0], sc = 1) { this.xf = m34(ang, pos); this.sc = sc; return this }

  vtx(b, p, n, uv) {
    if (this.xf) { p = m34_pt(this.xf, mul(p, this.sc)); n = m34_rot(this.xf, n) }
    return { b: this.bi[b], p, n, uv }
  }

  tri(tex, a, b, c) {
    if (!this.tris.has(tex)) this.tris.set(tex, [])
    this.tris.get(tex).push(a, b, c)
  }

  box(b, tex, c, s, o = {}) {
    const h = mul(s, .5), tp = o.taper || [1, 1], den = o.den || 16
    const P = (x, y, z) => [c[0] + x * h[0] + (x > 0 ? o.push || 0 : 0), c[1] + y * h[1] * (x > 0 ? tp[0] : 1), c[2] + z * h[2] * (x > 0 ? tp[1] : 1) + (x > 0 ? o.lift || 0 : 0)]
    for (let ax = 0; ax < 3; ax++) for (const g of [1, -1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, q = []
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const k = [0, 0, 0]
        k[ax] = g; k[u] = i; k[v] = j
        q.push(P(...k))
      }
      const n = mul(norm(cross(sub(q[1], q[0]), sub(q[3], q[0]))), g)
      const [ua, va] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1]
      const uv = p => o.fit ? [(p[ua] - c[ua]) / s[ua] * (ax === 0 ? g : -g) + .5, .5 - (p[va] - c[va]) / s[va]] : [p[ua] / den, -p[va] / den]
      const vs = q.map(p => this.vtx(b, p, n, uv(p)))
      if (g > 0) { this.tri(tex, vs[0], vs[1], vs[2]); this.tri(tex, vs[0], vs[2], vs[3]) }
      else { this.tri(tex, vs[0], vs[2], vs[1]); this.tri(tex, vs[0], vs[3], vs[2]) }
    }
    return this
  }

  tube(b, tex, rings, sides = 6, o = {}) {
    const R = [], M = o.map, all = M && rings.reduce((s, r, i) => s + (i ? len(sub(r.slice(0, 3), rings[i - 1].slice(0, 3))) : 0), 0)
    let cur = b, v = 0
    rings.forEach((r, i) => {
      const p = r.slice(0, 3), a = rings[Math.max(0, i - 1)], c = rings[Math.min(rings.length - 1, i + 1)]
      const ax = norm(sub(c, a)), ref = o.ref || (Math.abs(ax[2]) > .8 ? [1, 0, 0] : [0, 0, 1])
      const sd = norm(cross(ref, ax)), up = cross(ax, sd)
      if (r[5]) cur = r[5]
      if (i) v += len(sub(p, rings[i - 1].slice(0, 3))) / (all || o.den || 16)
      const pts = []
      for (let k = 0; k <= sides; k++) {
        const t = (k + (o.rot || 0)) / sides * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), ry = r[3], rz = r[4] ?? r[3]
        const n = norm(add(mul(sd, cs * rz), mul(up, sn * ry)))
        pts.push(this.vtx(cur, add(p, add(mul(sd, cs * ry), mul(up, sn * rz))), n, M ? [M[0] + (M[2] - M[0]) * k / sides, M[1] + (M[3] - M[1]) * v] : [k / sides * (o.ru || 2), v]))
      }
      R.push({ pts, p, ax, b: cur })
    })
    for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < sides; k++) {
      const a = R[i].pts[k], c = R[i].pts[k + 1], d = R[i + 1].pts[k], e = R[i + 1].pts[k + 1]
      this.tri(tex, a, c, e); this.tri(tex, a, e, d)
    }
    if (!o.open) for (const [r, g] of [[R[0], -1], [R[R.length - 1], 1]]) {
      const n = mul(r.ax, g), m = this.vtx(r.b, r.p, n, M ? r.pts[sides >> 1].uv : [.5, .5])
      const cp = r.pts.map((q, k) => { const t = k / sides * Math.PI * 2; return { ...q, n: this.xf ? m34_rot(this.xf, n) : n, uv: M ? q.uv : [.5 + Math.cos(t) * .5, .5 + Math.sin(t) * .5] } })
      for (let k = 0; k < sides; k++) g > 0 ? this.tri(o.cap || tex, m, cp[k], cp[k + 1]) : this.tri(o.cap || tex, m, cp[k + 1], cp[k])
    }
    return this
  }

  attach(name, b, pos) { this.att[name] = { b: this.bi[b], pos: this.xf ? m34_pt(this.xf, mul(pos, this.sc)) : pos }; return this }

  seq(name, len, loop, keys, o = {}) {
    const tr = {}
    for (const [t, ks] of keys) for (const b in ks) {
      if (this.bi[b] === undefined) continue
      const k = ks[b]
      ;(tr[this.bi[b]] ||= []).push([t, k[0] || 0, k[1] || 0, k[2] || 0, k[3] || 0, k[4] || 0, k[5] || 0])
    }
    this.seqs[name] = { name, len, loop, tr, ...o }
    return this
  }

  done() {
    const nb = this.bones.length
    this.groups = []
    const vs = []
    for (const [tex, tl] of this.tris) {
      this.groups.push({ tex, first: vs.length / 16, n: tl.length })
      for (const v of tl) {
        const bn = this.bones[v.b], p = sub(v.p, bn.pos)

        vs.push(...p, ...norm(v.n), ...v.uv, v.b, 0, 0, 0, 1, 0, 0, 0)
        bn.box ||= [[...p], [...p]]
        for (let k = 0; k < 3; k++) { bn.box[0][k] = Math.min(bn.box[0][k], p[k]); bn.box[1][k] = Math.max(bn.box[1][k], p[k]) }
      }
    }
    this.verts = new Float32Array(vs)
    this.att = Object.fromEntries(Object.entries(this.att).map(([k, a]) => [k, { b: a.b, pos: sub(a.pos, this.bones[a.b].pos) }]))
    this.loc = this.bones.map(b => b.par < 0 ? b.pos : sub(b.pos, this.bones[b.par].pos))
    this.mats = new Float32Array(nb * 12)
    delete this.tris
    return this
  }

  sample(name, t, out) {
    const s = this.seqs[this.pick_seq(name)]
    if (!s) return
    if (s.loop) t = (t % s.len + s.len) % s.len
    else t = Math.min(Math.max(t, 0), s.len)
    for (const b in s.tr) {
      const tr = s.tr[b], o = b * 6, n = tr.length
      let i = 0
      while (i < n && tr[i][0] <= t) i++
      const a = tr[Math.max(0, i - 1)], c = tr[Math.min(n - 1, i)]
      let f = c === a ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (c[0] - a[0] || 1)))
      if (!s.linear) f = f * f * (3 - 2 * f)
      for (let k = 0; k < 6; k++) out[o + k] = a[k + 1] + (c[k + 1] - a[k + 1]) * f
    }
  }

  pose(st, pos, ang, out = this.mats) {
    const nb = this.bones.length, ch = new Float32Array(nb * 6)
    this.sample(st.seq, st.t, ch)
    if (st.bl > 0 && (st.snap || st.old)) {
      const c2 = st.snap && st.snap.length === ch.length ? st.snap : (() => { const x = new Float32Array(nb * 6); if (st.old) this.sample(st.old, st.ot, x); return x })()
      const w = st.bl * st.bl * (3 - 2 * st.bl)
      for (let i = 0; i < ch.length; i++) ch[i] += (c2[i] - ch[i]) * w
    }
    st.cur = ch
    if (st.ctl) for (const b in st.ctl) if (this.bi[b] !== undefined) for (let k = 0; k < st.ctl[b].length; k++) ch[this.bi[b] * 6 + k] += st.ctl[b][k]
    const root = m34(ang, pos)
    for (let i = 0; i < nb; i++) {
      const o = i * 6, l = this.loc[i], pr = this.bones[i].par
      const m = m34([ch[o], ch[o + 1], ch[o + 2]], [l[0] + ch[o + 3], l[1] + ch[o + 4], l[2] + ch[o + 5]])
      m34_mul(pr < 0 ? root : out.subarray(pr * 12, pr * 12 + 12), m, out.subarray(i * 12, i * 12 + 12))
    }
    return out
  }

  att_pos(name, mats) {
    const a = this.att[name]
    if (!a) return [mats[3], mats[7], mats[11] + 20]
    return m34_pt(mats.subarray(a.b * 12, a.b * 12 + 12), a.pos)
  }

  ray(mats, a, b, fat = 0) {
    let best = null
    const tmp = new Float32Array(12)
    this.bones.forEach((bn, i) => {
      if (!bn.box) return
      const sm = mats.subarray(i * 12, i * 12 + 12)
      const m = bn.bind ? m34_mul(sm, bn.bind, tmp) : sm
      const p = m34_inv_pt(m, a), d = sub(m34_inv_pt(m, b), p)
      let lo = 0, hi = best ? best.frac : 1, ax = -1
      for (let k = 0; k < 3; k++) {
        const x0 = bn.box[0][k] - fat, x1 = bn.box[1][k] + fat
        if (Math.abs(d[k]) < 1e-6) { if (p[k] < x0 || p[k] > x1) return; continue }
        let t0 = (x0 - p[k]) / d[k], t1 = (x1 - p[k]) / d[k]
        if (t0 > t1) [t0, t1] = [t1, t0]
        if (t0 > lo) { lo = t0; ax = k }
        hi = Math.min(hi, t1)
        if (lo > hi) return
      }
      best = { frac: lo, grp: bn.grp, bone: i, bone_name: bn.name, n: ax < 0 ? [0, 0, 1] : norm(m34_rot(m, [0, 1, 2].map(k => k === ax ? -Math.sign(d[k]) : 0))) }
    })
    return best
  }
}
