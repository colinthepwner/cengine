import { Kit, mk_box } from '../mapkit.js'
import * as F from '../furnish.js'

const k = new Kit({ message: 'CRUMBS', _minlight: '6' }), S = 8
const WD = 'woodflr1', WP = 'whtwood1', wd = ['woodflr1', { s: .375 * S / 2 }], PT = ['paintwl1', { s: 2 }], FL = ['certile1', { s: 1 }], OSB = 'osb1', CT = 336
const X = 3584, Y = 3072, Z = 1216, big = { base: 1, crown: 1, ts: S, w: PT, c: ['ceil1', { s: .4 * S }] }

k.pt('light_environment', [1800, 1500, 1000], { angles: '0 205 0', pitch: '-42', _light: '255 214 168 210', _diffuse_light: '170 188 222 130' })
k.pt('info_player_start', [640, 420, 40], { angle: '60' })

k.air([0, 0, 0], [X, Y, Z], { f: FL, ...big })

k.air([0, -1400, 0], [1800, -128, Z], { f: ['woodflr1', { s: 1.5 }], ...big })
k.door('y', -128, 0, 800, 0, { s: S, f: wd })

k.air([X + 128, 100, 300], [X + 900, 1900, 1200], { c: 'sky', w: 'sky', nx: PT, f: 'sky' })
k.window('x', X, X + 128, 1000, 1280, 352, 704, { s: S, in: 'nx' })

const SD = ['stud1', { s: .23 * S / 2 }], UP = ['stud1', { s: .23 * S / 2, turn: 1 }], GB = ['gypbak1', { s: 1 }]
const WL = { f: SD, c: SD, w: GB }
k.air([X + 48, 2150, 0], [X + 208, 3344, 560], WL)
k.air([2400, Y + 48, 0], [X + 208, 3376, 560], WL)
k.air([X, 2280, 0], [X + 48, 2344, 88], { f: OSB, w: OSB, c: OSB })
k.air([2716, Y, 352], [2780, Y + 48, 448], { f: OSB, w: OSB, c: OSB })

k.air([2336, 3392, 0], [2976, 3760, 144], { f: 'carpet2', base: 1, crown: 1 })
k.air([2992, 3392, 0], [3248, 3760, 144], { f: 'bathtl1_s', base: 1, crown: 1 })
k.door('y', 3376, 3392, 2600, 0, { f: WD }).door('x', 2976, 2992, 3600, 0, { f: 'bathtl1_s' })

const run = k.fr('ny', 160, Y, 0, S), ks = ['doors', 'drawers', 'doors', 'sink', 'doors', 'drawers', 'doors', 'drawers', 'doors']
F.pantry(run); F.pantry(run.at(36))
ks.forEach((t, i) => F.base_cab(run.at(72 + i * 36), t))
for (const i of [0, 1, 2, 4, 5, 7, 8]) F.wall_cab(run.at(72 + i * 36))
F.wall_cab(run.at(72 + 6 * 36), 'short')

F.counter(run, 72, 396, { hole: [186, 210, 6, 21], water: 6, splash: false })
for (const [x, y] of [[293, 3], [309, 3], [293, 14], [309, 14]]) { k.lit.add('stove'); run.ent('func_wall', { lit_by: 'stove' }, [run.mk([x, y, 42], [x + 10, y + 8, 42.4], '~lite_r')]) }
k.light(run.p(306, 13, 55), 'stove', 900, '255 70 30', { off: 1 })
k.sw_plate('ny', Y, run.p(250, 0, 0)[0], 0, ['big', 'under', 'stove'], S)
for (const x of [100, 372]) k.outlet('ny', Y, run.p(x, 0, 0)[0], 0, S, 50)

for (const i of [0, 1, 2, 4, 5, 7, 8]) { const q = run.at(72 + i * 36); q.ent('func_wall', { lit_by: 'under' }, [q.mk([4, 8, 63.4], [32, 11, 64], '~fluor2')]); k.light(q.p(18, 10, 58), 'under', 260) }

run.k.box([2708, Y - 6, 344], [2788, Y, 352], OSB)

const towel = (x, y, w, top) => {
  k.box([x, y - 12, 24], [x + w, y, top + 6], ['terrycl1', { s: .5 }]).box([x, y, top], [x + w, y + 70, top + 6], ['terrycl1', { s: .5 }])
  k.ent('func_ladder', {}, [mk_box([x, y - 16, 24], [x + w, y - 12, top + 10], 'null')])
}
towel(1080, Y - 26 * S, 128, CT)

const isl = k.fr('py', 2300, 1960, 0, S)
for (let i = 0; i < 4; i++) F.base_cab(isl.at(i * 36), i % 2 ? 'drawers' : 'doors', { back: 1 })
F.counter(isl, -2, 146, { y0: -6, splash: false })

k.box([1800, 2168, CT], [1864, 2868, CT + 8], wd)

F.table(k.fr('py', 1700, 900, 0, S), 110, 62, 36)
k.prism('y', [[1380, 288], [1380, 280], [1918, 328], [1918, 336]], 1500, 1564, wd)
const bk = ['terrycl1_s', 'swgang_l', 'paintwl1', 'osb1', 'cntrtop1', 'granite1']
for (let i = 0; i < 16; i++) {
  const x = 2180 + i * 7 % 22, y = 560 + i * 26
  k.box([x, y, i * 16], [x + 290, 1010, (i + 1) * 16], { a: 'paintwl1', nx: bk[i % 6], px: bk[i % 6], ny: bk[i % 6], t: bk[i % 6] })
}
k.box([2136, 930, 256], [2240, 1000, 272], wd)

k.box([1500, 1060, 288], [1780, 1300, 294], 'cabface1').box([1530, 1090, 294], [1750, 1270, 297], 'cabface1')
for (const [a, b] of [[[1900, 1100], [1910, 1230]], [[2020, 1100], [2030, 1230]], [[1910, 1100], [2020, 1110]], [[1910, 1220], [2020, 1230]]]) k.box([...a, 288], [...b, 420], 'cntrtop1')
k.box([1910, 1110, 288], [2020, 1220, 296], 'cntrtop1').box([1910, 1110, 296], [2020, 1220, 392], '!water')
k.box([1360, 950, 288], [1600, 1030, 300], wd).prism('x', [[1390, 300], [1500, 300], [1390, 372]], 960, 1020, 'swgang_l')

for (const [x, y, a] of [[1420, 700, 90], [1980, 700, 90], [1700, 1640, 270]]) {
  k.pt('prop_stool_big', [x, y, 4], { angle: '' + a })
  k.clip([x - 78, y - 78, 226], [x + 78, y + 78, 247])
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.clip([x + i * 62 - 9, y + j * 62 - 9, 0], [x + i * 62 + 9, y + j * 62 + 9, 226])
  const b = a === 90 ? -1 : 1
  k.clip([x - 78, y + b * 96 - 8, 247], [x + 78, y + b * 96 + 8, 380])
}

k.sw_plate('py', 0, 1180 + 40, 0, ['big', 'hall'], S); k.outlet('py', 0, 1700, 0, S).outlet('px', 0, 1700, 0, S)
k.box([1120, 24, 0], [1340, 220, 384], OSB)
k.prism('x', [[1340, 384], [1340, 372], [1960, 0], [1980, 0]], 60, 180, wd)
k.sw_plate('ny', -128, 1300, 0, ['hall'], S)

for (const [x, y] of [[1000, 900], [2600, 900], [1000, 2200], [2600, 2200]]) {
  k.box([x - 136, y - 136, Z - 24], [x + 136, y + 136, Z], 'cabface1').glow([x - 120, y - 120, Z - 32], [x + 120, y + 120, Z - 24], { a: ['~fluor2', { fit: 1 }], t: 'null' }, 'big')
  k.light([x, y, Z - 260], 'big', 6500)
}
k.box([764, -900, Z - 24], [1036, -628, Z], 'cabface1').glow([780, -884, Z - 32], [1020, -644, Z - 24], { a: ['~fluor2', { fit: 1 }], t: 'null' }, 'hall').light([900, -764, Z - 260], 'hall', 9000)

k.box([300, -1100, 0], [1500, -500, 8], ['wool1', { s: .28 * S }])
F.shelves(k.fr('py', 1750, -1400, 0, S), 190, 110)
F.sofa(k.fr('px', 0, -760, 0, S), 90)
k.outlet('nx', 1800, -700, 0, S)

for (const [x, y, s] of [[900, 1300, 22], [950, 1340, 14], [1020, 1290, 30], [1300, 1700, 18], [2500, 1500, 34], [2570, 1540, 20], [2900, 2500, 26], [3200, 2300, 20], [3350, 2250, 14], [700, 2300, 30], [1600, 500, 16], [2000, 420, 24]]) k.box([x, y, 0], [x + s, y + s * .8, s * .6], 'fibrgls1')
k.box([2850, 700, 0], [3250, 1050, 6], ['terrycl1_s', { s: .5 }])
k.prism('y', [[1500, 0], [1640, 0], [1500, 96]], 620, 720, 'swgang_l')

for (let x = 2464; x < X; x += 256) k.box([x, 3352, 0], [x + 24, 3376, 560], UP).box([x, 3352, 512], [x + 24, 3120, 536], UP)
for (let y = 2200; y < 3000; y += 256) k.box([X + 184, y, 0], [X + 208, y + 24, 560], UP)
k.stairs('nx', 2912, Y + 48, 3536, Y + 160, 0, 352, 30, { tread: OSB, riser: WD, side: OSB })
k.box([2560, Y + 48, 340], [2912, Y + 176, 352], { a: OSB, s: WD }).box([2560, Y + 48, 0], [2576, Y + 64, 340], WD).box([2560, Y + 160, 0], [2576, Y + 176, 340], WD)
k.rail(2560, Y + 172, 2912, Y + 176, 352); k.stair_rail('x', Y + 158, 3536, 0, 2912, 352, 30)
k.rail(2560, Y + 48, 2564, Y + 172, 352)
F.lamp_on(k.fr('nx', X + 170, 2420, 0), 'wall/1', 250, ['nx', X + 208, 2446]); F.lamp_on(k.fr('ny', 3500, 3340, 0), 'wall/2', 270, ['ny', 3376, 3528]); F.lamp_on(k.fr('ny', 2620, Y + 100, 352), 'wall/3', 230, ['py', Y + 48, 2646]); F.lamp_on(k.fr('ny', 2960, 3340, 0), 'wall/4', 230, ['ny', 3376, 2940])
k.sw_plate('px', X + 48, 2390, 0, 'wall').sw_plate('ny', 3376, 2520, 0, 'wall')
k.sw_plate('py', Y + 48, 2830, 352, 'wall')

k.vent('nx', X, 1000, 0, S)

k.vent('ny', 3760, 2600, 0)
k.lamp(2500, 3580, 144, 'den', { br: 210 }).lamp(2800, 3580, 144, 'den', { br: 210 }).can(3120, 3576, 144, 'den_wc', { br: 200 })
k.sw_plate('py', 3392, 2652, 0, 'den').sw_plate('px', 2992, 3552, 0, 'den_wc').outlet('py', 3392, 2800, 0).outlet('ny', 3760, 2620, 0)
F.bed(k.fr('px', 2336, 3660), 80); F.nightstand(k.fr('px', 2336, 3580), 'den/1', -27, null, ['item_flashlight', 'item_batteries']); F.rug(k, 2500, 3500, 2720, 3660, 0)
F.sofa(k.fr('ny', 2730, 3760), 110); F.basket(k, 2656, 3746, 0); F.shelves(k.fr('ny', 2810, 3760), 120, 100); F.pantry(k.fr('py', 2970, 3392)); F.pantry(k.fr('py', 2934, 3392))
F.table(k.fr('px', 2350, 3460), 60, 34, 38, { top: WP, leg: WP }); F.chair(k, 2410, 3460, 0, 180)
F.tub(k.fr('ny', 3140, 3760), 11); F.toilet(k.fr('nx', 3248, 3640)); F.vanity(k.fr('py', 3230, 3392), 3, 'den_wc', { br: 70 }); F.rug(k, 3060, 3640, 3130, 3700, 0, 'terrycl1_s')

k.pt('env_sound', [1800, 1500, 300], { roomtype: '2', radius: '2500' })
k.pt('ambient_generic', [600, 2900, 200], { message: 'hum', health: '2', radius: '1200' })
F.blind(k.fr('nx', X, 1000, 352, S), 160, 88, .3, 36)

k.save('maps/crumbs.map')
