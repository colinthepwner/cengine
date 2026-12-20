import { dot, sub, add, mul, ma, norm, cross, ang_vecs, proj_mat, view_mat, m44_mul, m34, m34_to44, clamp } from './vec.js'
import { mdls } from './mdl.js'
import { glb_imgs } from './glb.js'
import { skins } from './models.js'
import { CONFIG, TEXTURES } from './content.js'
import { quantize } from './tex.js'
import { mk_sprites, mk_decals, mk_sky } from './spr.js'

const LMW = 1024

const JIT = `
uniform vec2 u_grid;
vec4 jit(vec4 p){
  if (u_grid.x > 0. && p.w > 1.) p.xy = floor(p.xy / p.w * u_grid + .5) / u_grid * p.w;
  return p;
}`

const STICK = `
vec4 stick(vec4 p, vec4 a, vec4 b){
  vec4 q = jit(p);
  if (p.w <= 1.) return q;
  vec2 s = q.xy / q.w, A = a.xy - s * a.w, B = b.xy - s * b.w, r = s * p.w - p.xy;
  float d = A.x * B.y - A.y * B.x;
  if (abs(d) < 1e-6) return q;
  vec4 mv = a * ((r.x * B.y - r.y * B.x) / d) + b * ((A.x * r.y - A.y * r.x) / d);
  mv *= min(1., .2 * p.w / max(abs(mv.w), 1e-6));   //edge on it wants to fly off to infinity
  q.z = (p.z + mv.z) / (p.w + mv.w) * q.w;
  return q;
}`

const BEAM = `
uniform vec4 u_sp; uniform vec3 u_sf, u_sc, u_tab;
float vid(float x){ float f = pow(x, 2.5) * u_tab.y; f = f <= u_tab.z ? f / u_tab.z * .125 : .125 + (f - u_tab.z) / (1. - u_tab.z) * .875; return min(1., pow(f, u_tab.x)); }
float lin(float l){ float f = pow(l, 1. / u_tab.x); f = f <= .125 ? f / .125 * u_tab.z : u_tab.z + (f - .125) / .875 * (1. - u_tab.z); return pow(f / u_tab.y, .4); }
vec3 beam(vec3 p, vec3 n){
  vec3 d = p - u_sp.xyz; float l = length(d), a = dot(d, u_sf) / max(l, 1e-3);
  if (a < .5 || l > u_sp.w) return vec3(0.);
  float s = clamp(1.2 * (1. - sqrt(1. - min(1., a * a)) / a / .68), 0., 1.);
  float k = n == vec3(0.) ? 1. : .5 + .5 * abs(dot(normalize(n), d)) / l;
  return u_sc * s * s * k * clamp(500. / l, .12, 1.);
}
vec3 lit(vec3 c, vec3 b){
  if (b.r <= 0.) return c;
  vec3 x = vec3(lin(c.r), lin(c.g), lin(c.b)) + b;
  x /= max(1., max(x.r, max(x.g, x.b)));
  return vec3(vid(x.r), vid(x.g), vid(x.b));
}`

const DARK = `
uniform vec2 u_dk;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 dark(vec3 tx, vec3 l){
  float m = max(l.r, max(l.g, l.b));
  if (m > .2 || u_dk.y <= 0.) return tx * l;
  float n = hash(gl_FragCoord.xy + u_dk.x * vec2(37., 17.)), w = 1. - smoothstep(.05, .2, m);
  float k = smoothstep(.03, .18, m + (n - .5) * .05 * w);
  return tx * l * mix(1., k, u_dk.y) + vec3(.9, .95, 1.) * n * n * n * .022 * w * u_dk.y;
}`

const WVS = `#version 300 es
in vec3 a_pos, a_nrm; in vec2 a_uv; in vec2 a_lm;
uniform mat4 u_vp, u_m; uniform float u_time; uniform int u_mode; uniform sampler2D u_lmt;
out vec2 uv, lm; out vec3 wp, wet, nrm;${JIT}${STICK}
void main(){
  vec4 p = u_m * vec4(a_pos, 1.);
  uv = a_uv; lm = a_lm; wp = p.xyz; nrm = mat3(u_m) * a_nrm;
  //water hasn't got a lightmap, it borrows the floor's. see wet_lm
  wet = u_mode == 2 ? max(textureLod(u_lmt, a_lm, 0.).rgb, vec3(.025)) : vec3(1.);
  if (u_mode == 2) p.z += sin(p.x * .03 + u_time * 1.7) * 1.1 + sin(p.y * .041 + u_time * 1.3) * 1.1 - 2.;
  vec3 t = normalize(abs(a_nrm.z) > .7 ? cross(a_nrm, vec3(1., 0., 0.)) : cross(a_nrm, vec3(0., 0., 1.)));
  gl_Position = a_nrm == vec3(0.) ? jit(u_vp * p) : stick(u_vp * p, u_vp * u_m * vec4(t, 0.), u_vp * u_m * vec4(cross(a_nrm, t), 0.));
}`
const lm_uv = (f, s, t, H) => [(f.lx + (s - f.smin) / 16 + .5) / LMW, (f.ly + (t - f.tmin) / 16 + .5) / H]

const dice = (pts, sz) => {
  let all = [pts]
  for (const k of [0, 1, 2]) {
    const lo = Math.min(...pts.map(p => p[k])), hi = Math.max(...pts.map(p => p[k]))
    for (let at = Math.floor(lo / sz + 1.001) * sz; at < hi - .1; at += sz) all = all.flatMap(q => [-1, 1].map(sg => {
      const o = []
      q.forEach((a, i) => {
        const b = q[(i + 1) % q.length], d0 = (a[k] - at) * sg, d1 = (b[k] - at) * sg
        if (d0 >= 0) o.push(a)
        if (d0 * d1 < 0) o.push(a.map((v, j) => v + (b[j] - v) * d0 / (d0 - d1)))
      })
      return o
    }).filter(o => o.length > 2 && o.some(p => Math.abs(p[k] - at) > .01)))
  }
  return all
}
const WFS = `#version 300 es
precision highp float; precision highp int;
in vec2 uv, lm; in vec3 wp, wet, nrm;
uniform sampler2D u_tex, u_lmt; uniform samplerCube u_sky;
uniform int u_mode; uniform float u_time, u_a; uniform vec3 u_eye, u_col; uniform bool u_mask;
out vec4 o;${BEAM}${DARK}
void main(){
  if (u_mode == 3) { o = vec4(texture(u_sky, wp - u_eye).rgb, 1.); return; }
  vec2 t = uv;
  if (u_mode == 2) t += vec2(sin(uv.y * 6.28 + u_time), sin(uv.x * 6.28 + u_time)) * .12;
  vec4 c = texture(u_tex, t);
  if (u_mask && c.a < .5) discard;
  c.rgb = u_mode == 1 ? c.rgb : dark(c.rgb, lit(u_mode == 2 ? wet : texture(u_lmt, lm).rgb, beam(wp, nrm)));
  o = vec4(c.rgb * u_col, u_mode == 4 ? c.a * u_a : u_a);
}`

const MVS = `#version 300 es
in vec3 a_pos, a_nrm; in vec2 a_uv; in vec4 a_joints, a_weights;
uniform vec4 u_b[192]; uniform mat4 u_vp; uniform vec3 u_ldir, u_lcol; uniform float u_amb, u_shade; uniform bool u_chrome; uniform vec3 u_r, u_u;
uniform vec4 u_dl[4]; uniform vec3 u_dc[4];
out vec2 uv; out vec3 col, wp, nrm;${JIT}
void main(){
  vec4 r0 = vec4(0.), r1 = vec4(0.), r2 = vec4(0.);
  for (int k = 0; k < 4; k++) {
    float wt = a_weights[k];
    if (wt > 0.) {
      int b = int(a_joints[k]) * 3;
      r0 += u_b[b] * wt; r1 += u_b[b+1] * wt; r2 += u_b[b+2] * wt;
    }
  }
  vec4 p = vec4(a_pos, 1.), n = vec4(a_nrm, 0.);
  vec3 w = vec3(dot(r0, p), dot(r1, p), dot(r2, p));
  vec3 N = normalize(vec3(dot(r0, n), dot(r1, n), dot(r2, n)));
  wp = w; nrm = N;
  float c = (dot(N, u_ldir) + .5) / 1.5;
  float i = min(1., u_amb + u_shade);
  if (c > 0.) i -= u_shade * c;
  col = u_lcol * max(i, 0.);
  for (int k = 0; k < 4; k++) {
    vec3 d = u_dl[k].xyz - w; float l = length(d);
    if (u_dl[k].w > l) col += u_dc[k] * (1. - l / u_dl[k].w) * max(0., dot(N, d / l) * .7 + .3);
  }
  uv = u_chrome ? vec2(dot(N, u_r), -dot(N, u_u)) * .5 + .5 : a_uv;
  gl_Position = jit(u_vp * vec4(w, 1.));
}`
const MFS = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; in vec3 col, wp, nrm; uniform sampler2D u_tex; uniform float u_a; out vec4 o;${BEAM}${DARK}
void main(){
  vec4 c = texture(u_tex, uv);
  if (c.a < .1) discard;
  o = vec4(dark(c.rgb, min(col + lit(vec3(0.), beam(wp, nrm)), vec3(1.))), c.a * u_a);
}`

const QVS = `#version 300 es
in vec3 a_pos; in vec2 a_uv; in vec4 a_col; uniform mat4 u_vp; out vec2 uv; out vec4 col;
void main(){ uv = a_uv; col = a_col; gl_Position = u_vp * vec4(a_pos, 1.); }`
const QFS = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; in vec4 col; uniform sampler2D u_tex; uniform bool u_add; out vec4 o;
void main(){ vec4 c = texture(u_tex, uv) * col; if (u_add) c.rgb *= c.a; o = c; }`

export function gamma_tabs(gamma = 2.5, bright = 1) {
  const g = 1 / gamma, g1 = 2 * g, b = clamp(bright, 0, 2), tex = new Uint8Array(256), lit = new Float32Array(1024)
  const g3 = b <= 0 ? .125 : b > 1 ? .05 : .125 - b * b * .075
  for (let i = 0; i < 256; i++) tex[i] = clamp(255 * Math.pow(i / 255, g1), 0, 255)
  for (let i = 0; i < 1024; i++) {
    let f = Math.pow(i / 1023, 2.5) * Math.max(1, b)
    f = f <= g3 ? f / g3 * .125 : .125 + (f - g3) / (1 - g3) * .875
    lit[i] = clamp(Math.pow(f, g), 0, 1)
  }
  return { tex, lit, k: [g, Math.max(1, b), g3] }
}

const STY = { 0: 'm', 1: 'mmnmmommommnonmmonqnmmo', 2: 'abcdefghijklmnopqrstuvwxyzyxwvutsrqponmlkjihgfedcba', 3: 'mmmmmaaaaammmmmaaaaaabcdefgabcdefg', 4: 'mamamamamama', 5: 'jklmnopqrstuvwxyzyxwvutsrqponmlkj', 6: 'nmonqnmomnmomomno', 7: 'mmmaaaabcdefgmmmmaaaammmaamm', 8: 'mmmaaammmaaammmabcdefaaaammmmabcdefmmmaaaa', 9: 'aaaaaaaazzzzzzzz', 10: 'mmamammmmammamamaaamammma', 11: 'abcdefghijklmnopqrrqponmlkjihgfedcba', 12: 'mmnnmmnnnmmnn' }

export class Rend {
  constructor(cv, cvars) {
    this.cv = cv; this.v = cvars; this.bsp = null
    const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!gl) throw Error('no webgl2, sorry')
    this.wp = this.prog(WVS, WFS); this.mp = this.prog(MVS, MFS); this.qp = this.prog(QVS, QFS)
    this.spr = mk_sprites(); this.dec = mk_decals()
    this.spr_t = this.tex(512, 512, this.spr.px, { clamp: 1 }); this.dec_t = this.tex(512, 512, this.dec.px, { clamp: 1 })
    this.white = this.tex(1, 1, new Uint8Array([255, 255, 255, 255]))
    this.skin_t = {}; this.mgl = {}; this.decs = []; this.d_n = 0
    this.leaks = {}
    this.sty = new Float32Array(256).fill(1); this.sty_s = { ...STY }
    this.tabs = gamma_tabs(cvars.gamma, cvars.brightness)
    this.qv = new Float32Array(9 * 6 * 6000)
    this.q_vao = gl.createVertexArray(); this.q_vbo = gl.createBuffer()
    gl.bindVertexArray(this.q_vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.q_vbo)
    gl.bufferData(gl.ARRAY_BUFFER, this.qv.byteLength, gl.DYNAMIC_DRAW)
    this.attr(this.qp, [['a_pos', 3], ['a_uv', 2], ['a_col', 4]])
    this.dv = new Float32Array(10 * 3 * 8000)
    this.d_vao = gl.createVertexArray(); this.d_vbo = gl.createBuffer()
    gl.bindVertexArray(this.d_vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.d_vbo)
    gl.bufferData(gl.ARRAY_BUFFER, this.dv.byteLength, gl.DYNAMIC_DRAW)
    this.attr(this.wp, [['a_pos', 3], ['a_uv', 2], ['a_lm', 2], ['a_nrm', 3]])
    this.sky_t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.sky_t)
    mk_sky().forEach((px, i) => gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, px))
    for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl['TEXTURE_' + k], v)
    this.w_tex = []
  }

  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t)
      gl.shaderSource(sh, s); gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(p, sh)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    const u = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name.replace('[0]', '')
      u[n] = gl.getUniformLocation(p, n)
    }
    return { p, u }
  }

  attr(pr, l) {
    const gl = this.gl, st = l.reduce((a, x) => a + x[1], 0) * 4
    let o = 0
    for (const [n, c] of l) {
      const i = gl.getAttribLocation(pr.p, n)
      if (i >= 0) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, st, o) }
      o += c * 4
    }
  }

  filt(t, o = {}) {
    const gl = this.gl, near = this.v.gl_texturemode.startsWith('GL_NEAREST')
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.clamp ? gl.LINEAR : near ? gl.NEAREST_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR)
  }

  tex(w, h, px, o = {}) {
    const gl = this.gl, t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
    if (!o.clamp) gl.generateMipmap(gl.TEXTURE_2D)
    else { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE) }
    this.filt(t, o)
    return t
  }

  crunch_px(im) {
    const { max_size: max_sz, snap } = CONFIG.tex_lock
    const sw = im.width || im.naturalWidth || 64, sh = im.height || im.naturalHeight || 64
    const k = Math.min(1, max_sz / Math.max(sw, sh, 1))
    const w = Math.max(snap, Math.min(max_sz, Math.round(sw * k / snap) * snap))
    const h = Math.max(snap, Math.min(max_sz, Math.round(sh * k / snap) * snap))
    const cv = (this._cv ||= document.createElement('canvas'))
    cv.width = w; cv.height = h
    const cx = cv.getContext('2d', { willReadFrequently: true })
    cx.imageSmoothingEnabled = false
    cx.clearRect(0, 0, w, h)
    cx.drawImage(im, 0, 0, w, h)
    const raw = cx.getImageData(0, 0, w, h).data, n = w * h
    const d = new Float32Array(n * 3)
    let hole = null
    for (let i = 0; i < n; i++) {
      if (raw[i * 4 + 3] < 128) { (hole ||= new Uint8Array(n))[i] = 1; continue }
      d[i * 3] = raw[i * 4]; d[i * 3 + 1] = raw[i * 4 + 1]; d[i * 3 + 2] = raw[i * 4 + 2]
    }
    const q = quantize({ w, h, d, hole }), px = new Uint8Array(n * 4), g = this.tabs.tex
    for (let i = 0; i < n; i++) {
      const p = q.pix[i]
      if (hole && p === 255) continue
      px[i * 4] = g[q.pal[p * 3]]; px[i * 4 + 1] = g[q.pal[p * 3 + 1]]; px[i * 4 + 2] = g[q.pal[p * 3 + 2]]; px[i * 4 + 3] = 255
    }
    return { w, h, px }
  }

  img_tex(src) {
    const gl = this.gl
    const put = (t, im) => {
      const { w, h, px } = this.crunch_px(im)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
      gl.generateMipmap(gl.TEXTURE_2D)
      this.filt(t)
    }
    if (typeof src === 'string') {
      const t = this.tex(1, 1, new Uint8Array([128, 128, 128, 255]))
      const im = new Image()
      im.crossOrigin = 'anonymous'
      im.onload = () => put(t, im)
      im.src = src
      return t
    }
    if (src?.img) { const t = gl.createTexture(); put(t, src.img); return t }
    if (src?.rgba) { const g = this.tabs.tex, c = src.rgba; return this.tex(1, 1, new Uint8Array([g[c[0]], g[c[1]], g[c[2]], c[3] ?? 255])) }
    const t = gl.createTexture()
    put(t, src)
    return t
  }

  pal_tex(t) {
    const max_sz = CONFIG.tex_lock.max_size
    const mask = t.name?.[0] === '{', g = this.tabs.tex
    let w = t.w, h = t.h
    if (w > max_sz || h > max_sz) {
      const k = max_sz / Math.max(w, h)
      w = Math.max(16, Math.round(w * k / 16) * 16); h = Math.max(16, Math.round(h * k / 16) * 16)
    }
    const px = new Uint8Array(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const si = ((y * t.h / h) | 0) * t.w + ((x * t.w / w) | 0), di = y * w + x, p = t.pix[si]
      if (mask && p === 255) continue
      px[di * 4] = g[t.pal[p * 3]]; px[di * 4 + 1] = g[t.pal[p * 3 + 1]]; px[di * 4 + 2] = g[t.pal[p * 3 + 2]]; px[di * 4 + 3] = 255
    }
    return this.tex(w, h, px)
  }

  skin(n) {
    if (this.skin_t[n]) return this.skin_t[n]
    if (TEXTURES[n]) return this.skin_t[n] = this.img_tex(TEXTURES[n])
    if (glb_imgs.has(n)) {
      const entry = glb_imgs.get(n)
      if (entry?.alias && TEXTURES[entry.alias]) return this.skin_t[n] = this.img_tex(TEXTURES[entry.alias])
      return this.skin_t[n] = this.img_tex(entry)
    }
    if (skins[n]) { const im = skins[n](); return this.skin_t[n] = this.pal_tex({ w: im.w, h: im.h, ...quantize(im) }) }
    return this.white
  }

  refilter() { for (const t of [...this.w_tex, ...Object.values(this.skin_t)]) if (t) this.filt(t) }

  regamma() {
    this.tabs = gamma_tabs(this.v.gamma, this.v.brightness)
    for (const t of Object.values(this.skin_t)) this.gl.deleteTexture(t)
    this.skin_t = {}
    if (this.bsp) this.load(this.bsp)
  }

  load(bsp) {
    const gl = this.gl
    for (const k in TEXTURES) this.skin(k)
    for (const t of this.w_tex) if (t) gl.deleteTexture(t)
    this.bsp = bsp; this.leaks = {}
    for (const l of (bsp.ents[0]?._leaks || '').split(' ')) if (l) {
      const [s, st, ms] = l.split(',')
      this.leaks[s] = { st: +st, ms: ms.split('+') }; this.sty[s] = 0
    }
    const miss = this.pal_tex({ name: '', w: 16, h: 16, pix: Uint8Array.from({ length: 256 }, (_, i) => (i >> 3 ^ i >> 7) & 1), pal: [20, 0, 20, 230, 0, 230] })
    this.w_tex = bsp.texs.map(t => TEXTURES[t.name] ? this.img_tex(TEXTURES[t.name]) : t.pix ? this.pal_tex(t) : miss)
    this.anim = bsp.texs.map((t, i) => {
      if (t.name[0] !== '+') return null
      const set = k => bsp.texs.map((q, j) => [q.name, j]).filter(([n]) => n[0] === '+' && n.slice(2) === t.name.slice(2) && (k ? /[a-j]/ : /\d/).test(n[1])).sort().map(q => q[1])
      const a = set(0), b = set(1)
      return { a: a.length ? a : [i], b: b.length ? b : a.length ? a : [i] }
    })

    const lit = bsp.faces.filter(f => f.lofs >= 0 && !f.sky && !f.liq && f.lw < 64 && f.lh < 64).sort((a, b) => b.lh - a.lh)
    let x = 2, y = 0, rh = 2
    for (const f of lit) {
      if (x + f.lw > LMW) { x = 0; y += rh; rh = 0 }
      f.lx = x; f.ly = y; x += f.lw; rh = Math.max(rh, f.lh)
    }
    const H = this.lmh = Math.max(16, y + rh)
    this.lit = lit
    if (this.lm_t) gl.deleteTexture(this.lm_t)

    this.lm_t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.lm_t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, LMW, H, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, new Uint32Array(LMW * H).fill(0xffffffff))
    for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v)
    this.todo = new Set()
    for (const k in this.leaks) this.leaks[k].fs = []
    for (const f of lit) {
      f.lk = []
      const n = f.lw * f.lh * 3
      f.sty.forEach((s, k) => {
        if (!this.leaks[s]) return
        const o = f.lofs + k * n
        for (let i = 0; i < n; i++) if (bsp.light[o + i] > 8) { f.lk.push([s, o]); this.leaks[s].fs.push(f); break }
      })
    }
    for (const f of lit) this.build_lm(f, [])

    const vs = [], ix = []
    this.batches = bsp.models.map(m => {
      const by = new Map()
      for (let i = m.ff; i < m.ff + m.nf; i++) {
        const f = bsp.faces[i], t = bsp.texs[f.tex] || { w: 16, h: 16 }
        if (!by.has(f.tex)) by.set(f.tex, [])
        const l = by.get(f.tex)
        for (const pts of f.liq ? dice(f.pts, 48) : [f.pts]) {
          const c = pts.reduce(add, [0, 0, 0]).map(q => q / pts.length), b = vs.length / 10, n = pts.length
          for (const p of [c, ...pts]) {
            const s = dot(p, f.vs) + f.vs[3], tt = dot(p, f.vt) + f.vt[3]
            vs.push(...p, s / t.w, tt / t.h, ...(f.liq ? this.wet_lm(p, c, H) : f.lx === undefined ? [.5 / LMW, .5 / H] : lm_uv(f, s, tt, H)), ...f.n)
          }
          for (let k = 0; k < n; k++) l.push(b, b + 1 + k, b + 1 + (k + 1) % n)
        }
      }
      return [...by].map(([tex, l]) => {
        const r = { tex, first: ix.length * 4, n: l.length, name: bsp.texs[tex]?.name || '' }
        for (const q of l) ix.push(q)
        return r
      })
    })
    this.w_vao ||= gl.createVertexArray(); this.w_vbo ||= gl.createBuffer(); this.w_ibo ||= gl.createBuffer()
    gl.bindVertexArray(this.w_vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.w_vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vs), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.w_ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW)
    this.attr(this.wp, [['a_pos', 3], ['a_uv', 2], ['a_lm', 2], ['a_nrm', 3]])
    gl.bindVertexArray(null)
    this.decs = []; this.d_n = 0; this.dirty = new Set(); this.sty_old = this.sty.slice()
  }

  wet_lm(p, c, H) {
    const a = ma(p, .06, sub(c, p)), t = this.bsp.trace([a[0], a[1], a[2] - .5], [a[0], a[1], a[2] - 600]), f = t.frac < 1 && !t.start_solid && this.bsp.face_at(t.end, t.n, 1)
    if (!f || f.lx === undefined) return [.5 / LMW, .5 / H]
    return lm_uv(f, clamp(dot(t.end, f.vs) + f.vs[3], f.smin, f.smin + (f.lw - 1) * 16), clamp(dot(t.end, f.vt) + f.vt[3], f.tmin, f.tmin + (f.lh - 1) * 16), H)
  }

  build_lm(f, dls) {
    const n = f.lw * f.lh, bl = new Float32Array(n * 3), L = this.bsp.light, tab = this.tabs.lit, px = new Uint32Array(n)
    for (let k = 0; k < f.sty.length && f.sty[k] !== 255; k++) {
      const s = this.sty[f.sty[k]], o = f.lofs + k * n * 3
      if (s && !this.leaks[f.sty[k]]) for (let i = 0; i < n * 3; i++) bl[i] += L[o + i] * s
    }

    const lk = f.lk.map(([s, o]) => [this.sty[s], o]).filter(x => x[0])
    if (lk.length) for (let i = 0; i < n * 3; i++) {
      let x = 0
      for (let j = 0; j < lk.length; j++) { const v = L[lk[j][1] + i] * lk[j][0]; x += v * v }
      if (x) bl[i] = Math.sqrt(bl[i] * bl[i] + x)
    }
    for (const d of dls) {
      const dp = dot(d.pos, f.n) - f.d, r = d.rad - Math.abs(dp)
      if (r <= 0) continue
      const s0 = dot(d.pos, f.vs) + f.vs[3] - f.smin, t0 = dot(d.pos, f.vt) + f.vt[3] - f.tmin
      const ks = 1 / Math.hypot(f.vs[0], f.vs[1], f.vs[2]), kt = 1 / Math.hypot(f.vt[0], f.vt[1], f.vt[2])
      for (let j = 0, i = 0; j < f.lh; j++) for (let q = 0; q < f.lw; q++, i += 3) {
        const a = Math.abs(s0 - q * 16) * ks, b = Math.abs(t0 - j * 16) * kt, e = a > b ? a + b / 2 : b + a / 2
        if (e < r) { const g = (r - e) / d.rad * 255; bl[i] += g * d.col[0]; bl[i + 1] += g * d.col[1]; bl[i + 2] += g * d.col[2] }
      }
    }
    for (let i = 0; i < n; i++) {

      const m = Math.max(bl[i * 3], bl[i * 3 + 1], bl[i * 3 + 2]), v = m > 255 ? 1020 / m : 4
      const c = k => tab[Math.min(1023, bl[i * 3 + k] * v | 0)] * 1023 + .5 | 0
      px[i] = c(0) | c(1) << 10 | c(2) << 20 | 3 << 30
    }
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.lm_t)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, f.lx, f.ly, f.lw, f.lh, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, px)
  }

  set_style(i, s) { this.sty_s[i] = s }

  upd_lights(time, dls) {
    const fr = time * 10 | 0, ch = new Set()
    for (const k in this.sty_s) if (!this.leaks[k]) {
      const s = this.sty_s[k], v = s.length ? (s.charCodeAt(fr % s.length) - 97) * 22 / 264 : 0
      if (v !== this.sty[k]) { this.sty[k] = v; ch.add(+k) }
    }
    for (const k in this.leaks) {
      const l = this.leaks[k], a = Math.ceil((this.gap?.(l.ms) || 0) * 8) / 8, v = this.sty[l.st] * (a * a * (3 - 2 * a)) ** .55
      if (v !== this.sty[k]) { this.sty[k] = v; for (const f of l.fs) this.todo.add(f) }
    }
    const now = new Map()
    for (const d of dls) for (const f of this.lit) {
      const org = f.mdl ? this.mdl_org?.[f.mdl] : null, p = org ? sub(d.pos, org) : d.pos
      const dp = dot(p, f.n) - f.d
      if (dp < 0 || dp > d.rad) continue
      const s = dot(p, f.vs) + f.vs[3] - f.smin, t = dot(p, f.vt) + f.vt[3] - f.tmin

      const rs = d.rad * Math.hypot(f.vs[0], f.vs[1], f.vs[2]), rt = d.rad * Math.hypot(f.vt[0], f.vt[1], f.vt[2])
      if (s < -rs || t < -rt || s > f.lw * 16 + rs || t > f.lh * 16 + rt) continue
      if (!now.has(f)) now.set(f, [])
      now.get(f).push(org ? { ...d, pos: p } : d)
    }
    for (const f of this.lit) {
      if (now.has(f)) this.build_lm(f, now.get(f))
      else if (this.dirty.has(f) || (ch.size && f.sty.some(s => ch.has(s)))) this.build_lm(f, [])
    }

    const t0 = performance.now()
    for (const f of this.todo) {
      this.todo.delete(f)
      if (!now.has(f)) this.build_lm(f, [])
      if (performance.now() - t0 > 3) break
    }
    this.dirty = new Set(now.keys())
  }

  lm_at(p) {
    if (!this.bsp) return null
    const tr = this.bsp.trace(p, [p[0], p[1], p[2] - 2048]), f = this.bsp.face_at(tr.end, tr.n)
    if (!f || f.lx === undefined) return null
    const s = clamp((dot(tr.end, f.vs) + f.vs[3] - f.smin) / 16 | 0, 0, f.lw - 1), t = clamp((dot(tr.end, f.vt) + f.vt[3] - f.tmin) / 16 | 0, 0, f.lh - 1)
    const n = f.lw * f.lh, o = [0, 0, 0]
    for (let k = 0; k < f.sty.length && f.sty[k] !== 255; k++) for (let c = 0; c < 3; c++) {
      const v = this.bsp.light[f.lofs + (k * n + t * f.lw + s) * 3 + c] * this.sty[f.sty[k]] / 255
      if (v) o[c] = this.leaks[f.sty[k]] ? Math.hypot(o[c], v) : o[c] + v
    }
    return o
  }

  light_pt(p) {
    if (this.v.r_fullbright) return { col: [1, 1, 1], dir: [0, 0, -1], amb: .8, shade: .2 }
    let c = this.lm_at(p)
    for (const q of [[24, 0, 0], [-24, 0, 0], [0, 24, 0], [0, -24, 0]]) c ||= this.lm_at(add(p, q))
    if (!c) return { col: [.1, .1, .1], dir: [0, 0, -1], amb: .6, shade: .4 }
    const s = q => { const l = this.lm_at(add(p, q)); return l ? l[0] + l[1] + l[2] : 0 }
    const d = norm([s([-20, 0, 0]) - s([20, 0, 0]), s([0, -20, 0]) - s([0, 20, 0]), -.45])
    const m = Math.max(...c, .001), t = this.tabs.lit, tot = t[clamp(m * 1023 | 0, 0, 1023)]
    return { col: c.map(x => (x / m * .6 + .4) * tot * 1.25), dir: d, amb: .5, shade: .5 }
  }

  add_decal(name, p, n, sz, fr) {
    const s = this.dec.ix[name]
    if (!s || !this.bsp) return
    const [u0, v0, u1, v1] = this.dec.uv(name, fr ?? Math.floor(Math.random() * s.cnt))
    const U = norm(Math.abs(n[2]) > .7 ? cross([0, 1, 0], n) : cross([0, 0, 1], n)), V = cross(n, U)
    const seen = new Set(), vs = []
    for (const o of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = ma(ma(p, o[0] * sz, U), o[1] * sz, V)
      for (const f of this.bsp.cell(...q) || []) {
        if (seen.has(f) || f.lx === undefined || dot(f.n, n) < .7 || Math.abs(dot(p, f.n) - f.d) > 4) continue
        seen.add(f)
        let w = f.pts
        for (const [ax, g] of [[U, 1], [U, -1], [V, 1], [V, -1]]) {
          const out = []
          for (let i = 0; i < w.length; i++) {
            const a = w[i], b = w[(i + 1) % w.length], da = sz - g * dot(sub(a, p), ax), db = sz - g * dot(sub(b, a), ax)
            if (da >= 0) out.push(a)
            if (da * db < 0) out.push(add(a, mul(sub(b, a), da / (da - db))))
          }
          w = out
          if (w.length < 3) break
        }
        if (w.length < 3) continue
        const vt = w.map(q2 => {
          const d = sub(q2, p), a = dot(d, U) / sz * .5 + .5, b = .5 - dot(d, V) / sz * .5, s2 = dot(q2, f.vs) + f.vs[3], t2 = dot(q2, f.vt) + f.vt[3]
          return [...ma(q2, .08, f.n), u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, (f.lx + (s2 - f.smin) / 16 + .5) / LMW, (f.ly + (t2 - f.tmin) / 16 + .5) / this.lmh, ...f.n]
        })
        for (let i = 1; i < vt.length - 1; i++) vs.push(...vt[0], ...vt[i], ...vt[i + 1])
      }
    }
    if (!vs.length) return
    this.decs.push(vs)
    while (this.decs.length > this.v.r_decals || this.decs.reduce((a, d) => a + d.length, 0) > this.dv.length) this.decs.shift()
    let o = 0
    for (const d of this.decs) { this.dv.set(d, o); o += d.length }
    this.d_n = o / 10
    const gl = this.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, this.d_vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dv.subarray(0, o))
  }

  draw_bmodel(i, o, pass) {
    const gl = this.gl, u = this.wp.u, e = o.ent
    const rm = e?.rendermode || 0

    const q = this.bsp.models[i], tiny = i && q.maxs.every((x, k) => x - q.mins[k] < 20)
    gl.uniform2fv(u.u_grid, tiny ? [0, 0] : this.grid)
    for (const b of this.batches[i] || []) {
      const liq = b.name[0] === '!' || b.name[0] === '*', sky = b.name.startsWith('sky')
      const blend = liq ? this.v.r_wateralpha < 1 || rm > 0 : rm === 1 || rm === 2 || rm === 3 || rm === 5
      if (pass !== (blend ? 1 : 0)) continue
      let t = b.tex
      const an = this.anim[t]
      let glow = false
      if (an) { const l = e?.frame ? an.b : an.a; t = l[(this.time * 10 | 0) % l.length]; glow = !!e?.frame && b.name[2] === '~' }
      gl.uniform1i(u.u_mode, sky ? 3 : liq ? 2 : rm === 2 || rm === 5 || glow ? 1 : 0)
      gl.uniform1i(u.u_mask, b.name[0] === '{' ? 1 : 0)
      gl.uniform1f(u.u_a, liq ? (rm ? e.renderamt / 255 : this.v.r_wateralpha) : blend ? e.renderamt / 255 : 1)
      gl.blendFunc(gl.SRC_ALPHA, rm === 5 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
      if (liq) gl.disable(gl.CULL_FACE)
      gl.bindTexture(gl.TEXTURE_2D, this.v.r_lightmap ? this.white : this.w_tex[t])
      gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_INT, b.first)
      if (liq) gl.enable(gl.CULL_FACE)
    }
  }

  draw_mdl(d) {
    const gl = this.gl, m = mdls[d.mdl]
    if (!m || !m.verts?.length) return
    const { u } = this.mp
    let g = this.mgl[d.mdl]
    if (!g || m.dirty_gl) {
      if (g) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vbo) }
      g = this.mgl[d.mdl] = { vao: gl.createVertexArray(), vbo: gl.createBuffer() }
      gl.bindVertexArray(g.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, g.vbo); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW)
      this.attr(this.mp, [['a_pos', 3], ['a_nrm', 3], ['a_uv', 2], ['a_joints', 4], ['a_weights', 4]])
      m.dirty_gl = false
    }
    const l = d.lit || this.light_pt(d.lpos || d.pos)
    gl.bindVertexArray(g.vao)
    gl.uniform4fv(u.u_b, d.mats)
    gl.uniform2fv(u.u_grid, d.still ? [0, 0] : this.grid)
    gl.uniform3fv(u.u_ldir, l.dir); gl.uniform3fv(u.u_lcol, l.col)
    gl.uniform1f(u.u_amb, l.amb); gl.uniform1f(u.u_shade, l.shade); gl.uniform1f(u.u_a, d.amt ?? 1)
    if (d.amt < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA) }
    for (const q of m.groups) {
      gl.bindTexture(gl.TEXTURE_2D, this.skin(q.tex))
      gl.uniform1i(u.u_chrome, q.tex === 'chrome' ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, q.first, q.n * (d.part ?? 1))
    }
    if (d.amt < 1) gl.disable(gl.BLEND)
  }

  quads(qs, tex, additive, vp) {
    if (!qs.length) return
    const gl = this.gl, v = this.qv
    gl.useProgram(this.qp.p)
    gl.uniformMatrix4fv(this.qp.u.u_vp, false, vp)
    gl.uniform1i(this.qp.u.u_add, additive ? 1 : 0)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.blendFunc(additive ? gl.ONE : gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(this.q_vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.q_vbo)
    for (let s = 0; s < qs.length; s += 6000) {
      let o = 0
      const e = Math.min(qs.length, s + 6000)
      for (let i = s; i < e; i++) {
        const { p, uv: [a, b, c, d], c: k } = qs[i], U = [a, c, c, a], V = [b, b, d, d]
        for (const j of [0, 1, 2, 0, 2, 3]) {
          const q = p[j]
          v[o++] = q[0]; v[o++] = q[1]; v[o++] = q[2] || 0; v[o++] = U[j]; v[o++] = V[j]
          v[o++] = k[0]; v[o++] = k[1]; v[o++] = k[2]; v[o++] = k[3]
        }
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, v.subarray(0, o))
      gl.drawArrays(gl.TRIANGLES, 0, o / 9)
    }
  }

  bill(p, sz, rot, ax) {
    const c = Math.cos(rot) * sz, s = Math.sin(rot) * sz, { r, u } = ax
    const a = add(mul(r, c), mul(u, s)), b = add(mul(r, -s), mul(u, c))
    return [add(sub(p, a), b), add(add(p, a), b), sub(add(p, a), b), sub(sub(p, a), b)]
  }

  beam(a, b, w, eye) {
    const s = mul(norm(cross(sub(b, a), sub(a, eye))), w / 2)
    return [add(a, s), add(b, s), sub(b, s), sub(a, s)]
  }

  resize() {
    const cv = this.cv, h = CONFIG.lines, w = Math.round(h * cv.clientWidth / Math.max(1, cv.clientHeight))
    if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h }
    this.w = cv.width || 1; this.h = cv.height || 1
  }

  frame(sc) {
    const gl = this.gl
    this.resize()
    gl.viewport(0, 0, this.w, this.h)
    if (!this.bsp || !sc.bents) {
      gl.clearColor(.06, .07, .06, 1)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      return
    }
    const { eye, ang, time } = sc
    this.time = time
    this.mdl_org = {}
    for (const b of sc.bents) this.mdl_org[b.i] = b.pos
    this.upd_lights(time, sc.dls)
    const asp = this.w / this.h, ax = ang_vecs(ang)
    const fovy = 2 * Math.atan(Math.tan(sc.fov * Math.PI / 360) * .75) * 180 / Math.PI
    const V = view_mat(eye, ang), vp = this.vp = m44_mul(proj_mat(fovy, asp, 4, 16384), V)
    gl.clearColor(0, 0, 0, 1)
    gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL)

    const j = CONFIG.jitter * 2, grid = this.grid = j ? [this.w / j, this.h / j] : [0, 0]
    const I = m34_to44(m34([0, 0, 0], [0, 0, 0])), u = this.wp.u
    const spot = (q, s) => {
      gl.uniform2f(q.u_dk, (time * 20 | 0) % 64, this.v.r_fullbright ? 0 : this.v.r_dark)
      gl.uniform3fv(q.u_tab, this.tabs.k); gl.uniform3fv(q.u_sc, s ? s.col : [0, 0, 0])
      if (s) { gl.uniform4f(q.u_sp, ...s.pos, s.far); gl.uniform3fv(q.u_sf, s.dir) }
    }
    const w_begin = () => {
      gl.useProgram(this.wp.p); spot(u, sc.spot)
      gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniformMatrix4fv(u.u_m, false, I)
      gl.uniform2fv(u.u_grid, grid); gl.uniform1f(u.u_time, time); gl.uniform3fv(u.u_eye, eye); gl.uniform3f(u.u_col, 1, 1, 1)
      gl.uniform1i(u.u_tex, 0); gl.uniform1i(u.u_lmt, 1); gl.uniform1i(u.u_sky, 2)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.sky_t)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.v.r_fullbright ? this.white : this.lm_t)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindVertexArray(this.w_vao)
    }
    const b_pass = pass => {
      for (const b of sc.bents) {
        const m = m34(b.ang, b.pos), q = b.ent?.squash
        if (q) { m[10] *= q[0]; m[11] += q[1] * (1 - q[0]) }
        gl.uniformMatrix4fv(u.u_m, false, m34_to44(m))
        this.draw_bmodel(b.i, b, pass)
      }
      gl.uniformMatrix4fv(u.u_m, false, I)
    }
    w_begin()
    this.draw_bmodel(0, {}, 0)
    b_pass(0)

    if (this.d_n && this.decs.length) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); gl.disable(gl.CULL_FACE)
      gl.uniform1i(u.u_mode, 4); gl.uniform1f(u.u_a, 1); gl.uniform1i(u.u_mask, 0)
      gl.bindTexture(gl.TEXTURE_2D, this.dec_t)
      gl.bindVertexArray(this.d_vao); gl.drawArrays(gl.TRIANGLES, 0, this.d_n)
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE)
    }

    const m_begin = (vp2, view) => {
      const q = this.mp.u, D = new Float32Array(16), C = new Float32Array(12)
      const dls = view && sc.spot ? [sc.spot.hit, ...sc.dls] : sc.dls
      dls.slice(0, 4).forEach((d, i) => { D.set([...d.pos, d.rad], i * 4); C.set(d.col, i * 3) })
      gl.useProgram(this.mp.p); spot(q, view ? null : sc.spot)
      gl.uniformMatrix4fv(q.u_vp, false, vp2); gl.uniform2fv(q.u_grid, grid); gl.uniform3fv(q.u_r, ax.r); gl.uniform3fv(q.u_u, ax.u)
      gl.uniform4fv(q.u_dl, D); gl.uniform3fv(q.u_dc, C); gl.uniform1i(q.u_tex, 0)
    }
    m_begin(vp); gl.frontFace(gl.CCW)
    for (const d of sc.mdls) this.draw_mdl(d)
    gl.frontFace(gl.CW)

    gl.enable(gl.BLEND); gl.depthMask(false)
    w_begin()
    this.draw_bmodel(0, {}, 1)
    b_pass(1)

    gl.disable(gl.CULL_FACE)
    const al = [], ad = []
    for (const s of sc.sprs) (s.add ? ad : al).push({ p: s.b ? this.beam(s.a, s.b, s.w, eye) : this.bill(s.p, s.sz, s.rot || 0, ax), uv: this.spr.uv(s.n, s.fr || 0), c: s.c })
    this.quads(al, this.spr_t, false, vp)
    this.quads(ad, this.spr_t, true, vp)
    gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true)

    if (sc.view) {
      gl.depthRange(0, .3)
      const vvp = m44_mul(proj_mat(2 * Math.atan(Math.tan(Math.min(90, sc.fov) * Math.PI / 360) * .75) * 180 / Math.PI, asp, 1, 4096), V)
      m_begin(vvp, true); gl.frontFace(gl.CCW)
      this.draw_mdl(sc.view)
      for (const d of sc.view.and || []) this.draw_mdl(d)
      gl.frontFace(gl.CW)
      if (sc.view.sprs?.length) {
        gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE)
        this.quads(sc.view.sprs.map(s => ({ p: this.bill(s.p, s.sz, s.rot, ax), uv: this.spr.uv(s.n, s.fr), c: s.c })), this.spr_t, true, vvp)
        gl.disable(gl.BLEND); gl.depthMask(true)
      }
      gl.depthRange(0, 1)
    }

    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND)
    const O = new Float32Array([2 / this.w, 0, 0, 0, 0, -2 / this.h, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1])
    for (const c of sc.fades) this.quads([{ p: [[0, 0], [this.w, 0], [this.w, this.h], [0, this.h]], uv: [0, 0, 1, 1], c }], this.white, false, O)
    if (sc.hud) { this.quads(sc.hud.al, sc.hud.tex, false, O); this.quads(sc.hud.ad, sc.hud.tex, true, O) }
    gl.depthMask(true)
  }

  up_tex(cv) {
    const gl = this.gl, t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv)
    for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
}
