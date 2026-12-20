export function rng(s) {
  return () => {
    s = s + 0x6D2B79F5 | 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

export function mk_noise(seed) {
  const r = rng(seed), t = Float32Array.from({ length: 4096 }, () => r())
  const at = (x, y, px, py) => t[((y % py + py) % py * 57 + (x % px + px) % px * 131) & 4095]
  return (x, y, px, py) => {
    const X = Math.floor(x), Y = Math.floor(y)
    let u = x - X, v = y - Y
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    const a = at(X, Y, px, py), b = at(X + 1, Y, px, py), c = at(X, Y + 1, px, py), d = at(X + 1, Y + 1, px, py)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

const FONT = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010',
  G: '0E11101711110F', H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C', K: '11121418141211', L: '1010101010101F',
  M: '111B1515111111', N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211',
  S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111',
  Y: '11110A04040404', Z: '1F01020408101F', 0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010608101F', 3: '1F01020601110E',
  4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C',
  '-': '0000001F000000', '.': '00000000000C0C', '!': '04040404040004', '<': '02040810080402', '>': '08040201020408', '/': '01010204081010'
}

export class Img {
  constructor(w, h, c = [0, 0, 0], seed = 1) {
    this.w = w; this.h = h
    this.d = new Float32Array(w * h * 3)
    this.hole = null
    this.r = rng(seed); this.n = mk_noise(seed * 7 + 3)
    this.rect(0, 0, w, h, c)
  }

  each(f, x0 = 0, y0 = 0, w = this.w, h = this.h) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const X = (x % this.w + this.w) % this.w, Y = (y % this.h + this.h) % this.h, o = (Y * this.w + X) * 3
      f(this.d.subarray(o, o + 3), x, y)
    }
    return this
  }

  rect(x, y, w, h, c) { return this.each(p => { p[0] = c[0]; p[1] = c[1]; p[2] = c[2] }, x, y, w, h) }
  mul(x, y, w, h, s) { return this.each(p => { p[0] *= s; p[1] *= s; p[2] *= s }, x, y, w, h) }
  mix(x, y, w, h, c, a) { return this.each(p => { for (let k = 0; k < 3; k++) p[k] += (c[k] - p[k]) * a }, x, y, w, h) }

  fbm(x, y, cells, oct = 4) {
    let s = 0, a = .5, t = 0
    const cy = Math.max(1, Math.round(cells * this.h / this.w))
    for (let o = 0, m = 1; o < oct; o++, m *= 2, a *= .55) {
      s += a * this.n(x / this.w * cells * m + o * 17, y / this.h * cy * m + o * 5, cells * m, cy * m); t += a
    }
    return s / t
  }

  grime(amt, cells = 4, oct = 4, x, y, w, h) {
    return this.each((p, X, Y) => { const s = 1 + (this.fbm(X, Y, cells, oct) - .5) * 2 * amt; p[0] *= s; p[1] *= s; p[2] *= s }, x, y, w, h)
  }

  speck(amt, x, y, w, h) {
    return this.each(p => { const s = 1 + (this.r() - .5) * amt; p[0] *= s; p[1] *= s; p[2] *= s }, x, y, w, h)
  }

  splot(c, thr, soft, cells, a = 1, x, y, w, h) {
    return this.each((p, X, Y) => {
      const s = Math.min(1, Math.max(0, (this.fbm(X + 31, Y + 11, cells, 5) - thr) / soft)) * a
      for (let k = 0; k < 3; k++) p[k] += (c[k] - p[k]) * s
    }, x, y, w, h)
  }

  bevel(x, y, w, h, lo = .55, hi = 1.35) {
    this.mul(x, y, w, 1, hi); this.mul(x, y + 1, 1, h - 1, hi)
    this.mul(x + 1, y + h - 1, w - 1, 1, lo); return this.mul(x + w - 1, y + 1, 1, h - 2, lo)
  }

  inset(x, y, w, h) { return this.bevel(x, y, w, h, 1.35, .5) }
  panel(x, y, w, h, c) { return this.rect(x, y, w, h, c).bevel(x, y, w, h) }

  rivet(x, y) { this.mul(x, y, 3, 3, .6); return this.mul(x, y, 2, 2, 2.1) }

  drips(n, y, l, s = .7) {
    for (let i = 0; i < n; i++) {
      const x = this.r() * this.w | 0, ln = l * (.3 + this.r() * .7) | 0, w = 1 + (this.r() * 3 | 0)
      for (let j = 0; j < ln; j++) this.mul(x, y + j, w, 1, 1 - (1 - s) * (1 - j / ln))
    }
    return this
  }

  scratch(n, l, s = 1.25) {
    for (let i = 0; i < n; i++) {
      let x = this.r() * this.w, y = this.r() * this.h
      const a = this.r() * 6.28, ln = this.r() * l
      for (let j = 0; j < ln; j++) { this.mul(x | 0, y | 0, 1, 1, s); x += Math.cos(a); y += Math.sin(a) }
    }
    return this
  }

  crack(n, l) {
    for (let i = 0; i < n; i++) {
      let x = this.r() * this.w, y = this.r() * this.h, a = this.r() * 6.28
      for (let j = 0; j < l; j++) {
        this.mul(x | 0, y | 0, 1, 1, .5); this.mul((x | 0) + 1, (y | 0) + 1, 1, 1, 1.15)
        a += (this.r() - .5) * 1.1; x += Math.cos(a); y += Math.sin(a)
      }
    }
    return this
  }

  hazard(x, y, w, h, sz = 16, a = [196, 160, 30], b = [32, 30, 28]) {
    return this.each((p, X, Y) => { const c = ((X + Y) % sz + sz) % sz < sz / 2 ? a : b; p[0] = c[0]; p[1] = c[1]; p[2] = c[2] }, x, y, w, h)
  }

  text(s, x, y, sc, c) {
    for (const ch of s) {
      const g = FONT[ch]
      if (g) for (let r = 0; r < 7; r++) {
        const b = parseInt(g.substr(r * 2, 2), 16)
        for (let i = 0; i < 5; i++) if (b >> 4 - i & 1) this.rect(x + i * sc, y + r * sc, sc, sc, c)
      }
      x += 6 * sc
    }
    return this
  }

  cut(x, y, w, h) {
    this.hole ||= new Uint8Array(this.w * this.h)
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.hole[j * this.w + i] = 1
    return this
  }
}

export function quantize(im) {
  const n = im.w * im.h, px = new Uint8Array(n * 3)
  for (let i = 0; i < n * 3; i++) px[i] = Math.max(0, Math.min(255, im.d[i] + .5))
  const idx = []
  for (let i = 0; i < n; i++) if (!im.hole?.[i]) idx.push(i)
  const mk = a => {
    let ch = 0, rg = -1
    for (let k = 0; k < 3; k++) {
      let lo = 255, hi = 0
      for (const i of a) { const v = px[i * 3 + k]; if (v < lo) lo = v; if (v > hi) hi = v }
      if (hi - lo > rg) { rg = hi - lo; ch = k }
    }
    return { a, ch, sc: rg * Math.sqrt(a.length), rg }
  }
  const bx = [mk(idx)]
  while (bx.length < 255) {
    let b = 0
    for (let i = 1; i < bx.length; i++) if (bx[i].sc > bx[b].sc) b = i
    if (bx[b].rg < 1) break
    const { a, ch } = bx[b]
    a.sort((p, q) => px[p * 3 + ch] - px[q * 3 + ch])
    const m = a.length >> 1
    bx[b] = mk(a.slice(0, m)); bx.push(mk(a.slice(m)))
  }
  const pal = new Uint8Array(768), out = new Uint8Array(n).fill(255)
  pal[767] = 255
  bx.forEach((b, i) => {
    const s = [0, 0, 0]
    for (const q of b.a) { out[q] = i; for (let k = 0; k < 3; k++) s[k] += px[q * 3 + k] }
    for (let k = 0; k < 3; k++) pal[i * 3 + k] = s[k] / Math.max(1, b.a.length)
  })
  return { pix: out, pal, cols: bx.length }
}

export function mk_miptex(name, im) {
  const { pix, pal, cols } = quantize(im)
  const mips = [pix], memo = new Map()
  const near = (r, g, b) => {
    const k = (r >> 1) << 14 | (g >> 1) << 7 | b >> 1
    if (memo.has(k)) return memo.get(k)
    let bi = 0, bd = 1e9
    for (let i = 0; i < cols; i++) {
      const d = (pal[i * 3] - r) ** 2 + (pal[i * 3 + 1] - g) ** 2 + (pal[i * 3 + 2] - b) ** 2
      if (d < bd) { bd = d; bi = i }
    }
    memo.set(k, bi)
    return bi
  }
  for (let m = 1; m < 4; m++) {
    const s = 1 << m, w = im.w >> m, h = im.h >> m, o = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = [0, 0, 0]
      let n = 0
      for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
        const p = pix[(y * s + j) * im.w + x * s + i]
        if (im.hole && p === 255) continue
        n++
        for (let k = 0; k < 3; k++) c[k] += pal[p * 3 + k]
      }
      o[y * w + x] = n * 2 < s * s ? 255 : near(c[0] / n | 0, c[1] / n | 0, c[2] / n | 0)
    }
    mips.push(o)
  }
  return { name, w: im.w, h: im.h, mips, pal }
}
