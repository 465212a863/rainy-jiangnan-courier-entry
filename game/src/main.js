// Rainy Jiangnan Courier — original game code (Three.js is vendored in ../vendor/three.js).
// A lantern courier delivers 5 letters across a rainy Jiangnan water town in 180 seconds.
// ---------- 基础 ----------
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10222e);
scene.fog = new THREE.FogExp2(0x142a36, 0.011);

const camera = new THREE.PerspectiveCamera(55, innerWidth/innerHeight, 0.1, 300);
camera.position.set(0,16,26);

scene.add(new THREE.HemisphereLight(0x9fc4d8, 0x2a2018, 0.85));
const moon = new THREE.DirectionalLight(0xbcd8ee, 1.1);
moon.position.set(-30,45,-20);
moon.castShadow = true;
moon.shadow.mapSize.set(2048,2048);
moon.shadow.camera.left=-55; moon.shadow.camera.right=55;
moon.shadow.camera.top=55; moon.shadow.camera.bottom=-55;
scene.add(moon);
scene.add(new THREE.AmbientLight(0x33454f, 0.6));

// ---------- 材质 ----------
const M = {
  wall:  new THREE.MeshStandardMaterial({color:0xe8e0cc, roughness:.9}),
  wall2: new THREE.MeshStandardMaterial({color:0xd9cdb2, roughness:.9}),
  roof:  new THREE.MeshStandardMaterial({color:0x3d4a52, roughness:.85}),
  roof2: new THREE.MeshStandardMaterial({color:0x2f3c44, roughness:.85}),
  wood:  new THREE.MeshStandardMaterial({color:0x6b4a2f, roughness:.9}),
  stone: new THREE.MeshStandardMaterial({color:0x7d8a90, roughness:.95}),
  street:new THREE.MeshStandardMaterial({color:0x4c5a60, roughness:.7}),
  grass: new THREE.MeshStandardMaterial({color:0x2c4638, roughness:1}),
  water: new THREE.MeshStandardMaterial({color:0x17506b, roughness:.15, metalness:.55, transparent:true, opacity:.92}),
  lantern:new THREE.MeshStandardMaterial({color:0xff5a3c, emissive:0xff6a2a, emissiveIntensity:1.6, roughness:.5}),
  window:new THREE.MeshStandardMaterial({color:0xffc46b, emissive:0xffa63c, emissiveIntensity:1.1}),
  gold:  new THREE.MeshStandardMaterial({color:0xffc93c, emissive:0xcc8800, emissiveIntensity:.7, metalness:.6, roughness:.3}),
  red:   new THREE.MeshStandardMaterial({color:0xa83226, roughness:.8}),
};
const colliders = []; // {x,z,hw,hd}
function box(w,h,d,mat,x,y,z,parent=scene,shadow=true){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  m.position.set(x,y,z);
  if(shadow){m.castShadow=true;m.receiveShadow=true;}
  parent.add(m); return m;
}
// 灰瓦屋顶：三棱柱
function roofPrism(w,h,d,mat){
  const g = new THREE.CylinderGeometry(0.01,1,1,3,1);
  const m = new THREE.Mesh(g,mat);
  m.scale.set(w*0.62,h,d*0.58);
  m.rotation.z = Math.PI/2; m.rotation.y = Math.PI/2;
  m.castShadow = true;
  const grp = new THREE.Group(); grp.add(m);
  // 屋脊
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(w+0.3,0.18,0.3), mat);
  ridge.position.y = h*0.52; ridge.castShadow=true; grp.add(ridge);
  return grp;
}

// ---------- 地面 / 河道 / 石桥 ----------
const WORLD = 46; // 半边长
const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD*2+30, WORLD*2+30), M.grass);
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);
// 河道（沿 X 轴，z∈[-5,5]）
const river = new THREE.Mesh(new THREE.PlaneGeometry(WORLD*2+30, 10), M.water);
river.rotation.x = -Math.PI/2; river.position.y = 0.06; scene.add(river);
// 河岸石条
[-5.4,5.4].forEach(z=>{ box(WORLD*2+30,0.5,0.9,M.stone,0,0.22,z); });
// 沿河街道
[-8.5,8.5].forEach(z=>{
  const s = new THREE.Mesh(new THREE.PlaneGeometry(WORLD*2,5.4), M.street);
  s.rotation.x=-Math.PI/2; s.position.set(0,0.03,z); s.receiveShadow=true; scene.add(s);
});
// 纵向主街
const mainSt = new THREE.Mesh(new THREE.PlaneGeometry(6,WORLD*2), M.street);
mainSt.rotation.x=-Math.PI/2; mainSt.position.y=0.025; mainSt.receiveShadow=true; scene.add(mainSt);
// 石桥（拱形：分段抬高）
const bridge = new THREE.Group(); scene.add(bridge);
for(let i=-5;i<=5;i++){
  const y = 0.35 + Math.cos(i/5*Math.PI/2)*1.15;
  box(5.6,0.35,1.15,M.stone,0,y,i*1.08,bridge);
}
[-2.65,2.65].forEach(x=>{
  for(let i=-5;i<=5;i+=2){
    const y = 0.35 + Math.cos(i/5*Math.PI/2)*1.15;
    box(0.28,0.95,0.28,M.stone,x,y+0.55,i*1.08,bridge);
  }
});
function bridgeHeight(z){ return Math.abs(z)<=5.6 ? 0.55+Math.cos(z/5.6*Math.PI/2)*1.15 : 0; }

// ---------- 房屋 ----------
const signColors=[0xa83226,0x1f5f5b,0x8a6d1f,0x35507a,0x6b2d5b];
function house(x,z,w,d,h,faceDir,signIdx){
  const g = new THREE.Group(); g.position.set(x,0,z); scene.add(g);
  box(w,h,d, Math.random()<.5?M.wall:M.wall2, 0,h/2,0,g);
  const r = roofPrism(w+1.1, Math.min(2.2,w*0.34), d+1.1, Math.random()<.5?M.roof:M.roof2);
  r.position.y = h + Math.min(2.2,w*0.34)*0.42; g.add(r);
  // 门窗（朝街面）
  const fz = faceDir*(d/2+0.03);
  box(1.1,2.0,0.08,M.wood,0,1.0,fz,g,false);
  [-w/4,w/4].forEach(wx=>{
    if(Math.abs(wx)>0.9) box(1.0,1.1,0.08,M.window,wx,h*0.58,fz,g,false);
  });
  if(h>4.2){ [-w/4,w/4].forEach(wx=>box(0.9,1.0,0.08,M.window,wx,h*0.82,fz,g,false)); }
  // 招牌
  if(signIdx!==undefined){
    const sm = new THREE.MeshStandardMaterial({color:signColors[signIdx%signColors.length],roughness:.7});
    box(0.55,2.4,0.12,sm,w/2-0.5,h*0.62,faceDir*(d/2+0.35),g,false);
  }
  // 门口灯笼
  lantern(x-w/2+0.4, 2.6, z+faceDir*(d/2+0.55));
  lantern(x+w/2-0.4, 2.6, z+faceDir*(d/2+0.55));
  colliders.push({x,z,hw:w/2+0.35,hd:d/2+0.35});
  return g;
}
const lanternLights=[];
function lantern(x,y,z,withLight=false){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  const s=new THREE.Mesh(new THREE.SphereGeometry(0.34,14,12),M.lantern);
  s.scale.y=0.85; g.add(s);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,0.12,10),M.gold);
  cap.position.y=0.32; g.add(cap);
  const tassel=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.05,0.4,6),M.red);
  tassel.position.y=-0.45; g.add(tassel);
  if(withLight && lanternLights.length<10){
    const p=new THREE.PointLight(0xff9040,14,17,1.8);
    p.position.set(x,y,z); scene.add(p); lanternLights.push(p);
  }
  return g;
}
// 两岸临街房 + 后排房
let signI=0;
for(const side of [-1,1]){
  for(let x=-40;x<=40;x+=8.6){
    if(Math.abs(x)<6) continue;
    const w=6.4+Math.random()*1.6, h=3.6+Math.random()*2.6;
    house(x+(Math.random()-.5)*1.2, side*14.5, w, 6, h, -side, signI++);
  }
  for(let x=-38;x<=38;x+=10.5){
    if(Math.abs(x)<7) continue;
    house(x, side*25, 7.5, 7, 4+Math.random()*3, -side);
    house(x+4, side*36, 8, 7, 3.6+Math.random()*2.4, -side);
  }
}
// 街灯杆（带真光源，限量）
for(let x=-36;x<=36;x+=12){
  for(const z of [-6.8,6.8]){
    if(Math.abs(x)<4) continue;
    box(0.16,3.6,0.16,M.wood,x,1.8,z);
    lantern(x,3.7,z,true);
  }
}
lantern(-3.4,3.4,0,true); lantern(3.4,3.4,0,true);
// 桥头石狮子（粗模）
[-3.6,3.6].forEach(x=>[-6.4,6.4].forEach(z=>{
  box(0.8,0.7,0.8,M.stone,x,0.35,z);
  const lion=new THREE.Mesh(new THREE.SphereGeometry(0.45,10,8),M.stone);
  lion.position.set(x,1.05,z); lion.castShadow=true; scene.add(lion);
}));
// 柳树
function willow(x,z){
  const g=new THREE.Group(); g.position.set(x,0,z); scene.add(g);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.34,2.6,8),M.wood);
  trunk.position.y=1.3; trunk.castShadow=true; g.add(trunk);
  const leafMat=new THREE.MeshStandardMaterial({color:0x2e5d3a,roughness:1});
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;
    const strand=new THREE.Mesh(new THREE.ConeGeometry(0.55,3.2,7),leafMat);
    strand.position.set(Math.cos(a)*1.15,2.5,Math.sin(a)*1.15);
    strand.rotation.x=Math.PI; strand.castShadow=true; g.add(strand);
  }
  const top=new THREE.Mesh(new THREE.SphereGeometry(1.5,12,10),leafMat);
  top.position.y=4.1; top.scale.y=0.75; top.castShadow=true; g.add(top);
  colliders.push({x,z,hw:0.55,hd:0.55});
}
[[-16,-6.6],[18,-6.6],[-26,6.6],[28,6.6],[-8,6.6],[10,-6.6],[-34,-6.6],[36,6.6]].forEach(p=>willow(p[0],p[1]));
// 乌篷船
const boats=[];
function boat(x,z,dir){
  const g=new THREE.Group(); g.position.set(x,0.15,z); scene.add(g);
  box(4.6,0.5,1.5,M.wood,0,0.25,0,g);
  const canopy=new THREE.Mesh(new THREE.CylinderGeometry(0.85,0.85,2.4,12,1,false,0,Math.PI),M.roof2);
  canopy.rotation.z=Math.PI/2; canopy.rotation.y=Math.PI/2; canopy.position.y=0.55; g.add(canopy);
  const bl=new THREE.Mesh(new THREE.SphereGeometry(0.26,12,10),M.lantern);
  bl.position.set(2.1,1.0,0); g.add(bl);
  boats.push({g,dir,speed:0.7+Math.random()*0.5,phase:Math.random()*9});
}
boat(-24,-2.2,1); boat(14,2.4,-1); boat(34,-2.2,1);
// 远山 + 月亮
for(let i=0;i<9;i++){
  const a=i/9*Math.PI*2;
  const mtn=new THREE.Mesh(new THREE.ConeGeometry(26+Math.random()*14,20+Math.random()*13,6),
    new THREE.MeshStandardMaterial({color:0x1c3542,roughness:1}));
  mtn.position.set(Math.cos(a)*105,6,Math.sin(a)*105); scene.add(mtn);
}
const moonMesh=new THREE.Mesh(new THREE.SphereGeometry(4,20,16),
  new THREE.MeshBasicMaterial({color:0xf6ead0}));
moonMesh.position.set(-62,48,-78); scene.add(moonMesh);

// ---------- 雨 ----------
const RAIN_N=1600;
const rainPos=new Float32Array(RAIN_N*3);
for(let i=0;i<RAIN_N;i++){
  rainPos[i*3]=(Math.random()-.5)*110;
  rainPos[i*3+1]=Math.random()*34;
  rainPos[i*3+2]=(Math.random()-.5)*110;
}
const rainGeo=new THREE.BufferGeometry();
rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({
  color:0xaecfe0,size:0.16,transparent:true,opacity:0.55}));
scene.add(rain);

// ---------- 人物 ----------
function person(bodyColor,hatColor,isPlayer=false){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CylinderGeometry(0.30,0.46,1.05,12),
    new THREE.MeshStandardMaterial({color:bodyColor,roughness:.85}));
  body.position.y=0.95; body.castShadow=true; g.add(body);
  const belt=new THREE.Mesh(new THREE.CylinderGeometry(0.40,0.42,0.16,12),M.wood);
  belt.position.y=0.95; g.add(belt);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.30,16,12),
    new THREE.MeshStandardMaterial({color:0xe8b98d,roughness:.7}));
  head.position.y=1.78; head.castShadow=true; g.add(head);
  const hat=new THREE.Mesh(new THREE.ConeGeometry(0.62,0.34,16),
    new THREE.MeshStandardMaterial({color:hatColor,roughness:.95}));
  hat.position.y=2.02; hat.castShadow=true; g.add(hat);
  const armGeo=new THREE.CylinderGeometry(0.10,0.09,0.78,8);
  const armMat=new THREE.MeshStandardMaterial({color:bodyColor,roughness:.85});
  const armL=new THREE.Mesh(armGeo,armMat); armL.position.set(-0.46,1.18,0); g.add(armL);
  const armR=new THREE.Mesh(armGeo,armMat); armR.position.set(0.46,1.18,0); g.add(armR);
  const legGeo=new THREE.CylinderGeometry(0.13,0.11,0.55,8);
  const legMat=new THREE.MeshStandardMaterial({color:0x333a40,roughness:.9});
  const legL=new THREE.Mesh(legGeo,legMat); legL.position.set(-0.18,0.28,0); g.add(legL);
  const legR=new THREE.Mesh(legGeo,legMat); legR.position.set(0.18,0.28,0); g.add(legR);
  if(isPlayer){
    const satchel=box(0.52,0.42,0.22,new THREE.MeshStandardMaterial({color:0x8a5a2b,roughness:.9}),0.42,0.92,0.1,g);
    satchel.rotation.z=0.15;
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.20,12,10),M.lantern);
    lamp.position.set(0.62,0.78,0.35); g.add(lamp);
    const pl=new THREE.PointLight(0xffa050,10,12,1.8);
    pl.position.set(0.6,1.1,0.4); g.add(pl);
    const scarf=new THREE.Mesh(new THREE.TorusGeometry(0.30,0.10,8,16),M.red);
    scarf.rotation.x=Math.PI/2; scarf.position.y=1.52; g.add(scarf);
  }
  scene.add(g);
  return {g,armL,armR,legL,legR,phase:Math.random()*9};
}
const player=person(0x1f6f6b,0xc9a86a,true);
player.g.position.set(0,bridgeHeight(8),8.5);
// NPC 路人
const npcColors=[0x7a4a6b,0x4a5d8a,0x8a6d3b,0x5b7a4a,0x9a4a3a,0x3a6b7a,0x6b5b8a,0x7a7a4a];
const npcs=[];
for(let i=0;i<9;i++){
  const n=person(npcColors[i%npcColors.length],0x8a7a5a);
  const laneZ=(i%2? -8.5:8.5)+(Math.random()-.5)*2.4;
  n.g.position.set((Math.random()-.5)*72,0,laneZ);
  npcs.push({...n,dir:Math.random()<.5?-1:1,speed:1.1+Math.random()*1.1,laneZ});
}

// ---------- 任务点 / 印章 ----------
const stops=[
  {name:'临河茶馆', x:-20, z:-8.5},
  {name:'青石书院', x: 24, z: 8.5},
  {name:'回春药铺', x:-32, z: 8.5},
  {name:'醉仙酒肆', x: 34, z:-8.5},
  {name:'西津渡口', x:-40, z:-8.5},
];
const marker=new THREE.Group(); scene.add(marker);
const ring=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.13,10,36),M.gold);
ring.rotation.x=Math.PI/2; ring.position.y=0.25; marker.add(ring);
const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.95,15,16,1,true),
  new THREE.MeshBasicMaterial({color:0xffc93c,transparent:true,opacity:0.20,side:THREE.DoubleSide,depthWrite:false}));
beam.position.y=7.5; marker.add(beam);
const envelope=new THREE.Group(); marker.add(envelope);
box(0.95,0.62,0.08,new THREE.MeshStandardMaterial({color:0xf3e3bc,roughness:.6}),0,0,0,envelope,false);
box(0.3,0.3,0.1,M.red,0,0,0,envelope,false);
envelope.position.y=2.3;
const markerLight=new THREE.PointLight(0xffc93c,16,16,1.8);
markerLight.position.y=2.5; marker.add(markerLight);

const seals=[];
const sealSpots=[[-12,-8.5],[12,8.5],[0,0],[-28,8.5],[28,-8.5],[-6,-14],[6,14],[18,-8.5],[-18,8.5],[40,8.5],[-36,8.5],[0,20]];
for(const [x,z] of sealSpots){
  const s=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.18,6),M.gold);
  s.rotation.x=Math.PI/2.4;
  s.position.set(x,1.15+bridgeHeight(z)*0.7,z);
  s.castShadow=true; scene.add(s);
  seals.push({mesh:s,taken:false,baseY:s.position.y});
}

// ---------- 音效（WebAudio 合成，无外部文件） ----------
let audioCtx=null;
function chime(freq=880,dur=0.35,type='sine',vol=0.16){
  if(!audioCtx) return;
  const o=audioCtx.createOscillator(), g=audioCtx.createGain();
  o.type=type; o.frequency.value=freq;
  g.gain.setValueAtTime(vol,audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime+dur);
}
function deliverSound(){ chime(784,.3); setTimeout(()=>chime(1047,.45),130); setTimeout(()=>chime(1319,.5),260); }

// ---------- 游戏状态 ----------
const $=id=>document.getElementById(id);
let state='menu'; // menu | playing | ended
let timeLeft=180, score=0, delivered=0, sealsGot=0, elapsed=0;
const keys={};
let joyVec={x:0,y:0}, touchRun=false;
let heading=Math.PI; // 朝向（朝桥）
let walkPhase=0;

function toast(msg){
  const t=$('toast'); t.textContent=msg; t.style.opacity=1;
  clearTimeout(t._h); t._h=setTimeout(()=>t.style.opacity=0,1900);
}
function setQuest(){
  if(delivered<stops.length){
    const s=stops[delivered];
    marker.position.set(s.x,0,s.z);
    marker.visible=true;
    $('questName').textContent=s.name;
  } else marker.visible=false;
  $('letters').textContent=delivered+'/'+stops.length;
}
function resetGame(){
  timeLeft=180; score=0; delivered=0; sealsGot=0; elapsed=0;
  player.g.position.set(0,0,8.5); heading=Math.PI;
  seals.forEach(s=>{s.taken=false;s.mesh.visible=true;});
  $('score').textContent=0; $('time').textContent=180;
  setQuest();
}
function startGame(){
  if(!audioCtx){ try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){} }
  if(audioCtx && audioCtx.state==='suspended') audioCtx.resume();
  resetGame();
  $('startScreen').style.display='none';
  $('endScreen').style.display='none';
  state='playing';
  toast('✉️ 第一封信：送到临河茶馆！');
  chime(660,.25);
}
function endGame(win){
  state='ended';
  const timeBonus=win?Math.round(timeLeft)*10:0;
  if(win) score+=timeBonus;
  $('score').textContent=score;
  $('endTitle').textContent=win?'🎉 五封信全送达！':'⏰ 雨夜打烊了';
  $('endSub').textContent=win?'信差之名，名不虚传':'还剩 '+(stops.length-delivered)+' 封信，明晚再战';
  $('endStats').innerHTML=
    '送达信件 <b>'+delivered+' / '+stops.length+'</b><br>'+
    '拾取印章 <b>'+sealsGot+' / '+seals.length+'</b><br>'+
    (win?'剩余时间奖励 <b>+'+timeBonus+'</b><br>':'')+
    '最终得分 <b>'+score+'</b>'+(score>=2600?' 🏆 金牌信差':score>=1800?' 🥈 银牌信差':score>=1000?' 🥉 铜牌信差':'');
  $('endScreen').style.display='flex';
  if(win) deliverSound();
}
$('startBtn').onclick=startGame;
$('restartBtn').onclick=startGame;
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true; if(e.key.startsWith('Arrow'))e.preventDefault();});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});

// 触屏摇杆
const joy=$('joy'), knob=$('joyKnob');
let joyId=null;
function joyMove(e){
  const r=joy.getBoundingClientRect();
  let dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2);
  const len=Math.hypot(dx,dy), max=r.width/2-8;
  if(len>max){dx*=max/len;dy*=max/len;}
  knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
  joyVec={x:dx/max,y:dy/max};
}
joy.addEventListener('touchstart',e=>{joyId=e.changedTouches[0].identifier;joyMove(e.changedTouches[0]);e.preventDefault();},{passive:false});
addEventListener('touchmove',e=>{
  for(const t of e.changedTouches) if(t.identifier===joyId) joyMove(t);
},{passive:true});
addEventListener('touchend',e=>{
  for(const t of e.changedTouches) if(t.identifier===joyId){
    joyId=null; joyVec={x:0,y:0};
    knob.style.transform='translate(-50%,-50%)';
  }
});
const runBtn=$('runBtn');
runBtn.addEventListener('touchstart',e=>{touchRun=true;e.preventDefault();},{passive:false});
runBtn.addEventListener('touchend',()=>touchRun=false);

// ---------- 碰撞 ----------
function collide(p){
  p.x=THREE.MathUtils.clamp(p.x,-WORLD,WORLD);
  p.z=THREE.MathUtils.clamp(p.z,-WORLD,WORLD);
  // 河道：只有桥面（|x|<2.6）可过
  if(Math.abs(p.z)<5.6 && Math.abs(p.x)>=2.6){
    p.z = p.z>=0 ? 5.6 : -5.6;
  }
  for(const c of colliders){
    const dx=p.x-c.x, dz=p.z-c.z;
    if(Math.abs(dx)<c.hw && Math.abs(dz)<c.hd){
      const px=c.hw-Math.abs(dx), pz=c.hd-Math.abs(dz);
      if(px<pz) p.x=c.x+Math.sign(dx||1)*c.hw;
      else p.z=c.z+Math.sign(dz||1)*c.hd;
    }
  }
}

// ---------- 小地图 ----------
const mm=$('minimap').getContext('2d');
function drawMinimap(){
  const S=132, sc=S/(WORLD*2+8), cx=S/2, cy=S/2;
  mm.clearRect(0,0,S,S);
  mm.fillStyle='#1d3a2e'; mm.fillRect(0,0,S,S);
  mm.fillStyle='#17506b'; mm.fillRect(0,cy-5*sc,S,10*sc); // 河
  mm.fillStyle='#7d8a90'; mm.fillRect(cx-2.6*sc,cy-6*sc,5.2*sc,12*sc); // 桥
  mm.fillStyle='rgba(232,224,204,.55)';
  for(const c of colliders) if(c.hw>2) mm.fillRect(cx+(c.x-c.hw)*sc,cy+(c.z-c.hd)*sc,c.hw*2*sc,c.hd*2*sc);
  mm.fillStyle='#ffc93c';
  for(const s of seals) if(!s.taken){mm.beginPath();mm.arc(cx+s.mesh.position.x*sc,cy+s.mesh.position.z*sc,2,0,7);mm.fill();}
  if(delivered<stops.length){
    const s=stops[delivered], pulse=3.5+Math.sin(performance.now()/220)*1.6;
    mm.fillStyle='#ff5a3c'; mm.beginPath(); mm.arc(cx+s.x*sc,cy+s.z*sc,pulse,0,7); mm.fill();
    mm.strokeStyle='#ffd98a'; mm.beginPath(); mm.arc(cx+s.x*sc,cy+s.z*sc,pulse+3,0,7); mm.stroke();
  }
  const p=player.g.position;
  mm.fillStyle='#3ce0c8'; mm.beginPath(); mm.arc(cx+p.x*sc,cy+p.z*sc,3.6,0,7); mm.fill();
  mm.strokeStyle='#fff'; mm.lineWidth=1.4; mm.stroke();
}

// ---------- 主循环 ----------
const clock=new THREE.Clock();
const camTarget=new THREE.Vector3();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),0.05);
  const t=clock.elapsedTime;

  // 雨
  const rp=rainGeo.attributes.position.array;
  const px=player.g.position.x, pz=player.g.position.z;
  for(let i=0;i<RAIN_N;i++){
    rp[i*3+1]-=26*dt; rp[i*3]+=3.5*dt;
    if(rp[i*3+1]<0){
      rp[i*3+1]=32;
      rp[i*3]=px+(Math.random()-.5)*90;
      rp[i*3+2]=pz+(Math.random()-.5)*90;
    }
  }
  rainGeo.attributes.position.needsUpdate=true;
  // 河水微光 / 灯笼摇曳 / 船
  M.water.emissive=new THREE.Color(0x0a2e42);
  for(const b of boats){
    b.g.position.x+=b.dir*b.speed*dt;
    b.g.position.y=0.15+Math.sin(t*1.4+b.phase)*0.07;
    b.g.rotation.z=Math.sin(t+b.phase)*0.03;
    if(b.g.position.x>WORLD+16)b.g.position.x=-WORLD-16;
    if(b.g.position.x<-WORLD-16)b.g.position.x=WORLD+16;
  }
  lanternLights.forEach((l,i)=>{l.intensity=13+Math.sin(t*7+i*2.3)*2.2;});
  // 标记动画
  if(marker.visible){
    ring.scale.setScalar(1+Math.sin(t*4)*0.12);
    envelope.position.y=2.3+Math.sin(t*2.4)*0.28;
    envelope.rotation.y=t*1.6;
    beam.material.opacity=0.16+Math.sin(t*3)*0.06;
  }
  for(const s of seals) if(!s.taken){
    s.mesh.rotation.y+=dt*2.4;
    s.mesh.position.y=s.baseY+Math.sin(t*2.6+s.mesh.position.x)*0.16;
  }
  // NPC 巡游
  for(const n of npcs){
    n.g.position.x+=n.dir*n.speed*dt;
    if(n.g.position.x>WORLD-3)n.dir=-1;
    if(n.g.position.x<-WORLD+3)n.dir=1;
    n.g.rotation.y=n.dir>0?Math.PI/2:-Math.PI/2;
    const sw=Math.sin(t*6+n.phase)*0.5;
    n.armL.rotation.x=sw; n.armR.rotation.x=-sw;
    n.legL.rotation.x=-sw*0.8; n.legR.rotation.x=sw*0.8;
    n.g.position.y=Math.abs(Math.sin(t*6+n.phase))*0.05;
  }

  if(state==='playing'){
    elapsed+=dt;
    timeLeft-=dt;
    $('time').textContent=Math.max(0,Math.ceil(timeLeft));
    if(timeLeft<=10.5 && Math.ceil(timeLeft)!==animate._lastTick){
      animate._lastTick=Math.ceil(timeLeft); chime(520,.15,'square',0.07);
    }
    if(timeLeft<=0){ endGame(false); }

    // 输入方向（相机相对：固定北向，W=向河对岸 -z）
    let ix=0,iz=0;
    if(keys['w']||keys['arrowup'])iz-=1;
    if(keys['s']||keys['arrowdown'])iz+=1;
    if(keys['a']||keys['arrowleft'])ix-=1;
    if(keys['d']||keys['arrowright'])ix+=1;
    ix+=joyVec.x; iz+=joyVec.y;
    const len=Math.hypot(ix,iz);
    const running=keys['shift']||touchRun;
    const speed=running?11.5:6.8;
    if(len>0.12){
      ix/=Math.max(1,len); iz/=Math.max(1,len);
      const p=player.g.position;
      p.x+=ix*speed*dt; p.z+=iz*speed*dt;
      collide(p);
      const targetHeading=Math.atan2(ix,iz);
      let dh=targetHeading-heading;
      while(dh>Math.PI)dh-=Math.PI*2;
      while(dh<-Math.PI)dh+=Math.PI*2;
      heading+=dh*Math.min(1,dt*12);
      walkPhase+=dt*(running?13:9);
    }
    const p=player.g.position;
    p.y=bridgeHeight(p.z)+(len>0.12?Math.abs(Math.sin(walkPhase))*0.09:0);
    player.g.rotation.y=heading;
    const sw=len>0.12?Math.sin(walkPhase)*0.65:0;
    player.armL.rotation.x=sw; player.armR.rotation.x=-sw;
    player.legL.rotation.x=-sw*0.85; player.legR.rotation.x=sw*0.85;

    // 送达判定
    if(delivered<stops.length){
      const s=stops[delivered];
      const dist=Math.hypot(p.x-s.x,p.z-s.z);
      $('questDist').textContent='· 距离 '+Math.round(dist)+' 米';
      if(dist<2.1){
        const bonus=200+Math.max(0,Math.round(120-elapsed*0)) ;
        const speedBonus=Math.max(0,Math.round((timeLeft/180)*150));
        score+=200+speedBonus; delivered++;
        $('score').textContent=score;
        deliverSound();
        if(delivered>=stops.length){ setQuest(); endGame(true); }
        else{
          toast('✅ 已送达 '+s.name+'！+'+(200+speedBonus)+' 分，下一站：'+stops[delivered].name);
          setQuest();
        }
      }
    }
    // 印章拾取
    for(const s of seals){
      if(!s.taken && Math.hypot(p.x-s.mesh.position.x,p.z-s.mesh.position.z)<1.5){
        s.taken=true; s.mesh.visible=false; sealsGot++;
        score+=50; $('score').textContent=score;
        toast('🪙 拾取印章 +50（'+sealsGot+'/'+seals.length+'）');
        chime(1568,.28,'sine',0.13);
      }
    }
  }

  // 相机跟随（菜单时环绕小镇）
  if(state==='menu'){
    const a=t*0.07;
    camera.position.set(Math.sin(a)*38,17,Math.cos(a)*38);
    camera.lookAt(0,2,0);
  }else{
    const p=player.g.position;
    camTarget.set(p.x,15.5,p.z+19);
    camera.position.lerp(camTarget,Math.min(1,dt*3.2));
    camera.lookAt(p.x,1.6,p.z-3);
  }
  drawMinimap();
  renderer.render(scene,camera);
}
setQuest();
animate();

addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
