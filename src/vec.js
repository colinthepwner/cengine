export const DEG = Math.PI / 180
export const v3 = (x = 0, y = 0, z = 0) => [x, y, z]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
export const ma = (a, s, b) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = a => Math.hypot(a[0], a[1], a[2])
export const len2d = a => Math.hypot(a[0], a[1])
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const norm = a => { const l = len(a); return l ? mul(a, 1 / l) : [0, 0, 0] }
export const lerp = (a, b, t) => a + (b - a) * t
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a)
export const irnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
export const pick = a => a[Math.floor(Math.random() * a.length)]
export const rvec = s => [rnd(-s, s), rnd(-s, s), rnd(-s, s)]

export function ang_mod(a) { a %= 360; return a < 0 ? a + 360 : a }
export function ang_diff(a, b) { const d = ang_mod(a - b); return d > 180 ? d - 360 : d }

export function ang_vecs(a) {
  const sp = Math.sin(a[0] * DEG), cp = Math.cos(a[0] * DEG)
  const sy = Math.sin(a[1] * DEG), cy = Math.cos(a[1] * DEG)
  const sr = Math.sin(a[2] * DEG), cr = Math.cos(a[2] * DEG)
  return {
    f: [cp * cy, cp * sy, -sp],
    r: [-sr * sp * cy + cr * sy, -sr * sp * sy - cr * cy, -sr * cp],
    u: [cr * sp * cy + sr * sy, cr * sp * sy - sr * cy, cr * cp]
  }
}

export function vec_angs(v) {
  return [-Math.atan2(v[2], Math.hypot(v[0], v[1])) / DEG, ang_mod(Math.atan2(v[1], v[0]) / DEG), 0]
}

export function m34(ang, pos, o = new Float32Array(12)) {
  const { f, r, u } = ang_vecs(ang)
  for (let i = 0; i < 3; i++) {
    o[i * 4] = f[i]; o[i * 4 + 1] = -r[i]; o[i * 4 + 2] = u[i]; o[i * 4 + 3] = pos[i]
  }
  return o
}

export function trs_m34(t, q, s, o = new Float32Array(12)) {
  const [x, y, z, w] = q, [sx, sy, sz] = s
  const xx = x + x, yy = y + y, zz = z + z
  const xy = x * yy, xz = x * zz, yz = y * zz, wx = w * xx, wy = w * yy, wz = w * zz
  const x2 = x * xx, y2 = y * yy, z2 = z * zz
  o[0] = (1 - y2 - z2) * sx; o[1] = (xy - wz) * sy; o[2] = (xz + wy) * sz; o[3] = t[0]
  o[4] = (xy + wz) * sx; o[5] = (1 - x2 - z2) * sy; o[6] = (yz - wx) * sz; o[7] = t[1]
  o[8] = (xz - wy) * sx; o[9] = (yz + wx) * sy; o[10] = (1 - x2 - y2) * sz; o[11] = t[2]
  return o
}

export function q_slerp(a, b, t) {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], sg = 1
  if (c < 0) { c = -c; sg = -1 }
  let k0 = 1 - t, k1 = t * sg
  if (c < .9995) {
    const th = Math.acos(clamp(c, -1, 1)), sn = Math.sin(th)
    k0 = Math.sin((1 - t) * th) / sn; k1 = Math.sin(t * th) / sn * sg
  }
  const x = a[0] * k0 + b[0] * k1, y = a[1] * k0 + b[1] * k1, z = a[2] * k0 + b[2] * k1, w = a[3] * k0 + b[3] * k1
  const l = Math.hypot(x, y, z, w) || 1
  return [x / l, y / l, z / l, w / l]
}

export function m34_mul(a, b, o = new Float32Array(12)) {
  for (let i = 0; i < 3; i++) {
    const x = a[i * 4], y = a[i * 4 + 1], z = a[i * 4 + 2]
    for (let j = 0; j < 4; j++) o[i * 4 + j] = x * b[j] + y * b[4 + j] + z * b[8 + j]
    o[i * 4 + 3] += a[i * 4 + 3]
  }
  return o
}

export const m34_pt = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]
export const m34_rot = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2]]
export const m34_irot = (m, p) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]
export const m34_ipt = (m, p) => m34_irot(m, [p[0] - m[3], p[1] - m[7], p[2] - m[11]])

export function m34_inv_pt(m, p) {
  const dx = p[0] - m[3], dy = p[1] - m[7], dz = p[2] - m[11]
  const s0 = m[0] * m[0] + m[4] * m[4] + m[8] * m[8] || 1
  const s1 = m[1] * m[1] + m[5] * m[5] + m[9] * m[9] || 1
  const s2 = m[2] * m[2] + m[6] * m[6] + m[10] * m[10] || 1
  return [(m[0] * dx + m[4] * dy + m[8] * dz) / s0, (m[1] * dx + m[5] * dy + m[9] * dz) / s1, (m[2] * dx + m[6] * dy + m[10] * dz) / s2]
}

export function proj_mat(fovy, asp, n, f) {
  const t = 1 / Math.tan(fovy * DEG / 2)
  return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0])
}

export function view_mat(pos, ang) {
  const { f, r, u } = ang_vecs(ang)
  return new Float32Array([
    r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0,
    -dot(r, pos), -dot(u, pos), dot(f, pos), 1])
}

export function m44_mul(a, b) {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
    o[c * 4 + r] = s
  }
  return o
}

export const m34_to44 = m => new Float32Array([m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, m[3], m[7], m[11], 1])
