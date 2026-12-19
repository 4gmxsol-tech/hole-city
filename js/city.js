/* ==========================================================================
   city.js - seeded procedural city: road grid, blocks, buildings, props,
   parked and driving cars, parks, water border and a distant skyline.
   Everything swallowable is data-driven from data/assets.json.
   Colours are per-district; surfaces use small tiling canvas textures so the
   ground reads as painted paving rather than flat grey.
   ========================================================================== */

import * as THREE from 'three';

export const PALETTES = {
  day: {
    sky: '#6cc4ff', skyTop: '#3aa7f0', ground: '#8ad46a', grass: '#79c857',
    paving: '#f2e6cf', pavingAlt: '#e7d7bb', road: '#5b6478', line: '#fff6dd',
    water: '#3fb0e8', curb: '#d8cbb4',
    hemiSky: '#e8f6ff', hemiGround: '#8aa86a', hemi: 1.05, sun: 1.45, sunColor: '#fff3d6', ambient: 0.35,
    silhouettes: ['#a9c4e0', '#bcd4ea', '#9bb8d6']
  },
  park: {
    sky: '#74ccff', skyTop: '#45b0f2', ground: '#7fd05f', grass: '#6cc24e',
    paving: '#efe7cf', pavingAlt: '#dfe0bd', road: '#5d6577', line: '#fff8e2',
    water: '#45b6e8', curb: '#d3cfb2',
    hemiSky: '#ecfff4', hemiGround: '#6f9a4e', hemi: 1.1, sun: 1.4, sunColor: '#fff6dd', ambient: 0.4,
    silhouettes: ['#9fc0d6', '#b4d2e2', '#8fb0c8']
  },
  sunset: {
    sky: '#ffb37a', skyTop: '#ff8f6b', ground: '#c2c46a', grass: '#b3b85c',
    paving: '#f3d9bf', pavingAlt: '#e6c3a2', road: '#5a4a50', line: '#ffe8c4',
    water: '#5f8fd0', curb: '#e0bfa0',
    hemiSky: '#ffd9b0', hemiGround: '#8a6a45', hemi: 1.0, sun: 1.6, sunColor: '#ffb066', ambient: 0.45,
    silhouettes: ['#c98f8a', '#d9a89b', '#b47f84']
  },
  night: {
    sky: '#2b3370', skyTop: '#1a2050', ground: '#4f7156', grass: '#456845',
    paving: '#8f95b0', pavingAlt: '#7d84a2', road: '#343849', line: '#a9bce6',
    water: '#2c4a86', curb: '#7a8099',
    hemiSky: '#7b8be0', hemiGround: '#232a44', hemi: 0.85, sun: 0.9, sunColor: '#b9c6ff', ambient: 0.45,
    silhouettes: ['#3b4570', '#4a5480', '#333c63']
  },
  harbor: {
    sky: '#8fd9f2', skyTop: '#5ec2e6', ground: '#a9c98a', grass: '#95b870',
    paving: '#efe4cd', pavingAlt: '#ded1b8', road: '#59606e', line: '#fff6dd',
    water: '#37a4d6', curb: '#d6c9ad',
    hemiSky: '#e6f8ff', hemiGround: '#7f9058', hemi: 1.05, sun: 1.4, sunColor: '#fff0cf', ambient: 0.4,
    silhouettes: ['#9cbccb', '#b0cdd8', '#88a9bb']
  },
  airport: {
    sky: '#93d8f7', skyTop: '#5cc2ee', ground: '#a9aeb8', grass: '#7fbf68',
    paving: '#c3c8d0', pavingAlt: '#b3b8c2', road: '#4f5566', line: '#ffe066',
    water: '#3fb0e8', curb: '#d6dae1',
    hemiSky: '#eaf7ff', hemiGround: '#8b9180', hemi: 1.08, sun: 1.5, sunColor: '#fff4dc', ambient: 0.42,
    silhouettes: ['#a8c3d8', '#bcd2e2', '#94b0c6']
  },
  site: {
    sky: '#cfd8e0', skyTop: '#9fb4c6', ground: '#b98d5e', grass: '#8f9a63',
    paving: '#c9b79a', pavingAlt: '#b9a68a', road: '#5a5348', line: '#f0e2b8',
    water: '#4a90b8', curb: '#a8977f',
    hemiSky: '#f0e6d8', hemiGround: '#7a6242', hemi: 1.05, sun: 1.5, sunColor: '#ffd9a0', ambient: 0.45,
    silhouettes: ['#b3a894', '#c6bba6', '#9c917e']
  },
  snow: {
    sky: '#dceefb', skyTop: '#bcdcf2', ground: '#f2f6fa', grass: '#e2edf5',
    paving: '#e8eef5', pavingAlt: '#dbe4ee', road: '#8e9aa8', line: '#ffffff',
    water: '#9ec9e8', curb: '#cfd9e4',
    hemiSky: '#ffffff', hemiGround: '#b9c8d6', hemi: 1.15, sun: 1.35, sunColor: '#eaf4ff', ambient: 0.55,
    silhouettes: ['#c9dcec', '#d8e7f3', '#b7cee2']
  },
  fair: {
    sky: '#a8e0ff', skyTop: '#6cc6f2', ground: '#8fd06a', grass: '#7cc257',
    paving: '#f7cfae', pavingAlt: '#f0b9a4', road: '#4f5462', line: '#a8f0d8',
    water: '#3fb0e8', curb: '#f2a8bd',
    hemiSky: '#fff2d8', hemiGround: '#7fa25a', hemi: 1.12, sun: 1.45, sunColor: '#fff0c4', ambient: 0.45,
    silhouettes: ['#b7d3e6', '#cbe0ee', '#a4c2d8']
  },
  depot: {
    sky: '#b9cddc', skyTop: '#8fb0c8', ground: '#9a9184', grass: '#8a8f6a',
    paving: '#a89e8f', pavingAlt: '#9a9082', road: '#4a4d55', line: '#e8d9b0',
    water: '#4a90b8', curb: '#8f8778',
    hemiSky: '#e2ecf4', hemiGround: '#6d6a58', hemi: 1.02, sun: 1.42, sunColor: '#ffe6c0', ambient: 0.45,
    silhouettes: ['#a9b4bf', '#bcc6cf', '#96a1ac']
  },
  canal: {
    sky: '#bfe6f2', skyTop: '#8fd0e6', ground: '#cbbfa4', grass: '#9fb87a',
    paving: '#e6d7b8', pavingAlt: '#d8c6a4', road: '#3f8fa8', line: '#eaf6f8',
    water: '#3f8fa8', curb: '#c2b193',
    hemiSky: '#e8f6fa', hemiGround: '#8a7f66', hemi: 1.1, sun: 1.42, sunColor: '#fff0d0', ambient: 0.45,
    silhouettes: ['#b9cfd8', '#cbe0e6', '#a6bdc8']
  },
  stadium: {
    sky: '#a8dcff', skyTop: '#77c6f2', ground: '#8fc46a', grass: '#7cba58',
    paving: '#dfe6ec', pavingAlt: '#cfd8e0', road: '#555b66', line: '#f4fbff',
    water: '#3fb0e8', curb: '#c9d3dc',
    hemiSky: '#f2fbff', hemiGround: '#7a9c5c', hemi: 1.12, sun: 1.5, sunColor: '#fffbe8', ambient: 0.45,
    silhouettes: ['#b7cfdd', '#cbe0ea', '#a4becd']
  },
  plant: {
    sky: '#cfd6dd', skyTop: '#a9b6c2', ground: '#a8a49a', grass: '#8f9470',
    paving: '#b8b4aa', pavingAlt: '#a9a59b', road: '#4e5158', line: '#e8dcb0',
    water: '#5a7f96', curb: '#9a968c',
    hemiSky: '#e8edf2', hemiGround: '#6f6d60', hemi: 1.05, sun: 1.35, sunColor: '#ffe9c8', ambient: 0.5,
    silhouettes: ['#adb6bf', '#c0c8d0', '#98a2ac']
  },
  yard: {
    sky: '#c4d2dc', skyTop: '#9fb3c2', ground: '#8f7d66', grass: '#8a8a5e',
    paving: '#a1927c', pavingAlt: '#8f8270', road: '#4b4a48', line: '#e6d6b4',
    water: '#5c7f8f', curb: '#8b7d68',
    hemiSky: '#e8eef2', hemiGround: '#6b6152', hemi: 1.02, sun: 1.4, sunColor: '#ffe4bc', ambient: 0.48,
    silhouettes: ['#a9b0b6', '#bcc2c7', '#96a0a6']
  },
  prison: {
    sky: '#dbe7ef', skyTop: '#b9cfdd', ground: '#b0a48c', grass: '#9aa06a',
    paving: '#c4bcae', pavingAlt: '#b3ab9d', road: '#4a4a4c', line: '#efe7cf',
    water: '#5f8fa6', curb: '#a89f90',
    hemiSky: '#f0f4f8', hemiGround: '#7f7861', hemi: 1.06, sun: 1.44, sunColor: '#ffefd2', ambient: 0.5,
    silhouettes: ['#b4b8b6', '#c6c9c5', '#9fa5a3']
  },
  hospital: {
    sky: '#cfeaf7', skyTop: '#a8d6ea', ground: '#a9b59a', grass: '#8fc47a',
    paving: '#e3e8ea', pavingAlt: '#d3dadd', road: '#565d66', line: '#f6fbfd',
    water: '#5aa8c4', curb: '#c6ced3',
    hemiSky: '#f2fbff', hemiGround: '#7d8a70', hemi: 1.12, sun: 1.46, sunColor: '#fff6e2', ambient: 0.46,
    silhouettes: ['#bcd0d8', '#cfdfe5', '#a8bcc6']
  },
};










const BUILDING_POOLS = {
  suburb: ['villa_a', 'villa_b', 'villa_c', 'villa_d', 'house_a', 'house_b', 'house_c', 'tower_c'],
  downtown: ['tower_a', 'tower_b', 'tower_c', 'tower_d', 'tower_e', 'tower_f', 'tower_skya', 'tower_skyb', 'house_a'],
  park: ['villa_a', 'villa_b', 'house_b', 'tower_c'],
  sunset: ['tower_a', 'tower_b', 'tower_d', 'tower_e', 'villa_a', 'villa_c', 'house_c'],
  night: ['tower_a', 'tower_b', 'tower_d', 'tower_e', 'tower_skya', 'tower_skyb', 'house_a'],
  harbor: ['tower_c', 'tower_f', 'house_b', 'house_c', 'villa_b', 'villa_d'],
  airport: ['house_b', 'house_c', 'tower_f', 'villa_d', 'villa_b'],
  site: ['house_b', 'tower_c', 'tower_f', 'villa_d'],
  snow: ['villa_a', 'villa_b', 'house_a', 'house_c', 'tower_c'],
  fair: ['house_b', 'house_c', 'villa_a', 'villa_c', 'tower_c'],
  depot: ['house_b', 'tower_c', 'tower_f', 'house_c'],
  canal: ['villa_a', 'villa_b', 'house_a', 'house_b', 'villa_d'],
  stadium: ['tower_c', 'tower_f', 'house_b', 'house_c', 'tower_a'],
  plant: ['house_b', 'tower_f', 'tower_c', 'house_c'],
  yard: ['house_b', 'house_c', 'villa_d', 'tower_c'],
  hospital: ['tower_c', 'house_b', 'house_c', 'tower_f', 'villa_d'],
  prison: ['house_b', 'tower_c', 'house_c', 'villa_d']
};

const PROP_POOL = ['cone', 'cone', 'cone', 'sign_stop', 'rock_small', 'bush', 'flower', 'flower', 'bench', 'planter', 'lamp', 'dumpster', 'traffic_light', 'barrier', 'tree_small', 'tree_pine', 'bush_large'];

// Street furniture is what makes a place look like itself, but the small litter
// underneath it is load-bearing: cones and flowers are the only food a fresh hole
// can eat, and every district has to keep the same share of them or its early
// growth stalls and its goals stop being reachable. So the small food is shared
// and identical everywhere, and only the size-2 furniture varies by district.
const SMALL_FOOD = {
  suburb: ['mailbox', 'flower', 'flower', 'flower', 'bush', 'bush', 'rock_small', 'cone'],
  downtown: ['hydrant', 'hydrant', 'trashbag', 'trashbag', 'cone', 'cone', 'sign_stop', 'rock_small'],
  sunset: ['flower', 'flower', 'bush', 'rock_small', 'cone', 'sign_stop', 'mailbox', 'flower'],
  night: ['trashbag', 'trashbag', 'trashbag', 'hydrant', 'cone', 'cone', 'sign_stop', 'rock_small'],
  harbor: ['crate', 'crate', 'crate', 'barrel', 'barrel', 'barrel', 'buoy', 'buoy'],
  airport: ['crate', 'crate', 'barrel', 'cone', 'cone', 'trashbag', 'rock_small', 'buoy'],
  site: ['rock_small', 'rock_small', 'crate', 'cone', 'cone', 'trashbag', 'barrel', 'dirtpile'],
  snow: ['snowpile', 'snowpile', 'snowpile', 'rock_small', 'cone', 'sign_stop', 'crate', 'snowpile'],
  fair: ['flower', 'flower', 'cone', 'sign_stop', 'bush', 'rock_small', 'trashbag', 'flower'],
  depot: ['crate', 'crate', 'barrel', 'cone', 'sign_stop', 'rock_small', 'trashbag', 'barrel'],
  canal: ['flower', 'flower', 'crate', 'barrel', 'bush', 'rock_small', 'flower', 'sign_stop'],
  stadium: ['cone', 'cone', 'sign_stop', 'rock_small', 'trashbag', 'flower', 'goalpost', 'cone'],
  plant: ['rock_small', 'rock_small', 'coalpile', 'coalpile', 'crate', 'barrel', 'cone', 'trashbag'],
  yard: ['tyrestack', 'tyrestack', 'crushedcar', 'cone', 'rock_small', 'crate', 'barrel', 'tyrestack'],
  hospital: ['flower', 'flower', 'crate', 'cone', 'hydrant', 'trashbag', 'rock_small', 'bench'],
  prison: ['rock_small', 'crate', 'cone', 'trashbag', 'barrel', 'rock_small', 'hydrant', 'cone']
};
const SMALL_FOOD_SHARE = 0.47;   // matches the old shared pool: 8 of 17 entries
// Every place can still put down any piece of street furniture, so the size-2 mix
// keeps the same shape everywhere; the district only decides what it is fond of.
// A list that dropped whole types changed which things a growing hole could eat
// and quietly broke two levels, so the base list stays complete.
const FURNITURE_BASE = ['bench', 'planter', 'lamp', 'dumpster', 'traffic_light', 'barrier', 'tree_small', 'tree_pine', 'bush_large'];
const FURNITURE_FAVOURITES = {
  suburb: ['planter', 'tree_pine', 'tree_small', 'bench'],
  downtown: ['planter', 'lamp', 'bench', 'traffic_light'],
  sunset: ['bench', 'planter', 'lamp', 'tree_pine', 'parasol'],
  night: ['lamp', 'traffic_light', 'dumpster', 'barrier'],
  harbor: ['barrier', 'dumpster', 'planter', 'traffic_light', 'container'],
  airport: ['barrier', 'lamp', 'planter', 'traffic_light', 'container'],
  site: ['barrier', 'barrier', 'cone', 'traffic_light', 'girders', 'planter'],
  snow: ['tree_pine', 'tree_pine', 'iceblock', 'planter', 'bench', 'lamp'],
  fair: ['bench', 'planter', 'stall', 'stall', 'lamp', 'traffic_light', 'tree_small'],
  depot: ['barrier', 'signal', 'signal', 'lamp', 'dumpster', 'traffic_light', 'planter'],
  canal: ['planter', 'bench', 'lamp', 'planter', 'tree_small', 'traffic_light'],
  stadium: ['bench', 'floodlight', 'bench', 'planter', 'traffic_light', 'lamp'],
  plant: ['barrier', 'pipe', 'pipe', 'dumpster', 'lamp', 'traffic_light', 'planter'],
  yard: ['crushedcar', 'crushedcar', 'dumpster', 'barrier', 'tyrestack', 'lamp'],
  hospital: ['bench', 'ambulance', 'planter', 'lamp', 'hydrant', 'bench'],
  prison: ['barrier', 'lamp', 'dumpster', 'barrier', 'bench']
};
const DISTRICT_FURNITURE = {};
for (const [k, favs] of Object.entries(FURNITURE_FAVOURITES)) DISTRICT_FURNITURE[k] = FURNITURE_BASE.concat(favs);
const PARK_POOL = ['tree_pine', 'tree_large', 'tree_small', 'bush_large', 'bush', 'bench', 'flower', 'rock_small'];
const CAR_POOL = ['car_sedan', 'car_hatch', 'car_taxi', 'car_suv', 'car_van', 'car_sedan', 'car_hatch'];
const BIG_CAR_POOL = ['truck', 'delivery', 'garbage_truck'];

// candy colours for roofs and awnings, like the concept art
const ROOF_COLORS = ['#e0574c', '#ef9a3d', '#3fa79e', '#5b86d6', '#8a63d2', '#d94f8a', '#e8c34a', '#4caf7d'];
const AWNING_COLORS = ['#ef5b5b', '#ffb23d', '#3fb6a8', '#4f8fe0', '#a06bdc', '#ef6fa8', '#63c76a'];

function hsl(hex, dl, ds = 0) {
  const c = new THREE.Color(hex);
  const h = { h: 0, s: 0, l: 0 };
  c.getHSL(h);
  return new THREE.Color().setHSL(h.h, Math.max(0, Math.min(1, h.s + ds)), Math.max(0, Math.min(1, h.l + dl)));
}

// Injects a discard into any material: a disc of ground disappears around the
// hole so the funnel underneath is visible. One distance check per fragment.
function carve(mat, uniforms) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHolePos = uniforms.uHolePos;
    shader.uniforms.uHoleR = uniforms.uHoleR;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform vec2 uHolePos;\nuniform float uHoleR;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (distance(vWPos.xz, uHolePos) < uHoleR) discard;');
  };
  mat.customProgramCacheKey = () => 'carved-ground';
  return mat;
}

function canvasTexture(size, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

export class City {
  constructor(scene, assets) {
    this.scene = scene;
    this.assets = assets;
    this.group = null;
    this.objects = [];
    this.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
    this.palette = PALETTES.day;
    this.disposables = new Set();
    this.textures = new Set();
    this.holeUniforms = { uHolePos: { value: new THREE.Vector2(0, 0) }, uHoleR: { value: 0 } };
    this.goalTower = null;
    this.driving = [];
    this.police = [];
    this.trafficRespawn = false;
    this.time = 0;
    this.low = false;
  }

  geo(g) { this.disposables.add(g); return g; }
  mat(m) { this.disposables.add(m); return m; }
  carved(m) { carve(m, this.holeUniforms); this.disposables.add(m); return m; }
  tex(t) { this.textures.add(t); return t; }

  build(level, rng, opts = {}) {
    this.low = !!opts.low;
    const cfg = level.city || {};
    const B = cfg.block || 22;
    const R = cfg.road || 8;
    const nx = cfg.blocksX || 3;
    const nz = cfg.blocksZ || 3;
    const density = cfg.buildings ?? 0.6;
    const propDensity = cfg.props ?? 1.1;
    const parkChance = cfg.parkBlocks ?? 0.12;
    const district = level.district || 'suburb';
    this.district = district;
    this.palette = PALETTES[cfg.palette] || PALETTES.day;

    this.group = new THREE.Group();
    this.group.name = 'city';
    this.scene.add(this.group);
    this.objects = [];
    this.driving = [];
    this.police = [];
    this.barriers = [];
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

    // --- tiling textures (small, tinted per district) ----------------------
    const T = this.low ? 96 : 160;
    const pavingTex = this.tex(canvasTexture(T, (ctx, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
      const n = 4;
      const cw = s / n;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const v = 236 + Math.floor(Math.random() * 19);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x * cw + 1.5, y * cw + 1.5, cw - 3, cw - 3);
        }
      }
      ctx.strokeStyle = 'rgba(120,120,120,0.25)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * cw); ctx.lineTo(s, i * cw); ctx.stroke();
      }
    }));
    pavingTex.repeat.set(Math.max(2, Math.round(B / 3.5)), Math.max(2, Math.round(B / 3.5)));

    const asphaltTex = this.tex(canvasTexture(T, (ctx, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const v = 210 + Math.floor(Math.random() * 45);
        ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
      }
    }));
    const asphaltV = asphaltTex.clone();
    asphaltV.needsUpdate = true;
    asphaltV.repeat.set(2, Math.max(4, Math.round(W / 4)));
    const asphaltH = asphaltTex.clone();
    asphaltH.needsUpdate = true;
    asphaltH.repeat.set(Math.max(4, Math.round(W / 4)), 2);
    this.tex(asphaltV); this.tex(asphaltH);
    this.tex(asphaltTex);

    // --- water + ground ----------------------------------------------------
    const waterMat = this.mat(new THREE.MeshStandardMaterial({ color: this.palette.water, roughness: 0.28, metalness: 0.08 }));
    const water = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(W + 260, W + 260)), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -4.9;
    this.group.add(water);

    // the city sits on a block of soil: the visible cross-section at the edge
    const soilMat = this.carved(new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 1 }));
    const soil = new THREE.Mesh(this.geo(new THREE.BoxGeometry(W + 12, 4.0, W + 12)), soilMat);
    soil.position.y = -2.6;
    soil.receiveShadow = true;
    this.group.add(soil);

    const groundMat = this.carved(new THREE.MeshStandardMaterial({ color: this.palette.ground, roughness: 1 }));
    const ground = new THREE.Mesh(this.geo(new THREE.BoxGeometry(W + 12, 0.6, W + 12)), groundMat);
    ground.position.y = -0.3;
    ground.receiveShadow = true;
    this.group.add(ground);

    // --- roads -------------------------------------------------------------
    const roadMatV = this.carved(new THREE.MeshStandardMaterial({ color: this.palette.road, map: asphaltV, roughness: 0.95 }));
    const roadMatH = this.carved(new THREE.MeshStandardMaterial({ color: this.palette.road, map: asphaltH, roughness: 0.95 }));
    const roadGeoV = this.geo(new THREE.BoxGeometry(R, 0.1, W));
    const roadGeoH = this.geo(new THREE.BoxGeometry(W, 0.1, R));
    for (const x of roadX) {
      const m = new THREE.Mesh(roadGeoV, roadMatV);
      m.position.set(x, 0.05, 0);
      m.receiveShadow = true;
      this.group.add(m);
    }
    for (const z of roadZ) {
      const m = new THREE.Mesh(roadGeoH, roadMatH);
      m.position.set(0, 0.05, z);
      m.receiveShadow = true;
      this.group.add(m);
    }

    // kerb strips give the asphalt a crisp edge
    const curbMat = this.carved(new THREE.MeshStandardMaterial({ color: this.palette.curb, roughness: 0.95 }));
    const curbGeoV = this.geo(new THREE.BoxGeometry(0.35, 0.16, W));
    const curbGeoH = this.geo(new THREE.BoxGeometry(W, 0.16, 0.35));
    for (const x of roadX) {
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(curbGeoV, curbMat);
        m.position.set(x + s * (R / 2 + 0.15), 0.08, 0);
        this.group.add(m);
      }
    }
    for (const z of roadZ) {
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(curbGeoH, curbMat);
        m.position.set(0, 0.08, z + s * (R / 2 + 0.15));
        this.group.add(m);
      }
    }

    // lane dashes
    const dashMat = this.carved(new THREE.MeshStandardMaterial({ color: this.palette.line, roughness: 0.9 }));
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
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, Math.max(1, dashPositions.length));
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
    this.group.add(dashes);

    // crosswalks
    const cwMat = this.carved(new THREE.MeshStandardMaterial({ color: this.palette.line, roughness: 0.9 }));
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
    const crosses = new THREE.InstancedMesh(cwGeo, cwMat, Math.max(1, cw.length));
    cw.forEach(([x, z, ry], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      v3.set(x, 0.11, z);
      m4.compose(v3, q, one);
      crosses.setMatrixAt(i, m4);
    });
    crosses.instanceMatrix.needsUpdate = true;
    this.group.add(crosses);

    // --- blocks ------------------------------------------------------------
    const parkGrid = [];
    for (let i = 0; i < nx; i++) {
      parkGrid[i] = [];
      for (let j = 0; j < nz; j++) parkGrid[i][j] = rng() < parkChance;
    }
    const isPark = (i, j) => parkGrid[i][j];

    const walkGeo = this.geo(new THREE.BoxGeometry(B + 0.8, 0.14, B + 0.8));
    const grassGeo = this.geo(new THREE.BoxGeometry(B - 1.6, 0.05, B - 1.6));
    const grassMat = this.carved(new THREE.MeshStandardMaterial({ color: this.palette.grass, roughness: 1 }));
    const walkMats = [0, 1, 2].map((k) => this.carved(new THREE.MeshStandardMaterial({
      color: k === 0 ? this.palette.paving : k === 1 ? this.palette.pavingAlt : hsl(this.palette.paving, -0.05, 0.03),
      map: pavingTex,
      roughness: 1
    })));

    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const cx = blockX[i];
        const cz = blockZ[j];
        const walk = new THREE.Mesh(walkGeo, walkMats[(i + j) % 3]);
        walk.position.set(cx, 0.07, cz);
        walk.receiveShadow = true;
        this.group.add(walk);

        if (isPark(i, j)) {
          const g = new THREE.Mesh(grassGeo, grassMat);
          g.position.set(cx, 0.155, cz);
          g.receiveShadow = true;
          this.group.add(g);
        }
      }
    }

    // --- start point -------------------------------------------------------
    const startX = roadX[Math.min(1, roadX.length - 1)];
    const startZ = roadZ[Math.min(1, roadZ.length - 1)];
    this.startPoint = { x: startX, z: startZ };
    // Block grid, kept for block-coverage goals: which cell of the city a thing is in.
    this.blockX = blockX.slice();
    this.blockZ = blockZ.slice();
    const starterPool = ['cone', 'cone', 'flower', 'rock_small', 'bush', 'sign_stop', 'cone', 'flower'];
    // Seven free props instead of twelve: the opening is a decision about which way
    // to swim, not a starter course laid out around the hole.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rng() * 0.4;
      const rad = 2.1 + rng() * 2.6;
      const id = starterPool[i % starterPool.length];
      const entry = this.assets.get(id);
      if (entry) this.addObject(entry, startX + Math.cos(a) * rad, startZ + Math.sin(a) * rad, rng() * 6, { y: 0.11 });
    }
    // Guarantee food at the start. A generated level whose opening props land under
    // buildings leaves the hole unable to eat anything at all, and the level is then
    // impossible through no fault of the player. Count what is actually edible in
    // reach and top it up in a wider ring if the opening came up short.
    let edibleNear = this.objects.filter((o) => o.req <= 1.5 && Math.hypot(o.x - startX, o.z - startZ) < 14).length;
    for (let i = 0; edibleNear < 6 && i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rng() * 0.3;
      const rad = 3.4 + (i % 4) * 1.9;
      const id = starterPool[i % starterPool.length];
      const entry = this.assets.get(id);
      if (!entry) continue;
      const obj = this.addObject(entry, startX + Math.cos(a) * rad, startZ + Math.sin(a) * rad, rng() * 6, { y: 0.11 });
      if (obj) edibleNear++;
    }

    // --- buildings ---------------------------------------------------------
    const pool = BUILDING_POOLS[district] || BUILDING_POOLS.suburb;
    let buildingIndex = 0;
    // One signature building per place, on the block farthest from the start so a
    // player meets it as they work up the map. It takes the place of a corner
    // building rather than being added on top, so counts and goals do not move.
    const LANDMARKS = { harbor: 'crane', sunset: 'lighthouse', downtown: 'clocktower', night: 'neonsign', airport: 'controltower', site: 'towercrane', snow: 'snowman', fair: 'ferriswheel', depot: 'watertower', canal: 'domechurch', stadium: 'stadium', plant: 'coolingtower', yard: 'carcrusher', hospital: 'hospital', prison: 'prison' };
    const landmarkEntry = this.assets.get(LANDMARKS[district]);
    let lmX = -1, lmZ = -1, lmBest = -1, lmSlot = null;
    if (landmarkEntry) {
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          if (isPark(i, j)) continue;
          const d = Math.hypot(blockX[i] - startX, blockZ[j] - startZ);
          if (d > lmBest) { lmBest = d; lmX = i; lmZ = j; }
        }
      }
    }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        if (isPark(i, j)) continue;
        const cx = blockX[i];
        const cz = blockZ[j];
        const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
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
            this.decorateBuilding(obj, entry, rng);
            if (landmarkEntry && i === lmX && j === lmZ && c === 0) lmSlot = { x, z, rot, obj };
            buildingIndex++;
          }
        }
      }
    }

    // Swap the chosen corner for the landmark after the city is laid out, so the
    // seeded stream and every object count stay exactly as they were. Building it
    // inside the loop changed how the rest of the city fell out and stalled levels.
    if (landmarkEntry && lmSlot && lmSlot.obj) {
      const dead = lmSlot.obj;
      const di = this.objects.indexOf(dead);
      if (di >= 0) this.objects.splice(di, 1);
      if (dead.group && dead.group.parent) dead.group.parent.remove(dead.group);
      // The wheel only reads as a wheel if its disc faces the camera, so it is
      // turned to the camera azimuth instead of the block's own rotation.
      const lmRot = landmarkEntry.id === 'ferriswheel' ? Math.atan2(0.58, 0.84) : lmSlot.rot;
      // The water tower belongs on the outside edge of the yard, not on the corner
      // of a block where four roads meet: pushed out along its own direction from
      // the middle until it is clear of the junction.
      let lx = lmSlot.x, lz = lmSlot.z;
      if (landmarkEntry.id === 'watertower') {
        // the slot is a building corner, which on a yard sits on a junction; walk it
        // most of the way to its own block centre so the legs stand on open ground
        const bi = this.blockAt(lx, lz);
        if (bi >= 0) {
          const i2 = Math.floor(bi / this.blockZ.length), j2 = bi % this.blockZ.length;
          lx += (this.blockX[i2] - lx) * 0.72;
          lz += (this.blockZ[j2] - lz) * 0.72;
        }
      }
      const lobj = this.addObject(landmarkEntry, lx, lz, lmRot, { static: true });
      if (lobj) { lobj.isBuilding = true; lobj.isLandmark = true; this.landmark = lobj; }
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
            // one draw, split by share, so the seeded stream is unchanged by the split
            const d = rng();
            let id;
            if (park) {
              id = PARK_POOL[Math.floor(d * PARK_POOL.length)];
            } else if (d < SMALL_FOOD_SHARE) {
              const small = SMALL_FOOD[district] || SMALL_FOOD.suburb;
              id = small[Math.floor((d / SMALL_FOOD_SHARE) * small.length)];
            } else {
              const furn = DISTRICT_FURNITURE[district] || DISTRICT_FURNITURE.suburb;
              id = furn[Math.floor(((d - SMALL_FOOD_SHARE) / (1 - SMALL_FOOD_SHARE)) * furn.length)];
            }
            const entry = this.assets.get(id);
            if (!entry) continue;
            if (!park && this.nearBuilding(x, z, 3.2)) continue;
            this.addObject(entry, x, z, rng() * Math.PI * 2);
          }
        }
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

    // --- apron -------------------------------------------------------------
    // An airport block is mostly empty tarmac, which looks wrong with nothing on
    // it. Aircraft and coaches parked in the block centres give the place its
    // scale, and something worth growing for.
    if (district === 'airport' || district === 'site') {
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          if (rng() > (district === 'airport' ? 0.42 : 0.34)) continue;
          const cx = blockX[i];
          const cz = blockZ[j];
          if (this.nearBuilding(cx, cz, 5.4)) continue;
          const roll = rng();
          const id = district === 'airport'
            ? (roll < 0.72 ? 'plane' : 'bus')
            : (roll < 0.62 ? 'mixer' : roll < 0.85 ? 'girders' : 'dirtpile');
          const entry = this.assets.get(id);
          if (!entry) continue;
          const rot = (rng() < 0.5 ? 0 : Math.PI / 2) + (rng() - 0.5) * 0.18;
          this.addObject(entry, cx + (rng() - 0.5) * 3, cz + (rng() - 0.5) * 3, rot);
        }
      }
    }

    // --- sidings -----------------------------------------------------------
    // A rail yard is a train, a row of wagons, then a gap. Putting the vehicles
    // in rows along a road line is what makes the place read as a yard instead
    // of a car park with a long blue car in it.
    if (district === 'depot' || district === 'canal') {
      const lines = [];
      for (const x of roadX) lines.push({ vertical: true, line: x });
      for (const z of roadZ) lines.push({ vertical: false, line: z });
      for (const ln of lines) {
        if (rng() > (district === 'canal' ? 0.62 : 0.55)) continue;
        const dir = rng() < 0.5 ? 1 : -1;
        const lane = dir * (R / 4 + 1.2);
        const count = district === 'canal' ? 1 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 3);
        const startAlong = (rng() - 0.5) * W * 0.5;
        const rot = ln.vertical ? (dir > 0 ? Math.PI : 0) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        for (let k = 0; k < count; k++) {
          const along = startAlong + k * 8.6;
          const x = ln.vertical ? ln.line + lane : along;
          const z = ln.vertical ? along : ln.line + lane;
          if (Math.abs(x) > W * 0.46 || Math.abs(z) > W * 0.46) continue;
          if (this.nearBuilding(x, z, 3.2)) continue;
          const entry = this.assets.get(district === 'canal' ? 'boat' : (k === 0 ? 'train' : 'wagon'));
          if (!entry) continue;
          this.addObject(entry, x, z, rot);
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
    // in the canal town the roads are water, so what is parked on them is a boat
    const canalTown = district === 'canal';
    for (let k = 0; k < carBudget; k++) {
      const [x, z, rot] = candidates[k];
      const id = canalTown ? 'boat' : CAR_POOL[Math.floor(rng() * CAR_POOL.length)];
      const entry = this.assets.get(id);
      if (entry) this.addObject(entry, x, z, rot, { y: canalTown ? 0.05 : 0.11 });
    }
    for (let k = 0; k < Math.max(1, Math.round(nx * 0.8)); k++) {
      const entry = this.assets.get(canalTown ? 'boat' : BIG_CAR_POOL[k % BIG_CAR_POOL.length]);
      const x = roadX[Math.floor(rng() * roadX.length)];
      const z = (rng() - 0.5) * W * 0.75;
      if (entry) this.addObject(entry, x + (R / 2 - 1.6), z, 0, { y: 0.11 });
    }
    for (let k = 0; k < traffic; k++) {
      const id = district === 'canal' ? 'boat' : CAR_POOL[Math.floor(rng() * CAR_POOL.length)];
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
      obj.driving = { vertical, line, lane, dir, span, speed: district === 'canal' ? 1.6 + rng() * 1.4 : 3.2 + rng() * 2.6 };
      obj.x = vertical ? line + lane * dir : (rng() - 0.5) * span * 2;
      obj.z = vertical ? (rng() - 0.5) * span * 2 : line + lane * dir;
      obj.group.position.set(obj.x, 0.11, obj.z);
      this.driving.push(obj);
    }

    // --- weather -----------------------------------------------------------
    // Frostfield gets falling snow. It costs one draw call and a few hundred
    // points, it never touches gameplay, and it is the cheapest way to make a
    // place feel like somewhere rather than a colour swap.
    if (district === 'snow') {
      const COUNT = this.low ? 260 : 600;
      const pos = new Float32Array(COUNT * 3);
      const drift = new Float32Array(COUNT);
      for (let k = 0; k < COUNT; k++) {
        pos[k * 3] = (rng() - 0.5) * 44;
        pos[k * 3 + 1] = rng() * 22 + 1;
        pos[k * 3 + 2] = (rng() - 0.5) * 44;
        drift[k] = 0.4 + rng() * 0.9;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const flake = this.flakeTexture();
      const mat = new THREE.PointsMaterial({
        size: 1.8, map: flake, transparent: true, opacity: 0.92, depthWrite: false,
        sizeAttenuation: true, color: '#ffffff'
      });
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      this.group.add(points);
      this.snow = { points, geo, pos, drift, count: COUNT, span: 44, top: 23 };
    }

    // --- distant skyline ---------------------------------------------------
    const silGroup = new THREE.Group();
    const silMats = this.palette.silhouettes.map((c) => this.mat(new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true })));
    const silGeo = this.geo(new THREE.BoxGeometry(1, 1, 1));
    const ringR = W * 1.18;
    for (let k = 0; k < 46; k++) {
      const a = (k / 46) * Math.PI * 2 + rng() * 0.08;
      const r = ringR + (rng() - 0.5) * W * 0.22;
      const h = 5 + rng() * 13;
      const w = 3 + rng() * 5;
      const m = new THREE.Mesh(silGeo, silMats[k % silMats.length]);
      m.position.set(Math.cos(a) * r, h / 2 - 0.55, Math.sin(a) * r);
      m.scale.set(w, h, w * (0.7 + rng() * 0.6));
      m.rotation.y = rng() * Math.PI;
      silGroup.add(m);
    }
    this.group.add(silGroup);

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

  /** Roof slab and a candy awning on the street face. */
  decorateBuilding(obj, entry, rng) {
    if (obj.group.userData.fallback) return;
    const f = entry.footprint;
    const h = obj.group.userData.height || f;
    const roofColor = ROOF_COLORS[Math.floor(rng() * ROOF_COLORS.length)];

    if (entry.category === 'building') {
      const roofGeo = this.geo(new THREE.BoxGeometry(f * 0.72, 0.4, f * 0.72));
      const roofMat = this.mat(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.85, flatShading: true }));
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = h - 0.45;
      roof.castShadow = false;
      obj.group.add(roof);

      if (!this.low && rng() < 0.85) {
        const w = Math.min(f * 0.95, 6.0);
        const awnGeo = this.geo(new THREE.BoxGeometry(w, 0.18, 1.35));
        const awnMat = this.mat(new THREE.MeshStandardMaterial({ color: AWNING_COLORS[Math.floor(rng() * AWNING_COLORS.length)], roughness: 0.8, flatShading: true }));
        const awning = new THREE.Mesh(awnGeo, awnMat);
        awning.position.set(0, 2.6, f / 2 - 0.1);
        awning.rotation.x = -0.32;
        awning.castShadow = false;
        obj.group.add(awning);
      }
    }
  }

  nearBuilding(x, z, pad) {
    for (const o of this.objects) {
      if (!o.isBuilding) continue;
      if (Math.hypot(o.x - x, o.z - z) < o.radius + pad) return true;
    }
    return false;
  }

  /** Index of the block a world position belongs to, or -1 outside the grid. */
  blockAt(x, z) {
    if (!this.blockX || !this.blockZ) return -1;
    const bi = this.blockX.reduce((best, bx, i) => (Math.abs(bx - x) < Math.abs(this.blockX[best] - x) ? i : best), 0);
    const bj = this.blockZ.reduce((best, bz, i) => (Math.abs(bz - z) < Math.abs(this.blockZ[best] - z) ? i : best), 0);
    return bi * this.blockZ.length + bj;
  }

  /** A soft round dot for the snow, drawn once into a canvas. */
  flakeTexture() {
    if (this._flake) return this._flake;
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this._flake = tex;
    if (this.textures) this.textures.add(tex);
    return tex;
  }

  addObject(entry, x, z, rotY = 0, opts = {}) {
    const group = this.assets.create(entry, this.objects.length);
    const baseY = opts.y !== undefined ? opts.y : 0.17;
    if ((entry.category === 'building' || entry.category === 'house') && !group.userData.fallback && !group.userData.procedural) {
      const hue = BUILDING_HUES[Math.floor(Math.random() * BUILDING_HUES.length)];
      // in the snow the roofs are under a layer of it: same variety, almost no colour
      const tint = this.district === 'snow'
        ? new THREE.Color().setHSL(hue, 0.16, 0.93)
        : new THREE.Color().setHSL(hue, 0.8, 0.76);
      group.traverse((n) => {
        if (!n.isMesh) return;
        const mats = Array.isArray(n.material) ? n.material : [n.material];
        const cloned = mats.map((m) => {
          const c = m.clone();
          c.color = tint.clone();
          if (c.emissive) c.emissive = tint.clone().multiplyScalar(0.05);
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
    this.respawnTraffic(dt);
    if (this.snow) {
      const { pos, drift, count, span, top } = this.snow;
      // the field follows the player, so the snow is dense where it is looked at
      this.snow.points.position.set(hole.x, 0, hole.z);
      for (let k = 0; k < count; k++) {
        const i3 = k * 3;
        pos[i3 + 1] -= drift[k] * dt * 2.4;
        pos[i3] += Math.sin(this.time * 0.7 + k) * dt * 0.35;
        if (pos[i3 + 1] < 0.2) {
          pos[i3 + 1] = top;
          pos[i3] = (Math.random() - 0.5) * span;
          pos[i3 + 2] = (Math.random() - 0.5) * span;
        }
      }
      this.snow.geo.attributes.position.needsUpdate = true;
    }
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

  /**
   * Traffic is the only renewable car supply, so when a level counts cars the
   * swallowed ones drive back in from the edge of the map after a short gap.
   * Without this a long level simply runs out of cars and the counter stalls.
   */
  respawnTraffic(dt) {
    if (!this.trafficRespawn) return;
    for (const o of this.driving) {
      if (o.state !== 'gone') continue;
      o.respawn = (o.respawn || 0) + dt;
      if (o.respawn < 2.5) continue;
      o.respawn = 0;
      const d = o.driving;
      o.state = 'idle';
      o.wobble = 0;
      o.group.visible = true;
      o.group.scale.setScalar(1);
      o.group.rotation.z = 0;
      o.group.position.y = 0.11;
      // drive back in from the edge it would have entered from
      o.x = d.vertical ? d.line + d.lane * d.dir : -d.dir * d.span;
      o.z = d.vertical ? -d.dir * d.span : d.line + d.lane * d.dir;
      o.group.position.x = o.x;
      o.group.position.z = o.z;
    }
  }

  /** Static barricades: they block a small hole and are smashed by a big one. */
  buildBarriers(hole, count = 8) {
    const { roadX, roadZ } = this.layout;
    const red = this.mat(new THREE.MeshStandardMaterial({ color: '#e03a3a', roughness: 0.7 }));
    const white = this.mat(new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.7 }));
    const legMat = this.mat(new THREE.MeshStandardMaterial({ color: '#4a4a55', roughness: 0.9 }));
    const barGeo = this.geo(new THREE.BoxGeometry(4.0, 0.55, 0.34));
    const segGeo = this.geo(new THREE.BoxGeometry(0.62, 0.57, 0.36));
    const legGeo = this.geo(new THREE.BoxGeometry(0.32, 1.05, 0.32));
    const spots = [];
    for (let i = 0; i < roadX.length; i++) {
      for (let j = 0; j < roadZ.length; j++) {
        const x = roadX[i];
        const z = roadZ[j];
        if (Math.hypot(x - hole.x, z - hole.z) < 24) continue;
        spots.push([x, z]);
      }
    }
    const picked = [];
    for (const sp of spots) {
      if (picked.every((p) => Math.hypot(p[0] - sp[0], p[1] - sp[1]) > 34)) picked.push(sp);
      if (picked.length >= count) break;
    }
    picked.forEach(([x, z], idx) => {
      const g = new THREE.Group();
      const bar = new THREE.Mesh(barGeo, red);
      bar.position.y = 1.05;
      g.add(bar);
      for (let k = -1; k <= 1; k++) {
        const seg = new THREE.Mesh(segGeo, white);
        seg.position.set(k * 1.28, 1.05, 0);
        g.add(seg);
      }
      for (const sx of [-1.65, 1.65]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(sx, 0.52, 0);
        g.add(leg);
      }
      const rot = idx % 2 === 0 ? 0 : Math.PI / 2;
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      this.group.add(g);
      this.barriers.push({
        group: g, x, z, rot,
        hw: rot === 0 ? 2.0 : 0.35, hd: rot === 0 ? 0.35 : 2.0,
        req: 1.9, state: 'idle', flash: 0, radius: 2.0,
        sizeClass: 3, points: 60, entry: { id: 'barrier' }
      });
    });
    return this.barriers.length;
  }

  /** A barricade stops a small hole dead; a big one eats it. */
  blockHole(hole) {
    for (const b of this.barriers) {
      if (b.state !== 'idle') continue;
      const dx = hole.x - b.x;
      const dz = hole.z - b.z;
      const reach = hole.radius * 0.92;
      if (Math.abs(dx) > b.hw + reach || Math.abs(dz) > b.hd + reach) continue;
      if (hole.radius >= b.req) {
        b.state = 'swallow';
        b.t = 0;
        if (this.onBarrierSmash) this.onBarrierSmash(b);
        continue;
      }
      const px = b.hw + reach - Math.abs(dx);
      const pz = b.hd + reach - Math.abs(dz);
      if (px < pz) {
        hole.pos.x += (dx >= 0 ? 1 : -1) * px;
        hole.vel.x = 0;
      } else {
        hole.pos.y += (dz >= 0 ? 1 : -1) * pz;
        hole.vel.y = 0;
      }
      if (b.flash <= 0) {
        b.flash = 0.4;
        if (this.onBarrierHit) this.onBarrierHit(b);
      }
    }
  }

  updateBarriers(dt) {
    for (const b of this.barriers) {
      if (b.state === 'swallow') {
        b.t += dt;
        const k = Math.min(1, b.t / 0.3);
        b.group.scale.setScalar(1 - k);
        b.group.position.y = -k * 1.2;
        if (k >= 1) b.group.visible = false;
      } else if (b.flash > 0) {
        b.flash -= dt;
        b.group.position.y = Math.abs(Math.sin(b.flash * 30)) * 0.08;
      } else {
        b.group.position.y = 0;
      }
    }
  }

  /** Police units spawn from the edges once the hole is worth chasing. */
  spawnPolice(count, hole, speed = 7.2) {
    const entry = this.assets.get('police');
    if (!entry) return 0;
    const W = this.layout.W;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.7;
      const x = Math.max(this.bounds.minX + 3, Math.min(this.bounds.maxX - 3, hole.x + Math.cos(a) * W * 0.34));
      const z = Math.max(this.bounds.minZ + 3, Math.min(this.bounds.maxZ - 3, hole.z + Math.sin(a) * W * 0.34));
      const obj = this.addObject(entry, x, z, 0, { y: 0.11 });
      if (!obj) continue;
      obj.isPolice = true;
      obj.speed = speed;
      obj.hitCooldown = 0;
      obj.group.userData.police = true;
      this.police.push(obj);
    }
    return this.police.length;
  }

  updatePolice(dt, hole) {
    for (const o of this.police) {
      if (o.state !== 'idle') continue;
      if (o.hitCooldown > 0) o.hitCooldown -= dt;
      const dx = hole.x - o.x;
      const dz = hole.z - o.z;
      const d = Math.hypot(dx, dz) || 1;
      // speed up a little when the hole is close, so they can cut it off
      const sp = o.speed * (d < 14 ? 1.18 : 1);
      o.x += (dx / d) * sp * dt;
      o.z += (dz / d) * sp * dt;
      o.x = Math.max(this.bounds.minX, Math.min(this.bounds.maxX, o.x));
      o.z = Math.max(this.bounds.minZ, Math.min(this.bounds.maxZ, o.z));
      o.group.position.set(o.x, 0.11, o.z);
      o.group.rotation.y = Math.atan2(dx, dz);
      o.group.position.y = 0.11 + Math.abs(Math.sin(this.time * 9 + o.x)) * 0.03;
    }
  }

  /**
   * Any building between the camera and the hole turns translucent so the
   * player can always see the vortex. Pure segment/cylinder maths: no raycasts.
   */
  updateOcclusion(cam, hole) {
    if (!this.ghostMat) {
      this.ghostMat = new THREE.MeshStandardMaterial({
        color: '#a9c2ff', roughness: 1, transparent: true, opacity: 0.26,
        depthWrite: false, side: THREE.DoubleSide
      });
    }
    const cx = cam.position.x;
    const cy = cam.position.y;
    const cz = cam.position.z;
    const dx = hole.x - cx;
    const dz = hole.z - cz;
    const dd = dx * dx + dz * dz || 1;
    for (const o of this.objects) {
      // every building tall enough to hide the hole, not just the biggest: a
      // three-storey villa between the camera and the hole hides it just as well
      const tall = o.sizeClass >= 3 && o.state === 'idle' && (o.group.userData.height || 9) > 4;
      let hit = false;
      if (tall) {
        const t = ((o.x - cx) * dx + (o.z - cz) * dz) / dd;
        // a building hides the hole with its CORNER as often as its centre, so
        // the test uses the footprint's half-diagonal (r * sqrt 2) rather than
        // 0.9 of the radius, which let corners cover the hole invisibly
        const r = (o.radius || 3.2) * 1.4;
        const h = o.group.userData.height || 9;
        // the hole standing inside the footprint: the walls are around it, so the
        // building always counts as in the way no matter where its centre projects
        const holeDist = Math.hypot(hole.x - o.x, hole.z - o.z);
        // The camera sits about a hundred units up, so the ray test alone only
        // catches buildings the hole is inside. Anything standing right next to
        // the hole is what actually covers it on screen, so that counts too.
        const nearHole = holeDist < hole.radius + (o.radius || 3.2) * 1.9;
        if (nearHole && h > 3) {
          hit = true;
        } else if (t > 0.02 && t < 1.02) {
          const px = cx + dx * t;
          const pz = cz + dz * t;
          if ((px - o.x) * (px - o.x) + (pz - o.z) * (pz - o.z) < r * r) {
            const y = cy + (0.2 - cy) * t;
            if (y < h) hit = true;
          }
        }
      }
      if (hit !== !!o.ghost) this.setGhost(o, hit);
    }
  }

  /**
   * A building in the way is hidden outright rather than turned to glass. A
   * translucent copy of a skyscraper shows every face and every window through
   * every other one, which on a phone reads as a glass box over the street -
   * worse than the problem it solved. Invisible is honest; nearly right is not.
   */
  setGhost(o, on) {
    o.group.visible = !on;
    o.ghost = on;
  }

  setHoleCarve(x, z, r) {
    this.holeUniforms.uHolePos.value.set(x, z);
    this.holeUniforms.uHoleR.value = r;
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
    for (const t of this.textures) t.dispose();
    this.textures.clear();
    this.group = null;
    this.objects = [];
    this.driving = [];
    this.police = [];
    this.barriers = [];
    this.goalTower = null;
    this.goalRing = null;
  }
}

const BUILDING_HUES = [0.06, 0.0, 0.58, 0.33, 0.75, 0.13, 0.48, 0.9];
