/** OREFRONT procedural model library. Pure visual objects, no gameplay authority.
 * Replace factories with locally bundled glTF models without editing GameCore/LanRoom.
 * Coordinate convention: ground is y=0; one tile is one world unit.
 */
import * as THREE from 'three';
export const COLORS=[0x30c8ff,0xff485a,0x56dc85,0xffcc40,0x9b80ff,0x47e4d4];
const standard=(c,metal=.28,rough=.64,glow=0x000000,glowStrength=0)=>new THREE.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,emissive:glow,emissiveIntensity:glowStrength});
const STEEL=standard(0x60798b,.56,.42),ARMOR=standard(0x2b4051,.66,.38),DARK=standard(0x142333,.6,.47),ROOF=standard(0x93a8bb,.43,.52),STONE=standard(0x73808a,.18,.85);
const GLASS=standard(0x3bcaff,.15,.24,0x25cfff,.7),GOLD=standard(0xffca3f,.42,.28,0xffa200,.25),RED=standard(0xff6842,.35,.39,0xff3e19,.55);
export function teamMaterial(owner){const c=COLORS[((owner%COLORS.length)+COLORS.length)%COLORS.length];return standard(c,.52,.35,c,.27);}
function part(g,geom,material,x=0,y=0,z=0){const o=new THREE.Mesh(geom,material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
const box=(g,w,h,d,x,y,z,m)=>part(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
const cyl=(g,r1,r2,h,x,y,z,m,n=8)=>part(g,new THREE.CylinderGeometry(r1,r2,h,n),m,x,y,z);
const sphere=(g,r,x,y,z,m,n=10)=>part(g,new THREE.IcosahedronGeometry(r,1),m,x,y,z);
function stripe(g,m){box(g,.72,.055,.095,0,.5,.34,m);box(g,.72,.045,.09,0,.50,-.34,m);}
function beacon(g,team,x,y,z){const stem=cyl(g,.035,.05,.20,x,y,z,STEEL);const orb=sphere(g,.075,x,y+.13,z,team);orb.castShadow=false;return stem;}
function flag(g,owner,x=.34,z=-.25){const m=teamMaterial(owner);cyl(g,.013,.018,.75,x,.83,z,STEEL,5);box(g,.27,.14,.018,x+.14,1.10,z,m);}
function stack(g,x,z){cyl(g,.095,.125,.43,x,.80,z,STEEL);cyl(g,.12,.12,.055,x,1.03,z,ARMOR);}
function wings(g,m){for(const sign of [-1,1])for(let i=0;i<3;i++){const w=box(g,.14,.055,.052,sign*(.11+i*.11),.64-i*.038,.315,m);w.rotation.z=-sign*(.18+i*.1);}}
function commandCore(owner){const g=new THREE.Group(),team=teamMaterial(owner),h=new THREE.Group();g.add(h);
 box(h,.92,.21,.84,0,.18,0,DARK);box(h,.82,.25,.74,0,.41,0,ARMOR);
 box(h,.68,.25,.62,0,.66,0,STEEL);box(h,.62,.10,.56,0,.83,0,team);
 box(h,.36,.34,.38,0,1.03,0,ARMOR);box(h,.23,.065,.31,0,1.23,0,team);
 for(let sign of [-1,1]){box(h,.18,.44,.24,sign*.33,.70,-.26,ARMOR);box(h,.11,.20,.03,sign*.25,.67,.375,GLASS);}
 wings(h,team);beacon(h,team,0,1.27,0);
 // A real rotating dish: low-poly bowl, feed horn and mount.
 const dishRotor=new THREE.Group();dishRotor.position.set(-.24,1.07,-.10);h.add(dishRotor);
 cyl(dishRotor,.018,.035,.26,0,.13,0,STEEL,6);
 let dish=part(dishRotor,new THREE.CylinderGeometry(.25,.1,.09,12,1,false),STEEL,0,.31,0);dish.rotation.z=.18;
 cyl(dishRotor,.028,.028,.23,0,.44,0,STEEL,5);sphere(dishRotor,.045,0,.56,0,GLASS);
 for(let sign of [-1,1])beacon(h,team,sign*.37,.84,.30);
 stripe(h,team);flag(h,owner,.36,-.28);
 g.userData.rotor=dishRotor;g.userData.kind='HQ';return g;
}
export function createHQ(owner){return commandCore(owner);}
export function createBuilding(type,owner){const g=new THREE.Group(),team=teamMaterial(owner);
 box(g,.82,.17,.82,0,.13,0,DARK);
 switch(type){
 case 'MINE':
  box(g,.62,.34,.61,0,.36,0,ARMOR);box(g,.65,.11,.64,0,.59,0,STEEL);
  for(let i=0;i<3;i++){const ore=part(g,new THREE.OctahedronGeometry(.13+i*.025,0),GOLD,(i-1)*.18,.79,-.08);ore.rotation.y=.25*i;}
  cyl(g,.075,.09,.45,.26,.82,.18,STEEL);beacon(g,team,.25,1.08,.18);g.userData.anim='mining';break;
 case 'REFINERY':
  box(g,.64,.41,.68,0,.41,0,ARMOR);box(g,.64,.09,.68,0,.67,0,team);
  stack(g,-.23,-.17);stack(g,.20,.12);cyl(g,.14,.14,.42,.24,.72,-.20,STEEL);
  for(const side of [-1,1])box(g,.20,.13,.09,side*.18,.48,.36,GLASS);
  g.userData.anim='smoke';g.userData.smokestacks=[[-.23,1.12,-.17],[.20,1.12,.12]];break;
 case 'GENERATOR':{
  box(g,.57,.33,.60,0,.37,0,ARMOR);box(g,.52,.12,.58,0,.64,0,team);
  const core=cyl(g,.14,.14,.38,0,.87,0,GLASS,10);core.castShadow=false;
  let rotor=new THREE.Group();rotor.position.set(0,1.08,0);g.add(rotor);
  for(let i=0;i<4;i++){const arm=box(rotor,.085,.06,.26,Math.sin(i*Math.PI/2)*.16,0,Math.cos(i*Math.PI/2)*.16,STEEL);arm.rotation.y=i*Math.PI/2;}
  g.userData.rotor=rotor;break;}
 case 'BARRACKS':
  box(g,.70,.43,.60,0,.42,0,ARMOR);box(g,.74,.13,.65,0,.71,0,STEEL);
  box(g,.21,.27,.04,0,.37,.315,DARK);
  for(const s of [-1,1]){box(g,.13,.18,.04,s*.23,.50,.315,GLASS);box(g,.10,.09,.06,s*.22,.77,0,team);}
  flag(g,owner);break;
 case 'FACTORY':
  box(g,.72,.45,.65,0,.41,0,ARMOR);box(g,.76,.12,.69,0,.72,0,STEEL);
  stack(g,-.26,-.18);stack(g,.24,-.18);box(g,.39,.28,.08,0,.40,.35,DARK);
  for(const i of [-1,0,1])box(g,.08,.1,.03,i*.12,.43,.401,GLASS);
  g.userData.anim='smoke';g.userData.smokestacks=[[-.26,1.12,-.18],[.24,1.12,-.18]];break;
 case 'AIRFIELD':
  box(g,.78,.07,.76,0,.19,0,STONE);box(g,.07,.015,.70,0,.25,0,GLASS);
  for(const i of [-1,1])box(g,.23,.01,.07,i*.24,.25,0,ROOF);
  box(g,.70,.23,.22,0,.4,-.23,ARMOR);box(g,.70,.09,.23,0,.57,-.23,team);
  // Airfield grounded jet silhouette.
  box(g,.11,.07,.27,.10,.29,.14,team);box(g,.39,.045,.10,.10,.3,.13,STEEL);break;
 case 'TURRET':{
  box(g,.58,.27,.58,0,.33,0,ARMOR);cyl(g,.21,.24,.25,0,.63,0,team);
  const yaw=new THREE.Group();yaw.position.set(0,.75,0);g.add(yaw);
  box(yaw,.32,.14,.32,0,0,0,STEEL);box(yaw,.14,.12,.50,0,.03,.33,DARK);
  box(yaw,.13,.08,.14,0,.025,.65,GLASS);g.userData.barrel=yaw;break;}
 default:box(g,.61,.45,.61,0,.44,0,ARMOR);box(g,.65,.11,.65,0,.71,0,team);
 }
 stripe(g,team);return g;
}
export function createUnit(type,owner){const g=new THREE.Group(),team=teamMaterial(owner);
 if(type==='SOLDIER'){
  cyl(g,.15,.19,.29,0,.38,0,team,7);sphere(g,.12,0,.63,0,STEEL,1);
  for(let x of [-.105,.105])box(g,.10,.28,.12,x,.16,0,DARK);
  box(g,.12,.08,.34,.18,.44,.14,ARMOR);box(g,.21,.05,.09,0,.59,.10,GLASS);
 }else if(type==='TANK'){
  box(g,.74,.17,.57,0,.21,0,ARMOR);
  for(let x of [-.34,.34]){box(g,.13,.21,.62,x,.22,0,DARK);for(const z of [-.2,0,.2])cyl(g,.08,.08,.045,x,.17,z,STEEL,7);}
  box(g,.58,.17,.46,0,.39,0,team);cyl(g,.21,.21,.15,0,.57,0,STEEL);
  box(g,.13,.13,.48,0,.59,.34,ARMOR);box(g,.15,.055,.07,0,.65,-.16,GLASS);
 }else if(type==='AIRCRAFT'){
  box(g,.14,.13,.78,0,.03,0,team);box(g,.80,.04,.16,0,.02,-.06,STEEL);
  box(g,.36,.10,.12,0,.07,-.31,ARMOR);box(g,.10,.09,.17,0,.09,.24,GLASS);
  for(const x of [-.30,.30])box(g,.12,.06,.11,x,.02,-.05,team);
 }else{
  box(g,.36,.43,.29,0,.51,0,team);sphere(g,.14,0,.81,0,STEEL,1);
  for(const x of [-.12,.12]){box(g,.11,.27,.12,x,.17,0,DARK);box(g,.11,.28,.11,x*1.9,.52,0,ARMOR);}
  box(g,.16,.13,.48,.21,.5,.19,GOLD);
 }
 // blob shadow is not a real unit, only a visual cue
 const disc=new THREE.Mesh(new THREE.CircleGeometry(type==='TANK'?.43:.24,18),new THREE.MeshBasicMaterial({color:0x060b10,transparent:true,opacity:.35,depthWrite:false}));
 disc.rotation.x=-Math.PI/2;disc.position.y=.035;disc.castShadow=false;g.add(disc);
 g.userData.baseY=type==='AIRCRAFT'?1.85:0;return g;
}
export function createSelectionRing(){const ring=new THREE.Mesh(new THREE.RingGeometry(.39,.46,48),new THREE.MeshBasicMaterial({color:0x29e6ff,side:THREE.DoubleSide,transparent:true,opacity:.82,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.07;return ring;}
export function createFlag(owner){const g=new THREE.Group(),team=owner<0?GOLD:teamMaterial(owner);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.28,.34,36),new THREE.MeshBasicMaterial({color:owner<0?0xffc83d:COLORS[owner%6],side:THREE.DoubleSide,transparent:true,opacity:.75,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.14;g.add(ring);g.userData.ring=ring;
 cyl(g,.18,.22,.10,0,.12,0,STONE);const shaft=cyl(g,.018,.022,.80,.07,.60,0,STEEL,6);box(g,.30,.15,.015,.23,.93,0,team);
 if(owner<0){for(let i=0;i<3;i++){const crystal=part(g,new THREE.OctahedronGeometry(.11+i*.015,0),GOLD,-.2+i*.18,.28,.09);crystal.rotation.y=i*.5;}g.userData.anim='ore';}
 return g;
}
export function createCrate(){const g=new THREE.Group();box(g,.25,.21,.25,0,.13,0,GOLD);return g;}
export function createDamageFX(){const g=new THREE.Group();const flame=new THREE.Mesh(new THREE.ConeGeometry(.15,.45,6),new THREE.MeshBasicMaterial({color:0xff5c25,transparent:true,opacity:.75,depthWrite:false}));flame.position.set(.16,.62,.14);g.add(flame);g.userData.flame=flame;return g;}
