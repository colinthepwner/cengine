import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import os from 'node:os'
import { Bsp, st_to_pt, in_face } from '../src/bsp.js'
import { dot, cross, add, sub, mul, ma, norm, len, ang_vecs, DEG } from '../src/vec.js'
import { LIGHTS } from './texlights.js'

const BOUNCE = 3, GATHER = [144, 72, 48], GAM = .55

export const NS = 20
const NC = NS * 3
const K = 34

const MAXD = 64, FAINT = .00015
const SPILL = 2

const lin = c => (c / 255) ** 2.2

function layout(bsp) {
  let n = 0
  const at = bsp.faces.map(f => { if (f.sky || f.liq) return -1; const o = n; n += f.lw * f.lh; return o })
  return { at, n }
}

function door_rims(bsp, at, tot, sty) {
  for (const e of bsp.ents) if (e.classname === 'func_door_rotating' && e.model) {
    const m = bsp.models[+e.model.slice(1)], fs = bsp.faces.slice(m.ff, m.ff + m.nf), ax = m.maxs[0] - m.mins[0] < m.maxs[1] - m.mins[1] ? 0 : 1
    const big = fs.filter(f => Math.abs(f.n[ax]) > .9 && bsp.texs[f.tex].name === 'door1')
    if (!big.length) continue
    const avg = l => {
      const by = new Map()
      let n = 0
      for (const f of l) for (let j = 0; j < f.lw * f.lh; j++, n++) for (let z = 0; z < NS && sty[f.id * NS + z] !== 255; z++) {
        const s = sty[f.id * NS + z], a = by.get(s) || by.set(s, [0, 0, 0]).get(s)
        for (let q = 0; q < 3; q++) a[q] += tot[(at[f.id] + j) * NC + z * 3 + q]
      }
      return [...by].map(([s, v]) => [s, v.map(x => x / n)]).slice(0, NS)
    }
    for (const f of fs) if (!big.includes(f)) {
      const l = avg(Math.abs(f.n[ax]) > .9 ? big.filter(b => b.n[ax] * f.n[ax] > 0) : big), c = f.lw * f.lh
      sty.fill(255, f.id * NS, f.id * NS + NS); tot.fill(0, at[f.id] * NC, (at[f.id] + c) * NC)
      l.forEach(([s, v], z) => { sty[f.id * NS + z] = s; for (let j = 0; j < c; j++) for (let q = 0; q < 3; q++) tot[(at[f.id] + j) * NC + z * 3 + q] = v[q] })
    }
  }
}

function one_light(bsp, at, tot, sty) {
  const grp = new Map()
  for (const e of bsp.ents) if (e.plate && e.model) {
    const m = bsp.models[+e.model.slice(1)]
    for (let i = m.ff; i < m.ff + m.nf; i++) {
      const f = bsp.faces[i], k = e.plate + ':' + f.n.map(x => Math.round(x * 20))
      if (at[i] >= 0) grp.has(k) ? grp.get(k).push(i) : grp.set(k, [i])
    }
  }
  for (const fs of grp.values()) {
    const by = new Map()
    let n = 0
    for (const i of fs) {
      const c = bsp.faces[i].lw * bsp.faces[i].lh
      n += c
      for (let z = 0; z < NS && sty[i * NS + z] !== 255; z++) {
        const s = sty[i * NS + z], a = by.get(s) || [0, 0, 0]
        for (let j = 0; j < c; j++) for (let q = 0; q < 3; q++) a[q] += tot[(at[i] + j) * NC + z * 3 + q]
        by.set(s, a)
      }
    }
    const l = [...by].sort((a, b) => b[1][0] + b[1][1] + b[1][2] - a[1][0] - a[1][1] - a[1][2]).slice(0, NS)
    for (const i of fs) {
      sty.fill(255, i * NS, i * NS + NS)
      l.forEach(([s], z) => { sty[i * NS + z] = s })
      const c = bsp.faces[i].lw * bsp.faces[i].lh
      tot.fill(0, at[i] * NC, (at[i] + c) * NC)
      for (let j = 0; j < c; j++) l.forEach(([, v], z) => { for (let q = 0; q < 3; q++) tot[(at[i] + j) * NC + z * 3 + q] = v[q] / n })
    }
  }
}

function door_grps(bsp) {
  const l = []
  for (const e of bsp.ents) if (e.classname === 'func_door_rotating' && !(+e.spawnflags & 8)) {
    const m = +e.model.slice(1), q = e.pair && l.find(g => g.pair === e.pair)
    q ? q.ms.push(m) : l.push({ pair: e.pair, ms: [m] })
  }
  return l.slice(0, MAXD)
}

export async function run_rad(buf, fast, log) {
  const ab = new SharedArrayBuffer(buf.length)
  new Uint8Array(ab).set(buf)
  const bsp = new Bsp(new Uint8Array(buf).buffer)
  const { at, n } = layout(bsp), nf = bsp.faces.length
  const sh = {

    tot: new SharedArrayBuffer(n * NC * 4), prev: new SharedArrayBuffer(n * NC * 4), ind: new SharedArrayBuffer(n * NC * 4), next: new SharedArrayBuffer(n * NC * 4),
    sty: new SharedArrayBuffer(nf * NS), ctr: new SharedArrayBuffer(4),
    leak: new SharedArrayBuffer((256 * MAXD + 1) * 4)
  }
  new Uint8Array(sh.sty).fill(255)
  const leak = new Int32Array(sh.leak), L0 = Math.max(31, ...bsp.ents.map(e => +e.style || 0)) + 1
  leak[256 * MAXD] = L0
  const nt = Math.max(1, Math.min(os.cpus().length - 1, 16))
  const ws = Array.from({ length: nt }, () => new Worker(new URL(import.meta.url), { workerData: { ab, sh, fast } }))
  const pass = p => {
    Atomics.store(new Int32Array(sh.ctr), 0, 0)
    return Promise.all(ws.map(w => new Promise((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(p) })))
  }
  log(`rad: ${n} luxels on ${nt} threads`)
  await pass('direct')
  const tot = new Float32Array(sh.tot), prev = new Float32Array(sh.prev), next = new Float32Array(sh.next), ind = new Float32Array(sh.ind)
  for (let b = 0; b < (fast ? 1 : BOUNCE); b++) {
    prev.set(b ? next : tot)
    next.fill(0)
    await pass('bounce')
    for (let i = 0; i < tot.length; i++) ind[i] += next[i]
    log('bounce', b + 1)
  }
  next.fill(0)
  await pass('smooth')
  for (let i = 0; i < tot.length; i++) tot[i] += next[i]
  log('smooth')

  prev.set(tot); next.fill(0); ind.fill(0)
  await pass('through')
  for (let i = 0; i < tot.length; i++) { ind[i] = next[i]; prev[i] = tot[i] - prev[i] + next[i] }
  for (let b = 0; b < (fast ? 1 : 2); b++) {
    next.fill(0)
    await pass('bounce')
    for (let i = 0; i < tot.length; i++) ind[i] += next[i]
    prev.set(next)
  }
  next.fill(0)
  await pass('smooth')
  for (let i = 0; i < tot.length; i++) tot[i] += next[i]
  const grps = door_grps(bsp), leaks = []
  for (let i = 0; i < 256 * MAXD; i++) if (leak[i] > 0) leaks.push([leak[i], i / MAXD | 0, grps[i % MAXD].ms.join('+')])
  log(`doorways: ${leaks.length} leaks${leak[256 * MAXD] > 255 ? ', RAN OUT OF STYLES' : ''}`)
  ws.forEach(w => w.terminate())

  const min = +(bsp.ents[0]._minlight || 0)
  const off = new Set(bsp.ents.filter(e => e.classname?.startsWith('light') && +e.spawnflags & 1).map(e => +e.style))
  door_rims(bsp, at, tot, new Uint8Array(sh.sty))
  one_light(bsp, at, tot, new Uint8Array(sh.sty))
  const raw = new Uint8Array(sh.sty), sty = new Uint8Array(nf * NS).fill(255), out = [], lo = [], ofs = []
  for (let i = 0; i < nf; i++) {
    const f = bsp.faces[i]
    if (at[i] < 0) { ofs.push(-1); continue }
    ofs.push(out.length)
    const sl = []
    for (let k = 0; k < NS && raw[i * NS + k] !== 255; k++) {
      let e = 0
      for (let j = 0; j < f.lw * f.lh; j++) for (let q = 0; q < 3; q++) e += tot[(at[i] + j) * NC + k * 3 + q]
      sl.push({ k, st: raw[i * NS + k], e })
    }

    const on = sl.find(x => !x.st) || { k: -1, st: 0, e: 0 }
    const by_e = (a, b) => b.e - a.e, sz = f.lw * f.lh
    const keep = [on, ...sl.filter(x => x.st && x.st < L0 && x.e > .00001 * sz).sort(by_e), ...sl.filter(x => x.st >= L0 && x.e > FAINT * sz).sort(by_e)].slice(0, NS)
    keep.forEach((x, q) => { sty[i * NS + q] = x.st })
    const w = keep.map(() => [0, 0, 0]), nb = keep.filter(x => x.st < L0).length
    const base = f.lw * f.lh, res = keep.map(() => new Float32Array(base * 3))
    for (let j = 0; j < base; j++) {
      const o = (at[i] + j) * NC, t = [0, 0, 0]
      let lum = 0, sum = 0
      keep.forEach((y, n) => {
        if (y.st >= L0) { for (let q = 0; q < 3; q++) res[n][j * 3 + q] = Math.min(255, 255 * (SPILL * tot[o + y.k * 3 + q]) ** GAM); return }
        for (let q = 0; q < 3; q++) { w[n][q] = y.k < 0 ? 0 : tot[o + y.k * 3 + q]; if (!off.has(keep[n].st)) t[q] += w[n][q] }
        if (!off.has(keep[n].st)) { const l = w[n][0] + w[n][1] + w[n][2]; lum += l; sum += l ** GAM }
      })
      const a = sum > 0 ? lum ** GAM / sum : 0

      const c = w.slice(0, nb).map((v, n) => v.map((x, q) => 255 * (off.has(keep[n].st) ? (t[q] + x) ** GAM - t[q] ** GAM : a * x ** GAM)))

      const pk = c.map((v, n) => off.has(keep[n].st) ? 0 : Math.max(...v))
      let left = 255, cap = 255, n = pk.length
      for (const v of [...pk].sort((p, q) => p - q)) { cap = left / n--; if (v >= cap) break; left -= v; cap = 255 }
      c.forEach((v, n) => { const dn = pk[n] > cap ? cap / pk[n] : 1; for (let q = 0; q < 3; q++) res[n][j * 3 + q] = Math.min(255, v[q] * dn + (n ? 0 : min)) })
    }
    for (const r of res) for (const v of r) { out.push(v | 0); lo.push(v * 256 & 255) }
  }
  return { light: out, lo, sty, ofs, leaks }
}

if (!isMainThread) {
  const { ab, sh, fast } = workerData
  const raw = new Uint8Array(ab.byteLength)
  raw.set(new Uint8Array(ab))
  const bsp = new Bsp(raw.buffer)
  const { at } = layout(bsp)
  const tot = new Float32Array(sh.tot), prev = new Float32Array(sh.prev), next = new Float32Array(sh.next), ind = new Float32Array(sh.ind)
  const sty = new Uint8Array(sh.sty), ctr = new Int32Array(sh.ctr)
  const nums = s => s.split(' ').map(Number)

  const orgs = bsp.models.map(() => [0, 0, 0])
  for (const e of bsp.ents) if (e.model?.[0] === '*' && e.origin) orgs[+e.model.slice(1)] = nums(e.origin)

  const msty = bsp.models.map(() => 0)
  for (const e of bsp.ents) if (e.model?.[0] === '*' && e.lit_by) msty[+e.model.slice(1)] = +e.style

  const doors = [], grps = door_grps(bsp), leak = new Int32Array(sh.leak), L0 = Atomics.load(leak, 256 * MAXD)
  for (const e of bsp.ents) if (e.classname === 'func_door_rotating' && !(+e.spawnflags & 8)) {
    const i = +e.model.slice(1), m = bsp.models[i], o = orgs[i]
    const a = add(m.mins, o), b = add(m.maxs, o), th = b[0] - a[0] < b[1] - a[1] ? 0 : 1

    for (let k = 0; k < 3; k++) if (k !== th) { a[k] -= .8; b[k] += .8 }
    doors.push({ g: grps.findIndex(q => q.ms.includes(i)), o, a, b, th, fs: bsp.faces.slice(m.ff, m.ff + m.nf) })
  }
  function ray(p, q, thru) {
    const tr = bsp.trace(p, q)
    for (const r of doors) {
      if (r.g === thru) continue
      let lo = -1, hi = tr.frac, ax = -1
      for (let k = 0; k < 3 && lo <= hi; k++) {
        const d = q[k] - p[k]
        if (Math.abs(d) < 1e-9) { if (p[k] < r.a[k] || p[k] > r.b[k]) lo = 9; continue }
        const t0 = ((d > 0 ? r.a : r.b)[k] - p[k]) / d, t1 = ((d > 0 ? r.b : r.a)[k] - p[k]) / d
        if (t0 > lo) { lo = t0; ax = k }
        if (t1 < hi) hi = t1
      }
      if (lo < 0 || lo > hi || ax < 0) continue
      tr.frac = lo; tr.end = ma(p, lo, sub(q, p)); tr.door = r; tr.pi = 0
      tr.n = [0, 1, 2].map(k => k === ax ? -Math.sign(q[k] - p[k]) : 0)
    }
    return tr
  }
  const hit_face = tr => {
    if (!tr.door) return bsp.face_at(tr.end, tr.n)
    const p = sub(tr.end, tr.door.o)
    return tr.door.fs.find(f => dot(f.n, tr.n) > .99 && in_face(f, p))
  }

  const refl = bsp.texs.map(t => {
    if (!t.pix) return [.2, .2, .2]
    const s = [0, 0, 0]
    for (const p of t.pix) for (let k = 0; k < 3; k++) s[k] += lin(t.pal[p * 3 + k])
    return s.map(x => Math.min(.75, x / t.pix.length * 1.3))
  })

  const lights = []
  let sun = null
  for (const e of bsp.ents) {
    if (!e.classname?.startsWith('light')) continue
    const org = nums(e.origin || '0 0 0'), l = nums(e._light || '255 255 255 200')
    const col = [0, 1, 2].map(k => lin(l[k] ?? l[0]) * (l[3] ?? 200) * K), st = +(e.style || 0)
    const a = nums(e.angles || '0 0 0')
    if (e.pitch) a[0] = -e.pitch
    if (e.classname === 'light_environment') {
      const d = nums(e._diffuse_light || e._light)
      sun = { dir: mul(ang_vecs(a).f, -1), col: col.map(x => x / 5000), sky: [0, 1, 2].map(k => lin(d[k]) * d[3] * K / 5000) }
    } else if (e.classname === 'light_spot') {
      lights.push({ org, col, st, dir: ang_vecs(a).f, c1: Math.cos((+e._cone || 30) * DEG), c2: Math.cos((+e._cone2 || +e._cone || 45) * DEG) })
    } else lights.push({ org, col, st })
  }

  const self = new Map()
  for (const f of bsp.faces) {
    const tl = LIGHTS[bsp.texs[f.tex].name]
    if (!tl) continue
    const c = tl.slice(0, 3).map(lin)
    self.set(f.id, c)
    if (f.mdl) continue
    const nu = Math.max(1, Math.round((f.lw - 1) / 2)), nv = Math.max(1, Math.round((f.lh - 1) / 2))
    let area = 0
    for (let i = 1; i < f.pts.length - 1; i++) area += len(cross(sub(f.pts[i], f.pts[0]), sub(f.pts[i + 1], f.pts[0]))) / 2
    for (let u = 0; u < nu; u++) for (let v = 0; v < nv; v++) {
      const p = inset(f, st_to_pt(f, f.smin + (u + .5) * (f.lw - 1) * 16 / nu, f.tmin + (v + .5) * (f.lh - 1) * 16 / nv))
      lights.push({ org: ma(p, 2, f.n), col: c.map(x => x * tl[3] * area / nu / nv / 250), st: 0, dir: f.n, area: 1 })
    }
  }

  function inset(f, p) {
    for (let it = 0; it < 3; it++) for (let i = 0; i < f.pts.length; i++) {
      const a = f.pts[i], e = sub(f.pts[(i + 1) % f.pts.length], a)
      if (len(e) < .01) continue
      const c = norm(cross(e, f.n)), d = dot(sub(p, a), c)
      if (d < .6) p = ma(p, .6 - d, c)
    }
    return p
  }

  const slot = (id, st) => {
    for (let k = id * NS; k < id * NS + NS; k++) {
      if (sty[k] === 255) sty[k] = st
      if (sty[k] === st) return k - id * NS
    }
    return -1
  }

  const leak_st = (st, g) => {
    if (st >= L0) return -1
    const i = st * MAXD + g
    for (;;) {
      const v = Atomics.compareExchange(leak, i, 0, -1)
      if (v > 0) return v
      if (v === -2) return -1
      if (v) continue
      const s = Atomics.add(leak, 256 * MAXD, 1), ok = s < 255
      Atomics.store(leak, i, ok ? s : -2)
      return ok ? s : -1
    }
  }

  const samp = (f, i, j, ds = 0, dt = 0) => {
    const p = inset(f, st_to_pt(f, f.smin + i * 16 + ds, f.tmin + j * 16 + dt)), o = orgs[f.mdl]
    const q = [p[0] + o[0] + f.n[0], p[1] + o[1] + f.n[1], p[2] + o[2] + f.n[2]]

    if (!f.mdl) for (const r of doors) if (q.every((x, k) => x > r.a[k] - .1 && x < r.b[k] + .1)) {
      const c = f.pts.reduce((s, v) => s + v[r.th], 0) / f.pts.length
      q[r.th] = c > (r.a[r.th] + r.b[r.th]) / 2 ? r.b[r.th] + .6 : r.a[r.th] - .6
    }
    return q
  }

  const SUB = fast ? [[0, 0]] : [[0, 0], [5, 2], [-2, 5], [-5, -2], [2, -5]]

  function direct(f) {
    const ls = [], sf = self.get(f.id)
    const ctr = [0, 1, 2].map(k => f.pts.reduce((a, p) => a + p[k], 0) / f.pts.length + orgs[f.mdl][k])
    const rad = Math.max(...f.pts.map(p => len(sub(p, f.pts[0]))))
    for (const l of lights) {
      if (dot(sub(l.org, ctr), f.n) < -rad) continue
      const d = Math.max(16, len(sub(l.org, ctr)) - rad)
      if (Math.max(...l.col) / (d * d) > .00004) ls.push(l)
    }
    const sk = sf ? slot(f.id, msty[f.mdl]) : 0
    for (let j = 0; j < f.lh; j++) for (let i = 0; i < f.lw; i++) {
      const o = (at[f.id] + j * f.lw + i) * NC
      if (sf) for (let k = 0; k < 3; k++) tot[o + sk * 3 + k] += sf[k]
      for (const [ds, dt] of SUB) {
        const p = samp(f, i, j, ds, dt)
        for (const l of ls) {
          const v = sub(l.org, p), d2 = Math.max(256, dot(v, v)), d = Math.sqrt(d2), c = dot(v, f.n) / d
          if (c <= 0) continue
          let s = c / d2
          if (l.dir) {
            const c2 = -dot(v, l.dir) / d
            if (l.area) { if (c2 <= 0) continue; s *= c2 }
            else { if (c2 < l.c2) continue; s *= c2; if (c2 < l.c1) s *= (c2 - l.c2) / (l.c1 - l.c2) }
          }
          if (Math.max(...l.col) * s < .00002 || ray(p, l.org).frac < 1) continue
          const k = slot(f.id, l.st)
          if (k >= 0) for (let q = 0; q < 3; q++) tot[o + k * 3 + q] += l.col[q] * s / SUB.length
        }
        const c = sun ? dot(sun.dir, f.n) : 0
        if (c <= 0) continue
        const tr = ray(p, ma(p, 12000, sun.dir))
        if (tr.all_solid || (tr.pi >= 0 && !hit_face(tr)?.sky)) continue
        const k = slot(f.id, 0)
        for (let q = 0; q < 3; q++) tot[o + k * 3 + q] += sun.col[q] * c / SUB.length
      }
    }
  }

  const hash = (a, b, c) => { let h = a * 374761393 + b * 668265263 + c * 2147483647 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
  let pass_n = -1

  function bounce(f) {
    const n = f.n, t = norm(Math.abs(n[2]) > .7 ? cross(n, [1, 0, 0]) : cross(n, [0, 0, 1])), b = cross(n, t)
    const N = (fast ? 40 : GATHER[pass_n] || 48) * (f.mdl ? 3 : 1)
    for (let j = 0; j < f.lh; j++) for (let i = 0; i < f.lw; i++) {
      const o = (at[f.id] + j * f.lw + i) * NC, p = samp(f, i, j)
      const h0 = hash(f.id, i, j), h1 = hash(j, f.id, i)
      for (let q = 0; q < N; q++) {
        const u = (q + h0) / N, ph = (q * .61803398875 + h1) * Math.PI * 2, sn = Math.sqrt(u), x = sn * Math.cos(ph), y = sn * Math.sin(ph), z = Math.sqrt(1 - u)
        const d = [t[0] * x + b[0] * y + n[0] * z, t[1] * x + b[1] * y + n[1] * z, t[2] * x + b[2] * y + n[2] * z]
        const tr = ray(p, ma(p, 8192, d))
        if (tr.all_solid || tr.pi < 0) continue
        const h = hit_face(tr)
        if (!h || h.liq) continue
        if (h.sky) {
          if (!sun || pass_n) continue
          const k = slot(f.id, 0)
          for (let q = 0; q < 3; q++) next[o + k * 3 + q] += sun.sky[q] / N
          continue
        }
        const rf = refl[h.tex]
        const at_p = tr.door ? sub(tr.end, tr.door.o) : tr.end
        const s = Math.round((dot(at_p, h.vs) + h.vs[3] - h.smin) / 16), tt = Math.round((dot(at_p, h.vt) + h.vt[3] - h.tmin) / 16)
        const ho = (at[h.id] + Math.min(h.lh - 1, Math.max(0, tt)) * h.lw + Math.min(h.lw - 1, Math.max(0, s))) * NC
        for (let z = 0; z < NS; z++) {
          const st = sty[h.id * NS + z]
          if (st === 255) break
          const a = ho + z * 3
          if (prev[a] + prev[a + 1] + prev[a + 2] < .0005) continue
          const k = slot(f.id, st)
          if (k >= 0) for (let q = 0; q < 3; q++) next[o + k * 3 + q] += Math.min(2, prev[a + q]) * rf[q] / N
        }
      }
    }
  }

  const jambs = new Set(doors.flatMap(r => r.fs.map(f => f.id)))
  function through(f) {
    if (jambs.has(f.id)) return
    const nq = fast ? 12 : 48, n = f.n
    for (let j = 0; j < f.lh; j++) for (let i = 0; i < f.lw; i++) {
      const o = (at[f.id] + j * f.lw + i) * NC, by = new Map(), far = new Map()
      const put = (m, st, g, c, k) => {
        const id = st * MAXD + g, a = m.get(id) || m.set(id, [0, 0, 0]).get(id)
        for (let q = 0; q < 3; q++) a[q] += c[q] * k
      }

      for (const [ds, dt] of SUB) {
        const p = samp(f, i, j, ds, dt)
        for (const l of lights) {
          const v = sub(l.org, p), c0 = dot(v, n)
          if (c0 <= 0) continue
          const d2 = Math.max(256, dot(v, v)), d = Math.sqrt(d2)
          let s = c0 / d / d2
          if (l.dir) {
            const c2 = -dot(v, l.dir) / d
            if (l.area) { if (c2 <= 0) continue; s *= c2 }
            else { if (c2 < l.c2) continue; s *= c2; if (c2 < l.c1) s *= (c2 - l.c2) / (l.c1 - l.c2) }
          }
          if (Math.max(...l.col) * s < FAINT) continue
          const tr = ray(p, l.org)
          if (tr.door && ray(p, l.org, tr.door.g).frac === 1) put(by, l.st, tr.door.g, l.col, s / SUB.length)
        }
        const c = sun ? dot(sun.dir, n) : 0
        if (c <= 0) continue
        const q = ma(p, 12000, sun.dir), tr = ray(p, q)
        if (!tr.door) continue
        const t2 = ray(p, q, tr.door.g)
        if (!t2.all_solid && !t2.door && (t2.pi < 0 || hit_face(t2)?.sky)) put(by, 0, tr.door.g, sun.col, c / SUB.length)
      }

      const p = samp(f, i, j), h0 = hash(f.id, i, j), h1 = hash(j, f.id, i)
      for (const r of doors) {
        const u = 1 - r.th, W = r.b[u] - r.a[u], H = r.b[2] - r.a[2], mid = (r.a[r.th] + r.b[r.th]) / 2, c = [0, 0, 0]
        const near = Math.max(0, Math.hypot(p[r.th] - mid, p[u] - Math.max(r.a[u], Math.min(r.b[u], p[u]))) )
        if (W * H / (near * near * Math.PI + 1) < .004) continue
        for (let q = 0, seen = 0; q < nq && (q < 12 || seen); q++) {
          c[r.th] = mid; c[u] = r.a[u] + W * ((q * .7548776662 + h0) % 1); c[2] = r.a[2] + H * ((q * .5698402910 + h1) % 1)
          const v = sub(c, p), l = len(v), cf = dot(v, n) / l
          if (cf <= 0 || l < .5) continue
          const k = Math.min(4, cf * Math.abs(v[r.th]) / l * W * H / (l * l * Math.PI)), tr = ray(p, ma(p, 8192 / l, v), r.g)
          if (tr.all_solid || tr.frac * 8192 < l) continue
          seen = 1
          if (tr.pi < 0) continue
          const h = hit_face(tr)
          if (!h || h.liq) continue
          if (h.sky) { if (sun) put(far, 0, r.g, sun.sky, k / nq); continue }
          const at_p = tr.door ? sub(tr.end, tr.door.o) : tr.end, rf = refl[h.tex]
          const s = Math.round((dot(at_p, h.vs) + h.vs[3] - h.smin) / 16), tt = Math.round((dot(at_p, h.vt) + h.vt[3] - h.tmin) / 16)
          const ho = (at[h.id] + Math.min(h.lh - 1, Math.max(0, tt)) * h.lw + Math.min(h.lw - 1, Math.max(0, s))) * NC
          for (let z = 0; z < NS; z++) {
            const st = sty[h.id * NS + z], a = ho + z * 3
            if (st === 255) break
            if (st < L0) put(far, st, r.g, [0, 1, 2].map(q => Math.min(2, prev[a + q]) * rf[q]), k / nq)
          }
        }
      }
      for (const [m, to] of [[by, tot], [far, next]]) for (const [id, c] of m) {
        if (c[0] + c[1] + c[2] < FAINT) continue
        const st = leak_st(id / MAXD | 0, id % MAXD), k = st < 0 ? -1 : slot(f.id, st)
        if (k >= 0) for (let q = 0; q < 3; q++) to[o + k * 3 + q] += c[q]
      }
    }
  }

  const DISC = Array.from({ length: 40 }, (_, i) => { const r = 40 * Math.sqrt((i + .5) / 40), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), 1 - (r / 48) ** 2] })
  function smooth(f) {

    const M = bsp.models[f.mdl], kin = f.mdl ? bsp.faces.slice(M.ff, M.ff + M.nf).filter(h => dot(h.n, f.n) > .99 && Math.abs(h.d - f.d) < .3 && at[h.id] >= 0) : null
    const n = f.n, t = norm(Math.abs(n[2]) > .7 ? cross(n, [1, 0, 0]) : cross(n, [0, 0, 1])), b = cross(n, t)
    for (let j = 0; j < f.lh; j++) for (let i = 0; i < f.lw; i++) {
      const o = (at[f.id] + j * f.lw + i) * NC, p = samp(f, i, j)
      let w = 1
      for (let k = 0; k < NC; k++) next[o + k] = ind[o + k]
      const mix = (h, q, m) => {
        const s = Math.round((dot(q, h.vs) + h.vs[3] - h.smin) / 16), v = Math.round((dot(q, h.vt) + h.vt[3] - h.tmin) / 16)
        const ho = (at[h.id] + Math.min(h.lh - 1, Math.max(0, v)) * h.lw + Math.min(h.lw - 1, Math.max(0, s))) * NC
        w += m
        for (let z = 0; z < NS && sty[h.id * NS + z] !== 255; z++) {
          const k = slot(f.id, sty[h.id * NS + z])
          if (k >= 0) for (let c = 0; c < 3; c++) next[o + k * 3 + c] += ind[ho + z * 3 + c] * m
        }
      }
      if (f.mdl) for (const d of DISC) {
        const O = orgs[f.mdl], q = [0, 1, 2].map(k => p[k] + t[k] * d[0] + b[k] * d[1] - n[k] - O[k]), h = kin.find(h => in_face(h, q))
        if (h) mix(h, q, d[2])
      } else for (const d of DISC) {
        const q = [p[0] + t[0] * d[0] + b[0] * d[1], p[1] + t[1] * d[0] + b[1] * d[1], p[2] + t[2] * d[0] + b[2] * d[1]]
        const h = bsp.face_at([q[0] - n[0], q[1] - n[1], q[2] - n[2]], n)
        if (!h || at[h.id] < 0 || ray(p, q).frac < 1) continue
        mix(h, q, d[2])
      }
      for (let k = 0; k < NC; k++) next[o + k] /= w
    }
  }

  parentPort.on('message', p => {
    if (p === 'bounce') pass_n++
    const fn = { direct, bounce, through, smooth }[p]
    for (let i; (i = Atomics.add(ctr, 0, 1)) < bsp.faces.length;) if (at[i] >= 0) fn(bsp.faces[i])
    parentPort.postMessage('ok')
  })
}
