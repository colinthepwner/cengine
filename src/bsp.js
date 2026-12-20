import { rd_miptex } from './wad.js'

export const C_EMPTY = -1, C_SOLID = -2, C_WATER = -3, C_SLIME = -4, C_LAVA = -5, C_SKY = -6
export const HULLS = [[0, 0, 0], [16, 16, 36], [32, 32, 32], [16, 16, 18]]
const EPS = 1 / 32
const CELL = 64

export function parse_ents(s) {
  const out = []
  let cur = null, key = null
  for (const m of s.matchAll(/([{}])|"([^"]*)"/g)) {
    if (m[1] === '{') { cur = {}; key = null }
    else if (m[1] === '}') { if (cur) out.push(cur); cur = null }
    else if (cur) {
      if (key === null) key = m[2]
      else { cur[key] = m[2]; key = null }
    }
  }
  return out
}

export class Bsp {
  constructor(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf)
    const ver = dv.getInt32(0, true)
    if (ver !== 30) throw Error(`wrong bsp version ${ver}, need 30`)
    const lump = i => [dv.getInt32(4 + i * 8, true), dv.getInt32(8 + i * 8, true)]
    const f32 = o => dv.getFloat32(o, true), i32 = o => dv.getInt32(o, true)
    const i16 = o => dv.getInt16(o, true), u16 = o => dv.getUint16(o, true)

    let [o, l] = lump(0)
    this.ents = parse_ents(new TextDecoder('latin1').decode(u8.subarray(o, o + l)))

    ;[o, l] = lump(1)
    const npl = l / 20 | 0, pl = this.pl = new Float64Array(npl * 4)
    for (let i = 0; i < npl; i++) for (let k = 0; k < 4; k++) pl[i * 4 + k] = f32(o + i * 20 + k * 4)

    ;[o, l] = lump(2)
    this.texs = []
    if (l) for (let i = 0, n = i32(o); i < n; i++) {
      const t = i32(o + 4 + i * 4)
      this.texs.push(t < 0 ? { name: '', w: 16, h: 16, pix: null } : rd_miptex(u8, o + t))
    }

    ;[o, l] = lump(10)
    const leafs = new Int32Array(l / 28 | 0)
    for (let i = 0; i < leafs.length; i++) leafs[i] = i32(o + i * 28)

    ;[o, l] = lump(5)
    let n = l / 24 | 0
    const h0 = { cp: new Int32Array(n), cc: new Int32Array(n * 2) }
    for (let i = 0; i < n; i++) {
      h0.cp[i] = i32(o + i * 24)
      for (let k = 0; k < 2; k++) {
        const c = i16(o + i * 24 + 4 + k * 2)
        h0.cc[i * 2 + k] = c >= 0 ? c : leafs[-1 - c]
      }
    }
    ;[o, l] = lump(9)
    n = l / 8 | 0
    const h1 = { cp: new Int32Array(n), cc: new Int32Array(n * 2) }
    for (let i = 0; i < n; i++) {
      h1.cp[i] = i32(o + i * 8)
      h1.cc[i * 2] = i16(o + i * 8 + 4); h1.cc[i * 2 + 1] = i16(o + i * 8 + 6)
    }
    this.hulls = [h0, h1, h1, h1]

    const [vo] = lump(3), [eo] = lump(12), [so] = lump(13), [to] = lump(6)
    const [lo, ll] = lump(8)
    this.light = Float32Array.from(u8.subarray(lo, lo + ll))

    let tl = 0
    for (let i = 0; i < 15; i++) { const [a, b] = lump(i); tl = Math.max(tl, a + b + 3 & ~3) }
    const ns = buf.byteLength > tl + 12 && i32(tl) === 0x54494c43 ? i32(tl + 4) : 0
    if (ns) for (let i = 0, p = tl + 12 + ns * i32(tl + 8); i < ll; i++) this.light[i] += u8[p + i] / 256

    ;[o, l] = lump(14)
    this.models = []
    for (let i = 0; i < (l / 64 | 0); i++) {
      const b = o + i * 64, g = k => [f32(b + k), f32(b + k + 4), f32(b + k + 8)]
      this.models.push({ mins: g(0), maxs: g(12), root: [i32(b + 36), i32(b + 40), i32(b + 44), i32(b + 48)], ff: i32(b + 56), nf: i32(b + 60) })
    }

    ;[o, l] = lump(7)
    this.faces = []
    for (let i = 0; i < (l / 20 | 0); i++) {
      const b = o + i * 20, pi = u16(b), side = u16(b + 2), fe = i32(b + 4), ne = u16(b + 8), ti = to + u16(b + 10) * 40
      const s = side ? -1 : 1
      const f = {
        id: i, pi, n: [pl[pi * 4] * s, pl[pi * 4 + 1] * s, pl[pi * 4 + 2] * s], d: pl[pi * 4 + 3] * s,
        pts: [], vs: [0, 4, 8, 12].map(k => f32(ti + k)), vt: [16, 20, 24, 28].map(k => f32(ti + k)),
        tex: i32(ti + 32), sty: ns ? [...u8.subarray(tl + 12 + i * ns, tl + 12 + i * ns + ns)] : [...u8.subarray(b + 12, b + 16)], lofs: i32(b + 16), mdl: 0
      }
      let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9
      for (let k = 0; k < ne; k++) {
        const se = i32(so + (fe + k) * 4)
        const vi = se >= 0 ? u16(eo + se * 4) : u16(eo - se * 4 + 2)
        const p = [f32(vo + vi * 12), f32(vo + vi * 12 + 4), f32(vo + vi * 12 + 8)]
        f.pts.push(p)
        const ss = p[0] * f.vs[0] + p[1] * f.vs[1] + p[2] * f.vs[2] + f.vs[3]
        const tt = p[0] * f.vt[0] + p[1] * f.vt[1] + p[2] * f.vt[2] + f.vt[3]
        s0 = Math.min(s0, ss); s1 = Math.max(s1, ss); t0 = Math.min(t0, tt); t1 = Math.max(t1, tt)
      }
      f.smin = Math.floor(s0 / 16) * 16; f.tmin = Math.floor(t0 / 16) * 16
      f.lw = Math.ceil(s1 / 16) - f.smin / 16 + 1; f.lh = Math.ceil(t1 / 16) - f.tmin / 16 + 1
      const tn = this.texs[f.tex]?.name || ''
      f.sky = tn.startsWith('sky')
      f.liq = tn[0] === '!' || tn[0] === '*'
      this.faces.push(f)
    }
    this.models.forEach((m, i) => { for (let k = 0; k < m.nf; k++) this.faces[m.ff + k].mdl = i })
    this.mk_grid()
  }

  mk_grid() {
    this.grid = new Map()
    const m = this.models[0]
    for (let i = m.ff; i < m.ff + m.nf; i++) {
      const f = this.faces[i], a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]
      for (const p of f.pts) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], p[k] - 1); b[k] = Math.max(b[k], p[k] + 1) }
      const lo = a.map(x => Math.floor(x / CELL)), hi = b.map(x => Math.floor(x / CELL))
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
        const k = (x + 512) * 1048576 + (y + 512) * 1024 + z + 512
        const c = this.grid.get(k)
        c ? c.push(f) : this.grid.set(k, [f])
      }
    }
  }

  cell(x, y, z) {
    return this.grid.get((Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512)
  }

  face_at(p, n, slop = .3) {
    const c = this.cell(p[0], p[1], p[2])
    if (!c) return null
    for (const f of c) {
      if (f.n[0] * n[0] + f.n[1] * n[1] + f.n[2] * n[2] < .99) continue
      if (Math.abs(f.n[0] * p[0] + f.n[1] * p[1] + f.n[2] * p[2] - f.d) > slop) continue
      if (in_face(f, p)) return f
    }
    return null
  }

  cont(hull, root, x, y, z) {
    const { cp, cc } = this.hulls[hull], pl = this.pl
    while (root >= 0) {
      const p = cp[root] * 4
      root = cc[root * 2 + (pl[p] * x + pl[p + 1] * y + pl[p + 2] * z - pl[p + 3] < 0 ? 1 : 0)]
    }
    return root
  }

  trace(a, b, hull = 0, mdl = 0) {
    const tr = { frac: 1, end: [b[0], b[1], b[2]], n: [0, 0, 0], pi: -1, all_solid: true, start_solid: false, in_open: false, in_water: false, ent: null }
    const m = this.models[mdl]
    this.rec(hull, m.root[hull], m.root[hull], 0, 1, a[0], a[1], a[2], b[0], b[1], b[2], tr)
    if (tr.all_solid) { tr.start_solid = true; tr.frac = 0; tr.end = [a[0], a[1], a[2]] }
    return tr
  }

  rec(hull, root, num, f1, f2, ax, ay, az, bx, by, bz, tr) {
    const { cp, cc } = this.hulls[hull], pl = this.pl
    for (;;) {
      if (num < 0) {
        if (num === C_SOLID) tr.start_solid = true
        else {
          tr.all_solid = false
          if (num === C_EMPTY) tr.in_open = true
          else tr.in_water = true
        }
        return true
      }
      const p = cp[num] * 4, nx = pl[p], ny = pl[p + 1], nz = pl[p + 2], d = pl[p + 3]
      const t1 = nx * ax + ny * ay + nz * az - d, t2 = nx * bx + ny * by + nz * bz - d
      if (t1 >= 0 && t2 >= 0) { num = cc[num * 2]; continue }
      if (t1 < 0 && t2 < 0) { num = cc[num * 2 + 1]; continue }

      let fr = (t1 < 0 ? t1 + EPS : t1 - EPS) / (t1 - t2)
      fr = fr < 0 ? 0 : fr > 1 ? 1 : fr
      let mf = f1 + (f2 - f1) * fr
      let mx = ax + (bx - ax) * fr, my = ay + (by - ay) * fr, mz = az + (bz - az) * fr
      const s = t1 < 0 ? 1 : 0
      if (!this.rec(hull, root, cc[num * 2 + s], f1, mf, ax, ay, az, mx, my, mz, tr)) return false
      const far = cc[num * 2 + (s ^ 1)]
      if (this.cont(hull, far, mx, my, mz) !== C_SOLID) {
        num = far; f1 = mf; ax = mx; ay = my; az = mz
        continue
      }
      if (tr.all_solid) return false
      tr.pi = cp[num]
      tr.n = s ? [-nx, -ny, -nz] : [nx, ny, nz]
      while (this.cont(hull, root, mx, my, mz) === C_SOLID) {
        fr -= .1
        if (fr < 0) break
        mf = f1 + (f2 - f1) * fr
        mx = ax + (bx - ax) * fr; my = ay + (by - ay) * fr; mz = az + (bz - az) * fr
      }
      tr.frac = mf; tr.end = [mx, my, mz]
      return false
    }
  }
}

export function in_face(f, p, slop = .1) {
  const n = f.n, ps = f.pts
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i], b = ps[(i + 1) % ps.length]
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2]
    const cx = ey * n[2] - ez * n[1], cy = ez * n[0] - ex * n[2], cz = ex * n[1] - ey * n[0]

    if ((p[0] - a[0]) * cx + (p[1] - a[1]) * cy + (p[2] - a[2]) * cz < -slop * Math.hypot(cx, cy, cz)) return false
  }
  return true
}

export function st_to_pt(f, s, t) {
  const S = f.vs, T = f.vt, n = f.n
  const tn = [T[1] * n[2] - T[2] * n[1], T[2] * n[0] - T[0] * n[2], T[0] * n[1] - T[1] * n[0]]
  const ns = [n[1] * S[2] - n[2] * S[1], n[2] * S[0] - n[0] * S[2], n[0] * S[1] - n[1] * S[0]]
  const st = [S[1] * T[2] - S[2] * T[1], S[2] * T[0] - S[0] * T[2], S[0] * T[1] - S[1] * T[0]]
  const det = S[0] * tn[0] + S[1] * tn[1] + S[2] * tn[2]
  const a = s - S[3], b = t - T[3]
  return [0, 1, 2].map(i => (a * tn[i] + b * ns[i] + f.d * st[i]) / det)
}
