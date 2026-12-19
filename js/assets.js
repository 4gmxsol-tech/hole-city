/* ==========================================================================
   assets.js - manifest, GLB loading, normalisation and procedural fallbacks.
   Every model comes from a CC0 Kenney kit (see CREDITS.md). If a file is
   missing or fails to load we build a coloured primitive of the same size
   class, so the city never breaks because of an asset.
   ========================================================================== */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fetchJson } from './net.js?v=132';

const FALLBACK_COLORS = ['#e2725f', '#5f86d9', '#63bf8a', '#d9a95f', '#a97fd9', '#5fb8c8'];

export class Assets {
  constructor() {
    this.entries = [];
    this.byId = new Map();
    this.templates = new Map();
    this.failed = new Set();
    this.loader = new GLTFLoader();
    this.sizeClasses = [];
  }

  async load(onProgress) {
    const data = await fetchJson('data/assets.json', { cache: 'no-cache' });
    this.sizeClasses = data.sizeClasses || [];
    this.entries = data.assets || [];
    this.entries.forEach((e) => this.byId.set(e.id, e));

    let done = 0;
    const total = this.entries.length;
    await Promise.all(this.entries.map(async (entry) => {
      // a retry after a failed boot only fetches what is still missing
      if (this.templates.has(entry.id)) { done++; if (onProgress) onProgress(done / total); return; }
      if (entry.procedural) {
        this.templates.set(entry.id, this.buildProcedural(entry));
        done++; if (onProgress) onProgress(done / total);
        return;
      }
      try {
        const gltf = await this.loader.loadAsync(entry.file);
        this.templates.set(entry.id, this.prepare(gltf.scene, entry));
      } catch (err) {
        this.failed.add(entry.id);
        console.warn('[assets] missing model, using fallback:', entry.id, entry.file);
      }
      done++;
      if (onProgress) onProgress(done / total);
    }));
  }

  prepare(scene, entry) {
    const root = new THREE.Group();
    root.name = entry.id;
    const inner = scene;

    let rotY = entry.rotY || 0;
    inner.rotation.y = rotY;
    inner.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());

    // Cars and trucks from Kenney are modelled along X. Turn them so the long
    // axis runs along Z (the direction of the roads).
    if ((entry.category === 'car' || entry.category === 'truck') && size.x > size.z) {
      rotY += Math.PI / 2;
      inner.rotation.y = rotY;
      inner.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(inner);
    }

    const s = box.getSize(new THREE.Vector3());
    const scale = entry.footprint / Math.max(0.001, Math.max(s.x, s.z));
    inner.scale.setScalar(scale);
    inner.updateMatrixWorld(true);

    box = new THREE.Box3().setFromObject(inner);
    const center = box.getCenter(new THREE.Vector3());
    inner.position.x -= center.x;
    inner.position.z -= center.z;
    inner.position.y -= box.min.y;

    inner.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = entry.sizeClass >= 2;
      node.receiveShadow = false;
      node.frustumCulled = true;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.magFilter = THREE.NearestFilter;
          mat.map.minFilter = THREE.LinearMipmapLinearFilter;
        }
        mat.roughness = Math.min(1, (mat.roughness ?? 0.8) + 0.1);
        mat.metalness = 0;
      }
    });

    root.add(inner);
    root.userData.height = box.max.y - box.min.y;
    return root;
  }

  /**
   * Small street props built from primitives instead of a model file. A crate or
   * a hydrant is three boxes and a cylinder; shipping a 100 KB mesh for it would
   * spend the size budget on something a phone cannot even resolve on screen.
   */
  buildProcedural(entry) {
    const g = new THREE.Group();
    g.name = entry.id;
    const c = entry.color || '#c98a4b';
    const mat = () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.05, flatShading: true });
    const add = (geo, x, y, z, extra) => {
      const m = new THREE.Mesh(geo, mat());
      m.position.set(x, y, z);
      if (extra) extra(m);
      m.castShadow = entry.sizeClass >= 2;
      g.add(m);
      return m;
    };
    switch (entry.procedural) {
      case 'crate': {
        add(new THREE.BoxGeometry(1.0, 0.8, 1.0), 0, 0.4, 0);
        add(new THREE.BoxGeometry(1.04, 0.1, 1.04), 0, 0.62, 0);
        add(new THREE.BoxGeometry(1.04, 0.1, 1.04), 0, 0.2, 0);
        g.userData.height = 0.8;
        break;
      }
      case 'barrel': {
        add(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 10), 0, 0.5, 0);
        add(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 10), 0, 0.72, 0);
        add(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 10), 0, 0.26, 0);
        g.userData.height = 1.0;
        break;
      }
      case 'buoy': {
        add(new THREE.CylinderGeometry(0.36, 0.3, 0.7, 10), 0, 0.35, 0);
        add(new THREE.SphereGeometry(0.3, 10, 8), 0, 0.78, 0);
        add(new THREE.ConeGeometry(0.12, 0.28, 8), 0, 1.06, 0);
        g.userData.height = 1.2;
        break;
      }
      case 'mailbox': {
        add(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 8), 0, 0.37, 0);
        add(new THREE.BoxGeometry(0.55, 0.34, 0.4), 0, 0.9, 0);
        g.userData.height = 1.07;
        break;
      }
      case 'hydrant': {
        add(new THREE.CylinderGeometry(0.19, 0.22, 0.62, 10), 0, 0.31, 0);
        add(new THREE.SphereGeometry(0.19, 10, 8), 0, 0.66, 0);
        add(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 8), 0, 0.5, 0, (m) => { m.rotation.z = Math.PI / 2; });
        g.userData.height = 0.8;
        break;
      }
      case 'trashbag': {
        add(new THREE.SphereGeometry(0.4, 10, 8), 0, 0.32, 0, (m) => { m.scale.set(1, 0.8, 1); });
        add(new THREE.ConeGeometry(0.14, 0.2, 6), 0, 0.66, 0);
        g.userData.height = 0.75;
        break;
      }
      case 'parasol': {
        add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), 0, 0.8, 0);
        add(new THREE.ConeGeometry(1.1, 0.45, 8), 0, 1.7, 0);
        g.userData.height = 1.95;
        break;
      }
      case 'crane': {
        const steel = '#c8d0d8';
        const paint = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.15, flatShading: true });
        const beam = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
        beam(3.0, 0.5, 3.0, 0, 0.25, 0);              // base pad
        beam(1.1, 9.0, 1.1, 0, 4.9, 0);               // tower
        beam(0.7, 8.0, 0.7, 0.9, 4.9, 0);             // second leg
        beam(8.6, 0.6, 0.9, 2.2, 9.4, 0);             // jib
        beam(2.4, 0.8, 1.2, -2.2, 9.4, 0);            // counterweight
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 5), paint);
        cable.position.set(5.6, 6.9, 0); cable.castShadow = true; g.add(cable);
        const hook = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), new THREE.MeshStandardMaterial({ color: steel, roughness: 0.8, flatShading: true }));
        hook.position.set(5.6, 4.3, 0); hook.castShadow = true; g.add(hook);
        g.userData.height = 9.8;
        break;
      }
      case 'lighthouse': {
        // Read from directly above: the camera sees the cap and the lamp, not the
        // tower's profile, so the wide red cap and the glowing lantern are the point.
        const white = new THREE.MeshStandardMaterial({ color: '#f7f4ea', roughness: 0.9, flatShading: true });
        const red = new THREE.MeshStandardMaterial({ color: '#e0453a', roughness: 0.85, flatShading: true });
        const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.7, 12), white); base.position.y = 0.35; g.add(base);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.9, 11.0, 12), white); tower.position.y = 6.2; tower.castShadow = true; g.add(tower);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 1.6, 12), red); band.position.y = 6.4; g.add(band);
        const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.35, 12), red); gallery.position.y = 11.9; gallery.castShadow = true; g.add(gallery);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.5, 12), new THREE.MeshStandardMaterial({ color: '#fff3bd', emissive: '#ffcf3a', emissiveIntensity: 2.2, roughness: 0.4 }));
        lamp.position.y = 12.8; g.add(lamp);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.7, 12), red); cap.position.y = 14.3; cap.castShadow = true; g.add(cap);
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 6), new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffd24a', emissiveIntensity: 1.6 }));
        beacon.position.y = 15.6; g.add(beacon);
        g.userData.height = 16.0;
        break;
      }
      case 'clocktower': {
        // A clock face on all four sides and a bright pyramid on top: from above the
        // roof is what you see, so the tower is thin, tall, and topped in colour.
        const stone = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true });
        const dark = new THREE.MeshStandardMaterial({ color: '#33384a', roughness: 0.8, flatShading: true });
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 13.0, 2.6), stone); body.position.y = 6.5; body.castShadow = true; g.add(body);
        const collar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 3.2), stone); collar.position.y = 12.9; g.add(collar);
        const faceMat = new THREE.MeshStandardMaterial({ color: '#fbf7ea', emissive: '#e8dca8', emissiveIntensity: 0.35, roughness: 0.6 });
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          const face = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.24, 14), faceMat);
          face.rotation.x = Math.PI / 2;
          face.rotation.z = a;
          face.position.set(Math.sin(a) * 1.32, 11.4, Math.cos(a) * 1.32);
          g.add(face);
          const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.1), dark);
          hand.position.set(Math.sin(a) * 1.48, 11.6, Math.cos(a) * 1.48);
          g.add(hand);
        }
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 3.4, 4), new THREE.MeshStandardMaterial({ color: '#3f8f7a', roughness: 0.85, flatShading: true }));
        roof.position.y = 14.9; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 5), new THREE.MeshStandardMaterial({ color: '#ffd24a', emissive: '#ffd24a', emissiveIntensity: 0.9 }));
        spire.position.y = 17.4; g.add(spire);
        g.userData.height = 18.0;
        break;
      }
      case 'coolingtower': {
        // A cooling tower is a hyperboloid: wide at the foot, waisted in the middle,
        // flared at the lip. The waist is the whole identity, so the shell is a
        // lathe through a curve rather than two straight drums.
        const shell = new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, flatShading: true, side: THREE.DoubleSide });
        const dark = new THREE.MeshStandardMaterial({ color: '#8d959e', roughness: 0.9, flatShading: true });
        const profile = [];
        const H = 12.6;
        for (let k = 0; k <= 16; k++) {
          const t = k / 16;                       // 0 at the foot, 1 at the lip
          const y = t * H;
          // foot 2.55, waist 1.95 at 42% height, lip 3.35
          const r = 2.55 - 0.9 * Math.sin(Math.PI * Math.min(1, t / 0.84)) + 1.5 * Math.pow(Math.max(0, (t - 0.42) / 0.58), 1.7);
          profile.push(new THREE.Vector2(Math.max(1.9, r), y));
        }
        const shellMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 22), shell);
        shellMesh.castShadow = true; g.add(shellMesh);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.24, 6, 22), dark);
        lip.rotation.x = Math.PI / 2; lip.position.y = H; g.add(lip);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.8, 0.5, 20), dark);
        foot.position.y = 0.25; g.add(foot);
        for (let k = 0; k < 10; k++) {
          const a2 = (k / 10) * Math.PI * 2;
          for (const t of [0.22, 0.62]) {
            const rr = 2.55 - 0.9 * Math.sin(Math.PI * Math.min(1, t / 0.84)) + 1.5 * Math.pow(Math.max(0, (t - 0.42) / 0.58), 1.7);
            const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.4, 0.16), dark);
            rib.position.set(Math.cos(a2) * Math.max(1.92, rr + 0.06), t * H, Math.sin(a2) * Math.max(1.92, rr + 0.06));
            g.add(rib);
          }
        }
        g.userData.height = H + 0.6;
        break;
      }
      case 'pipe': {
        const steel = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.3, flatShading: true });
        const run = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 4.8, 10), steel);
        run.rotation.z = Math.PI / 2; run.position.y = 0.9; run.castShadow = true; g.add(run);
        for (const sx of [-1.9, 1.9]) {
          const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 1.1),
            new THREE.MeshStandardMaterial({ color: '#6d727c', roughness: 0.85 }));
          saddle.position.set(sx, 0.45, 0); g.add(saddle);
        }
        const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.2, 8),
          new THREE.MeshStandardMaterial({ color: '#c9553f', roughness: 0.8 }));
        valve.position.set(1.1, 1.5, 0); g.add(valve);
        g.userData.height = 1.6;
        break;
      }
      case 'coalpile': {
        const coal = new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true });
        const pile = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.6, 9), coal);
        pile.position.y = 0.8; pile.castShadow = true; g.add(pile);
        const lump = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.0, 7), coal);
        lump.position.set(1.1, 0.5, 0.6); g.add(lump);
        g.userData.height = 1.6;
        break;
      }
      case 'carcrusher': {
        // The crusher, built for the fixed play camera: a tall rust-red press tower
        // with a wide funnel mouth, a yellow ram frame standing over it, a car perched
        // at the lip, a skip ramp climbing to the mouth and a tower of crushed cubes
        // beside it. Tall and rust-red is the point: it is the only warm-red tower in
        // the game, and the funnel plus the car on the ramp make it a crusher rather
        // than another water tower.
        const body = new THREE.MeshStandardMaterial({ color: '#b4552f', roughness: 0.9, flatShading: true });
        const dark = new THREE.MeshStandardMaterial({ color: '#3c424b', roughness: 0.85, flatShading: true });
        const steel = new THREE.MeshStandardMaterial({ color: '#8a929c', roughness: 0.7, metalness: 0.3, flatShading: true });
        const hazard = new THREE.MeshStandardMaterial({ color: '#e8c34a', roughness: 0.55, metalness: 0.3 });
        const concrete = new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.95, flatShading: true });
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.8, 4.6), concrete);
        plinth.position.y = 0.4; plinth.receiveShadow = true; g.add(plinth);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.6, 3.0), body);
        tower.position.y = 4.1; tower.castShadow = true; g.add(tower);
        for (const sx of [-1.0, 1.0]) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.34, 6.4, 0.3), steel);
          rib.position.set(sx, 4.1, 1.55); g.add(rib);
        }
        const band = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 3.2), hazard);
        band.position.y = 1.5; g.add(band);
        const band2 = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.35, 3.15), hazard);
        band2.position.y = 6.6; g.add(band2);
        const funnel = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 1.7, 2.2, 4), body);
        funnel.rotation.y = Math.PI / 4; funnel.position.y = 8.5; funnel.castShadow = true; g.add(funnel);
        const mouth = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.4, 4), dark);
        mouth.rotation.y = Math.PI / 4; mouth.position.y = 9.4; g.add(mouth);
        for (const sx of [-1.5, 1.5]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), hazard);
          post.position.set(sx, 11.0, 0); post.castShadow = true; g.add(post);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 0.6), hazard);
        beam.position.y = 12.2; beam.castShadow = true; g.add(beam);
        const car = new THREE.Group();
        const carMat = new THREE.MeshStandardMaterial({ color: '#4f7fa8', roughness: 0.8, flatShading: true });
        const carBody = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.75, 1.3), carMat);
        carBody.position.y = 0.55; carBody.castShadow = true; car.add(carBody);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.6, 1.15), carMat);
        cab.position.set(-0.2, 1.2, 0); car.add(cab);
        car.position.set(0.35, 9.75, 0.15); car.rotation.set(0.1, 0.3, 0.42); g.add(car);
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 6.4), steel);
        ramp.position.set(0.2, 4.3, 3.1); ramp.rotation.x = 1.12; ramp.castShadow = true; g.add(ramp);
        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 6.4), hazard);
          rail.position.set(0.2 + side * 0.9, 4.52, 3.1); rail.rotation.x = 1.12; g.add(rail);
        }
        const car2 = new THREE.Group();
        const car2Mat = new THREE.MeshStandardMaterial({ color: '#c4532f', roughness: 0.8, flatShading: true });
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 1.2), car2Mat); b2.position.y = 0.5; b2.castShadow = true; car2.add(b2);
        const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 1.05), car2Mat); c2.position.set(-0.15, 1.0, 0); car2.add(c2);
        car2.position.set(0.2, 6.4, 3.6); car2.rotation.x = 1.12; g.add(car2);
        const cubeSpots = [[-3.2, 0.2], [-3.0, 1.9], [3.1, 1.6], [2.9, -0.6], [-1.6, -2.6]];
        cubeSpots.forEach(([cx, cz], k) => {
          const cube = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 1.5),
            new THREE.MeshStandardMaterial({ color: ['#b8643c', '#5f7f96', '#c9b45a', '#8a5f7f', '#6f9a7a'][k], roughness: 0.9, flatShading: true }));
          cube.position.set(cx, 0.9, cz); cube.rotation.y = (k % 2) * 0.22;
          cube.castShadow = true; g.add(cube);
          if (k < 2) {
            const up = cube.clone(); up.position.y = 1.95; up.rotation.y += 0.14; g.add(up);
          }
        });
        g.userData.height = 12.4;
        break;
      }
      case 'crushedcar': {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 1.6),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
        cube.position.y = 0.6; cube.castShadow = true; cube.rotation.y = Math.random() * 0.4 - 0.2; g.add(cube);
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.18, 1.65),
          new THREE.MeshStandardMaterial({ color: '#8d959e', roughness: 0.6, metalness: 0.4 }));
        band.position.y = 0.6; g.add(band);
        g.userData.height = 1.2;
        break;
      }
      case 'tyrestack': {
        const rubber = new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.95, flatShading: true });
        for (let k = 0; k < 4; k++) {
          const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.34, 10), rubber);
          tyre.position.y = 0.2 + k * 0.36; tyre.castShadow = true; g.add(tyre);
        }
        g.userData.height = 1.6;
        break;
      }
      case 'hospital': {
        // A hospital, judged from the play camera: a wide white slab with a glass
        // band, a red helipad circle on the roof with a white H on it, a canopy over
        // the ambulance bay and a red-and-white striped sign pylon. The roof H is the
        // cue - it is the only marking in the game that reads from directly above.
        const white = new THREE.MeshStandardMaterial({ color: '#eef2f5', roughness: 0.85, flatShading: true });
        const glass = new THREE.MeshStandardMaterial({ color: '#5f93a8', roughness: 0.35, metalness: 0.25, flatShading: true });
        const padRed = new THREE.MeshStandardMaterial({ color: '#b8352f', roughness: 0.8, flatShading: true });
        const padWhite = new THREE.MeshStandardMaterial({ color: '#f7fbfd', roughness: 0.8 });
        const steel = new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: 0.7, metalness: 0.3, flatShading: true });
        const block = new THREE.Mesh(new THREE.BoxGeometry(7.0, 7.6, 5.2), white);
        block.position.y = 3.8; block.castShadow = true; block.receiveShadow = true; g.add(block);
        const band = new THREE.Mesh(new THREE.BoxGeometry(7.06, 1.3, 5.26), glass);
        band.position.y = 5.3; g.add(band);
        const band2 = new THREE.Mesh(new THREE.BoxGeometry(7.06, 0.9, 5.26), glass);
        band2.position.y = 2.6; g.add(band2);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.28, 22), padRed);
        pad.position.y = 7.75; pad.receiveShadow = true; g.add(pad);
        for (const sx of [-0.6, 0.6]) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.9), padWhite);
          bar.position.set(sx, 7.94, 0); g.add(bar);
        }
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.42), padWhite);
        cross.position.set(0, 7.94, 0); g.add(cross);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 2.8), white);
        canopy.position.set(0, 3.9, 3.6); canopy.castShadow = true; g.add(canopy);
        for (const sx of [-1.9, 1.9]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.7, 0.34), steel);
          col.position.set(sx, 1.85, 4.8); g.add(col);
        }
        const bay = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 0.3), glass);
        bay.position.set(0, 1.6, 2.62); g.add(bay);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6.2, 8), steel);
        pole.position.set(-4.1, 3.1, 2.6); g.add(pole);
        for (let k = 0; k < 3; k++) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.62, 0.2), k % 2 ? padWhite : padRed);
          stripe.position.set(-4.1, 4.6 + k * 0.64, 2.6); g.add(stripe);
        }
        const stair = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.8), steel);
        stair.position.set(2.2, 8.1, -1.4); stair.castShadow = true; g.add(stair);
        g.userData.height = 9.0;
        break;
      }
      case 'ambulance': {
        const white = new THREE.MeshStandardMaterial({ color: '#f2f6f8', roughness: 0.75, flatShading: true });
        const red = new THREE.MeshStandardMaterial({ color: '#c33a33', roughness: 0.7, flatShading: true });
        const dark = new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.95, flatShading: true });
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 1.7), white);
        body.position.y = 1.0; body.castShadow = true; g.add(body);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.42, 1.72), red);
        stripe.position.y = 0.95; g.add(stripe);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.6), white);
        cab.position.set(1.55, 1.0, 0); cab.castShadow = true; g.add(cab);
        const light = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.9), red);
        light.position.set(0.4, 1.86, 0); g.add(light);
        for (const sx of [-1.1, 1.3]) for (const sz of [-0.82, 0.82]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), dark);
          wheel.rotation.x = Math.PI / 2; wheel.position.set(sx, 0.42, sz); g.add(wheel);
        }
        g.userData.height = 2.1;
        break;
      }
      case 'prison': {
        // A prison, built for the camera that looks straight down: a square concrete
        // perimeter wall with a watchtower at each corner, a cell block inside it and a
        // striped gate on the front. From above the shape is a grey ring with four
        // towers on it, which nothing else in the game has.
        const wallMat = new THREE.MeshStandardMaterial({ color: '#b3ada0', roughness: 0.95, flatShading: true });
        const capMat = new THREE.MeshStandardMaterial({ color: '#8d887d', roughness: 0.95, flatShading: true });
        const blockMat = new THREE.MeshStandardMaterial({ color: '#cfc9bd', roughness: 0.9, flatShading: true });
        const darkMat = new THREE.MeshStandardMaterial({ color: '#3b4148', roughness: 0.85, flatShading: true });
        const steel = new THREE.MeshStandardMaterial({ color: '#8a929c', roughness: 0.7, metalness: 0.3, flatShading: true });
        const stripe = new THREE.MeshStandardMaterial({ color: '#e8c34a', roughness: 0.6, metalness: 0.2 });
        const R = 5.4, H = 3.0, T = 0.8;
        // four walls, with a gap in the front one for the gate
        const walls = [[0, -R, 2 * R, T], [0, R, 2 * R, T], [-R, 0, T, 2 * R - T], [R, 0, T, 2 * R - T]];
        walls.forEach(([wx, wz, sx, sz]) => {
          const w = new THREE.Mesh(new THREE.BoxGeometry(sx, H, sz), wallMat);
          w.position.set(wx, H / 2, wz); w.castShadow = true; w.receiveShadow = true; g.add(w);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.18, 0.22, sz + 0.18), capMat);
          cap.position.set(wx, H + 0.11, wz); g.add(cap);
        });
        // the gate: two pillars, a lintel and a striped arm across the opening
        for (const sx of [-1.5, 1.5]) {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.6, 1.0), capMat);
          pil.position.set(sx, 1.8, R); pil.castShadow = true; g.add(pil);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.6, 1.0), capMat);
        lintel.position.set(0, 3.9, R); g.add(lintel);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 0.3), stripe);
        arm.position.set(0, 2.6, R + 0.2); g.add(arm);
        // a watchtower at each corner: post, cabin, dark window band, red light
        for (const sx of [-R, R]) for (const sz of [-R, R]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.2, 1.3), wallMat);
          post.position.set(sx, 2.6, sz); post.castShadow = true; g.add(post);
          const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 2.3), blockMat);
          cabin.position.set(sx, 5.9, sz); cabin.castShadow = true; g.add(cabin);
          const glass = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.8, 2.36), darkMat);
          glass.position.set(sx, 6.0, sz); g.add(glass);
          const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 2.6), capMat);
          roof.position.set(sx, 6.75, sz); g.add(roof);
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8), stripe);
          lamp.position.set(sx, 7.1, sz); g.add(lamp);
        }
        // the cell block inside, with a row of barred windows on the long side
        const block = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 3.6), blockMat);
        block.position.set(0, 1.6, -1.0); block.castShadow = true; g.add(block);
        const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.25, 3.9), capMat);
        roofSlab.position.set(0, 3.3, -1.0); g.add(roofSlab);
        for (let k = -2; k <= 2; k++) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.12), darkMat);
          win.position.set(k * 1.0, 2.1, 0.82); g.add(win);
        }
        // a floodlight mast in the yard, so the compound is lit from above
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.0, 8), steel);
        mast.position.set(3.0, 2.5, 2.6); g.add(mast);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 0.6), steel);
        head.position.set(3.0, 5.1, 2.6); g.add(head);
        g.userData.height = 7.4;
        break;
      }
      case 'stadium': {
        // A bowl: a green pitch in the middle, a raised ring of stands around it,
        // and four floodlight pylons at the corners. From above it is the only
        // green oval in the game with a grey ring around it.
        const standMat = new THREE.MeshStandardMaterial({ color: '#c9d3dc', roughness: 0.9, flatShading: true });
        const seatMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true });
        const pitchMat = new THREE.MeshStandardMaterial({ color: '#4caf50', roughness: 0.95 });
        const lineMat = new THREE.MeshBasicMaterial({ color: '#f4fbf4' });
        const pitch = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 0.22, 26), pitchMat);
        pitch.position.y = 0.11; pitch.receiveShadow = true; g.add(pitch);
        // touchlines and a centre circle, so the green reads as a pitch
        const circle = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.9, 26), lineMat);
        circle.rotation.x = -Math.PI / 2; circle.position.y = 0.23; g.add(circle);
        const halfway = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 0.16), lineMat);
        halfway.rotation.x = -Math.PI / 2; halfway.position.y = 0.23; g.add(halfway);
        // A ring, not a cog: the blocks overlap so the bowl is continuous, with two
        // gaps left opposite each other for the tunnels.
        for (let k = 0; k < 26; k++) {
          if (k === 0 || k === 13) continue;
          const a2 = (k / 26) * Math.PI * 2;
          const block = new THREE.Mesh(new THREE.BoxGeometry(1.95, 2.1, 1.6), k % 2 ? seatMat : standMat);
          block.position.set(Math.cos(a2) * 7.1, 1.05, Math.sin(a2) * 7.1);
          block.rotation.y = -a2 + Math.PI / 2;
          block.castShadow = true; g.add(block);
        }
        const rim = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.5, 6, 30), standMat);
        rim.rotation.x = Math.PI / 2; rim.position.y = 2.2; g.add(rim);
        // A pylon is a lattice tower with a bank of lamps on its head, not a lamp
        // post: four legs, cross braces, and a wide head that catches the eye.
        const lampMat = new THREE.MeshStandardMaterial({ color: '#fff8d8', emissive: '#fff6c8', emissiveIntensity: 1.1 });
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const px = sx * 8.3, pz = sz * 8.3;
          for (const [ox, oz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 11.0, 0.16), standMat);
            leg.position.set(px + ox, 5.5, pz + oz);
            leg.castShadow = true; g.add(leg);
          }
          for (let b = 1; b <= 4; b++) {
            const brace = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 0.12), standMat);
            brace.position.set(px, b * 2.2, pz - 0.55); g.add(brace);
            const brace2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.35), standMat);
            brace2.position.set(px - 0.55, b * 2.2, pz); g.add(brace2);
          }
          const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 0.4), standMat);
          head.position.set(px, 11.6, pz); head.rotation.y = Math.atan2(-sx, -sz); g.add(head);
          const bank = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 0.16), lampMat);
          bank.position.set(px - sx * 0.22, 11.6, pz - sz * 0.22); bank.rotation.y = Math.atan2(-sx, -sz); g.add(bank);
        }
        g.userData.height = 10.4;
        break;
      }
      case 'floodlight': {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 8.4, 6),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.2, flatShading: true }));
        mast.position.y = 4.2; mast.castShadow = true; g.add(mast);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.3),
          new THREE.MeshStandardMaterial({ color: '#fff8d8', emissive: '#fff2b8', emissiveIntensity: 0.85 }));
        head.position.y = 8.6; g.add(head);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.5, 8),
          new THREE.MeshStandardMaterial({ color: '#8d97a2', roughness: 0.9 }));
        foot.position.y = 0.25; g.add(foot);
        g.userData.height = 8.9;
        break;
      }
      case 'goalpost': {
        const white = new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true });
        for (const sx of [-1.2, 1.2]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6), white);
          post.position.set(sx, 1.1, 0); g.add(post);
        }
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 6), white);
        bar.rotation.z = Math.PI / 2; bar.position.y = 2.2; g.add(bar);
        const net = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.5, 0.9),
          new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: 1, transparent: true, opacity: 0.5 }));
        net.position.set(0, 1.2, -0.5); g.add(net);
        g.userData.height = 2.4;
        break;
      }
      case 'domechurch': {
        // A dome is the only curved roof in the game apart from the water tank, and
        // it sits on a drum with a lantern on top, so from above it is a pale disc
        // with a smaller disc on it.
        const stone = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true });
        const lead = new THREE.MeshStandardMaterial({ color: '#6f8fa8', roughness: 0.55, metalness: 0.25, flatShading: true });
        const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.4, 7.2), stone);
        body.position.y = 3.2; body.castShadow = true; g.add(body);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 2.6, 14), stone);
        drum.position.y = 7.6; drum.castShadow = true; g.add(drum);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(3.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), lead);
        dome.position.y = 8.9; dome.castShadow = true; g.add(dome);
        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.5, 8), stone);
        lantern.position.y = 12.1; g.add(lantern);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.1, 8), lead);
        cap.position.y = 13.4; g.add(cap);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12),
          new THREE.MeshStandardMaterial({ color: '#d9b44a', roughness: 0.5, metalness: 0.4 }));
        cross.position.y = 14.4; g.add(cross);
        for (const sx of [-2.6, 2.6]) {
          const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.4, 0.7), stone);
          pilaster.position.set(sx, 3.2, 3.6); g.add(pilaster);
        }
        g.userData.height = 15.0;
        break;
      }
      case 'boat': {
        // A canal boat: pointed bow, flat stern, cabin in the middle.
        const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 1.9),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true }));
        hull.position.y = 0.65; hull.castShadow = true; g.add(hull);
        const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.1, 4),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true }));
        bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4;
        bow.position.set(3.2, 0.95, 0); bow.scale.y = 0.85; g.add(bow);
        // a raised prow block: from above this is what makes the point of the boat
        // show at all, since a flat cone reads as a blunt end
        const prow = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.5),
          new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.85, flatShading: true }));
        prow.position.set(3.15, 1.35, 0); prow.rotation.y = Math.PI / 4; g.add(prow);
        const prowTip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.7, 4),
          new THREE.MeshStandardMaterial({ color: '#3f6fb5', roughness: 0.7, flatShading: true }));
        prowTip.position.set(3.65, 1.55, 0); prowTip.rotation.y = Math.PI / 4; g.add(prowTip);
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 1.5),
          new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.85, flatShading: true }));
        cabin.position.set(-0.4, 1.55, 0); cabin.castShadow = true; g.add(cabin);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.7),
          new THREE.MeshStandardMaterial({ color: '#3f6fb5', roughness: 0.7, flatShading: true }));
        roof.position.set(-0.4, 2.15, 0); g.add(roof);
        g.userData.height = 2.3;
        break;
      }
      case 'watertower': {
        // The tank has to be the widest thing on the tower, with air under it, or
        // from the play camera it is a grey column with a lid. Legs are short and
        // splayed so the gap reads, and the lid overhangs in its own colour.
        const steel = new THREE.MeshStandardMaterial({ color: '#6d727c', roughness: 0.75, metalness: 0.2, flatShading: true });
        const tankMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true });
        const lidMat = new THREE.MeshStandardMaterial({ color: '#7a4b3a', roughness: 0.8, flatShading: true });
        const legH = 6.2;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, legH, 0.5), steel);
          leg.position.set(sx * 2.5, legH / 2, sz * 2.5);
          leg.rotation.z = sx * 0.14; leg.rotation.x = -sz * 0.14;
          leg.castShadow = true; g.add(leg);
        }
        const braceGeo = new THREE.BoxGeometry(0.22, 0.22, 5.0);
        for (const sy of [2.4, 4.6]) {
          for (const [rx, rz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
            const brace = new THREE.Mesh(braceGeo, steel);
            brace.position.set(rx * 2.2, sy, rz * 2.2);
            if (rx !== 0) brace.rotation.y = Math.PI / 2;
            g.add(brace);
          }
        }
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 3.6, 16), tankMat);
        tank.position.y = legH + 1.9; tank.castShadow = true; g.add(tank);
        const hoop = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.34, 16), steel);
        hoop.position.y = legH + 1.0; g.add(hoop);
        const hoop2 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.34, 16), steel);
        hoop2.position.y = legH + 2.9; g.add(hoop2);
        const lid = new THREE.Mesh(new THREE.ConeGeometry(4.15, 2.0, 16), lidMat);
        lid.position.y = legH + 4.7; lid.castShadow = true; g.add(lid);
        const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.14, legH + 2.4, 0.6), steel);
        ladder.position.set(0, (legH + 2.4) / 2, 2.55); g.add(ladder);
        g.userData.height = legH + 5.7;
        break;
      }
      case 'train': {
        // A locomotive: long body, window band, roof, bogies. Long is the point;
        // it is the only nine-metre thing on any map.
        const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.3, 2.6),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, flatShading: true }));
        body.position.y = 1.9; body.castShadow = true; g.add(body);
        const band = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.8, 2.66),
          new THREE.MeshStandardMaterial({ color: '#bfe6f7', roughness: 0.25, metalness: 0.15 }));
        band.position.y = 2.4; g.add(band);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.22, 2.7),
          new THREE.MeshStandardMaterial({ color: '#2f3644', roughness: 0.8, flatShading: true }));
        roof.position.y = 3.15; g.add(roof);
        const nose = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 2.4),
          new THREE.MeshStandardMaterial({ color: '#e8c34a', roughness: 0.6, flatShading: true }));
        nose.position.set(5.1, 1.6, 0); g.add(nose);
        for (const sx of [-3.0, 2.6]) {
          const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 2.2),
            new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.9 }));
          bogie.position.set(sx, 0.55, 0); g.add(bogie);
        }
        g.userData.height = 3.4;
        break;
      }
      case 'wagon': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.7, 2.5),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }));
        body.position.y = 1.5; body.castShadow = true; g.add(body);
        const load = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.0, 2.1),
          new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: 0.9, flatShading: true }));
        load.position.y = 2.6; g.add(load);
        for (const sx of [-2.2, 2.2]) {
          const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 2.1),
            new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.9 }));
          bogie.position.set(sx, 0.5, 0); g.add(bogie);
        }
        g.userData.height = 3.1;
        break;
      }
      case 'signal': {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.4, 6),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true }));
        post.position.y = 1.7; post.castShadow = true; g.add(post);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.4),
          new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.8, flatShading: true }));
        head.position.y = 3.5; g.add(head);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5),
          new THREE.MeshStandardMaterial({ color: '#ff4d4d', emissive: '#ff2f2f', emissiveIntensity: 1.4 }));
        lamp.position.set(0, 3.7, 0.22); g.add(lamp);
        g.userData.height = 3.9;
        break;
      }
      case 'ferriswheel': {
        // From the gameplay camera a wheel is an ellipse, so the rim has to be a
        // thick bright ring and the cabins have to sit on that ring like beads.
        // The city turns it to face the camera; see the landmark placement.
        const frame = new THREE.MeshStandardMaterial({ color: '#f7fafc', roughness: 0.45, metalness: 0.15, flatShading: true });
        const rimMat = new THREE.MeshStandardMaterial({
          color: '#ffffff', emissive: '#dfe9f2', emissiveIntensity: 0.35, roughness: 0.4, flatShading: true
        });
        const accent = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, flatShading: true });
        for (const sz of [-1.7, 1.7]) {
          for (const sx of [-1, 1]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 9.0, 0.46), frame);
            leg.position.set(sx * 1.9, 4.3, sz);
            leg.rotation.z = sx * 0.28;
            leg.castShadow = true; g.add(leg);
          }
        }
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 4.0, 10), accent);
        hub.rotation.x = Math.PI / 2; hub.position.y = 9.2; g.add(hub);
        // the rim: thick, white, and doubled so it survives the distance
        const rim = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.42, 8, 32), rimMat);
        rim.position.y = 9.2; rim.castShadow = true; g.add(rim);
        const rim2 = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.2, 6, 26), accent);
        rim2.position.y = 9.2; g.add(rim2);
        const cabinColors = ['#ef5b5b', '#ffb23d', '#3fb6a8', '#4f8fe0', '#a06bdc', '#63c76a', '#ef6fa8', '#e8c34a'];
        for (let k = 0; k < 10; k++) {
          const a2 = (k / 10) * Math.PI * 2;
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.17, 0.17), frame);
          spoke.position.set(Math.cos(a2) * 2.25, 9.2 + Math.sin(a2) * 2.25, 0);
          spoke.rotation.z = a2; g.add(spoke);
          const cab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 1.15),
            new THREE.MeshStandardMaterial({ color: cabinColors[k % cabinColors.length], roughness: 0.55, flatShading: true }));
          cab.position.set(Math.cos(a2) * 4.9, 9.2 + Math.sin(a2) * 4.9, 0);
          cab.castShadow = true; g.add(cab);
        }
        const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.5, 4.6), accent);
        base.position.y = 0.25; base.castShadow = true; g.add(base);
        g.userData.height = 14.6;
        break;
      }
      case 'snowman': {
        // Three balls, a hat and a carrot. From above it is a white figure with a
        // black lid, which is the only silhouette on a white map.
        const snow = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true });
        const coal = new THREE.MeshStandardMaterial({ color: '#2b2f38', roughness: 0.9, flatShading: true });
        const base = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 10), snow);
        base.position.y = 2.2; base.castShadow = true; g.add(base);
        const belly = new THREE.Mesh(new THREE.SphereGeometry(1.85, 12, 10), snow);
        belly.position.y = 5.3; belly.castShadow = true; g.add(belly);
        const head = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), snow);
        head.position.y = 7.6; g.add(head);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.1, 7),
          new THREE.MeshStandardMaterial({ color: '#ef8b3c', roughness: 0.8, flatShading: true }));
        nose.position.set(0, 7.6, 1.4); nose.rotation.x = Math.PI / 2; g.add(nose);
        for (const sx of [-0.45, 0.45]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), coal);
          eye.position.set(sx, 8.0, 1.15); g.add(eye);
        }
        for (let k = 0; k < 3; k++) {
          const button = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), coal);
          button.position.set(0, 5.8 - k * 0.9, 1.7 - k * 0.12); g.add(button);
        }
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 12), coal);
        brim.position.y = 8.6; g.add(brim);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 12), coal);
        crown.position.y = 9.4; g.add(crown);
        for (const sx of [-1, 1]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14),
            new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.95 }));
          arm.position.set(sx * 1.7, 5.6, 0); arm.rotation.z = sx * 0.4; g.add(arm);
        }
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.26, 6, 14),
          new THREE.MeshStandardMaterial({ color: '#e0574c', roughness: 0.85, flatShading: true }));
        scarf.rotation.x = Math.PI / 2; scarf.position.y = 6.7; g.add(scarf);
        g.userData.height = 10.2;
        break;
      }
      case 'snowpile': {
        const snow = new THREE.MeshStandardMaterial({ color: c, roughness: 0.98, flatShading: true });
        const mound = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.3, 8), snow);
        mound.position.y = 0.65; mound.castShadow = true; g.add(mound);
        const lump = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.8, 7), snow);
        lump.position.set(0.9, 0.4, 0.55); g.add(lump);
        g.userData.height = 1.3;
        break;
      }
      case 'iceblock': {
        const ice = new THREE.MeshStandardMaterial({
          color: c, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.86, flatShading: true
        });
        for (let k = 0; k < 2; k++) {
          const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6 - k * 0.5, 1.0, 2.2 - k * 0.4), ice);
          slab.position.set((k - 0.5) * 0.5, 0.5 + k * 1.0, (k - 0.5) * 0.4);
          slab.rotation.y = k * 0.5; slab.castShadow = true; g.add(slab);
        }
        g.userData.height = 2.2;
        break;
      }
      case 'towercrane': {
        // A site crane, not a port crane: thin lattice mast, a long jib with a hook
        // line, and a counterweight block, so the shadow on the dirt says "crane".
        const steel = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.25, flatShading: true });
        const dark = new THREE.MeshStandardMaterial({ color: '#4b4f57', roughness: 0.8, flatShading: true });
        const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.0, 3.0), dark);
        base.position.y = 0.5; base.castShadow = true; g.add(base);
        const mast = new THREE.Mesh(new THREE.BoxGeometry(1.15, 15.5, 1.15), steel);
        mast.position.y = 8.6; mast.castShadow = true; g.add(mast);
        for (let k = 0; k < 5; k++) {
          const brace = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.16), steel);
          brace.position.set(0, 2.6 + k * 3.0, 0.58);
          brace.rotation.z = k % 2 ? 0.5 : -0.5; g.add(brace);
        }
        const jib = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.42, 0.62), steel);
        jib.position.set(2.4, 16.2, 0); jib.castShadow = true; g.add(jib);
        const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 0.7), dark);
        counter.position.set(-4.6, 16.2, 0); g.add(counter);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 1.6),
          new THREE.MeshStandardMaterial({ color: '#ffd766', roughness: 0.5, flatShading: true }));
        cab.position.set(-0.4, 16.9, 0); g.add(cab);
        const cable = new THREE.Mesh(new THREE.BoxGeometry(0.07, 5.6, 0.07), dark);
        cable.position.set(7.4, 13.2, 0); g.add(cable);
        const hook = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 1.0), dark);
        hook.position.set(7.4, 10.2, 0); g.add(hook);
        g.userData.height = 17.6;
        break;
      }
      case 'dirtpile': {
        const dirt = new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true });
        const mound = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.5, 7), dirt);
        mound.position.y = 0.75; mound.castShadow = true; g.add(mound);
        const lump = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.9, 6), dirt);
        lump.position.set(0.95, 0.45, 0.5); g.add(lump);
        g.userData.height = 1.5;
        break;
      }
      case 'girders': {
        const steel = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.35, flatShading: true });
        for (let k = 0; k < 3; k++) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 0.7), steel);
          beam.position.set(0, 0.25 + k * 0.46, (k - 1) * 0.72);
          beam.castShadow = true; g.add(beam);
        }
        g.userData.height = 1.6;
        break;
      }
      case 'mixer': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.5, 2.3),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true }));
        body.position.y = 1.0; body.castShadow = true; g.add(body);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.75, 2.9, 10),
          new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.7, flatShading: true }));
        drum.rotation.x = Math.PI / 2.6; drum.position.set(-0.6, 1.9, 0); drum.castShadow = true; g.add(drum);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 2.2),
          new THREE.MeshStandardMaterial({ color: '#dfe6ec', roughness: 0.4, flatShading: true }));
        cab.position.set(1.9, 1.5, 0); g.add(cab);
        for (const sx of [-1.7, 1.7]) for (const sz of [-0.95, 0.95]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 9),
            new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.9 }));
          w.rotation.z = Math.PI / 2; w.position.set(sx, 0.42, sz); g.add(w);
        }
        g.userData.height = 2.8;
        break;
      }
      case 'plane': {
        // A parked airliner: white tube along Z, swept wings, two engines and a tail.
        // It has to read as a plane from straight above, which is all a hole sees.
        const skin = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.08, flatShading: true });
        const trim = new THREE.MeshStandardMaterial({ color: '#3f6fb5', roughness: 0.6, flatShading: true });
        const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 9.4, 10), skin);
        fus.rotation.x = Math.PI / 2; fus.position.y = 1.5; fus.castShadow = true; g.add(fus);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), skin);
        nose.position.set(0, 1.5, 4.7); nose.scale.z = 1.25; g.add(nose);
        const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.28, 2.4), skin);
        wing.position.set(0, 1.35, 0.3); wing.castShadow = true; g.add(wing);
        const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.3, 0.42), trim);
        wingTrim.position.set(0, 1.36, -0.9); g.add(wingTrim);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 1.5), skin);
        tail.position.set(0, 1.7, -4.0); g.add(tail);
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.3, 1.7), trim);
        fin.position.set(0, 2.7, -4.2); g.add(fin);
        for (const sx of [-2.6, 2.6]) {
          const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.9, 8), trim);
          eng.rotation.x = Math.PI / 2; eng.position.set(sx, 0.95, 0.9); g.add(eng);
        }
        g.userData.height = 3.9;
        break;
      }
      case 'bus': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.0, 2.3),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true }));
        body.position.y = 1.35; body.castShadow = true; g.add(body);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.75, 2.34),
          new THREE.MeshStandardMaterial({ color: '#bfe6f7', roughness: 0.25, metalness: 0.2 }));
        glass.position.y = 1.85; g.add(glass);
        for (const sx of [-1.7, 1.7]) {
          for (const sz of [-0.85, 0.85]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 10),
              new THREE.MeshStandardMaterial({ color: '#2a2d36', roughness: 0.9 }));
            wheel.rotation.z = Math.PI / 2; wheel.position.set(sx, 0.44, sz); g.add(wheel);
          }
        }
        g.userData.height = 2.6;
        break;
      }
      case 'controltower': {
        // An airport's landmark has to read from directly above, where the cab and
        // the beacon are all you see: a pale shaft, a wide glass cab, a red light.
        const shell = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true });
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.0, 9.4, 10), shell);
        shaft.position.y = 4.7; shaft.castShadow = true; g.add(shaft);
        const flare = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.9, 1.5, 10), shell);
        flare.position.y = 10.1; flare.castShadow = true; g.add(flare);
        const cabMat = new THREE.MeshStandardMaterial({
          color: '#8fe3ff', emissive: '#57c8ef', emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.1
        });
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 2.1, 12), cabMat);
        cab.position.y = 11.9; cab.castShadow = true; g.add(cab);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.42, 12), shell);
        ring.position.y = 13.1; g.add(ring);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 5), shell);
        mast.position.y = 14.5; g.add(mast);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6),
          new THREE.MeshStandardMaterial({ color: '#ff4d4d', emissive: '#ff2f2f', emissiveIntensity: 1.8 }));
        beacon.position.y = 15.9; g.add(beacon);
        const dish = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.5, 8),
          new THREE.MeshStandardMaterial({ color: '#dfe6ec', roughness: 0.8, flatShading: true }));
        dish.position.set(2.1, 12.5, 0); dish.rotation.z = -1.1; g.add(dish);
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.53, 1.53, 1.1, 10),
          new THREE.MeshStandardMaterial({ color: '#ef6b4a', roughness: 0.85, flatShading: true }));
        stripe.position.y = 2.4; g.add(stripe);
        g.userData.height = 16.4;
        break;
      }
      case 'neonsign': {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.0, 0.8), new THREE.MeshStandardMaterial({ color: '#2a2f3a', roughness: 0.8, flatShading: true }));
        frame.position.y = 3.5; frame.castShadow = true; g.add(frame);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.4, 0.4), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6, roughness: 0.4 }));
        panel.position.set(1.6, 7.6, 0); panel.castShadow = true; g.add(panel);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 0.35), new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffd24a', emissiveIntensity: 1.8 }));
        bar.position.set(1.6, 6.2, 0); g.add(bar);
        g.userData.height = 8.8;
        break;
      }
      case 'container': {
        add(new THREE.BoxGeometry(2.4, 1.1, 1.0), 0, 0.55, 0);
        add(new THREE.BoxGeometry(2.44, 0.08, 1.04), 0, 1.02, 0);
        g.userData.height = 1.1;
        break;
      }
      default:
        add(new THREE.BoxGeometry(0.9, 0.9, 0.9), 0, 0.45, 0);
        g.userData.height = 0.9;
    }
    g.userData.procedural = true;
    return g;
  }

  fallbackMesh(entry, index = 0) {
    const fb = entry.fallback || {};
    const size = fb.size || [entry.footprint, entry.footprint, entry.footprint];
    const color = new THREE.Color(fb.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length]);
    let geo;
    switch (fb.shape) {
      case 'cylinder':
        geo = new THREE.CylinderGeometry(size[0] / 2, size[0] / 2, size[1], 10);
        break;
      case 'cone':
        geo = new THREE.ConeGeometry(size[0] / 2, size[1], 10);
        break;
      default:
        geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    }
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = size[1] / 2;
    mesh.castShadow = entry.sizeClass >= 2;
    const g = new THREE.Group();
    g.add(mesh);
    g.userData.fallback = true;
    g.userData.height = size[1];
    return g;
  }

  /** A fresh clone (shared geometry/materials) or a procedural fallback. */
  create(entry, index = 0) {
    const tpl = this.templates.get(entry.id);
    if (!tpl) return this.fallbackMesh(entry, index);
    const g = tpl.clone(true);
    g.userData.height = tpl.userData.height;
    return g;
  }

  get(id) { return this.byId.get(id); }

  get loadedCount() { return this.templates.size; }
  get failedIds() { return [...this.failed]; }
}
