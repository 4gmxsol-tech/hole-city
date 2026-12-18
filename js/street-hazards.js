/* Original low-poly street hazards. Amber chevrons, dark steel and a broken
   ground ring identify the family. Shape and one-shot audio identify the rule. */
import * as THREE from 'three';

const PI2 = Math.PI * 2;
const STEEL = '#24263f', PLATE = '#494b69', AMBER = '#ffbc49', CREAM = '#fff1ae', RED = '#ed6683';
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const ease = (p) => p*p*(3-2*p);
const angle = (v) => Math.atan2(v.x, v.z);

function kit(city) {
  const mats = new Map();
  const mat = (color, lit=false) => {
    const key=color+(lit?'l':'u');
    if(!mats.has(key))mats.set(key,city.mat(lit ? new THREE.MeshStandardMaterial({color,roughness:.85,flatShading:true}) : new THREE.MeshBasicMaterial({color})));
    return mats.get(key);
  };
  const mesh = (parent,geometry,color,x,y,z,lit=true) => {
    const m=new THREE.Mesh(city.geo(geometry),mat(color,lit));
    m.position.set(x,y,z);parent.add(m);return m;
  };
  return {
    box:(p,w,h,d,c,x=0,y=0,z=0,l=true)=>mesh(p,new THREE.BoxGeometry(w,h,d),c,x,y,z,l),
    cyl:(p,a,b,h,n,c,x=0,y=0,z=0,l=true)=>mesh(p,new THREE.CylinderGeometry(a,b,h,n),c,x,y,z,l),
    ring:(p,r,w,c,n=12)=>{
      const arr=[];
      const point=(r,a)=>[r*Math.cos(a),.19,r*Math.sin(a)];
      for(let i=0;i<n;i++){
        const a=i*PI2/n,b=a+PI2/n*.74;
        const v=[point(r,a),point(r-w,a),point(r-w,b),point(r,b)];
        arr.push(...v[0],...v[1],...v[2],...v[0],...v[2],...v[3]);
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));
      const m=new THREE.Mesh(city.geo(g),city.mat(new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide,transparent:true,depthWrite:false})));
      p.add(m);return m;
    }
  };
}

function makeGate(city,h,k) {
  for(const x of [-3.25,3.25]){
    k.box(h.group,.81,.24,1.1,STEEL,x,.24);
    k.box(h.group,.52,2.65,.65,PLATE,x,1.57);
    k.box(h.group,.60,.45,.74,AMBER,x,2.92,0,false);
  }
  h.arm=new THREE.Group();h.group.add(h.arm);
  k.box(h.arm,6.20,.54,.51,STEEL,0,0);
  for(const side of [-1,1])for(let j=-2;j<=2;j++){
    const mark=k.box(h.arm,.32,.50,.025,AMBER,j*1.15,0,side*.263,false);
    mark.rotation.z=side*.30;
  }
  h.lens=k.box(h.arm,1,.28,.56,RED,0,0,0,false);
  h.halo=k.ring(h.group,3.50,.09,AMBER,16);
}
function makeSweeper(city,h,k) {
  k.box(h.group,1.76,.42,2.20,STEEL,0,.47);
  k.box(h.group,1.54,.66,1.35,PLATE,0,.95,-.18);
  k.box(h.group,1.33,.26,.50,AMBER,0,1.12,.43,false);
  k.box(h.group,1.13,.12,.56,RED,0,1.46,-.16,false);
  for(const x of [-.91,.91])for(const z of [-.74,.66]){
    const wheel=k.cyl(h.group,.33,.33,.24,8,STEEL,x,.45,z);
    wheel.rotation.z=Math.PI/2;
  }
  h.brushes=[];
  for(const x of [-.55,.55]){
    const b=new THREE.Group();b.position.set(x,.29,1.09);h.group.add(b);
    k.cyl(b,.20,.40,.18,8,AMBER,0,0,0,false);
    for(let i=0;i<4;i++){
      const t=k.box(b,.78,.11,.08,CREAM,0,0,0,false);t.rotation.y=i*Math.PI/4;
    }
    h.brushes.push(b);
  }
  h.halo=k.ring(h.group,1.59,.09,AMBER,8);
}
function makeSkimmer(city,h,k) {
  k.cyl(h.group,.91,1.10,.25,6,STEEL,0,.29);
  k.cyl(h.group,.59,.77,1.17,6,PLATE,0,.95);
  k.cyl(h.group,.63,.63,.21,6,AMBER,0,1.61,0,false);
  h.coin=new THREE.Group();h.coin.position.y=2.08;h.group.add(h.coin);
  const coin=k.cyl(h.coin,.49,.49,.17,8,AMBER,0,0,0,false);coin.rotation.x=Math.PI/2;
  const emboss=k.box(h.coin,.16,.58,.19,CREAM,0,0,0,false);emboss.rotation.z=.40;
  for(let i=0;i<3;i++){
    const a=i*PI2/3;
    const fin=k.box(h.group,.25,.57,.18,CREAM,Math.cos(a)*.58,1.20,Math.sin(a)*.58,false);fin.rotation.y=-a;
  }
  h.halo=k.ring(h.group,2.95,.12,AMBER);
}

// Center of one road segment, away from the start and from vanilla barricade intersections.
function chooseAnchor(city,kind) {
  const {roadX,roadZ,blockX,blockZ}=city.layout;
  const out=[];
  for(const x of roadX.slice(1,-1))for(const z of blockZ)out.push({x,z,yaw:0});
  for(const z of roadZ.slice(1,-1))for(const x of blockX)out.push({x,z,yaw:Math.PI/2});
  let best;
  for(const p of out){
    const d=Math.hypot(p.x-city.startPoint.x,p.z-city.startPoint.z);
    if(d<15||d>50)continue;
    if(city.rival&&Math.hypot(p.x-city.rival.x,p.z-city.rival.z)<18)continue;
    if(city.nearBuilding(p.x,p.z,3.7))continue;
    const congestion=city.objects.filter(o=>!o.driving&&Math.hypot(o.x-p.x,o.z-p.z)<3.8).length;
    const rank=Math.abs(d-(kind==='gate'?21:28)) + congestion*4;
    if(!best||rank<best.rank)best={...p,rank};
  }
  return best;
}

export function buildStreetHazards(city, id) {
  const make={gate:makeGate,sweeper:makeSweeper,skimmer:makeSkimmer}[id];
  if(!make)return [];
  const anchor=chooseAnchor(city,id);if(!anchor)return [];
  const group=new THREE.Group();group.name='Street hazard: '+id;city.group.add(group);
  const h={...anchor,id,group,homeX:anchor.x,homeZ:anchor.z,lastHit:-100,warned:false,hits:0,lastLoss:0};
  h.group.position.set(h.x,0,h.z);h.group.rotation.y=h.yaw;
  make(city,h,kit(city));
  return [h];
}

function tell(game, key, amount) {
  game.rivalNoticeUntil=game.elapsed+1.35;
  game.ui.toast(game.ui.t(key).replace('{n}', amount ?? ''),1350);
}
function cue(game,h,key,amount) {
  h.lastHit=game.elapsed;h.hits++;
  tell(game,key,amount);
  game.audio.streetHazard(h.id);
  game.shake=Math.max(game.shake,h.id==='gate'?.28:.44);
  game.effects.burst(new THREE.Vector3(game.hole.x,.6,game.hole.z),AMBER,9,4.3,3.1,.40);
}
function animateGate(game,h) {
  const clock=(game.elapsed+1.1)%6;
  const open=clock<3.18?0:clock<3.7?ease((clock-3.18)/.52):clock<5.35?1:1-ease(clamp((clock-5.35)/.65,0,1));
  h.arm.position.y=.84+open*2.63;
  // Avoid trapping someone in the shutter's middle while the arm lowers.
  const player=game.hole, cos=Math.cos(h.yaw), sin=Math.sin(h.yaw);
  const px=player.x-h.x,pz=player.z-h.z;
  const nx=(px*cos-pz*sin),nz=(px*sin+pz*cos);
  const clearance=.43+player.radius*.68;
  const geometric=Math.abs(nx)<2.95+player.radius*.48&&Math.abs(nz)<clearance;
  if (open>.54 && geometric)h.clearPass=true;
  else if(!geometric)h.clearPass=false;
  h.halo.material.opacity=open<.54?.50:.18;
  h.lens.material.color.set(open<.54?RED:'#92e9a5');
  h.open=open;
  if(open>=.54||!geometric||h.clearPass)return;
  const into=player.vel.x*sin+player.vel.y*cos;
  const fromSide=(nz-into*.045)<0?-1:1;
  player.pos.set(h.x+nx*cos+fromSide*clearance*sin,h.z-nx*sin+fromSide*clearance*cos);
  player.vel.x-=into*sin;player.vel.y-=into*cos;
  if(game.elapsed-h.lastHit>1.15)cue(game,h,'hazardGateHit');
}
function animateSweeper(game,h,dt) {
  const player=game.hole;
  let dx=player.x-h.x,dz=player.z-h.z;
  const d=Math.hypot(dx,dz),now=game.elapsed;
  const hunting=d<13 && now-h.lastHit>1.7;
  if(!hunting){dx=h.homeX-h.x;dz=h.homeZ-h.z;}
  const step=Math.min(Math.hypot(dx,dz),dt*(hunting?5.7:2.0));
  if(step>.0001){
    const m=Math.hypot(dx,dz);
    let x=h.x+dx/m*step,z=h.z+dz/m*step;
    const b=game.city.bounds;x=clamp(x,b.minX+1,b.maxX-1);z=clamp(z,b.minZ+1,b.maxZ-1);
    if(!game.city.nearBuilding(x,z,1.18)) {h.x=x;h.z=z;h.group.position.set(x,0,z);}
    const target=angle({x:dx,z:dz});
    h.group.rotation.y+=Math.atan2(Math.sin(target-h.group.rotation.y),Math.cos(target-h.group.rotation.y))*Math.min(1,dt*10);
  }
  h.brushes.forEach((b,i)=>{b.rotation.y+=(i?1:-1)*dt*(hunting?18:7);});
  h.halo.material.opacity=hunting?.62:.24;
  if(d<1.00+player.radius*.62 && now-h.lastHit>2.4) {
    const loss=game.combo>1;
    game.combo=0;game.comboTimer=0;
    game.hazardSlowUntil=now+.85;
    cue(game,h,loss?'hazardSweepCombo':'hazardSweepSlow');
  }
}
function animateSkimmer(game,h,dt) {
  const player=game.hole, d=Math.hypot(player.x-h.x,player.z-h.z);
  const ready=game.elapsed-h.lastHit>4;
  h.coin.rotation.y+=dt*(ready?5.1:1.7);
  h.coin.position.y=2.08+.09*Math.sin(game.elapsed*4);
  h.halo.material.opacity=ready?.65:.21;
  if(d>3.18)h.inField=false;
  if(!ready||h.inField||d>=2.87)return;
  h.inField=true;
  if(!game.score){tell(game,'hazardSkimmerWarn');return;}
  const loss=Math.min(game.score,160,Math.max(1,Math.round(game.score*.20)));
  game.score-=loss;h.lastLoss=loss;
  const at=game.project(new THREE.Vector3(player.x,1.10,player.z));
  if(at)game.ui.floatAt('\u2066−'+loss+'\u2069',at.x,at.y-22,'danger big');
  cue(game,h,'hazardSkimmerHit',loss);
}
export function updateStreetHazards(game, dt) {
  for(const h of game.city.streetHazards){
    const d=Math.hypot(game.hole.x-h.x,game.hole.z-h.z);
    if(d<10 && !h.warned){h.warned=true;tell(game,'hazard_'+h.id);}
    if(h.id==='gate')animateGate(game,h);
    else if(h.id==='sweeper')animateSweeper(game,h,dt);
    else animateSkimmer(game,h,dt);
  }
}
