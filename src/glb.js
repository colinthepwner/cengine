import { mdls, infer_hitgroup } from './mdl.js'
import { m34, trs_m34, q_slerp, m34_mul, m34_pt, m34_inv_pt, m34_rot, lerp3, norm, sub, clamp } from './vec.js'
import { mend } from './mend.js'

export const glb_imgs = new Map()
let tex_seq = 0

const G = [2, 0, 1]
const cv_v3 = v => [v[2], v[0], v[1]]
const cv_s3 = v => [v[2], v[0], v[1]]
const cv_q4 = q => [q[2], q[0], q[1], q[3]]
function cv_m4(M, o = new Float32Array(12)) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) o[r * 4 + c] = M[G[c] * 4 + G[r]]
    o[r * 4 + 3] = M[12 + G[r]]
  }
  return o
}

function inv_m34(m) {
  const a00 = m[0], a01 = m[1], a02 = m[2], a10 = m[4], a11 = m[5], a12 = m[6], a20 = m[8], a21 = m[9], a22 = m[10]
  const b01 = a22 * a11 - a12 * a21, b11 = -a22 * a10 + a12 * a20, b21 = a21 * a10 - a11 * a20
  const det = a00 * b01 + a01 * b11 + a02 * b21 || 1, id = 1 / det
  const o = new Float32Array(12)
  o[0] = b01 * id; o[1] = (-a22 * a01 + a02 * a21) * id; o[2] = (a12 * a01 - a02 * a11) * id
  o[4] = b11 * id; o[5] = (a22 * a00 - a02 * a20) * id; o[6] = (-a12 * a00 + a02 * a10) * id
  o[8] = b21 * id; o[9] = (-a21 * a00 + a01 * a20) * id; o[10] = (a11 * a00 - a01 * a10) * id
  o[3] = -(o[0] * m[3] + o[1] * m[7] + o[2] * m[11])
  o[7] = -(o[4] * m[3] + o[5] * m[7] + o[6] * m[11])
  o[11] = -(o[8] * m[3] + o[9] * m[7] + o[10] * m[11])
  return o
}

function mat_trs(m) {
  const t = [m[3], m[7], m[11]]
  const sx = Math.hypot(m[0], m[4], m[8]) || 1, sy = Math.hypot(m[1], m[5], m[9]) || 1, sz = Math.hypot(m[2], m[6], m[10]) || 1
  const r00 = m[0] / sx, r01 = m[1] / sy, r02 = m[2] / sz
  const r10 = m[4] / sx, r11 = m[5] / sy, r12 = m[6] / sz
  const r20 = m[8] / sx, r21 = m[9] / sy, r22 = m[10] / sz
  const tr = r00 + r11 + r22
  let q
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(r21 - r12) / s, (r02 - r20) / s, (r10 - r01) / s, .25 * s] }
  else if (r00 > r11 && r00 > r22) { const s = Math.sqrt(1 + r00 - r11 - r22) * 2; q = [.25 * s, (r01 + r10) / s, (r02 + r20) / s, (r21 - r12) / s] }
  else if (r11 > r22) { const s = Math.sqrt(1 + r11 - r00 - r22) * 2; q = [(r01 + r10) / s, .25 * s, (r12 + r21) / s, (r02 - r20) / s] }
  else { const s = Math.sqrt(1 + r22 - r00 - r11) * 2; q = [(r02 + r20) / s, (r12 + r21) / s, .25 * s, (r10 - r01) / s] }
  return { t, q, s: [sx, sy, sz] }
}

const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }
const CNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

function rd_acc(gltf, bufs, idx) {
  if (idx === undefined || idx === null) return null
  const a = gltf.accessors[idx], bv = gltf.bufferViews[a.bufferView], buf = bufs[bv.buffer]
  const [Arr, bpe] = COMP[a.componentType], nc = CNT[a.type]
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || nc * bpe
  if (stride === nc * bpe && off % bpe === 0) return new Arr(buf.buffer, buf.byteOffset + off, a.count * nc)
  const out = new (a.componentType === 5126 ? Float32Array : Float32Array)(a.count * nc)
  const dv = new DataView(buf.buffer, buf.byteOffset)
  for (let i = 0; i < a.count; i++) for (let k = 0; k < nc; k++) {
    const p = off + i * stride + k * bpe
    let v = a.componentType === 5126 ? dv.getFloat32(p, true)
      : a.componentType === 5125 ? dv.getUint32(p, true)
      : a.componentType === 5123 ? dv.getUint16(p, true)
      : a.componentType === 5122 ? dv.getInt16(p, true)
      : a.componentType === 5121 ? dv.getUint8(p) : dv.getInt8(p)
    if (a.normalized) v /= a.componentType === 5121 ? 255 : a.componentType === 5123 ? 65535 : 1
    out[i * nc + k] = v
  }
  return out
}

const FALLBACKS = {
  die_head_fwd: ['die_head', 'die_fwd', 'die2', 'die1', 'die', 'death'],
  die_head: ['die1', 'die', 'death'],
  die_gut: ['die_fwd', 'die2', 'die1', 'die', 'death'],
  die_chest: ['die_back', 'die1', 'die', 'death'],
  die_fwd: ['die2', 'die1', 'die', 'death'],
  die_left: ['die1', 'die', 'death'],
  die_right: ['die2', 'die1', 'die', 'death'],
  die_leg_l: ['die_leg', 'die_left', 'die2', 'die1', 'die', 'death'],
  die_leg_r: ['die_leg', 'die_right', 'die2', 'die1', 'die', 'death'],
  die1: ['die_chest', 'die', 'death'],
  die2: ['die_fwd', 'die1', 'die', 'death'],
  flinch_head: ['flinch', 'hit', 'pain'],
  flinch_chest: ['flinch', 'hit', 'pain'],
  flinch_gut: ['flinch', 'hit', 'pain'],
  flinch_left: ['flinch', 'hit', 'pain'],
  flinch_right: ['flinch', 'hit', 'pain'],
  flinch_leg_l: ['flinch', 'hit', 'pain'],
  flinch_leg_r: ['flinch', 'hit', 'pain'],
  atk_right: ['attack', 'attack1', 'slash', 'atk_melee'],
  atk_left: ['attack2', 'attack', 'slash'],
  atk_heavy: ['attack3', 'attack2', 'attack'],
  atk_melee: ['melee', 'attack', 'atk_right'],
  aim: ['combat_idle', 'idle'],
  shoot: ['fire', 'attack', 'aim', 'idle'],
  run: ['sprint', 'walk', 'idle'],
  walk: ['move', 'run', 'idle']
}

class GlbMdl {
  constructor(name, nodes, order, bones, groups, verts, seqs, att, base_xf) {
    this.name = name
    this.nodes = nodes; this.order = order
    this.bones = bones; this.groups = groups; this.verts = verts
    this.seqs = seqs; this.att = att; this.base_xf = base_xf
    this.bi = Object.fromEntries(bones.map((b, i) => [b.name, i]))
    this.mats = new Float32Array(bones.length * 12)
    this.nw = new Float32Array(nodes.length * 12)
  }

  pick_seq(name) {
    if (this.seqs[name]) return name
    const lo = name?.toLowerCase()
    if (lo && this.seqs[lo]) return lo
    for (const f of FALLBACKS[lo] || []) if (this.seqs[f]) return f
    return this.seqs.idle ? 'idle' : Object.keys(this.seqs)[0]
  }

  eval_clip(s, t, T, Q, S) {
    if (!s) return
    t = s.loop ? (s.len ? (t % s.len + s.len) % s.len : 0) : clamp(t, 0, s.len)
    for (const ch of s.chs) {
      const { ni, path, inp, out, interp } = ch, n = inp.length
      if (!n) continue
      let i = 0
      while (i < n && inp[i] <= t) i++
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i)
      const f = i0 === i1 || interp === 'STEP' ? 0 : clamp((t - inp[i0]) / (inp[i1] - inp[i0] || 1), 0, 1)
      const st = interp === 'CUBICSPLINE' ? 3 : 1, off = interp === 'CUBICSPLINE' ? 1 : 0
      if (path === 'rotation') {
        const a = (i0 * st + off) * 4, b = (i1 * st + off) * 4
        const q0 = cv_q4([out[a], out[a + 1], out[a + 2], out[a + 3]])
        const q1 = cv_q4([out[b], out[b + 1], out[b + 2], out[b + 3]])
        Q[ni] = f ? q_slerp(q0, q1, f) : q0
      } else {
        const a = (i0 * st + off) * 3, b = (i1 * st + off) * 3
        const fn = path === 'scale' ? cv_s3 : cv_v3
        const v0 = fn([out[a], out[a + 1], out[a + 2]]), v1 = fn([out[b], out[b + 1], out[b + 2]])
        const v = f ? lerp3(v0, v1, f) : v0
        if (path === 'scale') S[ni] = v; else T[ni] = v
      }
    }
  }

  pose(st, pos, ang, out = this.mats) {
    const nn = this.nodes.length
    const T = this.nodes.map(n => n.t), Q = this.nodes.map(n => n.q), S = this.nodes.map(n => n.s)
    const sq = this.seqs[this.pick_seq(st.seq)]
    if (sq) this.eval_clip(sq, st.t, T, Q, S)
    if (st.bl > 0 && (st.glb_snap || st.old)) {
      const w = st.bl * st.bl * (3 - 2 * st.bl)
      if (st.glb_snap && st.glb_snap.T.length === nn) {
        for (let i = 0; i < nn; i++) {
          T[i] = lerp3(T[i], st.glb_snap.T[i], w)
          Q[i] = q_slerp(Q[i], st.glb_snap.Q[i], w)
          S[i] = lerp3(S[i], st.glb_snap.S[i], w)
        }
      } else if (st.old) {
        const T2 = this.nodes.map(n => n.t), Q2 = this.nodes.map(n => n.q), S2 = this.nodes.map(n => n.s)
        this.eval_clip(this.seqs[this.pick_seq(st.old)], st.ot, T2, Q2, S2)
        for (let i = 0; i < nn; i++) { T[i] = lerp3(T[i], T2[i], w); Q[i] = q_slerp(Q[i], Q2[i], w); S[i] = lerp3(S[i], S2[i], w) }
      }
    }
    st.glb_cur = { T, Q, S }
    const root = m34_mul(m34(ang, pos), this.base_xf), loc = new Float32Array(12)
    for (const ni of this.order) {
      trs_m34(T[ni], Q[ni], S[ni], loc)
      const p = this.nodes[ni].par
      m34_mul(p < 0 ? root : this.nw.subarray(p * 12, p * 12 + 12), loc, this.nw.subarray(ni * 12, ni * 12 + 12))
    }
    this.bones.forEach((b, i) => {
      const wm = this.nw.subarray(b.ni * 12, b.ni * 12 + 12), dst = out.subarray(i * 12, i * 12 + 12)
      if (b.ibm) m34_mul(wm, b.ibm, dst); else dst.set(wm)
    })
    return out
  }

  att_pos(name, mats) {
    const a = this.att[name]
    if (!a) return [mats[3], mats[7], mats[11] + 20]
    const sm = mats.subarray(a.b * 12, a.b * 12 + 12), bn = this.bones[a.b]
    const wm = bn.bind ? m34_mul(sm, bn.bind) : sm
    return m34_pt(wm, a.pos)
  }

  ray(mats, a, b, fat = 0) {
    let best = null
    const tmp = new Float32Array(12)
    this.bones.forEach((bn, i) => {
      if (!bn.box) return
      const sm = mats.subarray(i * 12, i * 12 + 12)
      const m = bn.bind ? m34_mul(sm, bn.bind, tmp) : sm
      const p = m34_inv_pt(m, a), d = sub(m34_inv_pt(m, b), p)
      let lo = 0, hi = best ? best.frac : 1, ax = -1
      for (let k = 0; k < 3; k++) {
        const x0 = bn.box[0][k] - fat, x1 = bn.box[1][k] + fat
        if (Math.abs(d[k]) < 1e-6) { if (p[k] < x0 || p[k] > x1) return; continue }
        let t0 = (x0 - p[k]) / d[k], t1 = (x1 - p[k]) / d[k]
        if (t0 > t1) [t0, t1] = [t1, t0]
        if (t0 > lo) { lo = t0; ax = k }
        hi = Math.min(hi, t1)
        if (lo > hi) return
      }
      best = { frac: lo, grp: bn.grp, bone: i, bone_name: bn.name, n: ax < 0 ? [0, 0, 1] : norm(m34_rot(m, [0, 1, 2].map(k => k === ax ? -Math.sign(d[k]) : 0))) }
    })
    return best
  }
}

async function decode_img(blob_or_url) {
  if (typeof blob_or_url === 'string') {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = blob_or_url })
    return im
  }
  return createImageBitmap(blob_or_url)
}

export async function load_glb(name, url, opts = {}) {
  const res = await fetch(url)
  if (!res.ok) throw Error(`${url}: ${res.status}`)
  const ab = await res.arrayBuffer(), dv = new DataView(ab), base = url.replace(/[^/\\]*$/, '')
  let gltf, bufs = []
  if (dv.byteLength >= 12 && dv.getUint32(0, true) === 0x46546C67) {
    let o = 12, bin = null
    while (o < dv.byteLength) {
      const len = dv.getUint32(o, true), tp = dv.getUint32(o + 4, true)
      const sl = new Uint8Array(ab, o + 8, len)
      if (tp === 0x4E4F534A) gltf = JSON.parse(new TextDecoder().decode(sl))
      else if (tp === 0x004E4942) bin = sl
      o += 8 + ((len + 3) & ~3)
    }
    bufs = [bin]
  } else {
    gltf = JSON.parse(new TextDecoder().decode(ab))
    bufs = await Promise.all((gltf.buffers || []).map(async b => {
      const u = b.uri.startsWith('data:') ? b.uri : base + b.uri
      return new Uint8Array(await (await fetch(u)).arrayBuffer())
    }))
  }

  const raw_nodes = gltf.nodes || []
  const nodes = raw_nodes.map((n, i) => {
    let t = n.translation ? cv_v3(n.translation) : [0, 0, 0]
    let q = n.rotation ? cv_q4(n.rotation) : [0, 0, 0, 1]
    let s = n.scale ? cv_s3(n.scale) : [1, 1, 1]
    if (n.matrix) ({ t, q, s } = mat_trs(cv_m4(n.matrix)))
    return { name: n.name || 'node_' + i, par: -1, ch: n.children || [], mesh: n.mesh, skin: n.skin, t, q, s }
  })
  nodes.forEach((n, i) => { for (const c of n.ch) nodes[c].par = i })
  const order = [], vis = new Uint8Array(nodes.length)
  const dfs = i => { if (vis[i]) return; vis[i] = 1; if (nodes[i].par >= 0) dfs(nodes[i].par); order.push(i) }
  for (let i = 0; i < nodes.length; i++) dfs(i)

  const bind_nw = new Float32Array(nodes.length * 12), tmp_l = new Float32Array(12)
  for (const ni of order) {
    trs_m34(nodes[ni].t, nodes[ni].q, nodes[ni].s, tmp_l)
    const p = nodes[ni].par
    if (p < 0) bind_nw.set(tmp_l, ni * 12)
    else m34_mul(bind_nw.subarray(p * 12, p * 12 + 12), tmp_l, bind_nw.subarray(ni * 12, ni * 12 + 12))
  }

  const mat_keys = await Promise.all((gltf.materials || [{}]).map(async (m, mi) => {
    const key = `__glb_${name}_${++tex_seq}_${mi}`, alias = m.name || ''
    const pbr = m.pbrMetallicRoughness || {}, ti = pbr.baseColorTexture?.index
    const col = (pbr.baseColorFactor || [1, 1, 1, 1]).map(x => clamp(x * 255 | 0, 0, 255))
    if (ti !== undefined && gltf.textures?.[ti]?.source !== undefined) {
      try {
        const im = gltf.images[gltf.textures[ti].source]
        let bmp
        if (im.bufferView !== undefined) {
          const bv = gltf.bufferViews[im.bufferView], sl = bufs[bv.buffer].subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)
          bmp = await decode_img(new Blob([sl], { type: im.mimeType || 'image/png' }))
        } else if (im.uri) {
          bmp = await decode_img(im.uri.startsWith('data:') ? im.uri : base + im.uri)
        }
        if (bmp) { glb_imgs.set(key, { img: bmp, alias }); return key }
      } catch (e) { console.warn('glb texture failed:', e) }
    }
    glb_imgs.set(key, { rgba: col, alias })
    return key
  }))
  if (!mat_keys.length) { const k = `__glb_${name}_def`; glb_imgs.set(k, { rgba: [200, 200, 200, 255] }); mat_keys.push(k) }

  const skin = gltf.skins?.[0], bones = [], node_to_bone = new Map()
  if (skin) {
    const ibm_raw = rd_acc(gltf, bufs, skin.inverseBindMatrices)
    skin.joints.slice(0, 64).forEach((ni, bi) => {
      const ibm = ibm_raw ? cv_m4(ibm_raw.subarray(bi * 16, bi * 16 + 16)) : inv_m34(bind_nw.subarray(ni * 12, ni * 12 + 12))
      const nm = nodes[ni].name
      const grp = opts.hitgroups?.[nm] ?? infer_hitgroup(nm)
      bones.push({ name: nm, ni, par: -1, grp, ibm, bind: inv_m34(ibm), box: null })
      node_to_bone.set(ni, bi)
    })
  } else {
    nodes.forEach((n, ni) => {
      if (n.mesh === undefined && n.par >= 0 && nodes.length > 64) return
      if (bones.length >= 64) return
      const grp = opts.hitgroups?.[n.name] ?? infer_hitgroup(n.name)
      bones.push({ name: n.name, ni, par: -1, grp, ibm: null, bind: null, box: null })
      node_to_bone.set(ni, bones.length - 1)
    })
    if (!bones.length) { bones.push({ name: 'root', ni: 0, par: -1, grp: 0, ibm: null, bind: null, box: null }); node_to_bone.set(0, 0) }
  }

  const by_mat = new Map()
  let zmin = 1e9, zmax = -1e9
  nodes.forEach((nd, ni) => {
    if (nd.mesh === undefined) return
    const mesh = gltf.meshes[nd.mesh], rigid_b = node_to_bone.get(ni) ?? 0
    const nw = bind_nw.subarray(ni * 12, ni * 12 + 12)
    for (const pr of mesh.primitives) {
      if (pr.mode !== undefined && pr.mode !== 4) continue
      const pos = rd_acc(gltf, bufs, pr.attributes.POSITION)
      if (!pos) continue
      const nrm = rd_acc(gltf, bufs, pr.attributes.NORMAL)
      const uv = rd_acc(gltf, bufs, pr.attributes.TEXCOORD_0)
      const jnt = skin ? rd_acc(gltf, bufs, pr.attributes.JOINTS_0) : null
      const wgt = skin ? rd_acc(gltf, bufs, pr.attributes.WEIGHTS_0) : null
      const idx = rd_acc(gltf, bufs, pr.indices)
      const mk = mat_keys[pr.material ?? 0] || mat_keys[0]
      if (!by_mat.has(mk)) by_mat.set(mk, [])
      const dst = by_mat.get(mk)
      const nv = pos.length / 3, cnt = idx ? idx.length : nv
      const emit = vi => {
        const p = cv_v3([pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]])
        const n = nrm ? norm(cv_v3([nrm[vi * 3], nrm[vi * 3 + 1], nrm[vi * 3 + 2]])) : [0, 0, 1]
        const u = uv ? uv[vi * 2] : 0, v = uv ? uv[vi * 2 + 1] : 0
        let js = [rigid_b, 0, 0, 0], ws = [1, 0, 0, 0]
        if (jnt && wgt) {
          js = [0, 1, 2, 3].map(k => Math.min(bones.length - 1, jnt[vi * 4 + k] | 0))
          ws = [wgt[vi * 4], wgt[vi * 4 + 1], wgt[vi * 4 + 2], wgt[vi * 4 + 3]]
          const s = ws[0] + ws[1] + ws[2] + ws[3] || 1
          ws = ws.map(x => x / s)
        }

        const wp = skin ? p : m34_pt(nw, p)
        zmin = Math.min(zmin, wp[2]); zmax = Math.max(zmax, wp[2])
        let dom = 0
        for (let k = 1; k < 4; k++) if (ws[k] > ws[dom]) dom = k
        const bn = bones[js[dom]], lp = bn.ibm ? m34_pt(bn.ibm, p) : p
        bn.box ||= [[...lp], [...lp]]
        for (let k = 0; k < 3; k++) { bn.box[0][k] = Math.min(bn.box[0][k], lp[k]); bn.box[1][k] = Math.max(bn.box[1][k], lp[k]) }
        dst.push(...p, ...n, u, v, ...js, ...ws)
      }

      for (let i = 0; i < cnt; i++) emit(idx ? idx[i] : i)
    }
  })

  const mended = opts.raw ? null : mend(by_mat)
  const groups = [], vs = []
  for (const [tex, arr] of by_mat) {
    groups.push({ tex, first: vs.length / 16, n: arr.length / 16 })
    for (let i = 0; i < arr.length; i++) vs.push(arr[i])
  }

  const seqs = {}
  const loop_re = /^(idle|walk|run|aim|swim|fly|loop)/i
  for (const an of gltf.animations || []) {
    const chs = []
    let len = 0
    for (const c of an.channels) {
      if (c.target.node === undefined || !['translation', 'rotation', 'scale'].includes(c.target.path)) continue
      const sp = an.samplers[c.sampler], inp = rd_acc(gltf, bufs, sp.input), out = rd_acc(gltf, bufs, sp.output)
      if (!inp || !out) continue
      if (inp.length) len = Math.max(len, inp[inp.length - 1])
      chs.push({ ni: c.target.node, path: c.target.path, inp, out, interp: sp.interpolation || 'LINEAR' })
    }
    const raw = an.name || 'anim_' + Object.keys(seqs).length, lo = raw.toLowerCase()
    const loop = opts.loop?.[raw] ?? opts.loop?.[lo] ?? loop_re.test(lo)
    const spd = opts.speeds?.[raw] ?? opts.speeds?.[lo] ?? (/run/.test(lo) ? 160 : /walk/.test(lo) ? 60 : 0)
    const clip = { name: raw, len: Math.max(.01, len), loop: !!loop, chs, spd }
    seqs[raw] = clip; seqs[lo] = clip
  }
  if (opts.anims) for (const [eng, clip_n] of Object.entries(opts.anims)) {
    const c = seqs[clip_n] || seqs[clip_n?.toLowerCase()]
    if (c) seqs[eng] = { ...c, name: eng, loop: opts.loop?.[eng] ?? loop_re.test(eng), spd: opts.speeds?.[eng] ?? c.spd }
  }
  if (!Object.keys(seqs).length) seqs.idle = { name: 'idle', len: 1, loop: true, chs: [], spd: 0 }

  const att = {}
  nodes.forEach((n, ni) => {
    if (/^(muz|muzzle)/i.test(n.name)) {
      let p = ni
      while (p >= 0 && !node_to_bone.has(p)) p = nodes[p].par
      const b = node_to_bone.get(p) ?? 0
      const bp = m34_inv_pt(bind_nw.subarray(bones[b].ni * 12, bones[b].ni * 12 + 12), [bind_nw[ni * 12 + 3], bind_nw[ni * 12 + 7], bind_nw[ni * 12 + 11]])
      att.muz = { b, pos: bp }
    }
  })
  if (opts.attachments) for (const [k, v] of Object.entries(opts.attachments)) {
    const b = typeof v.bone === 'number' ? v.bone : Math.max(0, bones.findIndex(x => x.name === v.bone))
    att[k] = { b, pos: v.pos || [0, 0, 0] }
  }

  const span = zmax > zmin ? zmax - zmin : 1
  const sc = opts.height ? opts.height / span : (opts.scale ?? 1)
  const off = [...(opts.offset || [0, 0, 0])]
  if (opts.floor !== undefined && zmax > zmin) off[2] += opts.floor - zmin * sc
  const base_xf = trs_m34(off, [0, 0, Math.sin((opts.yaw || 0) * Math.PI / 360), Math.cos((opts.yaw || 0) * Math.PI / 360)], [sc, sc, sc])

  const mdl = new GlbMdl(name, nodes, order, bones, groups, new Float32Array(vs), seqs, att, base_xf)
  mdl.mended = mended
  mdls[name] = mdl
  mdl.dirty_gl = true
  return mdl
}
