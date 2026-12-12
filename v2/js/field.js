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
class FieldScene extends Phaser.Scene{
 constructor(){super('Field')}
 create(){if(!Field.canEnter()){Game.ui.toast('再登录 '+Math.max(0,7-Number(Robe.days||0))+' 天可以照看自己的田');if(Game.mg==='field'){
   // 等 Phaser 完成 create 的状态切换后再停止。
   Promise.resolve().then(()=>{if(Game.mg==='field')Game.endMinigame();else this.scene.stop()});
  }else{this.scene.stop();const scenes=Game.game.scene;if(!Game.mg&&scenes.isSleeping('World')){Game.ui.mgClose();scenes.wake('World')}}return}
  this.selected=null;this.items=[];this.land=this.add.graphics();this.intro=Field.seen();this.showIntro=this.intro.ok&&!this.intro.value;this.error=Field.recover();
  this.farm=Farm.create({beds,read:()=>{const r=Field.read();return r.ok?r.value:null},write:p=>Store.set('field_plots',p),today:()=>Dao.today(),stage:p=>Dao.plotStage(p),isUnlocked:()=>Field.canEnter()});
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);Game.ui.clearToast(this);if(window.__field===this)delete window.__field});
  Game.ui.mgOpen('我的田','',[]);Game.ui.onMgBtn=id=>this.button(id);this.input.on('pointerdown',p=>this.tap(p));this.refresh();window.__field=this;if(this.error.ok&&this.error.herb)reportHarvest(this.error.herb,true,this);
 }
 fit(){const w=this.scale.width,h=this.scale.height,z=Math.max(.1,Math.min(w/320,(h-185)/300));this.cameras.main.setZoom(z);this.cameras.main.centerOn(160,150-28/z)}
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
  const n=r.value.filter(p=>Dao.plotStage(p)==='ready').length;Game.ui.mgInfo('今天 '+Dao.today()+' · 先选草再点空地，种下后到明天（北京时间 0:00 后）可收'+(n?' · '+n+' 块地可以收了':''));
  Game.ui.mgBtns([...Object.entries(Dao.HERBS).map(([id,h])=>({id:'seed:'+id,label:h.name,ghost:true,on:this.selected===id})),{id:'water',label:'浇水'}]);
 }
 draw(plots){const g=this.land;g.clear();this.items.forEach(o=>o.destroy());this.items=[];g.fillStyle(0xb7c99a);g.fillRect(0,0,320,300);g.fillStyle(0xd9c9a3);g.fillRoundedRect(8,46,304,205,18);g.fillStyle(0x8ca779);g.fillRoundedRect(12,16,296,28,12);
  this.items.push(this.add.text(160,30,'山间的一小块田',{fontSize:'12px',color:'#344c32'}).setOrigin(.5));
  beds.forEach(([x0,y0,x1,y1],i)=>{const p=plots[i],st=Dao.plotStage(p);g.fillStyle(p&&p.water?0x79503b:0x986b4d);g.fillRoundedRect(x0,y0,x1-x0,y1-y0,7);g.lineStyle(1,0xc49b73,.8);for(let j=1;j<4;j++)g.lineBetween(x0+6,y0+j*10,x1-6,y0+j*10);
   if(!p){this.items.push(this.add.text((x0+x1)/2,(y0+y1)/2,'空地',{fontSize:'10px',color:'#f3e3c3'}).setOrigin(.5));return}
   const tex=st==='ready'?Dao.HERBS[p.herb].tex:'spr_h_young';plantBed(this,beds[i],tex,st==='seed'?'young':st,this.items,null);
   this.items.push(this.add.text((x0+x1)/2,y0-13,Dao.HERBS[p.herb].name+(st==='ready'?' · 可收':p.water?' · 已浇水':' · 生长中'),{fontSize:'9px',color:'#3b392a'}).setOrigin(.5,0))});
 }
}
window.FieldScene=FieldScene;
})();
