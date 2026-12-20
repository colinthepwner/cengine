import { mk_box } from './mapkit.js'

const UP = ['stud1', { turn: 1 }], FG = 'fibrgls2'

export function room(k, a, b, o = {}) {
  k.air(a, b, { f: 'osb2', w: 'osb2', c: 'osb2', ...o })
  const [x0, y0] = a, [x1, y1, z1] = b, wide = x1 - x0 > y1 - y0
  if (o.joists === false) return k
  for (let p = (wide ? x0 : y0) + 20; p < (wide ? x1 : y1) - 8; p += 24) (k.joists ||= []).push([wide ? [p - 1.2, y0, z1 - 8] : [x0, p - 1.2, z1 - 8], wide ? [p + 1.2, y1, z1] : [x1, p + 1.2, z1]])
  return k
}

let seed = 1
export function bay(k, dir, wall, c0, c1, z0, z1) {
  const ax = dir[1] === 'x', o = dir === 'px' || dir === 'ny' ? c0 : c1, fr = k.fr(dir, ...(ax ? [wall, o] : [o, wall]), z0), L = c1 - c0, h = z1 - z0
  const n = Math.max(1, Math.round(L / 24)), st = L / n
  for (let i = 0; i <= n; i++) { const x = Math.min(L - 1.2, Math.max(1.2, i * st)); fr.det([x - 1.2, 0, 2.4], [x + 1.2, 5.4, h - 2.4], UP) }
  for (let i = 0; i < n; i++) if ((seed = seed * 7 + 3) % 6) fr.det([i * st + 1.2, 0, 2.4], [(i + 1) * st - 1.2, 3.6, h - 2.4], FG)
  fr.det([0, 0, 0], [L, 5.4, 2.4], 'stud1').det([0, 0, h - 2.4], [L, 5.4, h], 'stud1')

  if (seed % 3) fr.det([0, 5.4, h * .62], [L, 6, h * .62 + .9], ['romex' + (seed % 5 ? 1 : 2), { turn: 1 }])
  return k.clip(fr.p(0, 0, 0), fr.p(L, 5.4, h))
}

export const trig = (k, a, b, cls, kv) => k.ent(cls, kv, [mk_box(a, b, 'null')])

export function finish(k, file) {
  const ls = k.ents.filter(e => e.kv.classname.startsWith('light')).map(e => e.kv.origin.split(' ').map(Number))
  for (const [a, b] of k.joists || []) if (!ls.some(p => p.every((v, i) => v > a[i] - 6 && v < b[i] + 6))) k.det(a, b, UP)
  k.save(file)
}
