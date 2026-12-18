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
    const districts = this.gen.districts || ['suburb', 'downtown', 'park', 'sunset', 'night', 'harbor'];
    const cycle = this.gen.goalCycle || ['objects', 'cars', 'size', 'points', 'building'];
    const idx = n - this.hand.length - 1;
    const rng = mulberry32(9000 + n * 7919);
    const district = districts[n % districts.length];
    const type = cycle[idx % cycle.length];
    const steps = Math.floor(idx / cycle.length);
    const t = this.gen.time || [70, 95];
    const time = Math.round(t[0] + rng() * (t[1] - t[0]));
    const size = Math.min(5, 3 + Math.floor(n / 8));

    let goal;
    if (type === 'cars') {
      goal = { type: 'cars', count: (this.gen.baseCounts.cars + steps * this.gen.countStep.cars), icon: 'car', label: 'Cars' };
    } else if (type === 'size') {
      goal = { type: 'size', tier: Math.min(4, 3 + Math.floor(steps / 2)), icon: 'size', label: 'Grow' };
    } else if (type === 'points') {
      goal = { type: 'points', count: (this.gen.baseCounts.points + steps * this.gen.countStep.points), icon: 'star', label: 'Points' };
    } else if (type === 'building') {
      goal = { type: 'building', count: Math.min(3, 1 + Math.floor(steps / 3)), icon: 'tower', label: 'Towers' };
    } else {
      goal = { type: 'objects', count: (this.gen.baseCounts.objects + steps * this.gen.countStep.objects), icon: 'dot', label: 'Objects' };
    }

    return {
      id: n,
      name: `District ${n}`,
      generated: true,
      district,
      seed: 9000 + n * 7919,
      time,
      city: {
        blocksX: size,
        blocksZ: size,
        block: 22 + (n % 2) * 2,
        road: 8 + (n % 3),
        buildings: Math.min(this.gen.maxBuildings || 0.95, 0.6 + steps * 0.05),
        props: 1.1 + (n % 3) * 0.15,
        parked: 3 + Math.min(4, Math.floor(n / 6)),
        traffic: 2 + Math.min(4, Math.floor(n / 7)),
        palette: district === 'park' ? 'park' : district === 'harbor' ? 'harbor' : district,
        parkBlocks: district === 'park' ? 0.45 : 0.1
      },
      goal,
      powerups: ['magnet', 'speed', 'freeze', 'lightning', 'compass']
    };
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
    return {
      id: 'daily',
      daily: true,
      name: 'Daily City',
      district,
      seed,
      time: 90,
      city: {
        blocksX: 4, blocksZ: 4, block: 23, road: 9,
        buildings: 0.75, props: 1.3, parked: 5, traffic: 4,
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
