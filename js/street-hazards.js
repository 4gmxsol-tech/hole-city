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

function makePress(city,h,k) {
  // Two hydraulic jaws slide in from the kerbs; no overhead beam, so the squeeze
  // stays readable from the top-down phone camera.
  h.jaws=[];
  for(const side of [-1,1]){
    const jaw=new THREE.Group();jaw.position.set(side*2.95,0,0);h.group.add(jaw);
    k.box(jaw,1.50,.95,1.45,PLATE,0,.92);
    k.box(jaw,1.50,.22,.44,AMBER,0,1.45,.55,false);
    k.box(jaw,1.50,.22,.44,AMBER,0,1.45,-.55,false);
    for(let j=-1;j<=1;j++)k.box(jaw,.40,.52,.30,AMBER,j*.46,.74,.80,false);
    const ram=k.cyl(jaw,.30,.30,1.40,8,STEEL,0,1.00,0);ram.rotation.z=Math.PI/2;ram.position.x=side*1.05;
    h.jaws.push({group:jaw,side});
  }
  for(const side of [-1,1]){
    k.box(h.group,.52,.34,3.05,STEEL,side*3.35,.17);
    k.box(h.group,.66,.22,.70,AMBER,side*3.35,.44,0,false);
  }
  h.halo=k.ring(h.group,3.55,.12,AMBER,14);
}
function makeDrag(city,h,k) {
  k.cyl(h.group,1.02,1.22,.28,8,STEEL,0,.28);
  k.cyl(h.group,.42,.52,1.10,8,PLATE,0,.80);
  h.head=new THREE.Group();h.head.position.set(0,.52,0);h.group.add(h.head);
  k.box(h.head,1.62,.62,.62,STEEL,0,0,0);
  k.box(h.head,1.34,.20,.30,AMBER,0,.44,0,false);
  for(const s of [-1,1]){
    k.box(h.head,.40,.44,1.46,AMBER,s*.61,0,.92,false);
    k.box(h.head,.46,.48,.36,RED,s*.61,0,1.66,false);
  }
  h.field=new THREE.Mesh(city.geo(new THREE.CircleGeometry(6.2,26)),city.mat(new THREE.MeshBasicMaterial({color:AMBER,transparent:true,opacity:.09,depthWrite:false})));
  h.field.rotation.x=-Math.PI/2;h.field.position.y=.212;h.group.add(h.field);
  h.halo=k.ring(h.group,3.9,.11,AMBER,16);
}
function makeSlick(city,h,k) {
  const patch=new THREE.Mesh(city.geo(new THREE.CircleGeometry(4.2,22)),city.mat(new THREE.MeshBasicMaterial({color:'#1d1a2c',transparent:true,opacity:.88,depthWrite:false})));
  patch.rotation.x=-Math.PI/2;patch.position.y=.205;patch.scale.set(1,.62,1);h.group.add(patch);
  h.sheen=[];
  for(let i=0;i<5;i++){
    const band=new THREE.Mesh(city.geo(new THREE.PlaneGeometry(3.0-i*.3,.22)),city.mat(new THREE.MeshBasicMaterial({color:AMBER,transparent:true,opacity:.55,depthWrite:false})));
    band.rotation.x=-Math.PI/2;band.position.set((i-2)*.45,.215,(i%2?.62:-.52));band.scale.x=1+Math.sin(i)*.3;
    h.group.add(band);h.sheen.push(band);
  }
  h.patch=patch;
  h.halo=k.ring(h.group,4.55,.10,AMBER,18);
}
function makeSnatcher(city,h,k) {
  k.box(h.group,2.85,.66,3.05,STEEL,0,.40);
  k.box(h.group,2.50,.86,1.55,PLATE,0,1.12,-.52);
  k.box(h.group,2.50,.16,.30,AMBER,0,1.60,.30,false);
  for(const x of [-1.28,1.28])for(const z of [-1.02,1.02]){
    const wheel=k.cyl(h.group,.42,.42,.34,8,STEEL,x,.34,z);wheel.rotation.z=Math.PI/2;
  }
  k.box(h.group,1.44,.22,.42,AMBER,0,1.44,-.42,false);
  h.mast=k.cyl(h.group,.34,.44,1.25,8,PLATE,0,1.62);
  k.cyl(h.group,.47,.47,.20,8,AMBER,0,2.26,0,false);
  h.boom=new THREE.Group();h.boom.position.y=2.34;h.group.add(h.boom);
  k.box(h.boom,4.9,.34,.40,PLATE,2.2,0,0);
  k.box(h.boom,4.9,.12,.42,AMBER,2.2,.21,0,false);
  k.box(h.boom,.9,.9,.9,AMBER,.9,.1,0,false);
  k.box(h.boom,1.05,.95,.86,STEEL,.30,.10,0);
  h.cable=k.box(h.boom,.09,2.6,.09,CREAM,4.3,-1.3,0,false);
  h.claw=new THREE.Group();h.claw.position.set(4.3,-2.6,0);h.boom.add(h.claw);
  h.fingers=[];
  for(const side of [-1,1]){
    const f=new THREE.Group();f.position.set(side*.26,0,0);h.claw.add(f);
    k.box(f,.15,.52,.30,AMBER,0,-.24,0,false);
    h.fingers.push({group:f,side});
  }
  h.halo=k.ring(h.group,2.55,.10,AMBER,12);
  h.mark=k.ring(h.group,1.45,.10,AMBER,10);h.mark.visible=false;
}
// The crane needs something to grab: park it beside real street furniture.
function chooseGrabAnchor(city,avoid) {
  const b=city.bounds;
  const near=(x,z)=>x<b.minX+2||x>b.maxX-2||z<b.minZ+2||z>b.maxZ-2||city.nearBuilding(x,z,2.7);
  const d0=(p)=>Math.hypot(p.x-city.startPoint.x,p.z-city.startPoint.z);
  let best;
  for(const o of city.objects){
    if(o.state!=='idle'||o.driving||o.category==='rival'||o.sizeClass>3)continue;
    for(const [dx,dz] of [[3.9,0],[-3.9,0],[0,3.9],[0,-3.9],[2.8,2.8],[-2.8,2.8],[2.8,-2.8],[-2.8,-2.8]]){
      const x=o.x+dx,z=o.z+dz;
      if(near(x,z))continue;
      const roadGap=Math.min(...city.layout.roadX.map((rx)=>Math.abs(x-rx)),...city.layout.roadZ.map((rz)=>Math.abs(z-rz)));
      if(roadGap>3.6)continue;
      const d=Math.hypot(x-city.startPoint.x,z-city.startPoint.z);
      if(d<14||d>46)continue;
      if(city.rival&&Math.hypot(x-city.rival.x,z-city.rival.z)<16)continue;
      if(avoid&&Math.hypot(x-avoid.x,z-avoid.z)<18)continue;
      const rank=Math.abs(d-26);
      if(!best||rank<best.rank)best={x,z,yaw:Math.atan2(o.x-x,o.z-z),rank};
    }
  }
  return best;
}

// Center of one road segment, away from the start and from vanilla barricade intersections.
function chooseAnchor(city,kind,avoid) {
  const {roadX,roadZ,blockX,blockZ}=city.layout;
  const out=[];
  // Road centres at block corners plus half-block steps, so a hazard can sit
  // where the food actually is instead of only at segment centres.
  const step=(city.layout.B||22)*0.5;
  for(const x of roadX.slice(1,-1))for(const z of blockZ)for(const dz of [0,step,-step])out.push({x,z:z+dz,yaw:0});
  for(const z of roadZ.slice(1,-1))for(const x of blockX)for(const dx of [0,step,-step])out.push({x:x+dx,z,yaw:Math.PI/2});
  if(kind==='late') {
    const r=city.layout.B/2-2;
    for(const x of blockX)for(const z of blockZ)for(const [dx,dz] of [[r,r],[-r,r],[r,-r],[-r,-r],[0,r],[0,-r]])out.push({x:x+dx,z:z+dz,yaw:0});
  }
  let best;
  for(const p of out){
    const d=Math.hypot(p.x-city.startPoint.x,p.z-city.startPoint.z);
    if(d<11||d>50)continue;
    if(city.rival&&Math.hypot(p.x-city.rival.x,p.z-city.rival.z)<18)continue;
    if(avoid&&Math.hypot(p.x-avoid.x,p.z-avoid.z)<18)continue;
    if(city.nearBuilding(p.x,p.z,3.7))continue;
    const congestion=city.objects.filter(o=>!o.driving&&Math.hypot(o.x-p.x,o.z-p.z)<3.8).length;
    // Hazards are only felt if they sit where the eating actually happens.
    const food=city.objects.filter(o=>o.category==='prop'&&o.sizeClass<=3&&Math.hypot(o.x-p.x,o.z-p.z)<7.5).length;
    const grabFood=kind==='snatcher'?city.objects.filter(o=>o.state==='idle'&&!o.driving&&o.category!=='rival'&&o.sizeClass<=3&&Math.hypot(o.x-p.x,o.z-p.z)<4.45).length:0;
    const waveFood=kind==='late'?city.objects.filter(o=>o.category==='prop'&&o.sizeClass<=2&&Math.hypot(o.x-p.x,o.z-p.z)<10.2).length:0;
    // Prefer the road the player starts on, at a distance they will actually cross.
    const onStartRoad=Math.abs(p.x-city.startPoint.x)<.6||Math.abs(p.z-city.startPoint.z)<.6;
    const rank=Math.abs(d-(kind==='gate'?15:17)) + congestion*3.5 - 4.2*food - 11*waveFood - 9*grabFood - (onStartRoad?7:0);
    if(!best||rank<best.rank)best={...p,rank};
  }
  return best;
}

const MAKERS={gate:makeGate,sweeper:makeSweeper,skimmer:makeSkimmer,clock:makeClock,splitter:makeSplitter,late:makeLate,press:makePress,slick:makeSlick,snatcher:makeSnatcher,drag:makeDrag};

function buildOne(city,kind,avoid){
  const make=MAKERS[kind];
  if(!make)return null;
  const anchor=kind==='snatcher'?chooseGrabAnchor(city,avoid):chooseAnchor(city,kind,avoid);
  if(!anchor)return null;
  const group=new THREE.Group();group.name='Street hazard: '+kind;city.group.add(group);
  const h={...anchor,id:kind,group,homeX:anchor.x,homeZ:anchor.z,lastHit:-100,warned:false,hits:0,lastLoss:0,phase:'wait'};
  h.group.position.set(h.x,0,h.z);h.group.rotation.y=h.yaw;
  make(city,h,kit(city));
  return h;
}

export function buildStreetHazards(city, id, id2) {
  const out=[];
  const first=buildOne(city,id,null);
  if(first)out.push(first);
  if(id2&&id2!==id){
    const second=buildOne(city,id2,first?{x:first.x,z:first.z}:null);
    if(second)out.push(second);
  }
  return out;
}

function tell(game, key, amount, seconds = 1.35) {
  game.rivalNoticeUntil=game.elapsed+seconds;
  game.ui.toast(game.ui.t(key).replace('{n}', amount ?? ''),Math.round(seconds*1000));
}
// What a hit actually costs. The clock is the only currency every level uses, so
// each hazard takes a bite of it on top of its own trick.
const HAZARD_TIME={gate:1.2,sweeper:2.5,clock:1.0,splitter:1.5,skimmer:0.8,late:2.0,press:1.2,slick:1.0,snatcher:1.5,drag:2.0};

function cue(game,h,key,amount,seconds=1.35) {
  h.lastHit=game.elapsed;h.hits++;
  const cost=HAZARD_TIME[h.id]||0;
  if(cost>0&&game.state==='playing'){
    game.timeLeft=Math.max(0,game.timeLeft-cost);
    const at=game.project(new THREE.Vector3(game.hole.x,1.10,game.hole.z));
    if(at)game.ui.floatAt('\u2066\u2212'+cost.toFixed(1)+'s\u2069',at.x,at.y-40,'danger');
  }
  tell(game,key,amount,seconds);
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

function animatePress(game,h,dt) {
  const p=game.hole, now=game.elapsed;
  if(h.restoreAt&&now>=h.restoreAt){
    p.radius/=h.keep;p.targetRadius/=h.keep;p.group.scale.setScalar(p.radius);
    h.restoreAt=0;
  }
  const cycle=(now+1.6)%4.6;
  // open, closing (telegraphed), clamped, opening
  const close=cycle<2.1?0:cycle<2.8?ease((cycle-2.1)/.7):cycle<3.3?1:1-ease((cycle-3.3)/1.3);
  for(const jaw of h.jaws)jaw.group.position.x=jaw.side*(2.95-close*1.30);
  const cos=Math.cos(h.yaw),sin=Math.sin(h.yaw);
  const along=(p.x-h.x)*sin+(p.z-h.z)*cos;
  const across=(p.x-h.x)*cos-(p.z-h.z)*sin;
  const inside=Math.abs(across)<2.35+Math.min(p.radius,.9)&&Math.abs(along)<1.05+p.radius*.7;
  h.halo.material.opacity=close>.35?.62:.22;
  if(!inside)h.squeezeDone=false;
  if(close<.55||!inside||h.squeezeDone||now-h.lastHit<4.2)return;
  h.squeezeDone=true;
  const keep=.62;
  p.radius*=keep;p.targetRadius*=keep;p.group.scale.setScalar(p.radius);
  h.restoreAt=now+2.4;h.keep=keep;
  cue(game,h,'hazardPressHit');
  game.ui.floatAt('−38%',window.innerWidth/2,window.innerHeight*.42,'danger big');
}
function animateDrag(game,h,dt) {
  const p=game.hole,now=game.elapsed;
  const dx=h.x-p.x,dz=h.z-p.z,d=Math.hypot(dx,dz);
  const ready=now-h.lastHit>6.5;
  h.halo.material.opacity=ready?.60:.20;
  if(h.phase!=='charge'&&h.phase!=='pull'){
    h.field.material.opacity=.06+.025*Math.sin(now*3);
    h.head.rotation.y=0;
    if(!ready||d>6.4)return;
    h.phase='charge';h.stageAt=now;
  }
  if(h.phase==='charge'){
    const t=clamp((now-h.stageAt)/.85,0,1);
    h.field.material.opacity=.09+.34*t;
    h.head.rotation.y=Math.sin(now*26)*.06;
    if(t<1)return;
    h.phase='pull';h.stageAt=now;
    cue(game,h,'hazardDragPull');
  }
  if(h.phase==='pull'){
    const t=clamp((now-h.stageAt)/1.55,0,1);
    const pull=3.0*(1-t*.35);
    if(d>.6){p.pos.x+=dx/d*pull*dt;p.pos.y+=dz/d*pull*dt;}
    h.field.material.opacity=.40*(1-t);
    h.head.rotation.y=Math.sin(now*18)*.03;
    if(t<1)return;
    h.phase='wait';h.lastHit=now;
  }
}
function animateSlick(game,h,dt) {
  const p=game.hole,now=game.elapsed;
  const dx=p.x-h.x,dz=p.z-h.z;
  const along=dx*Math.sin(h.yaw)+dz*Math.cos(h.yaw);
  const across=dx*Math.cos(h.yaw)-dz*Math.sin(h.yaw);
  const inside=(along*along)/(4.2*4.2)+(across*across)/(2.6*2.6)<1;
  game.hazardSlick=inside;
  h.sheen.forEach((b,i)=>{b.material.opacity=.34+.30*Math.abs(Math.sin(now*1.7+i));});
  h.halo.material.opacity=inside?.30:.52;
  if(inside&&now-h.lastHit>4.5)cue(game,h,'hazard_slick',undefined,2.4);
}
function animateSnatcher(game,h,dt) {
  const p=game.hole,now=game.elapsed;
  if(h.phase==='wait'){
    h.boom.rotation.y+=dt*.25;
    for(const f of h.fingers)f.group.rotation.z=f.side*-.5;
    h.claw.position.y=-2.6;h.cable.scale.y=1;h.cable.position.y=-1.3;
    if(now-h.lastHit<11||Math.hypot(p.x-h.x,p.z-h.z)>12)return;
    const toHole={x:p.x-h.x,z:p.z-h.z};
    const sameSide=(o)=>((o.x-h.x)*toHole.x+(o.z-h.z)*toHole.z)>0.2;
    const near=game.city.objects.filter(o=>o.state==='idle'&&!o.driving&&o.category!=='rival'&&o.sizeClass<=3
      &&Math.hypot(o.x-h.x,o.z-h.z)<4.35&&Math.hypot(o.x-p.x,o.z-p.z)>1.6);
    const onHoleSide=near.filter(sameSide);
    const target=(onHoleSide.length?onHoleSide:near)
      .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
    if(!target)return;
    h.target=target;h.phase='swing';h.stageAt=now;
    h.fromAngle=h.boom.rotation.y;
    h.toAngle=Math.atan2(target.x-h.x,target.z-h.z)-Math.PI/2;
  }
  if(h.phase==='swing'){
    const t=clamp((now-h.stageAt)/.55,0,1);
    h.boom.rotation.y=h.fromAngle+(h.toAngle-h.fromAngle)*ease(t);
    h.cable.scale.y=1+t*.9;h.cable.position.y=-1.3-t*1.15;
    h.claw.position.y=-2.6-t*2.3;
    if(t>=1){h.phase='grab';h.stageAt=now;h.target.state='carried';h.origin={x:h.target.x,z:h.target.z};}
  }
  if(h.phase==='grab'){
    const t=clamp((now-h.stageAt)/.35,0,1);
    for(const f of h.fingers)f.group.rotation.z=f.side*(.55-t*1.05);
    if(t>=1){h.phase='lift';h.stageAt=now;cue(game,h,'hazardSnatcherHit');}
  }
  if(h.phase==='lift'||h.phase==='swingOut'||h.phase==='drop'){
    const lift=h.phase==='lift'?clamp((now-h.stageAt)/.45,0,1):1;
    h.claw.position.y=-4.9+lift*3.9;
    h.cable.scale.y=1.9-lift*1.6;h.cable.position.y=-2.45+lift*1.55;
    if(h.target){
      h.target.x=h.x+Math.sin(h.boom.rotation.y+Math.PI/2)*4.3;
      h.target.z=h.z+Math.cos(h.boom.rotation.y+Math.PI/2)*4.3;
      h.target.group.position.set(h.target.x,1.9+lift*2.0,h.target.z);
    }
    if(h.phase==='lift'&&lift>=1){h.phase='swingOut';h.stageAt=now;h.fromAngle=h.boom.rotation.y;h.toAngle=h.fromAngle+Math.PI;}
    if(h.phase==='swingOut'){
      const t=clamp((now-h.stageAt)/.72,0,1);
      h.boom.rotation.y=h.fromAngle+(h.toAngle-h.fromAngle)*ease(t);
      if(h.target){
        h.target.x=h.x+Math.sin(h.boom.rotation.y+Math.PI/2)*6.05;
        h.target.z=h.z+Math.cos(h.boom.rotation.y+Math.PI/2)*6.05;
        h.target.group.position.set(h.target.x,3.15,h.target.z);
      }
      if(t>=1){h.phase='drop';h.stageAt=now;}
    }
    if(h.phase==='drop'){
      const t=clamp((now-h.stageAt)/.6,0,1);
      h.claw.position.y=-1.0-t*.9;
      if(h.target){
        h.target.group.position.set(h.target.x,1.9+2.0*(1-t),h.target.z);
        if(t>=.7){
          const b=game.city.bounds;
          const fx=clamp(h.target.x,b.minX+1,b.maxX-1),fz=clamp(h.target.z,b.minZ+1,b.maxZ-1);
          if(game.city.nearBuilding(fx,fz,.7)&&h.origin){h.target.x=h.origin.x;h.target.z=h.origin.z;}
          else {h.target.x=fx;h.target.z=fz;}
          h.target.group.position.set(h.target.x,h.target.baseY??0,h.target.z);
          h.target.state='idle';h.target.wobble=1;h.target=null;
        }
      }
      if(t>=1){h.phase='wait';h.stageAt=now;h.lastHit=now;}
    }
  }
  h.halo.material.opacity=h.phase==='wait'?.26:.64;
  const carry=(h.phase==='lift'||h.phase==='swingOut'||h.phase==='drop')&&!!h.target;
  h.mark.visible=carry;
  if(carry){
    const c=Math.cos(h.yaw),sn=Math.sin(h.yaw);
    const wx=h.target.x-h.x,wz=h.target.z-h.z;
    h.mark.position.set(wx*c-wz*sn,.30,wx*sn+wz*c);
    h.mark.scale.setScalar(1+.12*Math.sin(now*9));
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
    else if(h.id==='late')animateLate(game,h,dt);
    else if(h.id==='press')animatePress(game,h,dt);
    else if(h.id==='slick')animateSlick(game,h,dt);
    else if(h.id==='snatcher')animateSnatcher(game,h,dt);
    else animateDrag(game,h,dt);
  }
}
