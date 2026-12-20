import { add, sub, mul, dot, cross, len } from './vec.js'

const W = 16

export function mend(by_mat) {
  const tris = [], ids = new Map(), st = { flipped: 0, holes: 0, backed: 0 }
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (const a of by_mat.values()) for (let i = 0; i < a.length; i += W) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[i + k]); hi[k] = Math.max(hi[k], a[i + k]) }
  const sz = len(sub(hi, lo)) || 1, snap = sz * 2e-5

  const id = v => {
    const k = v.slice(0, 3).map(x => Math.round(x / snap)) + '|' + v.slice(8, 12) + '|' + v.slice(12).map(x => x.toFixed(2))
    if (!ids.has(k)) ids.set(k, ids.size)
    return ids.get(k)
  }
  for (const [tex, a] of by_mat) for (let i = 0; i < a.length; i += W * 3) {
    const v = [0, 1, 2].map(k => a.slice(i + k * W, i + k * W + W))
    tris.push({ tex, v, c: v.map(id) })
  }
  const P = v => v.slice(0, 3), area = t => cross(sub(P(t.v[1]), P(t.v[0])), sub(P(t.v[2]), P(t.v[0])))
  const ok = tris.filter(t => new Set(t.c).size === 3)
  const ek = (a, b) => a < b ? a + ',' + b : b + ',' + a, edges = new Map()
  for (const t of ok) for (let k = 0; k < 3; k++) {
    const e = ek(t.c[k], t.c[(k + 1) % 3])
    if (!edges.has(e)) edges.set(e, [])
    edges.get(e).push(t)
  }
  const goes = (t, a, b) => { const k = t.c.indexOf(a); return t.c[(k + 1) % 3] === b }
  const turn = t => {
    t.v = [t.v[0], t.v[2], t.v[1]]; t.c = [t.c[0], t.c[2], t.c[1]]; t.f = !t.f
  }
  const back = t => ({ tex: t.tex, v: [t.v[0], t.v[2], t.v[1]].map(q => [...P(q), ...mul(q.slice(3, 6), -1), ...q.slice(6)]) })

  const extra = [], seen = new Set()
  for (const t0 of ok) {
    if (seen.has(t0)) continue

    const lump = [t0], rim = []
    seen.add(t0)
    for (let i = 0; i < lump.length; i++) {
      const t = lump[i]
      for (let k = 0; k < 3; k++) {
        const a = t.c[k], b = t.c[(k + 1) % 3], on = edges.get(ek(a, b))
        if (on.length !== 2) continue
        const q = on[0] === t ? on[1] : on[0]
        if (seen.has(q)) continue
        if (goes(q, a, b)) turn(q)
        seen.add(q); lump.push(q)
      }
    }
    for (const t of lump) for (let k = 0; k < 3; k++) if (edges.get(ek(t.c[k], t.c[(k + 1) % 3])).length === 1) rim.push({ a: t.c[(k + 1) % 3], b: t.c[k], va: t.v[(k + 1) % 3], vb: t.v[k], t })

    const caps = []
    let odd = false
    while (rim.length) {
      const loop = [rim.pop()]
      for (;;) {
        const i = rim.findIndex(r => r.a === loop[loop.length - 1].b)
        if (i < 0 || loop[0].a === loop[loop.length - 1].b) break
        loop.push(rim.splice(i, 1)[0])
      }
      const ps = loop.map(r => P(r.va)), c = mul(ps.reduce(add), 1 / ps.length)
      const fan = loop.map(r => cross(sub(P(r.va), c), sub(P(r.vb), c))), n = fan.reduce(add), ar = len(n), r = Math.max(...ps.map(p => len(sub(p, c))))
      if (fan.every(f => len(f) < sz * sz * 1e-6)) continue

      if (loop[0].a !== loop[loop.length - 1].b || ps.some(p => Math.abs(dot(sub(p, c), n)) / ar > r * .2) || fan.some(f => dot(f, n) < -1e-4 * ar * ar)) { odd = true; continue }
      const nn = mul(n, 1 / ar), avg = k => loop.reduce((s, q) => s + q.va[k], 0) / loop.length
      for (const q of loop) {
        const m = [...c, ...nn, avg(6), avg(7), ...q.va.slice(8)]
        caps.push({ tex: q.t.tex, v: [m, [...P(q.va), ...nn, ...q.va.slice(6)], [...P(q.vb), ...nn, ...q.vb.slice(6)]] })
      }
      st.holes++
    }
    const all = [...lump, ...caps], mid = mul(lump.reduce((s, t) => add(s, P(t.v[0])), [0, 0, 0]), 1 / lump.length)
    const vol = all.reduce((s, t) => s + dot(sub(P(t.v[0]), mid), area(t)), 0), skin = all.reduce((s, t) => s + len(area(t)), 0)

    const sure = !odd && Math.abs(vol) > skin * Math.sqrt(skin) * 1e-3
    const want = sure ? vol : lump.reduce((s, t) => s + t.v.reduce((q, v) => q + dot(v.slice(3, 6), area(t)), 0), 0)
    if (want < 0) {
      lump.forEach(turn)
      for (const t of caps) t.v = back(t).v
    }
    extra.push(...caps)
    if (odd) { extra.push(...lump.map(back)); st.backed++ }
  }
  for (const t of ok) if (t.f) {
    st.flipped++
    const n = area(t)
    t.v = t.v.map(v => dot(v.slice(3, 6), n) < 0 ? [...P(v), ...mul(v.slice(3, 6), -1), ...v.slice(6)] : v)
  }
  for (const k of by_mat.keys()) by_mat.set(k, [])
  for (const t of [...ok, ...extra]) { const a = by_mat.get(t.tex); for (const v of t.v) a.push(...v) }
  return st
}
