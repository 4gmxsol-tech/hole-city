/* ==========================================================================
   powerups.js - magnet, speed, freeze, lightning and compass.
   Timers live here; the actual effects are read by the game loop.
   ========================================================================== */

export const POWERUPS = {
  magnet: { icon: '🧲', name: 'Magnet', dur: 8, desc: 'Pulls nearby objects into the hole' },
  speed: { icon: '⏩', name: 'Speed Up', dur: 6, desc: 'Move faster for a few seconds' },
  freeze: { icon: '❄', name: 'Time Freeze', dur: 5, desc: 'Stops the clock' },
  lightning: { icon: '🌩', name: 'Lightning', dur: 0, desc: 'Swallows every small object nearby' },
  compass: { icon: '🧭', name: 'Compass', dur: 12, desc: 'Points at the nearest goal object' }
};

export class PowerUps {
  constructor() {
    this.counts = {};
    this.timers = {};
  }

  resetForLevel(list = []) {
    this.counts = {};
    this.timers = {};
    for (const id of list) this.counts[id] = (this.counts[id] || 0) + 1;
  }

  grant(id, n = 1) {
    this.counts[id] = (this.counts[id] || 0) + n;
  }

  has(id) { return (this.counts[id] || 0) > 0; }

  isActive(id) { return (this.timers[id] || 0) > 0; }

  /** Returns true when the power-up fired. */
  activate(id, game) {
    if (!this.has(id)) return false;
    const def = POWERUPS[id];
    if (!def) return false;
    if (id === 'lightning') {
      this.counts[id]--;
      game.lightningStrike();
      return true;
    }
    if (this.isActive(id)) {
      this.timers[id] += def.dur; // stack duration
    } else {
      this.timers[id] = def.dur;
    }
    this.counts[id]--;
    game.onPowerUp(id);
    return true;
  }

  update(dt) {
    for (const id of Object.keys(this.timers)) {
      if (this.timers[id] > 0) {
        this.timers[id] = Math.max(0, this.timers[id] - dt);
      }
    }
  }

  remaining(id) { return this.timers[id] || 0; }

  get magnetMul() { return this.isActive('magnet') ? 3.2 : 1; }
  get speedMul() { return this.isActive('speed') ? 1.65 : 1; }
  get frozen() { return this.isActive('freeze'); }
  get compassOn() { return this.isActive('compass'); }
}
