import { g, reg, toss } from './g.js'
import { add, sub, ma, len, ang_vecs } from './vec.js'
import { rocker } from './hands.js'

const loot = (mdl, r, fn) => (e, kv) => {
  Object.assign(e, { mdl, loot: true, mins: [-r, -r, -.5], maxs: [r, r, 3] })
  let box, off, home
  e.tick = dt => {
    if (!kv.in) { e.usable = true; toss(e, dt); return }
    if (!box) {
      box = g.ents.find(d => d.kv?.tag === kv.in)
      if (!box) return
      home = box.pos; off = sub(e.pos, box.pos)
    }
    const out = sub(box.pos, home)
    e.pos = add(box.pos, off); e.usable = len(out) > 7

    e.lpos = ma(add(e.pos, [0, 0, 4]), 22, ang_vecs([0, +box.kv.angle, 0]).f)
  }
  if (mdl === 'flashlight') e.extra = () => ({ ...rocker(e.pos, e.ang, -1, e.rmat ||= new Float32Array(64 * 12)), lpos: e.lpos || ma(e.pos, 6, [0, 0, 1]) })
  e.use = p => { fn(p); e.gone = true; g.snd.play('pickup', { vol: .8 }) }
}

reg.item_flashlight = loot('flashlight', 5, p => {
  if (!p.lamp) { p.lamp = p.out = true; p.batt = 40 }
  else p.batt = 100
  g.hud.got('flashlight'); if (p.out) g.hud.tool('flashlight')
})

reg.item_batteries = loot('cell', 2.5, p => { p.batt = 100; if (p.tool.sw && p.lamp) p.light = true; g.hud.got('battery') })

const LIFE = 110

export function click_lamp(p) {
  if (p.dead || !p.lamp) return
  p.tool.sw = !p.tool.sw
  p.light = p.tool.sw && p.batt > 0
  g.snd.play('button', { vol: .4, pitch: 1.5 })
}
export function drain_lamp(p, dt) {
  if (!p.light || !g.cv.cl_batt) return
  p.batt = Math.max(0, p.batt - dt * 100 / LIFE)
  if (!p.batt) p.light = false
}

export function lamp_lvl(p) {
  if (p.batt > 20) return 1
  const cut = p.batt < 8 && Math.sin(g.time * 13) + Math.sin(g.time * 31) > 1.3
  return (.3 + .7 * p.batt / 20) * (cut ? .15 : 1)
}
