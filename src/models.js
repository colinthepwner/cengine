import { Img } from './tex.js'
import { Mdl, HIT } from './mdl.js'
import { CONFIG } from './content.js'

const metal = (c, s) => new Img(64, 64, c, s).grime(.25, 3, 4).speck(.1).scratch(16, 18, 1.4)
export const skins = {
  gun: () => metal([62, 64, 68], 201),
  gun2: () => { const t = metal([44, 45, 48], 202); for (let y = 0; y < 64; y += 8) t.mul(0, y, 64, 2, .6); return t },
  steel: () => metal([128, 130, 132], 203),
  chrome: () => {
    const t = new Img(64, 64, [0, 0, 0], 204)
    return t.each((p, x, y) => {
      const h = y / 64, b = h < .5 ? 90 + h * 260 : 50 + (h - .5) * 150, s = .85 + .3 * t.fbm(x, y, 4, 3)
      p[0] = b * s * .95; p[1] = b * s; p[2] = b * s * 1.06
    })
  },
  wood: () => { const t = new Img(64, 64, [104, 66, 36], 205); t.each((p, x, y) => { const s = 1 + (t.fbm(x * .5, y * 5, 6, 4) - .5) * .9; p[0] *= s; p[1] *= s; p[2] *= s }); return t },
  grip: () => metal([86, 42, 32], 209),
  brass: () => metal([176, 138, 58], 210),
  medkit: () => new Img(64, 64, [196, 196, 186], 212).grime(.1, 3).bevel(0, 0, 64, 64).rect(26, 14, 12, 36, [176, 30, 24]).rect(14, 26, 36, 12, [176, 30, 24]),
  medside: () => new Img(64, 64, [186, 186, 176], 213).grime(.12, 3).mul(0, 30, 64, 3, .5),
  batt: () => new Img(64, 64, [58, 62, 66], 214).grime(.2, 3).rect(0, 20, 64, 24, [200, 130, 30]).bevel(0, 20, 64, 24).text('12V', 14, 25, 2, [30, 26, 20]),
  ammo_box: () => new Img(64, 64, [56, 66, 84], 215).grime(.2, 3).bevel(0, 0, 64, 64).text('9MM', 14, 22, 2, [200, 190, 150]),

  dummy: () => new Img(64, 64, [206, 196, 180], 220).grime(.05, 3, 3),
  dummy_j: () => new Img(64, 64, [150, 138, 122], 221).grime(.06, 3, 3),
  pants: () => new Img(64, 64, [46, 50, 58], 223).grime(.3, 4, 5).speck(.1),
  boot: () => new Img(64, 64, [34, 32, 30], 224).grime(.3, 4).speck(.1),

  skin_zombie: () => new Img(64, 64, [136, 144, 122], 226).grime(.35, 4, 5).splot([96, 36, 32], .56, .18, 5, .75).speck(.1),
  face_zombie: () => {
    const t = new Img(64, 64, [136, 144, 122], 227).grime(.35, 4, 5)
    for (const x of [14, 38]) t.rect(x, 20, 12, 8, [36, 14, 14]).rect(x + 4, 22, 4, 4, [215, 210, 170])
    t.rect(16, 42, 32, 12, [58, 12, 12])
    for (let x = 18; x < 46; x += 5) t.rect(x, 42, 3, 4, [196, 182, 144]).rect(x + 1, 50, 3, 4, [196, 182, 144])
    return t.splot([96, 22, 18], .54, .12, 4, .85).speck(.1)
  },
  cloth_torn: () => new Img(64, 64, [74, 82, 78], 228).grime(.38, 4, 5).splot([84, 22, 18], .52, .15, 3, .85).speck(.12),
  gore: () => new Img(64, 64, [104, 22, 20], 229).grime(.5, 4, 5).splot([176, 120, 96], .62, .1, 5, .8).speck(.2),
  bone: () => new Img(64, 64, [196, 180, 144], 230).grime(.3, 4).speck(.1)
}

export const WEAPON_MESH = {
  melee(m, b) {
    m.tube(b, 'grip', [[0, 0, -7, .55, .85], [0, 0, 3, .55, .85]], 6)
    m.box(b, 'gun2', [0, 0, 3.6], [1.6, 2.8, .9])
    m.box(b, 'steel', [.3, 0, 11.2], [1.9, .45, 14.5], { taper: [.7, .85] })
    m.box(b, 'chrome', [1.1, 0, 11.4], [.5, .22, 14.2])
  },
  pistol(m, b, sl = b, mg = b) {
    m.box(b, 'gun2', [-.6, 0, -1.9], [2, 1.15, 4.4], { den: 5 }).box(b, 'gun', [2.4, 0, .5], [7, 1.1, 1.1])
    m.box(b, 'gun2', [2.3, 0, -1.4], [.3, .5, 1.2]).box(b, 'gun', [2.6, 0, -2.1], [2.2, .6, .35])
    m.box(mg, 'steel', [-.6, 0, -4.3], [1.9, 1, .6])
    m.box(sl, 'chrome', [2.3, 0, 1.7], [8, 1.2, 1.4]).box(sl, 'gun2', [-1.1, 0, 1.75], [1.1, 1.26, 1.3]).box(sl, 'gun2', [5.8, 0, 2.55], [.5, .25, .4]).box(sl, 'gun2', [-1.3, 0, 2.55], [.5, .7, .4])
    m.tube(b, 'gun2', [[6, 0, 1.6, .35], [6.6, 0, 1.6, .35]], 6)
  }
}

function hand(m, b, h, el, s) {
  const d = [h[0] - el[0], h[1] - el[1], h[2] - el[2]], P = t => [el[0] + d[0] * t, el[1] + d[1] * t, el[2] + d[2] * t]
  m.tube(b, 'dummy', [[...P(0), 2.9, 2.7], [...P(.45), 2.3, 2.1], [...P(.72), 1.8, 1.6]], 8)
  m.tube(b, 'dummy_j', [[...P(.7), 2.1, 1.9], [...P(.84), 2, 1.8]], 8)
  m.tube(b, 'dummy', [[...P(.82), 1.4, 1.3], [...P(.92), 1.7, 1.3], [...P(1), 1.6, 1.2]], 8)
  for (let i = 0; i < 4; i++) {
    const z = h[2] + 1.1 - i * .85, x = h[0] + .4 - i * .12
    m.tube(b, 'dummy', [[x, h[1] + s * .9, z, .48], [x + 1.5, h[1] + s * .7, z, .46], [x + 1.9, h[1] - s * .7, z - .1, .42], [x + .7, h[1] - s * 1.2, z - .1, .36]], 5)
  }
  m.tube(b, 'dummy', [[h[0] - .6, h[1] - s * .6, h[2] + 1, .55], [h[0] + .8, h[1] - s * 1.2, h[2] + 1.7, .48], [h[0] + 2.2, h[1] - s * 1, h[2] + 1.8, .36]], 5)
}

const IDLE = b => [[0, { [b]: [0, 0, 0] }], [1.5, { [b]: [.5, -.3, 0, 0, 0, -.12] }], [3, { [b]: [0, 0, 0] }]]
const DRAW = b => [[0, { [b]: [38, 12, 0, -3, 0, -9] }], [.35, { [b]: [-2, 0, 0, 0, 0, .2] }], [.5, { [b]: [0, 0, 0] }]]
const HOLS = b => [[0, { [b]: [0, 0, 0] }], [.25, { [b]: [38, 12, 0, -3, 0, -9] }]]

{
  const m = new Mdl('v_melee')
  m.bone('root', null, [10, -8, -10]).bone('w', 'root', [15, -6.5, -6])
  m.at([15.5, -6.3, -5.2], [14, 14, 18]); WEAPON_MESH.melee(m, 'w')
  m.at(); hand(m, 'w', [14.8, -6.4, -6], [2, -11, -15], -1)
  m.seq('idle', 3, 1, IDLE('root')).seq('draw', .5, 0, DRAW('root')).seq('holster', .25, 0, HOLS('root'))
  m.seq('miss', .48, 0, [[0, { root: [0, 0, 0] }], [.08, { root: [-26, -16, 14, -3, -1, 4] }], [.18, { root: [34, 28, -22, 5, 5, 1] }], [.3, { root: [40, 34, -26, 2, 6, -4] }], [.48, { root: [0, 0, 0] }]])
  m.seq('hit', .38, 0, [[0, { root: [0, 0, 0] }], [.06, { root: [-22, -12, 10, -2, 0, 3] }], [.14, { root: [26, 22, -16, 6, 4, 1] }], [.22, { root: [10, 12, -8, 2, 2, 1] }], [.38, { root: [0, 0, 0] }]]).done()
}
{
  const m = new Mdl('v_pistol')
  m.bone('root', null, [8, -6, -10]).bone('gun', 'root', [14, -4.5, -5.6]).bone('slide', 'gun', [16, -4.5, -4]).bone('mag', 'gun', [13.4, -4.5, -8]).bone('lh', 'root', [13, -3.4, -7])
  m.at([14.4, -4.5, -5.4], [0, 1.5, 0]); WEAPON_MESH.pistol(m, 'gun', 'slide', 'mag'); m.attach('muz', 'gun', [7.4, 0, 1.7]).attach('ej', 'gun', [2, -.8, 2])
  m.at(); hand(m, 'gun', [13.4, -4.6, -7], [0, -9.5, -13.5], -1); hand(m, 'lh', [13.6, -3.7, -8], [1, 4.5, -14.5], 1)
  m.seq('idle', 3, 1, IDLE('root')).seq('draw', .5, 0, DRAW('root')).seq('holster', .25, 0, HOLS('root'))
  m.seq('fire', .28, 0, [[0, { gun: [0, 0, 0], slide: [0, 0, 0], lh: [0, 0, 0] }], [.04, { gun: [-7.5, 0, 0, -1.5, 0, .35], slide: [0, 0, 0, -2.2], lh: [-4.5, 0, 0, -1.3, 0, .2] }], [.11, { slide: [0, 0, 0] }], [.28, { gun: [0, 0, 0], lh: [0, 0, 0] }]])
  m.seq('reload', 1.55, 0, [
    [0, { gun: [0, 0, 0], lh: [0, 0, 0], mag: [0, 0, 0], slide: [0, 0, 0] }], [.24, { gun: [-14, 12, 24, 0, 0, 1], mag: [0, 0, 0], lh: [8, 0, 0, -2, 1, -5] }],
    [.48, { mag: [0, 0, 0, 0, 0, -14], lh: [12, 0, 0, -3, 2, -11] }], [.88, { gun: [-14, 12, 24, 0, 0, 1], mag: [0, 0, 0, 0, 0, -6], lh: [0, 0, 0, 0, 0, -6] }],
    [1.04, { gun: [-18, 12, 24, 0, 0, 2], mag: [0, 0, 0], lh: [0, 0, 0, 0, 0, 0], slide: [0, 0, 0, -2] }], [1.28, { slide: [0, 0, 0, -2] }], [1.34, { slide: [0, 0, 0] }], [1.55, { gun: [0, 0, 0], lh: [0, 0, 0] }]]).done()
}

{
  const m = new Mdl('v_hand')
  m.bone('b', null, [0, 0, 0]).bone('th', 'b', [-.9, -1.6, 0]).bone('th2', 'th', [-.1, -.98, 1]).bone('fg', 'b', [0, -1.35, -.75]).bone('el', 'b', [0, 0, 0]).bone('el2', 'b', [0, 0, 0]).bone('el3', 'b', [0, 0, 0])
  const el = [-13, -6, -8], h = [-.3, -1.75, -1], P = t => el.map((q, i) => q + (h[i] - q) * t)

  const strip = i => [i * 51 / 256, 0, (i * 51 + 51) / 256, .5]
  m.tube('el', 'hand', [[...P(0), 2.9, 2.7], [...P(.3), 2.5, 2.3, 'el2'], [...P(.62), 1.75, 1.5, 'el3'], [...P(.76), 1.5, 1.2, 'b'], [...P(.84), 1.6, 1.2], [...P(.94), 1.7, 1.15], [...P(1.06), 1.4, .95]], 12, { map: [0, .5, 1, 1] })
  for (let i = 0; i < 4; i++) {
    const x = 1 - i * .86, r = i === 3 ? .87 : 1
    m.tube('b', 'hand', [[x, -1.35, -.75, .46 * r], [x + .1, -.45, -1.3, .48 * r, .48 * r, 'fg'], [x + .1, .2, -1.25, .41 * r], [x + .1, .8, -1, .46 * r], [x + .05, 1.12, -.4, .38 * r], [x, 1.12, -.05, .4 * r], [x, .86, .5, .36 * r], [x, .66, .82, .22 * r]], 8, { map: strip(i), ref: [1, 0, 0] })
  }

  m.tube('b', 'hand', [[-3.7, -2.7, -2.2, .25], [-1.9, -2.05, -.95, .74], [-.9, -1.6, 0, .68, .68, 'th'], [-.5, -1.28, .52, .52], [-.1, -.98, 1, .5, .5, 'th2'], [.25, -.58, 1.25, .42], [.72, -.06, 1.53, .4], [.98, .2, 1.67, .24]], 8, { map: strip(4), ref: [-.743, .667, 0] })
  m.seq('idle', 1, 1, []).done()
}

{
  const m = new Mdl('v_arm'), strip = i => [i * 51 / 256, 0, (i * 51 + 51) / 256, .5], Y = [0, 1, 0]
  m.bone('b', null, [0, 0, 0]).bone('wr', 'b', [0, 0, 0]).bone('el', 'b', [-13, 0, 0]).bone('el2', 'b', [-9, 0, 0]).bone('el3', 'b', [-4.5, 0, 0])
  m.tube('el', 'hand', [[-13, 0, 0, 2.6, 2.8], [-9, 0, 0, 2.3, 2.5, 'el2'], [-4.5, 0, 0, 1.55, 1.8, 'el3'], [-.2, 0, 0, 1, 1.3, 'wr'], [1.1, 0, -.05, 1, 1.55, 'b'], [2.7, -.05, 0, .86, 1.85], [3.7, -.08, 0, .58, 1.75]], 12, { map: [0, .5, 1, 1], ref: Y })
  for (const [i, l] of [3.1, 3.45, 3.2, 2.5].entries()) {
    const y = 1.3 - i * .89, r = i === 3 ? .86 : 1, x = i === 3 ? 3.3 : 3.55, t = l + .5, p = x - .5 + t * .52, d = x - .5 + t * .77, f = 'f' + i
    m.bone(f + 'a', 'b', [x, y, .05]).bone(f + 'b', f + 'a', [p, y, .05]).bone(f + 'c', f + 'b', [d, y, .05])
    m.tube('b', 'hand', [[x - .5, y, 0, .4 * r], [x + .15, y, .05, .47 * r, .47 * r, f + 'a'], [p - .22, y, .05, .42 * r], [p + .2, y, .05, .43 * r, .43 * r, f + 'b'], [d - .16, y, .05, .37 * r], [d + .16, y, .05, .37 * r, .37 * r, f + 'c'], [x + l - .22, y, .03, .34 * r], [x + l, y, 0, .18 * r]], 7, { map: strip(i), ref: Y })
  }
  const n = [.35, -.45, -.82]
  m.bone('t1', 'b', [.9, .85, -.3]).bone('t2', 't1', [2.05, 2, -.65]).bone('t3', 't2', [3.1, 2.65, -.9])
  m.tube('b', 'hand', [[-.2, .35, -.1, .3], [.9, .95, -.3, .78, .78, 't1'], [1.85, 1.82, -.6, .58], [2.2, 2.1, -.68, .53, .53, 't2'], [2.95, 2.57, -.86, .46], [3.25, 2.74, -.93, .47, .47, 't3'], [3.9, 3.07, -1.06, .42], [4.25, 3.24, -1.12, .22]], 8, { map: strip(4), ref: [n[1] * -.2 - n[2] * .55, n[2] * .8 + n[0] * .2, n[0] * .55 - n[1] * .8] })
  m.seq('idle', 1, 1, []).done()
}

const prop = (n, f) => { const m = new Mdl(n); m.bone('b', null, [0, 0, 0], HIT.GENERIC); f(m); m.seq('idle', 1, 1, []).done() }
prop('w_melee', m => { m.at([0, 0, 1], [90, 0, 0]); WEAPON_MESH.melee(m, 'b') })
prop('w_pistol', m => { m.at([0, 0, 1], [0, 0, 90], 1.1); WEAPON_MESH.pistol(m, 'b') })
prop('w_medkit', m => m.box('b', 'medside', [0, 0, 4], [10, 15, 7.6], { fit: 1 }).box('b', 'medkit', [0, 0, 8], [9.6, 14.6, .8], { fit: 1 }))
prop('w_battery', m => m.box('b', 'batt', [0, 0, 5], [6, 6, 10], { fit: 1 }).box('b', 'steel', [0, 1.4, 10.6], [1.4, 1.4, 1.2]).box('b', 'steel', [0, -1.4, 10.6], [1.4, 1.4, 1.2]))
prop('w_ammo', m => m.box('b', 'ammo_box', [0, 0, 3], [6, 10, 6], { fit: 1 }))
prop('casing', m => m.tube('b', 'brass', [[-.7, 0, 0, .28], [.7, 0, 0, .28]], 5))
prop('gib1', m => m.tube('b', 'gore', [[-5, 0, 0, 1.6], [-2, .6, .4, 2.6], [3, 0, -.4, 2.2], [6, .4, 0, 1]], 6))
prop('gib2', m => m.tube('b', 'gore', [[-3, 0, 0, 2.4], [0, 0, 1, 3.4], [3, 0, 0, 2]], 6).tube('b', 'bone', [[2, 0, 0, .7], [8, 1, 1, .6]], 5))
prop('gib_skull', m => m.tube('b', 'bone', [[-3, 0, 0, 2], [0, 0, 1, 3.2], [3, 0, 0, 2.6], [4.4, 0, -1, 1.6]], 7).box('b', 'gore', [-2, 0, -2], [4, 3, 2]))
prop('chunk_wood', m => m.box('b', 'wood', [0, 0, 0], [10, 2.4, 1.2]))
prop('chunk_metal', m => m.box('b', 'steel', [0, 0, 0], [6, 4, .5]))
prop('chunk_glass', m => m.box('b', 'chrome', [0, 0, 0], [4, 3, .2], { taper: [.2, 1] }))
prop('chunk_rock', m => m.tube('b', 'steel', [[-2, 0, 0, 1], [0, 0, .5, 2.2], [2.4, 0, 0, 1.2]], 5))

export function mk_humanoid(name, o) {
  const m = new Mdl(name), { top, legs, skin, bare } = o, w = o.w || 1
  m.bone('hips', null, [0, 0, -2], HIT.STOMACH)
    .bone('spine', 'hips', [0, 0, 4], HIT.STOMACH)
    .bone('chest', 'spine', [0, 0, 11], HIT.CHEST)
    .bone('head', 'chest', [1, 0, 22], HIT.HEAD)
  for (const [s, n, ag, lg] of [[1, 'l', HIT.LEFT_ARM, HIT.LEFT_LEG], [-1, 'r', HIT.RIGHT_ARM, HIT.RIGHT_LEG]]) {
    m.bone(n + 'arm', 'chest', [0, s * 8 * w, 18], ag)
      .bone(n + 'fore', n + 'arm', [0, s * 9.5 * w, 7], ag)
      .bone(n + 'hand', n + 'fore', [0, s * 10 * w, -3], ag)
    m.bone(n + 'leg', 'hips', [0, s * 4, -3], lg)
      .bone(n + 'shin', n + 'leg', [0, s * 4.4, -19], lg)
      .bone(n + 'foot', n + 'shin', [0, s * 4.6, -33], lg)
    if (bare) continue
    m.tube(n + 'leg', legs, [[0, s * 3.8, -1, 4, 4.4], [0, s * 4.2, -10, 3.6, 4], [0, s * 4.4, -18, 2.9, 3.2], [.2, s * 4.4, -21, 2.8, 3, n + 'shin'], [-.6, s * 4.6, -27, 2.8, 3.1], [0, s * 4.6, -32, 2, 2.2]], 7)
    m.box(n + 'foot', 'boot', [2.4, s * 4.8, -34.2], [10, 4.4, 3.6], { taper: [.8, .6], lift: -.6 }).tube(n + 'foot', 'boot', [[-.4, s * 4.6, -30, 2.5, 2.7], [-.2, s * 4.6, -34, 2.5, 2.9]], 7)
  }
  if (bare) return m
  m.tube('hips', legs, [[0, 0, -5, 5, 3.6], [0, 0, 0, 6.4 * w, 4.4], [0, 0, 3, 6 * w, 4.2]], 8)
  m.tube('spine', top, [[0, 0, 2, 6 * w, 4.2], [.2, 0, 8, 6.2 * w, 4.6], [.2, 0, 13, 7.4 * w, 5.2, 'chest'], [0, 0, 18, 7.8 * w, 5], [0, 0, 21, 4, 3.4]], 9, { ru: 3 })
  m.tube('head', skin, [[0, 0, 19.6, 2.2, 2.3], [.6, 0, 23, 2.3, 2.5]], 7)
  return m
}

export const add_arm = (m, n, s, top, skin, w = 1, f = 1) => {
  m.tube(n + 'arm', top, [[0, s * 6.6 * w, 19.4, 2.2, 2.6], [0, s * 8.8 * w, 17.6, 2.9, 3.1], [0, s * 9.4 * w, 12, 2.5, 2.7], [0, s * 9.6 * w, 7.6, 2.1 * f, 2.2 * f], [0, s * 9.7 * w, 4, 2.2 * f, 2.4 * f, n + 'fore'], [0, s * 10 * w, -2, 1.6 * f, 1.8 * f]], 7)
  if (skin) m.tube(n + 'hand', skin, [[0, s * 10 * w, -1.6, 1.4 * f, 1.5 * f], [.4, s * 10 * w, -4.6, 1.2 * f, 2.1 * f], [.8, s * 9.8 * w, -8, .8 * f, 1.4 * f]], 6)
}

const ZERO = { hips: [0, 0, 0, 0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], larm: [0, 0, 0], rarm: [0, 0, 0], lfore: [0, 0, 0], rfore: [0, 0, 0], lhand: [0, 0, 0], rhand: [0, 0, 0], lleg: [0, 0, 0], rleg: [0, 0, 0], lshin: [0, 0, 0], rshin: [0, 0, 0], lfoot: [0, 0, 0], rfoot: [0, 0, 0] }

export function add_humanoid_flinches(m, base) {
  const B = { ...ZERO, ...base }
  m.seq('flinch_head', .38, 0, [
    [0, B], [.08, { ...B, head: [-42, 16, -12], chest: [-14, 6, 0], spine: [-8, 3, 0], larm: [-35, 0, 18], rarm: [-35, 0, -18] }],
    [.2, { ...B, head: [-18, 10, -5], chest: [-6, 3, 0] }], [.38, B]
  ])
  m.seq('flinch_chest', .36, 0, [
    [0, B], [.09, { ...B, spine: [-14, -8, 0], chest: [-20, -12, 0], head: [14, 6, 0], larm: [-30, 0, 22], rarm: [-28, 0, -20] }], [.36, B]
  ])
  m.seq('flinch_gut', .44, 0, [
    [0, B], [.11, { ...B, hips: [6, 0, 0, -2, 0, -3], spine: [26, 0, 0], chest: [20, 0, 0], head: [-18, 0, 0], larm: [-48, -26, -8], lfore: [-72, -30, 0], rarm: [-46, 24, 8], rfore: [-68, 28, 0] }], [.44, B]
  ])
  m.seq('flinch_left', .38, 0, [
    [0, B], [.09, { ...B, spine: [-6, 28, 8], chest: [-10, 26, 6], head: [-10, -14, 6], larm: [18, 16, 44], lfore: [-42, 0, 0] }], [.38, B]
  ])
  m.seq('flinch_right', .38, 0, [
    [0, B], [.09, { ...B, spine: [-6, -28, -8], chest: [-10, -26, -6], head: [-10, 14, -6], rarm: [18, -16, -44], rfore: [-42, 0, 0] }], [.38, B]
  ])
  m.seq('flinch_leg_l', .42, 0, [
    [0, B], [.11, { ...B, hips: [8, 6, -12, 0, 2, -6], lleg: [-38, 0, 10], lshin: [74, 0, 0], rleg: [-12, 0, -4], rshin: [22, 0, 0], spine: [12, 0, 8] }], [.42, B]
  ])
  m.seq('flinch_leg_r', .42, 0, [
    [0, B], [.11, { ...B, hips: [8, -6, 12, 0, -2, -6], rleg: [-38, 0, -10], rshin: [74, 0, 0], lleg: [-12, 0, 4], lshin: [22, 0, 0], spine: [12, 0, -8] }], [.42, B]
  ])
  m.seqs.flinch = m.seqs.flinch_chest
}

export function add_humanoid_deaths(m, base) {
  const B = { ...ZERO, ...base }
  const supine = { ...ZERO, hips: [-88, 4, 0, -12, 0, -29.5], spine: [4, 0, 0], chest: [2, 5, 0], head: [12, 28, -6], larm: [-16, 0, 64], lfore: [-26, 0, 0], rarm: [-24, 0, -58], rfore: [-18, 0, 0], lleg: [-4, 0, 11], rleg: [-14, 0, -9], lshin: [8, 0, 0], rshin: [24, 0, 0] }
  const prone = { ...ZERO, hips: [84, -4, 5, 10, 0, -30], spine: [3, 0, 0], chest: [2, 0, 0], head: [-18, 26, 0], larm: [-148, 0, 22], lfore: [-28, 0, 0], rarm: [-34, 0, -24], rfore: [-16, 0, 0], lleg: [3, 0, 7], rleg: [6, 0, -9], lshin: [4, 0, 0], rshin: [20, 0, 0] }

  m.seq('die_head', 1.08, 0, [
    [0, B],
    [.1, { ...B, head: [-52, 14, -12], chest: [-22, 4, 0], spine: [-10, 0, 0], larm: [-64, 0, 42], rarm: [-58, 0, -40], lfore: [-20, 0, 0], rfore: [-20, 0, 0] }],
    [.34, { ...ZERO, hips: [-32, 2, 0, -4, 0, -15], spine: [-18, 0, 0], chest: [-16, 4, 0], head: [-44, 20, -8], larm: [-88, 0, 48], rarm: [-82, 0, -46], lleg: [-46, 0, 8], lshin: [86, 0, 0], rleg: [-38, 0, -8], rshin: [74, 0, 0] }],
    [.7, { ...supine, head: [-8, 24, -4], lshin: [26, 0, 0], rshin: [36, 0, 0] }],
    [.82, { ...supine, hips: [-83, 4, 0, -12, 0, -28], larm: [-28, 0, 56], rarm: [-34, 0, -50] }],
    [1.08, supine]
  ])

  m.seq('die_head_fwd', 1, 0, [
    [0, B],
    [.1, { ...B, head: [44, -10, 6], chest: [18, 0, 0], larm: [-40, 0, 34], rarm: [-40, 0, -34] }],
    [.36, { ...ZERO, hips: [34, 0, 0, 5, 0, -16], spine: [18, 0, 0], head: [32, 12, 0], larm: [-96, 0, 26], rarm: [-88, 0, -26], lleg: [-30, 0, 6], lshin: [92, 0, 0], rleg: [-26, 0, -6], rshin: [86, 0, 0] }],
    [.68, prone],
    [.8, { ...prone, hips: [80, -4, 5, 10, 0, -28.6] }],
    [1, prone]
  ])

  const gut_end = { ...prone, hips: [84, -12, 14, 9, 2, -30], larm: [-48, -28, -8], lfore: [-76, -34, 0], rarm: [-52, 22, 10], rfore: [-70, 26, 0], lleg: [-18, 0, 8], lshin: [34, 0, 0], rleg: [-10, 0, -8], rshin: [24, 0, 0] }
  m.seq('die_gut', 1.28, 0, [
    [0, B],
    [.15, { ...B, hips: [6, 0, 0, -1, 0, -3], spine: [32, 0, 0], chest: [24, 0, 0], head: [-16, 6, 0], larm: [-52, -28, -10], lfore: [-78, -36, 0], rarm: [-50, 28, 10], rfore: [-76, 36, 0] }],
    [.48, { ...ZERO, hips: [14, -4, 2, 2, 0, -16], spine: [30, 0, 0], chest: [24, -4, 0], head: [-10, 12, 0], larm: [-52, -28, -10], lfore: [-78, -36, 0], rarm: [-50, 28, 10], rfore: [-76, 36, 0], lleg: [-26, 0, 5], lshin: [104, 0, 0], rleg: [-24, 0, -5], rshin: [100, 0, 0] }],
    [.72, { ...ZERO, hips: [28, -8, 8, 4, 1, -18], spine: [36, -6, 4], chest: [26, -6, 0], head: [10, 16, 0], larm: [-52, -28, -10], lfore: [-78, -36, 0], rarm: [-72, 10, -16], rfore: [-44, 0, 0], lleg: [-22, 0, 6], lshin: [96, 0, 0], rleg: [-20, 0, -6], rshin: [92, 0, 0] }],
    [1.06, gut_end],
    [1.28, gut_end]
  ])

  m.seq('die_chest', 1.12, 0, [
    [0, B],
    [.14, { ...B, spine: [-16, -6, 0], chest: [-24, -8, 0], head: [16, 8, 0], larm: [-68, 0, 34], rarm: [-60, 0, -34], rleg: [24, 0, -4], rshin: [18, 0, 0], lleg: [-18, 0, 4] }],
    [.4, { ...ZERO, hips: [-34, 2, 0, -7, 0, -12], spine: [-14, 0, 0], chest: [-10, 4, 0], head: [18, 16, 0], larm: [-100, 0, 44], rarm: [-86, 0, -42], lleg: [-28, 0, 8], lshin: [42, 0, 0], rleg: [10, 0, -6], rshin: [30, 0, 0] }],
    [.76, supine],
    [.88, { ...supine, hips: [-84, 4, 0, -12, 0, -28.2] }],
    [1.12, supine]
  ])

  m.seq('die_fwd', 1.08, 0, [
    [0, B],
    [.13, { ...B, spine: [-16, 4, 0], chest: [-18, 0, 0], head: [-24, 8, 0], larm: [22, 0, 32], rarm: [22, 0, -32] }],
    [.42, { ...ZERO, hips: [36, -2, 0, 6, 0, -13], spine: [16, 0, 0], chest: [12, 0, 0], head: [-14, 14, 0], larm: [-110, 0, 26], rarm: [-76, 0, -24], lleg: [-32, 0, 5], lshin: [84, 0, 0], rleg: [16, 0, -5], rshin: [46, 0, 0] }],
    [.78, prone],
    [.9, { ...prone, hips: [80, -4, 5, 10, 0, -28.6] }],
    [1.08, prone]
  ])

  const left_end = { ...supine, hips: [-86, 76, 14, -7, -6, -29.5], head: [8, -26, 0], larm: [10, 14, 74], lfore: [-38, 0, 0], rarm: [-48, 22, -24], rfore: [-54, 0, 0], lleg: [-12, 0, 14], rleg: [6, 0, -10], rshin: [34, 0, 0] }
  m.seq('die_left', 1.12, 0, [
    [0, B],
    [.12, { ...B, spine: [-8, 36, 8], chest: [-12, 34, 6], head: [-12, -16, 6], larm: [24, 22, 54], lfore: [-34, 0, 0], rarm: [-52, 24, -10], rfore: [-56, 0, 0] }],
    [.44, { ...ZERO, hips: [-34, 54, 16, -4, -4, -14], spine: [-8, 18, 4], chest: [-6, 14, 0], head: [10, -20, 0], larm: [12, 16, 66], lfore: [-36, 0, 0], rarm: [-58, 20, -20], lleg: [-30, 0, 12], lshin: [56, 0, 0], rleg: [8, 0, -8], rshin: [38, 0, 0] }],
    [.82, left_end],
    [.94, { ...left_end, hips: [-82, 76, 14, -7, -6, -28.3] }],
    [1.12, left_end]
  ])

  const right_end = { ...prone, hips: [84, -74, -12, 7, 6, -30], head: [-14, 28, 0], rarm: [-18, -12, -68], rfore: [-32, 0, 0], larm: [-124, 0, 26], lfore: [-30, 0, 0], lleg: [8, 0, 10], lshin: [28, 0, 0], rleg: [-10, 0, -12], rshin: [14, 0, 0] }
  m.seq('die_right', 1.12, 0, [
    [0, B],
    [.12, { ...B, spine: [-6, -36, -8], chest: [-10, -34, -6], head: [-10, 16, -6], rarm: [24, -22, -54], rfore: [-34, 0, 0], larm: [-54, -22, 12] }],
    [.44, { ...ZERO, hips: [32, -52, -16, 4, 4, -15], spine: [14, -18, -4], head: [-12, 20, 0], rarm: [-10, -16, -62], larm: [-102, 0, 24], lleg: [-20, 0, 8], lshin: [68, 0, 0], rleg: [-34, 0, -10], rshin: [76, 0, 0] }],
    [.82, right_end],
    [.94, { ...right_end, hips: [80, -74, -12, 7, 6, -28.6] }],
    [1.12, right_end]
  ])

  const leg_l_end = { ...prone, hips: [80, 22, -22, 7, 7, -30], head: [-16, -22, 0], lleg: [-34, 0, 18], lshin: [78, 0, 0], rleg: [6, 0, -10], rshin: [16, 0, 0], larm: [-95, 0, 40], rarm: [-135, 0, -22] }
  m.seq('die_leg_l', 1.1, 0, [
    [0, B],
    [.13, { ...B, hips: [10, 10, -18, 0, 4, -11], lleg: [-52, 0, 16], lshin: [112, 0, 0], rleg: [-10, 0, -6], rshin: [24, 0, 0], spine: [14, 0, 10], larm: [-68, 0, 44], rarm: [-54, 0, -32] }],
    [.42, { ...ZERO, hips: [34, 16, -34, 3, 6, -22], spine: [18, 4, 8], head: [-14, -14, 0], lleg: [-46, 0, 18], lshin: [108, 0, 0], rleg: [-14, 0, -8], rshin: [48, 0, 0], larm: [-88, 0, 38], rarm: [-110, 0, -24] }],
    [.8, leg_l_end],
    [.92, { ...leg_l_end, hips: [76, 22, -22, 7, 7, -28.7] }],
    [1.1, leg_l_end]
  ])

  const leg_r_end = { ...prone, hips: [80, -22, 22, 7, -7, -30], head: [-16, 22, 0], rleg: [-34, 0, -18], rshin: [78, 0, 0], lleg: [6, 0, 10], lshin: [16, 0, 0], rarm: [-95, 0, -40], larm: [-135, 0, 22] }
  m.seq('die_leg_r', 1.1, 0, [
    [0, B],
    [.13, { ...B, hips: [10, -10, 18, 0, -4, -11], rleg: [-52, 0, -16], rshin: [112, 0, 0], lleg: [-10, 0, 6], lshin: [24, 0, 0], spine: [14, 0, -10], rarm: [-68, 0, -44], larm: [-54, 0, 32] }],
    [.42, { ...ZERO, hips: [34, -16, 34, 3, -6, -22], spine: [18, -4, -8], head: [-14, 14, 0], rleg: [-46, 0, -18], rshin: [108, 0, 0], lleg: [-14, 0, 8], lshin: [48, 0, 0], rarm: [-88, 0, -38], larm: [-110, 0, 24] }],
    [.8, leg_r_end],
    [.92, { ...leg_r_end, hips: [76, -22, 22, 7, -7, -28.7] }],
    [1.1, leg_r_end]
  ])

  m.seqs.die1 = m.seqs.die_chest
  m.seqs.die2 = m.seqs.die_fwd
}

const stride = (len, g, knee, bob, ex = () => ({})) => [0, .25, .5, .75, 1].map(t => {
  const c = Math.cos(t * Math.PI * 2), s = Math.sin(t * Math.PI * 2)
  return [t * len, { lleg: [-g * c, 0, 0], rleg: [g * c, 0, 0], lshin: [knee * Math.max(.15, -s), 0, 0], rshin: [knee * Math.max(.15, s), 0, 0], hips: [0, 0, 0, 0, 0, -bob * Math.abs(c)], ...ex(c, s) }]
})

{
  const m = mk_humanoid('enemy_zombie', { top: 'cloth_torn', legs: 'pants', skin: 'skin_zombie', w: 1.05 })
  m.box('head', 'face_zombie', [2.2, 0, 26.4], [6.6, 6.2, 8], { fit: 1, taper: [.86, .9] })
  add_arm(m, 'l', 1, 'cloth_torn', 'skin_zombie', 1.05)
  add_arm(m, 'r', -1, 'cloth_torn', 'skin_zombie', 1.05, 1.1)
  const slump = { spine: [13, 0, 4], chest: [15, 0, 3], head: [-12, -6, -10], larm: [-34, 4, 6], lfore: [-36, 0, 0], rarm: [-24, -4, -6], rfore: [-26, 0, 0] }
  m.seq('idle', 2.8, 1, [
    [0, slump],
    [1.1, { ...slump, chest: [19, 5, 1], head: [-18, 10, -4], larm: [-40, 6, 8] }],
    [2, { ...slump, spine: [15, -4, 5], head: [-8, -14, -12], rarm: [-30, -6, -8] }],
    [2.8, slump]
  ])

  m.seq('walk', 1.25, 1, stride(1.25, 22, 36, 1.8, (c, s) => ({
    ...slump,
    hips: [0, 4 * c, 4 * s, 0, 0, -1.8 * Math.abs(c)],
    spine: [16, 7 * c, 6 * s], chest: [16, 5 * c, 2], head: [-14 + 4 * s, -6 * c, -9 + 3 * s],
    larm: [-44 + 14 * c, 4, 6], rarm: [-32 - 12 * c, -4, -8]
  })), { spd: 48, linear: 1 })
  m.seq('run', .74, 1, stride(.74, 34, 54, 2.4, (c, s) => ({
    ...slump,
    spine: [24, 10 * c, 6 * s], chest: [20, 8 * c, 0], head: [-24, -6 * c, -4 * s],
    larm: [-88 + 18 * c, -8, 6], lfore: [-32, 0, 0], rarm: [-82 - 18 * c, 8, -6], rfore: [-28, 0, 0]
  })), { spd: 128, linear: 1 })

  m.seq('atk_right', .85, 0, [
    [0, slump],
    [.26, { ...slump, hips: [0, -14, 0, -2, 0, 0], spine: [-4, -28, -4], chest: [-8, -28, -4], head: [6, 22, 0], rarm: [-138, -16, -28], rfore: [-36, 0, 0], larm: [-46, 14, 16] }],
    [.42, { ...slump, hips: [6, 16, 0, 4, 0, -1], spine: [28, 32, 4], chest: [22, 28, 4], head: [-18, -22, 0], rarm: [-44, 36, 18], rfore: [-12, 0, 0], larm: [16, 0, 18] }],
    [.58, { ...slump, hips: [4, 10, 0, 2, 0, -1], spine: [24, 20, 2], chest: [18, 16, 0], rarm: [-30, 22, 10] }],
    [.85, slump]
  ])

  m.seq('atk_left', .8, 0, [
    [0, slump],
    [.24, { ...slump, hips: [0, 14, 0, -1, 0, 0], spine: [-2, 26, 4], chest: [-6, 26, 4], head: [4, -20, 0], larm: [-130, 16, 28], lfore: [-38, 0, 0], rarm: [-36, -12, -16] }],
    [.39, { ...slump, hips: [6, -16, 0, 4, 0, -1], spine: [26, -32, -4], chest: [20, -26, -4], head: [-16, 22, 0], larm: [-44, -36, -16], lfore: [-14, 0, 0], rarm: [14, 0, -18] }],
    [.8, slump]
  ])

  m.seq('atk_heavy', 1.04, 0, [
    [0, slump],
    [.34, { ...slump, hips: [-6, 0, 0, -3, 0, 1], spine: [-14, 0, 0], chest: [-18, 0, 0], head: [-26, 0, 0], larm: [-152, 6, 16], lfore: [-26, 0, 0], rarm: [-152, -6, -16], rfore: [-26, 0, 0] }],
    [.5, { ...slump, hips: [12, 0, 0, 6, 0, -3], spine: [36, 0, 0], chest: [28, 0, 0], head: [-20, 0, 0], larm: [-34, -14, -8], lfore: [-18, 0, 0], rarm: [-34, 14, 8], rfore: [-18, 0, 0], lleg: [-20, 0, 0], lshin: [28, 0, 0] }],
    [.7, { ...slump, hips: [8, 0, 0, 4, 0, -2], spine: [28, 0, 0], chest: [22, 0, 0], larm: [-24, -8, 0], rarm: [-24, 8, 0] }],
    [1.04, slump]
  ])
  add_humanoid_flinches(m, slump)
  add_humanoid_deaths(m, slump)
  m.done()
}

function mk_dummy(name) {
  const m = mk_humanoid(name, { bare: 1 }), A = 'dummy', J = 'dummy_j'
  const ball = (b, x, y, z, r, t = J) => m.tube(b, t, [-.85, 0, .85].map(q => [x, y, z + q * r, r * Math.sqrt(1 - q * q)]), 6)
  m.tube('head', A, [[1.4, 0, 22, 1.6, 2], [1.5, 0, 23.2, 2.6, 3.2], [.8, 0, 28.6, 3.8, 4.6], [.5, 0, 31.6, 3.6, 4.3], [.3, 0, 33.8, 2.5, 3.1], [.2, 0, 35, .9, 1.2]], 8)
  m.tube('head', J, [[.1, 0, 18.5, 2, 2], [.4, 0, 22.6, 1.8, 1.9]], 6)
  m.tube('chest', A, [[0, 0, 8.2, 4.6, 3.2], [.3, 0, 13.6, 6.5, 4.5], [.1, 0, 17, 6.6, 4.2], [-.1, 0, 19, 4.9, 3.2], [0, 0, 20.2, 2.4, 2.2]], 8)
  ball('spine', 0, 0, 6.2, 3.9)
  m.tube('hips', A, [[0, 0, -6.6, 2.4, 2.6], [0, 0, -4.4, 4.6, 3.8], [0, 0, -1, 6.1, 4.3], [0, 0, 2, 5.4, 3.8], [0, 0, 4.2, 4.2, 3]], 8)
  for (const [s, n] of [[1, 'l'], [-1, 'r']]) {
    ball(n + 'arm', 0, s * 8.2, 17.6, 2.5)
    m.tube(n + 'arm', A, [[0, s * 8.5, 16, 1.9, 2], [0, s * 9, 12.6, 2.1, 2.3], [0, s * 9.5, 8.2, 1.4, 1.5]], 6)
    ball(n + 'fore', 0, s * 9.5, 7, 1.7)
    m.tube(n + 'fore', A, [[0, s * 9.6, 5.8, 1.5, 1.6], [0, s * 9.7, 3.4, 1.8, 1.9], [0, s * 10, -2, 1.1, 1.1]], 6)
    ball(n + 'hand', 0, s * 10, -3, 1.2)
    m.tube(n + 'hand', A, [[0, s * 10, -3.8, .8, 1.1], [.2, s * 10, -5.4, .8, 1.8], [.7, s * 9.8, -10, .5, 1.1], [.8, s * 9.7, -10.8, .25, .5]], 5)
    m.tube(n + 'hand', A, [[1.3, s * 9.9, -4.4, .6], [2.4, s * 9.8, -6, .55], [2.7, s * 9.8, -7.4, .35]], 4)
    ball(n + 'leg', 0, s * 4, -4, 3)
    m.tube(n + 'leg', A, [[0, s * 4, -5.4, 2.9, 3.2], [.2, s * 4.1, -9, 3.1, 3.5], [.1, s * 4.3, -14, 2.5, 2.8], [0, s * 4.4, -17.4, 1.9, 2.1]], 6)
    ball(n + 'shin', 0, s * 4.4, -19, 2.2)
    m.tube(n + 'shin', A, [[0, s * 4.4, -20.6, 1.9, 2.1], [-.4, s * 4.5, -24, 2.2, 2.6], [0, s * 4.6, -31.4, 1.2, 1.3]], 6)
    ball(n + 'foot', 0, s * 4.6, -32.6, 1.5)
    m.tube(n + 'foot', A, [[-2.2, s * 4.6, -34.6, 1.1, .9], [2, s * 4.7, -34.4, 1.8, 1.5], [5.4, s * 4.9, -34.9, 1.8, 1], [7.2, s * 4.9, -35.3, 1, .6]], 5)
  }
  return m
}

{
  const m = mk_dummy('player')
  const rest = { larm: [0, 0, 5], rarm: [0, 0, -5], lfore: [-8, 0, 0], rfore: [-8, 0, 0] }
  m.seq('idle', 4, 1, [[0, rest], [2, { ...rest, chest: [1.5, 0, 0], head: [-1, 3, 0], larm: [1, 0, 6], rarm: [1, 0, -6] }], [4, rest]])
  m.seq('walk', 1, 1, stride(1, 24, 38, 1.1, c => ({ ...rest, chest: [2, -4 * c, 0], larm: [20 * c, 0, 4], rarm: [-20 * c, 0, -4], lfore: [-14, 0, 0], rfore: [-14, 0, 0] })), { spd: 95, linear: 1 })
  m.seq('run', .62, 1, stride(.62, 42, 74, 2.2, c => ({ ...rest, spine: [8, 0, 0], chest: [5, -9 * c, 0], head: [-10, 5 * c, 0], larm: [44 * c, 0, 6], rarm: [-44 * c, 0, -6], lfore: [-72, 0, 0], rfore: [-72, 0, 0] })), { spd: 300, linear: 1 })
  m.seq('jump', .35, 0, [[0, rest], [.35, { ...rest, spine: [6, 0, 0], larm: [-24, 0, 26], rarm: [-24, 0, -26], lfore: [-30, 0, 0], rfore: [-30, 0, 0], lleg: [-38, 0, 0], lshin: [56, 0, 0], rleg: [-10, 0, 0], rshin: [34, 0, 0] }]])
  const sq = { ...rest, hips: [0, 0, 0, -3, 0, -15], spine: [24, 0, 0], chest: [10, 0, 0], head: [-30, 0, 0], lleg: [-82, 0, 6], rleg: [-82, 0, -6], lshin: [118, 0, 0], rshin: [118, 0, 0], lfoot: [-30, 0, 0], rfoot: [-30, 0, 0], larm: [-20, 0, 8], rarm: [-20, 0, -8], lfore: [-50, 0, 0], rfore: [-50, 0, 0] }
  m.seq('duck', 1, 1, [[0, sq]])
  m.seq('sneak', .9, 1, [0, .25, .5, .75, 1].map(t => { const c = Math.cos(t * Math.PI * 2) * 22; return [t * .9, { ...sq, lleg: [-82 - c, 0, 6], rleg: [-82 + c, 0, -6] }] }), { spd: 70, linear: 1 })
  add_humanoid_deaths(m, rest)
  m.done()
}

{
  const m = mk_dummy('enemy_human')
  if (CONFIG.weapons) { m.at([1.2, -10, -5.2], [90, 0, 0], 1.15); WEAPON_MESH.pistol(m, 'rhand') }
  m.at([1.2, -10, -5.2], [90, 0, 0], 1.15); m.attach('muz', 'rhand', [7.6, 0, 1.7]); m.at()

  const ready = { spine: [3, 6, 0], chest: [3, 6, 0], head: [0, -10, 0], rarm: [-22, 6, -4], rfore: [-54, 18, 0], rhand: [14, 0, 0], larm: [-34, -22, 0], lfore: [-48, -24, 0] }
  const aim = { spine: [4, 14, 0], chest: [4, 14, 0], head: [2, -26, 0], rarm: [-76, 12, -4], rfore: [-18, 0, 0], rhand: [-4, -24, 0], larm: [-78, -28, 0], lfore: [-26, -18, 0] }

  m.seq('idle', 3.2, 1, [
    [0, ready],
    [1.1, { ...ready, head: [2, 18, 0], chest: [4, 4, 0] }],
    [2.2, { ...ready, head: [1, -28, 0], chest: [5, 8, 0] }],
    [3.2, ready]
  ])
  m.seq('walk', 1.08, 1, stride(1.08, 22, 36, 1.1, c => ({
    ...ready, spine: [4, 6 + 4 * c, 0], chest: [4, 6 - 4 * c, 0], head: [0, -10, 0]
  })), { spd: 72, linear: 1 })
  m.seq('run', .68, 1, stride(.68, 36, 62, 2, (c, s) => ({
    ...ready, spine: [14, 8 + 6 * c, 0], chest: [8, 6 - 5 * c, 3 * s], head: [-10, -12, 0],
    rarm: [-38 + 14 * c, 12, -4], rfore: [-68, 20, 0], larm: [-44 - 16 * c, -20, 4], lfore: [-62, -16, 0]
  })), { spd: 185, linear: 1 })

  m.seq('aim', 1.8, 1, [[0, aim], [.9, { ...aim, chest: [5.5, 14, 0] }], [1.8, aim]])
  m.seq('shoot', .22, 0, [
    [0, aim],
    [.04, { ...aim, chest: [0, 13, 0], rarm: [-86, 12, -4], rfore: [-26, 0, 0], larm: [-86, -28, 0], head: [0, -26, 0] }],
    [.22, aim]
  ])
  m.seq('reload', 1.6, 0, [
    [0, aim],
    [.32, { ...ready, rarm: [-38, 16, 12], rfore: [-64, 18, 0], larm: [-28, -16, 0], lfore: [-68, -26, 0], head: [18, -8, 0] }],
    [.72, { ...ready, rarm: [-36, 16, 12], rfore: [-64, 18, 0], larm: [12, 0, 10], lfore: [-24, 0, 0], head: [20, -6, 0] }],
    [1.12, { ...ready, rarm: [-42, 16, 12], rfore: [-68, 18, 0], larm: [-44, -26, 0], lfore: [-72, -28, 0], head: [16, -8, 0] }],
    [1.32, { ...aim, rarm: [-72, 14, 4], larm: [-82, -24, 0], lfore: [-38, -18, 0] }],
    [1.6, aim]
  ])

  m.seq('atk_melee', .68, 0, [
    [0, aim],
    [.2, { ...aim, hips: [0, -14, 0, -1, 0, 0], spine: [-6, -28, 0], chest: [-8, -26, 0], head: [4, 24, 0], rarm: [-104, -24, -24], rfore: [-52, 0, 0], larm: [-44, 10, 18] }],
    [.34, { ...aim, hips: [6, 16, 0, 4, 0, -1], spine: [18, 38, 0], chest: [14, 34, 0], head: [-8, -32, 0], rarm: [-76, 36, 10], rfore: [-28, 0, 0], larm: [-18, 0, 22] }],
    [.68, aim]
  ])
  add_humanoid_flinches(m, ready)
  add_humanoid_deaths(m, ready)
  m.done()
}
