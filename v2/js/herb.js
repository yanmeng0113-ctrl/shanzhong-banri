// 药圃：选一种草药，点空地种下；可以浇水；按本地日期过了一天就能收（每块地收 2 份）。?date=YYYY-MM-DD 可模拟日期。
// 只种常见温和的草：薄荷、菊、艾草、金银花。不写任何功效。
// 每块地种两排、每排三株：后排小一点、前排大一点，根部落在垄沟上，脚下一块椭圆阴影（往右下偏，跟地图里树影同方向）。
// 药圃小游戏和道观地图共用这一个画法，保证两边透视一致。
function plantBed(scene,[x0,y0,x1,y1],tex,st,out,depth){const w=x1-x0,h=y1-y0,rows=[[.47,.68,0],[.9,.78,1]];
 rows.forEach(([fy,sc,r])=>{for(let k=0;k<3;k++){const x=x0+w*(k+.5)/3+(r?w*.06:-w*.06),y=y0+h*fy,s=st==='seed'?sc*.9:sc;
  const fr=scene.textures.get(tex).getSourceImage(),sw=fr.width*s;
  const sh=scene.add.ellipse(x+1.5,y-.5,sw*.85,Math.max(3,sw*.28),0x1a0e06,.38);out.push(sh);
  const im=scene.add.image(x,y+.5,tex).setOrigin(.5,1).setScale(s);out.push(im);
  if(depth!=null){sh.setDepth(depth(y)-.5);im.setDepth(depth(y))}
  if(st==='ready')scene.tweens.add({targets:im,angle:{from:-2.5,to:2.5},duration:1400+k*220+r*150,yoyo:true,repeat:-1,ease:'Sine.easeInOut'})}})}
class HerbScene extends Phaser.Scene{
 constructor(){super('Herb')}
 create(){
  this.add.image(0,0,'map_dao').setOrigin(0);this.beds=MAPS.dao.plots;this.cx=80;this.cy=470;
  this.add.image(128,600,'spr_p_basket').setOrigin(.5,1);
  this.imgs=[];this.zones=this.beds.map(([x0,y0,x1,y1],i)=>{const z=this.add.zone((x0+x1)/2,(y0+y1)/2,x1-x0+6,y1-y0+6).setInteractive();z.on('pointerdown',p=>{if(Game.onCanvas(p))this.tapPlot(i)});return z});
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.pick&&this.pick.remove()});
  this.cameras.main.fadeIn(350,10,8,6);Sfx.ambient('forest');
  Game.ui.mgOpen('药圃 · 种药采药','',[{id:'water',label:'浇水'}]);
  Game.ui.onMgBtn=id=>{if(id==='water')this.water()};
  this.sel='mint';this.pick=document.createElement('div');this.pick.id='mgPick';document.getElementById('mg').appendChild(this.pick);
  if(!Store.get('herb_starter',0)){Store.set('herb_starter',1);Object.keys(Dao.HERBS).forEach(k=>Dao.add('herbs',k,1));
   this.time.delayedCall(400,()=>Game.ui.toast('明溪道长递来一小篮草药：薄荷、菊、艾草、金银花各一份<br><span style="font-size:12px;opacity:.85">可以先拿去丹房试试</span>',4200))}
  this.draw();window.__herb=this;
 }
 fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main,por=W<H;cam.setZoom(por?Math.max(W/320,H/320)*1.1:H/300);cam.centerOn(this.cx,por?this.cy:this.cy+6);
  // 字号：手机竖屏照旧；横屏 / 大屏按屏幕像素定（标签约 14px、空地约 15px），不再随缩放变大
  const z=cam.zoom;this.fs=por?[8,9]:[Math.min(8,14/z),Math.min(9,15/z)];if(this.pick)this.draw()}
 draw(){const P=Dao.plots();this.imgs.forEach(i=>i.destroy());this.imgs=[];
  this.beds.forEach(([x0,y0,x1,y1],i)=>{const p=P[i],st=Dao.plotStage(p);
   if(st==='empty'){const t=this.add.text((x0+x1)/2,(y0+y1)/2,'空地',{fontSize:this.fs[1]+'px',color:'#f3e3c3',resolution:8}).setOrigin(.5).setAlpha(.7);this.imgs.push(t);return}
   const tex=st==='ready'?Dao.HERBS[p.herb].tex:(st==='young'?'spr_h_young':'spr_h_seed');
   plantBed(this,[x0,y0,x1,y1],tex,st,this.imgs,null);
   const lbl=st==='ready'?Dao.HERBS[p.herb].name+' · 可以收了':Dao.HERBS[p.herb].name+(st==='young'?' · 浇过水了':' · 刚种下');
   const t=this.add.text((x0+x1)/2,y0+3,lbl,{fontSize:this.fs[0]+'px',color:st==='ready'?'#ffe2a0':'#f3e3c3',stroke:'#2b1d16',strokeThickness:this.fs[0]<8?1.5:2,resolution:8}).setOrigin(.5,0).setDepth(5);this.imgs.push(t)});
  this.pick.innerHTML=Object.entries(Dao.HERBS).map(([k,h])=>'<div class="pk'+(k===this.sel?' sel':'')+'" data-k="'+k+'"><img src="assets/spr/'+h.tex.slice(4)+'.png">'+h.name+' <small>'+Dao.count('herbs',k)+'</small></div>').join('');
  this.pick.querySelectorAll('.pk').forEach(e=>{e.addEventListener('pointerdown',ev=>ev.stopPropagation());e.onclick=ev=>{ev.stopPropagation();Sfx.ui();this.sel=e.dataset.k;this.draw()}});
  const n=P.filter(p=>Dao.plotStage(p)==='ready').length;
  Game.ui.mgInfo('今天 '+Dao.today()+' · 选好下面的草，点空地种下（种子道长管够）。种下的要过了今天才能收'+(n?' · 有 '+n+' 块地可以收了，点一下就收':''))}
 tapPlot(i){if(Game.ui.blocked(true))return;const P=Dao.plots(),p=P[i],st=Dao.plotStage(p);
  if(st==='empty'){P[i]={herb:this.sel,date:Dao.today(),water:false};Dao.setPlots(P);Sfx.rustle();this.dirt(i);Tasks.hit('herb');Game.ui.toast('种下一垄 <b>'+Dao.HERBS[this.sel].name+'</b>，过了今天再来收')}
  else if(st==='ready'){P[i]=null;Dao.setPlots(P);Dao.add('herbs',p.herb,2);Sfx.rustle();Sfx.chime();this.dirt(i);Tasks.hit('herb');Store.set('herb_harvest',Store.get('herb_harvest',0)+1);Game.ui.toast('收了 <b>'+Dao.HERBS[p.herb].name+' × 2</b>，放进行囊')}
  else{Sfx.soft();Game.ui.toast(Dao.HERBS[p.herb].name+'还小，明天再来看看')}
  this.draw()}
 water(){const P=Dao.plots();let n=0;P.forEach(p=>{if(p&&Dao.plotStage(p)==='seed'){p.water=true;n++}});Dao.setPlots(P);
  if(!n){Game.ui.toast('没有需要浇水的地');return}Sfx.splash&&Sfx.splash(.3);
  this.beds.forEach(([x0,y0,x1,y1])=>{for(let k=0;k<10;k++){const d=this.add.rectangle(x0+Math.random()*(x1-x0),y0-20,1,3,0xbfe0f0,.9);this.tweens.add({targets:d,y:y0+Math.random()*(y1-y0),alpha:0,duration:500+Math.random()*300,onComplete:()=>d.destroy()})}});
  this.time.delayedCall(500,()=>this.draw())}
 dirt(i){const [x0,y0,x1,y1]=this.beds[i];for(let k=0;k<8;k++){const p=this.add.rectangle((x0+x1)/2,(y0+y1)/2,2,2,0x7a5236);this.tweens.add({targets:p,x:p.x+(Math.random()*40-20),y:p.y-6-Math.random()*8,alpha:0,duration:500,onComplete:()=>p.destroy()})}}
}
