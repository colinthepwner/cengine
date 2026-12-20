import { Kit } from '../mapkit.js'
import * as F from '../furnish.js'
import { room, bay, trig, finish } from '../attic.js'

const k = new Kit({ message: 'ATTIC III' }), H = 128
k.pt('info_player_start', [50, 96, 40], { angle: '0' })

room(k, [0, 0, 0], [192, 192, H]).can(96, 96, H, 's', { br: 140 }).sw_plate('nx', 192, 150, 0, 's').door('x', 192, 208, 96, 0)
{ const c = k.fr('py', 150, 0); F.base_cab(c, 'drawers', { loot: [null, 'item_flashlight', 'item_batteries'] }); F.counter(c, 0, 36) }
bay(k, 'ny', 192, 0, 192, 0, H); bay(k, 'px', 0, 120, 192, 0, H)

const R = { A: [208, 0], B: [208, 208], C: [416, 208], D: [416, 0] }

for (const [n, [x, y]] of Object.entries(R)) {
  room(k, [x, y, 0], [x + 192, y + 192, H]).can(x + 96, y + 96, H, 'h' + n, { br: 120 }).needs('h' + n, 'brk_' + n + ' brk_main')
  if (n !== 'C') bay(k, 'py', y, x + 16, x + 176, 0, H)
}
k.utility('px', 0, 70, 74, 4, 124, 0).breakers('px', 0, 70, 0, ['brk_main', '-brk_A', '-brk_B', '-brk_C', '-brk_D'])
k.ent('logic_trip', { target: 'brk_main', any: 'brk_A brk_B brk_C brk_D', max: '2', origin: '0 0 0' })
const gap = { case: false, f: 'osb2', jamb: 'stud1' }
k.hole('y', 192, 208, 304, 56, 0, 112, gap).hole('x', 400, 416, 304, 56, 0, 112, gap).hole('y', 192, 208, 512, 56, 0, 112, gap).hole('x', 400, 416, 40, 56, 0, 112, gap)
k.pt('prop_box', [300, 60, 0])

k.hole('x', 608, 624, 304, 56, 64, 72, gap)
room(k, [624, 208, 64], [816, 400, 192])
k.utility('nx', 816, 304, 74, 68, 188, 64).breakers('nx', 816, 304, 64, ['-brk_x'])
{ const c = k.fr('py', 760, 208, 64); F.base_cab(c); F.counter(c, 0, 36); F.lamp_on(c.at(18, 12, 42), 'l3', 110, ['py', 208, 700], { drop: 42 }) }
k.ent('logic_trip', { target: 'brk_x', needs: 'brk_x l3', origin: '0 0 0' })
bay(k, 'ny', 400, 640, 800, 64, 192)

k.door('x', 608, 624, 96, 0, { kv: { needs: 'brk_x', auto: '1' } })
room(k, [624, 0, 0], [816, 192, H]).can(720, 96, H, 'x', { br: 120 }).sw_plate('px', 624, 150, 0, 'x')
bay(k, 'nx', 816, 0, 192, 0, H)
trig(k, [780, 0, 0], [816, 192, H], 'trigger_endsection', {})

finish(k, 'maps/attic3.map')
