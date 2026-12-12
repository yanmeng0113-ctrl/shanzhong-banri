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
/* 固定的窗景、木作和地板只绘制一次。摆件仍以 16×10 格独立保存。 */
function hutBackdrop(scene){
 const key='hut_lattice';
 if(!scene.textures.exists(key)){
  const tex=scene.textures.createCanvas(key,320,300),c=tex.context;
  c.imageSmoothingEnabled=false;
  let seed=579;
  const rnd=n=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*n);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const shade=(x,y,w,h,a,b)=>{const g=c.createLinearGradient(x,y,x,y+h);g.addColorStop(0,a);g.addColorStop(1,b);rect(x,y,w,h,g)};
  const wood=(x,y,w,h)=>{
   rect(x,y,w,h,'#311e17');rect(x+1,y+1,w-2,h-2,'#67412c');rect(x+2,y+1,w-4,1,'#bf8650');
   if(w<h)rect(x+2,y+2,1,h-4,'#976540');else rect(x+1,y+h-3,w-2,1,'#4b2e22');
  };
  rect(0,0,320,300,'#30221c');shade(7,5,306,88,'#83644c','#eed9ad');
  for(let i=0;i<1400;i++)rect(rnd(320),rnd(94),1+rnd(3),1,'#59381c0e');
  // 月洞窗。远山点阵沿圆弧裁切，避免把抗锯齿边缘带进像素场景。
  for(let x=-38;x<=38;x++){
   const h=Math.floor(Math.sqrt(38*38-x*x));rect(160+x,49-h,1,2*h+1,'#482c1c');
   if(Math.abs(x)>34)continue;
   const d=Math.floor(Math.sqrt(34*34-x*x));rect(160+x,49-d,1,2*d+1,'#f6e2b3');
   for(let j=0;j<3;j++){
    const top=Math.max(-d,Math.round(-7+11*j+7*Math.cos(x/9+j*1.9)+2*Math.sin(x/3+j)+rnd(3)));
    if(top<d)rect(160+x,49+top,1,d-top+1,['#c6c8ab','#92aa95','#58796b'][j]);
   }
  }
  rect(161,25,7,9,'#da7652');rect(160,26,9,7,'#da7652');
  for(const x of [137,181])rect(x,24,2,51,'#513b2b');
  for(const x of [127,177])for(const y of [37,59])rect(x,y,16,2,'#513b2b');
  wood(0,0,320,10);wood(0,87,320,12);
  for(const x of [4,104,206,306])wood(x,8,10,85);
  for(const x of [21,223]){
   wood(x,17,76,63);shade(x+4,21,68,55,'#b5cbb4','#f4dfa8');
   for(let j=0;j<9;j++)rect(x+5+j*8,21,2,55,'#5c3e2a');
   for(const y of [27,36,59,68])rect(x+4,y,68,2,'#5c3e2a');
   for(let j=0;j<4;j++)for(const y of [23,64])rect(x+9+j*16,y,10,10,'#5c3e2a');
   for(let j=0;j<4;j++)for(const y of [25,66])rect(x+11+j*16,y,6,6,'#e5cb95');
  }
  for(const x of [37,283]){
   rect(x-1,9,2,15,'#522a1a');rect(x-5,20,10,27,'#693421');
   rect(x-7,23,14,19,'#c76939');rect(x-5,23,10,17,'#e99e4e');rect(x-2,23,5,17,'#ffe19a');
   for(let y=25;y<42;y+=4)rect(x-7,y,14,1,'#89433266');
   rect(x-1,47,2,6,'#98412b');rect(x-2,50,4,5,'#bb5132');
  }
  for(let j=0;j<10;j++){
   const y=104+j*18;rect(16,y,288,17,['#8d5c3d','#946344','#855539','#996847'][rnd(4)]);
   rect(16,y,288,1,'#bd8d5e');rect(16,y+16,288,1,'#603c2a');
   for(let i=0;i<70;i++)rect(16+rnd(270),y+1+rnd(14),1+rnd(18),1,i%2?'#401b141c':'#f7ce8117');
   for(let x=16+18*(j%3+1);x<304;x+=90){rect(x,y,1,17,'#513423');rect(x+1,y,1,17,'#be8b5e')}
  }
  for(let y=0;y<130;y++)for(const x of [26,226])for(let j=0;j<7;j++){
   const p=x+j*9+Math.floor(y*.29);
   if(p<297&&y%47>4)rect(p,104+y,7,1,'#ffdf851f');
  }
  shade(16,104,288,32,'#1c150da6','#1c150d00');shade(16,244,288,40,'#120c0900','#120c0955');
  wood(0,96,16,192);wood(304,96,16,192);wood(0,284,320,16);wood(10,96,300,8);
  // 室内陈设使用已加载的公用道具，无额外网络请求。
  for(const [id,x,y] of [['spr_fern_pot',61,64],['spr_xianglu',238,55]])if(scene.textures.exists(id))c.drawImage(scene.textures.get(id).getSourceImage(),x,y);
  tex.refresh();
 }
 return scene.add.image(0,0,key).setOrigin(0).setDepth(-1);
}
class HutScene extends Phaser.Scene{
 constructor(){super('Hut')}
 create(){
  if(!Hut.canEnter()){Game.ui.toast('再登录 '+Math.max(0,3-Number(Robe.days||0))+' 天可以整理自己的小屋');if(Game.mg==='hut'){
   // Phaser 会在 create 返回后设为 RUNNING；等其完成再停止，避免覆盖关闭状态。
   Promise.resolve().then(()=>{if(Game.mg==='hut')Game.endMinigame();else this.scene.stop()});
  }else{this.scene.stop();const scenes=Game.game.scene;if(!Game.mg&&scenes.isSleeping('World')){Game.ui.mgClose();scenes.wake('World')}}return}
  this.backdrop=null;this.selected=null;this.page=0;this.drag=null;this.room=this.add.graphics();this.labels=[];
  this.fit();this.scale.on('resize',this.fit,this);
  this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);if(window.__hut===this)delete window.__hut});
  Game.ui.mgOpen('我的小屋','',[]);Game.ui.onMgBtn=id=>this.onButton(id);
  this.input.on('pointerdown',p=>this.down(p));this.input.on('pointerup',p=>this.up(p));
  this.input.on('pointerupoutside',()=>{this.drag=null});
  this.intro=Hut.seen();this.showIntro=this.intro.ok&&this.intro.value!==true;
  this.refresh();window.__hut=this;
 }
 fit(){
  const w=this.scale.width,h=this.scale.height,wide=window.matchMedia?.('(max-height:500px) and (min-aspect-ratio:3/2)')?.matches;
  const z=Math.max(.1,Math.min(w/320,(h-(wide?86:185))/300));
  this.cameras.main.setZoom(z);this.cameras.main.centerOn(160,150-(wide?38:28)/z)
 }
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
  if(!this.backdrop)this.backdrop=hutBackdrop(this);
  if(this.selected){g.lineStyle(1,0xffe3a7,.55);
   for(let x=0;x<=16;x++)g.lineBetween(16+x*18,104,16+x*18,284);
   for(let y=0;y<=10;y++)g.lineBetween(16,104+y*18,304,104+y*18)}
  const colors={fish:0x739d96,copy:0xe9dfbf,star:0x6f7da2,sweep:0xd8aa55,slip:0xf7eedb,tea_mint:0x98b880,tea_ju:0xdcc875,tea_jyh:0xbec780,sachet_ai:0xc78d80,sachet_mix:0xb38cad,trail_bell:0x8aa070};
  for(const [id,p] of Object.entries(placements)){const x=25+p.x*18,y=113+p.y*18;g.fillStyle(colors[id]);g.fillRoundedRect(x-6,y-6,12,12,3);g.lineStyle(1,id===this.selected?0x40332a:0x846e52);g.strokeRoundedRect(x-6,y-6,12,12,3);
   const mark={fish:'鱼',copy:'卷',star:'★',sweep:'叶',slip:'签',tea_mint:'茶',tea_ju:'茶',tea_jyh:'茶',sachet_ai:'囊',sachet_mix:'囊',trail_bell:'铃'}[id];this.labels.push(this.add.text(x,y,mark,{fontFamily:'sans-serif',fontSize:'10px',color:'#281d14',resolution:3}).setOrigin(.5))}
 }
}
window.HutScene=HutScene;
})();
