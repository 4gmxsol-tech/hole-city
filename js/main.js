/* ==========================================================================
   main.js - boot, renderer, scene, game loop, state machine, input, camera,
   swallow logic, particles, screen shake, stubs.
   ========================================================================== */

import * as THREE from 'three';
import { Assets } from './assets.js?v=132';
import { City, PALETTES } from './city.js?v=132';
import { Hole } from './hole.js?v=132';
import { createRival, updateRival, updateRivalStolen } from './rival.js?v=132';
import { buildStreetHazards, updateStreetHazards } from './street-hazards.js?v=132';
import { Levels, TIERS, tierFor, tierIndex } from './levels.js?v=132';
import { UI } from './ui.js?v=132';
import { AudioEngine, vibrate } from './audio.js?v=132';
import { Save } from './save.js?v=132';
import { PowerUps, POWERUPS } from './powerups.js?v=132';

const START_RADIUS = 0.65;
const RECOIL_INPUT = { x: 0, y: 0 };
const CAM_DIR = new THREE.Vector3(0.58, 1.02, 0.84).normalize();

/* -------------------------------------------------------------------------- */
/*  Particles + debris                                                        */
/* -------------------------------------------------------------------------- */

const P_VERT = /* glsl */`
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (220.0 / max(0.1, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;
const P_FRAG = /* glsl */`
  varying vec3 vColor;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.05, d);
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
  }
`;

class Effects {
  constructor(scene) {
    this.scene = scene;
    this.max = 520;
    this.pos = new Float32Array(this.max * 3);
    this.col = new Float32Array(this.max * 3);
    this.size = new Float32Array(this.max);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.lifeMax = new Float32Array(this.max);
    this.cursor = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      vertexShader: P_VERT,
      fragmentShader: P_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    this.debris = [];
    const dGeo = new THREE.BoxGeometry(1, 1, 1);
    this.debrisGeo = dGeo;
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(dGeo, new THREE.MeshStandardMaterial({ color: '#cccccc', roughness: 0.9 }));
      m.visible = false;
      m.castShadow = false;
      scene.add(m);
      this.debris.push({ mesh: m, v: new THREE.Vector3(), r: new THREE.Vector3(), life: 0 });
    }
    this.debrisCursor = 0;
  }

  burst(p, color, count = 14, speed = 5, size = 4, life = 0.6) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      this.pos[idx * 3] = p.x + (Math.random() - 0.5) * 0.4;
      this.pos[idx * 3 + 1] = p.y + Math.random() * 0.3;
      this.pos[idx * 3 + 2] = p.z + (Math.random() - 0.5) * 0.4;
      const a = Math.random() * Math.PI * 2;
      const up = 1.2 + Math.random() * 2.4;
      const sp = speed * (0.4 + Math.random() * 0.9);
      this.vel[idx * 3] = Math.cos(a) * sp;
      this.vel[idx * 3 + 1] = up;
      this.vel[idx * 3 + 2] = Math.sin(a) * sp;
      this.col[idx * 3] = c.r;
      this.col[idx * 3 + 1] = c.g;
      this.col[idx * 3 + 2] = c.b;
      this.size[idx] = size * (0.5 + Math.random());
      this.life[idx] = life * (0.6 + Math.random() * 0.7);
      this.lifeMax[idx] = this.life[idx];
    }
  }

  spawnDebris(p, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const d = this.debris[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % this.debris.length;
      d.mesh.visible = true;
      d.mesh.material.color.set(color);
      const s = 0.25 + Math.random() * 0.7;
      d.mesh.scale.set(s, s * (0.6 + Math.random()), s);
      d.mesh.position.set(p.x + (Math.random() - 0.5) * 2, p.y + Math.random() * 2, p.z + (Math.random() - 0.5) * 2);
      d.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const a = Math.random() * Math.PI * 2;
      d.v.set(Math.cos(a) * (2 + Math.random() * 5), 3 + Math.random() * 5, Math.sin(a) * (2 + Math.random() * 5));
      d.r.set(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3);
      d.life = 1.2 + Math.random() * 0.6;
      d.baseScale = s;
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.lifeMax[i]);
      this.vel[i * 3 + 1] -= 9 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = Math.max(0, this.size[i]) * (0.985);
      this.col[i * 3] *= 0.985;
      this.col[i * 3 + 1] *= 0.985;
      this.col[i * 3 + 2] *= 0.985;
      if (this.life[i] <= 0) this.size[i] = 0;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;

    for (const d of this.debris) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.v.y -= 22 * dt;
      d.mesh.position.addScaledVector(d.v, dt);
      d.mesh.rotation.x += d.r.x * dt;
      d.mesh.rotation.y += d.r.y * dt;
      d.mesh.rotation.z += d.r.z * dt;
      if (d.mesh.position.y < 0.2) { d.mesh.position.y = 0.2; d.v.y *= -0.35; d.v.x *= 0.6; d.v.z *= 0.6; }
      if (d.life <= 0) d.mesh.visible = false;
    }
  }

  clear() {
    for (let i = 0; i < this.max; i++) { this.life[i] = 0; this.size[i] = 0; }
    for (const d of this.debris) { d.life = 0; d.mesh.visible = false; }
    this.geo.attributes.aSize.needsUpdate = true;
  }
}

/* -------------------------------------------------------------------------- */
/*  Game                                                                      */
/* -------------------------------------------------------------------------- */

class Game {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.camera = new THREE.OrthographicCamera(-12, 12, 12, -12, 1, 600);
    this.viewSpan = 18;
    this.camera.position.set(60, 90, 80);
    this.lookTarget = new THREE.Vector3(0, 0, 0);
    this.camera.lookAt(this.lookTarget);

    this.clock = new THREE.Clock();
    this.state = 'loading';
    this.pausedByHide = false;

    this.save = new Save();
    this.assets = new Assets();
    this.levels = new Levels();
    this.ui = new UI();
    this.audio = new AudioEngine();
    this.powerups = new PowerUps();
    this.effects = new Effects(this.scene);

    this.hole = null;
    this.city = null;
    this.level = null;
    this.levelNumber = 1;
    this.isDaily = false;

    this.timeLeft = 60;
    this.score = 0;
    this.coinsEarned = 0;
    this.swallowed = 0;
    this.carsSwallowed = 0;
    this.buildingsSwallowed = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.goalMet = false;
    this.keepEating = false;
    this.tutorialDone = false;
    this.shake = 0;
    this.camKick = 0;
    this.elapsed = 0;
    this.hintShown = false;

    this.input = { x: 0, y: 0 };
    this.keys = new Set();
    this.pointer = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.cameraHomeAngle = 0;
    this.compassArrow = null;

    this.fps = 60;
    this.frames = 0;
    this.fpsTime = 0;

    this._bindEvents();
    this._setupLights();
    this._setupUI();
  }

  // --- setup --------------------------------------------------------------
  _setupLights() {
    this.hemi = new THREE.HemisphereLight('#dff3ff', '#8aa86a', 1.05);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff3d6', 1.45);
    this.sun.position.set(-38, 62, 34);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun);
    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sunTarget);
    this.sun.target = this.sunTarget;

    this.fill = new THREE.DirectionalLight('#cfe4ff', 0.5);
    this.fill.position.set(30, 24, -30);
    this.scene.add(this.fill);
  }

  _setupUI() {
    this.ui.setLang(this.save.settings.lang || 'en');
    this.ui.setSettings(this.save.settings);
    // the toggles are saved, so they have to be applied to the mixer at boot too
    this.audio.setSound(this.save.settings.sound);
    this.audio.setMusic(this.save.settings.music);

    document.getElementById('ui').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (btn) {
        e.preventDefault();
        this.onAction(btn.dataset.act, btn.dataset);
        return;
      }
      const toggle = e.target.closest('[data-toggle]');
      if (toggle) {
        e.preventDefault();
        this.onToggle(toggle.dataset.toggle);
      }
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));

    const canvas = this.canvas;
    // The hole sits this far above the finger so a thumb never covers it.
    const FINGER_LIFT = 58;
    const aim = (cx, cy) => {
      if (!this.hole) return;
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const ndc = new THREE.Vector2(
        ((cx - r.left) / r.width) * 2 - 1,
        -((cy - r.top) / r.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      const ok = this.raycaster.ray.intersectPlane(this.groundPlane, hit);
      if (ok) this.hole.setTarget(hit.x, hit.z);
    };
    const start = (e) => {
      if (this.state !== 'playing') return;
      this.audio.resume();
      const p = e.touches ? e.touches[0] : e;
      this.pointer.active = true;
      this.pointer.id = e.pointerId ?? 'touch';
      this.pointer.ox = p.clientX;
      this.pointer.oy = p.clientY;
      this.pointer.x = p.clientX;
      this.pointer.y = p.clientY;
      aim(p.clientX, p.clientY - FINGER_LIFT);
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
    };
    const move = (e) => {
      if (!this.pointer.active) return;
      const p = e.touches ? e.touches[0] : e;
      this.pointer.x = p.clientX;
      this.pointer.y = p.clientY;
      aim(p.clientX, p.clientY - FINGER_LIFT);
      if (e.cancelable) e.preventDefault();
    };
    const end = () => {
      // the target stays where the finger left it, so the hole eases in and stops
      this.pointer.active = false;
      this.pointer.id = null;
    };

    canvas.addEventListener('pointerdown', start);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    canvas.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);

    window.addEventListener('keydown', (e) => {
      this.audio.resume();
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      this.keys.add(k);
      this.updateKeyboard();
      if (k === 'escape' && this.state === 'playing') this.pause();
      if (k === 'escape' && this.state === 'paused') this.resume();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      this.updateKeyboard();
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.input.x = 0; this.input.y = 0; });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') {
        this.pausedByHide = true;
        this.pause();
      }
    });

    // block page scroll / pull to refresh / double tap zoom
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
    window.addEventListener('contextmenu', (e) => { if (this.state === 'playing') e.preventDefault(); });
  }

  /** A ring drawn over everything at the hole's screen position. Shown whenever
   *  the hole is behind a building or off screen, so it can never be lost. */
  updateMarker(hole) {
    if (!this.markerEl) {
      const el = document.createElement('div');
      el.id = 'hole-marker';
      el.style.cssText = 'position:fixed;left:0;top:0;width:74px;height:74px;margin:-37px 0 0 -37px;'
        + 'pointer-events:none;z-index:40;opacity:0;transition:opacity .12s linear;will-change:transform;';
      el.innerHTML = '<svg viewBox="0 0 74 74" width="74" height="74">'
        + '<circle cx="37" cy="37" r="24" fill="none" stroke="#e9c8ff" stroke-width="3" opacity="0.95"/>'
        + '<circle cx="37" cy="37" r="24" fill="none" stroke="#a855f7" stroke-width="7" opacity="0.35"/>'
        + '<circle cx="37" cy="37" r="7" fill="#a855f7" opacity="0.9"/>'
        + '</svg>';
      document.body.appendChild(el);
      this.markerEl = el;
    }
    const el = this.markerEl;
    if (!this.city || !this.hole || this.state !== 'playing') {
      el.style.opacity = '0';
      return;
    }
    const v = new THREE.Vector3(hole.x, 0.6, hole.z).project(this.camera);
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    const sx = (v.x * 0.5 + 0.5) * w;
    const sy = (-v.y * 0.5 + 0.5) * hgt;
    const pad = 40;
    const off = v.z > 1 || sx < pad || sx > w - pad || sy < pad || sy > hgt - pad;
    const occluded = this.city.objects.some((o) => o.ghost);
    if (!off && !occluded) { el.style.opacity = '0'; return; }
    const cx = Math.max(pad, Math.min(w - pad, sx));
    const cy = Math.max(pad, Math.min(hgt - pad, sy));
    el.style.opacity = '1';
    el.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)';
    const pulse = 1 + Math.sin(performance.now() / 220) * 0.06;
    el.firstChild.style.transform = 'scale(' + pulse.toFixed(3) + ')';
    el.firstChild.style.transformOrigin = '37px 37px';
  }

  /* ---- first-run intro -------------------------------------------------
     Three beats, each one taught by doing rather than by text: drag, eat
     something small, then eat something that needs the size you just gained.
     A ring marks the next target so a first-time player never has to guess
     what the game wants. Skipped entirely once it has been seen. */
  ensureIntroRing() {
    if (this.introRing) return;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd479, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.9, 24), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.26;
    ring.visible = false;
    this.scene.add(ring);
    this.introRing = ring;
  }

  introTarget() {
    const p = this.hole;
    const wantCar = this.intro.step === 2;
    let best = null, bestD = 1e9;
    for (const o of this.city.objects) {
      if (o.state !== 'idle' || o.req > p.radius) continue;
      const isCar = o.category === 'car';
      if (wantCar !== isCar) continue;
      if (!wantCar && o.sizeClass > 1) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bestD) { bestD = d; best = o; }
    }
    return bestD < 28 ? best : null;
  }

  updateIntro(dt) {
    const intro = this.intro;
    if (intro.step === 0) {
      const moved = Math.hypot(this.hole.x - intro.startX, this.hole.z - intro.startZ);
      if (moved > 5) { intro.step = 1; intro.startSwallowed = this.swallowed; this.ui.tutorial(true, 'introEat'); }
    } else if (intro.step === 1) {
      if (this.swallowed - intro.startSwallowed >= 3) { intro.step = 2; this.ui.tutorial(true, 'introCars'); }
    } else if (this.carsSwallowed > 0) {
      this.finishIntro();
    }
    if (!this.intro || !this.introRing) return;
    const t = this.intro.step === 0 ? null : this.introTarget();
    this.introRing.visible = !!t;
    if (t) {
      this.introRing.position.set(t.x, 0.26, t.z);
      this.introRing.scale.setScalar(1 + Math.sin(this.elapsed * 5) * 0.1);
    }
  }

  finishIntro() {
    this.intro = null;
    this.tutorialDone = true;
    if (this.introRing) this.introRing.visible = false;
    this.ui.tutorial(false);
    this.save.data.seenTutorial = true;
    this.save.save();
  }


  /**
   * Android hardware back: one level up instead of dropping him out of the
   * installed app mid-level. A sentinel entry is kept on the history stack so
   * the first back press is ours to handle; when there is nothing to close the
   * sentinel is left consumed and the next press leaves the app, as it should.
   */
  installBackHandler() {
    try { history.pushState({ hcBack: 1 }, ''); } catch (err) { return; }
    window.addEventListener('popstate', () => {
      if (this.goUpOneLevel()) {
        try { history.pushState({ hcBack: 1 }, ''); } catch (err) { /* ignore */ }
      }
    });
  }

  goUpOneLevel() {
    const screen = this.ui.current;
    const MENUS = ['map', 'missions', 'skins', 'upgrades', 'daily', 'achievements', 'settings'];
    if (MENUS.includes(screen)) {
      if (this.state === 'paused') this.ui.show('pause');
      else this.ui.show('home');
      return true;
    }
    if (this.state === 'paused') { this.resume(); return true; }
    if (this.state === 'playing') { this.pause(); return true; }
    if (this.state === 'win' || this.state === 'lose') { this.quitToHome(); return true; }
    return false;
  }

  registerWorker() {
    if (!('serviceWorker' in navigator)) return;
    // A single-file build runs from file:// (or a blob) and has nothing to cache.
    if (location.protocol === 'file:' || location.protocol === 'blob:') return;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }

  updateKeyboard() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x || y) {
      const l = Math.hypot(x, y);
      this.input.x = x / l;
      this.input.y = y / l;
      if (this.hole) this.hole.clearTarget();
    } else if (!this.pointer.active) {
      this.input.x = 0;
      this.input.y = 0;
    }
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(this.quality === 'low' ? 1 : 2, window.devicePixelRatio || 1));
    this.renderer.setSize(w, h, false);
    this.updateFrustum(this.viewSpan || 18);
  }

  updateFrustum(span) {
    this.viewSpan = span;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    // the span always covers the SHORTER screen axis, so landscape is not tighter than portrait
    const hw = aspect >= 1 ? (span * aspect) / 2 : span / 2;
    const hh = hw / Math.max(0.2, aspect);
    this.camera.left = -hw;
    this.camera.right = hw;
    this.camera.top = hh;
    this.camera.bottom = -hh;
    this.camera.updateProjectionMatrix();
  }

  // --- boot ---------------------------------------------------------------
  async boot() {
    if (this.booting) return;
    this.booting = true;
    this.bootFailed = false;
    this.ui.setLoading(0.02);
    this.ui.setLoadTip('Warming up the city...');
    let bootErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await Promise.all([
          this.assets.load((p) => this.ui.setLoading(p * 0.85)),
          this.levels.load()
        ]);
        bootErr = null;
        break;
      } catch (err) {
        bootErr = err;
        this.ui.setLoadTip(attempt < 3 ? 'Reconnecting...' : 'No connection. Tap to try again.');
        await new Promise((r) => setTimeout(r, 600 * attempt));
      }
    }
    if (bootErr) {
      // a dropped request must never leave a dead loading screen
      console.error('[boot] failed to load data', bootErr);
      this.bootFailed = true;
      this.booting = false;
      const screen = document.querySelector('[data-screen="loading"]');
      if (screen && !this.retryBound) {
        this.retryBound = true;
        screen.addEventListener('click', () => { if (this.bootFailed) this.boot(); });
      }
      return;
    }
    this.booting = false;
    this.ui.setLoading(0.95);
    if (this.assets.failedIds.length) {
      console.warn('[boot] models that fell back to primitives:', this.assets.failedIds.join(', '));
    }
    this.applyQuality();
    this.updateFrustum(40);
    this.buildMenuCity();
    this.ui.setLoading(1);
    this.ui.setLang(this.save.settings.lang || 'en');
    this.ui.setHome(this.save);
    this.ui.show('home');
    this.state = 'home';
    this.ui.setLoadTip('Ready!');
    this.clock.start();
    this.renderer.setAnimationLoop(() => this.frame());
    this.ready = true;
    this.registerWorker();
    this.installBackHandler();
  }

  applyQuality(force) {
    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const q = force || this.save.settings.quality || 'auto';
    this.quality = q === 'auto' ? (mobile ? 'low' : 'high') : q;
    const high = this.quality === 'high';
    this.renderer.shadowMap.enabled = high;
    this.renderer.setPixelRatio(Math.min(high ? 2 : 1.5, window.devicePixelRatio || 1));
    if (this.sun) {
      this.sun.castShadow = high;
      this.sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  buildMenuCity() {
    if (this.city) this.city.dispose();
    const level = this.levels.get(1);
    const menuLevel = {
      ...level,
      city: { blocksX: 3, blocksZ: 3, block: 22, road: 8, buildings: 0.6, props: 1.15, parked: 3, traffic: 2, palette: 'day' }
    };
    this.city = new City(this.scene, this.assets);
    this.city.build(menuLevel, mulberry(level.seed || 1011), { low: this.quality === 'low' });
    this.applyPalette(this.city.palette);
    if (this.hole) { this.hole.group.visible = false; }
    this.cameraHomeAngle = 0.6;
  }

  // --- level lifecycle ----------------------------------------------------
  startLevel(n, opts = {}) {
    this.audio.resume();
    this.levelNumber = n;
    this.isDaily = !!opts.daily;
    this.isEndless = !!opts.endless;
    if (this.isEndless) {
      this.endlessWave = opts.wave || 1;
      // endless borrows the generator, ramped by the wave instead of the level
      this.level = this.levels.generate(10 + this.endlessWave * 2);
      this.level.goal = { type: 'endless', count: 0, icon: 'star', label: this.ui.t('score') };
    } else {
      this.endlessWave = 0;
      this.level = this.isDaily ? this.levels.daily(this.save.todayKey()) : this.levels.get(n);
    }

    if (this.city) this.city.dispose();
    this.effects.clear();
    this.city = new City(this.scene, this.assets);
    this.city.build(this.level, mulberry(this.level.seed || n * 977), { low: this.quality === 'low' });
    this.hardMode = this.save.settings.difficulty === 'hard' && !this.isEndless && !this.isDaily;
    this.city.rival = !this.isDaily && !this.isEndless && (this.level.hazards?.rival || this.hardMode) ? createRival(this.city) : null;
    // an oil slick on a canal reads as a second hole in the water, so the canal
    // town gets the clock instead of the slick
    const canalSafe = (id) => (id === 'slick' && this.city.district === 'canal') ? 'clock' : id;
    this.city.streetHazards = !this.isDaily && !this.isEndless
      ? buildStreetHazards(this.city, canalSafe(this.level.hazards?.street), canalSafe(this.level.hazards?.street2))
      : [];
    this.hazardSlowUntil = 0;
    this.hazardClockUntil = 0;
    this.hazardSlick = false;
    this.goalMet = false;
    this.landmarkEaten = false;
    this.blocksEaten = new Set();
    this.blocksTotal = this.city ? this.city.blockX.length * this.city.blockZ.length : 0;
    this.rivalRecoil = 0;
    // Hard is a race, not a timer: the rival is trying to finish the level too.
    this.rivalGoal = this.hardMode && this.city.rival ? Math.max(6, Math.ceil(this.goalTotal() * 0.7)) : 0;
    this.rivalWarned = false;
    this.rivalNoticeUntil = 0;

    this.applyPalette(this.city.palette);
    this.clampGoalToCity();
    // a level that counts cars keeps its traffic flowing, so the counter can
    // always be finished instead of stalling on an empty map
    this.city.trafficRespawn = this.level.goal.type === 'cars';

    if (!this.hole) this.hole = new Hole(this.scene, this.save.skin());
    this.hole.setSkin(this.save.skin());
    this.hole.group.visible = true;

    const startR = START_RADIUS + this.save.upgradeValue('startSize');
    const sp = this.city.startPoint || { x: this.city.layout.blockX[0], z: this.city.layout.blockZ[0] };
    const sx = sp.x;
    const sz = sp.z;
    this.hole.reset(sx, sz, startR);
    // the size-up cue tracks the tier the level actually starts at, so the first
    // frame of a level never fires it
    this._tierIdx = tierIndex(this.hole.radius);
    this._lastTick = undefined;
    this.city.onBarrierHit = () => {
      this.shake = Math.max(this.shake, 0.4);
      this.audio.click();
      vibrate(35, this.save.settings.vibration);
    };
    this.city.onBarrierSmash = (b) => {
      this.score += b.points;
      this.ui.floatAt('+' + b.points, window.innerWidth / 2, window.innerHeight * 0.46, 'gold');
      this.audio.zap();
    };
    this.barrierCount = this.city.buildBarriers(this.hole, (this.level.hazards && this.level.hazards.barricades) || 8);

    // Difficulty is the player's own dial: it stretches or squeezes the clock, and
    // nothing else, so the level he liked is still the level he liked.
    const DIFF_TIME = { easy: 1.18, normal: 1, hard: 0.9 };
    const diffMul = DIFF_TIME[this.save.settings.difficulty] || 1;
    this.timeLeft = this.isEndless ? 0 : Math.round(((this.level.time || 70) + this.save.upgradeValue('extraTime')) * diffMul);
    // The goal scales with the chosen difficulty, and only the goal: the level, the
    // map and the hazards stay exactly as they were tuned. Normal is the reference
    // point at 1.0; Easy asks for less, Hard for more, and each was measured.
    const DIFF_GOAL = { easy: 0.9, normal: 1.03, hard: 1.0 };
    const goalMul = DIFF_GOAL[this.save.settings.difficulty] || 1;
    // Place goals carry a target measured per level, so the difficulty multiplier
    // must not touch them: a block goal of 17 is 17, not 18.
    const scaled = ['objects', 'cars', 'building', 'points'];
    if (this.level.goal && scaled.includes(this.level.goal.type) && typeof this.level.goal.count === 'number') {
      this.level.goal.count = Math.max(1, Math.ceil(this.level.goal.count * goalMul));
    }
    this.levelTime = this.timeLeft;
    this.score = 0;
    this.coinsEarned = 0;
    this.swallowed = 0;
    this.carsSwallowed = 0;
    this.buildingsSwallowed = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.goalMet = false;
    this.keepEating = false;
    this.winPaid = false;
    this.shake = 0;
    this.elapsed = 0;
    this.hintShown = false;
    this.winTimer = 0;
    this.hits = 0;
    this.hitGrace = 0;
    this.shieldUsed = false; // Second Wind is one free hit PER LEVEL
    this.policeSpawned = false;
    this.finalPushShown = false;
    this.bounty = null;
    this.bountyDone = false;
    this.finale = null;
    this.buildingBase = 0;
    this.ensureCompass(); // the last-15-seconds beacon reuses this mesh
    this.comboWindow = 2.5 + this.save.upgradeValue('combo');
    this.hudTimer = 0;
    this.waveTotal = this.isEndless ? this.city.objects.length : 0;
    this.waveTimer = 0;
    this.powerups.resetForLevel(this.level.powerups || []);
    // a power-up the player has never had is worth one line of teaching
    const seen = this.save.data.seenPowerups || (this.save.data.seenPowerups = []);
    const fresh = (this.level.powerups || []).filter((id) => !seen.includes(id));
    this.freshPowerups = new Set(fresh);
    if (fresh.length) {
      this.save.data.seenPowerups = [...seen, ...fresh];
      this.save.save();
      const first = fresh[0];
      setTimeout(() => {
        if (this.state !== 'playing') return;
        const def = POWERUPS[first];
        const name = this.ui.name('powerup', first, def.name);
        const help = this.ui.name('powerupHelp', first, def.desc);
        this.ui.toast(`${this.ui.t('newPowerup')} ${name} · ${help}`, 3400);
        // late enough that the arrival line has been read before it is replaced
      }, 2600);
    }
    this.powerupActive = {};
    this.tutorialDone = this.save.data.seenTutorial || !this.level.tutorial;
    this.rewardDoubled = false;
    this.intro = this.tutorialDone ? null : { step: 0, startSwallowed: 0, startX: this.hole.x, startZ: this.hole.z };
    this.ui.tutorial(!this.tutorialDone, 'dragToMove');
    if (this.intro) this.ensureIntroRing();
    else if (this.introRing) this.introRing.visible = false;

    this.ui.clearFx();
    this.ui.show('hud');
    // the place announces itself as the level opens
    const placeKey = `place_${this.level.district || 'suburb'}`;
    this.ui.toast(`${this.ui.t(placeKey)} · ${this.ui.t(`placeSub_${this.level.district || 'suburb'}`)}`, 2200);
    this.updateHUD(true);
    this.refreshPowerups(true);
    this.state = 'playing';
    this.trackEvent('level_start', { level: this.isDaily ? 'daily' : n });
    if (this.isDaily && this.level.modifier) this.ui.toast(this.ui.t('daily') + ': ' + this.ui.name('daily', this.level.modifier.id, this.level.modifier.name));
    this.camera.position.copy(this.cameraPositionFor(this.hole.x, this.hole.z, startR));
    this.lookTarget.set(this.hole.x, 0, this.hole.z);
  }

  /**
   * No level may ask for more of a thing than the city actually holds. Levels 8
   * and 20 used to ask for 14 of 15 and 34 of 41 towers, and generated object
   * goals asked for 86-89% of every object in the map - walls, not difficulty.
   * The cap is measured against the city that was just built, so hand-tuned and
   * generated levels are treated the same way.
   */
  clampGoalToCity() {
    const g = this.level && this.level.goal;
    if (!g || !this.city) return;
    const objs = this.city.objects;
    if (typeof g.share === 'number' && g.share > 0) {
      // generated levels: the count is a share of what this city actually holds
      const denom = g.type === 'cars'
        ? objs.filter((o) => o.category === 'car').length
        : g.type === 'building'
          ? objs.filter((o) => o.sizeClass === 5).length
          : objs.length;
      g.count = Math.max(1, Math.round(denom * g.share));
      return;
    }
    if (g.type === 'cars') {
      const have = objs.filter((o) => o.category === 'car').length;
      g.count = Math.max(1, Math.min(g.count, Math.floor(have * 0.7)));
    } else if (g.type === 'building') {
      const have = objs.filter((o) => o.sizeClass === 5).length;
      g.count = Math.max(1, Math.min(g.count, Math.floor(have * 0.65)));
    } else if (g.type === 'objects') {
      g.count = Math.max(1, Math.min(g.count, Math.floor(objs.length * 0.7)));
    } else if (g.type === 'points') {
      const raw = objs.reduce((a, o) => a + (o.points || 0), 0);
      g.count = Math.max(100, Math.min(g.count, Math.round((raw * 0.55) / 50) * 50));
    }
  }

  applyPalette(p) {
    this.palette = p;
    // the sky is a CSS gradient behind a transparent canvas: no extra draw calls
    document.documentElement.style.setProperty('--sky', p.sky);
    document.documentElement.style.setProperty('--sky-top', p.skyTop || p.sky);
    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
    this.hemi.intensity = p.hemi;
    this.sun.color.set(p.sunColor);
    this.sun.intensity = p.sun;
    this.fill.intensity = 0.25 + p.ambient * 0.2;
  }

  cameraPositionFor(x, z, r) {
    return new THREE.Vector3(x, 0, z).addScaledVector(CAM_DIR, 140);
  }

  spanFor(r) {
    return Math.min(84, 11.5 + r * 4.4);
  }

  // --- frame --------------------------------------------------------------
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.frames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.frames / this.fpsTime);
      this.frames = 0;
      this.fpsTime = 0;
      this.noteFrameStats(this.fps);
    }

    if (this.state === 'playing') this.update(dt);
    else if (this.state === 'home') this.updateHome(dt);
    else if (this.state === 'paused' || this.state === 'win' || this.state === 'lose') {
      if (this.city) this.city.update(dt * 0.25, this.hole);
      this.updateCamera(dt, true);
      this.effects.update(dt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * A phone we have never seen may not hold the smooth preset it was given.
   * If play stays slow for a few seconds, drop the shadows and the pixel ratio
   * once, tell the player, and never fight them about it again: this only ever
   * moves down, and only when the graphics setting is still on Auto.
   */
  noteFrameStats(fps) {
    if (this.state !== 'playing' || this.quality === 'low') { this.slowWindows = 0; return; }
    if ((this.save.settings.quality || 'auto') !== 'auto') { this.slowWindows = 0; return; }
    if (this.levelTime - this.timeLeft < 2) return;      // ignore the first seconds of a level
    if (fps >= 42) { this.slowWindows = 0; return; }
    this.slowWindows = (this.slowWindows || 0) + 1;
    if (this.slowWindows < 6) return;                    // three seconds of slow frames
    this.slowWindows = 0;
    this.qualityDropped = true;
    this.applyQuality('low');
    this.ui.toast(this.ui.t('qualityDropped'), 2600);
  }

  updateHome(dt) {
    this.cameraHomeAngle += dt * 0.08;
    const dist = 130;
    const dir = new THREE.Vector3(Math.cos(this.cameraHomeAngle) * 0.55, 1.0, Math.sin(this.cameraHomeAngle) * 0.8).normalize();
    const desired = new THREE.Vector3(0, 0, 0).addScaledVector(dir, dist);
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 1.6));
    this.lookTarget.lerp(new THREE.Vector3(0, 0, 0), 1 - Math.exp(-dt * 2));
    this.camera.lookAt(this.lookTarget);
    if (Math.abs(this.viewSpan - 40) > 0.01) this.updateFrustum(40);
    if (this.city) this.city.update(dt, null);
    this.effects.update(dt);
    this.updateSun();
  }

  update(dt) {
    this.elapsed += dt;
    const hole = this.hole;
    const city = this.city;

    // Move Speed is a paid upgrade, so it has to reach the movement code:
    // the power-up multiplier and the permanent one stack here.
    const slowed = this.elapsed < this.hazardSlowUntil;
    const moveMul = this.powerups.speedMul * (1 + this.save.upgradeValue('speed')) * (slowed ? .54 : 1);
    hole.speedMul = moveMul;
    const recoiling = this.rivalRecoil > 0;
    if (recoiling) {
      this.rivalRecoil = Math.max(0, this.rivalRecoil - dt);
      hole.clearTarget();
    }
    this.hazardSlick = false;
    if (city.streetHazards.length) updateStreetHazards(this, dt);
    hole.update(dt, recoiling ? RECOIL_INPUT : this.input, city.bounds, {
      speedMul: moveMul,
      grip: this.hazardSlick ? 0.24 : 1,
      energyBoost: this.combo > 2 ? 0.15 : 0
    });

    city.update(dt, hole);
    city.setHoleCarve(hole.x, hole.z, hole.radius * 0.995);
    city.blockHole(hole);
    city.updateBarriers(dt);
    city.updateOcclusion(this.camera, hole);
    this.updateMarker(hole);
    this.updateBounty(dt);

    // police arrive once the hole is worth chasing, and you can eat them later
    if (this.levelNumber >= 2 || this.isDaily || this.isEndless) {
      // police arrive one at a time as the hole grows, never a swarm at small size
      const maxP = this.isEndless
        ? Math.min(4, 1 + Math.floor(this.endlessWave / 3))
        : ((this.level.hazards && this.level.hazards.police) || 2);
      // endless wave 1 is a clean warm-up: the police start with wave 2
      const armed = !this.isEndless || this.endlessWave >= 2;
      const want = !armed ? 0
        : hole.radius >= 5.5 ? maxP
          : hole.radius >= 3.6 ? Math.min(maxP, this.isEndless ? 1 : 2)
            : hole.radius >= 2.6 && !this.isEndless ? 1 : 0;
      // in endless they are replaced when eaten, and they keep getting quicker
      const alive = this.isEndless ? city.police.filter((p) => p.state === 'idle').length : city.police.length;
      const speed = this.isEndless ? 7.2 + this.endlessWave * 0.3 : 7.2;
      if (alive < want) {
        const n = city.spawnPolice(want - alive, hole, speed);
        if (n && !this.policeSpawned) {
          this.policeSpawned = true;
          if (this.elapsed >= this.rivalNoticeUntil) this.ui.toast(this.ui.t('police'));
          this.audio.zap();
          vibrate(60, this.save.settings.vibration);
        }
      }
    }
    if (this.policeSpawned) {
      city.updatePolice(dt, hole);
      this.checkPolice();
    }
    this.powerups.update(dt);

    // timer
    if (!this.isEndless && !this.powerups.frozen) this.timeLeft -= dt * (this.elapsed < this.hazardClockUntil ? 2 : 1);
    if (!this.isEndless && this.timeLeft <= 0 && !this.goalMet) {
      this.timeLeft = 0;
      this.lose();
      return;
    }
    if (!this.isEndless && this.timeLeft <= 0 && this.goalMet) {
      this.timeLeft = 0;
      this.win();
      return;
    }
    if (this.isEndless) this.checkWave(dt);

    // Last 15 seconds and the goal is still short: say so once and keep a gold
    // beacon over the hole pointing at the nearest thing that closes the gap.
    // the last ten seconds tick, once a second, so the clock is heard and not only seen
    if (!this.isEndless && !this.goalMet && this.timeLeft <= 10 && this.timeLeft > 0) {
      const whole = Math.ceil(this.timeLeft);
      if (this._lastTick !== whole) {
        this._lastTick = whole;
        this.audio.tick(whole);
      }
    } else if (this._lastTick !== undefined && (this.timeLeft > 10 || this.goalMet)) {
      this._lastTick = undefined;
    }

    const finalPush = !this.isEndless && !this.goalMet && (this.timeLeft <= 15 || !!this.finale);
    if (finalPush && !this.finalPushShown) {
      this.finalPushShown = true;
      this.ui.toast(this.ui.t('finalPush'));
      this.audio.zap();
      vibrate(40, this.save.settings.vibration);
    }
    if (finalPush !== this.finalPushOn) {
      this.finalPushOn = finalPush;
      this.ui.setFinalPush(finalPush);
    }

    // combo drain
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.combo = 0; this.comboTimer = 0; }
    }

    this.checkSwallows(dt);
    if (city.rival) {
      updateRival(this, city.rival, dt);
      if (this.rivalGoal && city.rival.state === 'idle') {
        const done = city.rival.stolen || 0;
        if (!this.rivalWarned && done >= this.rivalGoal * 0.7) {
          this.rivalWarned = true;
          this.ui.toast(this.ui.t('rivalClosing'), 2200);
          this.audio.chime();
        }
        if (done >= this.rivalGoal) { this.rivalWins(); return; }
      }
    }
    this.updateSwallows(dt);
    this.updateCompass(dt);

    if (this.winTimer > 0) {
      this.winTimer -= dt;
      if (this.winTimer <= 0) {
        this.winTimer = city.rival?.state === 'swallow' ? dt : 0;
        if (!this.winTimer) this.win();
      }
    }
    this.updateCamera(dt);
    this.effects.update(dt);

    if (this.intro) this.updateIntro(dt);

    this.hudTimer = (this.hudTimer || 0) + dt;
    if (this.hudTimer >= 0.1) { this.hudTimer = 0; this.updateHUD(); }

    // mission progress is throttled to storage: at most one write every 2 s
    if (this.save.dirty) {
      this.missionSaveTimer = (this.missionSaveTimer || 0) + dt;
      if (this.missionSaveTimer >= 2) { this.missionSaveTimer = 0; this.save.save(); }
    } else {
      this.missionSaveTimer = 0;
    }
    this.updateSun();

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.6);
    if (this.hitGrace > 0) this.hitGrace = Math.max(0, this.hitGrace - dt);
  }

  /** The rival's progress on Hard, under the player's own goal bar. */
  updateRivalBar() {
    const wrap = document.getElementById('rival-bar');
    const fill = document.getElementById('rival-fill');
    if (!wrap || !fill) return;
    if (!this.rivalGoal || !this.city || !this.city.rival || this.state === 'home') {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    const done = this.city.rival.stolen || 0;
    const pct = Math.max(0, Math.min(100, (done / this.rivalGoal) * 100));
    fill.style.width = pct.toFixed(1) + '%';
  }

  updateSun() {
    if (!this.hole) return;
    const x = this.hole.x;
    const z = this.hole.z;
    this.sun.position.set(x - 38, 62, z + 34);
    this.sunTarget.position.set(x, 0, z);
    this.sunTarget.updateMatrixWorld();
  }

  updateCamera(dt, still = false) {
    if (!this.hole) return;
    const target = new THREE.Vector3(this.hole.x, 0, this.hole.z);
    let desired = this.cameraPositionFor(this.hole.x, this.hole.z, this.hole.radius);
    if (this.camKick > 0.01) {
      // a short dolly-in on a big swallow, then back out
      desired = desired.addScaledVector(CAM_DIR, -this.camKick);
      this.camKick *= Math.exp(-dt * 7.5);
    } else this.camKick = 0;
    const k = 1 - Math.exp(-dt * 4.2);
    this.camera.position.lerp(desired, still ? k * 0.4 : k);
    this.lookTarget.lerp(target, 1 - Math.exp(-dt * 5.5));
    this.camera.lookAt(this.lookTarget);
    const span = this.spanFor(this.hole.radius);
    if (Math.abs(span - this.viewSpan) > 0.01) this.updateFrustum(span);

    if (this.shake > 0.001) {
      const s = this.shake * 0.45;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
    }
  }

  // --- swallowing ---------------------------------------------------------
  checkSwallows(dt) {
    const hole = this.hole;
    const magnetR = hole.radius * (2.3 + this.save.upgradeValue('magnet')) * this.powerups.magnetMul;
    for (const o of this.city.objects) {
      if (o.state !== 'idle' || o.category === 'rival') continue;
      const dx = o.x - hole.x;
      const dz = o.z - hole.z;
      const d = Math.hypot(dx, dz);
      const canEat = o.req <= hole.radius * (1 + this.save.upgradeValue('reach'));

      if (canEat) {
        if (d < hole.radius * 0.94) {
          this.swallow(o);
          continue;
        }
        // magnet pull for loose objects
        if (d < magnetR && o.sizeClass <= 3) {
          const pull = (1 - d / magnetR) * (o.sizeClass <= 1 ? 7 : 3.2) * dt;
          o.x -= (dx / (d || 1)) * pull;
          o.z -= (dz / (d || 1)) * pull;
          o.group.position.x = o.x;
          o.group.position.z = o.z;
        }
      } else if (d < hole.radius + o.radius * 0.75) {
        o.wobble = 1;
        if (o.hintCooldown <= 0 && !this.hintShown && this.elapsed < 25 && this.elapsed >= this.rivalNoticeUntil) {
          o.hintCooldown = 2.5;
          this.hintShown = true;
          this.ui.toast(this.ui.t('growFirst'));
          setTimeout(() => { this.hintShown = false; }, 2600);
        }
      }
    }
  }

  // --- golden van ---------------------------------------------------------
  /**
   * Once a level, a gold delivery van drives down the road nearest the player and
   * is on the map for a few seconds. It pays four times a car and a pocket of
   * coins, so it is worth leaving the safe route for. Everything else in a level
   * is a hazard or a chore; this is the one thing that is simply good news.
   */
  updateBounty(dt) {
    if (this.state !== 'playing') return;
    if (!this.bounty) {
      if (this.bountyDone || this.elapsed < 8 || this.elapsed > 24) return;
      this.spawnBounty();
      return;
    }
    const b = this.bounty;
    if (b.state !== 'idle') { this.clearBounty(); return; }
    b.age = (b.age || 0) + dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.group.position.set(b.x, b.baseY, b.z);
    if (b.halo) {
      b.halo.position.set(b.x, 0.24, b.z);
      b.halo.material.opacity = 0.34 + Math.sin(b.age * 6) * 0.16;
      b.halo.scale.setScalar(1 + Math.sin(b.age * 3.4) * 0.07);
    }
    const bd = this.city.bounds;
    const out = b.x < bd.minX - 3 || b.x > bd.maxX + 3 || b.z < bd.minZ - 3 || b.z > bd.maxZ + 3;
    if (out || b.age > 15) this.clearBounty();
  }

  spawnBounty() {
    const city = this.city;
    const hole = this.hole;
    this.bountyDone = true;
    if (this.levelNumber <= 1 && !this.isEndless) return;
    const entry = city.assets.get('delivery') || city.assets.get('truck') || city.assets.get('car_van');
    if (!entry || !city.layout) return;
    const { roadX, roadZ, R } = city.layout;
    let vertical = true, line = null, best = Infinity;
    for (const x of roadX) {
      const d = Math.abs(x - hole.x);
      if (d < best) { best = d; vertical = true; line = x; }
    }
    for (const z of roadZ) {
      const d = Math.abs(z - hole.z);
      if (d < best) { best = d; vertical = false; line = z; }
    }
    if (line === null) return;
    const o = city.addObject(entry, 0, 0, 0, { y: 0.11 });
    if (!o) return;

    // gold paint, so it reads as treasure from across the map
    const gold = new THREE.Color('#ffc72e');
    o.group.traverse((n) => {
      if (!n.isMesh) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      const cloned = mats.map((m) => {
        const c = m.clone();
        if (c.map) c.map = null;
        if (c.color) c.color.copy(gold);
        if (c.emissive) c.emissive = gold.clone().multiplyScalar(0.4);
        if (c.metalness !== undefined) c.metalness = 0.65;
        if (c.roughness !== undefined) c.roughness = 0.32;
        city.disposables.add(c);
        return c;
      });
      n.material = Array.isArray(n.material) ? cloned : cloned[0];
    });

    const dir = Math.random() < 0.5 ? 1 : -1;
    const lane = R / 4;
    const side = Math.random() < 0.5 ? 1 : -1;
    const speed = 7.4;
    o.x = vertical ? line + lane * side : hole.x - dir * 34;
    o.z = vertical ? hole.z - dir * 34 : line + lane * side;
    o.vx = vertical ? 0 : dir * speed;
    o.vz = vertical ? dir * speed : 0;
    o.group.position.set(o.x, o.baseY, o.z);
    o.group.rotation.y = vertical ? (dir > 0 ? Math.PI : 0) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    o.bounty = true;
    o.age = 0;
    o.req = Math.min(o.req, 1.6);
    o.points = Math.max(140, Math.round((o.points || 20) * 4));
    o.coins = 15;

    const ringGeo = new THREE.RingGeometry(2.1, 3.0, 30);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffd54a', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false
    });
    city.disposables.add(ringGeo);
    city.disposables.add(ringMat);
    const halo = new THREE.Mesh(ringGeo, ringMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(o.x, 0.24, o.z);
    city.group.add(halo);
    o.halo = halo;

    this.bounty = o;
    this.ui.toast(this.ui.t('bountySpawn'), 2200);
    this.audio.chime();
  }

  clearBounty() {
    const b = this.bounty;
    this.bounty = null;
    this.bountyDone = true;
    if (!b) return;
    if (b.halo) { b.halo.visible = false; if (b.halo.parent) b.halo.parent.remove(b.halo); b.halo = null; }
    if (b.state === 'idle') { b.state = 'gone'; b.group.visible = false; }
  }

  checkPolice() {
    for (const p of this.city.police) {
      if (p.state !== 'idle') continue;
      const d = Math.hypot(p.x - this.hole.x, p.z - this.hole.z);
      if (d > this.hole.radius * 0.95 + p.radius * 0.55) continue;
      // in endless the cruisers are never on the menu: they are the pressure
      if (!this.isEndless && this.hole.radius >= 4.2) {
        this.swallow(p);
        this.ui.toast(this.ui.t('policeCar'));
      } else if (p.hitCooldown <= 0) {
        this.policeHit(p);
      }
    }
  }

  policeHit(p) {
    // one hit at a time: two cruisers reaching the hole on the same frame used to
    // take two lives before the player could react
    if (this.hitGrace > 0) return;
    this.hitGrace = this.isEndless ? 1.3 : 1.0;
    p.hitCooldown = this.isEndless ? 6 : 3.2;
    if (this.isEndless) {
      // no clock to punish in endless, so the police take your size instead
      const dx0 = this.hole.x - p.x;
      const dz0 = this.hole.z - p.z;
      const d0 = Math.hypot(dx0, dz0) || 1;
      this.hole.pos.x += (dx0 / d0) * 2.4;
      this.hole.pos.y += (dz0 / d0) * 2.4;
      this.hole.vel.set((dx0 / d0) * 8, (dz0 / d0) * 8);
      // the bite grows with the wave: early waves stay friendly, and a run that
      // reaches wave ten is losing twice as much size per hit as one at wave three
      const bite = Math.min(0.09, 0.04 + Math.max(0, this.endlessWave - 3) * 0.007);
      this.hole.setRadius(Math.max(START_RADIUS, this.hole.radius * (1 - bite)), true);
      // the cruiser backs off after a hit, so one car can never glue itself to
      // the hole and end a run in eight straight seconds
      const bx = Math.max(this.city.bounds.minX + 3, Math.min(this.city.bounds.maxX - 3, p.x - (dx0 / d0) * 34));
      const bz = Math.max(this.city.bounds.minZ + 3, Math.min(this.city.bounds.maxZ - 3, p.z - (dz0 / d0) * 34));
      p.x = bx; p.z = bz;
      p.group.position.set(bx, 0.11, bz);
      this.hits = (this.hits || 0) + 1;
      this.shake = 1.2;
      this.audio.zap();
      vibrate(120, this.save.settings.vibration);
      this.ui.floatAt('-7%', window.innerWidth / 2, window.innerHeight * 0.42, 'gold big');
      if (this.hits >= 8) this.busted();
      else this.ui.toast(this.ui.t('police') + ' ' + this.hits + '/8');
      return;
    }
    if (this.save.upgradeLevel('shield') > 0 && !this.shieldUsed) {
      this.shieldUsed = true;
      this.hole.setRadius(this.hole.targetRadius, false);
      this.shake = 0.5;
      this.ui.toast(this.ui.t('secondWind'));
      this.audio.powerup();
      vibrate(60, this.save.settings.vibration);
      return;
    }
    const dx = this.hole.x - p.x;
    const dz = this.hole.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    this.hole.pos.x += (dx / d) * 2.8;
    this.hole.pos.y += (dz / d) * 2.8;
    this.hole.vel.set((dx / d) * 9, (dz / d) * 9);
    this.timeLeft = Math.max(0, this.timeLeft - 2);
    // On Hard the police end the run in three hits, not one: a single unlucky
    // touch was killing runs before the player had learned where the cruisers are.
    if (this.hardMode) {
      this.hits = (this.hits || 0) + 1;
      this.timeLeft = Math.max(0, this.timeLeft - 3);
      this.hole.setRadius(Math.max(START_RADIUS, this.hole.targetRadius * 0.88), true);
      if (this.hits >= 3) { this.busted(); return; }
      this.ui.toast(this.ui.t('police') + ' ' + this.hits + '/3', 1800);
      return;
    }
    // a hit has to cost growth as well as seconds, or the police are only a nuisance
    this.hole.setRadius(Math.max(START_RADIUS, this.hole.targetRadius * 0.94), true);
    this.hits = (this.hits || 0) + 1;
    this.shake = 1.3;
    this.audio.zap();
    vibrate(120, this.save.settings.vibration);
    this.ui.floatAt('−2' + this.ui.t('secondsShort'), window.innerWidth / 2, window.innerHeight * 0.42, 'gold big');
    if (this.hits >= 4) this.busted();
    else this.ui.toast(this.ui.t('police') + ' ' + this.hits + '/4');
  }

  rivalWins() {
    if (this.state !== 'playing') return;
    this.state = 'lose';
    this.save.save();
    this.ui.showLose({
      progress: this.goalValue(), total: this.goalTotal(), revive: 0,
      coins: this.save.data.coins, goal: this.level && this.level.goal,
      reason: 'rival'
    });
  }

  busted() {
    if (this.state !== 'playing') return;
    if (this.isEndless) { this.endlessSummary(); return; }
    this.state = 'lose';
    this.save.save();
    this.audio.lose();
    this.trackEvent('level_lose', { level: this.isDaily ? 'daily' : this.levelNumber, reason: 'busted' });
    this.ui.showLose({ progress: this.goalValue(), total: this.goalTotal(), title: 'BUSTED', revive: REVIVE_COST, coins: this.save.data.coins });
  }

  /** Daily missions: one swallow feeds every mission it counts toward. */
  bumpMissions(o) {
    const done = [];
    done.push(...this.save.bumpMission('swallow', 1));
    if (o && o.category === 'car') done.push(...this.save.bumpMission('cars', 1));
    if (o && o.sizeClass === 5) done.push(...this.save.bumpMission('towers', 1));
    if (this.combo > 1) done.push(...this.save.bumpMission('combo', this.combo));
    if (done.length) this.onMissionsDone(done);
  }

  /** Pays out anything newly earned, and says so without leaving the game. */
  checkAchievements() {
    const fresh = this.save.checkAchievements();
    if (!fresh.length) return;
    for (const a of fresh) {
      this.ui.floatAt(this.ui.t('achievement') + ' ' + this.ui.pair('trophy', a.id, a.name, a.desc)[0], window.innerWidth / 2, window.innerHeight * 0.3, 'gold big');
    }
    this.audio.chime();
    vibrate([20, 40, 20], this.save.settings.vibration);
    this.ui.toast(this.ui.t('achievement') + ': ' + this.ui.pair('trophy', fresh[0].id, fresh[0].name, fresh[0].desc)[0] + ' +' + fresh[0].reward, 2600);
    this.ui.setHome(this.save);
  }

  onMissionsDone(list) {
    for (const m of list) {
      this.ui.floatAt('◉ +' + m.reward, window.innerWidth / 2, window.innerHeight * 0.34, 'gold big');
    }
    this.audio.chime();
    vibrate(30, this.save.settings.vibration);
    this.ui.toast(this.ui.t('missions') + ' ' + this.save.missionsDone() + '/' + this.save.missions.length);
    this.ui.setHome(this.save);
  }

  comboMultiplier() {
    if (this.combo >= 12) return 10;
    if (this.combo >= 8) return 5;
    if (this.combo >= 5) return 3;
    if (this.combo >= 3) return 2;
    return 1;
  }

  rivalImpact(o, lost) {
    this.shake = Math.max(this.shake, .82);
    const world = new THREE.Vector3(this.hole.x, 1.1, this.hole.z);
    const at = this.project(world);
    if (lost && at) this.ui.floatAt('\u2066−' + lost + '%\u2069', at.x, at.y - 22, 'danger big');
    this.effects.burst(new THREE.Vector3(o.x, .73, o.z), '#f52d9f', 14, 6.6, 4.4, .48);
    this.rivalNoticeUntil = this.elapsed + 1.6;
    this.ui.toast(this.ui.t(lost ? 'rivalHit' : 'rivalRepel'), 1600);
    this.audio.zap();
    vibrate([45, 30, 55], this.save.settings.vibration);
  }

  swallow(o, silent = false) {
    const rival = o.category === 'rival';
    if (o.state !== 'idle' || (rival && this.hole.radius < o.req)) return;
    o.state = 'swallow';
    o.t = 0;
    o.startX = o.x;
    o.startZ = o.z;
    o.startY = o.group.position.y;
    o.swirl = Math.random() * Math.PI * 2;
    o.dur = rival ? 1.2 : o.sizeClass >= 5 ? 1.5 : o.sizeClass >= 4 ? 0.75 : 0.45;
    if (rival) { o.warning.visible = false; o.shock.visible = false; }
    o.debrisDone = false;

    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = this.comboWindow;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const mult = this.comboMultiplier();
    const points = Math.round(o.points * mult);
    this.score += points;
    const coins = Math.max(1, Math.round(o.coins * (1 + (mult - 1) * 0.35)));
    this.coinsEarned += coins;
    this.swallowed++;
    if (o.category === 'car') this.carsSwallowed++;
    if (o.sizeClass === 5) this.buildingsSwallowed++;
    this.bumpMissions(o);
    this.save.noteTotals({ buildings: o && o.sizeClass === 5 ? 1 : 0, combo: this.combo });
    this.checkAchievements();

    this.hole.grow(o.weight);

    const wp = new THREE.Vector3(o.x, 1.2 + o.radius * 0.3, o.z);
    const scr = this.project(wp);
    if (scr) {
      this.ui.floatAt(`+${points}`, scr.x, scr.y, mult > 1 ? 'gold' : '');
      if (mult > 1 && this.combo === 3) {
        this.ui.floatAt(this.ui.comboLabel(mult), scr.x, scr.y - 34, 'purple big');
      } else if (mult > 1 && this.combo % 3 === 0) {
        this.ui.floatAt(`×${mult}`, scr.x + 40, scr.y - 18, 'purple');
      }
    }

    const color = o.sizeClass >= 5 ? '#ffd54a' : o.sizeClass >= 3 ? '#c4b5fd' : '#e9c8ff';
    this.effects.burst(wp, color, o.sizeClass >= 4 ? 34 : 16, o.sizeClass >= 4 ? 9 : 5.5, o.sizeClass >= 4 ? 9 : 5, 0.75);
    this.effects.burst(new THREE.Vector3(this.hole.x, 0.6, this.hole.z), '#c084fc', 10, 4, 6, 0.5);

    if (rival) {
      this.effects.burst(wp, '#ffce65', 28, 7.1, 7.2, .94);
      this.shake = Math.max(this.shake, .42);
      this.audio.gulp(4); this.audio.chime();
      this.rivalNoticeUntil = this.elapsed + 1.9;
      this.ui.toast(this.ui.t('rivalDefeated'), 1900);
      vibrate([20, 30, 65], this.save.settings.vibration);
    } else if (o.sizeClass >= 5) {
      if (o.isLandmark) this.audio.landmark(); else this.audio.rumble();
      this.shake = Math.max(this.shake, 1);
      this.hole.thump(0.14);
      this.camKick = 4.2;
      if (o.isLandmark) {
        // the landmark is the payoff of a place: say its name, pay it big, shake harder
        this.shake = 1.4;
        this.camKick = 6.0;
        this.effects.burst(new THREE.Vector3(o.x, 3.0, o.z), '#ffd54a', 60, 11, 11, 1.2);
        this.ui.toast(this.ui.t(`landmark_${o.id}`), 2400);
        vibrate([30, 40, 90], this.save.settings.vibration);
      }
      vibrate(60, this.save.settings.vibration);
      this.ui.floatAt(this.ui.t('building'), scr ? scr.x : innerWidth / 2, (scr ? scr.y : innerHeight / 2) - 60, 'gold big');
    } else if (o.sizeClass >= 3) {
      this.audio.gulp(Math.min(6, this.combo));
      this.hole.thump(0.06);
      this.camKick = Math.max(this.camKick, 1.6);
      vibrate(18, this.save.settings.vibration);
    } else {
      this.audio.gulp(Math.min(8, this.combo));
    }
    if (mult > 1) this.audio.comboUp(mult);
    if (o.bounty) {
      this.effects.burst(wp, '#ffd54a', 52, 10.5, 10, 1.15);
      this.shake = Math.max(this.shake, .72);
      this.audio.chime();
      this.ui.toast(this.ui.t('bountyCaught'), 2200);
      vibrate([25, 40, 80], this.save.settings.vibration);
    }

    // The marked goal tower only finishes the level when the goal is that one
    // building. With a counted building goal it must go through the count below.
    if (o.isGoal && this.level.goal.type === 'building' && this.level.goal.count === 1) {
      this.goalMet = true;
    }
    // Place goals: the landmark is one named building, and a block goal wants the
    // player somewhere in every block of the map. Both cost travel, which is the only
    // thing that reliably spends a clock.
    if (!this.isEndless && this.level && this.level.goal.type === 'landmark' && o.isLandmark) {
      this.landmarkEaten = true;
      this.goalMet = true;
    }
    if (!this.isEndless && this.level && this.level.goal.type === 'blocks' && this.city) {
      const b = this.city.blockAt(o.x, o.z);
      if (b >= 0 && !this.blocksEaten.has(b)) {
        this.blocksEaten.add(b);
        this.blocksTotal = this.city.blockX.length * this.city.blockZ.length;
      }
      // Bigger maps get a lower share: crossing thirty-six blocks costs more than
      // crossing sixteen, and the same percentage turns into a different level.
      const g = this.level.goal;
      const share = g.share || (this.blocksTotal <= 16 ? 0.8 : this.blocksTotal <= 25 ? 0.75 : 0.63);
      const need = g.count > 0 ? Math.min(g.count, this.blocksTotal) : Math.ceil(this.blocksTotal * share);
      if (this.blocksTotal && this.blocksEaten.size >= need) this.goalMet = true;
    }

    if (this.isEndless) {
      // no goal: the run is the score
    } else if (this.level.goal.type === 'size') {
      const target = TIERS[this.level.goal.tier]?.min ?? 3;
      if (this.hole.radius >= target) this.goalMet = true;
    } else if (!this.goalMet && (this.level.goal.count || 0) > 0) {
      // a place goal carries no count of its own; without this guard its 0 beat
      // a 0 score and handed out the level on the first frame
      const g = this.level.goal;
      const val = g.type === 'objects' ? this.swallowed
        : g.type === 'cars' ? this.carsSwallowed
          : g.type === 'building' ? this.buildingsSwallowed
            : g.type === 'points' ? this.score : 0;
      if (val >= g.count) this.goalMet = true;
    }

    if (!this.isEndless && this.goalMet && !this.keepEating && this.state === 'playing' && this.winTimer <= 0) {
      if (this.startFirstFinale()) return;
      this.winTimer = 0.9;
    }
  }

  /**
   * The very first level, once. Meeting the goal does not end the run: the hole
   * swells to house-eating size, the clock gets a fresh 20 seconds and the goal
   * becomes the thing the game is actually about - swallowing a building. It is
   * the one tutorial beat that teaches by doing, and it only ever happens once.
   */
  /** Endless: clear most of a city and the next district arrives. */
  checkWave(dt) {
    if (!this.waveTotal) return;
    if (this.waveTimer > 0) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.advanceWave();
      return;
    }
    if (this.swallowed >= this.waveTotal * 0.5) this.waveTimer = 0.9;
  }

  advanceWave() {
    const keep = { score: this.score, coins: this.coinsEarned, radius: this.hole.targetRadius };
    const next = this.endlessWave + 1;
    this.startLevel(0, { endless: true, wave: next });
    // the run carries on: same score, same coins, same hole
    this.score = keep.score;
    this.coinsEarned = keep.coins;
    this.hole.setRadius(Math.max(keep.radius, START_RADIUS), false);
    this.updateHUD(true);
    this.ui.toast(this.ui.t('wave') + ' ' + next);
    this.audio.powerup();
  }

  startEndless() {
    this.startLevel(0, { endless: true, wave: 1 });
    this.ui.toast(this.ui.t('endlessTip'), 2400);
  }

  /** Ends an endless run: pays what was earned and shows the score against the best. */
  endlessSummary() {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const best = (this.save.data.best.endless && this.save.data.best.endless.score) || 0;
    const isBest = this.score > best;
    if (isBest) this.save.data.best.endless = { score: this.score, wave: this.endlessWave };
    // Endless pays for the run, but not enough to buy out the whole upgrade
    // shop in one go: a good run is worth a few levels, not fifty.
    const payout = Math.min(this.coinsEarned, 1500 + Math.max(0, this.endlessWave - 1) * 1000);
    this.endlessPayout = payout;
    if (payout > 0) this.save.addCoins(payout);
    this.save.save();
    this.state = 'lose';
    this.updateMarker(this.hole);
    if (isBest) this.audio.win(); else this.audio.lose();
    this.ui.showEndlessRun({
      score: this.score,
      wave: this.endlessWave,
      coins: payout,
      best: Math.max(this.score, best),
      isBest
    });
    this.ui.setHome(this.save);
  }

  startFirstFinale() {
    if (this.isDaily || this.levelNumber !== 1) return false;
    if (this.finale || this.save.data.firstFinale) return false;
    const house = this.city.nearest(this.hole.x, this.hole.z, (o) => o.sizeClass === 4 && o.state === 'idle');
    if (!house) return false;
    this.finale = { x: house.x, z: house.z };
    this.save.data.firstFinale = true;
    this.save.save();
    this.buildingBase = this.buildingsSwallowed;
    this.hole.setRadius(Math.max(this.hole.targetRadius, 3.2), true);
    this.timeLeft = Math.max(this.timeLeft, 20);
    this.goalMet = false;
    this.winTimer = 0;
    this.finalPushShown = true; // keep the finale line, not the generic one
    this.level.goal = { type: 'building', count: 1, icon: 'tower', label: this.ui.t('finaleGoal') };
    this.ui.toast(this.ui.t('finale'), 2200);
    this.audio.powerup();
    vibrate([30, 60, 30], this.save.settings.vibration);
    this.shake = Math.max(this.shake, 0.9);
    this.effects.burst(new THREE.Vector3(this.hole.x, 0.8, this.hole.z), '#ffd54a', 40, 9, 9, 0.9);
    this.updateHUD(true);
    return true;
  }

  updateSwallows(dt) {
    const hole = this.hole;
    for (const o of this.city.objects) {
      if (o.state === 'rivalStolen') { updateRivalStolen(o, dt); continue; }
      if (o.state !== 'swallow') continue;
      o.t += dt;
      const p = Math.min(1, o.t / o.dur);
      const dx = o.startX - hole.x;
      const dz = o.startZ - hole.z;
      const r0 = Math.hypot(dx, dz) || 0.001;
      const a0 = Math.atan2(dz, dx);
      const ang = a0 + p * 3.4;
      const r = r0 * (1 - p) * 0.95;
      const x = hole.x + Math.cos(ang) * r;
      const z = hole.z + Math.sin(ang) * r;
      const y = o.startY + Math.sin(p * Math.PI) * 0.35 - p * p * (o.sizeClass >= 5 ? 3.4 : 1.7);

      o.group.position.set(x, y, z);
      o.group.rotation.y = o.yaw + p * 6;
      const s = Math.max(0.02, 1 - p * 0.98);
      o.group.scale.setScalar(s);

      if (o.sizeClass >= 5) {
        if (p < 0.32) {
          o.group.rotation.z = Math.sin(this.elapsed * 50) * 0.05 * (1 - p);
          if (!o.debrisDone) {
            this.effects.burst(new THREE.Vector3(o.x, 1.5, o.z), '#f3d9a4', 30, 7, 6, 0.9);
            o.debrisDone = true;
          }
        } else if (!o.shook) {
          o.shook = true;
          this.effects.spawnDebris(new THREE.Vector3(o.x, 1.4, o.z), '#cfcfcf', 10);
          this.shake = Math.max(this.shake, 1);
        }
      }

      if (p >= 1) {
        o.state = 'gone';
        o.group.visible = false;
      }
    }
  }

  // --- power-ups ----------------------------------------------------------
  onPowerUp(id) {
    this.audio.powerup();
    this.powerupActive[id] = true;
    this.refreshPowerups(true);
    this.ui.toast(this.ui.name('powerup', id, POWERUPS[id].name));
    if (id === 'compass') this.ensureCompass();
  }

  ensureCompass() {
    if (this.compassArrow) return;
    const geo = new THREE.ConeGeometry(0.32, 1.1, 4);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffd54a', emissive: '#a86300', emissiveIntensity: 0.6, roughness: 0.5,
      depthTest: false, transparent: true, opacity: 0.95
    });
    this.compassArrow = new THREE.Mesh(geo, mat);
    this.compassArrow.position.y = 2.4;
    // a beacon has to read over buildings and over the vortex, so it draws last
    this.compassArrow.renderOrder = 999;
    this.compassArrow.visible = false;
    this.scene.add(this.compassArrow);
  }

  /** Last 15 seconds and the goal is short: the nearest thing that closes it. */
  finalPushTarget() {
    const g = this.level && this.level.goal;
    if (!g || !this.city || !this.hole) return null;
    const h = this.hole;
    const eat = (o) => o.req <= h.radius;
    // during the first-level finale the beacon must stay on the house, even while
    // the hole is still swelling up to eating size
    if (this.finale) {
      return this.city.nearest(h.x, h.z, (o) => o.state === 'idle' && o.sizeClass === 4)
        || this.city.nearest(h.x, h.z, (o) => o.state === 'idle' && o.sizeClass >= 5);
    }
    const want = g.type === 'cars' ? (o) => o.category === 'car'
      // the first-level finale counts houses; every other tower goal counts towers only
      : g.type === 'building' ? (o) => o.sizeClass >= (this.finale ? 4 : 5)
        : g.type === 'points' ? (o) => o.points >= 25
          : null;
    if (want) {
      // something that counts and fits; else anything edible (grow toward the
      // goal); else the goal object itself, even if it is still too big
      return this.city.nearest(h.x, h.z, (o) => eat(o) && want(o))
        || this.city.nearest(h.x, h.z, eat)
        || this.city.nearest(h.x, h.z, want);
    }
    return this.city.nearest(h.x, h.z, eat);
  }

  updateCompass(dt) {
    if (!this.compassArrow) return;
    const on = this.powerups.compassOn;
    const push = !on && !this.isEndless && this.state === 'playing' && !this.goalMet && (this.timeLeft <= 15 || !!this.finale);
    this.compassArrow.visible = on || push;
    if (!this.compassArrow.visible) return;
    const target = on
      ? this.city.nearest(this.hole.x, this.hole.z, (o) => o.req <= this.hole.radius * 1.6)
      : this.finalPushTarget();
    if (!target) { this.compassArrow.visible = false; return; }
    this.compassArrow.material.emissiveIntensity = push ? 1.9 : 0.6;
    const ang = Math.atan2(target.z - this.hole.z, target.x - this.hole.x);
    this.compassArrow.position.set(this.hole.x, 3.1 + this.hole.radius * 0.85, this.hole.z);
    this.compassArrow.rotation.y = -ang + Math.PI / 2;
    this.compassArrow.position.y += Math.sin(this.elapsed * 4) * 0.15;
    // keep it the same size on screen as the camera pulls back
    this.compassArrow.scale.setScalar(1.7 + this.hole.radius * 0.12);
  }

  lightningStrike() {
    const list = this.city.inRadius(this.hole.x, this.hole.z, 26, (o) => o.req <= this.hole.radius && o.sizeClass <= 3);
    if (!list.length) {
      this.ui.toast(this.ui.t('growFirst'));
      return;
    }
    this.audio.zap();
    this.shake = Math.max(this.shake, 0.4);
    list.slice(0, 24).forEach((o, i) => {
      setTimeout(() => {
        if (this.state === 'playing' && o.state === 'idle') this.swallow(o);
      }, i * 45);
    });
  }

  // --- HUD ----------------------------------------------------------------
  goalValue() {
    const g = this.level.goal;
    if (g.type === 'landmark') return this.landmarkEaten ? 1 : 0;
    if (g.type === 'blocks') return this.blocksEaten ? this.blocksEaten.size : 0;
    if (g.type === 'objects') return this.swallowed;
    if (g.type === 'cars') return this.carsSwallowed;
    if (g.type === 'building') return Math.max(0, this.buildingsSwallowed - (this.buildingBase || 0));
    if (g.type === 'points') return this.score;
    if (g.type === 'size') {
      const target = TIERS[g.tier]?.min ?? 3;
      return Math.min(1, this.hole.radius / target);
    }
    return 0;
  }

  goalTotal() {
    const g = this.level.goal;
    if (g.type === 'landmark') return 1;
    if (g.type === 'blocks') {
      const total = this.blocksTotal || (this.city ? this.city.blockX.length * this.city.blockZ.length : 1);
      if (g.count > 0) return Math.min(g.count, total);
      return Math.ceil(total * (g.share || (total <= 16 ? 0.8 : total <= 25 ? 0.75 : 0.63)));
    }
    return g.type === 'size' ? 1 : g.count;
  }

  updateHUD(force = false) {
    this.updateRivalBar();
    if (this.isEndless) {
      const best = (this.save.data.best.endless && this.save.data.best.endless.score) || 0;
      const total = Math.max(this.score, best, 1);
      this.ui.setHUD({
        level: '∞',
        stars: 0,
        time: 0,
        goal: { type: 'points', icon: 'star', label: this.ui.t('score'), count: 0 },
        goalValue: this.score,
        goalTotal: total,
        tier: tierFor(this.hole.radius).name,
        tierProgress: 0
      });
      const count = document.getElementById('goal-count');
      // Before there is a best score, "0 / 1" is noise: show the score alone.
      if (count) count.textContent = best > 0
        ? this.ui.digits(Math.floor(this.score)) + ' / ' + this.ui.digits(best)
        : this.ui.digits(Math.floor(this.score));
      const timer = document.getElementById('timer-text');
      // The endless run has no clock: the pill shows the wave instead, with a
      // wave mark rather than a clock face, so it cannot read as a broken timer.
      if (timer) timer.textContent = this.ui.lang === 'ar' ? 'الموجة ' + this.ui.digits(this.endlessWave) : this.ui.t('wave') + ' ' + this.endlessWave;
      const tIcon = document.getElementById('timer-icon');
      if (tIcon) tIcon.textContent = '≋';
      const pill = document.getElementById('timer');
      if (pill) pill.classList.remove('danger', 'rushing');
      const mult = this.comboMultiplier();
      this.ui.updateCombo(mult, this.comboTimer / this.comboWindow);
      this.refreshPowerups();
      return;
    }
    const g = this.level.goal;
    const val = this.goalValue();
    const total = this.goalTotal();
    const tier = tierFor(this.hole.radius);
    const idx = tierIndex(this.hole.radius);
    // crossing into a bigger size class is the beat the whole game is built on, so
    // it gets its own sound, a flash on the size pill and a short buzz.
    if (this._tierIdx === undefined) this._tierIdx = idx;
    else if (idx > this._tierIdx) {
      // the first half second is the level starting, not the player growing
      const quiet = this.elapsed < 0.6;
      this._tierIdx = idx;
      if (!quiet) {
        this.audio.sizeUp(idx);
        this.ui.sizeUp(tier.name);
        vibrate(14, this.save.settings.vibration);
      }
    }
    const next = TIERS[Math.min(TIERS.length - 1, idx + 1)];
    const prog = next.min > tier.min ? (this.hole.radius - tier.min) / (next.min - tier.min) : 1;

    this.ui.setHUD({
      level: this.isDaily ? this.ui.t('daily') : this.levelNumber,
      mode: this.isDaily,
      stars: this.isDaily ? 0 : this.save.levelStars(this.levelNumber),
      time: this.timeLeft,
      goal: {
        ...g,
        landmarkId: g.type === 'landmark' && this.city.landmark ? this.city.landmark.id : null,
        label: g.type === 'size'
          ? (this.ui.lang === 'ar' ? 'كبّر الحفرة' : `Reach ${TIERS[g.tier]?.name || 'Large'}`)
          : g.type === 'landmark' && this.city.landmark
            ? this.ui.landmarkLabel(this.city.landmark.id)
            : this.ui.goalLabel(g)
      },
      goalValue: g.type === 'size' ? val * 100 : val,
      goalTotal: g.type === 'size' ? 100 : total,
      tier: tier.name,
      tierProgress: prog
    });

    const timer = document.getElementById('timer');
    if (timer) timer.classList.toggle('rushing', this.elapsed < this.hazardClockUntil && !this.powerups.frozen);
    const tIcon = document.getElementById('timer-icon');
    if (tIcon) tIcon.textContent = '\u25f7';   // back to the clock face outside endless
    const mult = this.comboMultiplier();
    this.ui.updateCombo(mult, this.comboTimer / this.comboWindow);
    this.refreshPowerups();
  }

  refreshPowerups(force = false) {
    const list = (this.level && this.level.powerups) ? this.level.powerups : [];
    const active = {};
    for (const id of Object.keys(POWERUPS)) active[id] = this.powerups.isActive(id);
    this.ui.renderPowerups(list, this.powerups.counts, active, this.freshPowerups);
  }

  project(v) {
    const p = v.clone().project(this.camera);
    if (p.z > 1) return null;
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
  }

  // --- state changes ------------------------------------------------------
  pause() {
    if (this.state !== 'playing') return;
    this.save.save();
    this.input.x = 0;
    this.input.y = 0;
    this.pointer.active = false;
    this.state = 'paused';
    this.updateMarker(this.hole);
    this.ui.show('pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.show('hud');
    this.clock.getDelta();
  }

  win() {
    if (this.state !== 'playing') return;
    if (this.winPaid) return;              // one payout per attempt, whatever re-enters here
    this.winPaid = true;
    this.state = 'win';
    this.updateMarker(this.hole);
    const frac = this.timeLeft / Math.max(1, this.levelTime);
    let stars = 1;
    if (frac >= 0.28) stars = 2;
    if (frac >= 0.48 && this.maxCombo >= 4) stars = 3;
    const bonus = 25 + stars * 15;
    // The daily city is a whole city in one sitting, so its raw payout dwarfs a
    // level's and would buy out the shop in a single morning. It is a bonus day,
    // not a jackpot: cap it like an endless run.
    const raw = this.coinsEarned + bonus;
    // A cleared level pays a quarter on a replay. Payout scales with how much the
    // city holds, so without this the fastest way to buy the shop is to farm the
    // easiest level over and over instead of playing the campaign.
    const replay = !this.isDaily && this.save.levelStars(this.levelNumber) > 0;
    const replayPay = Math.round(this.coinsEarned * 0.25) + bonus;
    const coins = this.isDaily ? Math.min(raw, 6000) : replay ? replayPay : raw;
    this.save.addCoins(coins);
    if (!this.isDaily) {
      this.save.setStars(this.levelNumber, stars);
      this.save.unlockLevel(this.levelNumber + 1);
    } else {
      this.save.completeDaily(this.score);
    }
    this.save.data.totalSwallows += this.swallowed;
    this.save.noteTotals({ win: replay ? 0 : 1 });
    const won = replay ? [] : this.save.bumpMission('wins', 1);
    this.save.save();
    this.audio.win();
    vibrate([20, 40, 30], this.save.settings.vibration);
    this.trackEvent('level_win', { level: this.isDaily ? 'daily' : this.levelNumber, stars, score: this.score });
    let next = '';
    if (stars === 1) next = this.ui.t('starNext').replace('{n}', 28);
    else if (stars === 2) next = this.ui.t('starNextCombo');
    else next = this.ui.t('allStars');
    this.ui.showWin({ stars, coins, score: this.score, next });
    if (replay) this.ui.toast(this.ui.t('replayPay'), 2200);
    if (won.length) this.onMissionsDone(won);
    this.checkAchievements();
    this.finalStars = stars;
    this.finalCoins = coins;
  }

  lose() {
    if (this.state !== 'playing') return;
    this.state = 'lose';
    this.updateMarker(this.hole);
    this.save.save();
    this.audio.lose();
    this.trackEvent('level_lose', { level: this.isDaily ? 'daily' : this.levelNumber, score: this.score });
    this.ui.showLose({ progress: this.goalValue(), total: this.goalTotal(), revive: REVIVE_COST, coins: this.save.data.coins, goal: this.level && this.level.goal });
  }

  nextLevel() {
    const next = this.isDaily ? this.save.data.level : this.levelNumber + 1;
    this.startLevel(next);
  }

  quitToHome() {
    this.state = 'home';
    this.updateMarker(this.hole);
    this.save.save();
    if (this.city) this.city.dispose();
    this.city = null;
    this.buildMenuCity();
    this.ui.setHome(this.save);
    this.ui.show('home');
    if (this.hole) this.hole.group.visible = false;
  }

  // --- actions ------------------------------------------------------------
  onAction(act, data) {
    this.audio.resume();
    this.audio.click();
    switch (act) {
      case 'play':
        this.startLevel(this.save.data.level);
        break;
      case 'endless': this.startEndless(); break;
      case 'pause': this.pause(); break;
      case 'resume': this.resume(); break;
      case 'restart':
        if (this.isEndless) this.startEndless();
        else this.startLevel(this.levelNumber, { daily: this.isDaily });
        break;
      case 'quit':
        if (this.isEndless && (this.state === 'playing' || this.state === 'paused')) this.endlessSummary();
        else this.quitToHome();
        break;
      case 'next': this.nextLevel(); break;
      case 'doubleCoins':
        // No ads in this game: doubling is a free one-tap bonus, once per result.
        if (this.rewardDoubled) { this.ui.toast(this.ui.t('alreadyDoubled')); break; }
        this.rewardDoubled = true;
        this.save.addCoins(this.finalCoins || 0);
        this.ui.toast('+' + (this.finalCoins || 0));
        break;
      case 'extraTime': {
        if (this.state !== 'lose') break;
        if (this.save.data.coins < REVIVE_COST) { this.ui.toast(this.ui.t('needCoins').replace('{n}', REVIVE_COST)); break; }
        this.save.data.coins -= REVIVE_COST;
        this.save.save();
        this.state = 'playing';
        this.timeLeft = 10;
        this.ui.show('hud');
        this.updateHUD(true);
        break;
      }
      case 'powerup': {
        const id = data.id;
        if (this.powerups.activate(id, this)) {
          if (this.freshPowerups) this.freshPowerups.delete(id);
          this.refreshPowerups(true);
        }
        break;
      }
      case 'map':
        this.ui.show('map');
        this.ui.renderMap(this.levels.hand, this.save);
        break;
      case 'skins':
        this.ui.renderSkins(this.save);
        this.ui.show('skins');
        break;
      case 'missions':
        this.ui.renderMissions(this.save);
        this.ui.show('missions');
        break;
      case 'achievements':
        this.ui.renderAchievements(this.save);
        this.ui.show('achievements');
        break;
      case 'upgrades':
        this.ui.renderUpgrades(this.save);
        this.ui.show('upgrades');
        break;
      case 'daily':
        this.ui.setDaily(this.save.data.daily.streak, this.save.dailyDone());
        this.ui.show('daily');
        break;
      case 'settings': this.ui.setSettings(this.save.settings); this.ui.show('settings'); break;
      case 'closeSettings': this.ui.show(this.state === 'home' ? 'home' : 'pause'); break;
      case 'closeDaily': this.ui.show('home'); break;
      case 'back': this.ui.show('home'); break;
      case 'startDaily': this.startLevel(1, { daily: true }); break;
      case 'buyUpgrade': {
        if (this.save.buyUpgrade(data.id)) { this.audio.coin(); this.ui.renderUpgrades(this.save); this.trackEvent('upgrade_bought', { id: data.id }); }
        else this.ui.toast(this.ui.t('notEnough'));
        break;
      }
      case 'skin': {
        const id = data.id;
        if (this.save.ownsSkin(id)) { this.save.equipSkin(id); this.hole && this.hole.setSkin(this.save.skin()); }
        else if (this.save.buySkin(id)) { this.audio.chime(); this.trackEvent('skin_unlocked', { id }); }
        else this.ui.toast(this.ui.t('notEnough'));
        this.ui.renderSkins(this.save);
        break;
      }
      case 'playLevel': {
        const n = parseInt(data.id, 10);
        if (n <= this.save.data.level) this.startLevel(n);
        break;
      }
      case 'reset':
        if (confirm(this.ui.t('resetConfirm'))) { this.save.reset(); this.ui.setHome(this.save); this.ui.show('home'); }
        break;
      default: break;
    }
  }

  onToggle(kind) {
    const s = this.save.settings;
    if (kind === 'sound') { s.sound = !s.sound; this.audio.setSound(s.sound); }
    else if (kind === 'music') { s.music = !s.music; this.audio.setMusic(s.music); }
    else if (kind === 'vibration') { s.vibration = !s.vibration; vibrate(30, s.vibration); }
    else if (kind === 'quality') {
      const order = ['auto', 'high', 'low'];
      s.quality = order[(order.indexOf(s.quality) + 1) % order.length];
      this.applyQuality();
    } else if (kind === 'difficulty') {
      const order = ['easy', 'normal', 'hard'];
      s.difficulty = order[(order.indexOf(s.difficulty || 'normal') + 1) % order.length];
    } else if (kind === 'lang') {
      s.lang = s.lang === 'ar' ? 'en' : 'ar';
      this.ui.setLang(s.lang);
      if (this.level) this.updateHUD(true);
    }
    this.save.save();
    this.ui.setSettings(s);
  }

  trackEvent(name, data) {
    // Analytics stub: no SDK, no network, no identifiers.
    if (this.debugEvents) this.debugEvents.push({ name, data, t: Date.now() });
  }

  iapRemoveAds() { this.ui.toast(this.ui.t('soon')); }
  iapCoinPack() { this.ui.toast(this.ui.t('soon')); }
}

/* -------------------------------------------------------------------------- */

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

const REVIVE_COST = 40;

const game = new Game();
window.__holeCity = game;

game.ready = false;
game.debug = {
  info: () => ({
    state: game.state,
    ready: !!game.ready,
    radius: game.hole ? +game.hole.radius.toFixed(2) : null,
    score: game.score,
    swallowed: game.swallowed,
    cars: game.carsSwallowed,
    buildings: game.buildingsSwallowed,
    timeLeft: +game.timeLeft.toFixed(1),
    objects: game.city ? game.city.objects.length : 0,
    idle: game.city ? game.city.objects.filter((o) => o.state === 'idle').length : 0,
    goal: game.level ? game.level.goal : null,
    goalMet: game.goalMet,
    fps: game.fps,
    failedAssets: game.assets.failedIds,
    loadedAssets: game.assets.loadedCount
  }),
  teleport: (x, z) => { game.hole.pos.set(x, z); game.hole.group.position.set(x, 0, z); },
  setRadius: (r) => { game.hole.setRadius(r, false); },
  growTo: (r) => { game.hole.setRadius(r, false); },
  startLevel: (n) => game.startLevel(n),
  nearest: (kind) => {
    const o = game.city.nearest(game.hole.x, game.hole.z, (ob) => !kind || ob.category === kind);
    return o ? { id: o.id, x: +o.x.toFixed(2), z: +o.z.toFixed(2), class: o.sizeClass, req: o.req } : null;
  },
  nearestBuilding: () => {
    const o = game.city.nearest(game.hole.x, game.hole.z, (ob) => ob.sizeClass === 5);
    return o ? { id: o.id, x: +o.x.toFixed(2), z: +o.z.toFixed(2), req: o.req } : null;
  },
  input: (x, y) => { game.input.x = x; game.input.y = y; },
  // Headless playtest: same update loop, no rendering. Autopilot steers at the
  // best-value object it can eat and dodges police it cannot swallow.
  simulate(seconds, opts = {}) {
    const step = 1 / 60;
    const N = Math.round(seconds / step);
    let frames = 0;
    for (; frames < N; frames++) {
      if (game.state !== 'playing') break;
      const h = game.hole;
      let best = null;
      let bestScore = -1e9;
      for (const o of game.city.objects) {
        if (o.state !== 'idle' || o.req > h.radius) continue;
        const d = Math.hypot(o.x - h.x, o.z - h.z);
        if (d > 26) continue;
        const sc = (o.points || 1) / Math.max(1.5, d);
        if (sc > bestScore) { bestScore = sc; best = o; }
      }
      // Nothing edible in the near radius does not mean nothing edible: a real
      // player swims to the next block instead of standing still, and a bot that
      // stops here made sparse maps look impossible.
      if (!best) {
        let far = null;
        let farD = 1e9;
        for (const o of game.city.objects) {
          if (o.state !== 'idle' || o.req > h.radius) continue;
          const d = Math.hypot(o.x - h.x, o.z - h.z);
          if (d < farD) { farD = d; far = o; }
        }
        if (far) best = far;
      }
      let ax = 0;
      let az = 0;
      if (best) { ax = best.x - h.x; az = best.z - h.z; }
      if (!opts.reckless) {
        for (const pc of game.city.police) {
          if (pc.state !== 'idle') continue;
          const d = Math.hypot(pc.x - h.x, pc.z - h.z) || 1;
          if (d < 7 && h.radius < (game.isEndless ? 10 : 4.2)) { ax -= ((pc.x - h.x) / d) * 14; az -= ((pc.z - h.z) / d) * 14; }
        }
        for (const b of game.city.barriers) {
          if (b.state !== 'idle' || h.radius >= b.req) continue;
          const d = Math.hypot(b.x - h.x, b.z - h.z) || 1;
          if (d < 5.5) { ax -= ((b.x - h.x) / d) * 10; az -= ((b.z - h.z) / d) * 10; }
        }
      }
      // Jitter turns the autopilot from one perfect line into a spread of plausible
      // player runs, which is what a difficulty distribution needs.
      if (opts.jitter) {
        const a = (Math.random() * 2 - 1) * opts.jitter;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = ax * ca - az * sa;
        const nz = ax * sa + az * ca;
        ax = nx; az = nz;
        if (Math.random() < 0.08) { ax *= 0.15; az *= 0.15; }   // a beat of hesitation
      }
      const m = Math.hypot(ax, az) || 1;
      game.input.x = ax / m;
      game.input.y = az / m;
      game.update(step);
    }
    return {
      level: game.levelNumber, state: game.state, seconds: +(frames / 60).toFixed(1),
      timeLeft: +game.timeLeft.toFixed(1), goal: game.level && game.level.goal,
      progress: game.goalValue(), total: game.goalTotal(), radius: +game.hole.radius.toFixed(2),
      hits: game.hits, score: game.score, swallowed: game.swallowed, cars: game.carsSwallowed,
      buildings: game.buildingsSwallowed
    };
  },
  pointer: (type, x, y) => {
    const ev = new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, cancelable: true });
    (type === 'pointerdown' ? game.canvas : window).dispatchEvent(ev);
  },
  swallowNearest: () => {
    const o = game.city.nearest(game.hole.x, game.hole.z, (ob) => ob.req <= game.hole.radius);
    if (o) game.swallow(o);
    return !!o;
  },
  setCoins: (n) => { game.save.data.coins = n; game.save.save(); },
  fps: (v) => { game.noteFrameStats(v); return { quality: game.quality, dropped: !!game.qualityDropped, slowWindows: game.slowWindows || 0 }; },
  finalPush: () => {
    const t = game.finalPushTarget ? game.finalPushTarget() : null;
    return {
      active: !!(game.state === 'playing' && !game.goalMet && game.timeLeft <= 15),
      arrow: game.compassArrow ? game.compassArrow.visible : null,
      target: t ? { x: +t.x.toFixed(1), z: +t.z.toFixed(1), category: t.category, sizeClass: t.sizeClass } : null,
      hudFinal: !!document.querySelector('.goal-wrap.final')
    };
  },
  missions: () => game.save.missions.map((m) => ({ id: m.id, progress: m.progress, target: m.target, done: m.done, reward: m.reward })),
  bumpMission: (id, n) => game.save.bumpMission(id, n),
  missionsDone: () => game.save.missionsDone(),
  setTime: (t) => { game.timeLeft = t; },
  pos: () => ({ x: +game.hole.x.toFixed(2), z: +game.hole.z.toFixed(2) }),
  clearSave: () => { game.save.reset(); }
};

game.boot();

// Expose upgrade/skin tables for the UI renderer without a second import cycle.
export { game };
