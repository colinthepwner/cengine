import { g, Ent, trace, cont, bb, ray_box, hurt, in_water, mat_at } from './g.js'
import { add, sub, mul, ma, dot, len, norm, ang_vecs, rnd, irnd, clamp, len2d } from './vec.js'
import { pm_move, USE, ATK, JUMP } from './pm.js'
import { C_SOLID } from './bsp.js'
import { GUNS, AMMO, gun_tick } from './guns.js'
import { mdls } from './mdl.js'
import { MATERIALS, CONFIG } from './content.js'
import { drag_spd } from './puzzle.js'
import * as fx from './fx.js'
import { drain_lamp, lamp_lvl } from './loot.js'
import { reach_for, reach_view } from './reach.js'
import { mk_tool, tool_tick, tool_view, grab_view, tool_body, beam_ang } from './hands.js'

export function mk_player() {
  const p = new Ent('player')
  Object.assign(p, {
    solid: 2, hull: 1, hp: 100, ap: 0, flesh: true, eye: 28, punch: [0, 0, 0], old_btn: 0, ground: null, water: 0, fall: 0,
    guns: {}, ammo: Object.fromEntries(Object.keys(AMMO).map(k => [k, 0])), gun: null, air: 12, light: false, lamp: false, out: false, batt: 0, cells: 0, tool: mk_tool(),
    va: { seq: 'idle', t: 0, old: null, ot: 0, bl: 0 }, vmat: new Float32Array(64 * 12), bob_t: 0, step_z: 0, foot: 0
  })
  p.duck_t = p.step_t = p.swim_t = p.wjump_t = p.lj_t = 0
  p.anim = (s, t = 0) => {
    Object.assign(p.va, { old: p.va.seq, ot: p.va.t, snap: p.va.cur, glb_snap: p.va.glb_cur, bl: s === 'fire' || s === 'fire2' ? 0 : .6, seq: s, t })
  }
  p.set_gun = id => {
    if (!p.guns[id]) return
    p.last = p.gun?.id; p.gun = p.guns[id]; p.gun.next = g.time + .4; p.gun.rl = 0
    p.va = { seq: 'draw', t: 0, old: null, ot: 0, bl: 0 }
    g.snd.play('draw', { vol: .4 })
  }
  p.best_gun = () => {
    const ids = Object.keys(GUNS).sort((a, b) => GUNS[b].slot - GUNS[a].slot)
    const id = ids.find(i => p.guns[i] && (GUNS[i].clip < 0 ? (!GUNS[i].ammo || p.ammo[GUNS[i].ammo] > 0) : (p.guns[i].n > 0 || p.ammo[GUNS[i].ammo] > 0)))
    if (id) p.sel(id); else p.gun = null
  }
  p.sel = id => {
    if (!p.guns[id] || !GUNS[id] || p.dead || (p.gun?.id === id && !p.swap)) return
    if (GUNS[id].clip < 0 && GUNS[id].ammo && !(p.ammo[GUNS[id].ammo] > 0)) return
    if (!p.gun) return p.set_gun(id)
    if (p.gun.rl) p.gun.rl = 0
    p.anim('holster'); p.swap = { t: g.time + .22, to: id }
  }
  p.on_hurt = (dmg, src, o = {}) => hurt_player(p, dmg, src, o)
  return p
}

export function give(gun, ammo, n) {
  const p = g.p
  if (!p || !CONFIG.weapons) return 0
  let ok = false
  if (gun) {
    const d = GUNS[gun]
    if (!d) return 0
    if (!p.guns[gun]) {
      p.guns[gun] = { id: gun, n: d.clip > 0 ? Math.min(d.clip, d.def) : -1, next: 0, next2: 0, rl: 0 }
      if (d.ammo) p.ammo[d.ammo] ??= 0
      if (d.clip < 0 && d.ammo) p.ammo[d.ammo] += d.def
      else if (d.ammo && d.def > d.clip) p.ammo[d.ammo] += d.def - d.clip
      g.hud.got(d.icon)
      if (!p.gun || d.slot > GUNS[p.gun.id].slot) p.sel(gun)
      return 1
    }
    ammo = d.ammo; n = Math.max(1, d.def)
    if (!ammo) return 0
  }
  const cap = AMMO[ammo] ?? 250
  p.ammo[ammo] ??= 0
  if (p.ammo[ammo] < cap) { p.ammo[ammo] = Math.min(cap, p.ammo[ammo] + n); ok = true; g.hud.got(ammo, n) }
  return ok ? 1 : 0
}

function hurt_player(p, dmg, src, o) {
  if (p.dead || g.cv.god || g.over) return
  if (p.ap > 0 && !['fall', 'drown'].includes(o.type)) {
    let t = dmg * .2, ar = (dmg - t) * .5
    if (ar > p.ap) { ar = p.ap; t = dmg - ar * 2; p.ap = 0 } else p.ap -= ar
    dmg = t
  }
  p.hp -= dmg
  g.hud.ouch(src && src !== p ? src.pos : null, dmg, o.type)
  p.punch[0] = clamp(p.punch[0] - 2 - dmg * .15, -12, 12); p.punch[2] += rnd(-1, 1) * dmg * .15
  if (o.dir) p.vel = ma(p.vel, Math.min(200, dmg * 5), norm([o.dir[0], o.dir[1], 0]))
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true; p.died = g.time; p.solid = 0; p.gun = null; p.ladder = null; p.light = false
    g.snd.play('die', { vol: 1 })
  } else if (!(p.ouch_t > g.time)) { p.ouch_t = g.time + .35; g.snd.play(o.type === 'fall' ? 'fall' : o.type === 'drown' ? 'drown' : 'pain' + irnd(1, 3), { vol: .8 }) }
}

const env = {
  get v() { return g.cv },
  trace: (a, b, h) => trace(a, b, h, { skip: g.p }),
  cont: q => trace(q, q, 0, { skip: g.p, no_mon: 1 }).start_solid ? C_SOLID : cont(q),
  snd: (n, v) => g.snd.play(n, { vol: v }),
  hurt: d => hurt(g.p, d, null, { type: 'fall' }),
  touch: () => {},
  step(v) {
    const p = g.p, h = p.ducked ? 18 : 36
    let n = 'st_ladder'
    if (!p.ladder) {
      const t = trace(p.pos, add(p.pos, [0, 0, -h - 8]), 0, { no_mon: 1 })
      const tn = t.ent ? t.ent.mat || 'metal' : mat_at(t.end, t.n)
      n = p.water ? 'st_wade' : (MATERIALS[tn]?.step || 'st_conc')
    }
    p.foot ^= 1
    g.snd.play(n + (1 + p.foot * 2 + irnd(0, 1)), { vol: v })
  },
  ladder(pos, hull) {
    const p = g.p, hz = hull === 3 ? 18 : 36
    for (const e of g.ents) {
      if (!e.ladder || e.gone || e === p) continue
      const [a, b] = bb(e)
      if (pos[0] < a[0] - 16 || pos[0] > b[0] + 16 || pos[1] < a[1] - 16 || pos[1] > b[1] + 16 || pos[2] - hz > b[2] || pos[2] + hz < a[2]) continue
      if (p.ladder !== e && p.ground && dot(ang_vecs(p.ang).f, sub(e.mid(), p.pos)) < 0) continue
      const c = e.mid()
      c[2] = clamp(pos[2], a[2], b[2])
      const t = ray_box(pos, c, a, b)
      let n = null
      if (t && t.frac >= 0) n = [0, 1, 2].map(k => k === t.ax ? t.sg : 0)
      if (!n || n[2]) { const k = b[0] - a[0] < b[1] - a[1] ? 0 : 1, s = Math.sign(pos[k] - c[k]) || 1; n = [0, 0, 0]; n[k] = s }
      return { ent: e, n }
    }
    return null
  }
}

function find_use(p) {
  const e0 = add(p.pos, [0, 0, p.eye]), f = ang_vecs(g.view_ang).f
  let best = null, bd = .7, hit = 2
  for (const e of g.ents) {

    if (!e.usable || e.gone || (p.plug && !e.socket)) continue
    const [a, b] = bb(e), q = e0.map((x, k) => clamp(x + f[k] * 40, a[k], b[k])), d = sub(q, e0), l = len(d)
    if (l > 72) continue
    const t = ray_box(e0, ma(e0, 72, f), a, b)

    if (l > 1 && g.bsp.trace(e0, t && t.frac > 0 ? ma(e0, 72 * t.frac, f) : q).frac < .93) continue

    const on = t && t.frac >= 0 ? t.frac - (e.loot ? 1 : 0) : 2
    if (on < hit) { hit = on; best = e }
    if (hit < 2) continue
    const s = dot(norm(d), f)
    if (s > Math.max(bd, e.snug || 0)) { bd = s; best = e }
  }
  return best
}

export function player_tick(dt, cmd) {
  const p = g.p, old = p.old_btn
  if (p.dead) { cmd = { ...cmd, fm: 0, sm: 0, um: 0, btn: 0 }; p.eye = Math.max(-8, p.eye - 60 * dt); if (p.ducked) p.eye = Math.max(p.eye, -8) }
  const f = ang_vecs([0, cmd.ang[1], 0])
  p.wish = norm(add(mul(f.f, cmd.fm), mul(f.r, cmd.sm)))
  if (!(cmd.btn & USE) || p.noclip) p.grab = null
  if (p.grab) {
    const k = Math.min(1, drag_spd / (Math.hypot(cmd.fm, cmd.sm) || 1)) * (p.ducked ? 3 : 1)
    cmd = { ...cmd, fm: cmd.fm * k, sm: cmd.sm * k, btn: cmd.btn & ~JUMP }
  }
  const z0 = p.pos[2], gr = p.ground
  pm_move(p, cmd, dt, env)
  p.hull = p.ducked ? 3 : 1
  const h = p.ducked ? 18 : 36
  p.mins = [-16, -16, -h]; p.maxs = [16, 16, h]
  const dz = p.pos[2] - z0
  if (gr && p.ground && Math.abs(dz) > 1 && Math.abs(dz) <= 18.5 && !(Math.abs(Math.abs(dz) - 18) < .6 && (p.ducked !== p.was_d))) p.step_z = clamp(p.step_z - dz, -18, 18)
  p.was_d = p.ducked
  p.step_z = p.step_z > 0 ? Math.max(0, p.step_z - 150 * dt) : Math.min(0, p.step_z + 150 * dt)

  for (const e of [...g.ents]) if (e.touch && !e.gone && !p.dead) {
    const [a, b] = bb(p), [c, d] = bb(e), m = e.solid === 3 ? 2 : 0
    if (a[0] > d[0] + m || b[0] < c[0] - m || a[1] > d[1] + m || b[1] < c[1] - m || a[2] > d[2] + m || b[2] < c[2] - m) continue
    e.touch(p)
  }

  if (p.dead) {
    if (g.time > p.died + 1.5 && cmd.raw & (ATK | JUMP | USE) && !(p.raw0 & (ATK | JUMP | USE))) g.restart()
    p.raw0 = cmd.raw
    return
  }
  if (cmd.btn & USE) {
    const u = find_use(p)
    if (u?.hold) u.hold(dt)
    if (!(old & USE)) { if (!u) p.plug ? p.plug.let_go() : g.snd.play('deny', { vol: .35 }); else if (!u.hold) { g.snd.play('use', { vol: .35 }); reach_for(p, u) } }
  }

  if (p.water === 3) {
    if (g.time > (p.air_t || (p.air_t = g.time + 12))) { p.air_t = g.time + 1; p.drown = Math.min(5, (p.drown || 1) + 1); hurt(p, p.drown, null, { type: 'drown' }) }
    if (Math.random() < dt * 4) fx.parts.push({ p: add(p.pos, [rnd(-14, 14), rnd(-14, 14), p.eye - 6]), v: [0, 0, 60], c: [.7, .9, .9], t: 1.2, life: 1, gr: 0, sz: .7 })
  } else { if (p.air_t && p.air_t < g.time + 3) g.snd.play('gasp', { vol: .7 }); p.air_t = 0; p.drown = 1 }

  drain_lamp(p, dt)
  tool_tick(p, dt, cmd.btn, old)
  gun_tick(p, cmd.btn, old)
}

function body_tick(p, dt, yaw) {
  const m = mdls.player, b = p.body ||= { an: { seq: 'idle', t: 0, old: null, ot: 0, bl: 0 }, mats: new Float32Array(m.bones.length * 12), yaw }
  const a = b.an, sp = len2d(p.vel), r = yaw * Math.PI / 180, fwd = p.vel[0] * Math.cos(r) + p.vel[1] * Math.sin(r)
  const back = fwd < -20, air = !p.ground && !p.water && !p.ladder && !p.noclip
  const seq = p.dead ? 'die_chest' : air ? 'jump' : p.ducked ? sp > 15 ? 'sneak' : 'duck' : sp > 190 ? 'run' : sp > 15 ? 'walk' : 'idle'
  if (a.seq !== seq) Object.assign(a, { old: a.seq, ot: a.t, snap: a.cur, bl: .7, seq, t: 0 })
  const spd = m.seqs[seq]?.spd
  a.t += dt * (spd ? sp / spd * (back ? -1 : 1) : 1); a.bl = Math.max(0, a.bl - dt * 5)

  let want = yaw
  if (sp > 15 && !p.dead) { let d = Math.atan2(p.vel[1], p.vel[0]) * 180 / Math.PI - yaw + (back ? 180 : 0); d = ((d + 180) % 360 + 360) % 360 - 180; want += clamp(d, -60, 60) }
  b.yaw += (((want - b.yaw + 180) % 360 + 360) % 360 - 180) * Math.min(1, dt * 10)
  const pos = [p.pos[0], p.pos[1], p.pos[2] + (p.ducked ? 18 : 0) + p.step_z]
  m.pose(a, pos, [0, b.yaw, 0], b.mats)
  return { mdl: 'player', mats: b.mats, pos, lpos: p.pos }
}

export function view_calc(sc, dt) {
  const p = g.p, cv = g.cv, sp = len2d(p.vel)
  p.bob_t += dt
  let c = (p.bob_t % cv.cl_bobcycle) / cv.cl_bobcycle
  c = c < cv.cl_bobup ? Math.PI * c / cv.cl_bobup : Math.PI + Math.PI * (c - cv.cl_bobup) / (1 - cv.cl_bobup)
  let bob = p.ground || p.water ? sp * cv.cl_bob : 0
  bob = clamp(bob * .3 + bob * .7 * Math.sin(c), -7, 4)
  p.bob = (p.bob || 0) + (bob - (p.bob || 0)) * Math.min(1, dt * 14)
  bob = p.bob

  const eye = add(p.pos, [0, 0, p.eye + p.step_z + (p.dead ? 0 : bob)]), ang = add(g.view_ang, p.punch)
  ang[2] += clamp(dot(p.vel, ang_vecs(g.view_ang).r) / 200, -1, 1) * cv.cl_rollangle
  if (p.dead) ang[2] = Math.min(80, (g.time - p.died) * 220)
  for (const s of g.shake) {
    const d = len(sub(s.p, p.pos))
    if (d > s.rad) continue
    const a = s.amp * s.t / s.dur * (1 - d / s.rad * .6)
    eye[2] += Math.sin(g.time * 60) * a * .5; eye[0] += Math.sin(g.time * 47) * a * .25; ang[2] += Math.sin(g.time * 38) * a * .22
  }
  sc.eye = eye; sc.ang = ang

  if (p.light) {
    const f = ang_vecs(beam_ang(p, ang)).f, t = trace(eye, ma(eye, 2048, f), 0, { skip: p }), d = t.frac * 2048, k = clamp(500 / Math.max(60, d), .12, 1) * lamp_lvl(p)
    const lv = lamp_lvl(p)

    sc.spot = { pos: eye, dir: f, far: cv.cl_thirdperson ? d + 90 : 2048, col: [lv, lv, lv * .92], hit: { pos: ma(t.end, -3, f), rad: 84, col: [k, k, k * .92] } }
  }
  sc.wet = p.water === 3 || in_water(eye)

  if (p.tool.grip) p.tool.grip.in_hand = false
  if (cv.cl_thirdperson) {
    const b = body_tick(p, dt, g.view_ang[1]), held = tool_body(p, b.mats, p.body.yaw)
    sc.mdls.push(b)
    if (held) sc.mdls.push(...held)
    const f = ang_vecs(ang).f, t = trace(eye, ma(eye, -cv.cl_camdist, f), 0, { skip: p, no_mon: 1 })
    sc.eye = ma(eye, -Math.max(0, cv.cl_camdist * t.frac - 6), f)
    sc.wet = in_water(sc.eye)
    return
  }
  const w = p.gun
  if (!w && !p.dead && cv.cl_hands) sc.view = grab_view(p, eye, ang) || reach_view(p, eye, ang) || tool_view(p, eye, ang, bob)
  if (!w || p.dead || !cv.r_drawviewmodel) return
  const va = p.va, m = mdls[GUNS[w.id]?.mdl]
  if (!m) return
  va.t += dt; va.bl = Math.max(0, va.bl - dt * 5)
  const sq = m.seqs[m.pick_seq(va.seq)]
  if (sq && va.t >= sq.len && !sq.loop && va.seq !== 'holster' && !w.rl) p.anim('idle')
  const f = ang_vecs(ang).f, pos = ma(add(eye, [0, 0, bob - 1]), bob * .4, f)
  m.pose(va, pos, [ang[0] - bob * .3, ang[1] - bob * .5, ang[2] - bob], p.vmat)
  sc.view = { mdl: m.name, mats: p.vmat, pos: eye, lpos: p.pos, sprs: [] }
  if (p.flash?.t > 0 && m.att.muz) { p.flash.t -= dt; sc.view.sprs.push({ n: 'muzzle', p: m.att_pos('muz', p.vmat), sz: p.flash.sz, fr: p.flash.fr, rot: p.flash.rot, c: [1, 1, 1, 1] }) }
}
