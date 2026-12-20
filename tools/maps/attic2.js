import { Kit } from '../mapkit.js'
import * as F from '../furnish.js'
import { room, bay, trig, finish } from '../attic.js'

const k = new Kit({ message: 'ATTIC II' }), H = 128, M = 'brk_m'
k.pt('info_player_start', [50, 112, 40], { angle: '0' })

room(k, [0, 0, 0], [224, 224, H]).can(112, 112, H, 'a', { br: 140 }).sw_plate('nx', 224, 170, 0, 'a').door('x', 224, 240, 112, 0)
{ const c = k.fr('py', 150, 0); F.base_cab(c, 'drawers', { loot: [null, 'item_flashlight', 'item_batteries'] }); F.counter(c, 0, 36) }
bay(k, 'ny', 224, 0, 224, 0, H); bay(k, 'px', 0, 0, 224, 0, H)

room(k, [240, -96, -24], [560, 320, 104])
k.box([240, -96, -24], [304, 320, 0], { a: 'stud1', t: 'osb2' })
k.flood([304, -96, -24], [560, 320, -8], 'f2_cord fell2 ' + M)
k.ent('logic_state', { targetname: 'fell2', start: '0', origin: '0 0 0' })
{ const c = k.fr('py', 456, -96, -24); F.base_cab(c); F.counter(c, 0, 36)
  F.lamp_on(c.at(18, 14, 42), 'f2', 90, ['py', -96, 470], { drop: 42, feed: M, fall: [[0, 18, -36], [0, 0, -90]], state: 'fell2' }) }
k.pt('env_spark', [438, -60, -9], { needs: 'f2_cord fell2 ' + M, MaxDelay: '2' })
trig(k, [280, -96, 0], [304, 320, 96], 'trigger_once', { target: 'f2fall' })
k.can(440, 112, 104, 'b', { br: 160 }).can(440, 250, 104, 'b', { br: 110 }).needs('b', M).sw_plate('px', 240, 40, 0, 'b')
bay(k, 'ny', 320, 320, 560, -24, 104)
k.door('x', 560, 576, 250, -24, { kv: { needs: M, auto: '1' } }).door('y', 320, 336, 272, 0)

room(k, [224, 336, 0], [320, 720, H]).can(272, 430, H, 'c', { br: 100 }).can(272, 620, H, 'c', { br: 100 }).needs('c', M).sw_plate('nx', 320, 380, 0, 'c')
bay(k, 'px', 224, 336, 720, 0, H); bay(k, 'nx', 320, 420, 720, 0, H); k.door('y', 720, 736, 272, 0)
room(k, [176, 736, 0], [480, 960, H]).can(330, 840, H, 'd', { br: 140 }).needs('d', M).sw_plate('py', 736, 330, 0, 'd')
k.utility('ny', 960, 330, 74, 4, 124, 0).breakers('ny', 960, 330, 0, [M])
{ const c = k.fr('px', 176, 780); F.base_cab(c, 'drawers', { loot: [null, null, 'item_batteries'] }); F.counter(c, 0, 36) }
bay(k, 'nx', 480, 760, 960, 0, H)

room(k, [576, 160, -24], [800, 340, 104]).can(690, 250, 104, 'e', { br: 120 }).sw_plate('px', 576, 310, -24, 'e')
bay(k, 'py', 160, 576, 800, -24, 104); bay(k, 'ny', 340, 576, 800, -24, 104)
trig(k, [770, 160, -24], [800, 340, 104], 'trigger_changelevel', { map: 'attic3' })

finish(k, 'maps/attic2.map')
