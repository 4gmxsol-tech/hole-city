/* ==========================================================================
   save.js - localStorage save data, upgrades, skins, settings.
   No backend, no accounts, no tracking. Everything lives on the device.
   ========================================================================== */

const KEY = 'holecity.save.v1';

export const UPGRADES = [
  { id: 'startSize', icon: '◎', name: 'Start Size', desc: 'Begin each level with a bigger hole.', max: 8, base: 120, growth: 1.75, step: 0.06 },
  { id: 'speed', icon: '➤', name: 'Move Speed', desc: 'Slide across the city faster.', max: 8, base: 100, growth: 1.7, step: 0.06 },
  { id: 'magnet', icon: '◎', name: 'Magnet', desc: 'Pull loose objects in from further away.', max: 6, base: 140, growth: 1.8, step: 0.3 },
  { id: 'extraTime', icon: '◷', name: 'Extra Time', desc: 'A few more seconds on every level.', max: 5, base: 160, growth: 1.9, step: 2 },
  { id: 'combo', icon: '★', name: 'Combo Window', desc: 'More time to chain swallows together.', max: 5, base: 130, growth: 1.8, step: 0.35 },
  { id: 'shield', icon: '⛨', name: 'Second Wind', desc: 'Shrug off one police hit every level.', max: 1, base: 900, growth: 1, step: 1 },
  { id: 'reach', icon: '◉', name: 'Wide Jaw', desc: 'Swallow things a quarter bigger than you.', max: 1, base: 1100, growth: 1, step: 0.25 }
];

export const SKINS = [
  { id: 'classic', name: 'Classic Purple', rim: '#a855f7', rim2: '#e9c8ff', core: '#07040f', glow: '#7c3aed', cost: 0, stars: 0 },
  { id: 'tornado', name: 'Tornado', rim: '#38bdf8', rim2: '#e0f2fe', core: '#04121f', glow: '#0284c7', cost: 600, stars: 0 },
  { id: 'monster', name: 'Monster Mouth', rim: '#f43f5e', rim2: '#fda4af', core: '#160308', glow: '#be123c', cost: 900, stars: 4 },
  { id: 'galaxy', name: 'Galaxy', rim: '#818cf8', rim2: '#c7d2fe', core: '#05030f', glow: '#4f46e5', cost: 1200, stars: 8 },
  { id: 'golden', name: 'Golden', rim: '#fbbf24', rim2: '#fff7cc', core: '#1a1203', glow: '#d97706', cost: 1800, stars: 12 },
  { id: 'rainbow', name: 'Rainbow', rim: '#ec4899', rim2: '#a7f3d0', core: '#0b0410', glow: '#8b5cf6', cost: 2400, stars: 18 }
];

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
  settings: { sound: true, music: true, vibration: true, lang: 'en', quality: 'auto' },
  daily: { lastDate: '', streak: 0, best: 0 },
  seenTutorial: false,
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
    return this.data;
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[save] could not write save', err);
    }
  }

  reset() {
    this.data = DEFAULT_DATA();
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
