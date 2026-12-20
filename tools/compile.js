import fs from 'node:fs'
import path from 'node:path'
import { dot, cross, sub, add, mul, ma, norm, len } from '../src/vec.js'
import { rd_wad, wr_miptex } from '../src/wad.js'
import { Img, mk_miptex } from '../src/tex.js'
import { HULLS, C_EMPTY, C_SOLID, C_WATER } from '../src/bsp.js'
import { run_rad, NS } from './rad.js'

const BIG = 65536, ON = .01
const mapf = process.argv[2]
if (!mapf) { console.log('usage: node tools/compile.js <map.map> [-fast]'); process.exit(1) }
const fast = process.argv.includes('-fast')
const t0 = performance.now()
const log = (...a) => console.log(`[${((performance.now() - t0) / 1000).toFixed(1)}s]`, ...a)

const planes = [], pl_key = new Map()
function find_plane(n, d) {
  n = n.map(x => Math.abs(x) < 1e-7 ? 0 : Math.abs(Math.abs(x) - 1) < 1e-7 ? Math.sign(x) : x)
  if (Math.abs(d - Math.round(d)) < 1e-3) d = Math.round(d)
  let big = 0
  for (let i = 1; i < 3; i++) if (Math.abs(n[i]) > Math.abs(n[big]) + 1e-6) big = i
  const flip = n[big] < 0
  if (flip) { n = mul(n, -1).map(x => x + 0); d = -d }
  const k = n.map(x => Math.round(x * 1e4) + 0).join() + ',' + (Math.round(d * 50) + 0)
  let i = pl_key.get(k)
  if (i === undefined) { i = planes.length; planes.push({ n, d }); pl_key.set(k, i) }
  return [i, flip]
}

function base_w(n, d) {
  const up = Math.abs(n[2]) > .7 ? [1, 0, 0] : [0, 0, 1]
  const u = norm(ma(up, -dot(up, n), n)), r = cross(u, n), o = mul(n, d)
  const U = mul(u, BIG), R = mul(r, BIG)
  return [add(sub(o, R), U), add(add(o, R), U), sub(add(o, R), U), sub(sub(o, R), U)]
}

function clip(w, n, d, eps = ON) {
  const ds = w.map(p => dot(p, n) - d)
  let f = 0, b = 0
  for (const x of ds) { if (x > eps) f++; else if (x < -eps) b++ }
  if (!f) return [null, w]
  if (!b) return [w, null]
  const fr = [], bk = []
  for (let i = 0; i < w.length; i++) {
    const j = (i + 1) % w.length, p = w[i], q = w[j], a = ds[i], c = ds[j]
    const sa = a > eps ? 1 : a < -eps ? -1 : 0, sc = c > eps ? 1 : c < -eps ? -1 : 0
    if (sa >= 0) fr.push(p)
    if (sa <= 0) bk.push(p)
    if (sa * sc < 0) {
      const t = a / (a - c), m = [0, 1, 2].map(k => Math.abs(n[k]) === 1 ? n[k] * d : p[k] + (q[k] - p[k]) * t)
      fr.push(m); bk.push(m)
    }
  }
  return [fr.length > 2 ? fr : null, bk.length > 2 ? bk : null]
}

const tiny = w => {
  let n = 0
  for (let i = 0; i < w.length; i++) if (len(sub(w[i], w[(i + 1) % w.length])) > .05) n++
  return n < 3
}

const NUM = '(-?[\\d.e-]+)', P3 = `\\( ${NUM} ${NUM} ${NUM} \\)`, A4 = `\\[ ${NUM} ${NUM} ${NUM} ${NUM} \\]`
const LN = new RegExp(`^${P3} ${P3} ${P3} (\\S+) ${A4} ${A4} ${NUM} ${NUM} ${NUM}`)

function parse_map(s) {
  const ents = []
  let ent = null, br = null
  for (let ln of s.split(/\r?\n/)) {
    ln = ln.trim()
    if (!ln || ln.startsWith('//')) continue
    if (ln === '{') { if (!ent) ent = { kv: {}, br: [] }; else br = []; continue }
    if (ln === '}') { if (br) { ent.br.push(br); br = null } else { ents.push(ent); ent = null } continue }
    if (ln[0] === '"') { const m = ln.match(/"([^"]*)"\s+"([^"]*)"/); ent.kv[m[1]] = m[2]; continue }
    const m = ln.match(LN)
    if (!m) throw Error('bad map line (needs valve 220): ' + ln)
    const v = m.slice(1).map((x, i) => i === 9 ? x : +x)
    br.push({ p: [v.slice(0, 3), v.slice(3, 6), v.slice(6, 9)], tex: v[9].toLowerCase(), u: v.slice(10, 14), v: v.slice(14, 18), sx: v[19], sy: v[20] })
  }
  return ents
}

const bnds = ws => {
  const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]
  for (const w of ws) for (const p of w) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], p[k]); b[k] = Math.max(b[k], p[k]) }
  return [a, b]
}

function fill_windings(sides) {
  for (const s of sides) {
    let w = base_w(s.n, s.d)
    for (const o of sides) {
      if (o === s) continue
      w = clip(w, o.n, o.d)[1]

      if (w && w.every(p => Math.abs(dot(p, o.n) - o.d) < ON)) w = null
      if (!w) break
    }
    s.w = w && !tiny(w) ? w : null
  }
  return sides.filter(s => s.w)
}

const mk_side = (n, d, x = {}) => {
  const [pi, flip] = find_plane(n, d), p = planes[pi]
  return { pi, flip, n: flip ? mul(p.n, -1) : p.n, d: flip ? -p.d : p.d, ...x }
}

function mk_brush(raw, org) {
  const seen = new Set()
  let sides = []
  for (const r of raw) {
    const p = r.p.map(q => sub(q, org))
    const n = norm(cross(sub(p[0], p[1]), sub(p[2], p[1])))
    if (!len(n)) continue
    const s = mk_side(n, dot(n, p[1]), { tex: r.tex })
    const k = s.pi * 2 + s.flip
    if (seen.has(k)) continue
    seen.add(k)
    s.ti = [...r.u.slice(0, 3).map(x => x / r.sx), r.u[3] + dot(org, r.u) / r.sx, ...r.v.slice(0, 3).map(x => x / r.sy), r.v[3] + dot(org, r.v) / r.sy]
    sides.push(s)
  }
  sides = fill_windings(sides)
  if (sides.length < 4) return null
  const [mins, maxs] = bnds(sides.map(s => s.w))
  return { sides, mins, maxs, cont: sides.some(s => s.tex[0] === '!') ? C_WATER : C_SOLID, clip: sides[0].tex === 'clip' }
}

function expand(b, h) {
  if (!h[0]) return { cont: b.cont, sides: b.sides.map(s => ({ ...s })) }
  const vs = b.sides.flatMap(s => s.w), ns = b.sides.map(s => s.n)
  for (let i = 0; i < 3; i++) for (const g of [1, -1]) ns.push([0, 1, 2].map(k => k === i ? g : 0))
  if (b.sides.some(s => Math.max(...s.n.map(Math.abs)) < .9999)) for (const s of b.sides) for (let i = 0; i < s.w.length; i++) {
    const e = norm(sub(s.w[(i + 1) % s.w.length], s.w[i]))
    for (let k = 0; k < 3; k++) {
      const c = cross(e, [0, 1, 2].map(j => j === k ? 1 : 0))
      if (len(c) > .01) { const n = norm(c); ns.push(n, mul(n, -1)) }
    }
  }
  const seen = new Set(), sides = []
  for (const n of ns) {
    let d = -1e9
    for (const v of vs) d = Math.max(d, dot(v, n))
    d += Math.abs(n[0]) * h[0] + Math.abs(n[1]) * h[1] + Math.abs(n[2]) * h[2]
    const s = mk_side(n, d), k = s.pi * 2 + s.flip
    if (!seen.has(k)) { seen.add(k); sides.push(s) }
  }
  return { cont: b.cont, sides: fill_windings(sides) }
}

const touch = (a, b) => [0, 1, 2].every(k => a.mins[k] <= b.maxs[k] + ON && a.maxs[k] >= b.mins[k] - ON)

function clip_out(w, s, b, later) {
  if (!later && b.sides.some(o => o.pi === s.pi && o.flip === s.flip)) return [w]
  const out = []
  let rest = w
  for (const o of b.sides) {
    if (o.pi === s.pi) continue
    const [f, k] = clip(rest, o.n, o.d)
    if (!k || k.every(p => Math.abs(dot(p, o.n) - o.d) < ON)) return [w]
    if (f && !tiny(f)) out.push(f)
    rest = k
  }
  return out
}

const NODRAW = new Set(['null', 'aaatrigger', 'clip', 'origin', 'skip', 'hint'])

function csg(brs, world) {
  const faces = []
  brs.forEach((b, i) => {
    if (b.clip) return
    for (const s of b.sides) {
      if (NODRAW.has(s.tex)) continue
      let fr = [s.w]
      if (world) for (let j = 0; j < brs.length && fr.length; j++) {
        const o = brs[j]
        if (i === j || o.clip || (o.cont === C_WATER && b.cont !== C_WATER) || !touch(b, o)) continue
        fr = fr.flatMap(w => clip_out(w, s, o, j > i))
      }
      for (const w of fr) faces.push({ w, s })
    }
  })
  return faces
}

function subdivide(f) {
  if (f.s.tex.startsWith('sky') || f.s.tex[0] === '!') return [f]
  let out = [f]
  for (const o of [0, 4]) {
    const v = f.s.ti.slice(o, o + 3), l = len(v), n = mul(v, 1 / l), off = f.s.ti[o + 3]
    const nxt = []
    while (out.length) {
      const g = out.pop()
      const ds = g.w.map(p => dot(p, v) + off), lo = Math.min(...ds), hi = Math.max(...ds)
      if (hi - lo <= 240.5) { nxt.push(g); continue }
      const cut = Math.floor(lo / 16 + .001) * 16 + 240
      const [a, b] = clip(g.w, n, (cut - off) / l)
      if (!a || !b) { nxt.push(g); continue }
      nxt.push({ w: b, s: g.s }); out.push({ w: a, s: g.s })
    }
    out = nxt
  }
  return out
}

function tjunc(faces) {
  const key = p => p.map(x => Math.round(x * 8)).join()
  const vs = new Map()
  for (const f of faces) f.w = f.w.map(p => { const k = key(p); if (!vs.has(k)) vs.set(k, p); return vs.get(k) })
  const all = [...vs.values()].sort((a, b) => a[0] - b[0]), xs = all.map(p => p[0])
  const lb = x => { let a = 0, b = xs.length; while (a < b) { const m = a + b >> 1; xs[m] < x ? a = m + 1 : b = m } return a }
  for (const f of faces) {
    const o = []
    for (let i = 0; i < f.w.length; i++) {
      const p = f.w[i], q = f.w[(i + 1) % f.w.length]
      if (p === q) continue
      o.push(p)
      const e = sub(q, p), L = len(e), d = mul(e, 1 / L), mid = []
      const x1 = Math.max(p[0], q[0]) + .1
      for (let k = lb(Math.min(p[0], q[0]) - .1); k < all.length && xs[k] <= x1; k++) {
        const v = all[k]
        if (v === p || v === q) continue
        const r = sub(v, p), t = dot(r, d)
        if (t < .1 || t > L - .1 || len(ma(r, -t, d)) > .05) continue
        mid.push([t, v])
      }
      mid.sort((a, b) => a[0] - b[0]).forEach(m => o.push(m[1]))
    }
    f.w = o
  }
}

function split_brush(b, pi) {
  const p = planes[pi]
  let lo = 1e9, hi = -1e9
  for (const s of b.sides) for (const v of s.w) { const d = dot(v, p.n) - p.d; lo = Math.min(lo, d); hi = Math.max(hi, d) }
  if (lo >= -.02) return [b, null]
  if (hi <= .02) return [null, b]
  const A = [], B = []
  for (const s of b.sides) {
    const [f, k] = clip(s.w, p.n, p.d, .001)
    if (f && !tiny(f)) A.push({ ...s, w: f })
    if (k && !tiny(k)) B.push({ ...s, w: k })
  }
  let w = base_w(p.n, p.d)
  for (const s of b.sides) if (w) w = clip(w, s.n, s.d, .001)[1]
  if (!w || tiny(w)) return hi > -lo ? [b, null] : [null, b]
  A.push({ pi, flip: true, n: mul(p.n, -1), d: -p.d, w, used: true })
  B.push({ pi, flip: false, n: p.n, d: p.d, w, used: true })
  return [A.length > 3 ? { cont: b.cont, sides: A } : null, B.length > 3 ? { cont: b.cont, sides: B } : null]
}

function build_tree(brs, emit, leaf) {
  const rec = list => {
    let wet = false
    for (const b of list) if (b.sides.every(s => s.used)) {
      if (b.cont === C_SOLID) return leaf(C_SOLID)
      wet = true
    }
    const cand = new Map()
    for (const b of list) for (const s of b.sides) if (!s.used) cand.set(s.pi, (cand.get(s.pi) || 0) + 1)
    if (!cand.size) return leaf(wet ? C_WATER : C_EMPTY)
    let best = -1, bs = 1e18
    const ks = [...cand.keys()], step = Math.max(1, Math.floor(ks.length / 150))
    if (ks.length === 1 || list.length === 1) best = ks[0]
    else {
      for (const b of list) if (!b.mins) [b.mins, b.maxs] = bnds(b.sides.map(s => s.w))
      for (let i = 0; i < ks.length; i += step) {
        const p = planes[ks[i]]
        let f = 0, k = 0, sp = 0
        for (const b of list) {
          let lo = -p.d, hi = -p.d
          for (let a = 0; a < 3; a++) { const x = p.n[a]; if (x > 0) { lo += x * b.mins[a]; hi += x * b.maxs[a] } else { lo += x * b.maxs[a]; hi += x * b.mins[a] } }
          if (lo >= -.02) f++; else if (hi <= .02) k++; else sp++
        }
        const sc = sp * 6 + Math.abs(f - k) - cand.get(ks[i]) * 3 - (Math.max(...p.n.map(Math.abs)) === 1 ? 4 : 0)
        if (sc < bs) { bs = sc; best = ks[i] }
      }
    }
    const F = [], K = []
    for (const b of list) {
      const on = b.sides.find(s => s.pi === best)
      if (on) {
        (on.flip ? F : K).push({ cont: b.cont, mins: b.mins, maxs: b.maxs, sides: b.sides.map(s => s.pi === best ? { ...s, used: true } : s) })
        continue
      }
      const [f, k] = split_brush(b, best)
      if (f) F.push(f)
      if (k) K.push(k)
    }
    const at = emit(best)
    at.c[0] = rec(F); at.c[1] = rec(K)
    return at.i
  }
  return rec(brs)
}

const ents = parse_map(fs.readFileSync(mapf, 'utf8'))
const wads = new Map(), wad_raw = new Map()
for (const w of (ents[0].kv.wad || '').split(';').filter(Boolean)) {
  const cands = [w, path.join(path.dirname(mapf), w), path.join(path.dirname(mapf), '..', w), path.join('wads', path.basename(w))]
  const f = cands.find(p => fs.existsSync(p))
  if (!f) { log('wad not found (skipping):', w); continue }
  const raw = fs.readFileSync(f)
  wad_raw.set(f, raw)
  for (const k of rd_wad(new Uint8Array(raw).buffer).keys()) wads.set(k, f)
}

for (const e of ents) if (e.kv.classname === 'func_detail') { for (const b of e.br) b.det = true; ents[0].br.push(...e.br) }
for (let i = ents.length - 1; i > 0; i--) if (ents[i].kv.classname === 'func_detail') ents.splice(i, 1)

const stick = b => b.maxs.map((v, k) => v - b.mins[k]).sort((p, q) => p - q)[1] < 10
const nodes = [], cnodes = [], leafs = [{ c: C_SOLID }], models = [], shut = []
let sty = 32
const sty_by = new Map()

for (const e of ents) {

  if (e.kv.classname?.startsWith('light') && e.kv.targetname) {
    if (!sty_by.has(e.kv.targetname)) sty_by.set(e.kv.targetname, sty++)
    e.kv.style = '' + sty_by.get(e.kv.targetname)
  }
  if (e.kv.lit_by) {
    if (!sty_by.has(e.kv.lit_by)) sty_by.set(e.kv.lit_by, sty++)
    e.kv.style = '' + sty_by.get(e.kv.lit_by)
  }
  if (!e.br.length) continue
  let org = [0, 0, 0]
  const ob = e.br.find(b => b.every(s => s.tex === 'origin'))
  if (ob) {
    const b = mk_brush(ob, org)
    org = mul(add(b.mins, b.maxs), .5)
    e.kv.origin = org.join(' ')
  }
  const brs = e.br.filter(b => b !== ob).map(b => { const r = mk_brush(b, org); if (r) r.det = b.det; return r }).filter(Boolean)
  const world = e === ents[0]
  if (!world) e.kv.model = '*' + models.length
  const faces = csg(brs, world).flatMap(subdivide)
  const [mins, maxs] = bnds(brs.flatMap(b => b.sides.map(s => s.w)))
  if (e.kv.classname === 'func_door_rotating') shut.push([add(mins, org), add(maxs, org)])
  const root = HULLS.map((h, hi) => {
    const ex = brs.filter(b => hi ? b.cont === C_SOLID && !b.det && (world || !stick(b)) : !b.clip).map(b => expand(b, h)).filter(b => b.sides.length > 3)
    const arr = hi ? cnodes : nodes
    const emit = pi => { const n = { pi, c: [0, 0], i: arr.length }; arr.push(n); return n }
    const leaf = hi ? c => c : c => c === C_SOLID ? -1 : -leafs.push({ c })
    return build_tree(ex, emit, leaf)
  })
  models.push({ mins, maxs, root, faces })
  if (world) log(`world: ${brs.length} brushes, ${faces.length} faces, ${nodes.length} nodes, ${cnodes.length} clipnodes`)
}

function cull_outside(w) {
  const G = 16, o = w.mins.map(x => x - G * 1.5), dim = [0, 1, 2].map(k => Math.ceil((w.maxs[k] - o[k]) / G) + 3)
  const at = (x, y, z) => x + dim[0] * (y + dim[1] * z)
  const seen = new Uint8Array(dim[0] * dim[1] * dim[2])
  const pos = h => h.map((x, j) => o[j] + x * G)
  const solid = p => {
    let n = w.root[0]
    while (n >= 0) { const q = planes[nodes[n].pi]; n = nodes[n].c[dot(q.n, p) - q.d < 0 ? 1 : 0] }
    return leafs[-1 - n].c === C_SOLID
  }
  const q = []
  for (const e of ents) if (e.kv.origin && !e.br.length) {
    const p = e.kv.origin.split(' ').map(Number), g = p.map((x, k) => Math.round((x - o[k]) / G))
    if (g.some((x, k) => x < 0 || x >= dim[k])) { log('entity outside the world:', e.kv.classname, e.kv.origin); continue }
    if (solid(p)) { log('entity in a wall:', e.kv.classname, e.kv.origin); continue }
    if (!seen[at(...g)] && !solid(pos(g))) { seen[at(...g)] = 1; q.push(g) }
  }
  let leak = null
  while (q.length) {
    const g = q.pop()
    for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
      const h = [...g]; h[k] += s
      if (h[k] < 0 || h[k] >= dim[k]) { leak ||= pos(h); continue }
      const i = at(...h)
      if (seen[i]) continue
      const p = pos(h)
      if (solid(p)) continue
      p[k] -= s * 8
      if (solid(p)) continue
      seen[i] = 1; q.push(h)
    }
  }
  if (leak) { log('!!! LEAK near', leak.join(' ')); process.exit(1) }
  const near = p => {
    const b = p.map((x, k) => Math.floor((x - o[k]) / G))
    for (let i = 0; i < 64; i++) {
      const g = [b[0] - 1 + (i & 3), b[1] - 1 + (i >> 2 & 3), b[2] - 1 + (i >> 4)]
      if (g.every((x, k) => x >= 0 && x < dim[k]) && seen[at(...g)]) return true
    }
    return false
  }
  const n = w.faces.length
  w.faces = w.faces.filter(f => {
    const c = mul(f.w.reduce(add), 1 / f.w.length)
    return [c, ...f.w.map(p => add(mul(p, .9), mul(c, .1)))].some(p => near(ma(p, 6, f.s.n)))
  })
  log(`dropped ${n - w.faces.length} outside faces`)
}
cull_outside(models[0])

for (const [a, b] of shut) {
  const ax = b[0] - a[0] < b[1] - a[1] ? 0 : 1
  models[0].faces = models[0].faces.flatMap(f => {
    if (Math.abs(f.s.n[ax]) > .1 || f.s.tex.startsWith('sky')) return [f]
    const [lo, hi] = bnds([f.w])
    if ([0, 1, 2].some(k => lo[k] > b[k] + 1.5 || hi[k] < a[k] - 1.5)) return [f]
    return clip(f.w, [0, 1, 2].map(k => +(k === ax)), (a[ax] + b[ax]) / 2).filter(q => q && !tiny(q)).map(w => ({ ...f, w }))
  })
}

for (const m of models) { tjunc(m.faces); m.faces = m.faces.filter(f => f.w.length > 2) }

const texs = [], tex_i = new Map(), tinf = [], tinf_i = new Map(), verts = [], vert_i = new Map()
const edges = [[0, 0]], edge_i = new Map(), sedges = [], bf = []
const get = (m, k, mk) => { let i = m.get(k); if (i === undefined) m.set(k, i = mk()); return i }
const BUILTIN_TEX = {
  sky: () => new Img(16, 16, [135, 162, 196], 11),
  '!flood': () => new Img(64, 64, [84, 86, 70], 41).grime(.2, 4, 3).splot([112, 110, 88], .42, .25, 4, .5),
  '!water': () => new Img(64, 64, [44, 108, 124], 23).grime(.18, 4, 3).splot([78, 148, 162], .48, .22, 4, .55),
  glass1: () => new Img(64, 64, [180, 212, 226], 37).grime(.06, 2, 2).scratch(5, 18, 1.18),
  track1: () => new Img(16, 16, [104, 93, 86], 61).grime(.08, 2, 2),
  blkmetl1: () => new Img(16, 16, [34, 32, 31], 59).grime(.1, 2, 2),
  '~fluor1': () => new Img(32, 32, [232, 242, 252], 41).bevel(0, 0, 32, 32, .72, .85).inset(2, 2, 28, 28),
  '~fluor2': () => new Img(32, 32, [252, 234, 192], 43).bevel(0, 0, 32, 32, .72, .85).inset(2, 2, 28, 28),
  '~lite_r': () => new Img(16, 16, [245, 58, 32], 47).bevel(0, 0, 16, 16, .65, 1.1),
  '~lite_o': () => new Img(16, 16, [250, 164, 62], 53).bevel(0, 0, 16, 16, .65, 1.1)
}
const builtin_cache = new Map()
function builtin_raw(n) {
  const fn = BUILTIN_TEX[n] || (n.startsWith('sky') ? BUILTIN_TEX.sky : null)
  if (!fn) return null
  if (!builtin_cache.has(n)) {
    const u8 = wr_miptex(mk_miptex(n, fn()))
    builtin_cache.set(n, Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength))
  }
  return builtin_cache.get(n)
}

const add_tex = n => get(tex_i, n, () => {
  if (!wads.has(n) && !builtin_raw(n)) log('missing texture', n)
  return texs.push(n) - 1
})

for (const m of models) {
  m.ff = bf.length
  for (const f of m.faces) {
    const ti = add_tex(f.s.tex), sp = f.s.tex.startsWith('sky') || f.s.tex[0] === '!'
    const vi = f.w.map(p => get(vert_i, p.map(x => x.toFixed(3)).join(), () => verts.push(p) - 1))
    const fe = sedges.length
    vi.forEach((a, i) => {
      const b = vi[(i + 1) % vi.length], r = edge_i.get(b * 65536 + a)
      if (r !== undefined) sedges.push(-r)
      else { const k = edges.push([a, b]) - 1; edge_i.set(a * 65536 + b, k); sedges.push(k) }
    })
    bf.push({ pi: f.s.pi, side: f.s.flip ? 1 : 0, fe, ne: vi.length, ti: get(tinf_i, f.s.ti.join() + ti, () => tinf.push({ v: f.s.ti, ti, fl: sp ? 1 : 0 }) - 1) })
  }
  m.nf = bf.length - m.ff
}

for (const n of [...texs]) if (n[0] === '+') for (const k of wads.keys()) if (k[0] === '+' && k.slice(2) === n.slice(2)) add_tex(k)
if (cnodes.length > 32767 || nodes.length > 32767 || leafs.length > 32767 || tinf.length > 65535 || planes.length > 65535 || verts.length > 65535) throw Error(`map too fat for bsp30: ${cnodes.length} clipnodes ${nodes.length} nodes ${leafs.length} leafs ${verts.length} verts ${planes.length} planes`)

function raw_tex(n) {
  if (!wads.has(n)) return builtin_raw(n)
  const b = wad_raw.get(wads.get(n)), cnt = b.readInt32LE(4), dir = b.readInt32LE(8)
  for (let e = dir; e < dir + cnt * 32; e += 32) {
    if (b.toString('latin1', e + 16, e + 32).split('\0')[0].toLowerCase() !== n) continue
    const o = b.readInt32LE(e), s = b.readInt32LE(e + 4)
    return Buffer.concat([b.subarray(o, o + s), Buffer.alloc((4 - s % 4) % 4)])
  }
}

const bin = (n, sz, fn) => { const b = Buffer.alloc(n * sz); for (let i = 0; i < n; i++) fn(b, i * sz, i); return b }
const v3w = (b, o, v) => v.forEach((x, k) => b.writeFloatLE(x, o + k * 4))

const L = Array.from({ length: 15 }, () => Buffer.alloc(0))
delete ents[0].kv.mapversion
const ent_lump = () => Buffer.from(ents.map(e => `{\n${Object.entries(e.kv).map(([k, v]) => `"${k}" "${v}"`).join('\n')}\n}\n`).join('') + '\0', 'latin1')
L[1] = bin(planes.length, 20, (b, o, i) => {
  const p = planes[i], ab = p.n.map(Math.abs), ax = ab.indexOf(Math.max(...ab))
  v3w(b, o, p.n); b.writeFloatLE(p.d, o + 12); b.writeInt32LE(ab[ax] === 1 ? ax : 3 + ax, o + 16)
})
{
  const raw = texs.map(raw_tex), hd = Buffer.alloc(4 + raw.length * 4)
  let o = hd.length
  hd.writeInt32LE(raw.length, 0)
  raw.forEach((r, i) => { hd.writeInt32LE(r ? o : -1, 4 + i * 4); o += r ? r.length : 0 })
  L[2] = Buffer.concat([hd, ...raw.filter(Boolean)])
}
const wr_node = arr => (b, o, i) => { b.writeInt32LE(arr[i].pi, o); b.writeInt16LE(arr[i].c[0], o + 4); b.writeInt16LE(arr[i].c[1], o + 6) }
L[3] = bin(verts.length, 12, (b, o, i) => v3w(b, o, verts[i]))
L[5] = bin(nodes.length, 24, wr_node(nodes))
L[6] = bin(tinf.length, 40, (b, o, i) => { tinf[i].v.forEach((x, k) => b.writeFloatLE(x, o + k * 4)); b.writeInt32LE(tinf[i].ti, o + 32); b.writeInt32LE(tinf[i].fl, o + 36) })
L[7] = bin(bf.length, 20, (b, o, i) => {
  const f = bf[i]
  b.writeUInt16LE(f.pi, o); b.writeUInt16LE(f.side, o + 2); b.writeInt32LE(f.fe, o + 4)
  b.writeUInt16LE(f.ne, o + 8); b.writeUInt16LE(f.ti, o + 10); b.fill(255, o + 12, o + 16); b.writeInt32LE(-1, o + 16)
})
L[9] = bin(cnodes.length, 8, wr_node(cnodes))
L[10] = bin(leafs.length, 28, (b, o, i) => { b.writeInt32LE(leafs[i].c, o); b.writeInt32LE(-1, o + 4) })
L[12] = bin(edges.length, 4, (b, o, i) => { b.writeUInt16LE(edges[i][0], o); b.writeUInt16LE(edges[i][1], o + 2) })
L[13] = bin(sedges.length, 4, (b, o, i) => b.writeInt32LE(sedges[i], o))
L[14] = bin(models.length, 64, (b, o, i) => {
  const m = models[i]
  v3w(b, o, m.mins); v3w(b, o + 12, m.maxs)
  m.root.forEach((r, k) => b.writeInt32LE(r, o + 36 + k * 4))
  b.writeInt32LE(leafs.length - 1, o + 52); b.writeInt32LE(m.ff, o + 56); b.writeInt32LE(m.nf, o + 60)
})

function pack() {
  const hd = Buffer.alloc(124), parts = [hd]
  let o = 124
  hd.writeInt32LE(30, 0)
  L.forEach((l, i) => {
    const p = (4 - l.length % 4) % 4
    hd.writeInt32LE(o, 4 + i * 8); hd.writeInt32LE(l.length, 8 + i * 8)
    parts.push(l, Buffer.alloc(p)); o += l.length + p
  })
  return Buffer.concat(parts)
}

L[0] = ent_lump()
const res = await run_rad(pack(), fast, log)
ents[0].kv._leaks = res.leaks.map(l => l.join()).join(' ')
L[0] = ent_lump()
L[8] = Buffer.from(res.light)
for (let i = 0; i < bf.length; i++) {
  for (let k = 0; k < 4; k++) L[7][i * 20 + 12 + k] = res.sty[i * NS + k]
  L[7].writeInt32LE(res.ofs[i], i * 20 + 16)
}
const bspf = mapf.replace(/\.map$/, '.bsp')

const tail = Buffer.alloc(12)
tail.write('CLIT'); tail.writeInt32LE(NS, 4); tail.writeInt32LE(bf.length, 8)
fs.writeFileSync(bspf + '.tmp', Buffer.concat([pack(), tail, res.sty, Buffer.from(res.lo)]))
fs.renameSync(bspf + '.tmp', bspf)
log(`${bspf}: ${bf.length} faces, ${verts.length} verts, ${texs.length} textures, ${(fs.statSync(bspf).size / 1024).toFixed(0)}k`)
process.exit(0)
