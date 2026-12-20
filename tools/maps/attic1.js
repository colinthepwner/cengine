import { Kit } from '../mapkit.js'
import * as F from '../furnish.js'
import { room, bay, trig, finish } from '../attic.js'

const k = new Kit({ message: 'ATTIC I' }), H = 128
k.pt('info_player_start', [50, 96, 40], { angle: '0' })

room(k, [0, 0, 0], [192, 192, H]).can(96, 96, H, 'r1', { br: 150 }).sw_plate('nx', 192, 150, 0, 'r1').door('x', 192, 208, 96, 0)
bay(k, 'py', 0, 0, 192, 0, H); bay(k, 'ny', 192, 0, 192, 0, H); bay(k, 'px', 0, 0, 192, 0, H)

room(k, [208, 0, 0], [400, 192, H]).can(304, 96, H, 'r2', { br: 150 }).needs('r2', 'brk_a').sw_plate('px', 208, 150, 0, 'r2')
{ const c = k.fr('ny', 236, 192); F.base_cab(c, 'drawers', { loot: [null, 'item_flashlight', 'item_batteries'] }); F.base_cab(c.at(36)); F.counter(c, 0, 72) }
bay(k, 'py', 0, 208, 400, 0, H); k.door('x', 400, 416, 40, 0)

room(k, [416, 0, 0], [640, 256, H]).can(528, 180, H, 'r3', { br: 130 }).sw_plate('px', 416, 100, 0, 'r3')
k.utility('py', 0, 528, 74, 4, 124, 0).breakers('py', 0, 528, 0, ['-brk_a'])
bay(k, 'nx', 640, 8, 200, 0, H); k.door('y', 256, 272, 600, 0, { kv: { needs: 'brk_a', auto: '1' } })

room(k, [416, 272, 0], [720, 480, H]).can(560, 376, H, 'r4', { br: 90 }).sw_plate('py', 272, 520, 0, 'r4')
{ const c = k.fr('ny', 440, 480); F.base_cab(c); F.base_cab(c.at(36), 'drawers'); F.counter(c, 0, 72); F.lamp_on(c.at(36, 12, 42), 'l4', 80, null, { at: [520, 456, 1] }) }
k.outlet('ny', 480, 556, 0); bay(k, 'px', 416, 290, 470, 0, H)
k.door('x', 720, 736, 420, 0, { kv: { needs: 'l4', auto: '1' } })

room(k, [736, 272, 0], [1040, 480, H]).can(820, 376, H, 'r5', { br: 140 }).can(960, 330, H, 'r5', { br: 140 }).sw_plate('px', 736, 340, 0, 'r5')
{ const c = k.fr('ny', 940, 480); F.base_cab(c); F.base_cab(c.at(36), 'drawers'); F.counter(c, 0, 72)
  F.lamp_on(c.at(20, 12, 42), 'l5a', 80, ['ny', 480, 920], { drop: 42, feed: 'brk_r5' }); F.lamp_on(c.at(56, 12, 42), 'l5b', 80, null, { at: [1020, 440, 1] }) }
k.outlet('ny', 480, 1027, 0, 1, 18, { needs: 'brk_b' })
k.utility('nx', 1040, 360, 74, 4, 124, 0).breakers('nx', 1040, 360, 0, ['brk_r5', '-brk_b']).needs('r5', 'brk_r5')
k.ent('logic_trip', { target: 'brk_b', needs: 'brk_r5 brk_b', origin: '0 0 0' })
k.door('y', 256, 272, 960, 0, { kv: { needs: 'l5a l5b', auto: '1' } })

room(k, [880, -420, 0], [1040, 256, H])
for (let y = -360; y < 240; y += 128) k.can(960, y, H, 'r6', { br: 120 })
k.sw_plate('px', 880, 200, 0, 'r6'); bay(k, 'px', 880, -420, 170, 0, H); bay(k, 'nx', 1040, -420, 240, 0, H)
trig(k, [880, -420, 0], [1040, -390, H], 'trigger_changelevel', { map: 'attic2' })

finish(k, 'maps/attic1.map')
