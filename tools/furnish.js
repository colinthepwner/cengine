import { mk_bar, mk_disc, mk_drum, mk_roof } from './mapkit.js'

const fit = (t, o = {}) => [t, { fit: 1, ...o }]
const W = 'cabface1', WD = 'drkwood2', LT = 'ltwood1', BOARDS = 'drkwood1', OAK = 'oak1', UP = ['oak1', { turn: 1 }]

function pull(fr, x, y, z, v) {
  const b = (a, c, w, o) => fr.mk(v ? [x - w, y + o, z + a] : [x + a, y + o, z - w], v ? [x + w, y + (o ? 1.6 : .8), z + c] : [x + c, y + (o ? 1.6 : .8), z + w], { a: 'blkmetl1', b: 'null' })
  return [b(-3.3, 3.3, .45, .8), b(-3, -2.2, .3, 0), b(2.2, 3, .3, 0)]
}

function leaf(fr, x0, x1, z0, z1, y, hinge_l, parts, h) {
  const big = fr.s > 1, q = hinge_l ? x0 + .5 : x1 - .5
  fr.ent('func_door_rotating', { distance: '100', speed: big ? '60' : '190', wait: '-1', swing: hinge_l ? '-1' : '1', spawnflags: big ? '256' : '264' }, [
    ...parts.map(([a, b, t]) => fr.mk([x0 + .1, y - 1, a], [x1 - .1, y, b], { a: OAK, f: t, b: UP })),
    ...pull(fr, hinge_l ? x1 - 1.5 : x0 + 1.5, y, h, true),
    fr.mk([q - .3, y - .8, z0], [q + .3, y - .2, z1], 'origin')])
}

function drawer(fr, x0, x1, z0, z1, y, tex, loot, slide = 13) {
  const m = (a, b, t) => fr.mk(a, b, t), d = 18, tag = loot && fr.k.tag()
  if (loot) fr.pt(loot, [(x0 + x1) / 2 + (tag * 7 % 5 - 2), y - 7, z0 + 1.6], { in: 'dr' + tag, angle: '' + fr.yaw(70 + tag * 17 % 40) })
  fr.ent('func_door', { angle: '' + fr.yaw(), speed: '' + 45 * fr.s, wait: '-1', spawnflags: fr.s > 1 ? '288' : '296', dmg: '0', movesnd: '1', lip: '' + (d + 1.7 - slide) * fr.s, ...loot ? { tag: 'dr' + tag } : {} }, [
    m([x0 + .1, y - 1, z0 + .1], [x1 - .1, y, z1 - .1], { a: OAK, f: fit(tex) }),
    m([x0 + 1.5, y - d, z0 + 1], [x1 - 1.5, y - 1, z0 + 1.5], OAK),
    m([x0 + 1.5, y - d, z0 + 1.5], [x0 + 2, y - 1, z1 - 2], OAK), m([x1 - 2, y - d, z0 + 1.5], [x1 - 1.5, y - 1, z1 - 2], OAK),
    m([x0 + 2, y - d, z0 + 1.5], [x1 - 2, y - d + .5, z1 - 2], OAK), ...pull(fr, (x0 + x1) / 2, y, (z0 + z1) / 2, false)])
}

export function base_cab(fr, kind = 'doors', o = {}) {
  const D = 24, b = (p, q, t = OAK) => fr.det(p, q, t), L = o.loot || []
  b([0, 0, 0], [36, D - 4, 4])
  b([0, 0, 4], [36, D - 1, 5]); b([0, 0, 5], [1, D - 1, 40], UP); b([35, 0, 5], [36, D - 1, 40], UP); b([1, 0, 5], [35, .5, 40])
  if (o.back) for (const x of [0, 18]) fr.det([x, -1, 0], [x + 18, 0, 40], { a: OAK, b: fit('oakdr1') })
  if (kind === 'drawers') {
    drawer(fr, 0, 36, 31, 40, D, 'oakdrw2', L[0])
    for (const [i, z] of [17.5, 4].entries()) drawer(fr, 0, 36, z, z + 13.5, D, 'oakdrw3', L[i + 1])
  } else {
    b([1, .5, 30], [35, D - 1, 31])
    if (kind === 'sink') fr.det([0, D - 1, 31], [36, D, 40], { a: OAK, f: fit('oakdrw2') })
    else { drawer(fr, 0, 18, 31, 40, D, 'oakdrw1', L[0]); drawer(fr, 18, 36, 31, 40, D, 'oakdrw1', L[1]) }
    for (const l of [0, 1]) leaf(fr, l * 18, l * 18 + 18, 4, 31, D, !l, [[4.1, 30.9, fit('oakdr2', { flip: l })]], 26)
  }
  if (!o.no_clip) fr.clip([0, 0, 0], [36, D, 40])
}

export function counter(fr, x0, x1, o = {}) {
  const t = o.stone || 'granite1', D = o.d || 26, y0 = o.y0 || 0, sp = { a: t + '_e', t, u: W, s: [t + '_e', { at: 1 }] }

  const b = (p, q) => {
    const es = [q[1] === D && 'ft', o.splash === false && p[1] === y0 && 'bt'].filter(Boolean).join(' ')
    if (es) fr.soft([p[0], p[1], 40], [q[0], q[1], 42], sp, .5, es).clip([p[0], p[1], 40], [q[0], q[1], 42])
    else fr.box([p[0], p[1], 40], [q[0], q[1], 42], sp)
  }
  if (o.hole) {
    const [a, c, e, g] = o.hole
    b([x0, y0], [a, D]); b([c, y0], [x1, D]); b([a, y0], [c, e]); b([a, g], [c, D])
    for (const [p, q] of [[[a - 1, e - 1], [a, g + 1]], [[c, e - 1], [c + 1, g + 1]], [[a, e - 1], [c, e]], [[a, g], [c, g + 1]]]) fr.det([...p, 32], [...q, 40], W)
    fr.det([a - 1, e - 1, 31], [c + 1, g + 1, 32], W)
    if (o.water !== false) fr.box([a, e, 32], [c, g, 32 + (o.water || 4)], '!water')
    const m = (a + c) / 2, s = 'swgang_l'
    fr.det([m - 1, e - 4, 42], [m + 1, e - 2, 53], s); fr.det([m - 1, e - 2, 51], [m + 1, e + 6, 53], s); fr.det([m - .6, e + 4.6, 49], [m + .6, e + 5.8, 51], s)
    for (const q of [-5, 5]) fr.det([m + q - 1.2, e - 4, 42], [m + q + 1.2, e - 2, 45], s)
  } else b([x0, y0], [x1, D])
  if (o.splash !== false) fr.det([x0, 0, 42], [x1, 1, 46], { a: t, t: t + '_e' })
}

export function wall_cab(fr, kind = 'pair', o = {}) {
  const D = 14, sh = kind === 'short', z = sh ? 82 : 64, T = 100, b = (p, q, t = OAK) => fr.det(p, q, t)
  b([0, 0, z], [36, D - 1, z + 1]); b([0, 0, T - 1], [36, D - 1, T]); b([0, 0, z + 1], [1, D - 1, T - 1], UP); b([35, 0, z + 1], [36, D - 1, T - 1], UP)
  if (!sh) b([1, 0, 81.5], [35, D - 2, 82.5])
  for (const l of [0, 1]) leaf(fr, l * 18, l * 18 + 18, z, T, D, !l, [[z, T, fit(sh ? 'oakdr4' : 'oakdr1', { flip: l })]], z + 5)
  b([0, 0, T], [36, D + 1, T + 3])
  if (fr.s > 1 || o.solid) fr.clip([0, 0, z], [36, D, T + 3])
}

export function pantry(fr, o = {}) {
  const D = o.d || 24, T = 100, b = (p, q, t = OAK) => fr.det(p, q, t)
  b([0, 0, 0], [36, D - 4, 4]); b([0, 0, 4], [36, D - 1, 5]); b([0, 0, T - 1], [36, D - 1, T]); b([0, 0, 5], [1, D - 1, T - 1], UP); b([35, 0, 5], [36, D - 1, T - 1], UP)
  for (const z of [28, 52, 76]) { b([1, 0, z], [35, D - 3, z + 1]); if (o.towels) towels(fr.at(4, 3, z + 1), 13), towels(fr.at(19, 3, z + 1), 13) }
  for (const l of [0, 1]) leaf(fr, l * 18, l * 18 + 18, 4, T, D, !l, [[4, 52, fit('oakdr3', { flip: l })], [52, T, fit('oakdr3', { flip: l })]], 50)
  b([0, 0, T], [36, D + 1, T + 3])
  fr.clip([0, 0, 0], [36, D, T + 3])
}

export function towels(fr, w = 14, n = 3) {
  for (let i = 0; i < n; i++) fr.det([i % 2 * .5, 0, i * 3], [w - i % 2 * .5, 11 - i % 2, i * 3 + 2.8], 'terrycl1_s')
}

export function table(fr, w, d, h = 34, o = {}) {
  const t = o.top || (d > 30 ? BOARDS : LT), x = w / 2
  fr.soft([-x, 0, h - 2], [x, d, h], t, .5)
  fr.det([-x + 3, 3, h - 6], [x - 3, d - 3, h - 2], o.leg || W)
  for (const a of [-x + 2, x - 6]) for (const b of [2, d - 6]) fr.det([a, b, 0], [a + 4, b + 4, h - 2], [o.leg || W, { turn: 1 }])
  fr.clip([-x, 0, 0], [x, d, h])
}

export function sofa(fr, w = 96, o = {}) {
  const x = w / 2, t = o.tex || 'couch1', n = Math.round((w - 16) / 34), c = (w - 16) / n
  fr.soft([-x, 0, 3], [x, 36, 14], t, .8, 'fl fr'); fr.soft([-x, 0, 14], [x, 9, 38], t, 1.6)
  for (const s of [-x, x - 8]) fr.soft([s, 0, 14], [s + 8, 36, 27], t, 1.4)
  for (let i = 0; i < n; i++) { const a = -x + 8 + i * c; fr.soft([a + .5, 9, 14], [a + c - .5, 37, 20], t, 1.2); fr.soft([a + .5, 9, 20], [a + c - .5, 14, 35], t, 1.2, 'ft lt rt fl fr') }
  for (const a of [-x + 2, x - 5]) for (const b of [3, 30]) fr.det([a, b, 0], [a + 3, b + 3, 3], WD)

  fr.det([x - 8.6, 9, 27], [x + .6, 27, 27.6], 'wool1').det([x, 9, 10], [x + .6, 27, 27], 'wool1').det([x - 8.6, 9, 20], [x - 8, 27, 27], 'wool1')
  fr.clip([-x, 0, 0], [x, 37, 20]); fr.clip([-x, 0, 20], [x, 12, 38]); fr.clip([-x, 0, 20], [-x + 8, 36, 27]); fr.clip([x - 8, 0, 20], [x, 36, 27])
}

export function bed(fr, w = 80, o = {}) {
  const x = w / 2, L = 98
  fr.soft([-x - 3, 0, 0], [x + 3, 4, 50], { a: WD, f: [WD, { turn: 0 }] }, .8)
  if (o.pad) for (let i = 0; i < 4; i++) { const c = (x * 2 - 2) / 4, a = -x + 1 + i * c; fr.soft([a, 4, 24], [a + c, 6, 48], 'tweed1', 1.2, 'ft fl fr lt rt') }
  fr.soft([-x - 1, 4, 4], [x + 1, L, 13], WD, .6, 'ft lt rt fl fr')
  for (const a of [-x, x - 4]) fr.det([a, L - 6, 0], [a + 4, L - 2, 4], WD)
  fr.soft([-x, 4, 13], [x, L - 1, 23], 'matress1', 1.5)
  if (o.bare) fr.soft([-x + 5, L - 22, 23], [x - 5, L - 5, 27], 'blanket1', 1.3)
  else fr.soft([-x - 1.5, 34, 9], [x + 1.5, L + .5, 25], 'blanket1', 1.5)
  const n = w > 60 ? 2 : 1, p = w / n
  for (let i = 0; i < n; i++) fr.soft([-x + i * p + 4, 7, 23], [-x + i * p + p - 4, 26, 29], 'paintwl1', 2.2)
  fr.clip([-x - 3, 0, 0], [x + 3, L + 1, 25]); fr.clip([-x - 3, 0, 25], [x + 3, 4, 50])
}

export function nightstand(fr, lamp, side = 27, at = null, loot = []) {
  fr.det([-18, 0, 0], [18, 20, 4], OAK); fr.det([-18, 0, 4], [-17, 23, 22], UP); fr.det([17, 0, 4], [18, 23, 22], UP)
  drawer(fr.at(0, 5), -18, 18, 4, 13, 19, 'oakdrw2', loot[1]); drawer(fr.at(0, 5), -18, 18, 13, 22, 19, 'oakdrw2', loot[0])
  fr.soft([-19, 0, 22], [19, 25, 24], OAK, .5); fr.clip([-19, 0, 0], [19, 25, 24])
  const w = fr.p(side, 0, 0), x = fr.d[0] ? 0 : 1
  if (lamp) lamp_on(fr.at(0, 12, 24), lamp, 70, at ? null : [fr.dir, w[x], w[1 - x]], { drop: 24, at, side })
}

export function lamp_on(fr, name, br = 70, out = null, opt = {}) {
  const k = fr.k, [x, y, z] = fr.o, c = [x, y], B = 'swgang_l', G = 'greywod1', BK = 'blkmetl1', up = ['greywod1', { turn: 1 }], o = []
  const b = (p, q, sp) => o.push(fr.mk(p, q, sp)), disc = (r, z0, z1, sp, n = 6) => o.push(mk_disc(c, r, z + z0, z + z1, sp, n))
  if (!opt.fall) fr.det([-3.6, -3.6, 0], [3.6, 3.6, 1.6], BK)
  k.sw.add(name); k.lit.add(name)
  if (name.includes('/')) k.lit.add(name.split('/')[0])
  if (!opt.fall) fr.ent('func_button', { target: name, spawnflags: '32' }, [fr.mk([-.4, 3.6, .4], [.4, 3.8, 1.2], B)])
  b([-3.1, -3.1, 1.6], [3.1, 3.1, 2.8], up)
  for (const p of [-3.1, 2]) for (const q of [-3.1, 2]) b([p, q, 2.8], [p + 1.1, q + 1.1, 10], G)
  b([-3.1, -3.1, 10], [3.1, 3.1, 11.2], up); b([-4, -4, 11.2], [4, 4, 12.2], up)
  o.push(mk_roof(c, 3.8, 1.9, z + 12.2, z + 14.8, up))
  disc(.95, 2.8, 6, BK); disc(.7, 14.8, 18, BK); disc(1.1, 18, 19.8, BK)

  for (const [p, q] of [[-.35, 0], [.35, 0], [0, .35], [0, -.35]]) b([p - .06, q - .06, 6.2], [p + .06, q + .06, 8.6], '~lite_o')
  disc(1.2, 19.8, 20.6, '~fluor2'); disc(1.8, 20.6, 22.8, '~fluor2'); disc(1.2, 22.8, 23.6, '~fluor2')

  for (const e of [-1, 1]) b([e * 2.4 - .12, -.12, 18.5], [e * 2.4 + .12, .12, 28.4], BK)
  b([-2.4, -.12, 18.2], [2.4, .12, 18.5], BK); b([-2.4, -.12, 28.4], [2.4, .12, 28.7], BK)
  for (const a of [90, 210, 330]) o.push(mk_bar(c, a, .3, 9.3, .25, z + 28.7, z + 28.95, BK))
  disc(.7, 28.95, 29.5, BK); disc(1.1, 29.5, 30.8, BK); disc(.7, 30.8, 31.3, BK)
  o.push(...mk_drum(c, 9.6, .3, z + 15.4, z + 30, '+0~shade', '+0~shadin', 'terrycl1_s'))

  if (opt.fall) {
    o.push(fr.mk([-3.6, -3.6, 0], [3.6, 3.6, 1.6], BK), fr.mk([-.4, -.4, 0], [.4, .4, .8], 'origin'))
    fr.ent('func_fall', { lit_by: name, targetname: name.replace('/', '_') + 'fall', fall: opt.fall[0].join(' '), tip: opt.fall[1].join(' '), state: opt.state || '' }, o)
  } else fr.ent('func_illusionary', { lit_by: name }, o)
  if (out || opt.at) {
    const id = name.replace('/', '_'), [ax, sg] = out ? [out[0][1] === 'x' ? 1 : 0, Math.sign(out[2] - fr.o[out[0][1] === 'x' ? 1 : 0])] : [fr.d[0] ? 1 : 0, Math.sign(opt.at[fr.d[0] ? 1 : 0] - fr.o[fr.d[0] ? 1 : 0])]
    const root = [x, y, z + .9]
    root[ax] += sg * 3.7
    if (out) k.outlet(...out, z - (opt.drop || 0), 1, 18, { targetname: id + '_out', ...opt.feed ? { needs: opt.feed } : {} })
    k.plug(root, id + '_cord', out ? { start: id + '_out' } : { at: opt.at.join(' ') }).needs(name, id + '_cord', opt.flick ? { flick: '1' } : {})
  }
  if (!opt.fall) fr.ent('func_illusionary', { rendermode: '1', renderamt: '50' }, [mk_disc(c, .9, z + 6, z + 9.6, 'glass1', 6)])

  const spot = (h, p, v) => fr.pt('light_spot', [0, 0, h], { _light: `255 222 176 ${Math.round(v * (k.dim || .85))}`, targetname: name, pitch: '' + p, _cone: '42', _cone2: '62' })
  spot(24, 90, br * .8); spot(20, -90, br * .8)
  k.light(fr.p(0, 0, 23), name, br * .55); k.light(fr.p(0, 5, 8), name, br * .12, '255 170 84')
}

export function basket(k, x, y, z, fill = 'wool1', r = 10, h = 17) {
  const G = 'seagras1', c = [x, y]
  k.dets.push(...mk_drum(c, r, 1, z, z + h, G, G, G), mk_disc(c, r - .9, z + .1, z + h - 3, { t: fill, a: 'null' }))
  k.soft([x - r * .62, y - r * .5, z + h - 3], [x + r * .5, y + r * .6, z + h + 1.5], fill, 1.5)
  for (const s of [-1, 1]) {
    const a = x + s * (r - .5)
    for (const q of [-3, 2]) k.det([a - .5, y + q, z + h], [a + .5, y + q + 1, z + h + 2], G)
    k.det([a - .5, y - 3, z + h + 2], [a + .5, y + 3, z + h + 3], G)
  }
  k.clip([x - r * .8, y - r * .8, z], [x + r * .8, y + r * .8, z + h])
}

export function bin(fr, w, d, h, fill = 'terrycl1_s') {
  const G = 'seagras1'
  fr.det([0, 0, 0], [1, d, h], G); fr.det([w - 1, 0, 0], [w, d, h], G); fr.det([1, 0, 0], [w - 1, 1, h], G); fr.det([1, d - 1, 0], [w - 1, d, h], G)
  fr.det([1, 1, 0], [w - 1, d - 1, h - 1.5], fill)
}

export function shelves(fr, w, h = 100, o = {}) {
  const D = 14, t = o.tex || LT, n = Math.round((h - 4) / 20), st = (h - 4) / n, bk = ['terrycl1_s', 'osb1', 'fibrgls1', 'swgang_l', 'paintwl1', 'cntrtop1']
  fr.det([0, 0, 0], [1.5, D, h], [t, { turn: 1 }]); fr.det([w - 1.5, 0, 0], [w, D, h], [t, { turn: 1 }]); fr.det([1.5, 0, h - 1.5], [w - 1.5, D, h], t); fr.det([1.5, 0, 0], [w - 1.5, .5, h - 1.5], t)
  let q = w * 7 + h
  const rn = m => (q = (q * 1103 + 12345) % 65521) % m
  for (let i = 0; i < n; i++) {
    const z = 3 + i * st
    fr.det([1.5, 0, i ? z : 0], [w - 1.5, D, z + 1.5], t)
    if (o.towels && !i) { const c = Math.floor((w - 5) / 20), g = (w - 3) / c; for (let x = 0; x < c; x++) bin(fr.at(1.5 + g * (x + .5) - 9, 1.5, z + 1.5), 18, 12, 11) }
    else if (o.towels) { for (let x = 4; x + 15 < w; x += 18) towels(fr.at(x, 1.5, z + 1.5), 14, 2 + rn(3)) }
    else for (let x = 2; x < w - 12;) {
      const c = 2 + rn(5) / 2, g = 9 + rn(6)
      if (rn(9) < 2) { x += 6 + rn(8); continue }
      fr.det([x, 2, z + 1.5], [x + c, 10 + rn(3), z + 1.5 + g], bk[rn(bk.length)]); x += c + .1
    }
  }
  fr.clip([0, 0, 0], [w, D, h])
}

export function tub(fr, water = 9) {
  const t = W
  fr.box([0, 0, 0], [84, 40, 5], t); fr.box([0, 0, 5], [84, 4, 26], t); fr.soft([0, 36, 5], [84, 40, 26], t, 1, 'ft bt').clip([0, 36, 5], [84, 40, 26]); fr.box([0, 4, 5], [5, 36, 26], t); fr.box([79, 4, 5], [84, 36, 26], t)
  if (water) fr.box([5, 4, 5], [79, 36, 5 + water], '!water')
  fr.det([39, 1, 26], [41, 3, 34], 'swgang_l'); fr.det([39, 3, 32], [41, 10, 34], 'swgang_l')
  for (const x of [33, 45]) fr.det([x, 1, 26], [x + 2, 3, 29], 'swgang_l')
}

export function toilet(fr) {
  fr.soft([-10, 0, 16], [10, 8, 34], W, 1, 'fl fr'); fr.soft([-11, 0, 34], [11, 9, 36], W, .8); fr.det([-5, 4, 0], [5, 22, 13], W)
  for (const [a, b] of [[[-8, 8], [-5, 28]], [[5, 8], [8, 28]], [[-5, 8], [5, 11]], [[-5, 25], [5, 28]]]) fr.det([...a, 13], [...b, 18], W)
  fr.det([-5, 11, 13], [5, 25, 14], W); fr.box([-5, 11, 14], [5, 25, 15.5], '!water')
  fr.det([-8, 8, 18], [8, 9.5, 34], W); fr.det([-8, 8, 30], [-6, 9, 31], 'swgang_l')
  fr.clip([-10, 0, 0], [10, 9, 36]); fr.clip([-8, 9, 0], [8, 28, 18])
}

export function vanity(fr, n, name, o = {}) {
  const w = n * 36
  for (let i = 0; i < n; i++) base_cab(fr.at(i * 36), n > 1 && i % 2 ? 'drawers' : 'sink')
  const st = o.stone || 'cntrtop1'
  counter(fr, 0, n === 1 ? w : 36, { stone: st, hole: [8, 28, 7, 20], water: 3 })
  for (let i = 1; i < n; i++) counter(fr.at(i * 36), 0, 36, { stone: st, ...(i % 2 ? {} : { hole: [8, 28, 7, 20], water: 3 }) })
  fr.det([3, 0, 50], [w - 3, 1, 92], { a: W, f: 'paintwl1' })
  fr.ent('func_illusionary', { rendermode: '2', renderamt: '110' }, [fr.mk([5, 0, 52], [w - 5, 1.3, 90], { a: 'null', f: 'glass1' })])
  fr.det([w / 2 - 16, 0, 96], [w / 2 + 16, 3, 102], 'swgang_l')
  fr.k.lit.add(name)
  fr.ent('func_wall', { lit_by: name }, [fr.mk([w / 2 - 14, 3, 97], [w / 2 + 14, 6, 101], '~fluor2')])
  fr.k.light(fr.p(w / 2, 14, 98), name, o.br || 90)
}

export function bench(fr, w, d = 18, t = LT) {
  fr.soft([0, 0, 16], [w, d, 19], t, .7)
  for (const x of [4, w - 8]) fr.det([x, 2, 0], [x + 4, d - 2, 16], W)
  if (w > 130) fr.det([w / 2 - 2, 2, 0], [w / 2 + 2, d - 2, 16], W)
  fr.clip([0, 0, 0], [w, d, 19])
}

export function fireplace(fr, h, name) {
  const g = 'granite1', b = (p, q, t = g) => fr.box(p, q, t)
  b([-64, 0, 0], [-30, 32, h]); b([30, 0, 0], [64, 32, h]); b([-30, 0, 48], [30, 32, h]); b([-30, 0, 0], [30, 4, 48], 'cntrtop1')
  fr.soft([-72, 0, 54], [72, 40, 60], WD, .9); b([-72, 32, 0], [72, 56, 6])
  for (const [x, y, z] of [[-18, 10, 0], [-18, 20, 0], [-14, 15, 5]]) fr.det([x, y, z], [x + 32, y + 6, z + 5], 'osb1')
  fr.k.lit.add(name)
  fr.ent('func_wall', { lit_by: name }, [fr.mk([-16, 16.5, 4.8], [16, 19.5, 5.2], '~lite_o'), fr.mk([-12, 8, 0], [12, 9, 9], '~lite_o'), fr.mk([-6, 8, 9], [8, 9, 15], '~lite_o')])
  fr.k.light(fr.p(0, 26, 22), name, 120, '255 140 50')
}

export const rug = (k, x0, y0, x1, y1, z, t = 'wool1') => k.soft([x0, y0, z], [x1, y1, z + 1], t, .45)

export function rug_strp(k, x0, y0, x1, y1, z) {
  const along_x = x1 - x0 > y1 - y0, w = along_x ? y1 - y0 : x1 - x0, pitch = 12, s = .25
  const n = Math.round((w / s / pitch - .39) / 2) * 2, st = w / (n + .39) / pitch
  const tx = turn => ['rugstrp1', { mid: 1, turn, s: [st, s] }], on = tx(along_x), end = tx(false), side = tx(true)
  return k.soft([x0, y0, z], [x1, y1, z + 1], along_x ? { t: on, px: end, nx: end, py: side, ny: side } : { t: on, py: end, ny: end, px: side, nx: side }, .45)
}

export function drapes(fr, w, z0, z1) {
  fr.det([-w / 2 - 26, 5, z1], [w / 2 + 26, 6.5, z1 + 1.5], 'swgang_l')
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (w / 2 + 2 + i * 4), o = i % 2 * 1.5
    fr.det([Math.min(x, x + s * 4), 4.5 - o + 1, z0], [Math.max(x, x + s * 4), 7.5 - o + 1, z1], 'tweed1')
  }
}

let blinds = 0
export function blind(fr, w, h, start = .35, cord = 0) {
  const n = 'blind' + ++blinds, s = fr.s, x = w / 2 - .5, kv = { start: '' + start, rail: n + '_rail', stack: '' + 7 * s, speed: '' + 55 * s }
  const bar = { a: ['blindtop', { s: .25 * s }] }
  fr.det([-x, -5.4, h - 4], [x, -1.2, h], { a: bar.a, f: ['blindtop', { s: [.25 * s, .25 * s], at: 1 }] })
  fr.ent('func_blind', cord ? { ...kv, targetname: n } : kv, [fr.mk([-x + .5, -4.2, 2], [x - .5, -2.6, h - 1], ['blind1', { s: .25 * s }])])
  fr.ent('func_illusionary', { targetname: n + '_rail' }, [fr.mk([-x + .25, -4.6, .5], [x - .25, -2.2, 2], bar)])
  if (!cord) return

  fr.ent('func_illusionary', {}, [fr.mk([x - 4, -1.2, h - 3], [x - 3.7, 4.6, h - 2.7], W), fr.mk([x - 4, 4.3, 3 - cord], [x - 3.7, 4.6, h - 3], W)])
  fr.ent('func_button', { target: n, wait: '.5' }, [fr.mk([x - 4.8, 3.7, -cord], [x - 2.9, 5.2, 3 - cord], W)])
}

export function stool(k, x, y, z, yaw = 0) { k.pt('prop_stool', [x, y, z + 2], { angle: '' + yaw }) }
export function chair(k, x, y, z, yaw = 0) { k.pt('prop_chair', [x, y, z + 2], { angle: '' + yaw }) }
