// Keep the Qin scene id and Dao copy progress for existing saves.
// The primary activity is now paper prayer; playable strings and listening are removed.
class QinScene extends CopyScene{
 constructor(){super('Qin');this.cfg={bg:'bg_qin',url:'texts/qin_lines.json',idx:'qin_idx',count:'qin_copied',task:'qin',amb:'forest',title:'祈愿亭 · 抄一句《道德经》'}}
 create(data){
  this.free=false;this.prayer=null;
  if(data?.copy){this._paperMode=false;super.create();return}
  this._paperMode=true;this.W=320;this.H=320;this.add.image(0,0,'bg_qin').setOrigin(0);
  this.fit();this.scale.on('resize',this.fit,this);
  this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.prayer?.close();this.prayer=null;this._paperMode=false});
  this.cameras.main.fadeIn(350,10,8,6);Sfx.ambient('forest');Sfx.music('dao');
  Game.ui.mgOpen('青崖小观 · 祈愿亭','替自己或牵挂的人送一张祈愿纸。',[]);
  this.prayer=PrayerPanel.open({paper:true,active:()=>this._paperMode&&!Game.ui.blocked(true),onPaper:()=>Tasks.hit('qin_free'),extras:[{label:'抄一句《道德经》',run:()=>this.scene.restart({copy:true})}]});
 }
 srcOf(l){return '《道德经》第 '+l.ch+' 章（王弼本，维基文库）'}
 setup(){Sfx.music('dao')}
 btns(){return [{id:'prayer',label:'回到祈愿亭',ghost:true}]}
 onBtn(id){if(id==='prayer'&&!Game.ui.blocked(true))this.scene.restart({copy:false})}
}
