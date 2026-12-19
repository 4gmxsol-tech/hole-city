/* ==========================================================================
   levels.js - the 10 hand-tuned levels from data/levels.json, plus a seeded
   endless generator and the daily challenge.
   ========================================================================== */

import { fetchJson } from './net.js?v=132';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}


/* --------------------------------------------------------------------------
   The curve. Levels 1-10 stay hand-tuned as onboarding; everything past that
   is generated from one difficulty number so the ramp is smooth, with a
   breather every fifth level and a chapter boss every tenth.
   -------------------------------------------------------------------------- */

const CHAPTERS = [
  { name: 'Quiet Streets', districts: ['suburb', 'park'] },
  { name: 'Downtown', districts: ['downtown', 'sunset'] },
  { name: 'Night Shift', districts: ['night', 'harbor'] },
  { name: 'Gridlock', districts: ['downtown', 'night', 'harbor', 'airport', 'site', 'snow', 'fair', 'depot', 'canal', 'stadium', 'plant', 'yard', 'hospital', 'prison'] },
  { name: 'City Eater', districts: ['sunset', 'night', 'harbor', 'downtown', 'airport', 'site', 'snow', 'fair', 'depot', 'canal', 'stadium', 'plant', 'yard', 'hospital', 'prison'] }
];

/* Street hazard for a generated level. Levels 1-5 stay clear so the hand-tuned
   opening teaches the rules first; after that the ten hazards rotate, with the
   boss levels getting one of the ones that takes something away. */
const HAZARD_ROTATION = ['gate', 'sweeper', 'clock', 'splitter', 'skimmer', 'press', 'slick', 'drag', 'snatcher', 'late'];
const HAZARD_BOSS = ['press', 'snatcher', 'drag', 'skimmer', 'splitter'];
const HAZARD_BREATHER = ['gate', 'slick', 'clock', 'sweeper'];

export function streetHazardFor(n, boss, breather) {
  if (n < 6) return undefined;
  if (boss) return HAZARD_BOSS[n % HAZARD_BOSS.length];
  if (breather) return HAZARD_BREATHER[n % HAZARD_BREATHER.length];
  return HAZARD_ROTATION[(n * 3 + Math.floor(n / 10)) % HAZARD_ROTATION.length];
}

export function chapterFor(n) {
  const i = Math.min(CHAPTERS.length - 1, Math.floor((n - 1) / 10));
  return CHAPTERS[i];
}

/** Everything about a generated level comes from this one number. */
export function difficultyAt(n) {
  const chapter = Math.floor((n - 1) / 10);
  const step = (n - 1) % 10;
  const boss = n % 10 === 0;
  const breather = n % 5 === 0 && !boss;
  return chapter * 1.0 + step * 0.1 + (boss ? 1.4 : 0) - (breather ? 0.55 : 0);
}

export class Levels {
  constructor() {
    this.data = null;
    this.hand = [];
    this.gen = {};
  }

  async load() {
    if (this.data) return;
    this.data = await fetchJson('data/levels.json', { cache: 'no-cache' });
    this.hand = this.data.levels || [];
    this.gen = this.data.generator || {};
  }

  get count() { return this.hand.length; }

  /** Level definition for a 1-based level number. */
  get(n) {
    if (n <= this.hand.length) {
      const l = this.hand[n - 1];
      return { ...l, city: { ...l.city }, goal: { ...l.goal }, powerups: [...(l.powerups || [])] };
    }
    return this.generate(n);
  }

  generate(n) {
    const ch = chapterFor(n);
    const d = Math.max(0.5, difficultyAt(n));
    const boss = n % 10 === 0;
    const breather = n % 5 === 0 && !boss;
    const district = ch.districts[n % ch.districts.length];
    const step = (n - 1) % 10;

    let time = Math.max(36, Math.min(90, Math.round(70 - d * 4.4 + (breather ? 7 : 0))));
    // A generated map is smaller than a hand-built one of the same number, and the
    // old clock assumed otherwise: the tail was handing out a free minute. Measured
    // against the hand-built run, the first generated ten need about eight fewer
    // seconds to sit at the same win rate.
    if (n >= 31) time = Math.max(34, time - 8);
    const size = Math.min(6, 3 + Math.floor(d / 2));

    // goals are set as a share of what the city actually contains, and the clamp in
    // main.js turns that share into a count once the city is built. a fixed number cannot
    // work here: the same count is a gift on a packed map and impossible on a thin one.
    // the share creeps up with the level number so the endless tail keeps getting harder.
    const type = step % 2 === 0 ? 'objects' : 'cars';
    const size2 = size * size;
    const share = Math.min(0.50, 0.36 + Math.max(0, n - 30) * 0.002) * (boss ? 0.95 : 1);
    // From 31 up the goal sometimes asks for a place rather than a number: the
    // landmark, or something in every block. Travel is what spends a clock, and a
    // counted goal can always be met by eating whatever is nearest.
    let goal;
    if (n % 3 === 0) {
      goal = { type: 'blocks', share: 0, count: 0, icon: 'dot', label: 'Every block' };
    } else {
      goal = type === 'cars'
        ? { type: 'cars', share, count: Math.round(6.4 * size2 * share), icon: 'car', label: 'Cars' }
        : { type: 'objects', share, count: Math.round(17 * size2 * share), icon: 'dot', label: 'Objects' };
    }

    return {
      id: n,
      name: ch.name + ' ' + (step + 1),
      chapter: ch.name,
      boss: boss,
      generated: true,
      district: district,
      seed: 9000 + n * 7919,
      time: time,
      hazards: {
        // The endless tail keeps the street hazards from the hand-tuned run: one
        // per level from 6 up, a second one from 12 up, gentle on breathers,
        // nastier on chapter bosses.
        street: streetHazardFor(n, boss, breather),
        street2: n >= 12 ? streetHazardFor(n + 4, boss, breather) : undefined,
        police: Math.min(6, 2 + Math.floor(d / 1.2) + (boss ? 1 : 0)),
        barricades: Math.min(20, 8 + Math.round(d * 1.6))
      },
      city: {
        blocksX: size,
        blocksZ: size,
        block: 22 + (n % 2) * 2,
        road: 8 + (n % 3),
        buildings: Math.min(0.95, 0.6 + d * 0.06),
        props: 1.1 + (n % 3) * 0.15,
        parked: 3 + Math.min(4, Math.floor(n / 6)),
        traffic: 2 + Math.min(5, Math.floor(n / 5)),
        palette: district === 'park' ? 'park' : district === 'harbor' ? 'harbor' : district,
        parkBlocks: district === 'park' ? 0.45 : 0.1
      },
      goal: goal,
      powerups: boss ? ['magnet', 'freeze'] : ['magnet', 'speed', 'freeze', 'lightning', 'compass']
    };
  }

  /** The rule the daily plays under. Rotates by date, so it is worth a look. */
  dailyModifier(dateKey) {
    const seed = hashString('mod-' + dateKey);
    const mods = [
      { id: 'standard', name: 'Standard city', police: 0, time: 0 },
      { id: 'police', name: 'Double police', police: 2, time: 0 },
      { id: 'clock', name: 'Short clock', police: 0, time: -10 },
      { id: 'heavy', name: 'Heavy city', police: 1, time: 8 }
    ];
    return mods[seed % mods.length];
  }

  /** One fixed, seeded level per calendar day. */
  daily(dateKey) {
    const seed = hashString('holecity-' + dateKey);
    const rng = mulberry32(seed);
    const districts = this.gen.districts || ['suburb', 'downtown', 'park', 'sunset', 'night', 'harbor'];
    const district = districts[Math.floor(rng() * districts.length)];
    // the daily is a proper challenge, not a cakewalk: a share of the city, the same rule
    // the generated districts use. a fixed "swallow one tower" or a points total is over
    // in seconds, which is a poor thing to hand a player who came back the next day.
    const type = rng() < 0.5 ? 'objects' : 'cars';
    const share = 0.52 + rng() * 0.08;
    const goal = type === 'cars'
      ? { type: 'cars', share, count: Math.round(6.4 * 16 * share), icon: 'car', label: 'Cars' }
      : { type: 'objects', share, count: Math.round(17 * 16 * share), icon: 'dot', label: 'Objects' };
    const mod = this.dailyModifier(dateKey);
    return {
      id: 'daily',
      daily: true,
      modifier: mod,
      hazards: { police: 2 + (mod.police || 0), barricades: 10 },
      name: 'Daily City',
      nameAr: 'مدينة اليوم',
      district,
      seed,
      time: 78 + (mod.time || 0),
      city: {
        blocksX: 4, blocksZ: 4, block: 23, road: 9,
        buildings: mod.id === 'heavy' ? 0.92 : 0.75, props: 1.3, parked: 5, traffic: 4,
        palette: district === 'park' ? 'park' : district === 'harbor' ? 'harbor' : district,
        parkBlocks: district === 'park' ? 0.45 : 0.12
      },
      goal,
      powerups: ['magnet', 'speed', 'freeze', 'lightning', 'compass']
    };
  }
}

export const TIERS = [
  { name: 'Tiny', min: 0 },
  { name: 'Small', min: 1.0 },
  { name: 'Medium', min: 1.75 },
  { name: 'Large', min: 3.0 },
  { name: 'Huge', min: 5.0 },
  { name: 'City Eater', min: 8.0 }
];

export function tierFor(radius) {
  let t = TIERS[0];
  for (const tier of TIERS) if (radius >= tier.min) t = tier;
  return t;
}

export function tierIndex(radius) {
  let i = 0;
  TIERS.forEach((t, k) => { if (radius >= t.min) i = k; });
  return i;
}
