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
const Hut={items:ITEMS,cols,rows,reservedGoods,freeGoods,canEnter:()=>Number(Robe.days)>=3,available,read,
 seen:()=>readKey('hut_seen',false),
 markSeen(){const r=this.seen();return r.ok&&(r.value===true||Store.set('hut_seen',true))},
 place:(id,x,y)=>change(id,x,y,false),remove:id=>change(id,0,0,true)};
window.Hut=Hut;
class HutScene extends Phaser.Scene{
 constructor(){super('Hut')}
 create(){
  if(!Hut.canEnter()){Game.ui.toast('再登录 '+Math.max(0,3-Number(Robe.days||0))+' 天可以整理自己的小屋');if(Game.mg==='hut'){
   // Phaser 会在 create 返回后设为 RUNNING；等其完成再停止，避免覆盖关闭状态。
   Promise.resolve().then(()=>{if(Game.mg==='hut')Game.endMinigame();else this.scene.stop()});
  }else{this.scene.stop();const scenes=Game.game.scene;if(!Game.mg&&scenes.isSleeping('World')){Game.ui.mgClose();scenes.wake('World')}}return}
  this.selected=null;this.page=0;this.drag=null;this.room=this.add.graphics();this.labels=[];
  this.fit();this.scale.on('resize',this.fit,this);
  this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);if(window.__hut===this)delete window.__hut});
  Game.ui.mgOpen('我的小屋','',[]);Game.ui.onMgBtn=id=>this.onButton(id);
  this.input.on('pointerdown',p=>this.down(p));this.input.on('pointerup',p=>this.up(p));
  this.input.on('pointerupoutside',()=>{this.drag=null});
  this.intro=Hut.seen();this.showIntro=this.intro.ok&&this.intro.value!==true;
  this.refresh();window.__hut=this;
 }
 fit(){const w=this.scale.width,h=this.scale.height,z=Math.max(.1,Math.min(w/320,(h-185)/300));this.cameras.main.setZoom(z);this.cameras.main.centerOn(160,150-28/z)}
 refresh(){
  const r=Hut.read();this.draw(r.ok?r.value.placements:{});
  if(!r.ok){Game.ui.mgInfo('小屋存档暂时无法读取，请检查浏览器存储。');Game.ui.mgBtns([]);return}
  if(!this.intro.ok){Game.ui.mgInfo('暂时无法读取小屋记录，请检查浏览器存储。');Game.ui.mgBtns([]);return}
  if(this.showIntro){Game.ui.mgInfo('山路走了几日，这里留给你慢慢布置。');Game.ui.mgBtns([{id:'welcome',label:'进去看看'},{id:'skip',label:'跳过',ghost:true}]);return}
  const ids=Hut.available();Game.ui.mgInfo(this.selected?'已选「'+Hut.items[this.selected]+'」：点空格摆放，也可以拖动已摆放的纪念。':ids.length?'选一件纪念，再点格子摆放；点摆件可移动或收回。':'还没有纪念摆件，完成钓鱼、抄写等活动后再来看看。');
  const pages=Math.max(1,Math.ceil(ids.length/2));this.page%=pages;
  const buttons=ids.slice(this.page*2,this.page*2+2).map(id=>({id:'item:'+id,label:Hut.items[id]+(GOODS.includes(id)?' · 可用'+(Hut.freeGoods(id)??'—'):''),ghost:true,on:this.selected===id}));
  if(pages>1)buttons.push({id:'next',label:'换一组 '+(this.page+1)+'/'+pages,ghost:true});
  if(this.selected&&r.value.placements[this.selected])buttons.push({id:'remove',label:'收回',ghost:true});
  Game.ui.mgBtns(buttons);
 }
 onButton(id){if(this.showIntro){if(id==='welcome'||id==='skip'){if(!Hut.markSeen()){Game.ui.toast('小屋记录保存失败，请检查浏览器存储');return}this.showIntro=false;this.refresh()}return}
  if(id==='next'){this.page++;this.refresh()}
  else if(id.startsWith('item:')){this.selected=id.slice(5);this.refresh()}
  else if(id==='remove'&&this.selected){const result=Hut.remove(this.selected);if(!result.ok)Game.ui.toast(result.reason);this.refresh()}}
 cell(p){if(!Game.onCanvas(p))return null;const q=Game.pointerWorld(this,p),x=Math.floor((q.x-16)/18),y=Math.floor((q.y-104)/18);return x>=0&&x<16&&y>=0&&y<10?{x,y}:null}
 at(cell){const r=Hut.read();if(!r.ok||!cell)return null;return Object.keys(r.value.placements).find(id=>{const p=r.value.placements[id];return p.x===cell.x&&p.y===cell.y})||null}
 down(p){if(this.showIntro||Game.ui.blocked(true))return;const cell=this.cell(p);if(!cell)return;const id=this.at(cell);this.drag={id,start:cell,pointer:p.id};if(id){this.selected=id;this.refresh()}}
 up(p){if(!this.drag||this.drag.pointer!==p.id)return;const drag=this.drag;this.drag=null;const cell=this.cell(p);if(!cell){if(drag.id)Game.ui.toast('请放在小屋格子里');return}
  const moved=cell.x!==drag.start.x||cell.y!==drag.start.y;if(drag.id&&!moved)return;
  const id=drag.id||this.selected;if(!id)return;const result=Hut.place(id,cell.x,cell.y);if(!result.ok)Game.ui.toast(result.reason);this.refresh()}
 draw(placements){const g=this.room;g.clear();this.labels.forEach(t=>t.destroy());this.labels=[];
  g.fillStyle(0xe6d5b5);g.fillRect(0,0,320,300);g.fillStyle(0xf3e9d4);g.fillRect(8,8,304,85);
  g.lineStyle(5,0x886446);g.strokeRect(8,8,304,284);g.lineBetween(8,91,312,91);
  g.fillStyle(0x9c7451);g.fillRect(22,18,65,63);g.fillStyle(0xcbe1d8);g.fillRect(27,23,55,53);g.lineStyle(3,0x9c7451);g.lineBetween(54,23,54,76);g.lineBetween(27,49,82,49);
  g.fillStyle(0xc2a47e);g.fillRect(16,104,288,180);
  for(let y=0;y<10;y++)for(let x=0;x<16;x++){g.lineStyle(1,0xa78b6d,.55);g.strokeRect(16+x*18,104+y*18,18,18)}
  const colors={fish:0x739d96,copy:0xe9dfbf,star:0x6f7da2,sweep:0xd8aa55,slip:0xf7eedb,tea_mint:0x98b880,tea_ju:0xdcc875,tea_jyh:0xbec780,sachet_ai:0xc78d80,sachet_mix:0xb38cad,trail_bell:0x8aa070};
  for(const [id,p] of Object.entries(placements)){const x=25+p.x*18,y=113+p.y*18;g.fillStyle(colors[id]);g.fillRoundedRect(x-6,y-6,12,12,3);g.lineStyle(1,id===this.selected?0x40332a:0x846e52);g.strokeRoundedRect(x-6,y-6,12,12,3);
   const mark={fish:'鱼',copy:'卷',star:'★',sweep:'叶',slip:'签',tea_mint:'茶',tea_ju:'茶',tea_jyh:'茶',sachet_ai:'囊',sachet_mix:'囊',trail_bell:'铃'}[id];this.labels.push(this.add.text(x,y,mark,{fontFamily:'sans-serif',fontSize:'9px',color:'#443d32'}).setOrigin(.5))}
 }
}
window.HutScene=HutScene;
})();
