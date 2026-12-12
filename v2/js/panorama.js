// 山中全景：直接复用场景纹理，按实际道路连接各地。
(function(){
 const W=960,H=970, nodes=[
  {id:'court',x:52,y:44,w:268,h:245,title:'云栖小院',short:'小院',focus:.24},
  {id:'east',x:602,y:46,w:270,h:245,title:'东院 · 抄经堂',short:'东院',focus:.26},
  {id:'outer',x:57,y:352,w:260,h:244,title:'山门外',short:'山门',focus:.21},
  {id:'foot',x:52,y:666,w:273,h:245,title:'山脚岔路口',short:'山脚',focus:.4},
  {id:'dao',x:602,y:397,w:278,h:248,title:'青崖小观',short:'道观',focus:.22},
  {id:'home',x:399,y:687,w:250,h:245,title:'我的家园',short:'家园',focus:.58}
 ];
 // 解锁信息只用于家园内活动与快捷按钮，不再在旧小院旁绘制第二组地点。
 const locks=[{id:'hut',title:'我的小屋',days:3},{id:'field',title:'我的田',days:7}];
 const shortNames={hall:'木鱼',slips:'求签',pond:'钓鱼',bell:'撞钟',sweep:'扫叶',copy:'抄经',zen:'禅堂',bamboo:'听雨',wild:'采药',taiji:'晨练',herb:'药圃',dan:'丹房',star:'观星',qin:'祈愿亭',qian:'今日一句',jingshi:'静室',hut:'小屋',field:'田'};
 const activities=id=>(MAPS[id].hotspots||[]).filter(h=>(h.game||h.qian||h.wild||h.slips)&&(id==='home'||(h.id!=='hut'&&h.id!=='field')));
 const P={
  init(){
   this.cv=document.getElementById('mapCv');this.ctx=this.cv.getContext('2d');this.pointers=new Map();this.zoom=1;this.ox=0;this.oy=0;
   // 宽屏目录收起时，用已经载入的原纹理显示所选地点，不重复下载。
   const panel=this.cv.closest?.('#map');
   if(panel){const preview=this.preview=document.createElement('canvas');preview.className='mapPreview';
    preview.setAttribute('aria-hidden','true');panel.appendChild(preview)}
   if(typeof ResizeObserver==='function'){const obs=new ResizeObserver(()=>this.draw());obs.observe(this.cv);if(this.preview)obs.observe(this.preview)}
   this.cv.addEventListener('wheel',e=>{e.preventDefault();const p=this.point(e);this.zoomAt(e.deltaY<0?1.16:1/1.16,p.x,p.y)},{passive:false});
   this.cv.addEventListener('pointerdown',e=>this.down(e));
   this.cv.addEventListener('pointermove',e=>this.move(e));
   this.cv.addEventListener('pointerup',e=>this.up(e));
   this.cv.addEventListener('pointercancel',e=>this.up(e,true));
   this.cv.addEventListener('lostpointercapture',e=>this.up(e,true));
   // 系统手势和切到后台有时不再派发 pointerup，保留当前缩放并丢弃旧手势。
   const cancel=()=>this.cancelGesture();
   for(const type of ['blur','pagehide','resize'])window.addEventListener(type,cancel);
   document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
   document.getElementById('mapZoomIn').onclick=()=>this.zoomAt(1.25,this.cv.clientWidth/2,this.cv.clientHeight/2);
   document.getElementById('mapZoomOut').onclick=()=>this.zoomAt(.8,this.cv.clientWidth/2,this.cv.clientHeight/2);
   document.getElementById('mapReset').onclick=()=>this.reset();
   document.getElementById('mapLockHut').onclick=()=>{this.select(locks[0]);this.draw()};
   document.getElementById('mapLockField').onclick=()=>{this.select(locks[1]);this.draw()};
   document.getElementById('mapDirectoryToggle').onclick=e=>{const b=e.currentTarget,body=document.getElementById('mapBody'),open=b.getAttribute('aria-expanded')==='true';body.classList.toggle('hidden',open);b.setAttribute('aria-expanded',String(!open));b.textContent=open?'展开全部地点':'收起全部地点';this.draw()};
   document.getElementById('mapMute').onclick=()=>Sfx.setMuted(!Sfx.muted);
   document.addEventListener('mute',()=>this.syncMute());
   window.addEventListener('storage',e=>{
    if(e.key!==null&&e.key!==Store.NS+'visited')return;
    this.invalidateVisits();
    if(Game._mapOpen){this.draw();this.refreshSelected()}
   });
   // Phaser 捕获 Enter/Space；在地图按钮内先处理，避免键盘无法触发原生 click。
   document.getElementById('map').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&(e.target instanceof HTMLButtonElement||e.target.tagName==='SUMMARY')){e.preventDefault();e.stopPropagation();if(!e.repeat)e.target.click()}});
  },
  invalidateVisits(){this._visited=null},
  visited(){if(!this._visited){const saved=Store.get('visited',[]);this._visited=new Set(Array.isArray(saved)?saved:[])}return this._visited},
  open(){this.selected=null;this.invalidateVisits();this.reset(false);const current=nodes.find(n=>n.id===window.__world?.mapId);if(current)this.select(current);else document.getElementById('mapSelection').textContent='点选地图中的地点，或从下面选择活动';this.updateLocks();this.syncMute();this.draw()},
  refreshSelected(){if(!this.selected)return;const box=document.getElementById('mapSelection'),active=document.activeElement,inside=box.contains(active),id=inside&&active.dataset.activityId,place=inside&&active.hasAttribute('data-place-go');
   this.select(this.selected);if(id){const next=[...box.querySelectorAll('[data-activity-id]')].find(b=>b.dataset.activityId===id);if(next){const fold=next.closest?.('details');if(fold)fold.open=true;next.focus({preventScroll:true})}}else if(place){const next=box.querySelector('[data-place-go]');if(next)next.focus({preventScroll:true})}},
  syncMute(){const b=document.getElementById('mapMute');b.setAttribute('aria-pressed',String(!!Sfx.muted));b.textContent=Sfx.muted?'开声音':'静音'},
  updateLocks(){locks.forEach(item=>{const b=document.getElementById(item.id==='hut'?'mapLockHut':'mapLockField'),remaining=HomeAccess.remaining(item.id,Robe.days),status=remaining?'再登录 '+remaining+' 天':'已解锁 · 家园入口';b.textContent=(remaining?'🔒 ':'')+item.title+' · '+status;b.setAttribute('aria-label',item.title+'，'+status)});const future=document.getElementById('mapFuture'),summary=future?.querySelector?.('summary');if(summary){const left=locks.filter(item=>HomeAccess.remaining(item.id,Robe.days)>0).length;summary.textContent=left===2?'以后可去 · 家园与田':left?'家园与田 · 还有待解锁去处':'家园与田 · 均已解锁'}},
  cancelGesture(){this.pointers.clear();this.gesture=null},
  syncZoom(){
   document.getElementById('mapZoomOut').disabled=this.zoom<=1;
   document.getElementById('mapZoomIn').disabled=this.zoom>=4;
  },
  reset(redraw=true){this.zoom=1;this.ox=0;this.oy=0;this.cancelGesture();this.syncZoom();if(redraw)this.draw()},
  point(e){const r=this.cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}},
  base(){return Math.min(this.cv.clientWidth/W,this.cv.clientHeight/H)*.95},
  origin(){const s=this.base()*this.zoom;return{x:(this.cv.clientWidth-W*s)/2+this.ox,y:(this.cv.clientHeight-H*s)/2+this.oy,s}},
  zoomAt(f,x,y){const old=this.origin(),next=Math.max(1,Math.min(4,this.zoom*f));if(next===this.zoom)return;
   const wx=(x-old.x)/old.s,wy=(y-old.y)/old.s;this.zoom=next;this.syncZoom();
   const o=this.origin();this.ox+=x-(o.x+wx*o.s);this.oy+=y-(o.y+wy*o.s);this.clamp();this.draw()},
  clamp(){const b=this.base()*this.zoom;const maxX=Math.max(0,(W*b-this.cv.clientWidth)/2+this.cv.clientWidth*.35),maxY=Math.max(0,(H*b-this.cv.clientHeight)/2+this.cv.clientHeight*.35);
   this.ox=Math.max(-maxX,Math.min(maxX,this.ox));this.oy=Math.max(-maxY,Math.min(maxY,this.oy))},
  down(e){if(e.button>0||this.pointers.size>=2)return;e.preventDefault();
   try{this.cv.setPointerCapture(e.pointerId)}catch{return}
   const p=this.point(e);this.pointers.set(e.pointerId,p);
   if(this.pointers.size===1)this.gesture={start:p,last:p,moved:false};
   else if(this.pointers.size===2){const a=[...this.pointers.values()];this.gesture={pinch:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),moved:true}}},
  move(e){if(!this.pointers.has(e.pointerId))return;const p=this.point(e);this.pointers.set(e.pointerId,p);const g=this.gesture;if(!g)return;
   if(this.pointers.size===2){const a=[...this.pointers.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),mid={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};if(g.pinch)this.zoomAt(d/g.pinch,mid.x,mid.y);g.pinch=d;g.moved=true}
   else if(this.pointers.size===1&&g.last){
    if(!g.moved&&Math.hypot(p.x-g.start.x,p.y-g.start.y)<=5)return;
    g.moved=true;this.ox+=p.x-g.last.x;this.oy+=p.y-g.last.y;g.last=p;this.clamp();this.draw()}},
  up(e,cancel){if(!this.pointers.has(e.pointerId))return;const g=this.gesture;this.pointers.delete(e.pointerId);
   if(!cancel&&this.pointers.size===0&&g&&!g.moved){const p=this.point(e),o=this.origin(),x=(p.x-o.x)/o.s,y=(p.y-o.y)/o.s;
    const item=Math.hypot(p.x-g.start.x,p.y-g.start.y)<=5&&nodes.find(n=>x>=n.x&&x<=n.x+n.w&&y>=n.y&&y<=n.y+n.h);if(item){this.select(item);this.draw()}}
   if(this.pointers.size===1){const q=[...this.pointers.values()][0];this.gesture={start:q,last:q,moved:true}}else if(!this.pointers.size)this.gesture=null},
  select(item){this.selected=item;const box=document.getElementById('mapSelection');box.replaceChildren();box.scrollTop=0;
   if(item.days){const remaining=HomeAccess.remaining(item.id,Robe.days);box.append(document.createTextNode('我的家园 · '+item.title+(remaining?' · 还差 '+remaining+' 天，明天再来':' · 已解锁')));
    if(!remaining){const b=document.createElement('button');b.type='button';b.textContent='带我去';b.dataset.placeGo='';box.appendChild(b);b.onclick=()=>{Sfx.ui();if(!HomeAccess.canEnter(item.id,Robe.days))return;
     if(!window.__world)return;Game.goGuidedHot('home',item.id)}}return}
   const w=window.__world,here=w&&w.mapId===item.id,been=this.visited().has(item.id);
   const title=document.createElement('span');title.textContent=item.title+(here?' · 你在这里':been?' · 已到访':' · 还没去过');box.appendChild(title);
   if(!here){const b=document.createElement('button');b.type='button';b.textContent='带我去';b.dataset.placeGo='';box.appendChild(b);
    b.onclick=()=>{Sfx.ui();Game.goGuidedHot(item.id,null)}}
   const list=activities(item.id),marks=Tasks.activitySnapshot();if(list.length){let later=null;const group=document.createElement('div');group.className='mapActivities';group.setAttribute('aria-label',item.title+'的活动');box.appendChild(group);
    list.forEach(hot=>{const lock=item.id==='home'&&locks.find(n=>n.id===hot.id),remaining=lock?HomeAccess.remaining(lock.id,Robe.days):0,done=Tasks.hotspotDone(item.id,hot,marks),b=document.createElement('button');b.type='button';b.dataset.activityId=hot.id;b.textContent=hot.label+(remaining?' 🔒 · 再登录 '+remaining+' 天':done?' ✓':'');b.setAttribute('aria-label',item.title+'：'+b.textContent+(remaining?'':here||been?'':'，带我走到活动地点'));if(remaining){if(!later){later=document.createElement('details');later.className='mapLater';const summary=document.createElement('summary');summary.textContent='以后可去';later.appendChild(summary);box.appendChild(later)}later.appendChild(b)}else group.appendChild(b);
     b.onclick=()=>{Sfx.ui();if(lock){if(!HomeAccess.canEnter(lock.id,Robe.days)){this.select(lock);this.draw();return}Game.goGuidedHot('home',hot.id);return}Game.goMapActivity(item.id,hot.id)};
    })}
  },
  draw(){const cv=this.cv;if(!cv||!cv.clientWidth||!cv.clientHeight)return;
   const dpr=Math.min(2,window.devicePixelRatio||1),cw=cv.clientWidth,ch=cv.clientHeight;
   if(cv.width!==Math.round(cw*dpr)||cv.height!==Math.round(ch*dpr)){cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);this.clamp()}
   const c=this.ctx,o=this.origin();
   // 远山画在地形层，图标、路径和命中区域共用同一个平移缩放坐标系。
   c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#ece3c8';c.fillRect(0,0,cw,ch);
   c.save();c.scale(cw/100,ch/100);
   for(const [color,points] of [
    ['#d3d9bc',[16,9,12,8,9,1,4,3,12,9,17,11,13,6,8,4,11]],
    ['#b1c1a9',[10,19,18,28,22,19,11,16,19,24,21,26,18,17,23,10,8]],
    ['#97ad99',[27,29,34,41,40,31,28,32,40,38,41,35,30,33,28,26,24]]
   ]){c.fillStyle=color;c.beginPath();c.moveTo(0,100);
    points.forEach((y,i)=>c.lineTo(i*6.25,y));c.lineTo(100,100);c.fill()}
   c.fillStyle='#d5dcc1';c.beginPath();c.moveTo(0,46);c.bezierCurveTo(44,34,69,48,100,36);c.lineTo(100,100);c.lineTo(0,100);c.fill();
   c.fillStyle='#b5c5a5';c.beginPath();c.moveTo(0,59);c.bezierCurveTo(34,74,57,50,100,54);c.lineTo(100,100);c.lineTo(0,100);c.fill();
   c.fillStyle='#8aa289';c.beginPath();c.moveTo(0,91);c.bezierCurveTo(58,84,77,91,100,70);c.lineTo(100,100);c.lineTo(0,100);c.fill();
   c.fillStyle='#3d675a69';
   for(const [x,y,s] of [[0,50,1],[7,53,.7],[36,32,.5],[91,42,1],[97,45,.75],[46,47,.65],[48,48,1],[88,90,1],[94,88,1.25],[35,103,1],[40,101,.66]]){
    c.save();c.translate(x,y);c.scale(s,s);c.beginPath();
    for(let i=0;i<3;i++){const a=2+i;c.moveTo(0,i*2-10);c.lineTo(-a,i*2-5);c.lineTo(a,i*2-5);c.closePath()}
    c.fill();c.fillRect(-.4,-1,.8,2);c.restore()
   }
   c.restore();c.translate(o.x,o.y);c.scale(o.s,o.s);
   // 两条上山路分别从山脚出发，家园在独立支路上。
   c.lineCap='round';c.lineJoin='round';c.beginPath();
   c.moveTo(186,790);c.bezierCurveTo(200,670,140,620,190,480);c.bezierCurveTo(258,305,150,350,186,170);
   c.bezierCurveTo(388,88,438,240,735,162);
   c.moveTo(186,790);c.bezierCurveTo(410,740,342,525,734,520);
   c.moveTo(186,790);c.bezierCurveTo(320,775,357,826,535,813);
   c.lineWidth=23;c.strokeStyle='#826f4e';c.stroke();
   c.lineWidth=15;c.strokeStyle='#fff1c9';c.stroke();
   const visited=this.visited();nodes.forEach(n=>this.drawNode(c,n,visited,o.s));
  },
  drawNode(c,n,visited,z=this.origin().s){
   const w=window.__world,here=w&&w.mapId===n.id,chosen=(this.selected?.days?'home':this.selected?.id)===n.id;
   const ms=MAPS[n.id],tex=w&&w.textures.get(ms.key),compact=z<.235;
   const preview=this.preview;
   if(chosen&&tex&&preview?.clientWidth&&preview.dataset.view!==n.id){
    preview.width=ms.w;preview.height=ms.h;preview.dataset.view=n.id;
    preview.style.objectPosition='50% '+(n.focus<.3?0:Math.round(n.focus*100))+'%';
    preview.getContext('2d')?.drawImage(tex.getSourceImage(),0,0,ms.w,ms.h)
   }
   const label=compact?n.short:n.id==='east'?'东院':n.id==='foot'?'山脚':n.id==='home'?'家园':n.title,cap=compact?100:80,vh=n.h-cap;
   c.save();c.translate(n.x,n.y);
   c.fillStyle=chosen?'#943c2c':'#163e34';c.strokeStyle=chosen?'#fff5cf':'#ddc689';c.lineWidth=chosen?12:7;
   c.beginPath();c.roundRect(0,0,n.w,n.h,18);c.fill();c.stroke();
   // 保留当前访客的地图坐标。其他窗景取建筑主体，避免原先横向留白和地名挡住位置标记。
   const scale=n.w/ms.w,slice=vh/scale,hero=here&&w.hero;
   const focus=hero?hero.y:ms.h*n.focus;
   const sy=Math.max(0,Math.min(ms.h-slice,focus-slice/2));
   c.save();c.beginPath();c.roundRect(6,6,n.w-12,vh-6,[13,13,0,0]);c.clip();
   c.fillStyle='#697864';c.fillRect(0,0,n.w,vh);
   if(tex){c.globalAlpha=(visited.has(n.id)||here) ? .95 : .58;
    c.drawImage(tex.getSourceImage(),0,sy,ms.w,slice,0,0,n.w,vh)}
   c.restore();
   const size=Math.min((n.w-12)/label.length,Math.max(30,(compact?12:14)/z));
   c.fillStyle='#fff3d4';c.textAlign='center';c.textBaseline='middle';c.font='600 '+size+'px "LXGW WenKai Sub","Kaiti SC",serif';
   c.fillText(label,n.w/2,vh+cap/2,n.w-12);
   if(hero){
    const r=Math.max(16,Math.min(30,6/z)),pad=r+9;
    const x=Math.min(n.w-pad,Math.max(pad,hero.x*scale)),y=Math.min(vh-pad,Math.max(pad,(hero.y-sy)*scale));
    c.translate(x,y);c.rotate(({up:-Math.PI/2,right:0,down:Math.PI/2,left:Math.PI})[w.face]||0);
    c.fillStyle='#bd392a';c.strokeStyle='#fff7da';c.lineWidth=r*.32;
    c.beginPath();c.moveTo(r,0);c.lineTo(-r,-r*.74);c.lineTo(-r*.63,0);c.lineTo(-r,r*.74);c.closePath();c.fill();c.stroke()
   }
   c.restore()
  }
 };
 window.Panorama=P;
})();
