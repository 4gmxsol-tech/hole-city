/* ==========================================================================
   hole.js - the player: a black hole with a glowing purple rim, sparks,
   smooth drag movement, growth tweening and swallow feedback.
   ========================================================================== */

import * as THREE from 'three';

const DISC_VERT = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISC_FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uRim;
  uniform vec3 uRim2;
  uniform vec3 uCore;
  uniform float uEnergy;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float ang = atan(p.y, p.x);
    float swirl  = sin(ang * 3.0 + d * 9.0 - uTime * 2.4) * 0.5 + 0.5;
    float swirl2 = sin(ang * 7.0 - d * 15.0 + uTime * 1.7) * 0.5 + 0.5;
    float rings  = smoothstep(0.42, 1.0, d);
    // spiral arms dragged around the centre
    float arms = sin(ang * 2.0 - log(d + 0.08) * 7.0 + uTime * 2.6) * 0.5 + 0.5;
    float arms2 = sin(ang * 3.0 - log(d + 0.08) * 11.0 + uTime * 1.7) * 0.5 + 0.5;

    vec3 col = uCore;
    col += uRim  * rings * (0.30 + 0.45 * swirl) * (1.0 + uEnergy * 0.7);
    col += uRim  * smoothstep(0.30, 0.95, d) * arms * 0.35;
    col += uRim2 * smoothstep(0.88, 1.0, d) * (0.55 + 0.45 * swirl2);
    col += uRim  * smoothstep(0.55, 0.98, d) * arms2 * 0.22;
    col += uRim2 * smoothstep(0.97, 1.0, d) * 0.9;

    float alpha = smoothstep(1.0, 0.93, d);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const GLOW_FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uRim;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    float a = smoothstep(1.0, 0.30, d) * smoothstep(0.26, 0.60, d);
    float shimmer = 0.75 + 0.25 * sin(atan(p.y, p.x) * 6.0 + uTime * 3.0);
    gl_FragColor = vec4(uRim * (0.9 + shimmer * 0.25), a * 0.3);
    #include <colorspace_fragment>
  }
`;

const FUNNEL_FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uRim;
  uniform vec3 uDirt;
  varying vec2 vUv;
  void main() {
    float depth = 1.0 - vUv.y;              // 0 at the rim, 1 at the bottom
    float streak = sin(vUv.x * 42.0 + depth * 9.0 - uTime * 3.2) * 0.5 + 0.5;
    vec3 col = mix(uDirt * 0.85, vec3(0.015, 0.0, 0.04), smoothstep(0.0, 0.14, depth));
    col += uRim * (1.0 - smoothstep(0.0, 0.22, depth)) * 0.55;
    col += uRim * streak * smoothstep(0.04, 0.6, depth) * 0.10;
    col *= 0.85 + 0.15 * streak;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const WARP_FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uRim;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d < 0.48 || d > 1.0) discard;
    float ang = atan(p.y, p.x);
    float inner = smoothstep(0.48, 0.62, d);
    float outer = smoothstep(1.0, 0.74, d);
    float band = inner * outer;
    float streak  = sin(ang * 9.0 - log(d) * 12.0 + uTime * 4.2) * 0.5 + 0.5;
    float streak2 = sin(ang * 5.0 - log(d) * 7.0 - uTime * 2.6) * 0.5 + 0.5;
    float mixv = streak * streak2;
    vec3 col = uRim * (0.20 + 0.80 * mixv);
    float a = band * (0.04 + 0.11 * mixv);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`;

const SPARK_VERT = /* glsl */`
  attribute float aSize;
  attribute float aFade;
  varying float vFade;
  void main() {
    vFade = aFade;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (160.0 / max(0.1, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;

const SPARK_FRAG = /* glsl */`
  uniform vec3 uColor;
  varying float vFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vFade;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;

export class Hole {
  constructor(scene, skin) {
    this.group = new THREE.Group();
    this.group.name = 'hole';
    scene.add(this.group);

    this.radius = 0.65;
    this.targetRadius = 0.65;
    this.vel = new THREE.Vector2(0, 0);
    this.pos = new THREE.Vector2(0, 0);
    this.target = null;
    this.speedMul = 1;
    this.energy = 0;
    this.time = 0;
    this.spin = 0;

    this.discMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRim: { value: new THREE.Color('#a855f7') },
        uRim2: { value: new THREE.Color('#e9c8ff') },
        uCore: { value: new THREE.Color('#07040f') },
        uEnergy: { value: 0 }
      },
      vertexShader: DISC_VERT,
      fragmentShader: DISC_FRAG,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    // the funnel: an open cone that drops below the street. The ground shader
    // discards a disc of ground around the hole so you actually see into it.
    const funnelGeo = new THREE.CylinderGeometry(1.0, 0.24, 1.0, 64, 4, true);
    funnelGeo.translate(0, -0.5, 0);
    this.funnelMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRim: { value: new THREE.Color('#a855f7') },
        uDirt: { value: new THREE.Color('#6b4a2f') }
      },
      vertexShader: DISC_VERT,
      fragmentShader: FUNNEL_FRAG,
      side: THREE.BackSide
    });
    this.funnel = new THREE.Mesh(funnelGeo, this.funnelMat);
    this.funnel.scale.y = 0.9;
    this.funnelDepth = 0.9;
    this.funnel.position.y = 0.02;
    this.funnel.renderOrder = 2;
    this.group.add(this.funnel);

    // dark bottom of the funnel
    const bottomGeo = new THREE.CircleGeometry(0.26, 32);
    bottomGeo.rotateX(-Math.PI / 2);
    this.bottom = new THREE.Mesh(bottomGeo, new THREE.MeshBasicMaterial({ color: '#04010a' }));
    this.bottom.position.y = -0.9;
    this.bottom.renderOrder = 2;
    this.group.add(this.bottom);

    const glowGeo = new THREE.RingGeometry(0.86, 2.25, 96);
    glowGeo.rotateX(-Math.PI / 2);
    this.glowMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRim: { value: new THREE.Color('#a855f7') } },
      vertexShader: DISC_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.glow = new THREE.Mesh(glowGeo, this.glowMat);
    this.glow.position.y = 0.035;
    this.glow.renderOrder = 1;
    this.group.add(this.glow);

    const rimGeo = new THREE.TorusGeometry(0.99, 0.045, 6, 96);
    rimGeo.rotateX(Math.PI / 2);
    this.rimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#c084fc'),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.rim = new THREE.Mesh(rimGeo, this.rimMat);
    this.rim.position.y = 0.03;
    this.rim.renderOrder = 3;
    this.group.add(this.rim);

    // pulse ring used for growth feedback
    const pulseGeo = new THREE.RingGeometry(0.96, 1.06, 96);
    pulseGeo.rotateX(-Math.PI / 2);
    this.pulseMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.pulseRing = new THREE.Mesh(pulseGeo, this.pulseMat);
    this.pulseRing.position.y = 0.07;
    this.pulseRing.renderOrder = 4;
    this.group.add(this.pulseRing);
    this.pulseT = 0;
    this.thumpT = 0;

    // ground distortion: the street visibly bends and streaks into the hole
    const warpGeo = new THREE.RingGeometry(0.95, 1.95, 96);
    warpGeo.rotateX(-Math.PI / 2);
    this.warpMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRim: { value: new THREE.Color('#a855f7') } },
      vertexShader: DISC_VERT,
      fragmentShader: WARP_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.warp = new THREE.Mesh(warpGeo, this.warpMat);
    this.warp.position.y = 0.008;
    this.warp.renderOrder = 1;
    this.group.add(this.warp);

    // sparks orbiting the rim
    const N = 170;
    const pos = new Float32Array(N * 3);
    const sizes = new Float32Array(N);
    const fades = new Float32Array(N);
    this.sparkData = [];
    for (let i = 0; i < N; i++) {
      this.sparkData.push({
        a: Math.random() * Math.PI * 2,
        r: 0.86 + Math.random() * 0.42,
        s: 0.35 + Math.random() * 1.6,
        h: 0.02 + Math.random() * 0.22,
        size: 1.1 + Math.random() * 2.2,
        fade: 0.3 + Math.random() * 0.7
      });
      sizes[i] = this.sparkData[i].size;
      fades[i] = this.sparkData[i].fade;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    sparkGeo.setAttribute('aFade', new THREE.BufferAttribute(fades, 1));
    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#d8b4fe') } },
      vertexShader: SPARK_VERT,
      fragmentShader: SPARK_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.sparks = new THREE.Points(sparkGeo, this.sparkMat);
    this.sparks.position.y = 0.05;
    this.sparks.frustumCulled = false;
    this.sparks.renderOrder = 4;
    this.group.add(this.sparks);

    this.setSkin(skin || { rim: '#a855f7', rim2: '#e9c8ff', core: '#07040f', glow: '#7c3aed' });
  }

  setSkin(skin) {
    this.skin = skin;
    this.discMat.uniforms.uRim.value.set(skin.rim);
    this.discMat.uniforms.uRim2.value.set(skin.rim2);
    this.discMat.uniforms.uCore.value.set(skin.core || '#07040f');
    this.glowMat.uniforms.uRim.value.set(skin.glow || skin.rim);
    this.warpMat.uniforms.uRim.value.set(skin.rim);
    this.funnelMat.uniforms.uRim.value.set(skin.rim);
    this.funnelMat.uniforms.uDirt.value.set('#6b4a2f');
    this.rimMat.color.set(skin.rim);
    this.sparkMat.uniforms.uColor.value.set(skin.rim);
  }

  /** Screen-space drag target: the hole eases toward it instead of snapping. */
  setTarget(x, z) { this.target = { x, z }; }

  clearTarget() { this.target = null; }

  reset(x, z, radius) {
    this.pos.set(x, z);
    this.vel.set(0, 0);
    this.target = null;
    this.radius = radius;
    this.targetRadius = radius;
    this.group.position.set(x, 0.17, z);
    this.group.scale.setScalar(radius);
    this.energy = 0;
    this.pulseT = 0;
    this.pulseMat.opacity = 0;
    this.thumpT = 0;
  }

  setRadius(r, animate = true) {
    if (animate) this.targetRadius = r;
    else { this.radius = r; this.targetRadius = r; this.group.scale.setScalar(r); }
  }

  grow(weight) {
    const k = 0.26;
    const next = Math.sqrt(this.radius * this.radius + k * weight);
    this.targetRadius = Math.max(this.targetRadius, next);
    this.energy = Math.min(1, this.energy + 0.25);
    this.pulseT = 1;
  }

  /**
   * Squash on a big swallow. A building going down should feel like something
   * landed: the hole overshoots its new size and settles back, instead of just
   * getting quietly bigger between two frames.
   */
  thump(strength = 0.1) {
    this.thumpT = Math.min(1, Math.max(this.thumpT, strength / 0.14));
  }

  get x() { return this.pos.x; }
  get z() { return this.pos.y; }

  update(dt, input, bounds, opts = {}) {
    this.time += dt;
    // Speed grows with the hole, but only up to a point. A 25 m hole crossing the
    // city in under four seconds reads as a hockey puck, not a hole with weight:
    // the size bonus is capped, so the late game is about reach, not raw speed.
    const maxSpeed = (9.2 + Math.min(3.6, this.radius * 0.45)) * (opts.speedMul ?? 1);
    let desiredX;
    let desiredZ;
    if (this.target) {
      // follow the finger: speed scales with the distance still to cover, so the
      // hole accelerates out of a stop and eases in instead of overshooting
      const tx = this.target.x - this.pos.x;
      const tz = this.target.z - this.pos.y;
      const td = Math.hypot(tx, tz);
      const want = Math.min(maxSpeed, td * 7.5);
      desiredX = td > 0.001 ? (tx / td) * want : 0;
      desiredZ = td > 0.001 ? (tz / td) * want : 0;
      if (td < 0.06 && Math.hypot(this.vel.x, this.vel.y) < 0.35) this.target = null;
    } else {
      desiredX = input.x * maxSpeed;
      desiredZ = input.y * maxSpeed;
    }
    // A slick patch drops the grip, so the hole slides on instead of turning.
    // Grip also falls as the hole grows: a small hole turns on a coin, a big one
    // leans into a turn and needs a beat to come back.
    const turn = 9 - Math.min(4.5, this.radius * 0.18);
    const k = Math.min(1, dt * turn * (opts.grip ?? 1));
    this.vel.x += (desiredX - this.vel.x) * k;
    this.vel.y += (desiredZ - this.vel.y) * k;
    if (Math.abs(this.vel.x) < 0.001) this.vel.x = 0;
    if (Math.abs(this.vel.y) < 0.001) this.vel.y = 0;

    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    if (bounds) {
      const m = this.radius * 0.6;
      this.pos.x = Math.min(bounds.maxX - m, Math.max(bounds.minX + m, this.pos.x));
      this.pos.y = Math.min(bounds.maxZ - m, Math.max(bounds.minZ + m, this.pos.y));
    }

    this.radius += (this.targetRadius - this.radius) * Math.min(1, dt * 6);
    // Overshoot: a fast rise to +14% and a spring back, so a swallowed building
    // reads as an impact rather than a quiet size change.
    let pop = 0;
    if (this.thumpT > 0) {
      this.thumpT = Math.max(0, this.thumpT - dt * 5.5);
      const p = 1 - this.thumpT;
      pop = 0.14 * Math.sin(Math.PI * Math.min(1, p * 1.15)) * (1 - p * 0.25);
    }
    this.group.scale.setScalar(this.radius * (1 + pop));
    // keep the funnel inside the soil block: fixed world depth, never a bottomless pit
    const depth = Math.min(3.2, this.radius * 0.9);
    this.funnelDepth = depth;
    this.funnel.scale.y = depth / Math.max(0.001, this.radius);
    this.bottom.position.y = -(depth / Math.max(0.001, this.radius)) + 0.01;
    this.group.position.set(this.pos.x, 0.17, this.pos.y);

    const sp = Math.hypot(this.vel.x, this.vel.y);
    const tilt = Math.min(0.12, sp * 0.008);
    // a heavier hole leans further into its own motion
    const lean = 0.006 + Math.min(0.005, this.radius * 0.00025);
    if (sp > 0.01) {
      this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, -this.vel.x * lean, Math.min(1, dt * 5));
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, this.vel.y * lean, Math.min(1, dt * 5));
    } else {
      this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, 0, Math.min(1, dt * 3));
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, Math.min(1, dt * 3));
    }

    this.funnelMat.uniforms.uTime.value = this.time;
    this.glowMat.uniforms.uTime.value = this.time;
    this.warpMat.uniforms.uTime.value = this.time;
    this.energy *= Math.max(0, 1 - dt * 2.2);
    this.funnelMat.uniforms.uRim.value.set(this.skin.rim).lerp(new THREE.Color('#ffffff'), this.energy * 0.25);

    this.spin += dt * (0.7 + sp * 0.05);
    const arr = this.sparks.geometry.attributes.position.array;
    for (let i = 0; i < this.sparkData.length; i++) {
      const s = this.sparkData[i];
      s.a += dt * s.s * 0.6;
      const wob = 0.03 * Math.sin(this.time * 3 + i);
      const r = s.r + wob;
      arr[i * 3] = Math.cos(s.a) * r;
      arr[i * 3 + 1] = s.h + Math.sin(this.time * 2.2 + i) * 0.05;
      arr[i * 3 + 2] = Math.sin(s.a) * r;
    }
    this.sparks.geometry.attributes.position.needsUpdate = true;
    this.sparks.rotation.y = this.spin * 0.15;

    this.glow.scale.setScalar(1 + Math.sin(this.time * 2.2) * 0.03 + this.energy * 0.08);
    this.rim.scale.setScalar(1 + Math.sin(this.time * 3.1) * 0.012);

    if (this.pulseT > 0) {
      this.pulseT = Math.max(0, this.pulseT - dt * 2.2);
      const p = 1 - this.pulseT;
      this.pulseRing.scale.setScalar(1 + p * 1.6);
      this.pulseMat.opacity = this.pulseT * 0.55;
    }

    // keep the visual flat on the ground while tilting slightly
  }
}
