/* ==========================================================================
   city.js - seeded procedural city: road grid, blocks, buildings, props,
   parked and driving cars, parks, water border. Everything swallowable is
   data-driven from data/assets.json.
   ========================================================================== */

import * as THREE from 'three';

export const PALETTES = {
  day: {
    sky: '#8fd3ff', ground: '#7ec86a', grass: '#69bd58', sidewalk: '#d8dee4',
    road: '#4a5162', line: '#f4ecd8', water: '#4fb3e8', fog: null,
    hemiSky: '#dff3ff', hemiGround: '#7c9c5a', hemi: 0.85, sun: 2.1, sunColor: '#fff3d6', ambient: 0.35
  },
  park: {
    sky: '#9adcff', ground: '#6fc45f', grass: '#5fb84f', sidewalk: '#d3dccb',
    road: '#41474f', line: '#f4ecd8', water: '#4fb3e8',
    hemiSky: '#e6fff0', hemiGround: '#5d8a45', hemi: 0.95, sun: 2.2, sunColor: '#fff6dd', ambient: 0.4
  },
  sunset: {
    sky: '#ffb37a', ground: '#b6c06a', grass: '#a8b45c', sidewalk: '#e2cfbb',
    road: '#4a3f45', line: '#ffe8c4', water: '#6a8fd0',
    hemiSky: '#ffd9b0', hemiGround: '#7a5a3a', hemi: 0.9, sun: 2.3, sunColor: '#ffb066', ambient: 0.45
  },
  night: {
    sky: '#232a5c', ground: '#4c6b52', grass: '#42603f', sidewalk: '#8e93ad',
    road: '#2a2d3a', line: '#9fb4e0', water: '#2f4f8f',
    hemiSky: '#6b7bd6', hemiGround: '#1b2238', hemi: 0.7, sun: 1.1, sunColor: '#b9c6ff', ambient: 0.4
  },
  harbor: {
    sky: '#9fdcf0', ground: '#a9bd8a', grass: '#94b06e', sidewalk: '#d9d2c2',
    road: '#454a52', line: '#f7eed6', water: '#3f9fd0',
    hemiSky: '#dcf6ff', hemiGround: '#6f7f52', hemi: 0.9, sun: 2.0, sunColor: '#fff0cf', ambient: 0.4
  }
};

const BUILDING_POOLS = {
  suburb: ['villa_a', 'villa_b', 'villa_c', 'villa_d', 'house_a', 'house_b', 'house_c', 'tower_c'],
  downtown: ['tower_a', 'tower_b', 'tower_c', 'tower_d', 'tower_e', 'tower_f', 'tower_skya', 'tower_skyb', 'house_a'],
  park: ['villa_a', 'villa_b', 'house_b', 'tower_c'],
  sunset: ['tower_a', 'tower_b', 'tower_d', 'tower_e', 'villa_a', 'villa_c', 'house_c'],
  night: ['tower_a', 'tower_b', 'tower_d', 'tower_e', 'tower_skya', 'tower_skyb', 'house_a'],
  harbor: ['tower_c', 'tower_f', 'house_b', 'house_c', 'villa_b', 'villa_d']
};

const PROP_POOL = ['cone', 'cone', 'cone', 'sign_stop', 'rock_small', 'bush', 'flower', 'flower', 'bench', 'planter', 'lamp', 'dumpster', 'traffic_light', 'barrier', 'tree_small', 'tree_pine', 'bush_large'];
const PARK_POOL = ['tree_pine', 'tree_large', 'tree_small', 'bush_large', 'bush', 'bench', 'flower', 'rock_small'];
const CAR_POOL = ['car_sedan', 'car_hatch', 'car_taxi', 'car_suv', 'car_van', 'car_sedan', 'car_hatch'];
const BUILDING_HUES = [0.06, 0.0, 0.58, 0.33, 0.75, 0.13, 0.48, 0.9];
const BIG_CAR_POOL = ['truck', 'delivery', 'garbage_truck'];

export class City {
  constructor(scene, assets) {
    this.scene = scene;
    this.assets = assets;
    this.group = null;
    this.objects = [];
    this.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
    this.palette = PALETTES.day;
    this.disposables = new Set();
    this.goalTower = null;
    this.driving = [];
    this.time = 0;
  }

  geo(g) { this.disposables.add(g); return g; }
  mat(m) { this.disposables.add(m); return m; }

  build(level, rng) {
    this.dispose();
    const cfg = level.city || {};
    const B = cfg.block || 22;
    const R = cfg.road || 8;
    const nx = cfg.blocksX || 3;
    const nz = cfg.blocksZ || 3;
    const density = cfg.buildings ?? 0.6;
    const propDensity = cfg.props ?? 1.1;
    const parkChance = cfg.parkBlocks ?? 0.12;
    const district = level.district || 'suburb';
    this.palette = PALETTES[cfg.palette] || PALETTES.day;

    this.group = new THREE.Group();
    this.group.name = 'city';
    this.scene.add(this.group);
    this.objects = [];
    this.driving = [];
    this.goalTower = null;

    const W = nx * B + (nx + 1) * R;
    const start = -W / 2;
    const roadX = [];
    const roadZ = [];
    const blockX = [];
    const blockZ = [];
    for (let i = 0; i <= nx; i++) roadX.push(start + R / 2 + i * (B + R));
    for (let j = 0; j <= nz; j++) roadZ.push(start + R / 2 + j * (B + R));
    for (let i = 0; i < nx; i++) blockX.push(start + R + B / 2 + i * (B + R));
    for (let j = 0; j < nz; j++) blockZ.push(start + R + B / 2 + j * (B + R));

    this.bounds = { minX: start + 1.5, maxX: -start - 1.5, minZ: start + 1.5, maxZ: -start - 1.5 };
    this.layout = { W, B, R, nx, nz, start, blockX, blockZ, roadX, roadZ };

    // --- water + ground ----------------------------------------------------
    const waterMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.water, roughness: 0.25, metalness: 0.1 }));
    const water = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(W + 160, W + 160)), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.6;
    water.receiveShadow = false;
    this.group.add(water);

    const groundMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.ground, roughness: 1 }));
    const ground = new THREE.Mesh(this.geo(new THREE.BoxGeometry(W + 12, 0.6, W + 12)), groundMat);
    ground.position.y = -0.3;
    ground.receiveShadow = true;
    this.group.add(ground);

    // --- roads -------------------------------------------------------------
    const roadMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.road, roughness: 0.95 }));
    const roadGeoV = this.geo(new THREE.BoxGeometry(R, 0.1, W));
    const roadGeoH = this.geo(new THREE.BoxGeometry(W, 0.1, R));
    for (const x of roadX) {
      const m = new THREE.Mesh(roadGeoV, roadMat);
      m.position.set(x, 0.05, 0);
      m.receiveShadow = true;
      this.group.add(m);
    }
    for (const z of roadZ) {
      const m = new THREE.Mesh(roadGeoH, roadMat);
      m.position.set(0, 0.05, z);
      m.receiveShadow = true;
      this.group.add(m);
    }

    // lane dashes
    const dashMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.line, roughness: 0.9 }));
    const dashGeo = this.geo(new THREE.BoxGeometry(0.34, 0.04, 1.7));
    const dashPositions = [];
    const step = 5.2;
    for (const x of roadX) {
      for (let z = start + 2; z < -start - 2; z += step) {
        if (roadZ.some((rz) => Math.abs(z - rz) < R * 0.85)) continue;
        dashPositions.push([x, z, 0]);
      }
    }
    for (const z of roadZ) {
      for (let x = start + 2; x < -start - 2; x += step) {
        if (roadX.some((rx) => Math.abs(x - rx) < R * 0.85)) continue;
        dashPositions.push([x, z, Math.PI / 2]);
      }
    }
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashPositions.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v3 = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    dashPositions.forEach(([x, z, ry], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      v3.set(x, 0.11, z);
      m4.compose(v3, q, one);
      dashes.setMatrixAt(i, m4);
    });
    dashes.instanceMatrix.needsUpdate = true;
    dashes.receiveShadow = true;
    this.group.add(dashes);

    // crosswalks
    const cwMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.line, roughness: 0.9 }));
    const cwGeo = this.geo(new THREE.BoxGeometry(0.52, 0.04, 2.6));
    const cw = [];
    for (const x of roadX) {
      for (const z of roadZ) {
        for (const side of [-1, 1]) {
          for (let k = -2; k <= 2; k++) {
            cw.push([x + k * 1.15, z + side * (R / 2 + 1.6), 0]);
            cw.push([x + side * (R / 2 + 1.6), z + k * 1.15, Math.PI / 2]);
          }
        }
      }
    }
    const crosses = new THREE.InstancedMesh(cwGeo, cwMat, cw.length);
    cw.forEach(([x, z, ry], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      v3.set(x, 0.11, z);
      m4.compose(v3, q, one);
      crosses.setMatrixAt(i, m4);
    });
    crosses.instanceMatrix.needsUpdate = true;
    this.group.add(crosses);

    // --- blocks ------------------------------------------------------------
    const walkMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.sidewalk, roughness: 1 }));
    const grassMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.grass, roughness: 1 }));
    const walkGeo = this.geo(new THREE.BoxGeometry(B + 0.8, 0.14, B + 0.8));
    const grassGeo = this.geo(new THREE.BoxGeometry(B - 1.6, 0.05, B - 1.6));

    // one park decision per block, decided once so every pass agrees
    const parkGrid = [];
    for (let i = 0; i < nx; i++) {
      parkGrid[i] = [];
      for (let j = 0; j < nz; j++) parkGrid[i][j] = rng() < parkChance;
    }
    const isPark = (i, j) => parkGrid[i][j];

    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const cx = blockX[i];
        const cz = blockZ[j];
        const walk = new THREE.Mesh(walkGeo, walkMat);
        walk.position.set(cx, 0.07, cz);
        walk.receiveShadow = true;
        this.group.add(walk);

        const park = isPark(i, j);
        if (park) {
          const g = new THREE.Mesh(grassGeo, grassMat);
          g.position.set(cx, 0.155, cz);
          g.receiveShadow = true;
          this.group.add(g);
        }
      }
    }

    // --- start point -------------------------------------------------------
    // The hole starts in the middle of a road crossing with a little ring of
    // small props around it, so the first swallow is seconds away.
    const startX = roadX[Math.min(1, roadX.length - 1)];
    const startZ = roadZ[Math.min(1, roadZ.length - 1)];
    this.startPoint = { x: startX, z: startZ };
    const starterPool = ['cone', 'cone', 'flower', 'rock_small', 'bush', 'sign_stop', 'cone', 'flower'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rng() * 0.4;
      const rad = 2.1 + rng() * 2.6;
      const id = starterPool[i % starterPool.length];
      const entry = this.assets.get(id);
      if (entry) this.addObject(entry, startX + Math.cos(a) * rad, startZ + Math.sin(a) * rad, rng() * 6, { y: 0.11 });
    }

    // --- buildings ---------------------------------------------------------
    const pool = BUILDING_POOLS[district] || BUILDING_POOLS.suburb;
    let buildingIndex = 0;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        if (isPark(i, j)) continue;
        const cx = blockX[i];
        const cz = blockZ[j];
        const corners = [
          [-1, -1], [1, -1], [-1, 1], [1, 1]
        ];
        const shuffled = corners.slice().sort(() => rng() - 0.5);
        const count = Math.max(1, Math.round(density * 4));
        for (let c = 0; c < count && c < 4; c++) {
          const [sx, sz] = shuffled[c];
          const id = pool[Math.floor(rng() * pool.length)];
          const entry = this.assets.get(id);
          if (!entry) continue;
          const off = B / 2 - entry.footprint / 2 - 1.3;
          const x = cx + sx * off;
          const z = cz + sz * off;
          const rot = Math.atan2(sx, sz);
          const obj = this.addObject(entry, x, z, rot, { static: true });
          if (obj) {
            obj.isBuilding = true;
            buildingIndex++;
          }
        }
      }
    }

    // --- props -------------------------------------------------------------
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const cx = blockX[i];
        const cz = blockZ[j];
        const park = isPark(i, j);
        const perSide = Math.max(1, Math.round(2.4 * propDensity));
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          for (let k = 0; k < perSide; k++) {
            const inset = B / 2 - 2.4 - rng() * 2.2;
            const along = (rng() - 0.5) * (B - 7);
            let x, z;
            if (rng() < 0.5) { x = cx + sx * inset; z = cz + along; }
            else { x = cx + along; z = cz + sz * inset; }
            const id = park
              ? PARK_POOL[Math.floor(rng() * PARK_POOL.length)]
              : PROP_POOL[Math.floor(rng() * PROP_POOL.length)];
            const entry = this.assets.get(id);
            if (!entry) continue;
            // keep props off building footprints
            if (!park && this.nearBuilding(x, z, 3.2)) continue;
            this.addObject(entry, x, z, rng() * Math.PI * 2);
          }
        }
        // street trees along the block edges
        if (!park) {
          for (const [sx, sz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            if (rng() > 0.55) continue;
            const inset = B / 2 - 1.4;
            const along = (rng() - 0.5) * (B - 6);
            const x = sx !== 0 ? cx + sx * inset : cx + along;
            const z = sz !== 0 ? cz + sz * inset : cz + along;
            if (this.nearBuilding(x, z, 2.0)) continue;
            const id = rng() < 0.5 ? 'tree_pine' : 'tree_small';
            const entry = this.assets.get(id);
            if (entry) this.addObject(entry, x, z, rng() * Math.PI * 2);
          }
        }

        // a couple of props in the middle of the block so courtyards are not empty
        if (!park) {
          for (let k = 0; k < 2; k++) {
            const x = cx + (rng() - 0.5) * 5;
            const z = cz + (rng() - 0.5) * 5;
            if (this.nearBuilding(x, z, 2.4)) continue;
            const id = PROP_POOL[Math.floor(rng() * PROP_POOL.length)];
            const entry = this.assets.get(id);
            if (entry) this.addObject(entry, x, z, rng() * Math.PI * 2);
          }
        }
        if (park) {
          const pond = new THREE.Mesh(this.geo(new THREE.CircleGeometry(3.1, 28)), this.mat(new THREE.MeshStandardMaterial({ color: this.palette.water, roughness: 0.2, metalness: 0.15 })));
          pond.rotation.x = -Math.PI / 2;
          pond.position.set(cx + (rng() - 0.5) * 5, 0.19, cz + (rng() - 0.5) * 5);
          this.group.add(pond);
        }
      }
    }

    // --- cars --------------------------------------------------------------
    const traffic = cfg.traffic ?? 3;
    const parked = cfg.parked ?? 3;
    const candidates = [];
    for (const x of roadX) {
      for (const side of [-1, 1]) {
        for (let z = start + 4; z < -start - 4; z += 6.5) {
          if (roadZ.some((rz) => Math.abs(z - rz) < R * 1.35)) continue;
          candidates.push([x + side * (R / 2 - 1.5), z, side > 0 ? Math.PI : 0]);
        }
      }
    }
    for (const z of roadZ) {
      for (const side of [-1, 1]) {
        for (let x = start + 4; x < -start - 4; x += 6.5) {
          if (roadX.some((rx) => Math.abs(x - rx) < R * 1.35)) continue;
          candidates.push([x, z + side * (R / 2 - 1.5), side > 0 ? -Math.PI / 2 : Math.PI / 2]);
        }
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const carBudget = Math.min(candidates.length, Math.round(parked * nx * nz * 0.9));
    for (let k = 0; k < carBudget; k++) {
      const [x, z, rot] = candidates[k];
      const id = CAR_POOL[Math.floor(rng() * CAR_POOL.length)];
      const entry = this.assets.get(id);
      if (entry) this.addObject(entry, x, z, rot, { y: 0.11 });
    }
    // a few big vehicles as mid-level targets
    for (let k = 0; k < Math.max(1, Math.round(nx * 0.8)); k++) {
      const entry = this.assets.get(BIG_CAR_POOL[k % BIG_CAR_POOL.length]);
      const x = roadX[Math.floor(rng() * roadX.length)];
      const z = (rng() - 0.5) * W * 0.75;
      if (entry) this.addObject(entry, x + (R / 2 - 1.6), z, 0, { y: 0.11 });
    }

    // driving cars
    for (let k = 0; k < traffic; k++) {
      const id = CAR_POOL[Math.floor(rng() * CAR_POOL.length)];
      const entry = this.assets.get(id);
      if (!entry) continue;
      const vertical = rng() < 0.5;
      const line = vertical
        ? roadX[Math.floor(rng() * roadX.length)]
        : roadZ[Math.floor(rng() * roadZ.length)];
      const lane = (rng() < 0.5 ? -1 : 1) * (R / 4);
      const dir = rng() < 0.5 ? 1 : -1;
      const obj = this.addObject(entry, 0, 0, vertical ? (dir > 0 ? Math.PI : 0) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2), { y: 0.11 });
      if (!obj) continue;
      const span = W / 2 - 2;
      obj.driving = { vertical, line, lane, dir, span, speed: 3.2 + rng() * 2.6 };
      obj.x = vertical ? line + lane * dir : (rng() - 0.5) * span * 2;
      obj.z = vertical ? (rng() - 0.5) * span * 2 : line + lane * dir;
      obj.group.position.set(obj.x, 0.11, obj.z);
      this.driving.push(obj);
    }

    // goal tower marker
    const goalType = level.goal && level.goal.type;
    if (goalType === 'building') {
      const towers = this.objects.filter((o) => o.sizeClass === 5);
      if (towers.length) {
        towers.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
        this.goalTower = towers[0];
        this.goalTower.isGoal = true;
        const ringGeo = this.geo(new THREE.RingGeometry(this.goalTower.radius * 0.9, this.goalTower.radius * 1.12, 40));
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = this.mat(new THREE.MeshBasicMaterial({ color: '#ffd54a', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(this.goalTower.x, 0.2, this.goalTower.z);
        this.group.add(ring);
        this.goalRing = ring;
      }
    }

    this.buildingCount = buildingIndex;
    return this;
  }

  nearBuilding(x, z, pad) {
    for (const o of this.objects) {
      if (!o.isBuilding) continue;
      if (Math.hypot(o.x - x, o.z - z) < o.radius + pad) return true;
    }
    return false;
  }

  addObject(entry, x, z, rotY = 0, opts = {}) {
    const group = this.assets.create(entry, this.objects.length);
    const baseY = opts.y !== undefined ? opts.y : 0.17;
    // a pastel tint per building keeps the city colourful like the concept art
    if ((entry.category === 'building' || entry.category === 'house') && !group.userData.fallback) {
      const tint = new THREE.Color().setHSL(BUILDING_HUES[Math.floor(Math.random() * BUILDING_HUES.length)], 0.62, 0.74);
      group.traverse((n) => {
        if (!n.isMesh) return;
        const mats = Array.isArray(n.material) ? n.material : [n.material];
        const cloned = mats.map((m) => {
          const c = m.clone();
          c.color = tint.clone();
          if (c.emissive) c.emissive = tint.clone().multiplyScalar(0.07);
          this.disposables.add(c);
          return c;
        });
        n.material = Array.isArray(n.material) ? cloned : cloned[0];
      });
    }
    group.position.set(x, baseY, z);
    group.rotation.y = rotY;
    this.group.add(group);
    const sc = this.assets.sizeClasses.find((c) => c.id === entry.sizeClass);
    const obj = {
      entry,
      id: entry.id,
      group,
      x, z,
      radius: entry.footprint / 2,
      req: sc ? sc.required : 99,
      weight: sc ? sc.weight : 1,
      points: entry.points || 10,
      coins: entry.coins || 1,
      sizeClass: entry.sizeClass,
      category: entry.category,
      state: 'idle',
      baseY,
      yaw: rotY,
      wobble: 0,
      hintCooldown: 0,
      t: 0,
      dur: entry.sizeClass >= 5 ? 1.55 : 0.45
    };
    this.objects.push(obj);
    return obj;
  }

  update(dt, hole) {
    this.time += dt;
    for (const o of this.driving) {
      if (o.state !== 'idle') continue;
      const d = o.driving;
      if (d.vertical) {
        o.z += d.dir * d.speed * dt;
        if (o.z > d.span) o.z = -d.span;
        if (o.z < -d.span) o.z = d.span;
      } else {
        o.x += d.dir * d.speed * dt;
        if (o.x > d.span) o.x = -d.span;
        if (o.x < -d.span) o.x = d.span;
      }
      o.group.position.x = o.x;
      o.group.position.z = o.z;
      // keep the car on its lane while the hole moves through it
      o.group.rotation.y = d.vertical
        ? (d.dir > 0 ? Math.PI : 0)
        : (d.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    }

    for (const o of this.objects) {
      if (o.state !== 'idle') continue;
      if (o.wobble > 0) {
        o.wobble = Math.max(0, o.wobble - dt * 2.2);
        o.group.rotation.z = Math.sin(this.time * 42) * 0.09 * o.wobble;
        o.group.position.y = o.baseY + Math.abs(Math.sin(this.time * 30)) * 0.06 * o.wobble;
        if (o.wobble === 0) { o.group.rotation.z = 0; o.group.position.y = o.baseY; }
      }
      if (o.hintCooldown > 0) o.hintCooldown -= dt;
    }

    if (this.goalRing) {
      this.goalRing.material.opacity = 0.55 + Math.sin(this.time * 3) * 0.25;
      this.goalRing.scale.setScalar(1 + Math.sin(this.time * 2.4) * 0.04);
    }
  }

  nearest(x, z, filter) {
    let best = null;
    let bd = Infinity;
    for (const o of this.objects) {
      if (o.state !== 'idle') continue;
      if (filter && !filter(o)) continue;
      const d = (o.x - x) ** 2 + (o.z - z) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  inRadius(x, z, r, filter) {
    const out = [];
    for (const o of this.objects) {
      if (o.state !== 'idle') continue;
      if (filter && !filter(o)) continue;
      if (Math.hypot(o.x - x, o.z - z) <= r) out.push(o);
    }
    return out;
  }

  dispose() {
    if (!this.group) return;
    this.scene.remove(this.group);
    this.group.traverse((n) => {
      if (n.isMesh || n.isPoints) {
        if (this.disposables.has(n.geometry)) n.geometry.dispose();
        const mats = Array.isArray(n.material) ? n.material : [n.material];
        for (const m of mats) if (m && this.disposables.has(m)) m.dispose();
      }
    });
    this.disposables.clear();
    this.group = null;
    this.objects = [];
    this.driving = [];
    this.goalTower = null;
    this.goalRing = null;
  }
}
