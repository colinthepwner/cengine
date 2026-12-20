import { g, reg, spawn, trace, hurt, visible, facing, face_dir, toss, after, bb } from './g.js'
import { add, sub, mul, ma, dot, dist, norm, rnd, irnd, ang_diff, ang_mod, vec_angs, clamp, len2d } from './vec.js'
import { mdls, HIT } from './mdl.js'
import { bullet } from './guns.js'
import { ENEMIES, CONFIG } from './content.js'
import * as fx from './fx.js'

const team_of = e => e === g.p ? 'you' : e.team
const is_foe = (e, q) => e.foes?.includes(team_of(q))

function set_seq(e, s, re = false, blend = .75) {
  const m = mdls[e.mdl], a = e.an
  const target = m ? m.pick_seq(s) : s
  if (a.seq === target && !re) return
  a.old = a.seq; a.ot = a.t; a.snap = a.cur; a.glb_snap = a.glb_cur
  a.bl = blend; a.seq = target; a.t = 0
}

function seq_done(e) {
  const m = mdls[e.mdl]
  if (!m) return true
  const sq = m.seqs[m.pick_seq(e.an.seq)]
  return !sq || e.an.t >= sq.len
}

function step(e, yaw, d) {
  const r = yaw * Math.PI / 180, mv = [Math.cos(r) * d, Math.sin(r) * d, 0], to = add(e.pos, mv), o = { skip: e }
  let tr = trace(add(to, [0, 0, 18]), add(to, [0, 0, -18]), e.hull, o)
  if (tr.start_solid) {
    tr = trace(e.pos, to, e.hull, o)
    if (tr.frac < 1 || tr.start_solid) { if (tr.ent) e.bump = tr.ent; return false }
    tr = trace(to, add(to, [0, 0, -18]), e.hull, o)
    if (tr.start_solid) return false
  } else {
    const up = trace(e.pos, [e.pos[0], e.pos[1], e.pos[2] + 18], e.hull, o)
    const fw = trace(up.end, add(up.end, mv), e.hull, o)
    if (fw.frac < 1) { if (fw.ent) e.bump = fw.ent; return false }
  }
  if (tr.frac === 1) {
    const dr = trace(to, add(to, [0, 0, -110]), e.hull, o)
    if (dr.frac === 1 || !e.en) return false
    e.pos = to; e.ground = null
    return true
  }
  e.pos = tr.end; e.ground = tr.ent || 'world'
  return true
}

function new_dir(e, goal, d) {
  const old = ang_mod(Math.round(e.yaw_i / 45) * 45), back = ang_mod(old + 180), dx = goal[0] - e.pos[0], dy = goal[1] - e.pos[1]
  const a = dx > 10 ? 0 : dx < -10 ? 180 : -1, b = dy < -10 ? 270 : dy > 10 ? 90 : -1
  const go = y => y !== -1 && step(e, y, d) && (e.yaw_i = y, true)
  if (a !== -1 && b !== -1) { const y = a === 0 ? (b === 90 ? 45 : 315) : b === 90 ? 135 : 225; if (y !== back && go(y)) return }
  const l = Math.random() < .3 || Math.abs(dy) > Math.abs(dx) ? [b, a] : [a, b]
  for (const y of l) if (y !== back && go(y)) return
  if (go(old)) return
  const s = Math.random() < .5 ? 1 : -1
  for (let i = 0; i < 8; i++) { const y = s > 0 ? i * 45 : 315 - i * 45; if (y !== back && go(y)) return }
  go(back)
}

function turn(e, dt, rate = 300) {
  const d = ang_diff(e.yaw_t ?? e.yaw_i, e.ang[1])
  e.ang[1] = ang_mod(e.ang[1] + clamp(d, -rate * dt, rate * dt))
}

function walk_to(e, goal, dt) {
  const m = mdls[e.mdl], sq = m?.seqs[m.pick_seq(e.an.seq)]
  const s = sq?.spd || (/run/.test(e.an.seq) ? 140 : 55), d = s * dt
  if (!d) return
  e.yaw_t = null
  if (g.time > (e.feel || 0)) {
    const y = vec_angs(sub(goal, e.pos))[1]
    if (step(e, y, d)) { e.yaw_i = y; return }
    e.feel = g.time + rnd(.5, 1.1)
    if (e.bump?.usable) e.bump.use(e)
    new_dir(e, goal, Math.max(d, 4))
    return
  }
  if (!step(e, e.yaw_i, d)) new_dir(e, goal, Math.max(d, 4))
}

const eye_of = e => add(e.pos, [0, 0, e === g.p ? g.p.eye : e.eyes])

function look(e) {
  let best = null, bd = 2200
  for (const q of [g.p, ...g.ents]) {
    if (!q || q === e || q.dead || q.gone || q.hp <= 0 || !is_foe(e, q) || (q === g.p && g.cv.notarget)) continue
    const d = dist(q.pos, e.pos)
    if (d >= bd || (!e.en && d > 90 && facing(e, q.pos) < .3)) continue
    if (visible(eye_of(e), eye_of(q), e)) { best = q; bd = d }
  }
  return best
}

function napping(e) {
  const d = dist(g.p.pos, e.pos)
  if (!e.en && d > 220 && (d > 1500 || !visible(eye_of(e), eye_of(g.p), e))) return true
  e.zz = false
  for (const q of g.ents) if (q.zz && dist(q.pos, e.pos) < 650 && visible(eye_of(e), eye_of(q), e)) q.zz = false
  return false
}

const shout = (e, n, t = 3) => {
  if (!(e.sh_t > g.time)) {
    e.sh_t = g.time + t
    g.snd.play(n, { pos: e.pos, vol: .9, pitch: rnd(.92, 1.08) * (e.pit ||= rnd(.94, 1.06)) })
  }
}

function pick_death_seq(e, o) {
  const back = o.dir ? dot([o.dir[0], o.dir[1], 0], face_dir(e)) > .3 : false
  switch (o.grp) {
    case HIT.HEAD: return back ? 'die_head_fwd' : 'die_head'
    case HIT.STOMACH: return 'die_gut'
    case HIT.LEFT_ARM: return 'die_left'
    case HIT.RIGHT_ARM: return 'die_right'
    case HIT.LEFT_LEG: return 'die_leg_l'
    case HIT.RIGHT_LEG: return 'die_leg_r'
    default: return back ? 'die_fwd' : 'die_chest'
  }
}

function pick_flinch_seq(o) {
  switch (o.grp) {
    case HIT.HEAD: return 'flinch_head'
    case HIT.STOMACH: return 'flinch_gut'
    case HIT.LEFT_ARM: return 'flinch_left'
    case HIT.RIGHT_ARM: return 'flinch_right'
    case HIT.LEFT_LEG: return 'flinch_leg_l'
    case HIT.RIGHT_LEG: return 'flinch_leg_r'
    default: return 'flinch_chest'
  }
}

function ouch(e, dmg, src, o = {}) {
  const mult = (o.type === 'bullet' || o.type === 'club') ? (e.hit_mults?.[o.grp] ?? (o.grp === HIT.HEAD ? 3 : 1)) : 1
  dmg *= mult
  const p = o.pos || e.pos
  if (o.type !== 'blast') {
    fx.blood(p, mul(o.dir || [0, 0, 1], -.4), o.grp === HIT.HEAD ? dmg * 1.4 : dmg, e.yel)
    if (!e.dead || Math.random() < .4) fx.bleed(p, o.dir || [0, 0, -1], e.yel)
  }
  if (o.type === 'bullet') g.snd.play('flesh' + irnd(1, 2), { pos: p, vol: .7, pitch: o.grp === HIT.HEAD ? 1.2 : 1 })
  e.hp -= dmg
  const gib_hp = e.gib_hp ?? -40
  if (e.dead) { if (e.hp < gib_hp - 15) { e.gone = true; fx.gib(e, o.dir) } return }
  if (e.hp <= 0) {
    e.dead = true; e.solid = 0; e.died = g.time
    if (e.hp < gib_hp || (o.type === 'blast' && dmg > 65)) { e.gone = true; fx.gib(e, o.dir); drop_loot(e); return }
    set_seq(e, pick_death_seq(e, o), true, .45)
    g.snd.play(e.snd + '_die', { pos: e.pos, vol: 1, pitch: e.pit })
    drop_loot(e)
    after(1, () => { if (!e.gone) { const h = e.hull === 3 ? 18 : 36; e.mins = [-20, -20, -h]; e.maxs = [20, 20, -h + 14]; e.solid = 1 } })
    return
  }
  if (src && src !== e && (src === g.p || src.mob) && is_foe(e, src)) { e.en = src; e.last = [...src.pos]; e.seen = g.time }
  shout(e, e.snd + '_pain', .9)
  if (dmg >= e.flin && !(e.fl_t > g.time) && e.ground && e.st !== 'jump') {
    e.fl_t = g.time + 1.3; e.st = 'flinch'
    set_seq(e, pick_flinch_seq(o), true, .35)
  }
}

function drop_loot(e) {
  if (!e.drop_cls || !reg[e.drop_cls]) return
  spawn(e.drop_cls, { origin: add(e.pos, [0, 0, 4]).join(' '), angle: rnd(360) })
}

function mob_tick(e, dt) {
  const a = e.an
  a.t += dt; a.bl = Math.max(0, a.bl - dt * 5)
  if (!e.ground || e.vel[2] > 1) {
    const tr = toss(e, dt, 1, 0, e.hull)
    if (tr) {
      if (tr.n[2] > .7) { e.ground = tr.ent || 'world'; e.vel = [0, 0, 0] }
    } else e.ground = null
    e.rest = false
  } else if (len2d(e.vel) > 5) { const v = e.vel; step(e, vec_angs([v[0], v[1], 0])[1], len2d(v) * dt); e.vel = mul(v, Math.max(0, 1 - 8 * dt)) }
  else if (e.ground !== 'world' && !e.dead) { const t = trace(e.pos, add(e.pos, [0, 0, -2]), e.hull, { skip: e }); if (t.frac === 1) e.ground = null }
  if (e.dead) return

  if (g.time > e.think_t) {
    e.think_t = g.time + .1
    const zz = e.zz && napping(e), q = zz ? null : look(e)
    if (q) { if (!e.en) shout(e, e.snd + '_alert'); if (e.en !== q) e.en_t = g.time; e.en = q; e.last = [...q.pos]; e.seen = g.time }
    else if (!e.en && (!zz || dist(g.noise?.pos || e.pos, e.pos) < 450) && g.noise && g.time - g.noise.t < .15 && dist(g.noise.pos, e.pos) < g.noise.rad && !g.cv.notarget && !g.p.dead) {
      e.yaw_t = vec_angs(sub(g.noise.pos, e.pos))[1]
      if (Math.random() < .35 || e.ai_type === 'ranged') { e.en = g.p; e.last = [...g.noise.pos]; e.en_t = g.time; shout(e, e.snd + '_alert') }
    }
    if (e.en && (e.en.dead || e.en.gone || g.time - e.seen > 25)) { e.en = null; e.yaw_t = e.ang[1]; e.st = null }
    e.los = e.en && g.time - e.seen < .15
  }
  if (e.st === 'flinch') { if (seq_done(e)) e.st = null; return }
  if (!e.en) { if (!e.st) { set_seq(e, 'idle'); turn(e, dt, 160) } else e.ai(e, dt); if (Math.random() < dt * .07) shout(e, e.snd + '_idle', 8); return }
  e.ai(e, dt)
}

const face_en = e => { e.yaw_t = vec_angs(sub(e.last, e.pos))[1] }
const reach = (e, r) => {
  if (!e.en) return false
  const [a, b] = bb(e.en), c = e.pos.map((x, k) => clamp(x, a[k], b[k]))
  return dist([c[0], c[1], 0], [e.pos[0], e.pos[1], 0]) < r && a[2] < e.pos[2] + 50 && b[2] > e.pos[2] - 50
}

function strike(e, r, d, pn) {
  if (!e.en || e.en.dead || !reach(e, r) || facing(e, e.en.pos) < .35) return g.snd.play('claw_miss', { pos: e.pos, vol: .7, pitch: rnd(.9, 1.1) })
  g.snd.play('claw_hit', { pos: e.pos, vol: .9, pitch: rnd(.9, 1.1) })
  hurt(e.en, d, e, { dir: face_dir(e), pos: add(e.en.pos, [0, 0, 10]), type: 'slash' })
  if (e.en === g.p && pn) g.p.punch = add(g.p.punch, pn)
}

function pick_attack(atks) {
  const tot = atks.reduce((a, x) => a + (x.weight || 1), 0)
  let r = Math.random() * tot
  for (const x of atks) if ((r -= (x.weight || 1)) <= 0) return x
  return atks[0]
}

const melee_ai = (e, dt) => {
  if (e.st === 'atk') {
    turn(e, dt, 150)
    const ak = e.cur_atk
    if (!e.sw && e.an.t >= (ak.hit_t || .38)) { e.sw = 1; strike(e, ak.range || 58, ak.dmg || 14, ak.punch || [5, 0, -12]) }
    if (seq_done(e)) { e.st = null; e.wt = g.time + rnd(.1, .45) }
    return
  }
  if (e.los && reach(e, 46)) {
    face_en(e); turn(e, dt, 240)
    if (g.time > (e.wt || 0) && facing(e, e.en.pos) > .68) {
      const ak = e.cur_atk = pick_attack(e.attacks)
      e.st = 'atk'; e.sw = 0
      set_seq(e, ak.seq, true, .35)
      shout(e, e.snd + '_atk', 1.1)
    } else set_seq(e, 'idle')
    return
  }
  if (!e.los && dist(e.pos, e.last) < 46) { set_seq(e, 'idle'); return }
  set_seq(e, e.hp < e.max_hp * .65 || dist(e.pos, e.last) < 380 ? 'run' : 'walk')
  walk_to(e, e.last, dt); turn(e, dt, 240)
}

function npc_fire(e) {
  const m = mdls[e.mdl], mz = m ? m.att_pos('muz', e.mats) : add(e.pos, [0, 0, 22]), from = add(e.pos, [0, 0, 20])
  const at = e.en ? add(e.en.pos, [0, 0, e.en === g.p ? g.p.eye * .6 : 8]) : e.last
  const wide = e.en === g.p && g.time - (e.en_t || 0) < 1 ? e.spread * 1.8 : e.spread
  bullet(e, from, norm(sub(at, from)), wide, e.fire_dmg, { trc: e.shots & 1 ? null : mz })
  fx.spr('muzzle', mz, 8, .06, { fr0: irnd(0, 2), fr1: 0, add: 1, rot: rnd(6) }); fx.dlight(mz, 150, [1, .75, .35], .06)
  fx.throw_junk('casing', add(from, mul(face_dir(e), 12)), [rnd(-40, 40), rnd(-40, 40), 110], { t: 3, snd: 'brass' })
  g.snd.play(e.fire_snd, { pos: e.pos, vol: .95, pitch: rnd(.94, 1.04) })
}

function pick_spot(e, hide) {
  for (let i = 0; i < 10; i++) {
    const y = rnd(360), d = rnd(90, 300), to = add(e.pos, [Math.cos(y) * d, Math.sin(y) * d, 0]), t = trace(e.pos, to, 1, { skip: e })
    if (t.frac * d < 70) continue
    const q = ma(e.pos, t.frac * .85, sub(to, e.pos)), f = trace(q, add(q, [0, 0, -60]), 1, { skip: e })
    if (f.frac === 1) continue
    const see = visible(add(q, [0, 0, 20]), add(e.last, [0, 0, 20]), e)
    if (see !== hide) return q
  }
  return null
}

const ranged_ai = (e, dt) => {
  const d = e.en ? dist(e.pos, e.last) : 0
  if (e.st === 'melee') {
    turn(e, dt, 300)
    const ml = e.melee_cfg
    if (!e.sw && e.an.t >= (ml.hit_t || .3)) { e.sw = 1; strike(e, ml.range || 48, ml.dmg || 12, ml.punch || [7, 0, -6]) }
    if (seq_done(e)) e.st = null
    return
  }
  if (e.st === 'reload') { if (seq_done(e)) { e.st = null; e.mag = e.max_mag } return }
  if (e.st === 'burst') {
    face_en(e); turn(e, dt, 280)
    if (facing(e, e.last) < .9) return
    if (g.time < e.sht) return
    if (e.shots-- > 0 && e.mag > 0 && e.los) {
      e.sht = g.time + e.fire_rate; e.mag--
      set_seq(e, 'shoot', true, .2)
      npc_fire(e)
    } else {
      e.st = null; e.wt = g.time + rnd(.4, 1)
      if (Math.random() < .5) { e.spot = pick_spot(e, Math.random() < .35); e.sp_t = g.time + 2.2 }
    }
    return
  }
  if (!e.en) { e.st = null; return }
  if (e.mag <= 0) {
    if (!e.rl) { e.rl = 1; e.spot = pick_spot(e, true); e.sp_t = g.time + 1.8 }
    if (!e.spot) { e.rl = 0; e.st = 'reload'; set_seq(e, 'reload', true, .4); g.snd.play('clip_out', { pos: e.pos }); shout(e, e.snd + '_reload', 2); return }
  }
  if (e.los && reach(e, 42)) { face_en(e); e.st = 'melee'; e.sw = 0; set_seq(e, e.melee_cfg.seq, true, .3); return }
  if (e.spot) {
    if (g.time > e.sp_t || dist([e.pos[0], e.pos[1], 0], [e.spot[0], e.spot[1], 0]) < 22) { e.spot = null; return }
    set_seq(e, 'run'); walk_to(e, e.spot, dt); turn(e, dt, 420)
    return
  }
  if (e.los) {
    face_en(e); turn(e, dt, 320)
    if (g.time > (e.wt || 0) && g.time - (e.en_t || 0) > .35) {
      e.st = 'burst'; e.shots = irnd(e.burst[0], e.burst[1]); e.sht = g.time + .08
    } else set_seq(e, d > 850 ? 'run' : 'aim')
    if (d > 850) walk_to(e, e.last, dt)
    return
  }
  if (d < 50) { set_seq(e, 'idle'); e.yaw_t ??= e.ang[1] + 120; turn(e, dt, 120); if (Math.random() < dt) e.yaw_t = rnd(360); return }
  set_seq(e, d > 260 ? 'run' : 'walk'); walk_to(e, e.last, dt); turn(e, dt, 380)
}

export function define_enemy(cls, cfg) {
  const gun = cfg.type === 'ranged' && CONFIG.weapons
  reg[cls] = (e, kv) => {
    const hull = cfg.hull ?? 1, wid = cfg.wid ?? 14, h = hull === 3 ? 18 : 36
    Object.assign(e, {
      mob: true, flesh: true, solid: 2, hull, wid,
      mdl: cfg.mdl, team: cfg.team || 'foe', foes: cfg.foes || ['you'],
      hp: cfg.hp || 50, max_hp: cfg.hp || 50, gib_hp: cfg.gib_hp ?? -40,
      eyes: cfg.eyes ?? 26, flin: cfg.flinch_dmg ?? 8, yel: !!cfg.yellow_blood,
      snd: cfg.snd || 'zombie', hit_mults: cfg.hit_mults,
      ai_type: gun ? 'ranged' : 'melee',
      ai: cfg.ai || (gun ? ranged_ai : melee_ai),
      attacks: cfg.attacks || (cfg.melee && [cfg.melee]) || [{ seq: 'atk_right', hit_t: .38, range: 56, dmg: 14, punch: [5, 0, -12] }],
      melee_cfg: cfg.melee || { seq: 'atk_melee', hit_t: .31, range: 48, dmg: 12, punch: [7, 0, -8] },
      fire_snd: cfg.fire_snd || 'pistol', fire_dmg: cfg.fire_dmg ?? 6, fire_rate: cfg.fire_rate ?? .22,
      spread: cfg.spread ?? .055, burst: cfg.burst || [2, 4], mag: cfg.mag ?? 15, max_mag: cfg.mag ?? 15,
      drop_cls: cfg.drop || null,
      yaw_i: +(kv.angle || 0), ground: 'world', zz: !kv.awake, next: g.time + rnd(.1, .5), think_t: 0, seen: 0,
      an: { seq: 'idle', t: rnd(1), old: null, ot: 0, bl: 0 },
      mats: new Float32Array(64 * 12)
    })
    e.mins = [-wid, -wid, -h]; e.maxs = [wid, wid, h]
    const t = trace(e.pos, add(e.pos, [0, 0, -200]), e.hull, { skip: e, no_mon: 1 })
    if (!t.start_solid) e.pos = t.end
    e.alert = q => { if (!e.en && q && !q.dead && q !== e && (q === g.p || q.mob)) { e.en = q; e.last = [...q.pos]; e.seen = g.time; shout(e, e.snd + '_alert') } }
    e.on_hurt = (d, src, op) => ouch(e, d, src, op)
    e.use = (a, t2) => { if (t2) e.alert(g.p) }
    e.tick = dt => mob_tick(e, dt)
  }
}

for (const [cls, cfg] of Object.entries(ENEMIES)) define_enemy(cls, cfg)
