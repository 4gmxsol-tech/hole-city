/* ==========================================================================
   save.js - localStorage save data, upgrades, skins, settings.
   No backend, no accounts, no tracking. Everything lives on the device.
   ========================================================================== */

const KEY = 'holecity.save.v1';

export const UPGRADES = [
  { id: 'startSize', icon: '◎', name: 'Start Size', desc: 'Begin each level with a bigger hole.', max: 8, base: 600, growth: 1.55, step: 0.06 },
  { id: 'speed', icon: '➤', name: 'Move Speed', desc: 'Slide across the city faster.', max: 8, base: 500, growth: 1.55, step: 0.06 },
  { id: 'magnet', icon: '◎', name: 'Magnet', desc: 'Pull loose objects in from further away.', max: 6, base: 700, growth: 1.55, step: 0.3 },
  { id: 'extraTime', icon: '◷', name: 'Extra Time', desc: 'A few more seconds on every level.', max: 5, base: 800, growth: 1.6, step: 2 },
  { id: 'combo', icon: '★', name: 'Combo Window', desc: 'More time to chain swallows together.', max: 5, base: 650, growth: 1.55, step: 0.35 },
  { id: 'shield', icon: '⛨', name: 'Second Wind', desc: 'Shrug off one police hit every level.', max: 1, base: 4500, growth: 1, step: 1 },
  { id: 'reach', icon: '◉', name: 'Wide Jaw', desc: 'Swallow things a quarter bigger than you.', max: 1, base: 5500, growth: 1, step: 0.25 }
];

/* Permanent goals. Unlike the daily missions these never reset, so a player who
   comes back tomorrow still has something to work toward. */
export const ACHIEVEMENTS = [
  { id: 'firstwin', name: 'First Bite', desc: 'Clear your first level', metric: 'wins', target: 1, reward: 50 },
  { id: 'houses5', name: 'House Hunter', desc: 'Swallow 25 buildings', metric: 'buildings', target: 25, reward: 200 },
  { id: 'houses25', name: 'Tower Tycoon', desc: 'Swallow 150 buildings', metric: 'buildings', target: 150, reward: 500 },
  { id: 'combo10', name: 'Combo King', desc: 'Chain 20 swallows without a break', metric: 'maxCombo', target: 20, reward: 200 },
  { id: 'stars15', name: 'Star Collector', desc: 'Earn 60 stars', metric: 'stars', target: 60, reward: 400 },
  { id: 'coins2000', name: 'Coin Pit', desc: 'Earn 25,000 coins in total', metric: 'totalCoins', target: 25000, reward: 600 }
];

export const SKINS = [
  { id: 'classic', name: 'Classic Purple', rim: '#a855f7', rim2: '#e9c8ff', core: '#07040f', glow: '#7c3aed', cost: 0, stars: 0 },
  { id: 'tornado', name: 'Tornado', rim: '#38bdf8', rim2: '#e0f2fe', core: '#04121f', glow: '#0284c7', cost: 600, stars: 0 },
  { id: 'monster', name: 'Monster Mouth', rim: '#f43f5e', rim2: '#fda4af', core: '#160308', glow: '#be123c', cost: 900, stars: 4 },
  { id: 'galaxy', name: 'Galaxy', rim: '#818cf8', rim2: '#c7d2fe', core: '#05030f', glow: '#4f46e5', cost: 1200, stars: 8 },
  { id: 'golden', name: 'Golden', rim: '#fbbf24', rim2: '#fff7cc', core: '#1a1203', glow: '#d97706', cost: 1800, stars: 12 },
  { id: 'rainbow', name: 'Rainbow', rim: '#ec4899', rim2: '#a7f3d0', core: '#0b0410', glow: '#8b5cf6', cost: 2400, stars: 18 }
];

/* --------------------------------------------------------------------------
   Daily missions: three small goals that reset at local midnight and pay coins
   the moment they complete. They are seeded from the date, so every player on
   the same day gets the same three, and they are the reason to come back after
   the daily city is done.
   -------------------------------------------------------------------------- */

export const MISSION_POOL = [
  { id: 'swallow', targets: [60, 90, 120], reward: 70 },
  { id: 'cars', targets: [8, 12, 16], reward: 80 },
  { id: 'towers', targets: [2, 3, 4], reward: 100 },
  { id: 'combo', targets: [5, 8, 10], reward: 90 },
  { id: 'wins', targets: [2, 3, 4], reward: 90 }
];

function hashKey(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function upgradeCost(def, level) {
  return Math.round(def.base * Math.pow(def.growth, level) / 10) * 10;
}

const DEFAULT_DATA = () => ({
  version: 1,
  coins: 0,
  level: 1,
  stars: {},
  best: {},
  upgrades: { startSize: 0, speed: 0, magnet: 0, extraTime: 0, combo: 0, shield: 0, reach: 0 },
  skins: { owned: ['classic'], equipped: 'classic' },
  // A new player should not have to find the settings to read the game: the
  // device's own language picks the first one, and Arabic is the default for an
  // Arabic phone rather than an English game they have to translate.
  settings: { sound: true, music: true, vibration: true, quality: 'auto', difficulty: 'normal', lang: (typeof navigator !== 'undefined' && /^ar/i.test(navigator.language || '')) ? 'ar' : 'en' },
  daily: { lastDate: '', streak: 0, best: 0 },
  missions: { date: '', list: [] },
  seenTutorial: false,
  firstFinale: false,
  seenPowerups: [],
  totals: { wins: 0, buildings: 0, maxCombo: 0 },
  achieved: [],
  totalSwallows: 0,
  totalCoins: 0
});

function merge(base, saved) {
  if (!saved || typeof saved !== 'object') return base;
  const out = { ...base };
  for (const k of Object.keys(saved)) {
    const v = saved[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = merge(base[k], v);
    } else if (v !== undefined && v !== null) {
      out[k] = v;
    }
  }
  return out;
}

export class Save {
  constructor() {
    this.data = DEFAULT_DATA();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = merge(DEFAULT_DATA(), JSON.parse(raw));
    } catch (err) {
      console.warn('[save] could not read save, starting fresh', err);
      this.data = DEFAULT_DATA();
    }
    this.ensureMissions();
    return this.data;
  }

  save() {
    this.dirty = false;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[save] could not write save', err);
    }
  }

  reset() {
    this.data = DEFAULT_DATA();
    this.ensureMissions();
    this.save();
  }

  get coins() { return this.data.coins; }
  get settings() { return this.data.settings; }

  addCoins(n) {
    this.data.coins = Math.max(0, Math.round(this.data.coins + n));
    this.data.totalCoins += Math.max(0, Math.round(n));
    this.save();
  }

  spend(n) {
    if (this.data.coins < n) return false;
    this.data.coins -= n;
    this.save();
    return true;
  }

  upgradeLevel(id) { return this.data.upgrades[id] || 0; }

  buyUpgrade(id) {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return false;
    const lvl = this.upgradeLevel(id);
    if (lvl >= def.max) return false;
    const cost = upgradeCost(def, lvl);
    if (!this.spend(cost)) return false;
    this.data.upgrades[id] = lvl + 1;
    this.save();
    return true;
  }

  upgradeValue(id) {
    const def = UPGRADES.find((u) => u.id === id);
    return def ? def.step * this.upgradeLevel(id) : 0;
  }

  totalStars() { return Object.values(this.data.stars).reduce((a, b) => a + b, 0); }

  setStars(level, stars) {
    const key = String(level);
    if ((this.data.stars[key] || 0) < stars) this.data.stars[key] = stars;
    this.save();
  }

  levelStars(level) { return this.data.stars[String(level)] || 0; }

  unlockLevel(level) {
    if (level > this.data.level) { this.data.level = level; this.save(); }
  }

  ownsSkin(id) { return this.data.skins.owned.includes(id); }

  buySkin(id) {
    const skin = SKINS.find((s) => s.id === id);
    if (!skin || this.ownsSkin(id)) return false;
    if (this.totalStars() < skin.stars) return false;
    if (!this.spend(skin.cost)) return false;
    this.data.skins.owned.push(id);
    this.data.skins.equipped = id;
    this.save();
    return true;
  }

  equipSkin(id) {
    if (!this.ownsSkin(id)) return false;
    this.data.skins.equipped = id;
    this.save();
    return true;
  }

  skin() { return SKINS.find((s) => s.id === this.data.skins.equipped) || SKINS[0]; }

  // --- achievements --------------------------------------------------------
  metricValue(metric) {
    if (metric === 'stars') return this.totalStars();
    if (metric === 'totalCoins') return this.data.totalCoins || 0;
    return (this.data.totals && this.data.totals[metric]) || 0;
  }

  achieved(id) { return (this.data.achieved || []).includes(id); }

  achievementList() {
    return ACHIEVEMENTS.map((a) => ({
      ...a,
      value: Math.min(a.target, this.metricValue(a.metric)),
      done: this.achieved(a.id)
    }));
  }

  achievedCount() { return (this.data.achieved || []).length; }

  /** Pays out every achievement whose target is now met. Returns the new ones. */
  checkAchievements() {
    const fresh = [];
    if (!Array.isArray(this.data.achieved)) this.data.achieved = [];
    if (!this.data.totals) this.data.totals = { wins: 0, buildings: 0, maxCombo: 0 };
    for (const a of ACHIEVEMENTS) {
      if (this.data.achieved.includes(a.id)) continue;
      if (this.metricValue(a.metric) < a.target) continue;
      this.data.achieved.push(a.id);
      this.data.coins += a.reward;
      this.data.totalCoins += a.reward;
      fresh.push(a);
    }
    if (fresh.length) this.save();
    return fresh;
  }

  /** Counters the achievements read. Called from the game loop, cheap. */
  noteTotals({ buildings = 0, combo = 0, win = 0 } = {}) {
    const t = this.data.totals || (this.data.totals = { wins: 0, buildings: 0, maxCombo: 0 });
    t.buildings += buildings;
    t.wins += win;
    if (combo > (t.maxCombo || 0)) t.maxCombo = combo;
  }

  // --- daily missions ------------------------------------------------------
  /** Three seeded missions for a date key. Same for everyone on that day. */
  rollMissions(dateKey) {
    const rnd = mulberry(hashKey('msn-' + dateKey));
    const pool = MISSION_POOL.slice();
    const list = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const def = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const target = def.targets[Math.floor(rnd() * def.targets.length)];
      list.push({ id: def.id, target, reward: def.reward, progress: 0, done: false });
    }
    return list;
  }

  /** Rolls today's missions if the stored ones are from an earlier day. */
  ensureMissions() {
    const key = this.todayKey();
    const m = this.data.missions;
    if (!m || m.date !== key || !Array.isArray(m.list) || m.list.length !== 3) {
      this.data.missions = { date: key, list: this.rollMissions(key) };
      this.save();
    }
    return this.data.missions;
  }

  get missions() { return this.ensureMissions().list; }

  missionsDone() { return this.missions.filter((m) => m.done).length; }

  /**
   * Adds progress to every mission of this kind. 'combo' is a high-water mark
   * (the best chain in a run), everything else is cumulative across levels.
   * Returns the missions that completed on this call, already paid.
   */
  bumpMission(id, amount = 1) {
    const finished = [];
    for (const m of this.missions) {
      if (m.id !== id || m.done) continue;
      m.progress = id === 'combo' ? Math.max(m.progress, amount) : m.progress + amount;
      if (m.progress >= m.target) {
        m.progress = m.target;
        m.done = true;
        this.data.coins += m.reward;
        this.data.totalCoins += m.reward;
        finished.push(m);
      }
    }
    // A swallow happens many times a second, so progress is written to storage
    // at most every couple of seconds (see Game.update) unless a mission paid out.
    if (finished.length) this.save();
    else this.dirty = true;
    return finished;
  }

  // --- daily challenge -----------------------------------------------------
  todayKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  dailyDone() { return this.data.daily.lastDate === this.todayKey(); }

  completeDaily(score) {
    const key = this.todayKey();
    if (this.data.daily.lastDate === key) return;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    this.data.daily.streak = this.data.daily.lastDate === yKey ? this.data.daily.streak + 1 : 1;
    this.data.daily.lastDate = key;
    this.data.daily.best = Math.max(this.data.daily.best || 0, score || 0);
    this.save();
  }
}
