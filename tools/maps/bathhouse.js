import { Kit, mk_box } from '../mapkit.js'
import * as F from '../furnish.js'

const k = new Kit({ message: 'THE BATHS', _minlight: '6' })
const WD = 'woodflr1', WP = 'whtwood1', TL = 'certile1_s', BT = 'bathtl1_s', GR = 'granite1_s', PT = 'paintwl1'
const WARM = '255 206 150', COLD = '214 234 255', AQUA = '110 205 255', trim = { base: 1, crown: 1 }

k.pt('light_environment', [1100, 0, 400], { angles: '0 205 0', pitch: '-48', _light: '255 214 168 190', _diffuse_light: '170 188 222 130' })
k.pt('info_player_start', [60, 0, 40], { angle: '0' })

k.air([0, -256, 0], [448, 256, 208], { f: 'drkwood1', ...trim })
k.air([0, 272, 0], [448, 736, 160], { f: BT, w: BT, crown: 1 })
k.air([0, -736, 0], [448, -272, 160], { f: BT, w: BT, crown: 1 })
k.air([464, -640, 0], [1936, 640, 432], { f: BT, w: BT })

k.air([464, 656, 0], [848, 912, 160], { f: BT, w: BT })
k.air([464, -912, 0], [848, -656, 160], { f: BT, w: BT })

for (const x of [736, 1120, 1504]) k.air([x, -176, 432], [x + 256, 176, 528], { c: 'sky', w: 'cabface1' })

k.air([736, -256, -64], [1120, 256, 0], { f: BT, w: BT })
k.air([1120, -256, -176], [1696, 256, 0], { f: BT, w: BT })
k.box([1120, -256, -176], [1136, 256, -64], BT)

k.air([1952, -448, 0], [2656, 448, 224], { f: GR, w: GR, c: GR })
k.air([2080, -288, -144], [2528, 288, 0], { f: GR, w: GR })
k.air([1696, -56, -160], [2080, 56, -56], { f: BT, w: BT, c: BT })

k.air([2272, 288, -144], [2400, 560, -40], { f: GR, w: GR, c: GR })
k.air([2176, 560, -144], [2496, 816, 48], { f: GR, w: GR, c: GR })

k.air([896, 656, 0], [1232, 944, 144], { f: WD, w: WD, c: WD })
k.air([1312, 656, 0], [1888, 1008, 208], { f: BT, w: BT })
k.air([1424, 752, -96], [1776, 912, 0], { f: BT, w: BT })

k.air([896, -1600, 0], [2016, -656, 432], { c: 'sky', nx: 'sky', px: 'sky', ny: 'sky', py: PT, f: TL })
k.air([1120, -1360, -80], [1792, -1040, 0], { f: BT, w: BT })

k.door('x', 448, 464, 0, 0, { pair: 1, f: BT })
k.door('y', 256, 272, 128, 0, { f: BT }).door('y', -272, -256, 128, 0, { f: BT })
k.hole('x', 448, 464, 784 - 88, 64, 0, 120, { f: BT }).hole('x', 448, 464, -696, 64, 0, 120, { f: BT })
k.hole('y', 640, 656, 768, 96, 0, 128, { f: BT }).hole('y', -656, -640, 768, 96, 0, 128, { f: BT })
k.door('y', 640, 656, 1064, 0, { f: WD }).hole('y', 640, 656, 1600, 192, 0, 144, { f: BT })
k.door('y', -656, -640, 1248, 0, { pair: 1, f: TL }).door('y', -656, -640, 1664, 0, { pair: 1, f: TL })
for (const y of [-352, 352]) k.hole('x', 1936, 1952, y, 128, 0, 144, { f: GR })
k.window('y', -656, -640, 1456, 192, 36, 120).window('y', -656, -640, 1040, 160, 36, 120).window('y', -656, -640, 1848, 112, 36, 120)

k.air([-336, -320, 0], [-16, 320, 320], { c: 'sky', nx: 'sky', ny: 'sky', py: 'sky', px: PT, f: 'cntrtop1' })
k.box([-272, -256, 0], [-260, 256, 88], PT)
k.box([-272, -268, 0], [-16, -256, 88], PT).box([-272, 256, 0], [-16, 268, 88], PT)
k.window('x', -16, 0, -152, 144, 40, 108).window('x', -16, 0, 152, 144, 40, 108)
k.door('x', -16, 0, 0, 0, { pair: 1, f: TL })

const sconce = (dir, x, y, z, name, br = 130, c = WARM) => {
  const fr = k.fr(dir, x, y, z)
  fr.det([-5, 0, -10], [5, 1.5, 12], 'swgang_l')
  fr.ent('func_wall', { lit_by: name }, [fr.mk([-4, 1.5, -8], [4, 7, 10], '~fluor2')])
  k.light(fr.p(0, 20, 2), name, br, c)
}

for (const x of [112, 336]) for (const y of [-128, 128]) k.pendant(x, y, 208, 64, 'lobby', { w: 24, br: 210 })
{
  const d = k.fr('nx', 300, 224)
  for (let i = 0; i < 6; i++) F.base_cab(d.at(i * 36), i % 2 ? 'drawers' : 'doors', { back: 1, loot: { 1: ['item_flashlight'], 3: [null, 'item_batteries'], 4: ['item_batteries'] }[i] })
  F.counter(d, -2, 218, { y0: -14, d: 27, splash: false }); d.clip([-2, -14, 38], [218, 0, 42])
}
F.stool(k, 336, 90, 0, 180); F.stool(k, 336, 160, 0, 180)
F.shelves(k.fr('ny', 250, 256), 190, 120, { towels: 1 })
F.sofa(k.fr('py', 320, -256), 130, { tex: 'tweed1' }); F.basket(k, 402, -241, 0, 'terrycl1_s'); F.table(k.fr('py', 320, -196), 60, 30, 18, { top: WP, leg: WP }); F.rug_strp(k, 230, -226, 410, -130, 0)
F.shelves(k.fr('ny', 168, 256), 78, 120)
k.sw_plate('nx', 448, 76, 0, ['lobby', 'hall']).sw_plate('px', 0, 98, 0, 'lobby').outlet('nx', 448, -160, 0).outlet('py', -256, 210, 0)

k.vent('px', 0, 152, 0).vent('px', 0, -152, 0).vent('py', 272, 110, 0).vent('ny', -272, 260, 0)

for (const s of [1, -1]) {
  const nm = s > 0 ? 'change_n' : 'change_s', Y = y => y * s, wl = s > 0 ? 'ny' : 'py', nr = s > 0 ? 'py' : 'ny'
  for (let i = 0; i < 9; i++) F.pantry(k.fr(wl, s > 0 ? 24 + i * 36 : 24 + (i + 1) * 36, Y(736)), { towels: i % 3 === 0 })
  for (let i = 0; i < 6; i++) F.pantry(k.fr('px', 0, (s > 0 ? 440 : -656) + i * 36), { towels: i === 2 })
  F.bench(k.fr(wl, s > 0 ? 112 : 320, Y(610)), 208, 20)
  F.vanity(k.fr('nx', 448, s > 0 ? 560 : -380), 5, nm, { br: 70 })
  for (const x of [128, 320]) k.lamp(x, Y(440), 160, nm, { cold: 1, w: 16, l: 64, br: 190 })
  k.lamp(224, Y(640), 160, nm, { cold: 1, w: 64, l: 16, br: 190 })
  k.sw_plate(nr, Y(272), 180, 0, nm).outlet(nr, Y(272), 330, 0)

  const sn = s > 0 ? 'shower_n' : 'shower_s'
  for (let i = 0; i < 4; i++) {
    const x = 512 + i * 72
    if (i) k.box([x - 2, Y(912), 0], [x + 2, Y(846), 96], { a: BT, t: 'cabface1' })
    k.det([x + 34, Y(908), 84], [x + 38, Y(912), 88], 'swgang_l').det([x + 34, Y(892), 92], [x + 38, Y(912), 95], 'swgang_l').det([x + 30, Y(886), 89], [x + 42, Y(898), 92], 'swgang_l')
    k.det([x + 30, Y(910), 44], [x + 42, Y(912), 50], 'swgang_l')
  }
  k.lamp(570, Y(790), 160, sn, { cold: 1, w: 48, l: 16, br: 190 }).lamp(740, Y(790), 160, sn, { cold: 1, w: 48, l: 16, br: 190 })
  k.sw_plate('px', 464, Y(760), 0, sn).sw_plate(s > 0 ? 'py' : 'ny', Y(656), 700, 0, sn)
  F.bench(k.fr('nx', 848, s > 0 ? 836 : -700), 130, 16)
}

for (const s of [1, -1]) {
  const Y = y => y * s
  k.box([464, Y(640), 192], [1936, Y(480), 208], { a: 'cabface1', t: BT, u: PT })
  for (let i = 0; i < 6; i++) {
    const x = 592 + i * 240
    k.box([x, Y(480), 0], [x + 32, Y(512), 192], BT)
    k.det([x - 4, Y(476), 0], [x + 36, Y(516), 10], 'granite1').det([x - 4, Y(476), 180], [x + 36, Y(516), 192], 'cabface1')
    k.box([x, Y(480), 208], [x + 32, Y(512), 432], BT)
    k.det([x - 4, Y(476), 416], [x + 36, Y(516), 432], 'cabface1')
    if (i < 5) k.can(x + 136, Y(560), 192, 'hall', { br: 210 }).lamp(x + 136, Y(560), 432, 'gallery', { br: 330, w: 28 })
  }
}
k.box([464, -480, 192], [576, 480, 208], { a: 'cabface1', t: BT, u: PT })
for (const y of [-160, 144]) k.box([544, y, 0], [560, y + 16, 192], BT)

const STP = { tread: BT, riser: 'cabface1', side: BT }
for (const s of [1, -1]) {
  const a = s > 0 ? 400 : -478, b = s > 0 ? 478 : -400, at = y => [y * s - 2, y * s + 2]
  k.stairs('px', 1384, a, 1696, b, 0, 208, 26, STP)
  k.box([1696, s > 0 ? 400 : -480, 192], [1808, s > 0 ? 480 : -400, 208], { a: 'cabface1', t: BT, u: PT })
  k.rail(576, at(480)[0], 1696, at(480)[1], 208).rail(1808, at(480)[0], 1936, at(480)[1], 208)
  k.rail(1696, at(402)[0], 1808, at(402)[1], 208).rail(1804, s > 0 ? 404 : -478, 1808, s > 0 ? 478 : -404, 208)
  k.stair_rail('x', 402 * s, 1384, 0, 1696, 208, 26)
}
k.rail(572, -478, 576, 478, 208)
for (const y of [-300, 300]) F.bench(k.fr('px', 464, y - 60, 208), 120, 18, WP)
k.sw_plate('nx', 1936, -250, 0, ['hall', 'gallery', 'pool']).sw_plate('nx', 1936, 250, 0, ['hall', 'gallery', 'pool'])
k.sw_plate('px', 464, 78, 0, ['hall', 'gallery', 'pool']).sw_plate('px', 464, -560, 208, ['hall', 'gallery'])
for (const y of [-200, 200]) k.outlet('px', 464, y, 0).outlet('nx', 1936, y, 0)
for (const y of [-90, 90]) sconce('nx', 1936, y, 110, 'hall', 240)

F.fireplace(k.fr('nx', 1936, 0), 432, 'fire'); k.sw_plate('nx', 1936, 140, 0, 'fire')

k.stairs('nx', 736, -256, 832, 256, -64, 0, 6, { tread: BT, riser: BT, side: BT })
k.stairs('nx', 1136, -256, 1296, -120, -176, -64, 10, { tread: BT, riser: BT, side: BT })
k.box([736, -256, -64], [1120, 256, -10], '!water').box([1120, -256, -176], [1696, 256, -10], '!water').box([1696, -56, -160], [2080, 56, -56], '!water')
const lip = (x0, y0, x1, y1, t = 'granite1') => { for (const [a, b] of [[[x0 - 16, y0 - 16], [x1 + 16, y0]], [[x0 - 16, y1], [x1 + 16, y1 + 16]], [[x0 - 16, y0], [x0, y1]], [[x1, y0], [x1 + 16, y1]]]) k.det([...a, 0], [...b, 1.5], t) }
lip(736, -256, 1696, 256)
for (const x of [900, 1250, 1450, 1620]) for (const s of [1, -1]) {
  const z = x < 1120 ? -44 : -80
  k.fr(s > 0 ? 'ny' : 'py', x, s * 256, z).ent('func_wall', { lit_by: 'pool' }, [k.fr(s > 0 ? 'ny' : 'py', x, s * 256, z).mk([-10, 0, -8], [10, 1, 8], '~fluor1')])
  k.light([x, s * 226, z], 'pool', 190, AQUA)
}
k.light([1300, 0, -90], 'pool', 160, AQUA).light([1880, 0, -100], 'pool', 110, AQUA)
for (const x of [1780, 1990]) k.glow([x - 16, -10, -57], [x + 16, 10, -56], '~fluor1', 'pool')

for (const s of [1, -1]) {
  const y = s * 256, q = s * 252
  for (const x of [1560, 1580]) k.det([x - 1, q - 1, -110], [x + 1, q + 1, 34], 'swgang_l').det([x - 1, Math.min(q, q + s * 22), 32], [x + 1, Math.max(q, q + s * 22), 34], 'swgang_l')
  for (let z = -100; z < 0; z += 12) k.det([1561, q - 1, z], [1579, q + 1, z + 1.5], 'swgang_l')
  k.ent('func_ladder', {}, [mk_box([1556, Math.min(y, y - s * 6), -110], [1584, Math.max(y, y - s * 6), 4], 'null')])
}
for (const x of [800, 1000, 1200, 1400]) for (const s of [1, -1]) {
  const fr = k.fr(s > 0 ? 'ny' : 'py', x, s * 378)
  F.bench(fr, 36, 84); fr.det([2, 2, 19], [34, 82, 22], 'terrycl1_s').det([2, 2, 22], [34, 10, 42], 'terrycl1_s')
}

for (const [y, h] of [[944, 48], [912, 32], [880, 16]]) k.box([896, y - 32, 0], [1232, y, h], WD)
k.box([896, 656, 0], [944, 720, 4], 'cabface1')
k.box([1168, 672, 0], [1220, 724, 34], { a: 'granite1', t: 'granite1' })
k.glow([1176, 680, 34], [1212, 716, 37], '~lite_r', 'sauna')
for (let i = 0; i < 7; i++) k.det([1174 + i * 6, 678 + i * 13 % 34, 36], [1180 + i * 6, 686 + i * 13 % 34, 42], 'granite1')
k.light([1180, 740, 60], 'sauna', 130, '255 90 40'); sconce('px', 896, 800, 96, 'sauna', 100, '255 170 90'); sconce('nx', 1232, 820, 96, 'sauna', 100, '255 170 90')
k.sw_plate('py', 656, 1120, 0, 'sauna').sw_plate('ny', 640, 1120, 0, 'sauna')
F.towels(k.fr('ny', 1000, 940, 48), 16, 4)

k.box([1424, 752, -96], [1776, 912, -8], '!water'); lip(1424, 752, 1776, 912)
k.stairs('nx', 1424, 752, 1520, 912, -96, 0, 8, { tread: BT, riser: BT, side: BT })
k.lamp(1480, 832, 208, 'plunge', { cold: 1, w: 24, l: 96, br: 290 }).lamp(1720, 832, 208, 'plunge', { cold: 1, w: 24, l: 96, br: 290 }).light([1660, 832, -50], 'plunge', 150, AQUA)
k.sw_plate('py', 656, 1480, 0, 'plunge').sw_plate('ny', 640, 1470, 0, 'plunge'); F.shelves(k.fr('nx', 1888, 900), 150, 110, { towels: 1 }); F.bench(k.fr('px', 1312, 760), 150)

k.box([2080, -288, -144], [2528, 288, -10], '!water')
k.stairs('px', 2432, -288, 2528, 288, -144, 0, 9, { tread: GR, riser: 'granite1', side: GR })
k.box([2080, -288, -144], [2128, -64, -42], GR).box([2080, 64, -144], [2128, 288, -42], GR)
for (const [x, y] of [[2200, -200], [2200, 200], [2400, -110], [2400, 110]]) {
  k.box([x - 28, y - 28, -144], [x + 28, y + 28, 224], GR)
  k.det([x - 34, y - 34, 196], [x + 34, y + 34, 224], 'granite1'); sconce(y > 0 ? 'ny' : 'py', x, y + (y > 0 ? -28 : 28), 70, 'grotto', 190, '255 160 80')
}
for (const y of [-420, 420]) for (const x of [2060, 2560]) sconce(y > 0 ? 'ny' : 'py', x, y > 0 ? 448 : -448, 90, 'grotto', 200, '255 160 80')
sconce('nx', 2656, 0, 100, 'grotto', 240, '255 160 80')
for (const x of [2160, 2340]) k.light([x, 0, -80], 'spa', 200, '90 255 200')
k.light([2336, 420, -90], 'spa', 120, '90 255 200')
for (const x of [2160, 2340]) k.glow([x - 12, -12, -144], [x + 12, 12, -143], '~fluor1', 'spa')
k.sw_plate('px', 1952, -270, 0, ['grotto', 'spa']).sw_plate('px', 1952, 270, 0, ['grotto', 'spa'])
F.bench(k.fr('nx', 2656, -180), 160, 18, 'granite1'); F.bench(k.fr('nx', 2656, 340), 160, 18, 'granite1')

k.box([2272, 288, -144], [2400, 560, -40], '!water').box([2176, 560, -144], [2496, 816, -40], '!water')
k.stairs('py', 2176, 620, 2496, 740, -144, -24, 10, { tread: GR, riser: 'granite1', side: GR }); k.box([2176, 740, -144], [2496, 816, -24], GR)
F.lamp_on(k.fr('ny', 2240, 800, -24), 'secret/1', 70, ['ny', 816, 2220]); F.lamp_on(k.fr('ny', 2430, 800, -24), 'secret/2', 70, ['ny', 816, 2452]); F.stool(k, 2336, 780, -24, 270)
F.towels(k.fr('ny', 2280, 812, -24), 16, 5); k.sw_plate('ny', 816, 2380, -24, 'secret')

const tw = (x0, y0, x1, y1) => { k.box([x0, y0, 0], [x1, y1, 104], PT).clip([x0, y0, 104], [x1, y1, 432]); k.det([x0 - 2, y0 - 2, 104], [x1 + 2, y1 + 2, 109], 'granite1') }
tw(960, -1536, 972, -658); tw(1940, -1536, 1952, -658); tw(972, -1536, 1940, -1524)
k.box([1120, -1360, -80], [1792, -1040, -10], '!water'); lip(1120, -1360, 1792, -1040)
k.stairs('px', 1696, -1360, 1792, -1040, -80, 0, 8, { tread: BT, riser: BT, side: BT })
for (const x of [1250, 1450, 1620]) k.glow([x - 10, -1360, -50], [x + 10, -1359, -34], '~fluor1', 'terrace').light([x, -1330, -42], 'terrace', 170, AQUA)
for (const x of [1160, 1360, 1556, 1760]) sconce('ny', x, -656, 100, 'terrace', 130)
k.sw_plate('py', -640, 1332, 0, ['hall', 'terrace']).sw_plate('ny', -656, 1334, 0, 'terrace').sw_plate('py', -640, 1580, 0, ['hall', 'terrace'])
for (const x of [1180, 1290, 1400, 1510, 1620]) {
  const fr = k.fr('ny', x, -900)
  F.bench(fr, 36, 84); fr.det([2, 2, 19], [34, 82, 22], 'terrycl1_s').det([2, 2, 22], [34, 10, 42], 'terrycl1_s')
}
for (const x of [1000, 1860]) k.box([x, -1500, 0], [x + 60, -760, 18], { a: 'granite1', t: 'fibrgls1' })

k.pt('env_sound', [1200, 0, 100], { roomtype: '18', radius: '900' }).pt('env_sound', [2300, 0, 60], { roomtype: '18', radius: '450' })
k.pt('ambient_generic', [2300, 0, 60], { message: 'drip', health: '5', radius: '700' }).pt('ambient_generic', [1450, -1200, 60], { message: 'wind', health: '2', radius: '800' })

for (const y of [-152, 152]) F.blind(k.fr('px', 0, y, 40), 144, 108, y > 0 ? .3 : .45)

k.save('maps/bathhouse.map')
