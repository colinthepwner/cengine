import { sub, len, norm, dot, ang_vecs, clamp, pick } from './vec.js'
import { CONFIG, SOUNDS, MIX } from './content.js'

const nz = () => Math.random() * 2 - 1
const mix_of = n => MIX[n] || MIX[n.replace(/\d+$/, '')]

const ROOM = { 0: [0, 0, 0], 1: [.4, .12, 3000], 2: [.35, .34, 3800], 3: [.8, .3, 4000], 4: [1.1, .34, 4000], 5: [1.6, .3, 3500], 14: [.7, .26, 4200], 18: [1.5, .34, 3000], 21: [1.5, .42, 2600], 22: [2.6, .46, 2400] }

export class Snd {
  constructor(cv) {
    this.cv = cv; this.raw = {}; this.url_buf = {}; this.pend = new Set()
    this.on = []; this.pos = [0, 0, 0]; this.r = [0, -1, 0]; this.room = -1
    this.preload()
  }

  level(b) {
    const sr = b.sampleRate, nc = b.numberOfChannels, a = new Float32Array(b.length), k = Math.exp(-2 * Math.PI * 60 / sr)
    for (let c = 0; c < nc; c++) { const d = b.getChannelData(c); let x = 0, y = 0; for (let i = 0; i < d.length; i++) { y = k * (y + d[i] - x); x = d[i]; a[i] += y / nc } }
    let pk = 0, s = 0, e = a.length - 1, sum = 0, top = 0
    for (const v of a) pk = Math.max(pk, Math.abs(v))
    if (pk < 1e-4) return b
    while (Math.abs(a[s]) < pk * .03) s++
    while (Math.abs(a[e]) < pk * .03) e--
    s = Math.max(0, s - (sr * .003 | 0)); e = Math.min(a.length, e + (sr * .02 | 0))
    const n = e - s, w = Math.min(n, sr * .05 | 0), fi = sr * .003, fo = Math.min(n / 2, sr * .03)
    for (let i = s; i < e; i++) { sum += a[i] * a[i]; if (i - s >= w) sum -= a[i - w] * a[i - w]; top = Math.max(top, sum) }
    const gain = Math.min(50, .2 / Math.sqrt(top / w)), r = this.ac.createBuffer(1, n, sr), o = r.getChannelData(0)
    for (let i = 0; i < n; i++) {
      const v = a[s + i] * gain * Math.min(1, i / fi, (n - i) / fo), m = Math.abs(v)
      o[i] = m < .6 ? v : Math.sign(v) * (.6 + .38 * Math.tanh((m - .6) / .38))
    }
    return r
  }

  crunch_buf(b) {
    b = this.level(b)
    const { rate, bits } = CONFIG.sfx_lock, lv = (1 << (bits - 1)) - 1
    const sr = b.sampleRate, nc = b.numberOfChannels
    const chs = Array.from({ length: nc }, (_, c) => b.getChannelData(c))
    const ratio = sr / rate, N = Math.max(1, Math.floor(b.length / ratio))
    const out = this.ac.createBuffer(1, N, rate), dst = out.getChannelData(0)
    for (let i = 0; i < N; i++) {
      const s0 = i * ratio | 0, s1 = Math.min(b.length, Math.max(s0 + 1, (i + 1) * ratio | 0))
      let sum = 0
      for (let s = s0; s < s1; s++) for (let c = 0; c < nc; c++) sum += chs[c][s]
      const v = sum / ((s1 - s0) * nc)
      dst[i] = Math.round(clamp(v, -1, 1) * lv) / lv
    }
    return out
  }

  preload() {
    const urls = new Set()
    for (const v of Object.values(SOUNDS)) for (const u of Array.isArray(v) ? v : [v]) if (typeof u === 'string') urls.add(u)
    for (const u of urls) fetch(u).then(r => r.ok ? r.arrayBuffer() : null).then(ab => {
      if (!ab) return
      this.raw[u] = ab
      if (this.ac) this.ac.decodeAudioData(ab.slice(0)).then(b => { this.url_buf[u] = this.crunch_buf(b) }).catch(() => {})
    }).catch(() => {})
  }

  start() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return }
    const ac = this.ac = new AudioContext({ sampleRate: 22050 })
    this.out = ac.createGain(); this.dry = ac.createGain(); this.wet = ac.createGain()
    this.lpf = ac.createBiquadFilter(); this.lpf.type = 'lowpass'; this.lpf.frequency.value = 11000
    this.rev = ac.createConvolver()
    const cmp = ac.createDynamicsCompressor()
    cmp.threshold.value = -10; cmp.ratio.value = 5
    this.dry.connect(this.lpf); this.dry.connect(this.rev); this.rev.connect(this.wet); this.wet.connect(this.lpf); this.lpf.connect(this.out); this.out.connect(cmp); cmp.connect(ac.destination)
    this.wet.gain.value = 0
    this.set_room(1)
    for (const [u, ab] of Object.entries(this.raw)) if (!this.url_buf[u]) ac.decodeAudioData(ab.slice(0)).then(b => { this.url_buf[u] = this.crunch_buf(b) }).catch(() => {})
    for (const p of this.queued || []) { const h = this.play(...p.a); p.h.stop = h.stop }
    this.queued = null
  }

  get(n) {
    let entry = SOUNDS[n]
    if (!entry && /\d+$/.test(n)) entry = SOUNDS[n.replace(/\d+$/, '')]
    if (!entry) return null
    let u = entry
    if (Array.isArray(entry)) {

      const last = (this.last ||= {})[n.replace(/\d+$/, '')]
      u = this.last[n.replace(/\d+$/, '')] = pick(entry.length > 1 ? entry.filter(q => q !== last) : entry)
    }
    if (this.url_buf[u]) return this.url_buf[u]
    if (this.ac && !this.pend.has(u)) {
      this.pend.add(u)
      const p = this.raw[u] ? Promise.resolve(this.raw[u]) : fetch(u).then(r => r.ok ? r.arrayBuffer() : null)
      p.then(ab => { if (ab) this.raw[u] = ab; return ab && this.ac.decodeAudioData(ab.slice(0)) }).then(b => { if (b) this.url_buf[u] = this.crunch_buf(b) }).catch(() => {})
    }
    return null
  }

  play(n, o = {}) {
    if (Array.isArray(n)) n = pick(n)
    if (!n) return { stop() {} }
    if (!this.ac) {
      const h = { stop() { this.dead = true } }
      if (o.loop) (this.queued ||= []).push({ a: [n, o], h })
      return h
    }
    const b = this.get(n), ac = this.ac
    if (!b || this.on.length > 48) return { stop() {} }
    const s = ac.createBufferSource(), v = ac.createGain(), p = ac.createStereoPanner(), f = ac.createBiquadFilter(), mx = mix_of(n), h = { s, v, p, f, o, mx }
    s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = (o.pitch || 1) * (1 + (mx?.vary || 0) * nz())
    f.type = 'lowpass'; f.frequency.value = 11000
    s.connect(f); f.connect(v); v.connect(p); p.connect(this.dry)
    this.mix(h, true)
    s.onended = () => { const i = this.on.indexOf(h); if (i >= 0) this.on.splice(i, 1) }
    s.start()
    this.on.push(h)
    return { stop: () => { try { s.stop() } catch {  } } }
  }

  mix(h, now) {
    const { o, mx } = h
    let g = (o.vol ?? 1) * (mx?.vol ?? 1), pan = 0, cut = 11000
    if (o.pos) {
      const d = sub(o.pos, this.pos), l = len(d)
      if (mx) {
        g *= Math.min(1, mx.ref / Math.max(l, 1)) * clamp((mx.max - l) / (mx.max * .3), 0, 1)

        cut = 11000 / (1 + l / 900)
        if (this.blocked?.(o.pos)) { g *= .4; cut = Math.min(cut, 750) }
      } else g *= o.rad ? Math.pow(clamp(1 - l / o.rad, 0, 1), 1.5) : clamp(1 - l * (o.att || .8) / 1000, 0, 1)
      pan = l > 1 ? dot(norm(d), this.r) * .8 * Math.min(1, l / 60) : 0
    }
    if (now) { h.v.gain.value = g; h.p.pan.value = pan; h.f.frequency.value = cut } else { h.v.gain.setTargetAtTime(g, this.ac.currentTime, .04); h.p.pan.setTargetAtTime(pan, this.ac.currentTime, .04); h.f.frequency.setTargetAtTime(cut, this.ac.currentTime, .06) }
  }

  listen(pos, ang, under) {
    if (!this.ac) return
    this.pos = pos; this.r = ang_vecs(ang).r
    this.out.gain.value = this.cv.volume
    this.lpf.frequency.setTargetAtTime(under ? 520 : 11000, this.ac.currentTime, .05)
    for (const h of this.on) if (h.o.pos) this.mix(h)
  }

  set_room(t) {
    if (!this.ac || t === this.room) return
    this.room = t
    const [d, w, f] = ROOM[t] || ROOM[3]
    this.wet.gain.setTargetAtTime(w, this.ac.currentTime, .2)
    if (!d) return
    const sr = this.ac.sampleRate, n = d * sr | 0, b = this.ac.createBuffer(2, n, sr)
    for (let c = 0; c < 2; c++) { const o = b.getChannelData(c), a = 1 - Math.exp(-2 * Math.PI * f / sr); let y = 0; for (let i = 0; i < n; i++) { y += a * (nz() - y); o[i] = y * Math.exp(-5.5 * i / n) } }
    this.rev.buffer = b
  }

  stop_all() { for (const h of [...this.on]) try { h.s.stop() } catch {  } this.on = []; this.queued = null }
}
