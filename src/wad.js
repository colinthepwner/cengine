export const rd_str = (u8, o, n) => {
  let s = ''
  for (let i = 0; i < n && u8[o + i]; i++) s += String.fromCharCode(u8[o + i])
  return s
}

export function rd_miptex(u8, o) {
  const dv = new DataView(u8.buffer, u8.byteOffset)
  const w = dv.getUint32(o + 16, true), h = dv.getUint32(o + 20, true)
  const ofs = dv.getUint32(o + 24, true), o3 = dv.getUint32(o + 36, true)
  const t = { name: rd_str(u8, o, 16).toLowerCase(), w, h, pix: null, pal: null }
  if (!ofs) return t
  t.pix = u8.slice(o + ofs, o + ofs + w * h)
  const p = o + o3 + (w >> 3) * (h >> 3) + 2
  t.pal = u8.slice(p, p + 768)
  return t
}

export function rd_wad(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf)
  const out = new Map()
  if (rd_str(u8, 0, 4) !== 'WAD3') throw Error('not a wad3')
  const n = dv.getInt32(4, true), dir = dv.getInt32(8, true)
  for (let i = 0; i < n; i++) {
    const e = dir + i * 32
    if (u8[e + 12] !== 0x43) continue
    const t = rd_miptex(u8, dv.getInt32(e, true))
    out.set(t.name, t)
  }
  return out
}

export function wr_miptex(t) {
  const sz = 40 + t.mips.reduce((a, m) => a + m.length, 0) + 2 + 768
  const u8 = new Uint8Array((sz + 3) & ~3), dv = new DataView(u8.buffer)
  for (let i = 0; i < Math.min(15, t.name.length); i++) u8[i] = t.name.charCodeAt(i)
  dv.setUint32(16, t.w, true); dv.setUint32(20, t.h, true)
  let o = 40
  t.mips.forEach((m, i) => { dv.setUint32(24 + i * 4, o, true); u8.set(m, o); o += m.length })
  dv.setUint16(o, 256, true)
  u8.set(t.pal, o + 2)
  return u8
}

export function wr_wad(texs) {
  const lumps = texs.map(wr_miptex)
  let o = 12
  const ofs = lumps.map(l => { const r = o; o += l.length; return r })
  const u8 = new Uint8Array(o + lumps.length * 32), dv = new DataView(u8.buffer)
  u8.set([87, 65, 68, 51])
  dv.setInt32(4, lumps.length, true); dv.setInt32(8, o, true)
  lumps.forEach((l, i) => {
    u8.set(l, ofs[i])
    const e = o + i * 32
    dv.setInt32(e, ofs[i], true); dv.setInt32(e + 4, l.length, true); dv.setInt32(e + 8, l.length, true)
    u8[e + 12] = 0x43
    for (let c = 0; c < Math.min(15, texs[i].name.length); c++) u8[e + 16 + c] = texs[i].name.charCodeAt(c)
  })
  return u8
}
