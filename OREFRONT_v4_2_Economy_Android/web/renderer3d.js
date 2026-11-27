import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {COLORS,createBuilding,createUnit,createHQ,createSelectionRing,createFlag,createCrate,createDamageFX} from './models3d.js';

// The Java authority provides W/H in every snapshot. Defaults only bootstrap WebGL.
let W=48,H=32;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hash(x,y,k=0){let v=Math.sin(x*147.1+y*311.7+k*71.9)*43758.5453;return v-Math.floor(v);}
function color(c){return new THREE.Color(c);}
/** The 3D module never sends gameplay state. It only reports clicked grid coordinates. */
export class BattleRenderer {
 constructor(element,onTile){this.el=element;this.onTile=onTile;this.state=null;this.graph=new Map();this.tiles=null;
  this.quality='medium';this.renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
  this.renderer.setClearColor(0x07121f,1);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  element.appendChild(this.renderer.domElement);this.canvas=this.renderer.domElement;
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x071522);
  this.scene.fog=new THREE.FogExp2(0x071522,.008);
  this.camera=new THREE.PerspectiveCamera(33,1,.1,230);
  this.yaw=Math.PI/4;this.elev=THREE.MathUtils.degToRad(48);this.target=new THREE.Vector3((W-1)/2,0,(H-1)/2);
  this.targetEnd=this.target.clone();this.zoom=1;this.goalZoom=1;
  this.sun=new THREE.DirectionalLight(0xb3d9ff,2.15);this.sun.position.set(16,24,-8);this.sun.castShadow=true;
  const rim=new THREE.DirectionalLight(0xffc58e,.84);rim.position.set(-17,9,14);
  this.scene.add(rim);
  this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.camera.left=-25;this.sun.shadow.camera.right=25;
  this.sun.shadow.camera.top=25;this.sun.shadow.camera.bottom=-25;this.sun.shadow.camera.near=.5;this.sun.shadow.camera.far=95;
  this.sun.target.position.set((W-1)/2,0,(H-1)/2);this.scene.add(this.sun.target);
  this.scene.add(this.sun,new THREE.HemisphereLight(0xc0dcff,0x182c26,1.65));
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshStandardMaterial({color:0x0d2837,roughness:1}));
  floor.rotation.x=-Math.PI/2;floor.position.set(8,-4.2,5);floor.receiveShadow=true;this.scene.add(floor);
  this._buildEnvironment();
  this.staticGroup=new THREE.Group();this.dynamicGroup=new THREE.Group();this.scene.add(this.staticGroup,this.dynamicGroup);
  this.ray=new THREE.Raycaster();this.pointer=new THREE.Vector2();this.tmp=new THREE.Object3D();this.viewport=[];
  this.lastTile=-1;this.hover=null;
  this.particles=[];
  this.particleGeometry=new THREE.BufferGeometry();
  this.particlePositions=new Float32Array(180*3);
  this.particleColors=new Float32Array(180*3);
  this.particleGeometry.setAttribute('position',new THREE.BufferAttribute(this.particlePositions,3));
  this.particleGeometry.setAttribute('color',new THREE.BufferAttribute(this.particleColors,3));
  this.particleCloud=new THREE.Points(this.particleGeometry,new THREE.PointsMaterial({size:.16,vertexColors:true,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));
  this.particleCloud.frustumCulled=false;this.scene.add(this.particleCloud);this.selectedRing=createSelectionRing();this.scene.add(this.selectedRing);this.selectedRing.visible=false;
  this.ghost=new THREE.Group();this.ghost.visible=false;this.ghostKind='';
  this.ghostMaterial=new THREE.MeshBasicMaterial({color:0x29ffaa,transparent:true,opacity:.28,depthWrite:false});
  this.scene.add(this.ghost);
  this.clock=new THREE.Clock();this.pointerIds=new Map();this.lastPinch=0;this.rotationStart=0;this.lastAngle=0;
  this.interactionMoved=false;this.lastTouchTime=0;this.onCamera=null;
  this.labels=new Map();this.labelLayer=document.createElement('div');
  this.labelLayer.className='entityLabels';this.el.appendChild(this.labelLayer);
  this.tracers=[];
  this.placeGuide=new THREE.InstancedMesh(new THREE.BoxGeometry(.84,.025,.84),
    new THREE.MeshBasicMaterial({color:0x3df5b1,transparent:true,opacity:.31,depthWrite:false}),W*H);
  this.placeGuide.visible=false;this.scene.add(this.placeGuide);
  this._installGestures();this._rebuildStatic(0,[]);
  this.composer=null;this._resize();this._observer=new ResizeObserver(()=>this._resize());this._observer.observe(element);
  this.setQuality(localStorage.getItem('orefrontGraphics')||'medium');
  this._frame=this._frame.bind(this);this.raf=requestAnimationFrame(this._frame);
 }
 get width(){return this.el.clientWidth||360;}get height(){return this.el.clientHeight||360;}
 _resize(){const w=Math.max(1,this.width),h=Math.max(1,this.height);this.renderer.setSize(w,h,false);
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  // Perspective fit distance accounts for narrow phone viewports, preserving full board.
  this.fitDistance=Math.max(39,Math.max(W,H)*1.72/Math.max(.53,w/h));
  if(this.composer)this.composer.setSize(w,h);
 }
 setQuality(q){if(!['low','medium','high'].includes(q))q='medium';this.quality=q;
  const ratio=q==='low'?1:q==='medium'?Math.min(window.devicePixelRatio||1,1.5):Math.min(window.devicePixelRatio||1,2);
  this.renderer.setPixelRatio(ratio);this.renderer.shadowMap.enabled=q==='high';this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  if(this.composer){this.composer.dispose?.();this.composer=null;}
  this._resize();if(q==='high'){
   try {this.composer=new EffectComposer(this.renderer);this.composer.addPass(new RenderPass(this.scene,this.camera));
    const bloom=new UnrealBloomPass(new THREE.Vector2(this.width,this.height),.32,.3,.85);this.composer.addPass(bloom);
   }catch(e){this.composer=null;console.warn('Bloom unavailable:',e);}
  }else this.composer=null;
  localStorage.setItem('orefrontGraphics',q);
 }
 /** Atmospheric background outside the playable grid; all art is procedural and offline. */
 _buildEnvironment(){
  const g=new THREE.Group();this.scene.add(g);this.environment=g;
  const stone=new THREE.MeshStandardMaterial({color:0x30404f,roughness:1,flatShading:true});
  const ridge=new THREE.MeshStandardMaterial({color:0x182f3e,roughness:1,flatShading:true});
  const pine=new THREE.MeshStandardMaterial({color:0x173d3d,roughness:1,flatShading:true});
  // Low-poly mountains and forested cliffs silhouette the floating map.
  for(let i=0;i<24;i++){
   const x=-22+i*2.65,z=(i%3===0?-15:19)+Math.sin(i*1.4)*2;
   const height=3.3+hash(i,2)*8.4;
   const cone=new THREE.Mesh(new THREE.ConeGeometry(2.5+hash(i,3)*1.9,height,5),i%4===0?stone:ridge);
   cone.position.set(x,-1.1+height*.5,z);g.add(cone);
  }
  for(let i=0;i<70;i++){
   const x=-16+hash(i,4)*47,z=hash(i,9)>.5?-11-hash(i,3)*8:18+hash(i,6)*8;
   const tree=new THREE.Mesh(new THREE.ConeGeometry(.24,.9+hash(i,7)*1.2,5),pine);
   tree.position.set(x,-.8,z);tree.position.y+=tree.geometry.parameters.height*.5;g.add(tree);
  }
  // Waterfall / river far beyond lower-left of the combat area.
  const water=new THREE.MeshBasicMaterial({color:0x2c9dba,transparent:true,opacity:.72,side:THREE.DoubleSide,depthWrite:false});
  const river=new THREE.Mesh(new THREE.PlaneGeometry(2.6,13),water);river.rotation.x=-Math.PI/2;
  river.rotation.z=-.43;river.position.set(-5,-.13,15);g.add(river);
  const waterfall=new THREE.Mesh(new THREE.PlaneGeometry(2.05,3.3),water);
  waterfall.rotation.y=-.3;waterfall.position.set(-5,-1.1,10.9);g.add(waterfall);
  // Distant radar outpost. Decorative only: no player state or collision.
  const facility=new THREE.Group();facility.position.set(-6,-.35,16);g.add(facility);
  const gray=new THREE.MeshStandardMaterial({color:0x647b89,metalness:.44,roughness:.6});
  const cyan=new THREE.MeshBasicMaterial({color:0x38cfff});
  const cube=(parent,w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;};
  cube(facility,2.5,.28,2,0,.12,0,stone);cube(facility,.85,.72,.6,-.4,.64,-.16,gray);
  cube(facility,.4,.35,.42,.56,.46,.21,gray);cube(facility,.12,.21,.07,-.4,.56,.15,cyan);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,1.35,6),gray);mast.position.set(-.73,1.38,-.4);facility.add(mast);
  const dish=new THREE.Mesh(new THREE.CylinderGeometry(.68,.25,.14,10),gray);dish.rotation.z=.24;
  dish.position.set(-.74,2.12,-.40);facility.add(dish);this.outpostDish=dish;
  // A modest moon/planet glow in the distance, behind the map.
  const planet=new THREE.Mesh(new THREE.SphereGeometry(5.2,18,12),
    new THREE.MeshBasicMaterial({color:0x2c577b,transparent:true,opacity:.26,depthWrite:false}));
  planet.position.set(17,12,-32);g.add(planet);
  const outer=new THREE.Mesh(new THREE.SphereGeometry(5.8,18,12),
    new THREE.MeshBasicMaterial({color:0x3d8cc2,transparent:true,opacity:.055,depthWrite:false,side:THREE.BackSide}));
  outer.position.copy(planet.position);g.add(outer);
 }
 /** The floating plateau spans the complete authority-provided battlefield dimensions. */
 _buildPlateau(){
  const rock=new THREE.MeshStandardMaterial({color:0x334554,roughness:.94,flatShading:true});
  const stratum=new THREE.MeshStandardMaterial({color:0x455566,roughness:1});
  const bed=new THREE.Mesh(new THREE.BoxGeometry(W+.15,1.20,H+.15),rock);
  bed.position.set((W-1)/2,-.69,(H-1)/2);bed.receiveShadow=true;this.staticGroup.add(bed);
  const lip=new THREE.Mesh(new THREE.BoxGeometry(W+.3,.15,H+.3),stratum);
  lip.position.set((W-1)/2,-.15,(H-1)/2);this.staticGroup.add(lip);
  // Jagged rock facets along the island edges, batched into one InstancedMesh.
  const ledges=[];for(let i=0;i<W;i++){ledges.push([i,-.54]);ledges.push([i,H-.46]);}
  for(let i=1;i<H-1;i++){ledges.push([-.54,i]);ledges.push([W-.46,i]);}
  const facets=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.60,0),rock,ledges.length);
  ledges.forEach(([x,z],i)=>{this.tmp.position.set(x,-1.15-hash(i,2)*.26,z);
    this.tmp.rotation.set(hash(i,1)*.25,hash(i,3)*6.28,hash(i,4)*.23);
    this.tmp.scale.set(.88,1.25+hash(i,5),.86);this.tmp.updateMatrix();facets.setMatrixAt(i,this.tmp.matrix);});
  facets.instanceMatrix.needsUpdate=true;this.staticGroup.add(facets);
 }
 _rebuildStatic(map,rockArr){for(const o of [...this.staticGroup.children]){this.staticGroup.remove(o);o.traverse?.(node=>{if(node.isMesh)node.geometry?.dispose();});}
  const rocks=new Set(rockArr);this.rocks=rocks;
  const grass=new THREE.BoxGeometry(.98,.17,.98),tileMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.96});
  let tiles=new THREE.InstancedMesh(grass,tileMat,W*H),dummy=this.tmp;tiles.receiveShadow=true;tiles.castShadow=false;
  const grassColors=[0x63965c,0x57955f,0x85a463];let ix=0;
  this.tileIndex=[];
  for(let x=0;x<W;x++)for(let y=0;y<H;y++){
   let r=hash(x,y,map),r2=hash(x,y,2),isRock=rocks.has(x+W*y),road=!isRock&&(x===Math.floor(W/2)||x===Math.floor(W/4)||x===Math.floor(3*W/4)||y===Math.floor(H/2));
   let height=isRock?.25:.07+(r-.5)*.08;
   dummy.position.set(x,height-.1,y);dummy.scale.set(1,1,1);dummy.rotation.set(0,0,0);dummy.updateMatrix();
   tiles.setMatrixAt(ix,dummy.matrix);tiles.setColorAt(ix,new THREE.Color(isRock?0x77868c:road?0x78887c:
    map===1?(r>.5?0xa18a65:0x978467):map===2?(r>.5?0x488d8b:0x3d787a):grassColors[Math.floor(r2*3)]));
   this.tileIndex.push([x,y]);ix++;
  }
  tiles.instanceMatrix.needsUpdate=true;tiles.instanceColor.needsUpdate=true;
  tiles.userData.isTerrain=true;this.terrain=tiles;this.staticGroup.add(tiles);
  this._buildPlateau();
  // Concrete road markings, batched in a single instanced draw call.
  const markings=[];for(let x=1;x<W-1;x++)for(let y=1;y<H-1;y++)
    if(!rocks.has(x+W*y)&&(x===Math.floor(W/2)||x===Math.floor(W/4)||x===Math.floor(3*W/4)||y===Math.floor(H/2))&&((x+y)%3===0))markings.push([x,y]);
  const roadDash=new THREE.InstancedMesh(new THREE.BoxGeometry(.15,.012,.028),new THREE.MeshBasicMaterial({color:0xd7dec7}),markings.length);
  markings.forEach(([x,z],i)=>{dummy.position.set(x,.091,z);dummy.rotation.set(0,z===Math.floor(H/2)?Math.PI/2:0,0);
    dummy.scale.set(1,1,1);dummy.updateMatrix();roadDash.setMatrixAt(i,dummy.matrix);});
  roadDash.instanceMatrix.needsUpdate=true;this.staticGroup.add(roadDash);
  // Border: same geom + material, instanced = one draw call, no copied game assets.
  const perimeter=[];for(let x=0;x<W;x++)for(let y=0;y<H;y++)if(x===0||x===W-1||y===0||y===H-1)perimeter.push([x,y]);
  const wall=new THREE.InstancedMesh(new THREE.BoxGeometry(.97,.73,.97),new THREE.MeshStandardMaterial({color:0x9aabb3,roughness:.85}),perimeter.length);
  perimeter.forEach(([x,y],i)=>{dummy.position.set(x,.40,y);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();wall.setMatrixAt(i,dummy.matrix);
   wall.setColorAt(i,new THREE.Color(hash(x,y,3)>.5?0x8d9ea8:0xa2afb1));});wall.instanceMatrix.needsUpdate=true;
  wall.castShadow=true;wall.receiveShadow=true;this.staticGroup.add(wall);
  // Cyan light nodes along fortress wall, one instanced material.
  const lamps=perimeter.filter(([x,y])=>(x===0||x===W-1)&&(y%3===0)||(y===0||y===H-1)&&(x%3===0));
  const lamp=new THREE.InstancedMesh(new THREE.BoxGeometry(.23,.13,.23),
    new THREE.MeshBasicMaterial({color:0x3deaff}),lamps.length);
  lamps.forEach(([x,z],i)=>{dummy.position.set(x,.89,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);
    dummy.updateMatrix();lamp.setMatrixAt(i,dummy.matrix);});lamp.instanceMatrix.needsUpdate=true;
  this.staticGroup.add(lamp);this.wallLamps=lamp;
  let props=[];for(let x=1;x<W-1;x++)for(let y=1;y<H-1;y++)if(!rocks.has(x+W*y)&&hash(x,y,4)>.91&&Math.abs(y-H/2)>1&&Math.abs(x-W/2)>1)props.push([x,y]);
  const treeMat=new THREE.MeshStandardMaterial({color:0x315e43,roughness:1});
  const needles=new THREE.InstancedMesh(new THREE.ConeGeometry(.21,.71,5),treeMat,props.length);
  const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.055,.075,.36,5),new THREE.MeshStandardMaterial({color:0x65513d}),props.length);
  props.forEach(([x,y],i)=>{dummy.position.set(x,.53,y);dummy.rotation.set(0,hash(x,y,8)*6.28,0);dummy.scale.set(1,1,1);dummy.updateMatrix();needles.setMatrixAt(i,dummy.matrix);
   dummy.position.y=.20;dummy.updateMatrix();trunk.setMatrixAt(i,dummy.matrix);});
  needles.instanceMatrix.needsUpdate=true;trunk.instanceMatrix.needsUpdate=true;
  needles.castShadow=true;this.staticGroup.add(needles,trunk);this.treeMesh=needles;this.treeCoords=props;
  const stoneCoords=[];for(let x=1;x<W-1;x++)for(let y=1;y<H-1;y++)if(!rocks.has(x+W*y)&&hash(x,y,7)>.95)stoneCoords.push([x,y]);
  const pebbles=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.18,0),new THREE.MeshStandardMaterial({color:0x86968e}),stoneCoords.length);
  stoneCoords.forEach(([x,y],i)=>{dummy.position.set(x+.23,.13,y+.18);dummy.scale.set(1,1,1);dummy.rotation.set(0,hash(x,y,6)*6.28,0);dummy.updateMatrix();pebbles.setMatrixAt(i,dummy.matrix);});
  pebbles.instanceMatrix.needsUpdate=true;this.staticGroup.add(pebbles);
  this.mapId=map;
 }
 _updateGraph(w){const present=new Set();const link=(key,make,pos,props={})=>{
  present.add(key);let obj=this.graph.get(key);
  if(!obj){obj=make();obj.userData.created=performance.now();
   if(key.startsWith('b')){const scaffold=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.84,1.4,.84)),
     new THREE.LineBasicMaterial({color:0x6bf1ff,transparent:true,opacity:.50}));
     scaffold.position.y=.67;obj.add(scaffold);obj.userData.scaffold=scaffold;}
   this.dynamicGroup.add(obj);this.graph.set(key,obj);}
  obj.userData.pos=pos;obj.userData.props=props;return obj;
 };
 for(const p of w.players||[])if(p.baseHP>0)link('hq'+p.id,()=>createHQ(p.id),[p.baseX,p.baseY],{p});
 for(const b of w.buildings||[])link('b'+b.id,()=>createBuilding(b.type,b.owner),[b.x,b.y],{b});
 for(const u of w.units||[])link('u'+u.id,()=>createUnit(u.type,u.owner),[u.x,u.y],{u});
 for(const s of w.sectors||[])link('s'+s.x+':'+s.y+':'+s.owner,()=>createFlag(s.owner),[s.x,s.y],{s});
 for(const [key,obj] of this.graph)if(!present.has(key)){
   if(key.startsWith('u')||key.startsWith('b'))this._burst(obj.position.x,obj.position.z,0xff9850,12);
   this.dynamicGroup.remove(obj);this.graph.delete(key);}

 }
 update(s){if(!s)return;let w=s.world;
  this.selection={unit:s.selectedUnit,building:s.selectedBuilding,placement:s.placement,myId:s.myId};
  this._setGhostType(s.placement,s.myId);if(!s.placement)this.hover=null;
  this.state=s;
  if(!w)return;
  if(w.W&&w.H&&(w.W!==W||w.H!==H)){
   W=w.W;H=w.H;
   const old=this.placeGuide;
   this.scene.remove(old);old.geometry.dispose();old.material.dispose();
   this.placeGuide=new THREE.InstancedMesh(new THREE.BoxGeometry(.84,.025,.84),
     new THREE.MeshBasicMaterial({color:0x3df5b1,transparent:true,opacity:.31,depthWrite:false}),W*H);
   this.scene.add(this.placeGuide);this.rocks=null;this._resize();
  }
  if(!this.initialFocus){
   const mine=w.players.find(p=>p.id===s.myId);
   if(mine){this.target.set(mine.baseX,0,mine.baseY);this.targetEnd.copy(this.target);
     this.goalZoom=2.25;this.zoom=2.25;this.initialFocus=true;}
  }
  let rock=w.rock||[];
  if(this.mapId!==w.map||!this.rocks||rock.length!==this.rocks.size||rock.some(id=>!this.rocks.has(id)))this._rebuildStatic(w.map,rock);
  if(this.state?.world && this.previousWorld){
   const previous=this.previousWorld;
   for(const p of w.players||[]){let old=previous.players?.find(q=>q.id===p.id);
    if(old&&old.baseHP>p.baseHP){this._burst(p.baseX,p.baseY,0xff5834,10);this._damageTracer(p.id,p.baseX,p.baseY,w);}
   }
   for(const b of w.buildings||[]){let old=previous.buildings?.find(q=>q.id===b.id);
    if(old&&old.hp>b.hp){this._burst(b.x,b.y,0xffa14d,5);this._damageTracer(b.owner,b.x,b.y,w);}
   }
   for(const u of w.units||[]){let old=previous.units?.find(q=>q.id===u.id);
    if(old&&old.hp>u.hp){this._burst(u.x,u.y,0xffd16c,4);this._damageTracer(u.owner,u.x,u.y,w);}
    if(old&&old.cd===0&&u.cd>0)this._burst(u.x,u.y,0xffec8c,3);
   }
  }
  this.previousWorld=JSON.parse(JSON.stringify(w));
  this._updateGraph(w);this._refreshLabels(w);this._updatePlaceGuide(w);this._updateCameraReadout();
 }
 _updateCameraReadout(){document.querySelector('#zoomLabel').textContent=`ZOOM ${Math.round(this.goalZoom*100)}%`;
  if(typeof this.onCamera==='function')this.onCamera(this.viewport);}
 zoomBy(m){this.goalZoom=clamp(this.goalZoom*m,.55,5);this._updateCameraReadout();}
 focus(x,y){this.targetEnd.set(clamp(x,0,W-1),0,clamp(y,0,H-1));}

 fit(){this.targetEnd.set((W-1)/2,0,(H-1)/2);this.goalZoom=1;this._updateCameraReadout();}
 rotate45(dir){this.yaw=Math.round(this.yaw/(Math.PI/4)+dir)*Math.PI/4;}
 _setGhostType(type,owner){if(type===this.ghostKind)return;this.ghostKind=type;
  this.ghost.clear();if(!type)return;
  const shape=createBuilding(type,owner);shape.traverse(obj=>{if(obj.isMesh)obj.material=this.ghostMaterial;});
  this.ghost.add(shape);
 }
 getViewport(){const result=[];for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
  this.ray.setFromCamera(new THREE.Vector2(x,y),this.camera);
  const hit=new THREE.Vector3(),pl=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  if(this.ray.ray.intersectPlane(pl,hit))result.push([hit.x,hit.z]);
 }return result;
 }
 getTile(clientX,clientY){const rect=this.canvas.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  this.pointer.set(((clientX-rect.left)/rect.width)*2-1,-((clientY-rect.top)/rect.height)*2+1);
  this.ray.setFromCamera(this.pointer,this.camera);
  // Select actual 3D unit/building geometry first; then pass its *original grid tile*
  // to the Java rules. Terrain-only picking can select a tile behind tall buildings.
  const modelHits=this.ray.intersectObjects(this.dynamicGroup.children,true);
  for(const hit of modelHits){let part=hit.object;
   while(part?.parent&&part.parent!==this.dynamicGroup)part=part.parent;
   if(part?.parent===this.dynamicGroup&&part.userData?.pos){
     const [x,z]=part.userData.pos;return [Math.round(x),Math.round(z)];
   }
  }
  const picks=this.ray.intersectObject(this.terrain,false);
  if(picks.length){const idx=picks[0].instanceId;if(idx!=null)return this.tileIndex[idx];}
  let ground=new THREE.Vector3(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  if(this.ray.ray.intersectPlane(plane,ground))return [Math.round(ground.x),Math.round(ground.z)];
  return null;
 }
 _installGestures(){const c=this.canvas;c.style.touchAction='none';
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);this.pointerIds.set(e.pointerId,[e.clientX,e.clientY]);
   if(this.pointerIds.size===1){this.interactionMoved=false;this.pointerStart=[e.clientX,e.clientY];}
   if(this.pointerIds.size===2)this._startMulti();});
  c.addEventListener('pointermove',e=>{
   const prev=this.pointerIds.get(e.pointerId);if(!prev)return;
   // Ghost is anchored on tap only. Dragging changes camera, not build placement.
   this.pointerIds.set(e.pointerId,[e.clientX,e.clientY]);if(this.pointerIds.size===2){this.interactionMoved=true;
    const a=[...this.pointerIds.values()];const dist=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);
    const angle=Math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0]);
    if(this.lastPinch>5)this.zoomBy(dist/this.lastPinch);this.lastPinch=dist;
    this.lastAngle=angle;return;
   }
   const dx=e.clientX-prev[0],dy=e.clientY-prev[1];if(Math.hypot(e.clientX-this.pointerStart[0],e.clientY-this.pointerStart[1])>7){this.interactionMoved=true;
    // Drag surface follows the finger. Project actual screen-space camera axes
    // onto the map plane, so rotation never reverses horizontal/vertical panning.
    const span=(this.fitDistance||44)*Math.tan(THREE.MathUtils.degToRad(16.5))*2/(this.goalZoom*Math.max(1,this.height));
    const right=new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld,0);
    const up=new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld,1);
    right.y=0;up.y=0;right.normalize();up.normalize();
    this.targetEnd.addScaledVector(right,-dx*span).addScaledVector(up,dy*span);
    this.targetEnd.x=clamp(this.targetEnd.x,-2,W+1);this.targetEnd.z=clamp(this.targetEnd.z,-2,H+1);
   }
  });
  const release=e=>{const prev=this.pointerIds.get(e.pointerId),hadTwo=this.pointerIds.size===2;
   if(hadTwo){let a=[...this.pointerIds.values()];const ending=Math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0]);
     const diff=ending-this.rotationStart;if(Math.abs(diff)>.28)this.rotate45(diff>0?1:-1);}
   this.pointerIds.delete(e.pointerId);this.lastPinch=0;
   if(!hadTwo&&!this.interactionMoved&&prev){const tile=this.getTile(e.clientX,e.clientY);if(tile){if(this.state?.placement)this.hover=tile;this.onTile?.(tile[0],tile[1]);}}
   if(hadTwo)this.interactionMoved=true;
  };
  c.addEventListener('pointerup',release);c.addEventListener('pointercancel',e=>{this.pointerIds.delete(e.pointerId);});
 }
 _startMulti(){let a=[...this.pointerIds.values()];this.lastPinch=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);
  this.rotationStart=Math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0]);}
 _frame(){this.raf=requestAnimationFrame(this._frame);let dt=Math.min(.05,this.clock.getDelta());
  if(document.hidden||this.el.offsetParent===null)return;
  this.zoom+=(this.goalZoom-this.zoom)*Math.min(1,dt*8);this.target.lerp(this.targetEnd,Math.min(1,dt*7));
  const dist=(this.fitDistance||46)/this.zoom;this.camera.position.set(this.target.x+dist*Math.cos(this.yaw)*Math.cos(this.elev),
   this.target.y+dist*Math.sin(this.elev),this.target.z+dist*Math.sin(this.yaw)*Math.cos(this.elev));
  this.camera.lookAt(this.target);this.camera.zoom=1;this.camera.updateProjectionMatrix();
  let t=performance.now()*.001;
  if((this.frameCount||0)%5===0&&this.treeCoords){for(let i=0;i<this.treeCoords.length;i++){
   const [x,z]=this.treeCoords[i];let sway=Math.sin(t*1.6+x*.4+z*.7)*.034;
   this.tmp.position.set(x+sway,.53,z);this.tmp.rotation.set(0,hash(x,z,8)*6.28,Math.sin(t+x+z)*.028);
   this.tmp.scale.set(1,1,1);this.tmp.updateMatrix();this.treeMesh.setMatrixAt(i,this.tmp.matrix);
  }this.treeMesh.instanceMatrix.needsUpdate=true;}
  // One Points draw call for sparks / projectile flashes, reused rather than creating meshes.
  this.particles=this.particles.filter(p=>p.life>0);
  for(let i=0;i<180;i++){const p=this.particles[i],idx=i*3;
    if(!p){this.particlePositions[idx+1]=-100;continue;}
    p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=4*dt;
    this.particlePositions[idx]=p.x;this.particlePositions[idx+1]=p.y;this.particlePositions[idx+2]=p.z;
    this.particleColors[idx]=p.c.r;this.particleColors[idx+1]=p.c.g;this.particleColors[idx+2]=p.c.b;
  }
  this.particleGeometry.attributes.position.needsUpdate=true;this.particleGeometry.attributes.color.needsUpdate=true;
  for(const [key,obj] of this.graph){let [x,z]=obj.userData.pos;let y=(key.startsWith('u')&&obj.userData.props.u?.type==='AIRCRAFT')?1.8:0;
   obj.position.lerp(new THREE.Vector3(x,y,z),Math.min(1,dt*7));
   if(key.startsWith('hq')&&obj.userData.rotor)obj.userData.rotor.rotation.y=t*.42;
   if(key.startsWith('s')&&obj.userData.ring){obj.userData.ring.material.opacity=.47+.25*Math.sin(t*2+obj.position.x);}
   if(key.startsWith('b')){
    const build=obj.userData.props.b;
    const duration=(this.state?.world?.catalog?.buildings?.[build.type]?.cost?.seconds||1)*2;
    const progress=build.remainingTicks>0?Math.max(.11,1-build.remainingTicks/duration):1;
    const age=(performance.now()-obj.userData.created)/650;
    obj.scale.y=build.remainingTicks>0?progress:Math.min(1,Math.max(progress,age));
    if(obj.userData.scaffold){obj.userData.scaffold.material.opacity=build.remainingTicks>0?.43*Math.sin(t*1.5)**2+.17:Math.max(0,.5*(1-age));
      if(build.remainingTicks<=0&&age>=1){obj.remove(obj.userData.scaffold);obj.userData.scaffold.geometry.dispose();
        obj.userData.scaffold.material.dispose();obj.userData.scaffold=null;}}
    if(obj.userData.rotor)obj.userData.rotor.rotation.y=t*2.8;
    if(build.remainingTicks===0&&obj.userData.anim==='mining'&&(this.frameCount||0)%90===0)this._burst(obj.position.x,obj.position.z,0xffc83d,3);
    if(build.remainingTicks===0&&obj.userData.anim==='smoke'&&(this.frameCount||0)%75===0)this._burst(obj.position.x,obj.position.z,0xaab5be,2);
    if(obj.userData.barrel)obj.userData.barrel.rotation.y=Math.sin(t*.8+Number(key.slice(1)))*.8;
    if(obj.userData.props.b.hp<((110+(obj.userData.props.b.level-1)*70)*.5)){if(!obj.userData.damage){obj.userData.damage=createDamageFX();obj.add(obj.userData.damage);}obj.userData.damage.userData.flame.scale.y=1+Math.sin(t*11)*.28;}
    else if(obj.userData.damage){obj.remove(obj.userData.damage);obj.userData.damage=null;}
   }
   if(key.startsWith('u')){
    let u=obj.userData.props.u;
    if(u.tx!==u.x||u.ty!==u.y)obj.rotation.y=Math.atan2(u.tx-u.x,u.ty-u.y);
    if(u.type==='SOLDIER')obj.position.y+=Math.abs(Math.sin(t*10+u.id))*.07;
    if(u.type==='AIRCRAFT')obj.position.y+=Math.sin(t*3+u.id)*.08;
   }
  }
  if(this.outpostDish)this.outpostDish.rotation.y=t*.11;
  if(this.wallLamps?.material)this.wallLamps.material.color.setHSL(.51,.85,.62+.10*Math.sin(t*2));
  if(this.selection){const u=this.graph.get('u'+this.selection.unit),b=this.graph.get('b'+this.selection.building);
    const obj=u||b;if(obj){this.selectedRing.visible=true;this.selectedRing.position.set(obj.position.x,.18,obj.position.z);
      const s=1+Math.sin(t*4)*.10;this.selectedRing.scale.set(s,s,s);}else this.selectedRing.visible=false;
    if(this.selection.placement&&this.hover){this.ghost.visible=true;this.ghost.position.set(this.hover[0],.13+Math.sin(t*3)*.035,this.hover[1]);
      const good=this._validGhost(this.hover[0],this.hover[1]);this.ghostMaterial.color.setHex(good?0x32ef9e:0xf04d6b);
    }else this.ghost.visible=false;
  }
  for(let i=this.tracers.length-1;i>=0;i--){const s=this.tracers[i];s.life-=dt;
   s.mesh.material.opacity=Math.max(0,s.life/.36);
   if(s.life<=0){this.scene.remove(s.mesh);s.mesh.geometry.dispose();s.mesh.material.dispose();this.tracers.splice(i,1);}
  }
  if(this.frameCount%3===0)this._drawEntityLabels();
  // Low/mid quality defaults avoid expensive postprocessing on phones.
  if(this.composer)this.composer.render();else this.renderer.render(this.scene,this.camera);
  if((this.frameCount=(this.frameCount||0)+1)%12===0){this.viewport=this.getViewport();if(this.onCamera)this.onCamera(this.viewport);}
 }
 _burst(x,z,c,num=6){if(this.quality==='low')num=Math.min(2,num);
  for(let i=0;i<num;i++){let r=hash(x+i,z+i,i),a=r*6.283,s=.5+hash(x,z,i+50)*1.2;
   this.particles.push({x,y:.35,z,vx:Math.cos(a)*s,vy:1.6+Math.random(),vz:Math.sin(a)*s,life:.6,ttl:.6,c:new THREE.Color(c)});
  }if(this.particles.length>180)this.particles.splice(0,this.particles.length-180);
 }
 /** HP/name cards are projected from real 3D objects each frame, not baked in textures. */
 _refreshLabels(w){const active=new Set();
  for(const [key,obj] of this.graph){if(!(key.startsWith('hq')||key.startsWith('b')||key.startsWith('u')))continue;
   const data=key.startsWith('hq')?obj.userData.props.p:key.startsWith('b')?obj.userData.props.b:obj.userData.props.u;
   if(!data)continue;
   const owner=key.startsWith('hq')?data.id:data.owner;
   const player=w.players.find(p=>p.id===owner);
   const own=owner===this.state.myId;
   const type=key.startsWith('hq')?'COMMAND CENTER':data.type;
   const hp=key.startsWith('hq')?data.baseHP:data.hp;
   const max=key.startsWith('hq')?260:key.startsWith('b')?110+70*((data.level||1)-1):
       ({SOLDIER:52,TANK:100,AIRCRAFT:65,HERO:135}[type]||52)+25*((data.level||1)-1);
   active.add(key);
   let item=this.labels.get(key);
   if(!item){const el=document.createElement('div');el.className='entityHP'+(own?'':' enemy');
    const title=document.createElement('span');title.className='hpTitle';
    const track=document.createElement('span');track.className='hpTrack';
    const fill=document.createElement('i');track.appendChild(fill);
    const number=document.createElement('small');number.className='hpText';
    el.append(title,track,number);this.labelLayer.appendChild(el);
    item={el,title,fill,number};this.labels.set(key,item);}
   item.title.textContent=(own?'YOU • '+(player?.name||'COMMANDER'):(player?.name||'ENEMY'))+' • '+type;
   item.fill.style.width=`${Math.max(0,Math.min(100,hp/Math.max(1,max)*100))}%`;
   item.number.textContent=`${Math.max(0,hp)}/${max} HP`;
   item.el.classList.toggle('highlight',(key==='u'+this.selection.unit)||(key==='b'+this.selection.building));
  }
  for(const [key,item] of this.labels)if(!active.has(key)){item.el.remove();this.labels.delete(key);}
 }
 _drawEntityLabels(){const width=this.width,height=this.height;
  for(const [key,item] of this.labels){const obj=this.graph.get(key);if(!obj){item.el.style.display='none';continue;}
   const isUnit=key.startsWith('u');
   const p=obj.userData.pos;
   const y=key.startsWith('hq')?2.25:isUnit?(obj.userData.props.u?.type==='AIRCRAFT'?2.6:.94):1.7;
   const proj=new THREE.Vector3(obj.position.x,y,obj.position.z).project(this.camera);
   const far=proj.z>1||proj.z< -1||Math.abs(proj.x)>1||Math.abs(proj.y)>1;
   const crowd=isUnit&&this.goalZoom<.80&&obj.userData.props.u?.type!=='HERO'&&key!=='u'+this.selection.unit;
   item.el.style.display=far||crowd?'none':'flex';
   if(!far&&!crowd){const sx=(proj.x+1)*width/2,sy=(1-proj.y)*height/2;
    item.el.style.left=sx+'px';item.el.style.top=sy+'px';}
  }
 }
 /** Shows valid building slots without affecting any game rules or camera gestures. */
 _updatePlaceGuide(w){const active=!!this.state?.placement;
  this.placeGuide.visible=active;if(!active)return;
  let n=0;for(let x=1;x<W-1;x++)for(let z=1;z<H-1;z++)if(this._validGhost(x,z)){
   this.tmp.position.set(x,.19,z);this.tmp.scale.set(1,1,1);this.tmp.rotation.set(0,0,0);
   this.tmp.updateMatrix();this.placeGuide.setMatrixAt(n++,this.tmp.matrix);
  }
  this.placeGuide.count=n;this.placeGuide.instanceMatrix.needsUpdate=true;
 }
 /** A cheap animated projectile tracer, driven by HP changes in authoritative snapshots. */
 _damageTracer(victimOwner,x,z,w){let source=null,best=999;
  const victim=w.players.find(p=>p.id===victimOwner);
  const hostile=id=>w.players.find(p=>p.id===id)?.team!==victim?.team;
  for(const u of w.units||[])if(u.hp>0&&hostile(u.owner)){
   const d=Math.abs(u.x-x)+Math.abs(u.y-z);
   if(d<best&&d<=4){source=[u.x,u.y];best=d;}}
  for(const b of w.buildings||[])if(b.type==='TURRET'&&b.hp>0&&hostile(b.owner)){
   const d=Math.abs(b.x-x)+Math.abs(b.y-z);
   if(d<best&&d<=3){source=[b.x,b.y];best=d;}}
  if(!source||this.quality==='low')return;
  const a=new THREE.Vector3(source[0],.9,source[1]);
  const end=new THREE.Vector3(x,.6,z);const delta=end.clone().sub(a),length=delta.length();
  if(length<.04)return;
  const geo=new THREE.CylinderGeometry(.026,.039,1,5);
  const mat=new THREE.MeshBasicMaterial({color:0xffdb6b,transparent:true,opacity:.95,depthWrite:false});
  const mesh=new THREE.Mesh(geo,mat);mesh.position.copy(a).add(end).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());mesh.scale.y=length;
  this.scene.add(mesh);this.tracers.push({mesh,life:.36});
  if(this.tracers.length>24){const old=this.tracers.shift();this.scene.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.material.dispose();}
  this._burst(source[0],source[1],0xffd36c,3);
 }
 _validGhost(x,z){const w=this.state?.world,me=w?.players.find(p=>p.id===this.selection.myId);
  if(!w||!me||x<1||z<1||x>=w.W-1||z>=w.H-1)return false;
  if(w.rock.includes(x+W*z)||w.buildings.some(b=>b.x===x&&b.y===z)||w.players.some(p=>p.baseHP>0&&p.baseX===x&&p.baseY===z))return false;
  return Math.abs(me.baseX-x)+Math.abs(me.baseY-z)<=4||w.buildings.some(b=>b.owner===me.id&&Math.abs(b.x-x)+Math.abs(b.y-z)<=2);
 }
}
