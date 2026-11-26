// Keep the Qin scene id and Dao copy progress for existing saves.
// The primary activity is now paper prayer; playable strings and listening are removed.
class QinScene extends CopyScene{
 constructor(){super('Qin');this.cfg={bg:'bg_qin',url:'texts/qin_lines.json',idx:'qin_idx',count:'qin_copied',task:'qin',amb:'forest',title:'祈愿亭 · 抄一句《道德经》'}}
 create(data){
  this.free=false;this.prayer=null;
  if(data?.copy){this._paperMode=false;super.create();return}
  this._paperMode=true;const host=document.getElementById('mg');host.classList.add('paper-room');const music=document.getElementById('mgMusicDetails');if(music)music.open=false;this.W=320;this.H=320;this.add.image(0,0,'bg_qin').setOrigin(0);this.refitRoom(false);
  this.fit();this.scale.on('resize',this.fit,this);
  this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.prayer?.close();this.prayer=null;this._paperMode=false;host.classList.remove('paper-room');if(music)music.hidden=true});
  this.cameras.main.fadeIn(350,10,8,6);Sfx.ambient('forest');Sfx.music('dao');
  Game.ui.mgOpen('青崖小观 · 祈愿亭','替自己或牵挂的人送一张祈愿纸。',[]);
  this.prayer=PrayerPanel.open({paper:true,stageAnchor:()=>this.prayerAnchor(),active:()=>this._paperMode&&!Game.ui.blocked(true),onPaper:()=>Tasks.hit('qin_free'),extras:[{label:'抄一句《道德经》',run:()=>this.scene.restart({copy:true})}]});
 }
 fit(){
  if(!this._paperMode){super.fit();return}
  const w=this.scale.width,h=this.scale.height,z=Math.max(w/320,h/320),cam=this.cameras.main;
  const deskY=h*(w>=740 ? .79 : .48);
  cam.setZoom(z);cam.centerOn(160,239+(h/2-deskY)/z);
  this._prayerDeskY=deskY;
 }
 prayerAnchor(){
  const box=document.querySelector('#game canvas')?.getBoundingClientRect();
  return box&&this.scale.height?{x:box.left+box.width/2,y:box.top+box.height*this._prayerDeskY/this.scale.height}:null;
 }
 srcOf(l){return '《道德经》第 '+l.ch+' 章（王弼本，维基文库）'}
 setup(){this.refitRoom(true);Sfx.music('dao')}
 refitRoom(copy){
  const g=this.add.graphics?.();if(!g)return;
  const rect=(color,x,y,w,h)=>g.fillStyle(color).fillRect(x,y,w,h);
  const poly=(color,pts)=>g.fillStyle(color).fillPoints(pts.map(([x,y])=>({x,y})),true);
  // Rebuild the foreground tabletop in the source palette, retaining the original window, hills and table legs.
  poly(0x51382c,[[42,223],[277,223],[296,258],[30,258]]);
  poly(0x72503a,[[44,224],[275,224],[292,254],[33,254]]);
  poly(0x664634,[[42,228],[277,228],[282,237],[39,237]]);
  poly(0x724e39,[[38,238],[282,238],[288,249],[35,249]]);
  for(const [x,y,w] of [[48,227,63],[117,229,59],[185,226,33],[248,231,19],[61,235,84],[109,239,56],[175,244,66],[228,247,47],[61,249,125],[193,251,46]])rect(0x79553d,x,y,w,1);
  rect(0x876149,52,253,222,1);rect(0x4c352a,38,255,245,1);
  if(!copy){
   rect(0x716859,0,320,320,102);
   for(let row=0;row<5;row++){const y=320+row*20;rect(row%2?0x766c5d:0x6e6557,0,y,320,20);rect(0x61584c,0,y,320,1);for(let x=24-(row%2)*22;x<320;x+=49)rect(0x63594e,x,y,1,20)}
  }
  if(copy){
   poly(0x3e2d24,[[119,237],[166,233],[180,251],[126,254]]);
   poly(0xe0c7a0,[[118,235],[165,231],[178,249],[126,252]]);
   poly(0xf0deba,[[120,236],[163,232],[173,246],[126,250]]);
   [[130,237,27],[133,240,26],[136,244,18]].forEach(([x,y,w])=>rect(0xbda982,x,y,w,1));
   poly(0x342a22,[[187,249],[188,246],[222,234],[224,235],[191,249]]);
   poly(0x9c6949,[[191,246],[220,235],[222,235],[195,246]]);
   rect(0x29241f,193,228,17,5);rect(0x5f4f3e,194,227,15,1);
  }
 }
 loadingBtns(){return this.btns()}
 btns(){return [{id:'prayer',label:'回到祈愿亭',ghost:true}]}
 onBtn(id){if(id==='prayer'&&!Game.ui.blocked(true))this.scene.restart({copy:false})}
}
