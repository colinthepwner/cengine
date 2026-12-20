import { Kit, mk_box } from '../mapkit.js'
import * as F from '../furnish.js'

const k = new Kit({ message: 'OPEN HOUSE' })
k.bev = [1.5, 16]
const WD = 'woodflr1', WP = 'whtwood1', TL = 'certile1_s', BT = 'bathtl1_s', CP = 'carpet2', PT = 'paintwl1', CT = 'cntrtop1'
const trim = { base: 1, crown: 1 }, UP = 192

k.pt('light_environment', [-400, 0, 400], { angles: '0 205 0', pitch: '-48', _light: '255 214 168 190', _diffuse_light: '170 188 222 120' })
k.pt('info_player_start', [-520, 0, 40], { angle: '0' })

const sky3 = { c: 'sky', nx: 'sky', ny: 'sky', py: 'sky', px: PT, f: CT }
k.air([-768, -512, 0], [-16, 512, 448], sky3)
k.air([0, -144, 0], [256, 144, 160], { f: TL, ...trim })
k.air([272, -320, 0], [976, 320, 384], { f: WD, ...trim })
k.air([544, -112, 384], [832, 112, 448], { c: 'sky', w: 'cabface1' })
k.air([992, -320, 0], [1504, 96, 160], { f: TL, ...trim })
k.air([992, 112, 0], [1504, 320, 160], { f: WD, ...trim })
k.air([0, -480, 0], [256, -160, 160], { f: CP, ...trim })
k.air([0, 160, 0], [256, 352, 160], { f: BT, ...trim })
k.air([272, -560, 0], [592, -336, 160], { f: TL, ...trim })
k.air([608, -848, 0], [1200, -336, 352], { f: CT, c: 'osb2', w: 'osb2' })
k.air([672, -1440, 0], [1136, -864, 448], { c: 'sky', nx: 'sky', px: 'sky', ny: 'sky', py: PT, f: CT })
k.air([1520, -512, 0], [2480, 512, 448], { c: 'sky', px: 'sky', ny: 'sky', py: 'sky', nx: PT, f: TL })
k.air([1776, -224, -112], [2256, 224, 0], { f: BT, w: BT })

k.air([0, -480, UP], [256, -16, UP + 144], { f: CP, ...trim })
k.air([0, 0, UP], [256, 352, UP + 144], { f: CP, ...trim })
k.air([272, -560, UP], [592, -336, UP + 144], { f: BT, ...trim })
k.air([992, -320, UP], [1504, 64, UP + 144], { f: CP, ny: 'drkwood1', ...trim })
k.air([992, 80, UP], [1504, 320, UP + 144], { f: BT, ...trim })

const deck = { a: 'cabface1', t: CP, u: PT }
k.box([272, -320, 176], [432, 320, UP], deck).box([432, -320, 176], [976, -208, UP], deck)
k.rail(430, -208, 434, 206, UP).rail(430, -210, 976, -206, UP)
k.stairs('nx', 432, 208, 768, 320, 0, UP, 24, { tread: 'carpet2', riser: 'carpet2', roll: 1 }).stair_rail('x', 210, 768, 0, 432, UP, 24).wall_rail('x', 320, -1, 768, 0, 432, UP)

k.door('x', -16, 0, 0, 0, { pair: 1, f: TL })
k.hole('x', 256, 272, 0, 160, 0, 128)
k.door('y', -160, -144, 128, 0, { f: WD }).door('y', 144, 160, 128, 0, { f: BT, hinge: 'hi' })
k.door('y', -336, -320, 352, 0, { f: TL }).door('x', 592, 608, -440, 0, { f: CT })
k.hole('x', 976, 992, -96, 224, 0, 128).hole('y', 96, 112, 1248, 160, 0, 128)
k.door('x', 1504, 1520, -32, 0, { pair: 1, f: TL })
k.door('x', 256, 272, -160, UP, { f: CP }).door('x', 256, 272, 160, UP, { f: CP, hinge: 'hi' })
k.door('y', -336, -320, 352, UP, { f: BT }).door('x', 976, 992, -264, UP, { f: CP })
k.door('y', 64, 80, 1088, UP, { f: BT }).door('x', 1504, 1520, -128, UP, { f: TL })

k.window('x', -16, 0, -320, 144, 36, 92).window('x', -16, 0, 256, 56, 76, 52)
k.window('x', -16, 0, -248, 144, UP + 32, 88).window('x', -16, 0, 176, 144, UP + 32, 88)
k.window('x', 1504, 1520, -216, 144, 36, 92, { in: 'nx' }).window('x', 1504, 1520, 216, 144, 36, 92, { in: 'nx' })
k.window('x', 1504, 1520, -248, 96, UP + 32, 88, { in: 'nx' }).window('x', 1504, 1520, 0, 96, UP + 32, 88, { in: 'nx' })
k.window('x', 1504, 1520, 200, 144, UP + 76, 44, { in: 'nx' })

const fence = (x0, y0, x1, y1, h = 112) => {
  k.box([x0, y0, 0], [x1, y1, h], PT).clip([x0, y0, h], [x1, y1, 448])
  k.det([x0 - 2, y0 - 2, h], [x1 + 2, y1 + 2, h + 5], 'granite1')
}
fence(-704, -448, -692, 448); fence(-692, -448, -18, -436); fence(-692, 436, -18, 448)
fence(1522, -448, 2416, -436); fence(1522, 436, 2416, 448); fence(2404, -436, 2416, 436)
fence(736, -1376, 748, -866); fence(1060, -1376, 1072, -866); fence(748, -1376, 1060, -1364)

const sconce = (dir, x, y, z, name, br = 110) => {
  const fr = k.fr(dir, x, y, z)
  fr.det([-4, 0, -8], [4, 1.5, 10], 'swgang_l').det([-5, 1.5, 8], [5, 10, 10], 'swgang_l')
  fr.ent('func_wall', { lit_by: name }, [fr.mk([-4, 2, -4], [4, 9, 8], '~fluor2')])
  k.light(fr.p(0, 18, 2), name, br)
}

k.det([-692, -64, 0], [-112, 64, 1], TL)
k.box([-112, -128, 0], [-16, 128, 4], TL)
k.box([-120, -136, 144], [-16, 136, 158], 'cabface1')
for (const y of [-120, 104]) k.box([-112, y, 4], [-96, y + 16, 144], 'cabface1').det([-115, y - 3, 4], [-93, y + 19, 14], 'granite1').det([-115, y - 3, 134], [-93, y + 19, 144], 'cabface1')
sconce('nx', -16, -76, 80, 'porch'); sconce('nx', -16, 76, 80, 'porch')
for (const y of [-112, 112]) {
  k.box([-660, y > 0 ? 100 : -300, 0], [-180, y > 0 ? 300 : -100, 18], { a: 'granite1', t: 'fibrgls2' })
}
F.bench(k.fr('px', -690, 330), 96, 18, WP); F.bench(k.fr('px', -690, -426), 96, 18, WP)

k.lamp(128, 0, 160, 'foyer', { w: 32, br: 260 })
k.sw_plate('px', 0, -82, 0, ['porch', 'foyer'])
k.outlet('py', -144, 220, 0).outlet('ny', 144, 220, 0)
F.table(k.fr('py', 40, -142), 60, 18, 34, { top: WP, leg: WP }); F.lamp_on(k.fr('py', 40, -131, 34), 'foyer/1', 60, ['py', -144, 80], { drop: 34 })
F.shelves(k.fr('ny', 12, 144), 64, 84)
F.rug_strp(k, 40, -48, 220, 48, 0)

k.pendant(600, 190, 384, 120, 'great', { w: 40, br: 480 }).pendant(776, 190, 384, 120, 'great', { w: 40, br: 480 })
for (const y of [-240, -120, 0, 120]) k.can(352, y, 176, 'great', { br: 150 })
for (const x of [544, 704, 864]) k.can(x, -264, 176, 'great', { br: 150 })
for (const y of [-200, 20, 240]) k.lamp(352, y, 384, 'gallery', { br: 330 })
k.lamp(800, -264, 384, 'gallery', { br: 330 })
k.sw_plate('px', 272, -98, 0, ['foyer', 'great', 'gallery']).sw_plate('px', 272, -206, UP, ['great', 'gallery']).sw_plate('px', 272, 206, UP, 'gallery')
k.sw_plate('nx', 976, 32, 0, ['great', 'fire']).sw_plate('nx', 976, -216, UP, ['gallery', 'great'])
F.fireplace(k.fr('ny', 872, 320), 384, 'fire')
F.rug_strp(k, 620, 0, 968 - 60, 190, 0)
F.sofa(k.fr('py', 800, 0), 144, { tex: 'tweed1' }); F.sofa(k.fr('px', 560, 120), 84, { tex: 'tweed1' })
F.table(k.fr('py', 800, 78), 72, 34, 18); F.basket(k, 889, 18, 1)
F.shelves(k.fr('py', 900, -320), 144, 120); F.shelves(k.fr('py', 744, -320), 144, 120)
k.outlet('py', -320, 480, 0).outlet('nx', 976, 150, 0).outlet('px', 272, 200, 0).outlet('px', 272, -20, UP).outlet('py', -320, 620, UP)
F.bench(k.fr('py', 640, -320, UP), 96, 18, WP)

{
  const r = k.fr('py', 1464, -320), ks = ['doors', 'drawers', 'doors', 'sink', 'doors', 'drawers', 'stove', 'drawers', 'doors', 'doors']
  F.pantry(r); F.pantry(r.at(36))
  ks.forEach((t, i) => {
    F.base_cab(r.at(72 + i * 36), t, { loot: { 1: ['item_flashlight'], 5: [null, 'item_batteries'] }[i] })
    if (t === 'stove') F.wall_cab(r.at(72 + i * 36), 'short')
    else if (t !== 'sink') F.wall_cab(r.at(72 + i * 36))
  })
  F.counter(r, 72, 432, { hole: [186, 210, 6, 21] })
  for (const [x, y] of [[293, 4], [309, 4], [293, 14], [309, 14]]) k.lit.add('stove'), r.ent('func_wall', { lit_by: 'stove' }, [r.mk([x, y, 42], [x + 10, y + 8, 42.6], '~lite_r')])
  k.light(r.p(306, 14, 52), 'stove', 24, '255 70 30', { off: 1 })
  k.sw_plate('py', -319, 1464 - 278, 0, 'stove')
  for (const x of [110, 240, 350, 410]) k.outlet('py', -320, 1464 - x, 0, 1, 50)
  const i = k.fr('ny', 1104, -164)
  for (let q = 0; q < 8; q++) F.base_cab(i.at(q * 36), q % 3 === 1 ? 'drawers' : 'doors', { back: 1 })
  F.counter(i, -2, 290, { y0: -15, splash: false })
  i.clip([-2, -15, 38], [290, 0, 42])
  for (const x of [1140, 1212, 1284, 1356]) F.stool(k, x, -132, 0, 270)
  k.pendant(1176, -170, 160, 64, 'island', { w: 14, br: 110 }).pendant(1320, -170, 160, 64, 'island', { w: 14, br: 110 })
  for (const x of [1080, 1248, 1416]) k.can(x, -20, 160, 'kitchen', { br: 200 }).can(x, -256, 160, 'kitchen', { br: 190 })
}
k.sw_plate('px', 992, 36, 0, ['kitchen', 'island']).sw_plate('nx', 1504, 46, 0, ['patio', 'kitchen', 'pool']).outlet('ny', 96, 1060, 0)

F.table(k.fr('py', 1248, 180), 176, 64, 42)
for (const x of [1192, 1248, 1304]) { F.chair(k, x, 166, 0, 90); F.chair(k, x, 258, 0, 270) }
F.chair(k, 1144, 212, 0, 0); F.chair(k, 1352, 212, 0, 180)
k.pendant(1200, 212, 160, 60, 'dining', { w: 18, br: 130 }).pendant(1296, 212, 160, 60, 'dining', { w: 18, br: 130 })
F.shelves(k.fr('ny', 1010, 320), 108, 100); F.drapes(k.fr('nx', 1504, 216), 144, 4, 138)
k.sw_plate('py', 112, 1148, 0, 'dining').outlet('ny', 320, 1400, 0).outlet('px', 992, 160, 0)

k.lamp(128, -320, 160, 'study', { br: 230 })
F.table(k.fr('px', 22, -320), 112, 42, 38); F.chair(k, 88, -320, 0, 180); F.lamp_on(k.fr('px', 44, -280, 38), 'study/1', 60, ['px', 0, -236], { drop: 38 })
F.shelves(k.fr('py', 252, -480), 120, 128); F.shelves(k.fr('py', 126, -480), 120, 128)
F.sofa(k.fr('nx', 256, -330), 90); F.drapes(k.fr('px', 0, -320), 144, 4, 138)
k.sw_plate('ny', -160, 180, 0, 'study').outlet('ny', -160, 50, 0).outlet('nx', 256, -210, 0)

F.vanity(k.fr('ny', 40, 352), 2, 'powder'); F.toilet(k.fr('nx', 256, 290))
k.can(70, 256, 160, 'powder', { br: 130 }).can(186, 256, 160, 'powder', { br: 130 }).sw_plate('py', 160, 180, 0, 'powder').outlet('ny', 352, 126, 0, 1, 50)
F.rug(k, 46, 278, 106, 314, 0, 'terrycl1_s')

{
  const r = k.fr('py', 584, -560)
  for (let i = 0; i < 8; i++) { F.base_cab(r.at(i * 36), ['doors', 'doors', 'sink', 'drawers'][i % 4]); F.wall_cab(r.at(i * 36)) }
  F.counter(r, 0, 288, { stone: CT, hole: [80, 100, 6, 21], water: 5 })
  F.towels(r.at(150, 6, 42), 14, 4); F.towels(r.at(168, 6, 42), 14, 2)
  F.basket(k, 284, -520, 0, 'terrycl1_s')
  F.shelves(k.fr('px', 272, -500), 144, 108, { towels: 1, tex: 'cabface1' })
  k.lamp(440, -440, 160, 'laundry', { cold: 1, w: 16, l: 48, br: 260 }).sw_plate('ny', -336, 404, 0, 'laundry').sw_plate('nx', 592, -390, 0, 'laundry').outlet('py', -560, 540, 0, 1, 50).outlet('ny', -336, 540, 0)
}

{
  const bay = (dir, x, y, n, z0, z1) => {
    const fr = k.fr(dir, x, y)
    for (let i = 0; i <= n; i++) fr.det([i * 32 - 2, 0, z0], [i * 32 + 2, 6, z1], ['stud1', { turn: 1 }])
    for (let i = 0; i < n; i++) if ((i * 7 + n) % 5) fr.det([i * 32 + 2, 0, z0 + 4], [i * 32 + 30, 4, z1 - 4], 'fibrgls2')
    fr.det([-2, 0, z0], [n * 32 + 2, 6.5, z0 + 4], 'stud1'); fr.det([-2, 0, z1 - 4], [n * 32 + 2, 6.5, z1], 'stud1')
    fr.clip([-2, 0, z0], [n * 32 + 2, 6, z1])
  }
  bay('ny', 612, -336, 18, 0, 350); bay('nx', 1200, -842, 5, UP, 350); bay('px', 608, -842, 5, UP, 350); bay('py', 1196, -848, 18, UP, 350)
  k.box([608, -848, 176], [1200, -640, UP], { a: 'osb2', s: WD })
  for (let x = 624; x < 1200; x += 48) k.det([x, -846, 168], [x + 4, -642, 176], 'stud1')
  k.box([892, -656, 0], [908, -640, 168], ['stud1', { turn: 1 }])
  k.stairs('ny', 1104, -640, 1198, -376, 0, UP, 24, { tread: 'osb2', riser: WD, side: 'osb2' }).stair_rail('y', 1102, -376, 0, -640, UP, 24)
  k.rail(608, -642, 1102, -638, UP)

  const pan = ['door1', { px: [12, 12, 57, 46] }], brs = []
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) brs.push(mk_box([792 + i * 37.5, -858, j * 31], [829.5 + i * 37.5, -854, j * 31 + 31], { a: 'cabface1', ny: pan, py: pan }))
  k.hole('y', -864, -848, 904.5, 225, 0, 124, { f: CT })
  k.ent('func_door', { targetname: 'roller', angle: '-1', speed: '55', wait: '-1', lip: '4', dmg: '0' }, brs)
  const btn = k.fr('py', 1040, -848, 56)
  k.plate(btn, [{ target: 'roller', wait: '2.5' }])

  k.utility('px', 608, -530, 80, 4, 172, 0).breakers('px', 608, -530, 0, ['brk_kit', 'brk_great', 'brk_gar', 'brk_bed'])
  for (const [l, b] of [['kitchen', 'brk_kit'], ['great', 'brk_great'], ['garage', 'brk_gar'], ['loft', 'brk_gar'], ['master', 'brk_bed']]) k.needs(l, b)

  F.table(k.fr('px', 616, -690), 120, 34, 40, { top: 'osb2', leg: WD })
  for (const [x, y, s, z] of [[640, -820, 44, 0], [690, -816, 36, 0], [646, -812, 32, 44], [640, -824, 40, UP], [700, -820, 48, UP], [1120, -810, 44, UP]]) k.box([x, y, z], [x + s, y + s, z + s], 'osb2')
  for (let i = 0; i < 5; i++) k.box([800, -830, UP + i * 7], [920 - i * 2, -780, UP + 7 + i * 7], 'fibrgls2')
  for (const x of [760, 980]) k.lamp(x, -740, 168, 'garage', { cold: 1, w: 12, l: 64, br: 170 }).lamp(x, -470, 352, 'garage', { cold: 1, w: 16, l: 80, br: 620 }).lamp(x, -740, 352, 'loft', { cold: 1, w: 12, l: 48, br: 190 })
  k.sw_plate('px', 608, -392, 0, 'garage').sw_plate('nx', 1104, -700, 0, 'garage').outlet('px', 608, -690, 0, 1, 50)
  k.box([1104, -712, 0], [1112, -688, 72], WD)
  k.det([1102, -700 - 12, 72], [1114, -688, 75], WD)
  k.box([892 - 4, -644 + 4, 50], [912, -636, 64], WD)
  k.sw_plate('py', -636, 900, 0, 'loft').sw_plate('ny', -342.5, 1100, UP - UP, 'garage')
}

{
  const z = UP
  k.lamp(128, -240, z + 144, 'bed_a', { br: 240 }).sw_plate('nx', 256, -112, z, 'bed_a').sw_plate('py', -480, 46, z, 'bed_a')
  F.bed(k.fr('py', 110, -480, z), 80); F.nightstand(k.fr('py', 184, -480, z), 'bed_a/1', -27); F.nightstand(k.fr('py', 24, -480, z), 'bed_a/2', -31, null, ['item_batteries'])
  F.pantry(k.fr('ny', 20, -16, z), { towels: 1 }); F.pantry(k.fr('ny', 56, -16, z)); F.pantry(k.fr('ny', 92, -16, z))
  F.drapes(k.fr('px', 0, -248, z), 144, 4, 132); F.rug(k, 60, -372, 220, -160, z); k.outlet('nx', 256, -300, z)
}

{
  const z = UP
  k.lamp(128, 176, z + 144, 'bed_b', { br: 220 }).sw_plate('nx', 256, 112, z, 'bed_b')
  F.bed(k.fr('ny', 60, 352, z), 48); F.bed(k.fr('ny', 196, 352, z), 48, { bare: 1 }); F.nightstand(k.fr('ny', 128, 352, z), 'bed_b/1', 30, null, [null, 'item_batteries'])
  F.shelves(k.fr('py', 150, 0, z), 140, 64, { tex: WP }); F.table(k.fr('nx', 256, 50, z), 70, 32, 38, { top: WP, leg: WP }); F.chair(k, 206, 50, z, 0)
  F.drapes(k.fr('px', 0, 176, z), 144, 4, 132); F.rug(k, 70, 90, 200, 230, z); k.outlet('px', 0, 290, z)
}

{
  const z = UP
  F.vanity(k.fr('py', 576, -560, z), 3, 'bath_up'); F.tub(k.fr('px', 272, -470, z), 11); F.toilet(k.fr('py', 400, -560, z))
  k.can(352, -440, z + 144, 'bath_up', { br: 140 }).can(512, -440, z + 144, 'bath_up', { br: 140 }).sw_plate('ny', -336, 404, z, 'bath_up').outlet('py', -560, 500, z, 1, 50)
  F.shelves(k.fr('nx', 592, -350, z), 100, 90, { towels: 1, tex: 'cabface1' }); F.rug(k, 316, -456, 360, -396, z, 'terrycl1_s')
  k.det([272, -474, z], [314, -470, z + 100], BT); k.clip([272, -474, z], [314, -470, z + 100])
}

{
  const z = UP
  k.lamp(1150, -120, z + 144, 'master', { br: 210 }).lamp(1370, -120, z + 144, 'master', { br: 210 })
  F.bed(k.fr('py', 1250, -320, z), 100, { pad: 1 }); F.nightstand(k.fr('py', 1336, -320, z), 'master/1', -27, null, ['item_batteries']); F.nightstand(k.fr('py', 1164, -320, z), 'master/2')
  for (let i = 0; i < 8; i++) F.pantry(k.fr('ny', 1160 + i * 36, 64, z), { towels: i % 3 === 1 })
  k.sw_plate('px', 992, -216, z, 'master').sw_plate('nx', 1504, -80, z, ['master', 'patio', 'pool']).sw_plate('py', -320, 1376, z, 'master')
  F.sofa(k.fr('px', 992, -90, z), 90); F.basket(k, 1006, -29, z, 'blanket1'); F.rug(k, 1130, -250, 1390, -90, z); k.outlet('px', 992, 20, z)
  F.drapes(k.fr('nx', 1504, -248, z), 96, 4, 132); F.drapes(k.fr('nx', 1504, 0, z), 96, 4, 132)
}

{
  const z = UP
  F.vanity(k.fr('ny', 1020, 320, z), 5, 'bath_m', { stone: 'granite1', br: 130 }); F.toilet(k.fr('px', 992, 200, z))
  k.box([1330, 200, z], [1504, 320, z + 8], BT); F.tub(k.fr('ny', 1390, 300, z + 8), 13); F.basket(k, 1316, 306, z, 'terrycl1_s')
  for (const x of [1070, 1190, 1310, 1430]) k.can(x, 200, z + 144, 'bath_m', { br: 150 })
  k.sw_plate('py', 80, 1140, z, 'bath_m').outlet('ny', 320, 1090, z, 1, 50)
  F.shelves(k.fr('py', 1496, 80, z), 130, 100, { towels: 1, tex: 'cabface1' }); F.rug(k, 1060, 240, 1200, 284, z, 'terrycl1_s')
}

for (const [d, w, c, z = 0] of [
  ['py', -144, 200], ['nx', 976, 100], ['py', -320, 560], ['nx', 1504, -216], ['ny', 96, 1400], ['nx', 1504, 216], ['ny', -160, 70], ['px', 0, 256], ['ny', -336, 480],
  ['px', 0, -248, UP], ['px', 0, 176, UP], ['ny', -336, 480, UP], ['nx', 1504, -248, UP], ['nx', 1504, 0, UP], ['py', 80, 1220, UP], ['px', 272, 40, UP]
]) k.vent(d, w, c, z)

k.box([1520, -336, 176], [1696, 64, UP], { a: 'cabface1', t: TL })
k.rail(1692, -336, 1696, 64, UP); k.rail(1520, -336, 1692, -332, UP); k.rail(1520, 60, 1692, 64, UP)
for (const y of [-332, 48]) k.box([1680, y, 0], [1692, y + 12, 176], 'cabface1')
sconce('px', 1520, -300, 88, 'patio'); sconce('px', 1520, 72, 88, 'patio'); sconce('px', 1520, 340, 88, 'patio'); sconce('px', 1520, -60, UP + 80, 'patio')
F.bench(k.fr('py', 1640, -316, UP), 96)

k.stairs('nx', 1776, -224, 1888, 224, -112, -16, 8, { tread: BT, riser: BT, side: BT })
k.box([1776, -224, -112], [2256, 224, -14], '!water')
for (const [a, b] of [[[1760, -240], [2272, -224]], [[1760, 224], [2272, 240]], [[1760, -224], [1776, 224]], [[2256, -224], [2272, 224]]]) k.det([...a, 0], [...b, 1.5], 'granite1')
for (const y of [-120, 0, 120]) k.glow([2254, y - 8, -70], [2256, y + 8, -54], '~fluor1', 'pool').light([2236, y, -62], 'pool', 200, '120 210 255')
for (const x of [1960, 2110]) for (const s of [-1, 1]) k.light([x, s * 200, -62], 'pool', 130, '120 210 255')

k.box([2272, -14, 0], [2330, 14, 20], 'granite1').box([2196, -10, 20], [2336, 10, 23], { a: 'cabface1', t: 'terrycl1_s' })

for (const x of [1860, 1960, 2060]) {
  const fr = k.fr('ny', x, 420)
  F.bench(fr.at(0, 10), 34, 84); fr.det([2, 12, 19], [32, 92, 22], 'terrycl1_s').det([2, 12, 22], [32, 20, 40], 'terrycl1_s')
}

for (const x of [2100, 2380]) for (const y of [-424, -270]) k.box([x, y, 0], [x + 10, y + 10, 130], 'cabface1')
for (const y of [-426, -272]) k.box([2084, y, 130], [2402, y + 14, 138], WD)
for (let x = 2092; x < 2400; x += 24) k.det([x, -434, 138], [x + 5, -256, 145], WD)
{
  const b = k.fr('py', 2370, -380)
  for (let i = 0; i < 7; i++) F.base_cab(b.at(i * 36), i % 2 ? 'drawers' : 'doors', { back: 1 })
  F.counter(b, -2, 254, { splash: false, y0: -2, d: 40 }); b.clip([-2, 24, 38], [254, 40, 42])
  for (const x of [2160, 2230, 2300]) F.stool(k, x, -322, 0, 270)
}
k.pt('ambient_generic', [2000, 0, 60], { message: 'wind', health: '2', radius: '900' }).pt('ambient_generic', [-400, 0, 60], { message: 'wind', health: '2', radius: '700' })
k.pt('env_sound', [600, 0, 100], { roomtype: '2', radius: '400' })

for (const [dir, x, y, z, w, h, st] of [
  ['px', 0, -320, 36, 144, 92, .3], ['px', 0, 256, 76, 56, 52, .6], ['px', 0, -248, UP + 32, 144, 88, .45], ['px', 0, 176, UP + 32, 144, 88, .2],
  ['nx', 1504, -216, 36, 144, 92, .25], ['nx', 1504, 216, 36, 144, 92, .35], ['nx', 1504, -248, UP + 32, 96, 88, .3], ['nx', 1504, 0, UP + 32, 96, 88, .5],
  ['nx', 1504, 200, UP + 76, 144, 44, .4]]) F.blind(k.fr(dir, x, y, z), w, h, st)

k.save('maps/openhouse.map')
