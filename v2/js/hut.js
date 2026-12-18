// 小屋：纪念摆件取自已有记录，布局只写入独立的 hut_layout。
(function(){
const ITEMS={fish:'鱼图鉴纪念',copy:'抄写纪念卷',star:'观星纪念',sweep:'扫叶纪念',slip:'纸签纪念',tea_mint:'薄荷茶',tea_ju:'菊花茶',tea_jyh:'金银花茶',sachet_ai:'艾草香囊',sachet_mix:'四味香囊',trail_bell:'岭影风铃'};
const GOODS=['tea_mint','tea_ju','tea_jyh','sachet_ai','sachet_mix'];
const keys=Object.keys(ITEMS),cols=16,rows=10;
function readKey(key, fallback){const r=Store.read(key);return r.ok?{ok:true,value:r.found?r.value:fallback}:{ok:false}}
function stock(id){const r=readKey('inv',{herbs:{},goods:{}});if(!r.ok||!r.value||typeof r.value!=='object'||!r.value.goods||typeof r.value.goods!=='object')return null;const n=r.value.goods[id]||0;return Number.isInteger(n)&&n>=0?n:null}
function reservedGoods(id){if(!GOODS.includes(id))return 0;const r=read();return r.ok?(r.value.placements[id]?1:0):null}
function freeGoods(id){const reserved=reservedGoods(id),n=stock(id);return reserved===null||n===null||n<reserved?null:n-reserved}
function available(){
 const fish=Store.get('fishbook',{}),stars=Store.get('stars',[]),slips=Store.get('slipbook',[]);
 return keys.filter(id=>id==='trail_bell'?Store.get('trail_win',false)===true:GOODS.includes(id)?stock(id)>0:id==='fish'?fish&&typeof fish==='object'&&Object.values(fish).some(v=>v&&Number(v.n)>0):
  id==='copy'?(Number(Store.get('copied',0))>0||Number(Store.get('qin_copied',0))>0):
  id==='star'?Array.isArray(stars)&&stars.length>0:id==='sweep'?Number(Store.get('sweep_clean',0))>0:
  Array.isArray(slips)&&slips.length>0);
}
const TRAIL_LAYOUT='hut_layout_trail';
function splitPlacements(placements){
 const core={},trail={};
 for(const [id,p] of Object.entries(placements||{})){if(id==='trail_bell')trail[id]=p;else core[id]=p}
 return {core,trail};
}
function migrateTrailBell(placements){
 const next={...placements};
 const trailR=readKey(TRAIL_LAYOUT,{v:1,placements:{}});
 if(!trailR.ok||trailR.value?.v!==1||!trailR.value.placements||typeof trailR.value.placements!=='object'||Array.isArray(trailR.value.placements))return {ok:false};
 const trailPl={...trailR.value.placements};
 if(!next.trail_bell)return {ok:true,placements:next,trailPl,wrote:false};
 trailPl.trail_bell=next.trail_bell;
 delete next.trail_bell;
 // 先复制到新位置。若第二步失败，下次读取仍可用旧记录重试。
 if(!Store.set(TRAIL_LAYOUT,{v:1,placements:trailPl}))return {ok:false};
 if(!Store.set('hut_layout',{v:1,placements:next}))return {ok:false};
 return {ok:true,placements:next,trailPl,wrote:true};
}
function read(){const r=readKey('hut_layout',{v:1,placements:{}});if(!r.ok)return {ok:false};
 const s=r.value;if(!s||s.v!==1||!s.placements||typeof s.placements!=='object'||Array.isArray(s.placements))return {ok:false};
 const mig=migrateTrailBell(s.placements);
 if(!mig.ok)return {ok:false};
 const placements={...mig.placements};
 if(mig.trailPl&&mig.trailPl.trail_bell)placements.trail_bell=mig.trailPl.trail_bell;
 const cells=new Set();for(const [id,p] of Object.entries(placements)){
  if(!keys.includes(id)||!p||!Number.isInteger(p.x)||!Number.isInteger(p.y)||p.x<0||p.x>=cols||p.y<0||p.y>=rows)return {ok:false};
  const cell=p.x+','+p.y;if(cells.has(cell))return {ok:false};cells.add(cell);
 }return {ok:true,value:{v:1,placements}};
}
function change(id,x,y,remove){const r=read();if(!r.ok)return {ok:false,reason:'小屋存档暂时无法读取，请检查浏览器存储'};
 if(!keys.includes(id)||(!remove&&!available().includes(id)))return {ok:false,reason:'还没有这件纪念摆件'};
 const placements={...r.value.placements};
 if(remove){if(!placements[id])return {ok:false,reason:'这件摆件已经收好'};delete placements[id]}
 else{if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=cols||y<0||y>=rows)return {ok:false,reason:'请放在小屋格子里'};
  if(Object.entries(placements).some(([k,p])=>k!==id&&p.x===x&&p.y===y))return {ok:false,reason:'这个格子已经有摆件了'};
  placements[id]={x,y};}
 const parts=splitPlacements(placements);
 if(id==='trail_bell'){
  if(!Store.set(TRAIL_LAYOUT,{v:1,placements:parts.trail}))return {ok:false,reason:'保存没有成功，请检查浏览器存储'};
 }else{
  if(!Store.set('hut_layout',{v:1,placements:parts.core}))return {ok:false,reason:'保存没有成功，请检查浏览器存储'};
 }
 return {ok:true};
}
const Hut={items:ITEMS,cols,rows,reservedGoods,freeGoods,isGood:id=>GOODS.includes(id),canEnter:()=>Number(Robe.days)>=3,available,read,
 seen:()=>readKey('hut_seen',false),
 markSeen(){const r=this.seen();return r.ok&&(r.value===true||Store.set('hut_seen',true))},
 place:(id,x,y)=>change(id,x,y,false),remove:id=>change(id,0,0,true)};
window.Hut=Hut;
})();
