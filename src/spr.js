import { mk_noise } from './tex.js'

const n2 = mk_noise(77)
const fb = (x, y) => (n2(x, y, 64, 64) + n2(x * 2, y * 2, 64, 64) * .5 + n2(x * 4, y * 4, 64, 64) * .25) / 1.75
const cl = x => x < 0 ? 0 : x > 1 ? 1 : x

export class Sheet {
  constructor(sz, cell) { this.sz = sz; this.cell = cell; this.px = new Uint8Array(sz * sz * 4); this.n = 0; this.ix = {} }

  put(name, f, cnt = 1) {
    const c = this.cell, per = this.sz / c
    this.ix[name] = { at: this.n, cnt }
    for (let i = 0; i < cnt; i++, this.n++) {
      const ox = this.n % per * c, oy = (this.n / per | 0) * c
      for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
        const v = f((x + .5) / c * 2 - 1, (y + .5) / c * 2 - 1, cnt > 1 ? i / (cnt - 1) : 0, i), o = ((oy + y) * this.sz + ox + x) * 4
        for (let k = 0; k < 4; k++) this.px[o + k] = cl(v[k]) * 255
      }
    }
  }
  uv(name, fr = 0) {
    const s = this.ix[name], i = s.at + Math.min(s.cnt - 1, Math.max(0, fr | 0)), per = this.sz / this.cell, e = .5 / this.sz, w = 1 / per
    const u = i % per * w, v = (i / per | 0) * w
    return [u + e, v + e, u + w - e, v + w - e]
  }
}

const fire = t => [cl(t * 2.6), cl(t * 2.6 - .7), cl(t * 2.6 - 1.7)]

export function mk_sprites() {
  const s = new Sheet(512, 64)
  s.put('glow', (x, y) => { const d = Math.hypot(x, y), a = Math.pow(cl(1 - d), 2.4); return [a, a, a, a] })
  s.put('flare', (x, y) => { const d = Math.hypot(x, y), a = Math.pow(cl(1 - d), 3) + .5 * cl(1 - Math.abs(x * y) * 60) * Math.pow(cl(1 - d), 2); return [a, a, a, a] })
  s.put('dot', (x, y) => { const a = Math.max(Math.abs(x), Math.abs(y)) < .7 ? 1 : 0; return [1, 1, 1, a] })
  s.put('muzzle', (x, y, t, i) => {
    const d = Math.hypot(x, y), an = Math.atan2(y, x), k = [5, 6, 4][i]
    const sp = .32 + .5 * Math.pow(Math.abs(Math.cos(an * k / 2 + i)), 5) + .16 * n2(an * 3 + 9, i * 7, 64, 64)
    const a = cl((sp - d) * 3.2) + Math.pow(cl(1 - d * 1.5), 2)
    return [...fire(a * .62), cl(a)]
  }, 3)
  s.put('boom', (x, y, t, i) => {
    const d = Math.hypot(x, y), r = .34 + .58 * Math.sqrt(t)
    const n = fb(x * 3.4 + 20 + i * .16, y * 3.4 + 20 - i * .3)
    const a = cl((r - d * (.72 + n * .6)) * 3.4), h = a * (1.1 - t * 1.02) * (.45 + n * .95)
    return [...fire(h * .95), a * cl(1.4 - t * 1.4)]
  }, 14)
  s.put('smoke', (x, y, t, i) => {
    const d = Math.hypot(x, y), n = fb(x * 2.6 + 9, y * 2.6 + 30 - i * .4), a = cl((.45 + .5 * t - d * (.6 + n * .7)) * 2) * cl(1 - t) * .8, c = .28 + n * .36
    return [c, c, c, a]
  }, 8)
  s.put('blood', (x, y, t, i) => {
    const d = Math.hypot(x, y), n = fb(x * 5 + i * 3 + 12, y * 5 + 7), a = cl(((.25 + .65 * t) - d * (.5 + n)) * 5) * (n > .34 + t * .2 ? 1 : .15)
    return [.5 + n * .3, .5 + n * .3, .5 + n * .3, a * cl(1.3 - t)]
  }, 5)
  s.put('puff', (x, y, t, i) => {
    const d = Math.hypot(x, y), n = fb(x * 4 + 40, y * 4 + i), a = cl((.3 + .6 * t - d * (.6 + n * .6)) * 2.4) * cl(1 - t) * .7, c = .55 + n * .25
    return [c, c * .96, c * .88, a]
  }, 5)
  s.put('beam', (x, y) => { const a = Math.pow(cl(1 - Math.abs(y)), 2); return [a, a, a, a] })
  s.put('splash', (x, y, t) => { const d = Math.hypot(x, y), a = cl(1 - Math.abs(d - .2 - .7 * t) * 9) * (1 - t); return [a, a, a, a] }, 5)
  return s
}

export function mk_decals() {
  const s = new Sheet(512, 64)
  s.put('shot', (x, y, t, i) => {
    const d = Math.hypot(x, y), an = Math.atan2(y, x), n = n2(an * 2.6 + 10 + i * 9, i, 64, 64), h = .2 + n * .12
    if (d < h) return [.04, .035, .03, 1]
    const rim = cl(1 - (d - h) / (.16 + n * .3)), ck = Math.abs(Math.sin(an * (2 + i) + i)) < .07 && d < .55 + n * .4 ? .6 : 0
    return [.3 - rim * .1, .28 - rim * .1, .25 - rim * .1, Math.max(rim * .85, ck)]
  }, 4)
  s.put('blood', (x, y, t, i) => {
    const d = Math.hypot(x, y * (1 + i * .1)), n = fb(x * 3 + 10 + i * 7, y * 3 + 10), a = cl((.62 + n * .5 - d * 1.2 - (n < .42 ? .4 : 0)) * 7)
    const dr = i & 1 && y > 0 && n2(x * 9 + 20, i, 64, 64) > .62 && y < .5 + n2(x * 9, 3, 64, 64) * .5 ? .8 : 0
    return [.36 + n * .12, .02, .015, Math.max(a, dr) * .9]
  }, 5)
  s.put('yblood', (x, y, t, i) => { const d = Math.hypot(x, y), n = fb(x * 3 + 40 + i * 7, y * 3 + 10); return [.5, .44, .08, cl((.6 + n * .5 - d * 1.2 - (n < .42 ? .4 : 0)) * 7) * .85] }, 3)
  s.put('scorch', (x, y, t, i) => { const d = Math.hypot(x, y), an = Math.atan2(y, x), n = fb(an * 4 + 20, i * 5 + d * 2); return [.04, .035, .03, cl(1.15 - d * (.85 + n * .6)) * .9] }, 2)
  s.put('hit', (x, y, t, i) => { const a = cl(1 - Math.abs(y - x * .3 * (i ? -1 : 1)) * 9) * cl(1.2 - Math.hypot(x, y) * 1.5); return [.14, .13, .12, a * .9] }, 2)
  return s
}

export function mk_sky(sz = 256) {
  const n = mk_noise(909), hz = mk_noise(31)
  const f = (x, y, z) => {
    const l = Math.hypot(x, y, z), e = z / l, an = Math.atan2(y, x) / (Math.PI * 2) + .5
    const sun = Math.max(0, (x * .605 + y * .282 + z * .743) / l)
    const h = cl(e * 1.7 + .05)
    let r = 214 - 150 * Math.pow(h, .6), g = 176 - 92 * Math.pow(h, .7), b = 138 + 26 * Math.sqrt(h) - 10 * h
    const wr = (q, o) => { let s = 0, a = .5, w = 0; for (let m = 1, i = 0; i < 5; i++, m *= 2, a *= .55) { s += a * n(q[0] * m + o, q[1] * m + i * 13, 512, 512); w += a } return s / w }
    if (e > .02) {
      const k = 1.1 / (e + .16), q = [x / l * k + 40, y / l * k * 1.7 + 40], c = cl((wr(q, 0) - .47) * 3.6) * cl(e * 6)
      const s = .72 + .5 * cl(wr([q[0] + .12, q[1] + .08], 0) * 1.6 - .4)
      r += (236 * s - r) * c * .75; g += (206 * s - g) * c * .75; b += (186 * s - b) * c * .75
    }
    const gl = Math.pow(sun, 24) * 90 + Math.pow(sun, 700) * 255
    r += gl; g += gl * .85; b += gl * .6
    const rid = (c, a, s) => s + a * (hz(an * c, 2, c, 8) * .6 + hz(an * c * 3, 5, c * 3, 8) * .28 + hz(an * c * 9, 1, c * 9, 8) * .12)
    for (const [c, a, s, R, G, B] of [[7, .2, .0, 138, 112, 108], [11, .15, -.04, 104, 78, 64]]) if (e < rid(c, a, s)) {
      const t = .8 + .4 * hz(an * 90, e * 70 + 20, 90, 64)
      r = R * t; g = G * t; b = B * t
    }
    return [r, g, b]
  }
  const D = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]]
  return D.map(d => {
    const px = new Uint8Array(sz * sz * 4)
    for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
      const c = f(...d((x + .5) / sz * 2 - 1, (y + .5) / sz * 2 - 1)), o = (y * sz + x) * 4
      for (let k = 0; k < 3; k++) px[o + k] = Math.min(255, Math.max(0, c[k]))
      px[o + 3] = 255
    }
    return px
  })
}
