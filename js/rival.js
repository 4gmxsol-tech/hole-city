/* Original rival vortex: a faceted maw, breathing teeth and three orbiting shards.
   Geometry and colors are built in code; there are no images or model downloads. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const EDGES = 16;
const RADIUS = 2.06;
const REQUIRED = 2.35;
const STEAL_RANGE = 6.2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const point = (r,y,a) => [r*Math.cos(a),y,r*Math.sin(a)];

function builder(city, name, options = {}) {
  const xyz=[], rgb=[];
  const face=(verts,hex)=>{
    const c=new THREE.Color(hex);
    for(let i=1;i<verts.length-1;i++) {
      for(const p of [verts[0],verts[i],verts[i+1]]) { xyz.push(...p); rgb.push(c.r,c.g,c.b); }
    }
  };
  const mesh=()=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    const m=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true,...options});
    const obj=new THREE.Mesh(city.geo(g),city.mat(m));
    obj.name=name; return obj;
  };
  return {mesh,face};
}
function band(builder,r0,y0,r1,y1,colors) {
  for(let i=0;i<EDGES;i++) {
    const a=i*TAU/EDGES, b=(i+1)*TAU/EDGES;
    builder.face([point(r0,y0,a),point(r0,y0,b),point(r1,y1,b),point(r1,y1,a)],colors[i%colors.length]);
  }
}
function groundDashes(city,r, width, color) {
  const form=builder(city,'Rival warning ring',{transparent:true,depthWrite:false});
  for(let i=0;i<12;i++) {
    const a=i*TAU/12,b=a+.46;
    form.face([point(r,.012,a),point(r,.012,b),point(r-width,.012,b),point(r-width,.012,a)],color);
  }
  return form.mesh();
}
function createVisual(city) {
  const root=new THREE.Group(); root.name='Rival vortex';
  const form=builder(city,'Violet maw');
  // Raised geometry leaves the sidewalk intact. The stepped rings give the illusion of depth.
  band(form,1.12,.018,.92,.31,['#2e153d','#361745','#31163f']);
  band(form,.92,.31,.75,.25,['#361146']);
  band(form,.75,.25,.65,.177,['#231036','#2d153f','#261039']);
  band(form,.65,.177,.47,.105,['#3f1b61','#48206e']);
  band(form,.47,.105,.25,.049,['#532179','#60288a']);
  band(form,.25,.049,.115,.033,['#861f70','#9c257d']);
  band(form,.115,.033,0,.033,['#ca318f','#b82b82']);
  const lip=builder(city,'Pulsing magenta lip');
  // Pale inner stripe keeps the magenta lip legible on the Low graphics preset.
  band(lip,.931,.313,.826,.289,['#e8248e','#ed2d96','#dc2187']);
  band(lip,.826,.289,.788,.267,['#ff83c7','#ff57b0','#ff73bf']);
  const mouth=lip.mesh();
  const teeth=builder(city,'Bone teeth');
  for(let i=0;i<10;i++) {
    const a=i*TAU/10, w=.207;
    const front=point(.932,.315,a-w), back=point(.932,.315,a+w);
    const tip=point(.690,.495,a), inside=point(.810,.326,a);
    teeth.face([front,back,tip],i%2 ? '#e8e0ca':'#fff0d6');
    teeth.face([front,inside,tip],'#b3a9a6');
    teeth.face([back,inside,tip],'#d1c6b9');
  }
  const jaw=teeth.mesh();
  const shards=[];
  for(let i=0;i<3;i++) {
    const f=builder(city,'Orbiting shard');
    for(let k=0;k<4;k++) {
      const a=k*TAU/4,b=(k+1)*TAU/4;
      f.face([point(.142,0,a),point(.142,0,b),[0,.253,0]],['#9482b0','#706085','#b3a0d4','#806894'][k]);
      f.face([point(.142,0,b),point(.142,0,a),[0,-.12,0]],['#6d5589','#7d6698','#594473','#8b70a8'][k]);
    }
    const shard=f.mesh(); shards.push(shard);
  }
  const warning=groundDashes(city,1.37,.062,'#f6269f');
  const shock=groundDashes(city,1.06,.09,'#ff7ac8'); shock.visible=false;
  root.add(form.mesh(),mouth,jaw,warning,shock,...shards);
  root.scale.setScalar(RADIUS);
  // Existing swallow animation overwrites scale on its outer object. Keep the model's scale inside.
  const group=new THREE.Group(); group.add(root);
  return {group, mouth, jaw, shards, warning, shock};
}

export function createRival(city) {
  const {B,blockX,blockZ}=city.layout;
  const loose=city.objects.filter(o=>stealable(o));
  const start=city.startPoint;
  let pick;
  for(const cx of blockX) for(const cz of blockZ) {
    const e=B/2-2.3;
    for(const [dx,dz] of [[e,e],[-e,e],[e,-e],[-e,-e],[0,e],[e,0],[0,-e],[-e,0]]) {
      const x=cx+dx,z=cz+dz;
      const distance=Math.hypot(x-start.x,z-start.z);
      if(distance<13 || city.objects.some(o=>Math.hypot(x-o.x,z-o.z)<Math.max(2.35,o.radius+1.35)))continue;
      const food=loose.filter(o=>Math.hypot(x-o.x,z-o.z)<STEAL_RANGE).length;
      const rank=food*3.5-Math.abs(distance-24)*.19;
      if(!pick||rank>pick.rank)pick={x,z,rank};
    }
  }
  if(!pick)return null;
  const visual=createVisual(city);
  const o={...visual,...pick,id:'rival_vortex',category:'rival',sizeClass:3,req:REQUIRED,
    weight:8,points:220,coins:12,radius:RADIUS,baseY:.17,yaw:0,state:'idle',t:0,
    cooldown:0,warningShown:false,stealDelay:1.4,stolen:0,hitFlash:0,prey:null};
  o.group.position.set(o.x,o.baseY,o.z); city.group.add(o.group); city.objects.push(o);
  animate(o,0,false);
  return o;
}

function stealable(o) {
  return o.state==='idle' && !o.isGoal && o.sizeClass<=2 && (o.category==='prop' || o.category==='nature' || o.category==='furniture');
}
function animate(o,elapsed,edible) {
  const p=elapsed*TAU/4;
  o.mouth.material.color.setScalar(.92+.12*Math.sin(p*2));
  o.jaw.scale.set(1+.046*Math.sin(p),1+.10*Math.sin(p),1+.046*Math.sin(p));
  o.warning.rotation.y = -p/6;
  o.warning.material.opacity=edible ? .22 : .62+.24*Math.sin(2*p);
  for(let k=0;k<3;k++) {
    const a=p+k*TAU/3, s=o.shards[k], rad=[.81,.91,.73][k];
    s.position.set(rad*Math.cos(a),.57+k*.13+.08*Math.sin(2*p+k),rad*Math.sin(a));
    s.rotation.set(a*.7,a*1.2,a*.3);
  }
  o.shock.visible=o.hitFlash>0;
  if(o.shock.visible) {
    o.shock.scale.setScalar(1+(1-o.hitFlash/.46)*.95);
    o.shock.material.opacity=o.hitFlash/.46;
  }
}

const RIVAL_DRAIN = .20;
export function updateRival(game, o, dt) {
  if(o.state!=='idle')return;
  const h=game.hole;
  const dx=h.x-o.x,dz=h.z-o.z,d=Math.hypot(dx,dz);
  const edible=h.radius>=o.req;
  o.cooldown=Math.max(0,o.cooldown-dt);
  o.hitFlash=Math.max(0,o.hitFlash-dt);
  animate(o,game.elapsed,edible);
  if(!o.warningShown && !edible && d<11) {
    o.warningShown=true; game.ui.toast(game.ui.t('rivalWarning'),2250);
  }
  if(edible && d<h.radius*.92) { game.swallow(o); return; }
  if(!edible && o.cooldown===0 && d<o.radius*.88+h.radius*.55) {
    const ux=d>.01?dx/d:1, uz=d>.01?dz/d:0;
    const r=Math.max(.65, Math.min(h.radius,h.targetRadius)*(1-RIVAL_DRAIN));
    const lost=Math.max(0,Math.round((1-r/h.radius)*100));
    h.setRadius(r);
    h.clearTarget();
    const b=game.city.bounds;
    h.pos.set(clamp(h.x+ux*.55,b.minX+.5,b.maxX-.5),clamp(h.z+uz*.55,b.minZ+.5,b.maxZ-.5));
    h.vel.set(ux*23,uz*23);
    game.rivalRecoil=.30;
    o.cooldown=1.7; o.hitFlash=.46;
    game.rivalImpact(o,lost);
  }
  if(o.prey && !stealable(o.prey))o.prey=null;
  if(d>(game.hardMode?60:14) || o.stolen>=(game.hardMode?999:5))return;
  if(!o.prey) {
    o.stealDelay-=dt;
    if(o.stealDelay>0)return;
    o.prey=game.city.nearest(o.x,o.z,v=>stealable(v)&&Math.hypot(o.x-v.x,o.z-v.z)<=(game.hardMode?9.4:STEAL_RANGE));
    if(!o.prey){o.stealDelay=game.hardMode?.3:.55;return;}
  }
  const p=o.prey, px=o.x-p.x,pz=o.z-p.z,dist=Math.hypot(px,pz);
  const step=Math.min(dist,dt*((game.hardMode?1.9:1.35)+Math.max(0,4-dist)*.64));
  const norm=dist||1;
  p.x+=px/norm*step;p.z+=pz/norm*step;
  p.group.position.x=p.x;p.group.position.z=p.z;
  if(dist<o.radius*.68) {
    p.state='rivalStolen';p.t=0;
    o.stolen++;o.stealDelay=game.hardMode?0.75:1.15;o.prey=null;
  }
}

export function updateRivalStolen(o,dt) {
  o.t+=dt;
  const p=Math.min(1,o.t/.42);
  o.group.scale.setScalar(Math.max(.02,1-p));
  o.group.position.y=o.baseY+(1-p)*.25-p*.40;
  o.group.rotation.y=o.yaw+4*p;
  if(p>=1){o.state='gone';o.group.visible=false;}
}
