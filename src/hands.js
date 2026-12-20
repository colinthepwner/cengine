import { g } from './g.js'
import { ma, add, sub, mul, len, ang_vecs, clamp, m34, m34_mul, m34_pt, m34_ipt } from './vec.js'
import { mdls } from './mdl.js'
import { click_lamp } from './loot.js'
import { ATK } from './pm.js'
import { reach_tick } from './reach.js'

const LOAD = .5, TAP = .34, HIT = .09, MID = 1.32
export const mk_tool = () => ({ up: 0, lag: [0, 0], was: null, tap: 0, due: false, sw: false, tip: -1, to: 1, load: 0, grip: null, rk: 0, fist: 0, at: null, yaw: 0, back: null, act: null })

export const full = p => !!(p.plug || p.tool.grip)

export function flip_tool(p, on = !p.out) {
  if (!p.lamp || p.dead || p.out === on) return
  p.out = on
  if (!on) { p.light = p.tool.sw = p.tool.due = false; p.tool.load = p.tool.tap = 0 }
  g.snd.play('draw', { vol: .4 })
}

export function pick_tool(p, on = !p.out) {
  if (p.dead) return
  const no = on && p.lamp && full(p)
  g.hud.tool(on && p.lamp ? 'flashlight' : 'hand', no)
  if (no) g.snd.play('deny', { vol: .3 }); else if (!full(p)) flip_tool(p, on)
}
const press = t => { t.tap = TAP; t.due = true; t.to = t.sw ? -1 : 1 }

export function use_lamp(p) {
  if (!p.lamp || p.dead) return
  if (full(p)) { pick_tool(p, true); return }
  if (!p.out) pick_tool(p, true)
  const t = p.tool
  if (t.load || t.due) return
  if (!p.batt && p.cells) { t.load = g.time + LOAD; return }
  press(t)
}

export function tool_tick(p, dt, btn, old) {
  const t = p.tool, a = g.view_ang
  if (btn & ATK && !(old & ATK) && p.out && !p.gun) use_lamp(p)
  if (t.load && g.time >= t.load) { t.load = 0; p.cells--; p.batt = 100; t.sw ? p.light = true : press(t) }

  if (p.plug && !t.grip) { t.grip = p.plug; t.back = p.out ? { lit: t.sw } : null; flip_tool(p, false) }
  if (t.grip) {
    const on = t.grip.busy()
    if (!on || t.up < .1) t.rk = clamp(t.rk + (on ? dt / .14 : -dt / .26), 0, 1)
    t.fist = clamp(t.fist + (on && !t.grip.wait ? dt : -dt) / .08, 0, 1)
    if (!on && !t.rk) {
      t.grip = null
      if (t.back) { flip_tool(p, true); t.sw = t.back.lit; p.light = t.sw && p.batt > 0; t.back = null }
    }
  }
  reach_tick(p, dt)
  const to = p.out && !p.dead && !t.load && !t.act ? p.grab ? .55 : 1 : 0
  t.up += (to - t.up) * Math.min(1, dt * (t.grip || t.act ? 22 : t.load ? 14 : 9))

  if (!t.due || t.up > .6) t.tap = Math.max(0, t.tap - dt)
  if (t.due && t.tap <= TAP - HIT) { t.due = false; click_lamp(p) }
  t.tip += clamp((t.sw ? 1 : -1) - t.tip, -dt * 30, dt * 30)

  t.was ||= [...a]
  for (const k of [0, 1]) {
    const d = ((a[k] - t.was[k] + 180) % 360 + 360) % 360 - 180
    t.lag[k] = clamp((t.lag[k] - d) * Math.exp(-dt * 11), -9, 9)
  }
  t.was = [...a]
}
export const beam_ang = (p, ang) => p.out ? [ang[0] + p.tool.lag[0], ang[1] + p.tool.lag[1], 0] : ang

export function rocker(at, a, tip, mats) {
  const b = m34(a, at)
  mats.set(m34_mul(m34(a, m34_pt(b, [.35, 0, 2.13])), m34([tip * 14, 0, 0], [0, 0, 0])))
  return { mdl: 'rocker', mats, pos: at }
}

const THUMB = { hold: [10, 0, 14, 4], rest: [18, -34, 6, -4], on: [7, -3, 6, -4], off: [-35, 2, 53, 13] }
const hmat = new Float32Array(64 * 12), lmat = new Float32Array(64 * 12), tmat = new Float32Array(64 * 12), AN = { seq: 'idle', t: 0 }, HN = { ...AN, ctl: {} }, rmat = new Float32Array(64 * 12), r2mat = new Float32Array(64 * 12)
export function tool_view(p, eye, ang, bob) {
  const t = p.tool
  if (t.up < .02 || !mdls.flashlight) return null
  const down = 1 - t.up, v = m34([ang[0] - bob * .3, ang[1] - bob * .5, ang[2] - bob], eye), sway = Math.sin(g.time * 1.1) * .06

  const q = TAP - t.tap, over = t.tap ? Math.min(1, q / HIT, t.tap / .14) : 0, push = t.tap ? clamp(1 - Math.abs(q - HIT) / .06, 0, 1) : 0
  const pose = THUMB[t.to > 0 ? 'on' : 'off'].map((v, i) => THUMB.rest[i] + (v - THUMB.rest[i]) * over)
  HN.ctl.th = [pose[0], pose[1], 0]; HN.ctl.th2 = [pose[2] + push * 6, pose[3], 0]
  const at = m34_pt(v, [12.5 + bob * .4 - down * 4, -5.6 - bob * .15, -5.4 + bob * .2 + sway - down * 11 - push * .1])
  const a = [ang[0] - 3 + t.lag[0] * .8 + down * 35 + push * t.to * 1.2, ang[1] + 4 + t.lag[1] * .8, ang[2] - 6]
  const ax = ang_vecs(a), bot = ma(ma(at, -MID, ax.u), .4, ax.f)
  mdls.v_hand.pose(HN, at, a, hmat)
  mdls.flashlight.pose(AN, bot, a, lmat)
  return { mdl: 'v_hand', mats: hmat, pos: eye, lpos: p.pos, and: [{ mdl: 'flashlight', mats: lmat, pos: eye, lpos: p.pos }, { ...rocker(bot, a, t.tip, rmat), lpos: p.pos }] }
}

const ARM = 23, AWAY = [4, -9, -20], ELB = [1, -11, -12.5], GN = { ...AN, ctl: {} }, pmat = new Float32Array(64 * 12)
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
export function grab_view(p, eye, ang) {
  const t = p.tool, e = t.grip
  if (!e || !t.rk) return null
  const v = m34(ang, eye)
  if (e.busy()) {
    const d = sub(e.pos, eye), l = len(d)
    t.yaw = clamp(((e.ang[1] - ang[1] + 180) % 360 + 360) % 360 - 180, -15, 15)

    const n = mix(ma(d, -1.5, ang_vecs(e.ang).f), ma(d, -2.3, ang_vecs([ang[0], ang[1] + t.yaw, 0]).f), t.fist)
    t.at = m34_ipt(v, add(eye, mul(n, Math.min(1, ARM / len(n)))))
    e.in_hand = e.held && !e.wait && l < ARM
  }
  const k = t.rk * t.rk * (3 - 2 * t.rk), a = [ang[0], ang[1] + t.yaw * k, ang[2] - 6], at = m34_pt(v, mix(AWAY, t.at, k))
  const open = 1 - t.fist, th = mix(THUMB.hold, THUMB.rest, open)

  const el = sub(m34_ipt(m34(a, at), m34_pt(v, ELB)), [-13, -6, -8])
  GN.ctl = { th: [th[0], th[1], 0], th2: [th[2], th[3], 0], fg: [0, 0, open * 38], el: [0, 0, 0, ...el], el2: [0, 0, 0, ...mul(el, 1 - .3 / .76)], el3: [0, 0, 0, ...mul(el, 1 - .62 / .76)] }
  mdls.v_hand.pose(GN, at, a, hmat)
  const and = []
  if (e.in_hand) { mdls.plug.pose(AN, e.pos, e.ang, pmat); and.push({ mdl: 'plug', mats: pmat, pos: eye, lpos: p.pos }) }
  return { mdl: 'v_hand', mats: hmat, pos: eye, lpos: p.pos, and }
}

export function tool_body(p, mats, yaw) {
  if (!p.out || p.dead || !mdls.flashlight) return null
  const b = mdls.player.bi.rhand, a = [g.view_ang[0] + p.tool.lag[0], yaw, 0]
  const at = m34_pt(mats.subarray(b * 12, b * 12 + 12), [1, 0, -5])
  const bot = ma(at, -MID, ang_vecs(a).u)
  mdls.flashlight.pose(AN, bot, a, tmat)
  return [{ mdl: 'flashlight', mats: tmat, pos: at, lpos: p.pos }, { ...rocker(bot, a, p.tool.tip, r2mat), lpos: p.pos }]
}
