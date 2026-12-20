import { g, trace, hurt, in_water, after } from './g.js'
import { add, mul, ma, norm, ang_vecs, rnd, irnd, vec_angs } from './vec.js'
import * as fx from './fx.js'
import { ATK, ATK2, RELOAD } from './pm.js'
import { WEAPONS, AMMO_TYPES } from './content.js'

export const AMMO = Object.fromEntries(Object.entries(AMMO_TYPES).map(([k, v]) => [k, typeof v === 'number' ? v : v.max]))
export const GUNS = {}

const CONE = { 1: .00873, 2: .01745, 3: .02618, 4: .03490, 5: .04362, 6: .05234, 10: .08716 }

export const bullet = (src, from, dir, cone, dmg, o = {}) => {
  const ax = ang_vecs(vec_angs(dir)), c = CONE[cone] || cone
  let x, y
  do { x = rnd(-.5, .5) + rnd(-.5, .5); y = rnd(-.5, .5) + rnd(-.5, .5) } while (x * x + y * y > 1)
  const d = add(add(dir, mul(ax.r, x * c)), mul(ax.u, y * c)), tr = trace(from, ma(from, 8192, d), 0, { skip: src, bones: 1 })
  if (!in_water(from) && in_water(tr.end)) {
    let a = from, b = tr.end
    for (let i = 0; i < 10; i++) { const m = mul(add(a, b), .5); in_water(m) ? b = m : a = m }
    fx.splash(b, 8)
  }
  if (o.trc) fx.tracer(o.trc, tr.end)
  if (tr.ent?.on_hurt) hurt(tr.ent, dmg, src, { dir: norm(d), pos: tr.end, grp: tr.grp, type: 'bullet' })
  if (!tr.ent || !tr.ent.flesh) fx.bullet_hit(tr)
  return tr
}

const noise = (p, r) => { g.noise = { pos: [...p.pos], rad: r, t: g.time } }
const aim = p => ang_vecs(add(g.view_ang, p.punch)).f
const eye = p => add(p.pos, [0, 0, p.eye])

function flash(p, big = 1) {
  p.flash = { t: .05, fr: irnd(0, 2), rot: rnd(6), sz: 5 * big }
  fx.dlight(add(p.pos, add([0, 0, p.eye], mul(ang_vecs(g.view_ang).f, 30))), 190, [1.1, .85, .4], .06)
}

function eject_casing(p, mdl = 'casing', snd = 'brass') {
  const a = ang_vecs(g.view_ang), o = add(add(add(p.pos, [0, 0, p.eye - 8]), mul(a.f, 18)), mul(a.r, 7))
  fx.throw_junk(mdl, o, add(add(mul(a.r, rnd(50, 80)), mul(a.u, rnd(90, 130))), add(p.vel, mul(a.f, 20))), { snd, t: 4 })
}

export function define_weapon(id, cfg) {
  const is_melee = cfg.type === 'melee'
  const wdef = {
    id,
    name: cfg.name || id,
    slot: cfg.slot || 1,
    mdl: cfg.mdl,
    world_mdl: cfg.world_mdl || null,
    icon: cfg.icon || id,
    ammo: cfg.ammo || null,
    ammo2: cfg.ammo2 || null,
    clip: is_melee ? -1 : (cfg.clip ?? -1),
    def: cfg.def_ammo ?? cfg.clip ?? 1,
    rl: cfg.reload_time || 1.5,
    shells: !!cfg.shells,
    semi: !!cfg.semi,
    allow_wet: cfg.allow_wet ?? (is_melee || id === 'pistol'),
    gap: cfg.crosshair_gap ?? (is_melee ? 0 : 5),
    snd_out: cfg.snd_reload_out || 'clip_out',
    snd_in: cfg.snd_reload_in || 'clip_in',
    atk: cfg.atk || (is_melee ? (p, w) => {
      const a = eye(p), f = aim(p), rng = cfg.range || 50
      let tr = trace(a, ma(a, rng, f), 0, { skip: p, bones: 1 })
      if (tr.frac === 1) tr = trace(a, ma(a, rng * .75, f), 3, { skip: p })
      g.snd.play(cfg.snd_swing || 'swing', { vol: .7, pitch: rnd(.95, 1.08) })
      if (tr.frac === 1) { p.anim('miss'); w.next = g.time + (cfg.rate_miss || .48); return }
      p.anim('hit'); w.next = g.time + (cfg.rate_hit || .28)
      noise(p, 400)
      after(.06, () => {
        if (tr.ent?.on_hurt) hurt(tr.ent, cfg.dmg || 15, p, { dir: f, pos: tr.end, grp: tr.grp, type: 'club' })
        if (tr.ent?.flesh) g.snd.play(cfg.snd_flesh || ['melee_flesh1', 'melee_flesh2'], { vol: 1 })
        else {
          g.snd.play(cfg.snd_hit || ['melee_hit1', 'melee_hit2'], { vol: .9, pitch: rnd(.96, 1.04) })
          const t2 = trace(a, ma(a, rng + 8, f), 0, { skip: p, no_mon: 1 })
          if (t2.frac < 1 && !t2.ent) { g.r.add_decal('hit', t2.end, t2.n, 5); if (Math.random() < .5) fx.sparks(t2.end, t2.n, 4) }
        }
      })
    } : (p, w) => fire_hitscan(p, w, cfg, cfg.cone ?? .015, cfg.rate ?? .25, cfg.pellets || 1, 1, 'fire')),
    atk2: cfg.atk2 || (!is_melee && cfg.alt_rate ? (p, w) => fire_hitscan(p, w, cfg, cfg.alt_cone ?? (cfg.cone || .02) * 3, cfg.alt_rate, cfg.alt_pellets || cfg.pellets || 1, cfg.alt_use || 1, cfg.alt_anim || 'fire') : null)
  }
  GUNS[id] = wdef
  return wdef
}

function fire_hitscan(p, w, cfg, cone, rate, pellets, use, anim) {
  if (w.n > 0) w.n = Math.max(0, w.n - use)
  else if (cfg.ammo) p.ammo[cfg.ammo] = Math.max(0, p.ammo[cfg.ammo] - use)
  w.next = g.time + rate; w.rl = 0
  p.anim(anim); flash(p, pellets > 1 ? 1.4 : 1); noise(p, cfg.noise || 1200)
  if (cfg.casing) eject_casing(p, cfg.casing, cfg.casing_snd || 'brass')
  g.snd.play(cfg.snd_fire || 'pistol', { vol: .9, pitch: rnd(.97, 1.04) })
  for (let i = 0; i < pellets; i++) bullet(p, eye(p), aim(p), cone, cfg.dmg || 10)
  p.punch[0] += cfg.kick ?? -2
  if (cfg.kick_yaw) p.punch[1] += rnd(-cfg.kick_yaw, cfg.kick_yaw)
}

for (const [id, cfg] of Object.entries(WEAPONS)) define_weapon(id, cfg)

const dry = (p, w) => { w.next = w.next2 = g.time + .25; g.snd.play('dry', { vol: .6 }) }

export function gun_tick(p, btn, old) {
  const w = p.gun
  if (!w || p.dead) return
  const d = GUNS[w.id], dn = btn & ATK, dn2 = btn & ATK2
  if (!d) return

  if (p.swap && g.time >= p.swap.t) { p.set_gun(p.swap.to); p.swap = null; return }
  if (p.swap) return

  if (w.rl) {
    if (d.shells) return shell_tick(p, w, d, dn)
    if (g.time >= w.rl) {
      const n = Math.min(d.clip - w.n, p.ammo[d.ammo] || 0)
      w.n += n; p.ammo[d.ammo] -= n; w.rl = 0
    } else return
  }
  if (g.time < w.next) return
  const wet = p.water === 3
  if ((dn || dn2) && d.clip > 0 && wet && !d.allow_wet) return dry(p, w)
  if (dn2 && d.atk2 && (d.ammo2 || w.n > 0)) { if (!d.ammo2 || !(old & ATK2)) return d.atk2(p, w) }
  if (dn && (!d.semi || !(old & ATK))) {
    if (d.clip > 0 && w.n <= 0) { if (!p.ammo[d.ammo]) return dry(p, w); return reload(p, w, d) }
    if (d.clip < 0 && d.ammo && !p.ammo[d.ammo]) return
    return d.atk(p, w)
  }
  if (btn & RELOAD || (d.clip > 0 && w.n <= 0 && (p.ammo[d.ammo] || 0) > 0)) reload(p, w, d)
}

function reload(p, w, d) {
  if (d.clip < 0 || w.n >= d.clip || !(p.ammo[d.ammo] > 0)) return
  if (d.shells) { w.rl = 1; w.rt = g.time + .45; p.anim('rl_start'); return }
  w.rl = g.time + d.rl; p.anim('reload')
  g.snd.play(d.snd_out, { vol: .6 }); after(d.rl * .62, () => { if (p.gun === w && w.rl) g.snd.play(d.snd_in, { vol: .7 }) })
}

function shell_tick(p, w, d, fire) {
  if (g.time < w.rt) return
  if (fire && w.n > 0) { w.rl = 0; w.next = g.time; return }
  if (w.n < d.clip && p.ammo[d.ammo] > 0) {
    w.n++; p.ammo[d.ammo]--; w.rt = g.time + .5
    p.anim('rl_shell'); g.snd.play(d.snd_in, { vol: .7, pitch: rnd(.93, 1.07) })
  } else { w.rl = 0; w.next = g.time + .6; p.anim('rl_end') }
}
