import { Kit } from '../mapkit.js'
import * as F from '../furnish.js'

const k = new Kit({ message: 'BENCH' }), trim = { base: 1, crown: 1 }
k.pt('info_player_start', [60, 160, 40], { angle: '0' })

k.air([0, 0, 0], [384, 320, 160], { f: 'woodflr1', ...trim })
k.air([400, 0, 0], [656, 320, 160], { f: 'certile1_s', ...trim })
k.air([400, 320, 0], [528, 448, 160], { f: 'certile1_s', ...trim })
k.air([64, 336, 0], [320, 464, 160], { f: 'cntrtop1', c: 'sky', px: 'sky', nx: 'sky', py: 'sky', ny: 'paintwl1' })
k.door('x', 384, 400, 160, 0).window('y', 320, 336, 192, 128, 40, 80, { in: 'ny' })
k.pt('light_environment', [192, 400, 150], { angles: '0 250 0', pitch: '-40', _light: '255 214 168 200', _diffuse_light: '170 188 222 120' })

k.lamp(190, 170, 160, 'den', { br: 240 }).can(470, 160, 160, 'hall', { br: 160 }).can(590, 160, 160, 'hall', { br: 160 })
k.sw_plate('nx', 384, 90, 0, 'den').sw_plate('nx', 384, 240, 0, ['den', 'hall', 'out']).sw_plate('px', 400, 90, 0, ['hall', 'den']).light([192, 400, 120], 'out', 120)
k.outlet('nx', 384, 60, 0).outlet('py', 0, 300, 0).vent('py', 0, 340, 0).vent('px', 400, 250, 0)

F.sofa(k.fr('px', 4, 110), 110, { tex: 'tweed1' }); F.table(k.fr('px', 70, 110), 56, 28, 18); F.basket(k, 22, 190, 0)
F.nightstand(k.fr('px', 0, 270), 'den/1', 27, null, ['item_flashlight']); F.nightstand(k.fr('px', 0, 30), 'den/2', -24, null, [null, 'item_batteries'])
F.shelves(k.fr('py', 200, 0), 120, 110); F.bench(k.fr('nx', 656, 160), 90); F.stool(k, 560, 24, 0, 120)
k.stairs('py', 464, 340, 528, 448, 0, 64, 8, { tread: 'carpet2', riser: 'carpet2', roll: 1 }).stair_rail('y', 466, 340, 0, 448, 64, 8).wall_rail('y', 528, -1, 340, 0, 448, 64)
k.rail(540, 250, 650, 254, 0).rail(648, 190, 652, 250, 0); F.chair(k, 540, 70, 0, 150); F.table(k.fr('py', 470, 180), 110, 50, 42); F.chair(k, 440, 168, 0, 90); F.chair(k, 500, 168, 0, 90)
F.rug_strp(k, 60, 50, 190, 180, 0)

const PZ = 'pz1 pz2 lamp3'
k.air([672, 0, 0], [992, 320, 160], { f: 'woodflr1', ...trim }).air([672, 336, 0], [992, 600, 208], { f: 'woodflr1', ...trim })
k.door('x', 656, 672, 60, 0).door('y', 320, 336, 900, 0, { kv: { needs: PZ, auto: '1' } })
k.can(750, 160, 160, 'pz1', { br: 170, off: 1 }).can(900, 130, 160, 'pz2', { br: 170, off: 1 }).light([830, 160, 120], null, 45)
k.sw_plate('px', 672, 150, 0, 'pz1').sw_plate('py', 0, 900, 0, 'pz2')
F.nightstand(k.fr('nx', 992, 200), 'lamp3', 0, [950, 150, 1], ['item_batteries'])
k.outlet('nx', 992, 130, 0).outlet('ny', 320, 962, 0, 1, 18, { needs: 'pz2' })
k.lamp(800, 470, 208, null, { br: 260 }).box([912, 336, 0], [992, 600, 76], { a: 'paintwl1', t: 'osb1_s' }).pt('prop_box', [688.2, 480, 0]); F.chair(k, 955, 470, 76, 180)

const kt = k.fr('ny', 684, 320)
F.pantry(kt); F.base_cab(kt.at(36), 'drawers'); F.base_cab(kt.at(72)); F.base_cab(kt.at(108), 'sink'); F.wall_cab(kt.at(36)); F.wall_cab(kt.at(72), 'short'); F.counter(kt, 36, 144)

const FL = 'certile1_s', HI = 'brk_base'
k.air([1008, 0, 0], [1136, 320, 160], { f: FL, ...trim }).door('x', 992, 1008, 285, 0).hole('x', 1136, 1152, 240, 72, 0, 112, { f: FL })
k.air([1152, 160, -16], [1536, 320, 144], { f: FL, crown: 1 }).air([1536, 160, 0], [1616, 320, 144], { f: FL, ...trim })
k.door('x', 1616, 1632, 240, 0).air([1632, 160, 0], [1792, 320, 144], { f: 'carpet2', ...trim })
k.flood([1152, 160, -16], [1536, 320, -3], 'sunk_cord')
F.lamp_on(k.fr('ny', 1400, 290, -16), 'sunk', 120, ['ny', 320, 1440], { drop: -16, feed: HI, flick: 1 }); k.pt('env_spark', [1400, 288, -2], { needs: 'sunk_cord', MaxDelay: '3' })
k.lamp(1072, 160, 160, 'hall_b', { br: 150 }).lamp(1250, 240, 144, 'base', { br: 110 }).needs('hall_b', HI).needs('base', HI).sw_plate('px', 1008, 235, 0, 'hall_b').sw_plate('nx', 1136, 180, 0, 'base')
k.utility('py', 0, 1072, 74, 8, 152, 0).breakers('py', 0, 1072, 0, [HI, 'brk_den']).needs('den', 'brk_den')
F.nightstand(k.fr('nx', 1792, 240), 'lamp4', 30, null, ['item_batteries']); F.chair(k, 1700, 200, 0, 30); F.shelves(k.fr('ny', 1710, 320), 90, 100)

k.save('maps/bench.map')
