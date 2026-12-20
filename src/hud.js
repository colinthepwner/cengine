import { g } from './g.js'
import { sub, norm, dot, ang_vecs, clamp, len } from './vec.js'
import { GUNS } from './guns.js'
import { CONFIG } from './content.js'

const W = 512, H = 512
const CH = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~'
const OR = [1, .627, 0], RD = [1, .06, .03]
const FNT = '"Trebuchet MS", Verdana, sans-serif'

const TOOLS = { hand: { slot: 1, icon: 'hand' }, flashlight: { slot: 2, icon: 'flashlight' } }
const has = k => g.p.guns[k] && (GUNS[k].clip > 0 || !GUNS[k].ammo || (g.p.ammo[GUNS[k].ammo] || 0) > 0)

export class Hud {
  constructor(r) {
    this.m = {}
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    this.x = cv.getContext('2d')
    this.paint()
    this.tex = r.up_tex(cv)
    this.reset()
  }

  reset() { this.fl = { hp: 0, ap: 0, am: 0 }; this.old = {}; this.hurt = [0, 0, 0, 0]; this.pk = []; this.sel = null; this.red = 0; this.ttl = null }

  spot(n, x, y, w, h, f) {
    const c = this.x
    this.m[n] = { x, y, w, h }
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y)
    c.fillStyle = c.strokeStyle = '#fff'
    c.shadowColor = 'rgba(255,255,255,.55)'; c.shadowBlur = 4
    f(c, w, h)
    c.restore()
  }

  paint() {
    for (let i = 0; i < 10; i++) this.spot('d' + i, i * 24, 0, 24, 30, c => { c.font = '700 27px ' + FNT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i, 12, 16) })
    this.spot('cross', 244, 0, 30, 30, c => { c.fillRect(11, 4, 8, 22); c.fillRect(4, 11, 22, 8) })
    const suit = c => { c.beginPath(); c.moveTo(15, 3); c.lineTo(26, 7); c.lineTo(25, 17); c.quadraticCurveTo(22, 24, 15, 28); c.quadraticCurveTo(8, 24, 5, 17); c.lineTo(4, 7); c.closePath() }
    this.spot('suit', 276, 0, 30, 32, c => { suit(c); c.fill() })
    this.spot('suit0', 308, 0, 30, 32, c => { c.lineWidth = 1.6; suit(c); c.stroke() })
    this.spot('bar', 340, 0, 8, 30, c => c.fillRect(3, 2, 2, 26))
    this.spot('lamp', 350, 0, 40, 30, c => { c.lineWidth = 2; c.strokeRect(4, 11, 14, 8); c.beginPath(); c.moveTo(18, 11); c.lineTo(25, 6); c.lineTo(25, 24); c.lineTo(18, 19); c.stroke() })
    this.spot('beam', 392, 0, 20, 30, c => { c.lineWidth = 2; for (const d of [-7, 0, 7]) { c.beginPath(); c.moveTo(3, 15 + d * .6); c.lineTo(15, 15 + d); c.stroke() } })
    this.spot('9mm', 414, 0, 24, 30, c => { for (const x of [5, 13]) { c.fillRect(x, 12, 5, 13); c.beginPath(); c.arc(x + 2.5, 11, 2.5, Math.PI, 0); c.fill() } })
    this.spot('shell', 440, 0, 24, 30, c => { for (const x of [4, 13]) { c.fillRect(x, 6, 6, 14); c.fillRect(x, 21, 6, 4) } })

    const gun = (n, i, f) => this.spot('w_' + n, (i % 3) * 170, 36 + (i / 3 | 0) * 48, 168, 46, c => { c.lineWidth = 2; c.lineJoin = 'round'; f(c) })
    const poly = (c, p, fill) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); fill ? c.fill() : c.stroke() }
    gun('melee', 0, c => { poly(c, [[30, 20], [64, 20], [64, 27], [30, 27]], 1); c.fillRect(64, 13, 5, 21); poly(c, [[69, 17], [136, 19], [144, 23], [134, 27], [69, 27]]) })
    gun('pistol', 1, c => { poly(c, [[52, 11], [116, 11], [116, 22], [52, 22]], 1); poly(c, [[54, 24], [70, 24], [64, 42], [48, 42]], 1); poly(c, [[72, 24], [84, 24], [82, 31], [71, 31]]) })

    gun('flashlight', 3, c => { c.fillRect(34, 17, 62, 12); c.fillRect(60, 13, 14, 4); poly(c, [[96, 17], [110, 10], [122, 10], [122, 36], [110, 36], [96, 29]], 1); for (const d of [-8, 0, 8]) { c.beginPath(); c.moveTo(128, 23 + d); c.lineTo(142, 23 + d * 1.5); c.stroke() } })
    gun('hand', 4, c => {
      c.lineCap = 'round'
      poly(c, [[66, 22], [93, 22], [91, 34], [86, 46], [72, 46], [67, 35]], 1)
      for (const [x, y, dx, w] of [[69, 8, -2, 6], [76.5, 4, 0, 6.4], [84, 5, 1, 6.2], [91, 11, 2, 5]]) { c.lineWidth = w; c.beginPath(); c.moveTo(x - dx, 24); c.lineTo(x, y); c.stroke() }
      c.lineWidth = 6.5; c.beginPath(); c.moveTo(70, 35); c.lineTo(57, 22); c.stroke()
    })

    this.spot('box', 0, 140, 24, 24, c => { c.shadowBlur = 0; c.fillRect(0, 0, 24, 24) })
    this.spot('pain', 30, 136, 128, 34, c => {
      c.shadowBlur = 0
      const gr = c.createLinearGradient(0, 0, 0, 34)
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = gr; c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(64, -8, 128, 12); c.lineTo(104, 34); c.quadraticCurveTo(64, 20, 24, 34); c.fill()
    })
    this.x.font = '600 15px ' + FNT
    let x = 0, y = 180
    for (const ch of CH) {
      const w = Math.ceil(this.x.measureText(ch).width) + 3
      if (x + w > W) { x = 0; y += 22 }
      this.spot('c' + ch, x, y, w, 22, c => { c.shadowBlur = 1.5; c.font = '600 15px ' + FNT; c.textBaseline = 'middle'; c.fillText(ch, 1, 11) })
      x += w
    }
  }

  q(n, x, y, c, a, o = {}) {
    const m = this.m[n]
    if (!m) return 0
    const s = o.s || this.s, w = (o.w || m.w) * s, h = (o.h || m.h) * s
    const uv = n === 'box' ? [8 / W, 148 / H, 12 / W, 152 / H] : [m.x / W, m.y / H, (m.x + m.w) / W, (m.y + m.h) / H]
    this.ad.push({ p: o.p || [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], uv, c: [...c, a] })
    return m.w * s
  }

  num(n, x, y, c, a) { for (const d of '' + n) x += this.q('d' + d, x, y, c, a) * .84; return x }
  text(t, x, y, c, a, s = this.s) { for (const ch of t) if (this.m['c' + ch]) x += this.q('c' + ch, x, y, c, a, { s }) - 2 * s; return x }
  wid(t, s = this.s) { let w = 0; for (const ch of t) if (this.m['c' + ch]) w += (this.m['c' + ch].w - 2) * s; return w }

  got(n, cnt) { this.pk.push({ n, cnt, t: 4 }); if (this.pk.length > 6) this.pk.shift() }
  title(t) { if (t) this.ttl = { t: ('' + t).split(/\\n|\n/), at: g.time } }

  ouch(from, dmg, type) {
    if (!from) {
      if (type === 'fall') this.hurt[2] = 1; else this.hurt = this.hurt.map(h => Math.max(h, .5))
      this.red = Math.min(.5, this.red + dmg / 80)
      return
    }
    const a = ang_vecs([0, g.view_ang[1], 0]), d = norm(sub([from[0], from[1], 0], [g.p.pos[0], g.p.pos[1], 0])), f = dot(d, a.f), r = dot(d, a.r)
    const near = len(sub(from, g.p.pos)) < 50 && type === 'blast';
    [f > .3, r > .3, f < -.3, r < -.3].forEach((x, i) => { if (x || near) this.hurt[i] = 1 })
    this.red = Math.min(.4, this.red + dmg / 110)
  }

  slot(n) {
    const l = Object.keys(GUNS).filter(k => GUNS[k].slot === n && has(k))
    if (!l.length) { g.snd.play('deny', { vol: .3 }); return }
    this.pick(l[(l.indexOf(this.cur()) + 1) % l.length])
  }
  cycle(d) {
    const l = Object.keys(GUNS).filter(has)
    if (l.length) this.pick(l[(l.indexOf(this.cur()) + d + l.length) % l.length])
  }

  tool(id, no) { this.sel = { id, no, t: 1.8 } }
  cur() { return this.sel?.t > 0 ? this.sel.id : g.p.swap?.to || g.p.gun?.id }
  pick(id) {
    g.snd.play('use', { vol: .25 })
    if (g.cv.hud_fastswitch) g.p.sel(id)
    this.sel = { id, t: g.cv.hud_fastswitch ? 1.1 : 3 }
  }
  confirm() {
    if (g.cv.hud_fastswitch || !(this.sel?.t > 0)) return false
    g.p.sel(this.sel.id); this.sel.t = 0
    return true
  }

  draw(w, h, dt) {
    this.ad = []
    const p = g.p, S = this.s = Math.max(1, Math.round(h / 620 * 2) / 2), out = { al: [], ad: this.ad, tex: this.tex }
    this.red = Math.max(0, this.red - dt * .9)
    if (g.cv.cl_crosshair && p && !p.dead && !g.over && !p.gun) { this.q('box', (w >> 1) - 1, (h >> 1) - 1, [1, 1, 1], .9, { w: 2, h: 2, s: 1 }); out.al.push(this.ad.pop()) }
    if (!CONFIG.weapons && p && this.sel && (this.sel.t -= dt) > 0) this.slots(S)
    if (p && p.lamp && !p.dead && !g.over) this.cell(w, S, p)
    if (!g.cv.hud_draw || !p) return out
    if (!p.dead && !g.over) this.stats(w, h, dt, S)

    const R = Math.min(w, h) * .17, cx = w / 2, cy = h / 2
    this.hurt.forEach((a, i) => {
      if (a <= 0) return
      this.hurt[i] = Math.max(0, a - dt * 1.4)
      const t = i * Math.PI / 2, c = Math.cos(t), s = Math.sin(t), P = (x, y) => [cx + x * c - y * s, cy + x * s + y * c], hw = R * .62, hh = R * .33
      this.q('pain', 0, 0, RD, a * .8, { p: [P(-hw, -R - hh), P(hw, -R - hh), P(hw, -R), P(-hw, -R)] })
    })

    this.pk = this.pk.filter(k => (k.t -= dt) > 0)
    this.pk.forEach((k, i) => {
      const a = Math.min(1, k.t) * .75
      const ic = k.cnt ? (this.m[k.n] ? k.n : '9mm') : ({ health: 'cross', suit: 'suit' }[k.n] || 'w_' + k.n)
      const y = h * .62 - i * 42 * S
      if (this.m[ic]) {
        const m = this.m[ic]
        this.q(ic, w - (m.w + 14) * S, y, OR, a)
        if (k.cnt) this.num(k.cnt, w - (m.w + 20 + ('' + k.cnt).length * 20) * S, y, OR, a)
      } else {
        const lbl = (GUNS[k.n]?.name || k.n).toUpperCase()
        this.text(lbl, w - this.wid(lbl) - 18 * S, y + 8 * S, OR, a)
      }
    })

    if (CONFIG.weapons && this.sel && (this.sel.t -= dt) > 0) this.slots(S)
    if (this.ttl) this.titles(w, h, S)
    if (g.msg) this.text(g.msg, w / 2 - this.wid(g.msg) / 2, h * .8, OR, .8)
    return out
  }

  fade(k, v, dt) {
    if (this.old[k] !== undefined && this.old[k] !== v) this.fl[k] = 1
    this.old[k] = v; this.fl[k] = Math.max(0, this.fl[k] - dt * .55)
    return .4 + .6 * this.fl[k]
  }

  cell(w, S, p) {
    const lc = p.batt < 20 ? RD : OR, la = p.light ? .9 : .45
    const bx = w - 46 * S, by = 14 * S, n = Math.ceil(p.batt / 25), bl = p.batt < 10 && (g.time * 3 | 0) % 2
    this.q('box', bx, by, lc, .7, { w: 30, h: 1 }); this.q('box', bx, by + 13 * S, lc, .7, { w: 30, h: 1 })
    this.q('box', bx, by, lc, .7, { w: 1, h: 14 }); this.q('box', bx + 29 * S, by, lc, .7, { w: 1, h: 14 })
    this.q('box', bx + 30 * S, by + 4 * S, lc, .7, { w: 2, h: 6 })
    for (let i = 0; i < n; i++) if (!(bl && i === n - 1)) this.q('box', bx + (2 + i * 7) * S, by + 2 * S, lc, la, { w: 5, h: 10 })
  }

  stats(w, h, dt, S) {
    const p = g.p, y = h - 38 * S, dw = 20 * S, L = n => ('' + n).length
    const hp = Math.ceil(p.hp), ap = Math.floor(p.ap), ha = this.fade('hp', hp, dt), aa = this.fade('ap', ap, dt), hc = hp <= 25 ? RD : OR
    let x = 14 * S
    x += this.q('cross', x, y, hc, hp <= 15 ? 1 : ha) + 4 * S
    x = this.num(hp, x + (3 - L(hp)) * dw, y, hc, hp <= 15 ? 1 : ha) + 8 * S
    this.q('bar', x, y, OR, .4); x += 14 * S
    x += this.q(ap ? 'suit' : 'suit0', x, y, OR, aa) + 4 * S
    this.num(ap, x, y, OR, aa)

    const gn = p.gun, d = gn && GUNS[gn.id]
    if (d?.ammo) {
      const tot = p.ammo[d.ammo] || 0, a = this.fade('am', gn.n * 1000 + tot, dt)
      let rx = w - 38 * S
      this.q(this.m[d.ammo] ? d.ammo : '9mm', rx, y, OR, a)
      rx -= 8 * S
      this.num(tot, rx - L(tot) * dw - 3 * S, y, OR, a)
      if (d.clip > 0) { rx -= 3 * dw + 14 * S; this.q('bar', rx, y, OR, .4); this.num(gn.n, rx - 6 * S - L(gn.n) * dw, y, gn.n ? OR : RD, a) }
    }

    const lx = w - 62 * S, la = p.light ? .9 : .35, lc = p.batt < 20 ? RD : OR
    if (p.lamp) this.q('lamp', lx, 12 * S, lc, la)
    if (p.light) this.q('beam', lx + 28 * S, 12 * S, lc, la)

    if (!g.cv.cl_crosshair || !d) return
    const cx = Math.round(w / 2), cy = Math.round(h / 2), gap = d.gap ?? 4, l = 6, t = 1.4
    const b = (px, py, ww, hh) => this.q('box', px, py, OR, .85, { w: ww, h: hh })
    if (gap) { b(cx - (gap + l) * S, cy - t * S / 2, l, t); b(cx + gap * S, cy - t * S / 2, l, t); b(cx - t * S / 2, cy - (gap + l) * S, t, l); b(cx - t * S / 2, cy + gap * S, t, l) }
    b(cx - S * .7, cy - S * .7, t, t)
  }

  slots(S) {
    const a = Math.min(1, this.sel.t * 3), L = CONFIG.weapons ? GUNS : TOOLS, cs = L[this.sel.id]?.slot, got = id => CONFIG.weapons ? g.p.guns[id] : id === 'hand' || g.p.lamp
    const max_slot = CONFIG.weapons ? Math.max(5, ...Object.values(GUNS).map(w => w.slot)) : 2
    let x = 14 * S
    for (let i = 1; i <= max_slot; i++) {
      this.q('box', x, 12 * S, OR, .22 * a); this.q('d' + i, x + 5 * S, 14 * S, OR, .9 * a, { s: S * .6 })
      if (i !== cs) { x += 28 * S; continue }
      let y = 40 * S
      for (const id in L) if (L[id].slot === i && got(id)) {
        const on = id === this.sel.id, ic = 'w_' + L[id].icon, c = this.sel.no ? RD : OR
        this.q('box', x, y, c, (on ? .18 : .07) * a, { w: 170, h: 46 })
        if (this.m[ic]) this.q(ic, x, y, c, (on ? 1 : .45) * a)
        else {
          const lbl = (L[id].name || id).toUpperCase()
          this.text(lbl, x + 85 * S - this.wid(lbl) / 2, y + 12 * S, OR, (on ? 1 : .5) * a)
        }
        y += 50 * S
      }
      x += 174 * S
    }
  }

  titles(w, h, S) {
    const t = g.time - this.ttl.at, L = this.ttl.t, n = L.reduce((a, l) => a + l.length, 0), a = clamp(n * .045 + 4 - t, 0, 1), s = S * 1.15
    let shown = t / .045
    L.forEach((l, i) => {
      let x = w / 2 - this.wid(l, s) / 2
      for (const ch of l) {
        const k = clamp(shown--, 0, 1), hot = clamp(1 - shown / 6, 0, 1)
        if (k <= 0) break
        if (this.m['c' + ch]) x += this.q('c' + ch, x, h * .64 + i * 24 * s, [1, .627 + .37 * hot, hot * .8], a * k, { s }) - 2 * s
      }
    })
    if (a <= 0) this.ttl = null
  }
}
