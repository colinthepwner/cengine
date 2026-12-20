import { HIT } from './mdl.js'

export const CONFIG = {
  title: ['c', 'ENGINE'],
  default_map: null,
  default_wads: ['wads/hometex.wad'],
  lines: 480,
  jitter: 2,
  tex_lock: { max_size: 512, snap: 16 },
  sfx_lock: { rate: 11025, bits: 8 },
  weapons: false,
  loadout: {
    guns: ['melee', 'pistol'],
    ammo: { '9mm': 51 },
    ap: 0
  }
}

export const MAPS = [
  { name: 'Attic', map: 'attic1', wads: ['wads/hometex.wad'], desc: 'Three floors of somebody else\'s wiring', title: 'ATTIC' },
  { name: 'Open House', map: 'openhouse', wads: ['wads/hometex.wad'], desc: 'Two storeys, a garage, a pool out back. Everything opens', title: 'OPEN HOUSE' },
  { name: 'The Baths', map: 'bathhouse', wads: ['wads/hometex.wad'], desc: 'Tiled pool hall with changing rooms, a sauna and a hidden grotto', title: 'THE BATHS' },
  { name: 'Crumbs', map: 'crumbs', wads: ['wads/hometex.wad'], desc: "You are three inches tall and it's somebody's kitchen", title: 'CRUMBS' }
]

export const SOUNDS = {
  handle: 'assets/sounds/handleturning.mp3',
  door_close: 'assets/sounds/doorclose.mp3',
  locked: 'assets/sounds/handlelocked.mp3',
  switch_on: 'assets/sounds/switchon.mp3',
  switch_off: 'assets/sounds/switchoff.mp3',
  st_carpet: [1, 2, 3].map(i => `assets/sounds/walkcarpet${i}.mp3`),
  st_conc: [1, 2, 3, 4].map(i => `assets/sounds/walkconcrete${i}.mp3`),
  st_tile: [1, 2, 3, 4].map(i => `assets/sounds/walktile${i}.mp3`),
  st_wood: [1, 2, 3, 4].map(i => `assets/sounds/walkwood${i}.mp3`),

  st_metal: [1, 2, 3, 4].map(i => `assets/sounds/walkconcrete${i}.mp3`),
  st_dirt: [1, 2, 3].map(i => `assets/sounds/walkcarpet${i}.mp3`),

}

export const MIX = {
  door_close: { vol: .9, ref: 72, max: 2400, vary: .04 },
  handle: { vol: .34, ref: 48, max: 700, vary: .05 },
  locked: { vol: .42, ref: 48, max: 900, vary: .04 },
  door_open: { vol: .3, ref: 48, max: 600, vary: .08 },
  door_shut: { vol: .4, ref: 48, max: 900, vary: .08 },
  blind: { vol: .3, ref: 48, max: 600, vary: .05 },
  switch_on: { vol: .32, ref: 48, max: 600, vary: .03 },
  switch_off: { vol: .32, ref: 48, max: 600, vary: .03 },
  st_wood: { vol: .8, ref: 64, max: 1100, vary: .05 },
  st_tile: { vol: .7, ref: 64, max: 1100, vary: .05 },
  st_conc: { vol: .6, ref: 64, max: 900, vary: .05 },
  st_carpet: { vol: .3, ref: 64, max: 450, vary: .06 },
  st_metal: { vol: .65, ref: 64, max: 1000, vary: .05 },
  st_dirt: { vol: .35, ref: 64, max: 500, vary: .06 }
}

export const TEXTURES = {
  hand: 'assets/textures/skins/hand.png',

}

export const MATERIALS = {
  wood:  { match: /wood|crate|card|plank|board|osb|cab|oak|stud|basebrd|door1|doortrm|trim1/, step: 'st_wood', hit: ['hit_wood'], bust: 'bust_wood', debris: 'chunk_wood', color: [.52, .36, .2], sparks: false, decal: 'shot' },
  metal: { match: /metal|duct|brk|condut|rust|vent|door|cons|grate|locker|gen|rail|trim/, step: 'st_metal', hit: ['hit_metal1', 'hit_metal2'], bust: 'bust_metal', debris: 'chunk_metal', color: [.5, .5, .52], sparks: true, decal: 'shot' },
  carpet: { match: /carpet|terry|blind|couch|blanket|matress|wool|tweed|rug|seagras/, step: 'st_carpet', hit: ['hit_conc'], bust: 'bust_wood', debris: 'chunk_wood', color: [.6, .58, .54], sparks: false, decal: 'shot' },
  dirt:  { match: /sand|rock|dirt|grass|mud|gravel/, step: 'st_dirt', hit: ['hit_conc'], bust: 'bust_wood', debris: 'chunk_rock', color: [.6, .45, .3], sparks: false, decal: 'shot' },
  tile:  { match: /tile|lab|flr|marble|ceramic|bath|granite/, step: 'st_tile', hit: ['hit_conc', 'ric1', 'ric2'], bust: 'bust_metal', debris: 'chunk_rock', color: [.62, .62, .6], sparks: false, decal: 'shot' },
  glass: { match: /glass|window/, step: 'st_tile', hit: ['bust_glass'], bust: 'bust_glass', debris: 'chunk_glass', color: [.75, .88, .92], sparks: false, decal: null },
  conc:  { match: /./, step: 'st_conc', hit: ['hit_conc', 'ric1', 'ric2', 'ric3'], bust: 'bust_metal', debris: 'chunk_rock', color: [.6, .6, .57], sparks: false, decal: 'shot' }
}

export const MODELS = {
  stool: {
    url: 'assets/models/stool_goldsrc.glb',
    height: 48,
    floor: 0
  },

  chair: { url: 'assets/models/chair.glb', scale: 1 },

  spindle: { url: 'assets/models/spindle.glb', scale: 1 },
  spindle_m: { url: 'assets/models/spindle_m.glb', scale: 1 },
  spindle_s: { url: 'assets/models/spindle_s.glb', scale: 1 },

  box: { url: 'assets/models/box.glb', scale: 1 },
  plug: { url: 'assets/models/plug.glb', scale: 1 },
  cord: { url: 'assets/models/cord.glb', scale: 1 },
  flashlight: { url: 'assets/models/flashlight.glb', scale: 1 },
  rocker: { url: 'assets/models/rocker.glb', scale: 1 },
  cell: { url: 'assets/models/cell.glb', scale: 1.4 },

  stool_big: { url: 'assets/models/stool_goldsrc.glb', height: 384, floor: 0 }

}

export const PROPS = {
  prop_stool: {
    mdl: 'stool',
    mat: 'wood',
    wid: 11,
    h: 48,
    hp: 35,
    pushable: true
  },
  prop_chair: { mdl: 'chair', mat: 'wood', wid: 11, h: 52, hp: 40, pushable: true },

  prop_stool_big: { mdl: 'stool_big', mat: 'wood', wid: 85, h: 384, solid: 0 }
}

export const AMMO_TYPES = {
  '9mm': { max: 250, box: 17, mdl: 'w_ammo' }
}

export const WEAPONS = {
  melee: {
    name: 'Melee',
    slot: 1,
    type: 'melee',
    mdl: 'v_melee',
    world_mdl: 'w_melee',
    dmg: 15,
    range: 50,
    rate_hit: .28,
    rate_miss: .48,
    snd_swing: 'swing',
    snd_hit: ['melee_hit1', 'melee_hit2'],
    snd_flesh: ['melee_flesh1', 'melee_flesh2'],
    crosshair_gap: 0
  },
  pistol: {
    name: 'Pistol',
    slot: 2,
    type: 'hitscan',
    mdl: 'v_pistol',
    world_mdl: 'w_pistol',
    ammo: '9mm',
    clip: 17,
    def_ammo: 17,
    dmg: 12,
    pellets: 1,
    rate: .26,
    cone: .01,
    alt_rate: .17,
    alt_cone: .075,
    reload_time: 1.55,
    kick: -2,
    auto: false,
    casing: 'casing',
    casing_snd: 'brass',
    snd_fire: 'pistol',
    snd_reload_out: 'clip_out',
    snd_reload_in: 'clip_in',
    crosshair_gap: 4
  }
}

const DEFAULT_HIT_MULTS = {
  [HIT.GENERIC]: 1,
  [HIT.HEAD]: 3,
  [HIT.CHEST]: 1,
  [HIT.STOMACH]: .95,
  [HIT.LEFT_ARM]: .75,
  [HIT.RIGHT_ARM]: .75,
  [HIT.LEFT_LEG]: .75,
  [HIT.RIGHT_LEG]: .75
}

export const ENEMIES = {
  enemy_zombie: {
    type: 'melee',
    mdl: 'enemy_zombie',
    team: 'undead',
    foes: ['human', 'you'],
    hp: 65,
    gib_hp: -40,
    hull: 1,
    wid: 14,
    eyes: 26,
    flinch_dmg: 8,
    snd: 'zombie',
    hit_mults: { ...DEFAULT_HIT_MULTS, [HIT.HEAD]: 3.2 },
    attacks: [
      { seq: 'atk_right', hit_t: .38, range: 58, dmg: 14, punch: [5, 0, -14], weight: .42 },
      { seq: 'atk_left',  hit_t: .35, range: 56, dmg: 12, punch: [4, 0, 14],  weight: .36 },
      { seq: 'atk_heavy', hit_t: .47, range: 62, dmg: 24, punch: [9, 0, 0],   weight: .22 }
    ]
  },
  enemy_human: {
    type: 'ranged',
    mdl: 'enemy_human',
    team: 'human',
    foes: ['undead', 'you'],
    hp: 55,
    gib_hp: -45,
    hull: 1,
    wid: 14,
    eyes: 26,
    flinch_dmg: 7,
    snd: 'human',
    fire_snd: 'pistol',
    fire_dmg: 6,
    fire_rate: .22,
    spread: .055,
    burst: [2, 4],
    mag: 15,
    melee: { seq: 'atk_melee', hit_t: .31, range: 48, dmg: 12, punch: [7, 0, -8] },
    drop: 'weapon_pistol',
    hit_mults: DEFAULT_HIT_MULTS
  }
}

export const ENTITY_ALIASES = {
  stool: 'prop_stool',
  chair: 'prop_chair',
  enemy: 'enemy_zombie',
  monster_zombie: 'enemy_zombie',
  monster_headcrab: 'enemy_zombie',
  monster_alien_slave: 'enemy_zombie',
  monster_human_grunt: 'enemy_human',
  monster_barney: 'enemy_human',
  weapon_crowbar: 'weapon_melee',
  weapon_9mmhandgun: 'weapon_pistol',
  weapon_glock: 'weapon_pistol',
  ammo_9mmclip: 'ammo_9mm',
  ammo_glockclip: 'ammo_9mm'
}
