import { dot, cross, add, sub, mul, ma, norm, len, ang_vecs, clamp } from './vec.js'
import { C_SOLID, C_WATER, C_LAVA } from './bsp.js'

export const JUMP = 1, DUCK = 2, FWD = 4, BACK = 8, LEFT = 16, RIGHT = 32, USE = 64, ATK = 128, ATK2 = 256, RELOAD = 512, RUN = 1024
const VIEW = 28, DVIEW = 12, DUCK_T = .4, STEP = 18, LJ = 268.3281572999747

const wet = c => c <= C_WATER && c >= C_LAVA
const half = p => p.ducked ? 18 : 36

export function pm_move(p, cmd, dt, env) {
  const v = env.v, hull = () => p.ducked ? 3 : 1, T = (a, b) => env.trace(a, b, hull())
  const btn = cmd.btn, hit = btn & ~p.old_btn
  p.dt = dt
  for (const k of ['duck_t', 'step_t', 'swim_t', 'wjump_t', 'lj_t']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt)

  p.ang = [...cmd.ang]
  const ax = ang_vecs(p.ang)
  let fm = cmd.fm, sm = cmd.sm, um = cmd.um
  const sp = Math.hypot(fm, sm, um), top = v.sv_maxspeed
  if (sp > top) { const s = top / sp; fm *= s; sm *= s; um *= s }

  if (p.noclip) {
    p.vel = add(add(mul(ax.f, fm * 2), mul(ax.r, sm * 2)), [0, 0, um * 2])
    p.pos = ma(p.pos, dt, p.vel); p.ground = null; p.water = 0; p.ladder = null
    p.old_btn = btn
    return
  }

  unstick()
  categorize()
  if (!p.ground) p.fall = -p.vel[2]
  const ld = p.dead ? null : env.ladder(p.pos, hull())
  duck()
  foot()

  if (ld && !p.wjump_t) ladder(ld)
  else {
    p.ladder = null
    walk()
  }
  p.punch = p.punch.map(a => { const l = Math.abs(a); return l < .001 ? 0 : Math.sign(a) * Math.max(0, l - (10 + l * .5) * dt) })
  p.old_btn = btn

  function walk() {
    const g = v.sv_gravity
    if (p.water < 2) p.vel[2] -= g * dt * .5
    if (p.wjump_t) {
      p.vel[0] = p.wdir[0]; p.vel[1] = p.wdir[1]
      if (!p.water) p.wjump_t = 0
      fly(); water()
      return
    }
    if (p.water >= 2) {
      if (p.water === 2) try_wjump()
      if (p.wjump_t) return fly()
      if (btn & JUMP) jump()
      swim(); categorize()
      return
    }
    if (btn & JUMP) jump()
    if (p.ground) { p.vel[2] = 0; friction() }
    if (p.ground) move_ground(); else move_air()
    categorize()
    if (p.water < 2) p.vel[2] -= g * dt * .5
    if (p.ground) p.vel[2] = 0
    land()
  }

  function water() {
    const h = half(p), was = p.water
    const at = z => env.cont([p.pos[0], p.pos[1], z])
    p.water = 0
    if (wet(at(p.pos[2] - h + 1))) {
      p.water = 1
      if (wet(at(p.pos[2]))) { p.water = 2; if (wet(at(p.pos[2] + p.eye))) p.water = 3 }
    }
    if (!was && p.water) env.snd('splash', .8); else if (was && !p.water) env.snd('wade', .6)
    return p.water > 1
  }

  function categorize() {
    water()
    if (p.vel[2] > 180) { p.ground = null; return }
    const tr = T(p.pos, ma(p.pos, -2, [0, 0, 1]))
    p.ground = tr.n[2] < .7 ? null : tr.ent || 'world'
    if (p.ground) {
      p.gnd_tr = tr
      p.wjump_t = 0
      if (p.water < 2 && !tr.start_solid && !tr.all_solid) p.pos = tr.end
    }
  }

  function unstick() {
    if (!T(p.pos, p.pos).start_solid) { p.safe = [...p.pos]; return }
    for (const z of [0, 1, 2, 4, 8, 18]) for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 2], [-2, 2], [2, -2], [-2, -2]]) {
      const q = add(p.pos, [x * 2, y * 2, z])
      if (!T(q, q).start_solid) { p.pos = q; return }
    }
    if (p.safe && !T(p.safe, p.safe).start_solid) p.pos = [...p.safe]
  }

  function friction() {
    const s = len(p.vel)
    if (s < .1) return
    const st = [p.pos[0] + p.vel[0] / s * 16, p.pos[1] + p.vel[1] / s * 16, p.pos[2] - half(p)]

    const edge = T(st, [st[0], st[1], st[2] - 34]).frac === 1 ? v.edgefriction : 1
    const k = Math.max(0, s - Math.max(s, v.sv_stopspeed) * v.sv_friction * edge * dt) / s
    p.vel = mul(p.vel, k)
  }

  function accel(dir, ws, a, cap = ws) {
    const add_s = Math.min(ws, cap) - dot(p.vel, dir)
    if (add_s <= 0) return
    const was = Math.hypot(p.vel[0], p.vel[1])
    p.vel = ma(p.vel, Math.min(add_s, a * ws * dt), dir)

    const now = Math.hypot(p.vel[0], p.vel[1]), lim = Math.max(was, ws)
    if (!v.sv_airgain && now > lim) { p.vel[0] *= lim / now; p.vel[1] *= lim / now }
  }

  function wish() {
    const f = norm([ax.f[0], ax.f[1], 0]), r = norm([ax.r[0], ax.r[1], 0])
    const w = add(mul(f, fm), mul(r, sm)), s = len(w)
    return [s ? mul(w, 1 / s) : w, Math.min(s, top)]
  }

  function move_ground() {
    const [d, s] = wish()
    p.vel[2] = 0
    accel(d, s, v.sv_accelerate)
    p.vel[2] = 0
    if (len(p.vel) < 1) { p.vel = [0, 0, 0]; return }
    const dst = [p.pos[0] + p.vel[0] * dt, p.pos[1] + p.vel[1] * dt, p.pos[2]]
    let tr = T(p.pos, dst)
    if (tr.frac === 1) { p.pos = tr.end; return }
    if (p.water) return fly()

    const o = [...p.pos], ov = [...p.vel]
    fly()
    const dp = [...p.pos], dv = [...p.vel]
    p.pos = o; p.vel = ov
    tr = T(p.pos, add(p.pos, [0, 0, STEP]))
    if (!tr.start_solid && !tr.all_solid) p.pos = tr.end
    fly()
    tr = T(p.pos, add(p.pos, [0, 0, -STEP]))
    const bad = tr.n[2] < .7
    if (!tr.start_solid && !tr.all_solid) p.pos = tr.end
    const a = (dp[0] - o[0]) ** 2 + (dp[1] - o[1]) ** 2, b = (p.pos[0] - o[0]) ** 2 + (p.pos[1] - o[1]) ** 2
    if (bad || a > b) { p.pos = dp; p.vel = dv } else p.vel[2] = dv[2]
  }

  function move_air() {
    const [d, s] = wish()
    accel(d, s, v.sv_airaccelerate, 30)
    fly()
  }

  function fly() {
    let left = dt, planes = [], prim = [...p.vel], orig = [...p.vel]
    for (let i = 0; i < 4; i++) {
      if (!p.vel[0] && !p.vel[1] && !p.vel[2]) break
      const tr = T(p.pos, ma(p.pos, left, p.vel))
      if (tr.all_solid) { p.vel = [0, 0, 0]; return }
      if (tr.frac > 0) { p.pos = tr.end; orig = [...p.vel]; planes = [] }
      if (tr.frac === 1) break
      if (tr.ent && tr.ent.touch) env.touch(tr.ent)
      left -= left * tr.frac
      planes.push(tr.n)
      if (!p.ground && planes.length === 1) {
        p.vel = clip_vel(orig, tr.n)
        orig = [...p.vel]
        continue
      }
      let j = 0
      for (; j < planes.length; j++) {
        const c = clip_vel(orig, planes[j])
        if (planes.every((q, k) => k === j || dot(c, q) >= 0)) { p.vel = c; break }
      }
      if (j === planes.length) {
        if (planes.length !== 2) { p.vel = [0, 0, 0]; break }
        const d = cross(planes[0], planes[1])
        p.vel = mul(d, dot(d, p.vel))
      }
      if (dot(p.vel, prim) <= 0) { p.vel = [0, 0, 0]; break }
    }
  }

  function swim() {
    let w = add(mul(ax.f, fm), mul(ax.r, sm))
    w[2] += !fm && !sm && !um ? -60 : um
    let s = len(w)
    if (s > top) { w = mul(w, top / s); s = top }
    s *= .8
    const sp0 = len(p.vel)
    let sp1 = 0
    if (sp0) { sp1 = Math.max(0, sp0 - dt * sp0 * v.sv_friction); p.vel = mul(p.vel, sp1 / sp0) }
    if (s >= .1 && s > sp1) { const d = norm(w); p.vel = ma(p.vel, Math.min(s - sp1, v.sv_accelerate * s * dt), d) }
    const dst = ma(p.pos, dt, p.vel), up = [dst[0], dst[1], dst[2] + STEP + 1], tr = T(up, dst)
    if (!tr.start_solid && !tr.all_solid && T(p.pos, tr.end).frac === 1) { p.pos = tr.end; return }
    fly()
  }

  function try_wjump() {
    if (p.wjump_t || p.vel[2] < -180) return
    const fv = [p.vel[0], p.vel[1], 0], s = len(fv), ff = norm([ax.f[0], ax.f[1], 0])
    if (s && dot(norm(fv), ff) < 0) return
    const st = add(p.pos, [0, 0, 8])
    let tr = env.trace(st, ma(st, 24, ff), 0)
    if (tr.frac >= 1 || Math.abs(tr.n[2]) > .1) return
    const n = tr.n, hi = [st[0], st[1], p.pos[2] + half(p) + 8 - 36 + 28]
    tr = env.trace(hi, ma(hi, 24, ff), 0)
    if (tr.frac < 1) return
    p.wdir = mul(n, -50); p.wjump_t = 2; p.vel[2] = 225; p.old_btn |= JUMP
  }

  function jump() {
    if (p.dead) return
    if (p.water >= 2) {
      p.ground = null; p.vel[2] = 100
      if (!p.swim_t) { p.swim_t = 1; env.snd('swim' + (1 + Math.random() * 2 | 0), .6) }
      return
    }
    if (!p.ground || (!(hit & JUMP) && !v.sv_autohop)) return
    if (v.sv_bhopcap) cap_hop()
    p.ground = null
    env.step(1)

    if (p.has_lj && btn & DUCK && p.ducking && len(p.vel) > 50) {
      p.punch[0] = -5
      p.vel = [ax.f[0] * 560, ax.f[1] * 560, Math.sqrt(2 * 800 * 56)]
    } else p.vel[2] = LJ
    p.vel[2] -= v.sv_gravity * dt * .5
  }

  function cap_hop() {
    const m = 1.7 * top, s = len(p.vel)
    if (s > m) p.vel = mul(p.vel, m / s * .65)
  }

  function duck() {
    if (p.dead) return
    if (p.ducked) { fm *= .333; sm *= .333; um *= .333 }
    if (btn & DUCK) {
      if (hit & DUCK && !p.ducked) { p.duck_t = 1; p.ducking = true }
      if (!p.ducking) return
      const t = 1 - p.duck_t
      if (t >= DUCK_T || !p.ground) {
        p.ducked = true; p.ducking = false; p.eye = DVIEW
        if (p.ground) { p.pos[2] -= 18; fix_duck(); categorize() }
      } else {
        const f = t / DUCK_T, s = f * f * (3 - 2 * f)
        p.eye = (DVIEW - 18) * s + VIEW * (1 - s)
      }
    } else if (p.ducking || p.ducked) unduck()
  }

  function unduck() {
    const q = [...p.pos]
    if (p.ground && p.ducked) q[2] += 18
    let tr = env.trace(q, q, p.ducked ? 3 : 1)
    if (tr.start_solid) return
    tr = env.trace(q, q, 1)
    if (tr.start_solid) return
    p.ducked = p.ducking = false; p.eye = VIEW; p.duck_t = 0; p.pos = q
    categorize()
  }

  function fix_duck() {
    for (let i = 0; i < 36 && T(p.pos, p.pos).start_solid; i++) p.pos[2]++
  }

  function ladder(l) {
    p.ladder = l.ent
    const floor = env.cont(add(p.pos, [0, 0, -half(p) - 1])) === C_SOLID
    let s = Math.min(200, top)
    if (p.ducked) s *= .333
    if (hit & JUMP) { p.vel = mul(l.n, 270); p.ladder = null; fly(); return }
    let f = 0, r = 0
    if (btn & BACK) f -= s
    if (btn & FWD) f += s
    if (btn & LEFT) r -= s
    if (btn & RIGHT) r += s
    if (f || r) {
      const w = add(mul(ax.f, f), mul(ax.r, r)), pr = norm(cross([0, 0, 1], l.n)), nd = dot(w, l.n)
      const lat = sub(w, mul(l.n, nd)), up = cross(l.n, pr)
      p.vel = add(lat, mul(up, -nd))
      if (floor && nd > 0) p.vel = ma(p.vel, 200, l.n)
    } else p.vel = [0, 0, 0]
    p.fall = 0
    fly()
  }

  function foot() {
    if (p.step_t > 0 || p.dead) return
    const s = len(p.vel), lad = p.ladder
    const slow = p.ducked || lad
    if (!(lad || p.ground) || !(s > 60) || (lad && Math.abs(p.vel[2]) < 20)) return
    const run = s >= (slow ? 80 : 210)
    p.step_t = lad ? .35 : run ? .3 : clamp(60 / s, .34, .6)
    if (p.ducked) p.step_t += .1
    env.step(lad ? .35 : p.water ? .4 : p.ducked ? .15 : run ? .6 : .35)
  }

  function land() {
    if (!p.ground || p.fall < 350) { if (p.ground) p.fall = 0; return }
    if (p.water) { p.fall = 0; return }
    let vol = .7
    if (p.fall > 580) { env.hurt((p.fall - 580) * 100 / (1024 - 580)); vol = 1 }
    env.step(vol)
    p.punch[2] = p.fall * .013
    if (p.punch[0] < 8) p.punch[0] = clamp(p.fall * .006, 0, 8)
    p.fall = 0
  }
}

export function clip_vel(a, n, ob = 1) {
  const b = dot(a, n) * ob
  return [0, 1, 2].map(i => { const c = a[i] - n[i] * b; return c > -.1 && c < .1 ? 0 : c })
}
