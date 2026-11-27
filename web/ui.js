import {BattleRenderer} from './renderer3d.js';

const $=id=>document.getElementById(id);
const colors=['#39c8ff','#ff7168','#67e48d','#f6cf5a','#b58aff','#63ded8'];
const factions=['Vanguard','Ironclad','Skyguard','Rangers','Nova','Sentinel'];
const maps=['Highlands','Dust Frontier','Island Siege'];
const modes=['1v1','2v2','3v3','FFA','CUSTOM'];
let state=null,render3d=null,lastPage='';
let actionSignature='',lastResourceNumbers={};
const native=window.OrefNative;
function act(name,arg=''){native?.act?.(name,String(arg));}
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el;}
const ICONS={MINE:'crystal',REFINERY:'factory',GENERATOR:'energy',BARRACKS:'shield',FACTORY:'factory',AIRFIELD:'plane',TURRET:'turret',SOLDIER:'helmet',TANK:'shield',AIRCRAFT:'plane',HERO:'shield'};
function button(text,action,arg='',kind=''){let b=node('button',kind);
 if(ICONS[text]){let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  let use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href','#ic-'+ICONS[text]);svg.appendChild(use);b.appendChild(svg);}
 b.appendChild(document.createTextNode(text));b.addEventListener('click',()=>act(action,arg));return b;}

function selectPage(page){for(const id of ['home','lobby','battle'])$(id).classList.toggle('hidden',id!==page);}
function playerByID(w,id){return (w?.players||[]).find(p=>p.id===id);}
function formatTime(t){return `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;}
function renderLobby(s){const w=s.world;if(!w)return;
 $('lobbyStatus').textContent=s.host?'HOST ONLINE':'LAN CLIENT';
 $('roomCode').textContent=w.roomCode||s.room||'------';$('hostIP').textContent=`Host IP: ${s.hostIP||'Connecting…'}`;
 $('lobbyCount').textContent=`COMMANDERS ${w.players.filter(p=>!p.bot&&p.connected).length} / ${w.maxPlayers}`;
 const list=$('playerList');list.replaceChildren();
 for(let i=0;i<6;i++){
  const p=playerByID(w,i),wrap=node('div','player'+(s.selectedPlayer===i?' current':''));
  let ava=node('span','avatar',`P${i+1}`);ava.style.color=colors[i];wrap.appendChild(ava);
  const meta=node('div');meta.appendChild(node('b','',p?(p.name+(i===0?' ★ HOST':'')):`SLOT ${i+1} • AVAILABLE`));
  if(p)meta.appendChild(node('small','',`${factions[p.faction]||'Faction'} • TEAM ${p.team+1}`));
  wrap.appendChild(meta);wrap.appendChild(node('span','ready',p?(p.bot?'BOT':!p.connected?'OFFLINE':p.ready?'READY':'WAIT'):''));
  wrap.addEventListener('click',()=>act('SELECT_PLAYER',i));list.appendChild(wrap);
 }
 let names=['PLAYERS','TYPE','BATTLEFIELD','DURATION','RESOURCES','AI LEVEL','AI SLOTS'];
 let vals=[w.maxPlayers,w.mode,maps[w.map],`${w.matchMinutes} MIN`,['STANDARD','BOOSTED','HIGH'][w.startResources],['EASY','MEDIUM','HARD'][w.aiDifficulty],w.botCount];
 const settings=$('settingsRows');settings.replaceChildren();for(let i=0;i<names.length;i++){
  let row=node('div','settingsRow');row.appendChild(node('span','',names[i]));let v=button(`${vals[i]}${s.host?'  ›':''}`,'SETTING',i);
  v.disabled=!s.host;row.appendChild(v);settings.appendChild(row);
 }
 $('hostOptions').style.display=s.host?'grid':'none';$('startButton').style.display=s.host?'block':'none';
 $('readyButton').textContent=playerByID(w,s.myId)?.ready?'NOT READY':"I'M READY";
 $('lobbyInfo').textContent=s.info||'Same Wi-Fi / hotspot. The host is Player 1.';
 }
const CURRENCIES=[['gold','coin','GOLD'],['iron','iron','IRON'],['oil','oil','OIL'],['energy','energy','POWER']];
const toSeconds=t=>`${Math.ceil(Math.max(0,t)/2)}s`;
function svgIcon(key){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href','#ic-'+key);svg.appendChild(use);return svg;}
function getCostSpec(kind,key,s=state){
 const w=s?.world,c=w?.catalog,me=playerByID(w,s?.myId);if(!w||!c||!me)return null;
 let item,cost,entity,up=false,description='',title='',benefit='',stats='';
 if(kind==='BUILD'){
  item=c.buildings?.[key];if(!item)return null;
  cost=item.cost;title=key;description=item.description;benefit=item.ability;
  stats=`${cost.seconds}s construction • Power ${cost.energy}`;
 }else if(kind==='TRAIN'){
  item=c.units?.[key];if(!item)return null;cost=item.cost;title=key;
  description=item.description;benefit=item.ability;
  stats=`${cost.seconds}s recruitment • ${item.damage} ATK • ${item.hp} HP`;
 }else if(kind==='UPGRADE_BUILD'){
  entity=(w.buildings||[]).find(b=>b.id===Number(key)&&b.owner===s.myId);
  if(!entity)return null;up=true;item=c.buildings?.[entity.type];cost=c.buildingUpgrades?.[entity.level];
  title=entity.level>=3?`${entity.type} LV 3 (MAX)`:`${entity.type} LV ${entity.level} → LV ${entity.level+1}`;description='Improve durability and efficiency.';
  benefit=entity.type==='TURRET'?'+70 HP • +6 defense damage':
    ['MINE','REFINERY','GENERATOR'].includes(entity.type)?'+70 HP • increased resource income':'+70 HP • higher structure level';
  stats=`Current level ${entity.level} • Next level ${entity.level+1}`;
 }else if(kind==='UPGRADE_UNIT'){
  entity=(w.units||[]).find(u=>u.id===Number(key)&&u.owner===s.myId);
  if(!entity)return null;up=true;item=c.units?.[entity.type];cost=c.unitUpgrades?.[entity.level];
  title=entity.level>=3?`${entity.type} LV 3 (MAX)`:`${entity.type} LV ${entity.level} → LV ${entity.level+1}`;
  description='Improve this deployed unit.';benefit='+25 HP • +4 attack damage';
  stats=`Current level ${entity.level} • Next level ${entity.level+1}`;
 }else return null;
 let issue='';
 if(!cost)issue='MAX LEVEL REACHED';
 else if(up&&(entity?.remainingTicks>0||entity?.upgradeTicks>0))issue='Already upgrading or under construction';
 if(kind==='TRAIN'&&item){
  if(item.prerequisite&&!w.buildings.some(b=>b.owner===s.myId&&b.type===item.prerequisite&&b.remainingTicks===0&&b.hp>0))issue=`Requires completed ${item.prerequisite}`;
  const count=(w.units||[]).filter(u=>u.owner===s.myId).length+(w.trainings||[]).filter(t=>t.owner===s.myId).length;
  if(count>=14)issue='Unit limit reached (14)';
  if(key==='HERO'&&((w.units||[]).some(u=>u.owner===s.myId&&u.type==='HERO')||(w.trainings||[]).some(t=>t.owner===s.myId&&t.type==='HERO')))issue='Only one Hero per player';
 }
 if(kind==='BUILD'&&(w.buildings||[]).filter(b=>b.owner===s.myId).length>=14)issue='Building limit reached (14)';
 if(!issue&&cost){const missing=CURRENCIES.filter(([k])=>(me[k]||0)<cost[k]).map(([k,,label])=>`${label} ${cost[k]-(me[k]||0)}`);
  if(missing.length)issue='Missing: '+missing.join(' · ');
 }
 return {title,key,kind,item,entity,cost,me,description,benefit,stats,issue,affordable:!!cost&&!issue};
}
function resourceCostNodes(cost,me,container,dialog=false){
 for(const [key,icon,label] of CURRENCIES){const amount=cost[key]||0,owned=me[key]||0,good=owned>=amount;
  if(dialog){let cell=node('div','');let head=node('span','pairLabel');head.append(svgIcon(icon),document.createTextNode(label));
   cell.append(head,node('strong','pairNumbers '+(good?'ok':'short'),`${owned} / ${amount}`));container.appendChild(cell);
  }else{let cell=node('span','costCell '+(good?'ok':'short'));
   cell.append(svgIcon(icon),document.createTextNode(`${owned}/${amount}`));container.appendChild(cell);}
 }
}
function shopCard(spec,active=false){const b=node('button','shopItem'+(active?' active':''));b.type='button';
 if(!spec)return b;b.disabled=!spec.affordable;
 const top=node('span','itemTop');top.append(svgIcon(ICONS[spec.item?.name||spec.entity?.type]||'up'),document.createTextNode(spec.title));b.appendChild(top);
 b.appendChild(node('span','itemDesc',spec.description));
 b.appendChild(node('span','itemStats',spec.stats+(spec.benefit?' • '+spec.benefit:'')));
 if(spec.cost){const cost=node('span','itemCosts');resourceCostNodes(spec.cost,spec.me,cost);b.appendChild(cost);}
 const foot=node('span','itemFooter');foot.appendChild(node('span','',spec.cost?`◷ ${spec.cost.seconds}s`:'NOT AVAILABLE'));
 foot.appendChild(node('span',spec.issue?'warning':'ready',spec.issue||'READY TO ORDER'));
 b.appendChild(foot);
 if(spec.affordable){b.addEventListener('click',()=>{
  if(spec.kind==='BUILD')act('BUILD',spec.key);
  else if(spec.kind==='TRAIN')showPurchase('TRAIN',spec.key);
  else showPurchase(spec.kind,String(spec.key),-1,-1);
 });}
 return b;
}
function fillActions(s){const w=s.world,me=playerByID(w,s.myId);
 const sig=JSON.stringify([s.tab,s.placement,s.deployment,s.host,s.selectedBuilding,s.selectedUnit,
  me?.gold,me?.oil,me?.iron,me?.energy,
  (w?.buildings||[]).map(b=>[b.id,b.level,b.remainingTicks>0,b.upgradeTicks>0]).join(','),
  (w?.units||[]).map(u=>[u.id,u.level,u.order,u.upgradeTicks>0]).join(','),(w?.trainings||[]).length]);
 if(sig===actionSignature)return;actionSignature=sig;const g=$('actionGrid');g.replaceChildren();
 if(s.tab===0){for(const name of ['MINE','REFINERY','GENERATOR','BARRACKS','FACTORY','AIRFIELD','TURRET']){
  const spec=getCostSpec('BUILD',name,s);if(spec)g.appendChild(shopCard(spec,s.placement===name));
 }}else if(s.tab===1){
  const selected=(w.buildings||[]).find(b=>b.id===s.selectedBuilding&&b.owner===s.myId);
  const allowed=selected?.type==='BARRACKS'?['SOLDIER','HERO']:
    selected?.type==='FACTORY'?['TANK']:
    selected?.type==='AIRFIELD'?['AIRCRAFT']:['SOLDIER','HERO','TANK','AIRCRAFT'];
  if(selected&&allowed.length<4)g.appendChild(node('div','productionHeading',
    `${selected.type} • ${selected.remainingTicks>0?'UNDER CONSTRUCTION':'PRODUCTION READY'}`));
  for(const name of allowed){
   const spec=getCostSpec('TRAIN',name,s);if(!spec)continue;
   g.appendChild(shopCard(spec,s.deployment===name));
   if(spec.affordable){let rally=button(`SET ${name} RALLY TILE`,'DEPLOY_TYPE',name);
    rally.classList.add('rallyButton');g.appendChild(rally);}
  }
}else{
  let spec=s.selectedBuilding>=0?getCostSpec('UPGRADE_BUILD',String(s.selectedBuilding),s):
    s.selectedUnit>=0?getCostSpec('UPGRADE_UNIT',String(s.selectedUnit),s):null;
  if(spec)g.appendChild(shopCard(spec));
  else{const empty=node('div','upgradeEmpty','Select one of your deployed units or constructed buildings on the battlefield to see the exact next-level cost and benefits.');g.appendChild(empty);}
  if(s.host)g.appendChild(button('AI TAKEOVER (DISCONNECTED)','AI_TAKEOVER'));
 }
 const selectedUnit=(w.units||[]).find(u=>u.id===s.selectedUnit&&u.owner===s.myId);
 if(selectedUnit){
  const controls=node('div','unitCommands');
  controls.append(node('div','unitCommandsTitle',`COMMAND ${selectedUnit.type} #${selectedUnit.id} • ${selectedUnit.order||'AUTO'}`));
  controls.append(button('⚔ AUTO ASSAULT','UNIT_ORDER','AUTO'),button('⏸ HOLD POSITION','UNIT_ORDER','HOLD'));
  controls.append(node('small','','Tap empty terrain = MOVE • Tap an enemy = ATTACK'));
  g.appendChild(controls);
 }
 for(const b of document.querySelectorAll('[data-tab]'))b.classList.toggle('active',Number(b.dataset.tab)===s.tab);
 $('walletCaption').textContent=`YOUR BALANCE ${me?.gold||0} G • ${me?.iron||0} I • ${me?.oil||0} O • ${me?.energy||0} P`;
}
function renderQueue(s){const w=s.world,queue=$('productionQueue');const rows=[];
 for(const b of w.buildings||[])if(b.owner===s.myId){
  if(b.remainingTicks>0)rows.push({title:`CONSTRUCTING ${b.type}`,ticks:b.remainingTicks,total:(w.catalog.buildings[b.type]?.cost.seconds||1)*2});
  if(b.upgradeTicks>0)rows.push({title:`UPGRADING ${b.type} → LV ${b.level+1}`,ticks:b.upgradeTicks,total:(w.catalog.buildingUpgrades[b.level]?.seconds||1)*2});
 }
 for(const u of w.units||[])if(u.owner===s.myId&&u.upgradeTicks>0)rows.push({title:`UPGRADING ${u.type} → LV ${u.level+1}`,ticks:u.upgradeTicks,total:(w.catalog.unitUpgrades[u.level]?.seconds||1)*2});
 for(const q of w.trainings||[])if(q.owner===s.myId)rows.push({title:`TRAINING ${q.type}`,ticks:q.remainingTicks,total:(w.catalog.units[q.type]?.cost.seconds||1)*2});
 queue.classList.toggle('hidden',rows.length===0);queue.replaceChildren();if(!rows.length)return;
 queue.appendChild(node('h4','',`ACTIVE ORDERS (${rows.length})`));
 for(const r of rows){let row=node('div','queueRow'),lab=node('span','',r.title),time=node('b','',toSeconds(r.ticks));
  row.append(lab,time);queue.appendChild(row);let bar=node('div','queueTrack'),line=node('i');
  line.style.width=`${Math.round(100*(1-r.ticks/Math.max(1,r.total)))}%`;bar.appendChild(line);queue.appendChild(bar);
 }
}
let pendingPurchase=null;
function hidePurchase(){pendingPurchase=null;$('purchaseOverlay').classList.add('hidden');}
function showPurchase(kind,key,x=-1,y=-1){const spec=getCostSpec(kind==='TRAIN_AT'?'TRAIN':kind,String(key));if(!spec)return;
 pendingPurchase={kind,key:String(key),x,y};
 const title=kind==='BUILD'?'CONFIRM CONSTRUCTION?':kind==='TRAIN_AT'?'CONFIRM DEPLOYMENT?':kind==='TRAIN'?'CONFIRM RECRUITMENT?':'CONFIRM UPGRADE?';
 $('purchaseTitle').textContent=title;
 $('purchaseDescription').textContent=`${spec.title} • ${spec.description} ${spec.benefit}`;
 $('purchaseExtra').textContent=`◷ ${spec.cost?.seconds??0} SECONDS • ${spec.stats}`+(['BUILD','TRAIN_AT'].includes(kind)?` • TILE ${x}, ${y}`:'');
 const costs=$('purchaseCosts');costs.replaceChildren();if(spec.cost)resourceCostNodes(spec.cost,spec.me,costs,true);
 const err=$('purchaseProblem');err.classList.toggle('hidden',!spec.issue);err.textContent=spec.issue;
 $('confirmPurchase').disabled=!spec.affordable;
 $('purchaseOverlay').classList.remove('hidden');
}
function confirmPurchase(){if(!pendingPurchase||!state)return;
 const {kind,key,x,y}=pendingPurchase;const spec=getCostSpec(kind==='TRAIN_AT'?'TRAIN':kind,key);
 if(!spec?.affordable){showPurchase(kind,key,x,y);return;}
 hidePurchase();
 if(kind==='BUILD')act('CONFIRM_BUILD',`${key}|${x}|${y}`);
 if(kind==='TRAIN_AT')act('CONFIRM_TRAIN_AT',`${key}|${x}|${y}`);
 if(kind==='TRAIN')act('CONFIRM_TRAIN',key);
 if(kind==='UPGRADE_BUILD')act('CONFIRM_UPGRADE_BUILD',key);
 if(kind==='UPGRADE_UNIT')act('CONFIRM_UPGRADE_UNIT',key);
}
$('cancelPurchase').addEventListener('click',hidePurchase);
$('closePurchase').addEventListener('click',hidePurchase);
$('purchaseOverlay').addEventListener('click',e=>{if(e.target===$('purchaseOverlay'))hidePurchase();});
$('confirmPurchase').addEventListener('click',confirmPurchase);
function renderRoster(s){const root=$('unitRoster'),owned=(s.world?.units||[]).filter(u=>u.owner===s.myId);
 root.classList.toggle('hidden',!owned.length);
 root.replaceChildren();if(!owned.length)return;
 root.appendChild(node('strong','','YOUR DEPLOYED UNITS • TAP ONE TO COMMAND'));
 const list=node('div','unitRosterList');root.appendChild(list);
 for(const u of owned){const b=node('button','rosterUnit'+(u.id===s.selectedUnit?' chosen':''),
   `${u.type} #${u.id} • ${u.hp} HP • ${u.order||"AUTO"}`);
  b.addEventListener('click',()=>act('SELECT_UNIT',String(u.id)));
  list.appendChild(b);
 }
}
function renderBattle(s){const w=s.world;if(!w)return;const me=playerByID(w,s.myId);
 $('gameMode').textContent=s.offline?'AI OFFLINE':`LAN ${w.roomCode}`;
 for(const k of ['gold','oil','iron','energy']){
  const value=String(me?.[k]??0);if(lastResourceNumbers[k]!==value){
    const el=$(k);el.textContent=value;if(lastResourceNumbers[k]!==undefined){el.classList.remove('delta');void el.offsetWidth;el.classList.add('delta');}
    lastResourceNumbers[k]=value;
  }
 }
 $('baseStatus').textContent=`P${s.myId+1} • ${me?.name||'COMMANDER'} • ${factions[me?.faction||0]} | BASE ${me?.baseHP??0} HP`;
 for(const el of document.querySelectorAll('.soloControl'))el.classList.toggle('hidden',!s.offline);
 $('pauseGame').textContent=s.paused?'RESUME':'PAUSE';
 $('pauseCurtain').classList.toggle('hidden',!s.offline||!s.paused);
 $('deploymentGuide').classList.toggle('hidden',!s.placement&&!s.deployment);
 $('deploymentGuide').firstChild.textContent=s.deployment?`DEPLOY ${s.deployment}: TAP RALLY TILE `:'GREEN = AVAILABLE BUILD SLOT • TAP TO PLACE '; 
 $('mapLabel').textContent=`MAP: ${maps[w.map]||'Unknown'} • ${w.W}×${w.H}`;
 $('timer').textContent=`◷ ${formatTime(Math.max(0,w.matchMinutes*60-Math.floor(w.elapsedTicks/2)))}`;
 let title='COMMAND CENTER',detail='Select one of your units or buildings on the map.';
 const u=(w.units||[]).find(u=>u.id===s.selectedUnit&&u.owner===s.myId);
 const b=(w.buildings||[]).find(b=>b.id===s.selectedBuilding&&b.owner===s.myId);
 if(u){title=`${u.type} • LV ${u.level||1} • HP ${u.hp}`;detail=`ATK ${(w.catalog?.units?.[u.type]?.damage||0)+4*((u.level||1)-1)} • ${u.order||"AUTO"} → ${u.tx}, ${u.ty} • ${u.upgradeTicks>0?"Upgrading "+toSeconds(u.upgradeTicks):"Tap a tile to move"}`;}
 if(b){title=`${b.type} LV ${b.level}`;detail=`HP ${b.hp} • ${b.remainingTicks>0?"Constructing "+toSeconds(b.remainingTicks):b.upgradeTicks>0?"Upgrading "+toSeconds(b.upgradeTicks):"Tap UPGRADE to improve"}`;}
 $('selectionTitle').textContent=title;$('selectionDetail').textContent=detail;
 const level=b?.level||1;const hp=u?.hp??b?.hp??me?.baseHP??260;
 const maxhp=u?(({SOLDIER:52,TANK:100,AIRCRAFT:65,HERO:135}[u.type]||52)+25*((u.level||1)-1)):(b?110+70*(level-1):260);
 const fraction=Math.max(0,Math.min(1,hp/maxhp));
 for(const [i,bar] of [...document.querySelectorAll('.statBars span')].entries())bar.style.opacity=(i/5)<fraction?'1':'.20';
 const hint=s.deployment?`DEPLOY ${s.deployment} • TAP DESIRED RALLY TILE`:s.placement?`PLACE ${s.placement} • TAP A GREEN TILE`:`AI INTEL • ${s.offline||s.host?(w.lastEvent||'Awaiting orders'):s.intel||w.lastEvent}`;
 $('intelHint').querySelector('span').textContent=hint;
 $('matchResult').classList.toggle('hidden',w.phase==='PLAY');$('resultText').textContent=w.result||'Match ended';
 fillActions(s);renderQueue(s);renderRoster(s);if(render3d)render3d.update(s);
 drawMinimap(s);
}
function drawMinimap(s){const c=$('minimap'),ctx=c.getContext('2d'),w=s.world;if(!w)return;
 const width=c.width,height=c.height;ctx.fillStyle='#071c2a';ctx.fillRect(0,0,width,height);
 ctx.strokeStyle='#24576a';ctx.lineWidth=.7;for(let i=1;i<8;i++){
  ctx.beginPath();ctx.moveTo(i*width/8,0);ctx.lineTo(i*width/8,height);ctx.stroke();
 }
 for(const p of w.players||[])if(p.baseHP>0){ctx.fillStyle=colors[p.id];ctx.beginPath();ctx.arc((p.baseX+.5)/w.W*width,(p.baseY+.5)/w.H*height,5,0,6.283);ctx.fill();}
 for(const sect of w.sectors||[]){ctx.fillStyle=sect.owner<0?'#ffd264':colors[sect.owner];ctx.beginPath();ctx.arc((sect.x+.5)/w.W*width,(sect.y+.5)/w.H*height,2.7,0,6.283);ctx.fill();}
 const pts=render3d?.viewport||[];if(pts.length===4){ctx.beginPath();
   pts.forEach((p,i)=>{let x=p[0]/w.W*width,y=p[1]/w.H*height;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
   ctx.closePath();ctx.strokeStyle='#a7f5ff';ctx.lineWidth=2;ctx.stroke();
 }
 ctx.fillStyle='#e7ffff';ctx.font='11px sans-serif';ctx.fillText('N',width-15,13);
}
function receive(s){state=s;if(s.page!=="BATTLE"&&pendingPurchase)hidePurchase();const page=(s.page||'HOME').toLowerCase();selectPage(page);if(page==='lobby')renderLobby(s);if(page==='battle'){
 if(!render3d){try{
  render3d=new BattleRenderer($('world3d'),(x,y)=>native?.tile?.(x,y));
  render3d.onCamera=()=>{if(state?.page==='BATTLE')drawMinimap(state);};
  const options=$('graphics');options.value=render3d.quality;
  options.addEventListener('change',()=>render3d.setQuality(options.value));
  $('zoomPlus').addEventListener('click',()=>render3d.zoomBy(1.23));
  $('zoomMinus').addEventListener('click',()=>render3d.zoomBy(1/1.23));
  $('fitCamera').addEventListener('click',()=>render3d.fit());
  $('rotateCamera').addEventListener('click',()=>render3d.rotate45(1));
  $('minimap').addEventListener('click',e=>{
   if(!render3d||!state?.world)return;
   const box=e.currentTarget.getBoundingClientRect();
   const x=(e.clientX-box.left)/Math.max(1,box.width)*state.world.W;
   const y=(e.clientY-box.top)/Math.max(1,box.height)*state.world.H;
   render3d.focus(x,y);
  });
 }catch(err){console.error(err);$('renderError').classList.remove('hidden');}
 }
 renderBattle(s);
 }
 lastPage=page;
}
for(const b of document.querySelectorAll('[data-action]'))b.addEventListener('click',()=>act(b.dataset.action,b.dataset.arg||''));
for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>act('TAB',b.dataset.tab));
window.Game={receive,showPurchase};
act('SYNC');
