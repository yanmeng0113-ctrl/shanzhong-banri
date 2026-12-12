// 私人田：与药圃隔离存档，沿用相同的生长日期与点击坐标。
(function(){
const beds=[[26,82,104,132],[121,82,199,132],[216,82,294,132],[26,168,104,218],[121,168,199,218],[216,168,294,218]];
const tx=Farm.fieldTransactions({read:k=>Store.read(k),write:(k,v)=>Store.set(k,v),validHerb:id=>Object.prototype.hasOwnProperty.call(Dao.HERBS,id),id:()=>globalThis.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)});
const Field={beds,canEnter:()=>Farm.unlocked(Robe.days,7),recover:()=>tx.recover(),
 read(){const r=Store.read('field_plots');if(!r.ok)return {ok:false};const value=r.found?r.value:Array(6).fill(null);return tx.validPlots(value)?{ok:true,value}:{ok:false}},
 seen(){const r=Store.read('field_seen');return r.ok&&(!r.found||typeof r.value==='boolean')?{ok:true,value:r.found?r.value:false}:{ok:false}},
 markSeen(){const r=this.seen();return r.ok&&(r.value||Store.set('field_seen',true))}};
window.Field=Field;
function reportHarvest(herb,recovered,growthToastScope){Game.ui.clearToast(growthToastScope);Game.renderBag&&Game.renderBag();Game.ui.result({ok:true,why:(recovered?'已恢复收获：':'收获了')+Dao.HERBS[herb].name,got:['药材 +2，已放入山中记','可以拿去丹房']})}
/* 田埂与院墙为静态纹理，种植逻辑及地块命中区仍使用 beds。 */
function gardenBackdrop(scene){
 const key='field_garden';
 if(!scene.textures.exists(key)){
  const tex=scene.textures.createCanvas(key,320,300),c=tex.context;
  c.imageSmoothingEnabled=false;
  let seed=42;
  const rnd=n=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*n);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const spr=(id,x,y,w,h)=>{if(scene.textures.exists('spr_'+id)){
   const img=scene.textures.get('spr_'+id).getSourceImage();c.drawImage(img,x,y,w||img.width,h||img.height)
  }};
  // 赭土场心和长满青苔的石径。
  rect(0,0,320,300,'#56633e');rect(17,51,286,177,'#a99a6b');
  for(let i=0;i<4700;i++){
   const x=rnd(320),y=rnd(300),edge=x<19||x>297||y<49||y>230;
   rect(x,y,1+rnd(edge?7:4),1+rnd(3),['#33392830','#eddd8c28','#714b2b24','#152a1d1c'][rnd(4)]);
  }
  for(let i=0;i<10;i++){
   const w=21+rnd(12),x=20+i*28,y=232+rnd(4);
   rect(x+1,y+2,w-2,10,'#40402d');rect(x,y+1,w,8,'#868069');rect(x+2,y,w-4,1,'#d2c499');
  }
  for(let i=0;i<5;i++){
   const x=141+rnd(6),y=244+i*12;
   rect(x,y+3,33,9,'#313f27');rect(x+1,y+2,33,8,'#898775');rect(x+2,y+1,30,1,'#c7bd91');
  }
  for(const y of [19,31]){rect(0,y,320,7,'#4d3c23');rect(0,y,320,5,'#957443');rect(0,y,320,1,'#d6b679')}
  for(let x=5;x<320;x+=17){
   const y=9+rnd(4);
   rect(x,y,6,35,'#533a23');rect(x+1,y,3,33,'#a67c45');rect(x+1,y,1,33,'#d9bc74');
   for(const t of [21,32])rect(x-1,t,8,2,'#584024');
  }
  for(let i=0;i<80;i++){
   const x=rnd(317)-10,y=i<32?25+rnd(17):239+rnd(48);
   if((y<60&&x>81&&x<211)||(y>210&&x>116&&x<180))continue;
   spr(['d_grass','d_fern','d_shrub','d_rocks','d_flower_w','d_flower_p'][rnd(6)],x,y);
  }
  for(let y=68;y<224;y+=24)for(const x of [-10,304])spr(rnd(2)?'d_fern':'d_grass',x,y+rnd(4));
  rect(94,15,132,32,'#3b2e20');rect(96,17,128,27,'#6f4c2d');rect(98,18,124,1,'#cea063');
  rect(98,20,124,22,'#263a2b');for(const x of [103,215])rect(x,30,2,2,'#e3c47b');
  for(const [x,y,u,v] of beds){
   rect(x-2,y+2,u-x+5,v-y+2,'#47362588');rect(x,y,u-x,v-y,'#845238');
   rect(x,y,u-x,2,'#c69b63');rect(x,v-2,u-x,2,'#573721');
   rect(x,y,2,v-y,'#674429');rect(u-2,y,2,v-y,'#533821');
   for(let j=0;j<5;j++){
    rect(x+3,y+4+j*9,u-x-6,7,'#92603a');rect(x+3,y+4+j*9,u-x-6,2,'#ae774d');
    rect(x+3,y+10+j*9,u-x-6,2,'#623823');
   }
   for(let i=0;i<96;i++)rect(x+3+rnd(u-x-8),y+3+rnd(v-y-6),1+rnd(3),1,i%3?'#321c102e':'#e1b26a37');
  }
  spr('p_basket',208,249,36,30);
  tex.refresh();
 }
 return scene.add.image(0,0,key).setOrigin(0).setDepth(-1);
}
class FieldScene extends Phaser.Scene{
 constructor(){super('Field')}
 create(){if(!Field.canEnter()){Game.ui.toast('再登录 '+Math.max(0,7-Number(Robe.days||0))+' 天可以照看自己的田');if(Game.mg==='field'){
   // 等 Phaser 完成 create 的状态切换后再停止。
   Promise.resolve().then(()=>{if(Game.mg==='field')Game.endMinigame();else this.scene.stop()});
  }else{this.scene.stop();const scenes=Game.game.scene;if(!Game.mg&&scenes.isSleeping('World')){Game.ui.mgClose();scenes.wake('World')}}return}
  this.backdrop=null;this.selected=null;this.items=[];this.land=this.add.graphics();this.intro=Field.seen();this.showIntro=this.intro.ok&&!this.intro.value;this.error=Field.recover();
  this.farm=Farm.create({beds,read:()=>{const r=Field.read();return r.ok?r.value:null},write:p=>Store.set('field_plots',p),today:()=>Dao.today(),stage:p=>Dao.plotStage(p),isUnlocked:()=>Field.canEnter()});
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);Game.ui.clearToast(this);if(window.__field===this)delete window.__field});
  Game.ui.mgOpen('我的田','',[]);Game.ui.onMgBtn=id=>this.button(id);this.input.on('pointerdown',p=>this.tap(p));this.refresh();window.__field=this;if(this.error.ok&&this.error.herb)reportHarvest(this.error.herb,true,this);
 }
 fit(){
  const w=this.scale.width,h=this.scale.height,wide=window.matchMedia?.('(max-height:500px) and (min-aspect-ratio:3/2)')?.matches;
  const z=Math.max(.1,Math.min(w/320,(h-(wide?86:185))/300));
  this.cameras.main.setZoom(z);this.cameras.main.centerOn(160,150-(wide?38:28)/z)
 }
 button(id){if(id==='retry'){this.error=Field.recover();this.refresh();if(this.error.ok&&this.error.herb)reportHarvest(this.error.herb,true,this);return}
  if(this.showIntro){if(id==='welcome'||id==='skip'){if(!Field.markSeen()){Game.ui.toast('田的记录保存失败，请检查浏览器存储');return}this.showIntro=false;this.refresh()}return}
  if(!this.error.ok)return;
  if(id==='water'){const r=Field.read();if(!r.ok){Game.ui.toast('田的存档暂时无法读取');return}const needed=r.value.some(p=>p&&!p.water&&Dao.plotStage(p)!=='ready');if(!needed){Game.ui.toast('没有需要浇水的地');return}const n=this.farm.water();Game.ui.toast(n?'浇过水了 · 明天可以收':'保存没有成功，请检查浏览器存储');this.refresh();return}
  if(id.startsWith('seed:')){const herb=id.slice(5);if(Object.hasOwn(Dao.HERBS,herb))this.selected=herb;this.refresh()}}
 tap(p){if(this.showIntro||!this.error.ok||Game.ui.blocked(true)||!Game.onCanvas(p))return;const w=Game.pointerWorld(this,p),i=this.farm.hitPlot(w.x,w.y);if(i<0)return;const r=Field.read();if(!r.ok){Game.ui.toast('田的存档暂时无法读取');return}const plot=r.value[i],stage=Dao.plotStage(plot);
  if(stage==='empty'){if(!this.selected){Game.ui.toast('先选一种草，再点空地');return}if(!this.farm.plant(i,this.selected)){Game.ui.toast('保存没有成功，请检查浏览器存储');return}Sfx.rustle();Game.ui.result({ok:true,why:'种下了'+Dao.HERBS[this.selected].name,got:['苗已经冒出来了','明天北京时间 0:00 后可以收']})}
  else if(stage==='ready'){const result=tx.harvest(i,plot);if(!result.ok){this.error=result;Game.ui.toast(result.reason);this.refresh();return}Sfx.rustle();Sfx.chime();reportHarvest(plot.herb,false,this)}
  else{Sfx.soft();Game.ui.toast(Dao.HERBS[plot.herb].name+'还小，明天北京时间 0:00 后可以收',3200,this)}
  this.refresh()}
 refresh(){const r=Field.read();this.draw(r.ok?r.value:Array(6).fill(null));if(!this.intro.ok||!r.ok){Game.ui.mgInfo('田的存档暂时无法读取，请检查浏览器存储。');Game.ui.mgBtns([]);return}
  if(!this.error.ok){Game.ui.mgInfo(this.error.reason);Game.ui.mgBtns([{id:'retry',label:'重试保存'}]);return}
  if(this.showIntro){Game.ui.mgInfo('这片小田留给你，慢慢种下喜欢的草。');Game.ui.mgBtns([{id:'welcome',label:'开始种植'},{id:'skip',label:'跳过',ghost:true}]);return}
  const n=r.value.filter(p=>Dao.plotStage(p)==='ready').length;Game.ui.mgInfo('选草后点空地 · 北京时间次日 0:00 可收'+(n?' · '+n+' 块成熟':''));
  Game.ui.mgBtns([...Object.entries(Dao.HERBS).map(([id,h])=>({id:'seed:'+id,label:h.name,ghost:true,on:this.selected===id})),{id:'water',label:'浇水'}]);
 }
 draw(plots){const g=this.land;g.clear();this.items.forEach(o=>o.destroy());this.items=[];
  if(!this.backdrop)this.backdrop=gardenBackdrop(this);
  this.items.push(this.add.text(160,31,'山间的一小块田',{fontFamily:'serif',fontSize:'13px',resolution:3,color:'#f7e8bd'}).setOrigin(.5));
  beds.forEach(([x0,y0,x1,y1],i)=>{const p=plots[i],st=Dao.plotStage(p);
   if(p?.water){g.fillStyle(0x372521,.5);g.fillRect(x0+3,y0+3,x1-x0-6,y1-y0-6)}
   if(!p&&this.selected){g.lineStyle(2,0xffdf86);g.strokeRect(x0,y0,x1-x0,y1-y0)}
   if(!p){this.items.push(this.add.text((x0+x1)/2,(y0+y1)/2,this.selected?'可种植':'空地',{fontSize:'12px',resolution:3,color:'#fff1d1',stroke:'#432b1d',strokeThickness:2}).setOrigin(.5));return}
   const tex=st==='ready'?Dao.HERBS[p.herb].tex:'spr_h_young';plantBed(this,beds[i],tex,st==='seed'?'young':st,this.items,null);
   this.items.push(this.add.text((x0+x1)/2,y0-20,Dao.HERBS[p.herb].name+(st==='ready'?' · 可收':p.water?' · 已浇水':' · 生长中'),{fontSize:'10px',resolution:3,color:'#f9edcf',backgroundColor:'#20392ded',padding:{x:3,y:1}}).setOrigin(.5,0))});
 }
}
window.FieldScene=FieldScene;
})();
