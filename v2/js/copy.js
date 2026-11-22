// 抄经堂：逐字点选 + 描红。纸上先显示淡红色底字（描红），按顺序点下方的字，墨字逐个落在格子里。
// 句子只取 data/copy_lines.json（构建时已校验为 CBETA T0251 原文子串）。
class CopyScene extends Phaser.Scene{
 constructor(key){super(key||'Copy');this.cfg={bg:'bg_copy',url:'data/copy_lines.json',idx:'copy_idx',count:'copied',task:'copy',amb:null,title:'抄经堂 · 抄一句'}}
 create(){
  this._dataClosed=false;this._dataLoadVersion=(this._dataLoadVersion||0)+1;this.data=null;this.line=null;
  const C=this.cfg;this.W=320;this.H=320;this.add.image(0,0,C.bg).setOrigin(0);
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  this.cameras.main.fadeIn(350,10,8,6);if(C.amb)Sfx.ambient(C.amb);else Sfx.stopAmbient();Sfx.music(C.task);
  Game.ui.mgOpen(C.title,'按顺序轻触纸面下方的字块，把这一句抄到纸上',[]);
  this.paper=document.createElement('div');this.paper.id='copyPaper';document.getElementById('mg').appendChild(this.paper);
  Game.ui.onMgBtn=id=>{if(id==='retry')this.loadData();else if(id==='next'&&!this.free)this.loadLine(1);else this.onBtn&&this.onBtn(id)};
  this.loadData();
  this.setup&&this.setup();window['__'+C.task]=this;
 }
 fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main;cam.setZoom(Math.max(W/this.W,H/this.H));cam.centerOn(this.W/2,this.H/2)}
 async loadData(){
  if(this._dataClosed)return;if(this._dataController)this._dataController.abort();
  const version=this._dataLoadVersion=(this._dataLoadVersion||0)+1,controller=this._dataController=new AbortController();
  const current=()=>!this._dataClosed&&this._dataLoadVersion===version;let timer;
  this.data=null;this.line=null;this._dataLoadState='loading';this.paper.replaceChildren();Game.ui.mgInfo('内容正在加载，请稍候。');Game.ui.mgBtns(this.loadingBtns?.()||[]);
  try{
   const data=await Promise.race([fetch(this.cfg.url,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('copy HTTP '+r.status);return r.json()}),
    new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('copy timeout'))},20000)})]);
   if(!current())return;
   if(!data||!Array.isArray(data.lines)||!data.lines.length||data.lines.some(l=>!l||typeof l.text!=='string'||!l.text.trim()))throw Error('copy invalid content');
   this.data=data;this._dataLoadState='ready';this.loadLine(0);
  }catch(e){if(!current())return;this._dataLoadState='error';Game.ui.mgInfo('内容未能加载，请检查网络后重试。');Game.ui.mgBtns([{id:'retry',label:'重新加载'},...(this.loadingBtns?.()||[])])}
  finally{clearTimeout(timer)}
 }
 cleanup(){this._dataClosed=true;this._dataLoadVersion=(this._dataLoadVersion||0)+1;if(this._dataController)this._dataController.abort();this.paper&&this.paper.remove()}
 loadLine(step){const L=this.data.lines;const C=this.cfg;let i=Store.get(C.idx,0)%L.length;if(step)i=(i+1)%L.length;Store.set(C.idx,i);
  this.paper.classList.remove('fin');this.line=L[i];this.k=0;this._lineFinished=false;const chars=[...this.line.text];
  const pool=[...new Set(L.flatMap(l=>[...l.text]).filter(c=>!chars.includes(c)))];
  const extra=[];while(extra.length<Math.min(3,pool.length)){const c=pool[Math.floor(Math.random()*pool.length)];if(!extra.includes(c))extra.push(c)}
  const tiles=[...chars.map((c,j)=>({c,j})),...extra.map(c=>({c,j:-1}))].sort(()=>Math.random()-.5);
  this.paper.innerHTML='<div class="sheet">'+chars.map((c,j)=>'<span class="cell" data-j="'+j+'"><i class="guide">'+c+'</i><b class="ink">'+c+'</b></span>').join('')+'</div>'+
   '<div class="src">'+(this.srcOf?this.srcOf(this.line):this.data.source)+'</div><div class="tiles">'+tiles.map((t,n)=>'<button class="tile" data-n="'+n+'">'+t.c+'</button>').join('')+'</div>';
  this.tiles=tiles;this.paper.querySelectorAll('.tile').forEach(b=>{b.addEventListener('pointerdown',e=>e.stopPropagation());b.onclick=e=>{e.stopPropagation();this.tap(+b.dataset.n,b)}});
  Game.ui.mgBtns(this.btns?this.btns():[]);Game.ui.mgInfo('按顺序轻触纸面下方的字块（共 '+chars.length+' 字）');this.paper.querySelector('.cell').classList.add('next')}
 tap(n,b){const chars=[...this.line.text];if(this.k>=chars.length)return;const t=this.tiles[n];
  if(t.c===chars[this.k]&&!b.disabled){const cell=this.paper.querySelector('.cell[data-j="'+this.k+'"]');cell.classList.remove('next');cell.classList.add('done');b.disabled=true;b.classList.add('used');this.onChar?this.onChar(this.k):Sfx.brush();
   this.k++;const nx=this.paper.querySelector('.cell[data-j="'+this.k+'"]');if(nx)nx.classList.add('next');
   if(this.k>=chars.length)this.finish()}
  else{Sfx.soft();b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');Game.ui.mgInfo('这一格是「'+chars[this.k]+'」，照着淡红的底字找找看')}}
 finish(){if(this._lineFinished||!this.line)return;this._lineFinished=true;const C=this.cfg,s=window.CopyBook.record(this.line.text,C.task),count=s.verified?'累计抄了 '+s.total+' 句':'累计暂不可核对';
  this.onFinish?this.onFinish():Sfx.chime();Tasks.hit(C.task,{quiet:true});this.paper.classList.add('fin');
  Game.ui.mgInfo('抄成一句：「'+this.line.text+'」 · '+count);Game.ui.mgBtns([{id:'next',label:'再抄一句'},...(this.btns?this.btns():[])]);this.lastDone=this.line.text;
  Game.ui.result({ok:true,why:'抄成一句：「'+this.line.text+'」',got:[count,...(s.pending?['本次抄句暂存于当前页面，存档待恢复']:[])],taskId:C.task})}
}
