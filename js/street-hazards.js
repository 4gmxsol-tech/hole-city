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

function makeClock(city,h,k) {
  k.cyl(h.group,1.04,1.25,.24,8,STEEL,0,.25);
  k.cyl(h.group,.38,.54,1.35,8,PLATE,0,.85);
  h.face=new THREE.Group();h.face.position.set(0,1.94,0);h.face.rotation.x=-.63;h.group.add(h.face);
  const dial=k.cyl(h.face,.86,.86,.29,10,AMBER,0,0,0,false);dial.rotation.x=Math.PI/2;
  const center=k.cyl(h.face,.68,.68,.31,10,STEEL,0,0,0,false);center.rotation.x=Math.PI/2;
  for(let i=0;i<8;i++){
    const a=i*PI2/8;
    const tick=k.box(h.face,.075,.135,.026,CREAM,Math.sin(a)*.55,Math.cos(a)*.55,.174,false);tick.rotation.z=-a;
  }
  h.hand=new THREE.Group();h.hand.position.z=.193;h.face.add(h.hand);
  k.box(h.hand,.09,.56,.035,AMBER,0,.18,0,false);
  k.box(h.hand,.34,.09,.035,RED,.13,0,0,false);
  h.halo=k.ring(h.group,3.10,.123,AMBER,14);
}
function makeSplitter(city,h,k) {
  h.fragments=[];
  for(let i=0;i<3;i++){
    const part=new THREE.Group();h.group.add(part);
    k.cyl(part,.58,.76,.82,5,PLATE,0,.55,0);
    k.cyl(part,.61,.61,.20,5,AMBER,0,.91,0,false);
    k.cyl(part,.37,.49,.26,5,STEEL,0,1.13,0,false);
    h.fragments.push({group:part,theta:(i+.12)*PI2/3,r:.39,state:'idle',hit:-100});
  }
  h.halo=k.ring(h.group,3.08,.115,AMBER,15);
}
function makeLate(city,h,k) {
  h.body=new THREE.Group();h.group.add(h.body);
  k.cyl(h.body,.96,1.32,.33,7,STEEL,0,.34);
  k.cyl(h.body,.56,.79,.91,7,PLATE,0,.85);
  h.fan=new THREE.Group();h.fan.position.y=1.41;h.body.add(h.fan);
  for(let i=0;i<3;i++) {
    const a=i*PI2/3;
    const fin=k.box(h.fan,.28,.24,1.13,AMBER,Math.sin(a)*.68,0,Math.cos(a)*.68,false);fin.rotation.y=a+.35;
  }
  k.cyl(h.fan,.23,.32,.36,8,CREAM,0,.15,0,false);
  h.halo=k.ring(h.group,2.0,.13,AMBER,14);
  h.body.visible=false;h.halo.visible=false;
}

// Center of one road segment, away from the start and from vanilla barricade intersections.
function chooseAnchor(city,kind) {
  const {roadX,roadZ,blockX,blockZ}=city.layout;
  const out=[];
  for(const x of roadX.slice(1,-1))for(const z of blockZ)out.push({x,z,yaw:0});
  for(const z of roadZ.slice(1,-1))for(const x of blockX)out.push({x,z,yaw:Math.PI/2});
  if(kind==='late') {
    const r=city.layout.B/2-2;
    for(const x of blockX)for(const z of blockZ)for(const [dx,dz] of [[r,r],[-r,r],[r,-r],[-r,-r],[0,r],[0,-r]])out.push({x:x+dx,z:z+dz,yaw:0});
  }
  let best;
  for(const p of out){
    const d=Math.hypot(p.x-city.startPoint.x,p.z-city.startPoint.z);
    if(d<15||d>50)continue;
    if(city.rival&&Math.hypot(p.x-city.rival.x,p.z-city.rival.z)<18)continue;
    if(city.nearBuilding(p.x,p.z,3.7))continue;
    const congestion=city.objects.filter(o=>!o.driving&&Math.hypot(o.x-p.x,o.z-p.z)<3.8).length;
    const waveFood=kind==='late'?city.objects.filter(o=>o.category==='prop'&&o.sizeClass<=2&&Math.hypot(o.x-p.x,o.z-p.z)<10.2).length:0;
    const rank=Math.abs(d-(kind==='gate'?21:28)) + congestion*3.5 - 11*waveFood;
    if(!best||rank<best.rank)best={...p,rank};
  }
  return best;
}

export function buildStreetHazards(city, id) {
  const make={gate:makeGate,sweeper:makeSweeper,skimmer:makeSkimmer,clock:makeClock,splitter:makeSplitter,late:makeLate}[id];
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
function animateClock(game,h,dt) {
  const player=game.hole;
  const d=Math.hypot(player.x-h.x,player.z-h.z), now=game.elapsed;
  if(d>3.5)h.inField=false;
  h.hand.rotation.z-=dt*(now<game.hazardClockUntil?12:1.8);
  h.halo.material.opacity=now-h.lastHit>5?.73:.25;
  if(d>=3.0||h.inField||now-h.lastHit<=5)return;
  h.inField=true;game.hazardClockUntil=now+2.6;cue(game,h,'hazardClockHit');
}
function animateSplitter(game,h,dt) {
  const p=game.hole,now=game.elapsed;
  const d=Math.hypot(p.x-h.x,p.z-h.z);
  if(h.splitAt==null && d<3.45) {
    h.splitAt=now;cue(game,h,'hazardSplitHit');
  }
  h.halo.material.opacity=h.splitAt==null?.67:.24;
  const f=h.splitAt==null?0:ease(clamp((now-h.splitAt)/.68,0,1));
  for(const part of h.fragments){
    if(part.state==='gone')continue;
    const rad=.41+f*2.40, x=Math.sin(part.theta)*rad, z=Math.cos(part.theta)*rad;
    if(part.state==='collect'){
      part.fade-=dt*3.7;part.group.scale.setScalar(Math.max(.02,part.fade));
      if(part.fade<=0){part.group.visible=false;part.state='gone';}
      continue;
    }
    part.group.position.set(x,Math.sin(f*Math.PI)*.32,z);
    part.group.rotation.z=Math.sin(f*Math.PI)*(part.theta>2.2?.28:-.28);
    const dx=p.x-h.x-x,dz=p.z-h.z-z,dist=Math.hypot(dx,dz);
    if(f<.26||dist>.65+p.radius*.68)continue;
    if(p.radius>=2.8){
      part.state='collect';part.fade=1;
      game.effects.burst(new THREE.Vector3(h.x+x,.7,h.z+z),AMBER,5,3,3,.30);
    } else if(now-part.hit>.8){
      part.hit=now;
      p.clearTarget();p.vel.set(dx/(dist||1)*8,dz/(dist||1)*8);
      game.rivalRecoil=Math.max(game.rivalRecoil,.18);
      if(now-h.lastHit>1.05)tell(game,'hazardSplitBlock');
    }
  }
}
function animateLate(game,h,dt) {
  // Nothing on the road before the final seconds. It rises, warns, then disperses props once.
  const time=game.timeLeft, now=game.elapsed;
  if(h.raisedAt==null && time<=16){h.raisedAt=now;h.body.visible=true;h.halo.visible=true;}
  if(h.raisedAt==null)return;
  const t=now-h.raisedAt;
  h.body.position.y=-1.64*(1-ease(clamp(t/.60,0,1)));
  h.fan.rotation.y+=dt*(t<1.05?4:12);
  const p=game.hole, d=Math.hypot(p.x-h.x,p.z-h.z);
  if(d<15&&!h.warned){h.warned=true;tell(game,'hazard_late');}
  if(t>1.05&&!h.wave){
    h.wave=game.city.objects.filter(o=>o.state==='idle'&&!o.isBuilding&&!o.isGoal&&o.category==='prop'&&o.sizeClass<=2&&Math.hypot(o.x-h.x,o.z-h.z)<10.2)
      .map(o=>({o,angle:Math.atan2(o.x-h.x,o.z-h.z)}));
    if(d<18)cue(game,h,'hazardLateHit');
  }
  const ringP=clamp((t-1.05)/.72,0,1);
  h.halo.scale.x=h.halo.scale.z=1+ringP*3.5;
  h.halo.material.opacity=t<1.05?.6+Math.sin(t*15)*.21:(1-ringP)*.75;
  if(!h.wave||ringP>=1)return;
  const bounds=game.city.bounds;
  for(const v of h.wave){
    const o=v.o;if(o.state!=='idle')continue;
    const speed=(1-ringP)*10;
    const x=clamp(o.x+Math.sin(v.angle)*dt*speed,bounds.minX+.55,bounds.maxX-.55);
    const z=clamp(o.z+Math.cos(v.angle)*dt*speed,bounds.minZ+.55,bounds.maxZ-.55);
    if(game.city.nearBuilding(x,z,o.radius*.45))continue;
    o.x=x;o.z=z;o.group.position.x=x;o.group.position.z=z;
    o.wobble=Math.max(o.wobble,.45);
  }
}

export function updateStreetHazards(game, dt) {
  for(const h of game.city.streetHazards){
    const d=Math.hypot(game.hole.x-h.x,game.hole.z-h.z);
    if(d<10 && !h.warned && h.id!=='late'){h.warned=true;tell(game,'hazard_'+h.id);}
    if(h.id==='gate')animateGate(game,h);
    else if(h.id==='sweeper')animateSweeper(game,h,dt);
    else if(h.id==='skimmer')animateSkimmer(game,h,dt);
    else if(h.id==='clock')animateClock(game,h,dt);
    else if(h.id==='splitter')animateSplitter(game,h,dt);
    else animateLate(game,h,dt);
  }
}
