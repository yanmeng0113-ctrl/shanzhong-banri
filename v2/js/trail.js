(function(){
const W=480,H=856;
const PATH=[[240,0],[242,40],[238,80],[220,130],[200,170],[210,210],[240,230],[270,270],[290,310],[270,350],[230,390],[200,430],[220,470],[250,500],[280,540],[260,580],[230,630],[210,680],[230,730],[248,780],[240,856]];
const CLEARINGS=[[216,200,78],[228,445,86],[236,700,100]];
const PATH_R=40,SPAWN=[[216,210],[228,450],[236,705]];
const KINDS=['mist','frog','boss'];
const BOOK_MAX=99;
const BOOK_PENDING='山行册待保存 · 关闭游戏会丢失未保存的记录';
const BOOK_SAVED='保存成功';
// Keep unsaved defeats for this profile's running game, including between visits.
let pendingBook={};
const ATTACK_DAMAGE=[1,1,2];
const WEAPONS={
 staff:{id:'staff',name:'木杖',style:'swing',range:58,wind:80},
 flute:{id:'flute',name:'竹笛',style:'pierce',range:78,wind:100}
};
const ARMORS={
 none:{id:'none',name:'常服',reduce:0,invuln:280},
 padded:{id:'padded',name:'布甲',reduce:0,invuln:480}
};
const SHOES={
 straw:{id:'straw',name:'草鞋',speed:90,dodge:42,dodgeCd:520,dodgeT:220},
 light:{id:'light',name:'轻履',speed:110,dodge:58,dodgeCd:400,dodgeT:250}
};
const DEFAULT_EQ={weapon:'staff',armor:'none',shoes:'straw'};
const RATION_MAX=2,RATION_HEAL=1;
const ATK_T=180,ATK_CD=240,COMBO_WIN=2000,HIT_DELAY=80;
const TELE_MS=280,TELE_AI=1000,TELE_TEACH=2200,ACT_MS=300,RECOVER_MS=520,IDLE_MS=700;
const CHARGE_LEN=64,CHARGE_PAD=18,AGGRO={mist:120,frog:130,boss:170};

function storeRef(){return typeof Store!=='undefined'?Store:null}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function hypot(x,y){return Math.sqrt(x*x+y*y)}
function norm(x,y){const l=hypot(x,y);return l?{x:x/l,y:y/l}:{x:0,y:0}}
function faceOf(dx,dy){return Math.abs(dx)>=Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down')}
function distSeg(px,py,x1,y1,x2,y2){
 const vx=x2-x1,vy=y2-y1,l=vx*vx+vy*vy;
 const t=l?clamp(((px-x1)*vx+(py-y1)*vy)/l,0,1):0;
 return hypot(px-(x1+vx*t),py-(y1+vy*t));
}
function pathDist(x,y){
 let best=1e9;
 for(let i=1;i<PATH.length;i++){
  const a=PATH[i-1],b=PATH[i];
  const d=distSeg(x,y,a[0],a[1],b[0],b[1]);
  if(d<best)best=d;
 }
 return best;
}
function walkable(x,y){
 if(x<18||x>W-18||y<10||y>H-10)return false;
 if(CLEARINGS.some(([cx,cy,cr])=>hypot(x-cx,y-cy)<=cr+8))return true;
 return pathDist(x,y)<=PATH_R;
}
function tryMove(x,y,dx,dy){
 if(!dx&&!dy)return {x,y};
 const nx=x+dx,ny=y+dy;
 if(walkable(nx,ny))return {x:nx,y:ny};
 if(walkable(nx,y))return {x:nx,y};
 if(walkable(x,ny))return {x,y:ny};
 return {x,y};
}
function angleIn(a,from,to){
 if(to-from>=Math.PI*2-1e-6||from-to>=Math.PI*2-1e-6)return true;
 let f=from,t=to;
 while(t<f)t+=Math.PI*2;
 let x=a;
 while(x<f)x+=Math.PI*2;
 while(x>t)x-=Math.PI*2;
 return x>=f-1e-9&&x<=t+1e-9;
}
function inShape(px,py,kind,shape){
 if(!shape)return false;
 if(kind==='charge')return distSeg(px,py,shape.x1,shape.y1,shape.x2,shape.y2)<=CHARGE_PAD;
 if(kind==='smash')return hypot(px-shape.x,py-shape.y)<=shape.r;
 if(kind==='sweep'){
  const dx=px-shape.x,dy=py-shape.y,d=hypot(dx,dy);
  if(d>shape.r)return false;
  return angleIn(Math.atan2(dy,dx),shape.from,shape.to);
 }
 if(kind==='rocks'){
  const rocks=shape.rocks||[];
  return rocks.some(r=>hypot(px-r.x,py-r.y)<=r.r);
 }
 return false;
}
function intPos(n){return Number.isInteger(n)&&n>0&&n<=BOOK_MAX}
function normalizeBook(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return {};
 const out={};
 for(const k of KINDS){
  const e=v[k];
  if(e&&typeof e==='object'&&!Array.isArray(e)&&intPos(e.n))out[k]={n:e.n};
 }
 return out;
}
function readBook(st){
 const r=(st||storeRef())?.read?.('trailbook');
 return r?.ok&&r.found?normalizeBook(r.value):{};
}
function bookPending(){return Object.keys(pendingBook).length>0}
function saveBook(){
 if(!bookPending())return true;
 const S=storeRef();
 if(!S?.read||!S.set||S.slotStatus?.().current===false)return false;
 const r=S.read('trailbook');
 if(!r?.ok)return false;
 const book=normalizeBook(r.found?r.value:null);
 let changed=false;
 for(const [kind,pending] of Object.entries(pendingBook)){
  const previous=book[kind]?.n||0;
  const n=Math.min(BOOK_MAX,previous+pending);
  if(n===previous)continue;
  book[kind]={n};
  changed=true;
 }
 if(changed&&S.set('trailbook',book)!==true)return false;
 pendingBook={};
 return true;
}
function recordKill(kind){
 if(!KINDS.includes(kind))return;
 pendingBook[kind]=Math.min(BOOK_MAX,(pendingBook[kind]||0)+1);
 saveBook();
}
function readWin(st){
 const S=st||storeRef();if(!S||!S.read)return false;
 const r=S.read('trail_win');return !!(r&&r.ok&&r.found&&r.value===true);
}
function grantFirstWin(st,opts){
 opts=opts||{};
 if(opts.official===false)return {ok:true,granted:false,already:false,official:false};
 const S=st||storeRef();
 if(readWin(S))return {ok:true,granted:false,already:true,official:true};
 if(!S||!S.set||!S.set('trail_win',true))return {ok:false,granted:false,already:false,official:true};
 return {ok:true,granted:true,already:false,official:true};
}
function pick(map,id,fallback){return (id&&map[id])?map[id]:map[fallback]}
function readLoadout(st){
 const S=st||storeRef();
 let raw=null;
 if(S&&S.read){const r=S.read('trail_eq');if(r&&r.ok&&r.found)raw=r.value}
 return normalizeLoadout(raw);
}
function normalizeLoadout(raw){
 const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 return {
  weapon:WEAPONS[src.weapon]?src.weapon:DEFAULT_EQ.weapon,
  armor:ARMORS[src.armor]?src.armor:DEFAULT_EQ.armor,
  shoes:SHOES[src.shoes]?src.shoes:DEFAULT_EQ.shoes
 };
}
function setLoadout(st,partial){
 const S=st||storeRef();
 const cur=readLoadout(S);
 const src=partial&&typeof partial==='object'&&!Array.isArray(partial)?partial:{};
 const next={
  weapon:WEAPONS[src.weapon]?src.weapon:cur.weapon,
  armor:ARMORS[src.armor]?src.armor:cur.armor,
  shoes:SHOES[src.shoes]?src.shoes:cur.shoes
 };
 if(S&&S.set&&!S.set('trail_eq',next))return {ok:false,value:cur};
 return {ok:true,value:next};
}
function isAttackKey(k){return k==='j'||k==='J'}
function isDodgeKey(k){return k==='k'||k==='K'||k==='Shift'||k==='ShiftLeft'||k==='ShiftRight'}

function baseEnemy(kind,i){
 const [x,y]=SPAWN[i]||SPAWN[0];
 const hp=kind==='boss'?8:kind==='frog'?4:3;
 const r=kind==='boss'?28:16;
 return {kind,x,y,hp,maxHp:hp,r,state:'idle',stateT:IDLE_MS,shape:null,hitApplied:false,facing:'down',hurtT:0};
}
function spawnWave(s,wave){
 const i=wave|0;
 const kind=KINDS[i]||'mist';
 s.wave=i;
 s.enemies=[baseEnemy(kind,i)];
}
function waveGuide(s){
 if(!s||(s.phase!=='fight'&&s.phase!=='prep'))return {hint:'',dx:0,dy:0,far:false};
 const i=s.wave||0;
 const sp=SPAWN[i]||SPAWN[0];
 const dx=sp[0]-s.player.x,dy=sp[1]-s.player.y;
 const far=Math.hypot(dx,dy)>140||dy>80;
 const names=['雾团兽','岩背蛙','苔石巨兽'];
 let hint='';
 if(s.phase==='fight'&&far){
  if(i===1)hint='沿小路往下，前往岩背蛙的空地。';
  else if(i===2)hint='沿小路再往下，苔石巨兽在更深处。';
  else hint='前往'+(names[i]||'下一处')+'的空地。';
 }
 return {hint,dx,dy,far,target:{x:sp[0],y:sp[1]}};
}
function applyLoadout(player,eq){
 const w=pick(WEAPONS,eq.weapon,'staff');
 const a=pick(ARMORS,eq.armor,'none');
 const sh=pick(SHOES,eq.shoes,'straw');
 player.weapon=w.id;player.armor=a.id;player.shoes=sh.id;
 player.range=w.range;player.style=w.style;player.wind=w.wind;
 player.invulnHit=a.invuln;player.reduce=a.reduce;
 player.speed=sh.speed;player.dodgeDist=sh.dodge;player.dodgeDur=sh.dodgeT;player.dodgeCool=sh.dodgeCd;
}
function create(t,opts){
 opts=opts||{};
 const eq=normalizeLoadout(opts.loadout||(opts.skipStoreEq?DEFAULT_EQ:readLoadout()));
 const player=Object.assign({
  x:240,y:80,facing:'down',hp:3,maxHp:3,
  attackT:0,attackCd:0,combo:0,lastDamage:0,comboT:0,hitLeft:0,pendingDmg:0,
  dodgeT:0,dodgeCd:0,invulnT:0,dx:0,dy:0
 },opts.player||{});
 applyLoadout(player,eq);
 const s={
  time:t||0,phase:opts.prep?'prep':'fight',paused:false,pauseReason:null,holding:false,wave:0,
  player,enemies:[],events:[],fx:[],taught:false,_overlays:{},
  rations:RATION_MAX,rationsUsed:0,eq,dev:!!opts.dev,
  map:{w:W,h:H,path:PATH,clearings:CLEARINGS}
 };
 spawnWave(s,opts.wave||0);
 return s;
}
function nearestFoe(s,range){
 const p=s.player;let best=null,bd=range;
 for(const e of s.enemies){
  if(e.hp<=0)continue;
  const d=hypot(e.x-p.x,e.y-p.y);
  if(d<=bd){bd=d;best=e}
 }
 return best;
}
function startAttack(s){
 const p=s.player;
 if(p.attackCd>0||p.attackT>0||s.phase!=='fight')return;
 const foe=nearestFoe(s,p.range+24);
 if(foe)p.facing=faceOf(foe.x-p.x,foe.y-p.y);
 if(p.comboT<=0)p.combo=0;
 else p.combo=(p.combo+1)%3;
 p.lastDamage=ATTACK_DAMAGE[p.combo];
 p.attackT=ATK_T;p.attackCd=ATK_CD;p.comboT=COMBO_WIN;
 p.hitLeft=p.wind||HIT_DELAY;p.pendingDmg=p.lastDamage;
 s.events.push('swing');
}
function applyAttackHit(s){
 const p=s.player,dmg=p.pendingDmg||p.lastDamage;
 p.pendingDmg=0;
 for(const e of s.enemies){
  if(e.hp<=0)continue;
  if(hypot(e.x-p.x,e.y-p.y)<=p.range+e.r){
   e.hp-=dmg;e.hurtT=120;
   s.events.push('hit');
   if(e.hp<=0)onEnemyDown(s,e);
  }
 }
}
function onEnemyDown(s,e){
 e.hp=0;e.state='down';e.stateT=400;
 recordKill(e.kind);
 s.enemies=s.enemies.filter(x=>x!==e);
 if(s.wave>=2){s.phase='victory';s.winGrant=grantFirstWin(storeRef(),{official:!s.dev});s.events.push('victory')}
 else{spawnWave(s,s.wave+1);s.events.push('wave')}
}
function startDodge(s,input){
 const p=s.player;
 if(p.dodgeCd>0||p.dodgeT>0||s.phase!=='fight')return;
 const dir=norm(input.ax||0,input.ay||0);
 const fx=dir.x||(p.facing==='left'?-1:p.facing==='right'?1:0);
 const fy=dir.y||(p.facing==='up'?-1:p.facing==='down'?1:0);
 const d=norm(fx,fy);
 p.dodgeT=p.dodgeDur;p.dodgeCd=p.dodgeCool;p.invulnT=Math.max(p.invulnT,p.dodgeDur);
 p.dx=d.x*p.dodgeDist;p.dy=d.y*p.dodgeDist;
}
function hurtPlayer(s,n){
 const p=s.player;
 if(s.phase!=='fight'||p.dodgeT>0||p.invulnT>0)return;
 const dmg=Math.max(0,n-(p.reduce||0));
 if(!dmg){p.invulnT=p.invulnHit;return}
 p.hp=Math.max(0,p.hp-dmg);
 p.invulnT=p.invulnHit;
 s.events.push('hurt');
 if(p.hp<=0){s.phase='defeat';s.events.push('defeat')}
}
function setTele(e,kind,shape,ms){
 e.state='telegraph';e.stateT=ms==null?TELE_MS:ms;e.shape=shape;e.hitApplied=false;e.atk=kind;
}
function setAct(e,kind,shape,ms){
 e.state='act';e.stateT=ms==null?ACT_MS:ms;e.shape=shape;e.hitApplied=false;e.atk=kind;
}
function forceTelegraph(s,e,kind,shape){setTele(e,kind,shape,TELE_MS)}
function forceAct(s,e,kind,shape){setAct(e,kind,shape,ACT_MS)}
function aimCharge(e,p){
 const d=norm(p.x-e.x,p.y-e.y);
 return {x1:e.x,y1:e.y,x2:e.x+d.x*CHARGE_LEN,y2:e.y+d.y*CHARGE_LEN};
}
function homeOf(e){
 const i=e.kind==='boss'?2:e.kind==='frog'?1:0;
 const sp=SPAWN[i]||SPAWN[0],cl=CLEARINGS[i]||CLEARINGS[0];
 return {x:sp[0],y:sp[1],r:cl[2]};
}
function inAggro(s,e){
 const h=homeOf(e);
 // 只在各自空地里开战，避免窄路上砸地/冲线把人逼死。
 if(hypot(s.player.x-h.x,s.player.y-h.y)>h.r+16)return false;
 const r=AGGRO[e.kind]||120;
 return hypot(s.player.x-e.x,s.player.y-e.y)<=Math.max(r,h.r+24);
}
function planAttack(s,e){
 const p=s.player;
 if(e.kind==='mist')return {kind:'charge',shape:aimCharge(e,p)};
 if(e.kind==='frog')return {kind:'smash',shape:{x:p.x,y:p.y,r:50}};
 e._bossAlt=!e._bossAlt;
 if(e._bossAlt){
  const a=Math.atan2(p.y-e.y,p.x-e.x);
  return {kind:'sweep',shape:{x:e.x,y:e.y,r:110,from:a-1.1,to:a+1.1}};
 }
 return {kind:'rocks',shape:{rocks:[{x:p.x,y:p.y,r:36},{x:p.x+(p.x>e.x?-70:70),y:p.y,r:36}]}};
}
function stepEnemy(s,e,dt){
 if(e.hurtT>0)e.hurtT-=dt;
 if(e.hp<=0)return;
 const mul=s.dev?0.7:1;
 if(e.state==='idle'){
  e.stateT-=dt;
  const p=s.player,d=hypot(p.x-e.x,p.y-e.y),ag=inAggro(s,e);
  if(ag&&d>70){
   const n=norm(p.x-e.x,p.y-e.y),sp=(e.kind==='boss'?36:48)*dt/1000;
   const m=tryMove(e.x,e.y,n.x*sp,n.y*sp);e.x=m.x;e.y=m.y;
   e.facing=faceOf(n.x,n.y);
  }else if(!ag){
   const h=homeOf(e),dh=hypot(h.x-e.x,h.y-e.y);
   if(dh>8){
    const n=norm(h.x-e.x,h.y-e.y),sp=36*dt/1000;
    const m=tryMove(e.x,e.y,n.x*sp,n.y*sp);e.x=m.x;e.y=m.y;
   }
  }
  if(e.stateT<=0){
   if(ag){
    const pl=planAttack(s,e);
    const teach=!s.taught&&e.kind==='mist'&&(s.wave||0)===0;
    if(teach)s.taught=true;
    setTele(e,pl.kind,pl.shape,(teach?TELE_TEACH:TELE_AI)*mul);
   }else e.stateT=IDLE_MS;
  }
  return;
 }
 if(e.state==='telegraph'){
  e.stateT-=dt;
  if(e.stateT<=0)setAct(e,e.atk,e.shape,ACT_MS*mul);
  return;
 }
 if(e.state==='act'){
  if(!e.hitApplied&&inShape(s.player.x,s.player.y,e.atk,e.shape)){
   e.hitApplied=true;hurtPlayer(s,1);
  }
  if(e.kind==='mist'&&e.atk==='charge'&&e.shape){
   const n=norm(e.shape.x2-e.shape.x1,e.shape.y2-e.shape.y1);
   const m=tryMove(e.x,e.y,n.x*160*dt/1000,n.y*160*dt/1000);e.x=m.x;e.y=m.y;
  }
  e.stateT-=dt;
  if(e.stateT<=0){e.state='idle';e.stateT=RECOVER_MS;e.shape=null;e.hitApplied=false}
 }
}
function tickPlayerTimes(p,dt,opts){
 opts=opts||{};
 if(p.attackT>0){p.attackT=Math.max(0,p.attackT-dt)}
 if(p.attackCd>0&&!opts.holdAttackCd)p.attackCd=Math.max(0,p.attackCd-dt);
 if(p.comboT>0)p.comboT=Math.max(0,p.comboT-dt);
 if(p.dodgeT>0)p.dodgeT=Math.max(0,p.dodgeT-dt);
 if(p.dodgeCd>0&&!opts.holdDodgeCd)p.dodgeCd=Math.max(0,p.dodgeCd-dt);
 if(p.invulnT>0)p.invulnT=Math.max(0,p.invulnT-dt);
}
function step(s,dt,input){
 input=input||{};
 dt=Math.max(0,dt||0);
 if(!s||s.paused)return s;
 if(s.phase!=='fight'){
  s.time=(s.time||0)+dt;
  if(s.phase==='prep'){
   const p=s.player,ax=input.ax||0,ay=input.ay||0;
   if(ax||ay){
    const n=norm(ax,ay);p.facing=faceOf(n.x,n.y);
    const sp=p.speed*dt/1000;
    const m=tryMove(p.x,p.y,n.x*sp,n.y*sp);p.x=m.x;p.y=m.y;
   }
  }
  return s;
 }
 if(!s.events)s.events=[];
 s.time=(s.time||0)+dt;
 const p=s.player;
 const atk0=p.attackT,cd0=p.attackCd,d0=p.dodgeT,dcd0=p.dodgeCd;
 if(input.attack||input.attackHold)startAttack(s);
 if(input.dodge)startDodge(s,input);
 const ignoreDodge=!!input.dodge&&p.dodgeT===d0&&p.dodgeCd===dcd0;
 const ignoreAttack=!!input.attack&&!input.attackHold&&p.attackT===atk0&&p.attackCd===cd0;
 if(p.hitLeft>0){
  p.hitLeft-=dt;
  if(p.hitLeft<=0&&p.pendingDmg)applyAttackHit(s);
 }
 if(p.dodgeT>0&&(p.dx||p.dy)){
  const tot=p.dodgeDur||220,frac=Math.min(1,dt/tot);
  const m=tryMove(p.x,p.y,p.dx*frac,p.dy*frac);p.x=m.x;p.y=m.y;
 }
 else{
  const ax=input.ax||0,ay=input.ay||0;
  if(ax||ay){
   const n=norm(ax,ay);p.facing=faceOf(n.x,n.y);
   const sp=p.speed*dt/1000;
   const m=tryMove(p.x,p.y,n.x*sp,n.y*sp);p.x=m.x;p.y=m.y;
  }
 }
 tickPlayerTimes(p,dt,{holdDodgeCd:ignoreDodge,holdAttackCd:ignoreAttack});
 for(const e of s.enemies.slice())stepEnemy(s,e,dt);
 return s;
}
function pause(s){if(s)s.paused=true;return s}
function resume(s){
 if(!s)return s;
 // 玩家已点「继续探路」，证明人在页内；清掉外部 blur。
 // 切标签回来时 Chromium 常见顺序是 visible 后再发一次 window.blur（hidden 已是 false），
 // 若此时又把 blur 钉住，继续会被挡住；背包/地图/行装等用户面板仍须保持暂停。
 if(s._overlays)s._overlays.blur=false;
 const open=s._overlays&&Object.keys(s._overlays).some(k=>s._overlays[k]);
 if(open){s.paused=true;return s}
 s.paused=false;s.pauseReason=null;
 return s;
}
function begin(s){
 if(!s||s.phase!=='prep')return s;
 s.phase='fight';s.paused=false;s.pauseReason=null;
 if(!s.events)s.events=[];s.events.push('begin');
 return s;
}
function applyOverlay(s,id,open){
 if(!s||!id)return s;
 s._overlays=s._overlays||{};
 if(open){
  s._overlays[id]=true;s.paused=true;s.pauseReason=id;
 }else{
  s._overlays[id]=false;
  const any=Object.keys(s._overlays).some(k=>s._overlays[k]);
  if(any){s.paused=true;return s}
  if(s.phase==='prep'){s.paused=false;s.pauseReason=null}
  else{s.paused=true;s.pauseReason=s.pauseReason||'resume'}
 }
 return s;
}
function inputFromCommand(cmd){
 cmd=cmd||{};
 const id=cmd.id||'';
 const key=(cmd.key==null?'':String(cmd.key));
 const attack=id==='atk'||isAttackKey(key);
 const dodge=id==='dodge'||isDodgeKey(key);
 return {attack,dodge,attackHold:!!cmd.attackHold,ax:cmd.ax||0,ay:cmd.ay||0};
}
function applyCommand(s,cmd){
 cmd=cmd||{};
 const t=cmd.type;
 if(t==='begin'||(t==='btn'&&cmd.id==='start'))return begin(s);
 if(t==='resume'||(t==='btn'&&cmd.id==='resume'))return resume(s);
 if(t==='overlay')return applyOverlay(s,cmd.id,!!cmd.open);
 return s;
}
function cleanup(s){
 if(!s)return s;
 s.enemies=[];s.holding=false;s.events=[];
 if(s.player){s.player.attackT=0;s.player.pendingDmg=0;s.player.hitLeft=0}
 return s;
}
function exit(s){
 cleanup(s);
 if(s){s.phase='left';s.paused=false}
 return s;
}
function useRation(s){
 if(!s||s.phase!=='fight')return {ok:false};
 if((s.rations||0)<=0)return {ok:false,reason:'none'};
 const p=s.player;if(p.hp>=p.maxHp)return {ok:false,reason:'full'};
 s.rations--;s.rationsUsed=(s.rationsUsed||0)+1;
 p.hp=Math.min(p.maxHp,p.hp+RATION_HEAL);
 s.events.push('ration');
 return {ok:true,hp:p.hp,left:s.rations};
}
function auditWalk(){
 const issues=[];
 const samples=[];
 for(const [x,y] of PATH){if(!walkable(x,Math.min(H-12,Math.max(12,y))))issues.push('path blocked '+x+','+y);samples.push([x,y,true])}
 for(const [cx,cy,cr] of CLEARINGS){
  if(!walkable(cx,cy))issues.push('clearing center blocked '+cx+','+cy);
  // dodge room: 2 * light dodge 58 should fit in boss/frog/mist clearings
  if(cr*2<58*2+20)issues.push('clearing tight '+cx+','+cy+' r='+cr);
 }
 // tree-wall samples should be blocked
 for(const [x,y] of [[40,200],[440,200],[36,700],[444,700],[80,400],[400,400]]){
  if(walkable(x,y))issues.push('wall walkable '+x+','+y);
 }
 const boss=CLEARINGS[2];
 const room=boss[2]*2;
 return {ok:issues.length===0,issues,bossArena:room,dodgeLight:58,pathOpen:samples.length,map:[W,H]};
}
function cameraZoom(viewW,viewH,mapW,mapH){
 // 与 World.fitCamera 同一套均匀倍率：铺满可用区并保持近景，不按轴分别拉伸。
 mapW=mapW||W;viewW=viewW||0;viewH=viewH||0;
 if(!viewW||!viewH||!mapW)return 1;
 return Math.max(viewW/mapW,Math.min(viewW/270,viewH/300));
}
function pointerWorld(scene,p){
 if(typeof Game!=='undefined'&&Game.pointerWorld)return Game.pointerWorld(scene,p);
 const cam=scene&&scene.cameras&&scene.cameras.main;
 if(cam&&typeof p.worldX==='number')return {x:p.worldX,y:p.worldY};
 return {x:p.x,y:p.y};
}
function devEnabled(){
 try{return typeof location!=='undefined'&&/(?:^|[?&])trailDev=1(?:&|$)/.test(location.search||'')}catch(e){return false}
}

const Trail={
 ATTACK_DAMAGE,WEAPONS,ARMORS,SHOES,RATION_MAX,W,H,PATH,CLEARINGS,
 CHARGE_LEN,CHARGE_PAD,TELE_TEACH,TELE_AI,BOOK_PENDING,BOOK_SAVED,
 create,step,pause,resume,begin,exit,cleanup,spawnWave,
 forceTelegraph,forceAct,readBook,bookPending,saveBook,readWin,grantFirstWin,
 readLoadout,setLoadout,useRation,isAttackKey,isDodgeKey,
 inputFromCommand,applyCommand,inShape,
 walkable,auditWalk,cameraZoom,pointerWorld,devEnabled,waveGuide
};

class TrailScene extends Phaser.Scene{
 constructor(){super('Trail')}
 preload(){
  const load=this.load;
  if(!this.textures.exists('trail_map'))load.image('trail_map','assets/trail/map_trail.png');
  if(!this.textures.exists('trail_mist'))load.spritesheet('trail_mist','assets/trail/mist_sheet.png',{frameWidth:64,frameHeight:64});
  if(!this.textures.exists('trail_frog'))load.spritesheet('trail_frog','assets/trail/frog_sheet.png',{frameWidth:64,frameHeight:64});
  if(!this.textures.exists('trail_boss'))load.spritesheet('trail_boss','assets/trail/mossbeast_sheet.png',{frameWidth:112,frameHeight:96});
  if(!this.textures.exists('hero')&&!this.textures.exists('hero_src'))load.image('hero_src','assets/hero_sheet.png');
 }
 create(){
  this.state=Trail.create(0,{prep:true,dev:Trail.devEnabled()});
  this._atkEdge=false;this._atkHeld=false;this._dodgeEdge=false;this._ended=false;this._evAt=0;this._bagPaused=false;this._mapPaused=false;
  this._bookSaved=false;
  this.add.image(0,0,'trail_map').setOrigin(0,0).setDepth(0);
  const cam=this.cameras.main;cam.setBounds(0,0,W,H);cam.setRoundPixels(true);
  this.fit();this.scale.on('resize',this.fit,this);
  // 单独进入林间小径时没有换色纹理，用原图的六列四行切帧，避免污染世界动画。
  const heroKey=this.textures.exists('hero')?'hero':'trail_hero';
  if(!this.textures.exists(heroKey)){
   const src=this.textures.get('hero_src').getSourceImage();
   this.textures.addSpriteSheet(heroKey,src,{frameWidth:src.width/6,frameHeight:src.height/4});
  }
  this._walkPrefix=heroKey==='hero'?'walk-':'trail-walk-';
  this._mkAnims(heroKey);
  this.hero=this.add.sprite(this.state.player.x,this.state.player.y,heroKey,0).setDepth(20);
  this.hero.setOrigin(0.5,0.9375).setDisplaySize(48,48);
  this.cameras.main.startFollow(this.hero,true,.12,.12);
  this.foes=this.add.group();
  this.marks=this.add.graphics().setDepth(12);
  this._syncFoes(true);
  this._bindInput();
  this._openUi();
  this._onScenePause=()=>Trail.pause(this.state);
  this._onSceneResume=()=>{this._refreshUi()};
  this._onShutdown=()=>{this.scale.off('resize',this.fit,this);this._unhookPause();this._tear()};
  this.events.off('pause',this._onScenePause);
  this.events.off('resume',this._onSceneResume);
  this.events.off('shutdown',this._onShutdown);
  this.events.on('pause',this._onScenePause);
  this.events.on('resume',this._onSceneResume);
  this.events.on('shutdown',this._onShutdown);
  this._hookPause();
  this._flash=this.add.rectangle(W/2,H/2,W,H,0xffffff,0).setDepth(80).setScrollFactor(0);
 }
 _mkAnims(heroKey){
  const mk=(key,sheet,start,n,rate)=>{
   if(this.anims.exists(key))return;
   const frames=this.anims.generateFrameNumbers(sheet,{start,end:start+n-1});
   this.anims.create({key,frames,frameRate:rate||8,repeat:-1});
  };
  if(this.textures.exists('trail_mist')){
   mk('mist-idle','trail_mist',0,4,6);mk('mist-move','trail_mist',4,4,8);
   mk('mist-tele','trail_mist',8,4,7);mk('mist-atk','trail_mist',12,4,9);
   mk('mist-hurt','trail_mist',16,3,6);mk('mist-down','trail_mist',19,4,7);
  }
  if(this.textures.exists('trail_frog')){
   mk('frog-idle','trail_frog',0,4,6);mk('frog-move','trail_frog',4,4,8);
   mk('frog-tele','trail_frog',8,4,7);mk('frog-atk','trail_frog',12,4,9);
   mk('frog-hurt','trail_frog',16,3,6);mk('frog-down','trail_frog',19,4,7);
  }
  if(this.textures.exists('trail_boss')){
   mk('boss-idle','trail_boss',0,4,5);mk('boss-move','trail_boss',4,4,7);
   mk('boss-tele-sweep','trail_boss',8,4,6);mk('boss-atk-sweep','trail_boss',12,4,8);
   mk('boss-tele-rocks','trail_boss',16,4,6);mk('boss-atk-rocks','trail_boss',20,4,8);
   mk('boss-hurt','trail_boss',24,3,6);mk('boss-down','trail_boss',27,4,6);
  }
  if(!this.anims.exists(this._walkPrefix+'down')){
   ['down','left','right','up'].forEach((d,r)=>{
    this.anims.create({key:this._walkPrefix+d,frames:[0,1,2,3].map(i=>({key:heroKey,frame:r*6+i})),frameRate:8,repeat:-1});
   });
  }
 }
 fit(){
  const cam=this.cameras&&this.cameras.main;if(!cam)return;
  const z=cameraZoom(this.scale.width,this.scale.height,W,H);
  cam.setZoom(z);
 }
 _endJoy(p){
  if(!this.joy||!this.joy.on)return;
  if(p&&p.id!=null&&this.joy.id!=null&&p.id!==this.joy.id)return;
  if(p&&this.joy&&Math.hypot((p.x!=null?p.x:this.joy.sx)-this.joy.sx,(p.y!=null?p.y:this.joy.sy)-this.joy.sy)<10){
   try{this._moveTo=pointerWorld(this,p)}catch(e){}
  }
  this.joy={on:false,ax:0,ay:0};
 }
 _bindInput(){
  this.joy={on:false,ax:0,ay:0};
  if(!this._extraPointer){this.input.addPointer(2);this._extraPointer=true}
  if(this._onJoyDown){
   this.input.off('pointerdown',this._onJoyDown);
   this.input.off('pointermove',this._onJoyMove);
   this.input.off('pointerup',this._onJoyUp);
   if(this.input.off){this.input.off('pointerupoutside',this._onJoyUp);this.input.off('pointercancel',this._onJoyUp)}
  }
  this._onJoyDown=p=>{
   if(typeof Game!=='undefined'&&Game.ui&&Game.ui.blocked&&Game.ui.blocked(true)&&document.getElementById('result')&&!document.getElementById('result').classList.contains('hidden'))return;
   if(typeof Game!=='undefined'&&Game.onCanvas&&!Game.onCanvas(p))return;
   this.joy={on:true,sx:p.x,sy:p.y,id:p.id,ax:0,ay:0};
   this._moveTo=null;
  };
  this._onJoyMove=p=>{
   if(!this.joy.on||p.id!==this.joy.id)return;
   const dx=p.x-this.joy.sx,dy=p.y-this.joy.sy,l=Math.hypot(dx,dy);
   if(l>8){this.joy.ax=dx/Math.max(l,1);this.joy.ay=dy/Math.max(l,1);this.joy.on=true}
  };
  this._onJoyUp=p=>this._endJoy(p);
  this.input.on('pointerdown',this._onJoyDown);
  this.input.on('pointermove',this._onJoyMove);
  this.input.on('pointerup',this._onJoyUp);
  this.input.on('pointerupoutside',this._onJoyUp);
  this.input.on('pointercancel',this._onJoyUp);
  if(this.input.keyboard&&!this.keys){
   this.keys=this.input.keyboard.addKeys('W,A,S,D,J,K,UP,DOWN,LEFT,RIGHT,SHIFT');
   // do not capture Space/E/Enter
  }
 }
_keysAxis(){
  const k=this.keys;if(!k)return {ax:0,ay:0};
  let ax=0,ay=0;
  if(k.A.isDown||k.LEFT.isDown)ax-=1;
  if(k.D.isDown||k.RIGHT.isDown)ax+=1;
  if(k.W.isDown||k.UP.isDown)ay-=1;
  if(k.S.isDown||k.DOWN.isDown)ay+=1;
  return {ax,ay};
 }
 _just(key){return key&&Phaser.Input.Keyboard.JustDown(key)}
 gatherInput(){
  const axis=this._keysAxis();
  let ax=axis.ax,ay=axis.ay;
  if(this.joy.on){ax=this.joy.ax;ay=this.joy.ay}
  else if(this._moveTo&&this.state){
   const dx=this._moveTo.x-this.state.player.x,dy=this._moveTo.y-this.state.player.y,l=Math.hypot(dx,dy);
   if(l<6)this._moveTo=null;
   else{ax=dx/l;ay=dy/l}
  }
  const jDown=this.keys&&this.keys.J&&this.keys.J.isDown;
  const attack=this._atkEdge||this._atkHeld||this._just(this.keys&&this.keys.J);
  const attackHold=!!(this._atkHeld||jDown);
  const dodge=this._dodgeEdge||this._just(this.keys&&this.keys.K)||this._just(this.keys&&this.keys.SHIFT);
  this._atkEdge=false;this._dodgeEdge=false;
  return {ax,ay,attack,attackHold,dodge};
 }
 _openUi(){
  const reduced=this._reduced();
  if(typeof Game!=='undefined'&&Game.ui){
   const mg=document.getElementById('mg');if(mg)mg.classList.add('trail-mg');
   Game.ui.mgOpen('下山 · 林下小径',this._info(),this._btns());
   Game.ui.onMgBtn=id=>this.onBtn(id);
   this._bindHold();
  }
  this._drawPad();
  this.reduced=reduced;
 }
 _btns(){
  const s=this.state||{};
  if(s.phase==='left')return [];
  const ended=s.phase==='victory'||s.phase==='defeat';
  let buttons;
  if(ended)buttons=[{id:'retry',label:s.phase==='victory'?'再走一遭':'再试一次'},{id:'leave',label:'回到岔路口',ghost:true}];
  else if(s.phase==='prep')buttons=[
   {id:'start',label:'开始探险',className:'trailAtk'},
   {id:'kit',label:'行装',ghost:true}
  ];
  else if(s.paused)buttons=[
   {id:'resume',label:'继续探路',className:'trailAtk'},
   {id:'kit',label:'行装',ghost:true}
  ];
  else buttons=[
   {id:'atk',label:'挥杖',className:'trailAtk'},
   {id:'dodge',label:'闪避',className:'trailDodge'},
   {id:'food',label:'干粮 ×'+(s.rations||0),ghost:true},
   {id:'kit',label:'行装',ghost:true}
  ];
  if(Trail.bookPending()||this._bookSaved)buttons.push({id:'save-book',label:Trail.bookPending()?'重试保存':Trail.BOOK_SAVED,ghost:true});
  return buttons;
 }
 _info(){
  const info=this._combatInfo();
  return Trail.bookPending()?info+' '+Trail.BOOK_PENDING:info;
 }
 _combatInfo(){
  const s=this.state;if(!s)return '';
  if(this._note)return this._note;
  if(s.phase==='defeat')return '先歇一歇，没有扣除纪念，可以立刻再走一遭。';
  if(s.phase==='victory'){
   const grant=s.winGrant||{};
   if(grant.official===false)return '山径走通了。试玩记录未写入正式纪念。';
   if(!grant.granted&&!grant.already)return '山径走通了。首通摆件未能保存，可以再走一遭。';
   return '山径走通了。岭影风铃会在小屋等你。';
  }
  if(s.phase==='prep')return '先看一眼操作与行装。点「开始探险」后，路上的生灵才会靠近。WASD 或点地移动，J 或「挥杖」普攻（可按住连挥），K / Shift 或「闪避」。出现预警带时先让到带外。失败不扣纪念。';
  if(s.paused)return '先停在这里。合上行装、行囊或地图后，点「继续探路」再走。关闭期间不会积算伤害。';
  const names={mist:'雾团兽',frog:'岩背蛙',boss:'苔石巨兽'};
  const e=s.enemies[0];
  const g=waveGuide(s);
  if(g.hint)return '体力 '+s.player.hp+'/'+s.player.maxHp+' · '+g.hint+' J 挥杖，K 闪避。';
  return '体力 '+s.player.hp+'/'+s.player.maxHp+' · 干粮 '+(s.rations||0)+' · '+(e?names[e.kind]:'前行')+'。J 挥杖，K 闪避。';
 }
 _drawPad(){
  if(this.pad)this.pad.destroy();
  this.pad=this.add.graphics().setDepth(90).setScrollFactor(0);
 }
 onBtn(id){
  if(id==='atk')this._atkEdge=true;
  else if(id==='dodge')this._dodgeEdge=true;
  else if(id==='food'){const r=Trail.useRation(this.state);this._note=(r&&!r.ok&&r.reason==='full')?'体力已满，干粮先留着。':'';this._refreshUi()}
  else if(id==='kit')this._toggleKit();
  else if(id==='start'){Trail.begin(this.state);this._refreshUi()}
  else if(id==='resume'){Trail.applyCommand(this.state,{type:'resume'});this._refreshUi()}
  else if(id==='save-book'&&Trail.bookPending()){
   this._bookSaved=Trail.saveBook();
   this._refreshUi();
  }
  else if(id==='retry')this._retry();
  else if(id==='leave'){this._tear();if(typeof Game!=='undefined'&&Game.endMinigame)Game.endMinigame()}
  else if(id&&id.indexOf('w:')===0){Trail.setLoadout(storeRef(),{weapon:id.slice(2)});this._applyKit()}
  else if(id&&id.indexOf('a:')===0){Trail.setLoadout(storeRef(),{armor:id.slice(2)});this._applyKit()}
  else if(id&&id.indexOf('s:')===0){Trail.setLoadout(storeRef(),{shoes:id.slice(2)});this._applyKit()}
 }
 _showKit(){
  this._kit=true;
  Trail.applyCommand(this.state,{type:'overlay',id:'kit',open:true});
  if(typeof Game==='undefined'||!Game.ui)return;
  const eq=this.state.eq||readLoadout();
  const list=[
   ...Object.values(WEAPONS).map(w=>({id:'w:'+w.id,label:w.name,ghost:true,on:eq.weapon===w.id})),
   ...Object.values(ARMORS).map(a=>({id:'a:'+a.id,label:a.name,ghost:true,on:eq.armor===a.id})),
   ...Object.values(SHOES).map(s=>({id:'s:'+s.id,label:s.name,ghost:true,on:eq.shoes===s.id})),
   {id:'kit',label:'关闭行装'}
  ];
  Game.ui.mgBtns(list);
  const prep=this.state&&this.state.phase==='prep';
  Game.ui.mgInfo(prep
   ?'行装只在林下小径生效，没有升级、耐久或随机词条。点一项会留下高亮，面板保持打开；用关闭按钮收起后，再点「开始探险」。'
   :'战斗已暂停。行装只在林下小径生效，没有升级、耐久或随机词条。点一项会留下高亮，面板保持打开；要用关闭按钮收起，收起后仍需点「继续探路」才会回到战斗。关闭期间不会积算伤害。');
 }
 _toggleKit(){
  if(this._kit){
   this._kit=false;
   Trail.applyCommand(this.state,{type:'overlay',id:'kit',open:false});
   if(typeof Game==='undefined'||!Game.ui)return;
   Game.ui.mgBtns(this._btns());Game.ui.mgInfo(this._info());this._bindHold();
   return;
  }
  this._showKit();
 }
 _applyKit(){
  const eq=readLoadout();
  this.state.eq=eq;applyLoadout(this.state.player,eq);
  if(this._kit)this._showKit();
  else this._refreshUi();
 }
 _refreshUi(){
  if(typeof Game==='undefined'||!Game.ui)return;
  const ended=this._ended||(this.state&&(this.state.phase==='victory'||this.state.phase==='defeat'||this.state.phase==='left'));
  if(this._kit&&!ended){this._showKit();return}
  Game.ui.mgInfo(this._info());
  Game.ui.mgBtns(this._btns());this._bindHold();
 }
 _retry(){
  if(typeof Game!=='undefined'&&Game.ui&&Game.ui.closeResult)Game.ui.closeResult();
  this.state=Trail.create(0,{prep:true,dev:Trail.devEnabled()});
  this._ended=false;this._kit=false;this._atkHeld=false;this._evAt=0;this._note='';this._bookSaved=false;
  this._syncFoes(true);this._refreshUi();
 }
 _bindHold(){
  if(typeof document==='undefined')return;
  const row=document.getElementById('mgBtnRow');if(!row)return;
  const save=row.querySelector('[data-id="save-book"]');
  if(save)save.disabled=!Trail.bookPending();
  const atk=row.querySelector('[data-id="atk"]');
  if(atk&&atk._trailHoldBound!==this){
   atk._trailHoldBound=this;
   atk.addEventListener('pointerdown',ev=>{ev.preventDefault&&ev.preventDefault();this._atkHeld=true;this._atkEdge=true});
  }
  const dodge=row.querySelector('[data-id="dodge"]');
  if(dodge&&dodge._trailDodgeBound!==this){
   dodge._trailDodgeBound=this;
   dodge.addEventListener('pointerdown',ev=>{
    ev.preventDefault&&ev.preventDefault();
    this._dodgeEdge=true;
    dodge._skipClick=true;
   });
  }
 }
 _hookPause(){
  this._unhookPause();
  this._onVis=()=>{
   if(typeof document==='undefined'||!this.state||this._ended)return;
   Trail.applyCommand(this.state,{type:'overlay',id:'blur',open:!!document.hidden});
   this._refreshUi();
  };
  this._onBlur=()=>{
   if(typeof document!=='undefined'&&document.hidden)return;
   if(!this.state||this._ended)return;
   Trail.applyCommand(this.state,{type:'overlay',id:'blur',open:true});
   this._refreshUi();
  };
  this._onFocus=()=>{
   if(typeof document!=='undefined'&&document.hidden)return;
   if(!this.state||this._ended)return;
   Trail.applyCommand(this.state,{type:'overlay',id:'blur',open:false});
   this._refreshUi();
  };
  this._onAtkUp=()=>{this._atkHeld=false;this._endJoy&&this._endJoy()};
  if(typeof document!=='undefined')document.addEventListener('visibilitychange',this._onVis);
  if(typeof window!=='undefined'){
   window.addEventListener('blur',this._onBlur);
   window.addEventListener('focus',this._onFocus);
   window.addEventListener('pointerup',this._onAtkUp);
   window.addEventListener('pointercancel',this._onAtkUp);
  }
 }
 _unhookPause(){
  if(typeof document!=='undefined'&&this._onVis)document.removeEventListener('visibilitychange',this._onVis);
  if(typeof window!=='undefined'){
   if(this._onBlur)window.removeEventListener('blur',this._onBlur);
   if(this._onFocus)window.removeEventListener('focus',this._onFocus);
   if(this._onAtkUp){window.removeEventListener('pointerup',this._onAtkUp);window.removeEventListener('pointercancel',this._onAtkUp)}
  }
  this._onVis=null;this._onBlur=null;this._onFocus=null;this._onAtkUp=null;
 }
 _layerOpen(id){
  if(typeof document==='undefined')return false;
  const el=document.getElementById(id);
  return !!(el&&!el.classList.contains('hidden'));
 }
 _syncOverlays(){
  const bag=this._layerOpen('bag');
  if(bag&&!this._bagPaused){this._bagPaused=true;Trail.applyCommand(this.state,{type:'overlay',id:'bag',open:true});this._refreshUi()}
  else if(!bag&&this._bagPaused){this._bagPaused=false;Trail.applyCommand(this.state,{type:'overlay',id:'bag',open:false});this._refreshUi()}
  const map=this._layerOpen('map');
  if(map&&!this._mapPaused){this._mapPaused=true;Trail.applyCommand(this.state,{type:'overlay',id:'map',open:true})}
  else if(!map&&this._mapPaused){this._mapPaused=false;Trail.applyCommand(this.state,{type:'overlay',id:'map',open:false});this._refreshUi()}
 }
 _reduced(){
  try{return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}
 }
 _syncFoes(reset){
  if(reset){this.foes.clear(true,true);this._foeMap={}}
  this._foeMap=this._foeMap||{};
  const live=new Set();
  (this.state.enemies||[]).forEach((e,i)=>{
   live.add(e);
   let sp=this._foeMap[i];
   const key=e.kind==='boss'?'trail_boss':e.kind==='frog'?'trail_frog':'trail_mist';
   if(!sp||!sp.active){
    sp=this.add.sprite(e.x,e.y,key,0).setDepth(19);
    if(e.kind==='boss')sp.setOrigin(56/112,90/96);else sp.setOrigin(32/64,60/64);
    this.foes.add(sp);this._foeMap[i]=sp;
   }
   sp.setPosition(e.x,e.y);
   const anim=this._foeAnim(e);
   if(anim&&this.anims.exists(anim))sp.anims.play(anim,true);
  });
  Object.keys(this._foeMap).forEach(k=>{
   const sp=this._foeMap[k];
   if(sp&&!this.state.enemies[k]){sp.destroy();delete this._foeMap[k]}
  });
 }
 _foeAnim(e){
  const k=e.kind;
  if(e.state==='telegraph')return k==='boss'?(e.atk==='rocks'?'boss-tele-rocks':'boss-tele-sweep'):k+'-tele';
  if(e.state==='act')return k==='boss'?(e.atk==='rocks'?'boss-atk-rocks':'boss-atk-sweep'):k+'-atk';
  if(e.hurtT>0)return k+'-hurt';
  return k+'-idle';
 }
 _drawMarks(){
  const g=this.marks;g.clear();
  const reduced=this.reduced;
  this._drawGuide();
  for(const e of this.state.enemies){
   if(!e.shape||(e.state!=='telegraph'&&e.state!=='act'))continue;
   const warn=e.state==='telegraph';
   const col=warn?0xe9b36a:0xc45c4a,alpha=warn?0.28:0.4;
   g.lineStyle(2,col,reduced?0.5:0.9);g.fillStyle(col,reduced?0.12:alpha);
   if(e.atk==='smash'){g.strokeCircle(e.shape.x,e.shape.y,e.shape.r);g.fillCircle(e.shape.x,e.shape.y,e.shape.r)}
   else if(e.atk==='charge'){
    const pad=Trail.CHARGE_PAD||18;
    g.lineStyle(pad*2,col,reduced?0.16:(warn?0.34:0.48));
    g.lineBetween(e.shape.x1,e.shape.y1,e.shape.x2,e.shape.y2);
    g.lineStyle(6,col,reduced?0.4:0.9);
    g.lineBetween(e.shape.x1,e.shape.y1,e.shape.x2,e.shape.y2);
   }
   else if(e.atk==='sweep'){g.beginPath();g.moveTo(e.shape.x,e.shape.y);g.arc(e.shape.x,e.shape.y,e.shape.r,e.shape.from,e.shape.to,false);g.closePath();g.strokePath();g.fillPath()}
   else if(e.atk==='rocks'){(e.shape.rocks||[]).forEach(r=>{g.strokeCircle(r.x,r.y,r.r);g.fillCircle(r.x,r.y,r.r)})}
  }
 }

 _drawGuide(){
  if(!this.add||!this.state)return;
  if(!this._guideGx&&this.add.graphics)this._guideGx=this.add.graphics().setDepth(95).setScrollFactor(0);
  const g=this._guideGx;if(!g||!g.clear)return;
  g.clear();
  if(this._ended||!this.state||this.state.paused||this.state.phase!=='fight')return;
  const guide=waveGuide(this.state);
  if(!guide.far||!guide.dy&&!guide.dx)return;
  const vw=(this.scale&&this.scale.width)||480,vh=(this.scale&&this.scale.height)||300;
  const x=vw/2,y=vh-36;
  const ang=Math.atan2(guide.dy,guide.dx||0);
  g.fillStyle(0xe9b36a,0.9);g.lineStyle(2,0xfff3d6,0.9);
  const L=16;
  g.beginPath();
  g.moveTo(x+Math.cos(ang)*L,y+Math.sin(ang)*L);
  g.lineTo(x+Math.cos(ang+2.5)*10,y+Math.sin(ang+2.5)*10);
  g.lineTo(x+Math.cos(ang-2.5)*10,y+Math.sin(ang-2.5)*10);
  g.closePath();g.fillPath();g.strokePath();
 }
 _sfx(name){
  try{if(typeof Sfx!=='undefined'&&Sfx[name])Sfx[name]()}catch(e){}
 }
 _maybeEnd(){
  if(this._ended||!this.state)return;
  if(this.state.phase!=='victory'&&this.state.phase!=='defeat')return;
  this._ended=true;
  const ok=this.state.phase==='victory';
  if(typeof Game!=='undefined'&&Game.ui&&Game.ui.result){
   const book=Trail.readBook(storeRef());
   const grant=this.state.winGrant||{};
   const first=!!grant.granted&&!grant.already;
   const got=ok?[
    '山行册：雾团兽 '+(book.mist&&book.mist.n||0)+'、岩背蛙 '+(book.frog&&book.frog.n||0)+'、苔石巨兽 '+(book.boss&&book.boss.n||0),
    first?'小屋摆件「岭影风铃」已就绪（首次获得，不会重复）':
     grant.official===false?'试玩记录未写入正式纪念':
     grant.already?'小屋摆件「岭影风铃」此前已收录':'首通摆件未能保存，可以再走一遭'
   ]:[];
   const extra=Trail.bookPending()?Trail.BOOK_PENDING+'。关闭结果后可重试保存。':'可以再走一次，或点结束活动回到山脚。';
   Game.ui.result({ok,title:ok?'走通了林下小径':'先回到岔路口歇一歇',why:ok?'预警后的冲撞、跳砸、横扫和落石都走过去了。':'没有扣除已有纪念，体力会在再进时回满，干粮也会重新带上。',got,leave:false,extra});
  }
  this._refreshUi();
 }
 _tear(){
  this._unhookPause();
  this._endJoy&&this._endJoy();
  if(this.input&&this.input.keyboard){
   if(this.keys&&this.input.keyboard.removeAllKeys)this.input.keyboard.removeAllKeys(true);
   if(this.input.keyboard.clearCaptures)this.input.keyboard.clearCaptures();
  }
  this.keys=null;
  Trail.cleanup(this.state);
  if(this.state&&(this.state.phase==='fight'||this.state.phase==='prep'))Trail.exit(this.state);
  if(typeof Game!=='undefined'&&Game.ui)Game.ui.onMgBtn=null;
  const mg=typeof document!=='undefined'&&document.getElementById('mg');if(mg)mg.classList.remove('trail-mg');
 }
 _freshEvents(){
  const ev=this.state.events||[];
  const from=this._evAt||0;
  this._evAt=ev.length;
  return ev.slice(from);
 }
 _onHitFx(){
  this._sfx('ui');
  (this.foes&&this.foes.getChildren?this.foes.getChildren():[]).forEach(sp=>{
   if(!sp||!sp.setTint)return;
   sp.setTint(0xffe6a8);
   this.time&&this.time.delayedCall&&this.time.delayedCall(120,()=>{if(sp.active)sp.clearTint()});
  });
  if(this.hero){this.hero.setTint(0xffffff);this.time&&this.time.delayedCall&&this.time.delayedCall(80,()=>{if(this.hero&&this.hero.active)this.hero.clearTint()})}
 }
 _onHurtFx(){
  if(this.reduced||!this._flash)return;
  this._flash.setAlpha(0.35);this.tweens.add({targets:this._flash,alpha:0,duration:180});
 }
 update(_,dt){
  if(!this.state||this._ended){if(this._ended)return;return}
  this._syncOverlays();
  const cap=Math.min(48,dt||16);
  if(!this.state.paused)Trail.step(this.state,cap,this.gatherInput());
  const ev=this._freshEvents();
  if(ev.includes('swing'))this._sfx('ui');
  if(ev.includes('hit'))this._onHitFx();
  if(ev.includes('hurt')||ev.includes('defeat'))this._onHurtFx();
  if(ev.includes('wave')||ev.includes('victory'))this._bookSaved=false;
  if(ev.includes('wave'))this._syncFoes(true);
  if(ev.includes('defeat')||ev.includes('victory'))this._maybeEnd();
  const p=this.state.player;
  if(this.hero)this.hero.setPosition(p.x,p.y);
  if(this.hero&&this.anims.exists(this._walkPrefix+p.facing))this.hero.anims.play(this._walkPrefix+p.facing,true);
  this._syncFoes(false);this._drawMarks();
  if(ev.includes('hit')||ev.includes('hurt')||ev.includes('begin')||ev.includes('wave')||this._uiAt!==Math.floor((this.state.time||0)/250)){
   this._uiAt=Math.floor((this.state.time||0)/250);this._refreshUi();
  }
 }
}

window.Trail=Trail;
window.TrailScene=TrailScene;
})();
