import { g, reg, spawn, is_lit, sync_lights, after, trace, use_targets, fire, hurt, touching, blast, toss, ready, flick_on } from './g.js'
import { add, sub, mul, ma, dot, len, dist, rnd, irnd, rvec, ang_vecs, clamp, m34, m34_pt } from './vec.js'
import * as fx from './fx.js'
import { give } from './player.js'
import { reach_for } from './reach.js'
import { GUNS } from './guns.js'
import { MATERIALS, AMMO_TYPES, PROPS, CONFIG } from './content.js'

const num = (kv, k, d = 0) => kv[k] === undefined || kv[k] === '' ? d : +kv[k]
const vec = s => s.split(' ').map(Number)

const stuck = q => trace(q.pos, q.pos, q.hull, { skip: q, no_mon: 1 }).start_solid

function push(e, d) {
  e.pos = add(e.pos, d)
  for (const q of g.ents) {
    if (q === e || q.gone || (q.solid !== 2 && !q.item)) continue
    const ride = q.ground === e
    if (!ride && !(touching(e, q, 1) && stuck(q))) continue
    const old = q.pos
    q.pos = add(q.pos, d)
    if (!stuck(q)) continue
    q.pos = old
    if (!stuck(q)) continue
    e.pos = sub(e.pos, d)
    return q
  }
  return null
}

function go_to(e, dst, spd, done) { Object.assign(e, { dst, mspd: spd, arrive: done }) }

function move_tick(e, dt) {
  if (!e.dst) return
  const d = sub(e.dst, e.pos), l = len(d), s = e.mspd * dt
  const who = push(e, l <= s ? d : mul(d, s / l))
  if (who) return e.blocked?.(who)
  if (l <= s) { const f = e.arrive; e.dst = null; f?.() }
}

const mdir = e => e.mang[1] === -1 ? [0, 0, 1] : e.mang[1] === -2 ? [0, 0, -1] : ang_vecs(e.mang).f

const fixture = (e, kv) => { if (kv.lit_by) e.tick = () => { const l = g.lights[kv.lit_by]; e.frame = l && (!is_lit(kv.lit_by) || l.flick && !flick_on()) ? 0 : 1 } }

reg.func_wall = (e, kv) => {
  e.brush(3)
  e.use = () => { e.frame ^= 1 }
  fixture(e, kv)
}
reg.func_wall_toggle = e => { e.brush(3); e.use = () => { e.off = !e.off; e.solid = e.off ? 0 : 3 }; if (e.sf & 1) e.use() }
reg.func_illusionary = (e, kv) => { e.brush(0); fixture(e, kv) }
reg.func_water = e => { e.brush(0); e.water = true }
reg.func_ladder = e => { e.brush(0); e.ladder = true; e.hide = true }
reg.func_plat = reg.func_wall
reg.func_rotating = (e, kv) => {
  e.brush(3)
  const s = num(kv, 'speed', 100)
  e.on = !!(e.sf & 1)
  e.use = () => { e.on = !e.on }
  e.tick = dt => { if (e.on) e.ang = ma(e.ang, s * dt, e.sf & 4 ? [0, 0, 1] : e.sf & 8 ? [1, 0, 0] : [0, 1, 0]) }
}

const waiting = (e, kv, open, shut) => {
  let was = !kv.needs || null
  return () => {
    if (!kv.needs) return
    const on = ready(kv.needs)
    if (was !== null && on !== was) {
      if (!+kv.auto) { if (on) g.snd.play('handle', { pos: e.mid() }) } else on ? open() : shut()
    }
    was = on
  }
}

reg.func_door = (e, kv) => {
  e.brush(e.sf & 8 ? 0 : 3)
  if (e.gone) return
  const dir = mdir(e), sz = sub(e.maxs, e.mins), lip = num(kv, 'lip', 8)
  const shut = [...e.pos], open = ma(shut, Math.abs(dot(dir, sz)) - lip, dir), spd = num(kv, 'speed', 100), wait = num(kv, 'wait', 4)
  const [snd, end] = [['door_go', 'door_stop'], ['door_open', 'door_shut'], ['door_big', 'door_clunk']][num(kv, 'movesnd')] || ['door_go', 'door_stop']
  const hit = num(kv, 'dmg', 5)
  e.mat = 'metal'; e.st = 'shut'
  const opened = () => { e.st = 'open'; g.snd.play(end, { pos: e.mid() }); use_targets(e, e.act); if (wait >= 0) e.next = g.time + wait }
  const shutd = () => { e.st = 'shut'; g.snd.play(end, { pos: e.mid() }) }
  const go = () => { e.st = 'opening'; g.snd.play(snd, { pos: e.mid() }); go_to(e, open, spd, opened) }
  const back = () => { e.st = 'closing'; g.snd.play(snd, { pos: e.mid() }); go_to(e, shut, spd, shutd) }
  e.think = () => { if (e.st === 'open') back() }
  e.use = (act, trig) => {
    e.act = act
    if ((kv.locked || !ready(kv.needs)) && !trig || (e.name && !trig)) { if (!(e.lk > g.time)) { e.lk = g.time + 1; g.snd.play('locked', { pos: e.mid() }) } return }
    if (e.st === 'shut' || e.st === 'closing') go()
    else if (e.st === 'open' && (e.sf & 32 || trig)) back()
  }
  e.touch = q => { if (!e.name && !kv.locked && ready(kv.needs) && !(e.sf & 256) && (q.mob || q === g.p) && e.st !== 'opening' && e.st !== 'open') e.use(q) }
  e.usable = !e.name
  e.blocked = q => {
    if (hit && g.time > (e.bt || 0)) { e.bt = g.time + .5; hurt(q, hit, e, { type: 'crush' }) }
    if (wait >= 0) e.st === 'closing' ? go() : back()
  }
  const wired = waiting(e, kv, go, back)
  e.tick = dt => { wired(); move_tick(e, dt) }
}

reg.func_fall = (e, kv) => {
  e.brush(0)
  if (e.gone) return
  const base = [...e.pos], to = vec(kv.fall || '0 0 -8'), tip = vec(kv.tip || '0 0 90')
  let t = -1
  e.use = () => { if (t < 0) t = 0 }
  fixture(e, kv)
  const lit = e.tick
  e.tick = dt => {
    lit?.()
    if (t < 0 || t >= 1) return
    t = Math.min(1, t + dt / .5)
    const k = t * t
    e.pos = ma(base, k, to); e.ang = mul(tip, k)
    if (t < 1) return
    if (kv.lit_by && g.lights[kv.lit_by]) g.lights[kv.lit_by].on = false
    if (kv.state) (g.lights[kv.state] ||= { on: false }).on = true
    sync_lights()
    fx.sparks(e.pos, [0, 0, 1], 18); fx.dlight(e.pos, 120, [.8, .8, 1], .15)
  }
}

reg.func_blind = (e, kv) => {
  e.brush(0)
  if (e.gone) return
  const top = e.maxs[2], h = top - e.mins[2], lo = num(kv, 'stack', 8) / h, spd = num(kv, 'speed', 55) / h
  let d = clamp(num(kv, 'start', 1), lo, 1), to = d, rail = null
  e.usable = !e.name; e.mat = 'carpet'
  e.use = () => {
    to = to > .5 ? lo : 1
    g.snd.play('blind', { pos: [...e.mid().slice(0, 2), top - h * d], pitch: to === 1 ? .94 : 1.06 })
  }
  e.tick = dt => {
    rail ||= g.ents.find(q => q.name === kv.rail)
    d = to > d ? Math.min(to, d + spd * dt) : Math.max(to, d - spd * dt)
    e.squash = [d, top]
    if (rail) rail.pos = [0, 0, h * (1 - d)]
  }
  e.down = () => d
}

reg.func_door_rotating = (e, kv) => {

  e.brush(e.sf & 8 ? 0 : 3)
  if (e.gone) return
  const deg = num(kv, 'distance', 90), spd = num(kv, 'speed', 100), wait = num(kv, 'wait', 4), swing = num(kv, 'swing')
  const mn = e.mins, mx = e.maxs, c = mul(add(mn, mx), .5)
  e.slab = [mn, mx]
  e.st = 0; e.t = 0; e.sg = 1; e.mat = 'wood'; e.usable = !e.name

  const cab = e.sf & 8, snd = n => g.snd.play(n, { pos: e.mid() })
  let slam = 0
  const open = (act, quiet) => {
    const d = act?.pos ? sub(act.pos, e.pos) : [0, 0, 0]
    if (e.st === 0) e.sg = swing || (c[0] * d[1] - c[1] * d[0] > 0 ? -1 : 1)
    e.st = 1; slam = 0
    if (!quiet) snd(cab ? 'door_open' : 'handle')
  }
  const shut = () => { e.st = 3; slam = 0; if (cab) snd('door_open') }

  const mates = f => { for (const q of kv.pair ? g.ents : [e]) if (q === e || q.kv?.pair === kv.pair) f(q) }
  e.open = open; e.shut = shut
  e.use = act => {
    if (kv.locked || !ready(kv.needs)) { if (!(e.lk > g.time)) { e.lk = g.time + 1; snd('locked') } return }
    const opn = e.st === 0 || e.st === 3
    mates(q => opn ? q.open(act, q !== e) : q.shut())
  }
  e.touch = q => { if (e.st === 0 && !e.name && !(e.sf & 256) && (q === g.p || q.mob)) { if (q === g.p && !kv.locked && ready(kv.needs)) reach_for(q, e, true); e.use(q) } }
  e.think = () => { if (e.st === 2) shut() }

  const refit = () => {
    const m = m34(e.ang, [0, 0, 0]), ps = [0, 1, 2, 3].map(i => m34_pt(m, [i & 1 ? mx[0] : mn[0], i & 2 ? mx[1] : mn[1], 0]))
    e.mins = [Math.min(...ps.map(p => p[0])), Math.min(...ps.map(p => p[1])), mn[2]]
    e.maxs = [Math.max(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1])), mx[2]]
  }
  const wired = waiting(e, kv, () => mates(q => q.open(g.p, q !== e)), () => mates(q => q.shut()))
  const jammed = q => touching(e, q, 60) && stuck(q)
  e.tick = dt => {
    wired()
    if (e.st !== 1 && e.st !== 3) return
    const was = e.t
    e.t = clamp(e.t + (e.st === 1 ? spd : -spd) * dt, 0, deg)
    e.ang = [0, e.t * e.sg, 0]
    if (e.solid && g.ents.some(q => (q === g.p || q.box) && jammed(q))) { e.t = was; e.ang = [0, was * e.sg, 0]; return }
    refit()

    if (!cab && e.st === 3 && !slam && e.t <= spd * .25) { slam = 1; snd('door_close') }
    if (e.t === deg) { e.st = 2; if (wait >= 0) e.next = g.time + wait } else if (!e.t) { e.st = 0; if (cab) snd('door_shut') }
  }
}

reg.func_button = (e, kv) => {
  e.brush(3)
  const wait = num(kv, 'wait', 1)
  e.mat = 'metal'; e.usable = true
  e.use = act => {
    if (e.on) return
    e.on = true; e.frame = 1
    g.snd.play('button', { pos: e.mid() })
    use_targets(e, act)
    if (wait >= 0) e.next = g.time + Math.max(.1, wait)
  }
  e.think = () => { e.on = false; e.frame = 0 }

  if (e.sf & 32) {
    e.solid = 0
    e.use = act => { g.snd.play(g.lights[e.target]?.on ? 'switch_off' : 'switch_on', { pos: e.mid() }); use_targets(e, act) }

    const th = kv.throw && vec(kv.throw)
    let k = null
    e.tick = dt => {
      const on = e.frame = g.lights[e.target]?.on ? 1 : 0
      if (th) e.pos = mul(th, k = k === null ? 1 - on : clamp(k + (on ? -12 : 12) * dt, 0, 1))
    }
  }
  if (e.sf & 256) e.touch = q => q === g.p && e.use(q)
  if (num(kv, 'health')) e.on_hurt = () => e.use(g.p)
}

const charger = (snd, get) => e => {
  e.brush(3)
  let juice = 75, acc = 0
  e.usable = true
  e.hold = dt => {
    if (juice <= 0) { if (!(e.lk > g.time)) { e.lk = g.time + .6; g.snd.play('deny', { pos: e.mid() }) } return }
    acc += dt
    while (acc > .1) {
      acc -= .1
      if (juice > 0 && get()) { juice--; if (!(e.hum > g.time)) { e.hum = g.time + .42; g.snd.play(snd, { pos: e.mid(), vol: .6 }) } }
    }
    if (juice <= 0) e.frame = 1
  }
}
reg.func_healthcharger = charger('charge_hp', () => { if (g.p.hp >= 100) return 0; g.p.hp = Math.min(100, g.p.hp + 1); return 1 })
reg.func_recharge = charger('charge_ap', () => { if (g.p.ap >= 100) return 0; g.p.ap = Math.min(100, g.p.ap + 1); return 1 })

const MAT_IDX = ['glass', 'wood', 'metal', 'flesh', 'conc', 'conc', 'metal', 'glass', 'conc']
const LOOT = [null, 'item_battery', 'item_healthkit', 'ammo_9mm', 'weapon_pistol']

function shatter_ent(e, act, mag = 0) {
  if (e.gone) return
  e.gone = true
  const c = e.mid(), s = sub(e.maxs, e.mins), n = clamp(s[0] * s[1] * s[2] / 5000 + (s[0] * s[1] + s[1] * s[2] + s[0] * s[2]) / 900, 4, 20)
  const mat = MATERIALS[e.mat] || MATERIALS.conc || {}
  const md = mat.debris || 'chunk_rock'
  for (let i = 0; i < n; i++) fx.throw_junk(md, [0, 1, 2].map(k => c[k] + rnd(-.45, .45) * s[k]), add(mul(e.hit_dir || [0, 0, 0], rnd(40, 160)), add(rvec(90), [0, 0, 60])), { t: rnd(3, 7) })
  g.snd.play(mat.bust || 'bust_metal', { pos: c, vol: 1 })
  use_targets(e, act)
  if (mag) { fx.explode(c); blast(c, mag, mag * 2.5, act, e) }
}

reg.func_breakable = (e, kv) => {
  e.brush(3)
  if (e.gone) return
  e.mat = MAT_IDX[num(kv, 'material')] || 'conc'; e.hp = num(kv, 'health', 20)
  const bust = act => {
    shatter_ent(e, act, num(kv, 'explodemagnitude'))
    const it = LOOT[num(kv, 'spawnobject')]
    if (it && reg[it]) spawn(it, { origin: e.mid().join(' ') })
  }
  e.use = act => bust(act)
  e.on_hurt = (d, src, o) => {
    if (e.sf & 1) return
    e.hit_dir = o.dir
    if ((e.hp -= d) <= 0) bust(src)
    else if (e.mat !== 'glass') g.snd.play((MATERIALS[e.mat] || MATERIALS.conc)?.hit || 'hit_conc', { pos: e.mid(), vol: .6 })
  }
}

const trig = (e, fn) => { e.brush(1); e.hide = true; e.touch = fn }
reg.trigger_once = e => trig(e, q => { if (q === g.p && !e.gone) { e.gone = true; use_targets(e, q) } })
reg.trigger_multiple = (e, kv) => trig(e, q => { if (q === g.p && !(e.wt > g.time)) { e.wt = g.time + num(kv, 'wait', 1); use_targets(e, q) } })
reg.trigger_hurt = (e, kv) => trig(e, q => { if (!(q.th > g.time)) { q.th = g.time + .5; hurt(q, num(kv, 'dmg', 10) / 2, e, { type: 'burn' }) } })
reg.trigger_push = (e, kv) => trig(e, q => { if (q.vel) { q.vel = add(q.vel, mul(mdir(e), num(kv, 'speed', 40) * .1)); q.ground = null } })
reg.trigger_teleport = (e, kv) => trig(e, q => {
  const d = g.ents.find(x => x.name === kv.target)
  if (d && q === g.p) { q.pos = add(d.pos, [0, 0, 37]); q.vel = [0, 0, 0]; g.view_ang[1] = d.ang[1] }
})
reg.trigger_gravity = reg.trigger_cdaudio = e => { e.gone = true }
reg.trigger_endsection = e => trig(e, q => { if (q === g.p && !g.over) g.on_end?.() })
reg.trigger_changelevel = (e, kv) => trig(e, q => { if (q === g.p && !g.over) g.on_changelevel ? g.on_changelevel(kv.map) : g.on_end?.() })
reg.trigger_relay = e => { e.use = act => use_targets(e, act) }
reg.trigger_auto = e => { after(.2, () => use_targets(e, e)) }
reg.info_teleport_destination = reg.info_target = reg.info_landmark = () => {}

reg.multi_manager = (e, kv) => {
  const skip = new Set(['classname', 'origin', 'targetname', 'wait', 'spawnflags', 'angle', 'angles'])
  e.use = act => { for (const k in kv) if (!skip.has(k)) after(+kv[k], () => fire(k.split('#')[0], act)) }
}

reg.monstermaker = (e, kv) => {
  e.use = () => {
    if (g.ents.some(q => q.solid === 2 && dist(q.pos, e.pos) < 50)) return after(1, () => e.use())
    fx.spr('flare', e.pos, 60, .5, { add: 1, c: [.4, 1, .7, 1] }); fx.dlight(e.pos, 180, [.3, 1.2, .7], .6, 250)
    for (let i = 0; i < 5; i++) fx.bolt(e.pos, add(e.pos, rvec(80)), [.4, 1, .7], .3, { noise: 9 })
    g.snd.play('warp', { pos: e.pos, vol: 1 })
    after(.25, () => { const m = spawn(kv.monstertype, { origin: e.pos.join(' '), angle: kv.angle || 0 }); if (m) m.alert?.(g.p) })
  }
}

reg.env_explosion = (e, kv) => { e.use = act => { const m = num(kv, 'iMagnitude', 100); fx.explode(e.pos, clamp(m / 80, .6, 2)); if (!(e.sf & 1)) blast(e.pos, m, m * 2.5, act) } }
reg.env_shake = (e, kv) => { e.use = () => fx.shake(e.pos, num(kv, 'amplitude', 4), num(kv, 'duration', 1), num(kv, 'radius', 500)) }
reg.env_fade = (e, kv) => { e.use = () => { g.fade = { c: vec(kv.rendercolor || '0 0 0').map(x => x / 255), a: e.renderamt / 255, t: num(kv, 'duration', 1), life: num(kv, 'duration', 1) } } }
reg.env_spark = (e, kv) => {
  const go = () => { fx.sparks(e.pos, [0, 0, -.3], 14); fx.dlight(e.pos, 90, [.9, .8, .5], .1); g.snd.play('spark' + irnd(1, 2), { pos: e.pos, vol: .5 }) }
  e.on = !(e.sf & 32)
  e.use = () => { e.on = !e.on }
  e.next = 1 + rnd(1)
  e.think = () => { if (e.on && ready(kv.needs) && dist(e.pos, g.p.pos) < 1400) go(); e.next = g.time + (Math.random() < .5 ? rnd(.1, .3) : rnd(1, num(kv, 'MaxDelay', 4))) }
}
reg.env_beam = reg.env_lightning = (e, kv) => {
  const c = vec(kv.rendercolor || '255 255 255').map(x => x / 255), b = vec(kv.end || kv.origin || '0 0 0')
  e.use = () => { e.on = !e.on; e.next = g.time }
  e.think = () => {
    if (!e.on) return
    const tr = trace(b, add(b, mul(rvec(1), 260)), 0, { no_mon: 1 })
    fx.bolt(e.pos, tr.end, c, rnd(.08, .2), { noise: num(kv, 'noise', 10) * .5, w: num(kv, 'width', 4) })
    fx.sparks(tr.end, tr.n, 6); fx.dlight(tr.end, 140, c, .1)
    if (Math.random() < .5) g.snd.play('zap' + irnd(1, 2), { pos: tr.end, vol: .7, pitch: rnd(.8, 1.2) })
    if (dist(tr.end, g.p.pos) < 50) hurt(g.p, 8, e, { type: 'shock' })
    e.next = g.time + rnd(.05, .3)
  }
}
reg.env_sound = (e, kv) => { e.room = num(kv, 'roomtype'); e.rad = num(kv, 'radius', 200) }
reg.env_sprite = reg.env_glow = (e, kv) => {
  const c = vec(kv.rendercolor || '255 255 255').map(x => x / 255)
  e.on = true; e.use = () => { e.on = !e.on }
  e.glow = { c: c.some(x => x) ? c : [1, 1, 1], sz: 24 * num(kv, 'scale', 1) || 24 }
}
reg.ambient_generic = (e, kv) => {
  const all = e.sf & 1, once = e.sf & 32
  const o = () => ({ pos: all ? null : e.pos, vol: num(kv, 'health', 10) / 10, rad: num(kv, 'radius', 800), loop: !once, pitch: num(kv, 'pitch', 100) / 100 })
  e.use = () => { if (once) g.snd.play(kv.message, o()); else if (e.ch) { e.ch.stop(); e.ch = null } else e.ch = g.snd.play(kv.message, o()) }
  if (!(e.sf & 16)) after(.1, () => e.use())
}
reg.game_text = (e, kv) => { e.use = () => g.hud.title(kv.message) }
reg.infodecal = (e, kv) => {
  const d = kv.dir ? [vec(kv.dir)] : [[0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]]
  for (const q of d) { const t = trace(e.pos, ma(e.pos, 64, q), 0, { no_mon: 1 }); if (t.frac < 1 && !t.ent) { g.r.add_decal(/blood/.test(kv.texture) ? 'blood' : 'scorch', t.end, t.n, 22); break } }
  e.gone = true
}

reg.prop_row = (e, kv) => {
  const d = vec(kv.step)
  e.mdl = kv.model; e.row = num(kv, 'count', 1); e.solid = 0
  e.mats = new Float32Array(64 * 12)
  for (let i = 0; i < e.row; i++) m34([0, 0, 0], ma(e.pos, i, d), e.mats.subarray(i * 12, i * 12 + 12))
  e.mid_p = ma(e.pos, (e.row - 1) / 2, d)
}

reg.prop_dynamic = reg.cycler = (e, kv) => {
  e.mdl = (kv.model || '').replace(/^models\/|\.glb$|\.mdl$/gi, '')
  const w = num(kv, 'width', 12), h = num(kv, 'height', 36)
  e.solid = num(kv, 'solid', 2); e.mins = [-w, -w, 0]; e.maxs = [w, w, h]
  e.an = { seq: kv.sequence || 'idle', t: 0, old: null, ot: 0, bl: 0 }
  e.tick = dt => { e.an.t += dt }
}

export function define_prop(cls, cfg) {
  reg[cls] = (e, kv) => {
    const w = cfg.wid || 10, h = cfg.h || 32
    Object.assign(e, {
      mdl: cfg.mdl, mat: cfg.mat || 'wood', solid: cfg.solid ?? 2, hull: 0,
      mins: [-w, -w, 0], maxs: [w, w, h], hp: num(kv, 'health', cfg.hp || 0),
      usable: !!cfg.pushable, an: { seq: 'idle', t: 0, old: null, ot: 0, bl: 0 }
    })
    const t = trace(add(e.pos, [0, 0, 16]), add(e.pos, [0, 0, -128]), 0, { skip: e, no_mon: 1 })
    if (!t.start_solid && t.frac < 1) e.pos = t.end
    e.use = act => {
      if (!cfg.pushable || !act) return
      const f = ang_vecs(g.view_ang).f
      e.vel = add(e.vel, [f[0] * 170, f[1] * 170, 75]); e.rest = false
      e.av_y = (e.av_y || 0) + rnd(-180, 180)
      g.snd.play((MATERIALS[e.mat] || MATERIALS.conc)?.step + '1', { pos: e.mid(), vol: .5 })
    }
    e.on_hurt = (d, src, o) => {
      e.hit_dir = o.dir
      if (cfg.pushable && o.dir) {
        const k = clamp(d * 7, 45, 240)
        e.vel = add(e.vel, [o.dir[0] * k, o.dir[1] * k, Math.max(40, o.dir[2] * k + 55)])
        e.av_y = (e.av_y || 0) + rnd(-260, 260); e.rest = false
      }
      if (cfg.hp > 0 && (e.hp -= d) <= 0) shatter_ent(e, src)
    }
    e.tick = dt => {
      e.an.t += dt
      if (e.rest) return
      toss(e, dt, 1, .2)
      e.vel[0] *= Math.max(0, 1 - 4 * dt); e.vel[1] *= Math.max(0, 1 - 4 * dt)
      if (e.av_y) { e.ang[1] += e.av_y * dt; e.av_y *= Math.max(0, 1 - 5 * dt) }
    }
  }
}
for (const [cls, cfg] of Object.entries(PROPS)) define_prop(cls, cfg)

const item = (mdl, fn, snd = 'pickup') => e => {
  e.solid = 1; e.item = true; e.mdl = mdl; e.mins = [-16, -16, 0]; e.maxs = [16, 16, 16]; e.no_mon = 1
  e.touch = q => {
    if (q !== g.p || q.dead || e.gone || !fn(q)) return
    e.gone = true
    g.snd.play(snd, { vol: .8 })
    use_targets(e, q)
  }
  e.tick = dt => toss(e, dt)
}
reg.item_healthkit = item('w_medkit', p => { if (p.hp >= 100) return 0; p.hp = Math.min(100, p.hp + 15); g.hud.got('health'); return 1 }, 'medkit')
reg.item_battery = item('w_battery', p => { if (p.ap >= 100) return 0; p.ap = Math.min(100, p.ap + 15); g.hud.got('suit'); return 1 }, 'battery')
reg.item_longjump = item('w_battery', p => { if (p.has_lj) return 0; p.has_lj = 1; return 1 })

const armed = (...a) => { const f = item(...a); return e => { if (CONFIG.weapons) f(e); else e.gone = true } }
for (const [id, w] of Object.entries(GUNS)) if (w.world_mdl) reg['weapon_' + id] = armed(w.world_mdl, () => give(id), 'gunup')
for (const [id, a] of Object.entries(AMMO_TYPES)) {
  const n = typeof a === 'number' ? 20 : (a.box || 20), mdl = a.mdl || 'w_ammo'
  reg['ammo_' + id] = armed(mdl, () => give(null, id, n), 'ammo')
}
