/* ==========================================================================
   levels.js - the 10 hand-tuned levels from data/levels.json, plus a seeded
   endless generator and the daily challenge.
   ========================================================================== */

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
  { name: 'Gridlock', districts: ['downtown', 'night', 'harbor'] },
  { name: 'City Eater', districts: ['sunset', 'night', 'harbor', 'downtown'] }
];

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
    const res = await fetch('data/levels.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('levels.json ' + res.status);
    this.data = await res.json();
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

    const time = Math.max(45, Math.min(95, Math.round(78 - d * 4 + (breather ? 9 : 0))));
    const size = Math.min(6, 3 + Math.floor(d / 2));

    // goals scale off the clock and the difficulty number, not off a table
    const type = boss ? 'building' : ['objects', 'cars', 'size', 'points'][step % 4];
    let goal;
    if (type === 'cars') {
      goal = { type: 'cars', count: Math.round(time * (0.5 + 0.04 * d)), icon: 'car', label: 'Cars' };
    } else if (type === 'size') {
      goal = { type: 'size', tier: Math.min(5, 2 + Math.floor(d / 1.6)), icon: 'size', label: 'Grow' };
    } else if (type === 'points') {
      goal = { type: 'points', count: Math.round((1700 + 420 * d) / 50) * 50, icon: 'star', label: 'Points' };
    } else if (type === 'building') {
      goal = { type: 'building', count: Math.max(1, Math.round(time * 0.44 + d * 1.7)), icon: 'tower', label: 'Towers' };
    } else {
      goal = { type: 'objects', count: Math.round(time * (1.45 + 0.1 * d)), icon: 'dot', label: 'Objects' };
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
      { id: 'clock', name: 'Short clock', police: 0, time: -18 },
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
    const type = ['objects', 'cars', 'points', 'building'][Math.floor(rng() * 4)];
    const n = 12 + (seed % 40);
    const goal = type === 'cars'
      ? { type: 'cars', count: 12 + Math.floor(rng() * 6), icon: 'car', label: 'Cars' }
      : type === 'points'
        ? { type: 'points', count: 900 + Math.floor(rng() * 700), icon: 'star', label: 'Points' }
        : type === 'building'
          ? { type: 'building', count: 1, icon: 'tower', label: 'Towers' }
          : { type: 'objects', count: 40 + Math.floor(rng() * 25), icon: 'dot', label: 'Objects' };
    const mod = this.dailyModifier(dateKey);
    return {
      id: 'daily',
      daily: true,
      modifier: mod,
      hazards: { police: 2 + (mod.police || 0), barricades: 10 },
      name: 'Daily City',
      district,
      seed,
      time: 90 + (mod.time || 0),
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
