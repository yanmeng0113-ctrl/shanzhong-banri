// 山中全景：使用既有场景画面与程序绘制的山路，不生成新美术。
(function(){
 const W=960,H=970, nodes=[
  {id:'court',x:95,y:40,w:230,h:255,title:'云栖小院'},
  {id:'east',x:570,y:40,w:250,h:255,title:'东院 · 抄经堂'},
  {id:'outer',x:95,y:350,w:230,h:255,title:'山门外'},
  {id:'foot',x:95,y:665,w:230,h:255,title:'山脚岔路口'},
  {id:'dao',x:570,y:450,w:250,h:255,title:'青崖小观'},
  {id:'home',x:350,y:650,w:180,h:255,title:'我的家园'}
 ];
 // 解锁信息只用于家园内活动与快捷按钮，不再在旧小院旁绘制第二组地点。
 const locks=[{id:'hut',title:'我的小屋',days:3},{id:'field',title:'我的田',days:7}];
 const shortNames={hall:'木鱼',slips:'求签',pond:'钓鱼',bell:'撞钟',sweep:'扫叶',copy:'抄经',zen:'禅堂',bamboo:'听雨',wild:'采药',taiji:'晨练',herb:'药圃',dan:'丹房',star:'观星',qin:'祈愿亭',qian:'今日一句',jingshi:'静室',hut:'小屋',field:'田'};
 const activities=id=>(MAPS[id].hotspots||[]).filter(h=>(h.game||h.qian||h.wild||h.slips)&&(id==='home'||(h.id!=='hut'&&h.id!=='field')));
 const P={
  init(){
   this.cv=document.getElementById('mapCv');this.ctx=this.cv.getContext('2d');this.pointers=new Map();this.zoom=1;this.ox=0;this.oy=0;
   if(typeof ResizeObserver==='function')new ResizeObserver(()=>this.draw()).observe(this.cv);
   this.cv.addEventListener('wheel',e=>{e.preventDefault();const p=this.point(e);this.zoomAt(e.deltaY<0?1.16:1/1.16,p.x,p.y)},{passive:false});
   this.cv.addEventListener('pointerdown',e=>this.down(e));
   this.cv.addEventListener('pointermove',e=>this.move(e));
   this.cv.addEventListener('pointerup',e=>this.up(e));
   this.cv.addEventListener('pointercancel',e=>this.up(e,true));
   document.getElementById('mapZoomIn').onclick=()=>this.zoomAt(1.25,this.cv.clientWidth/2,this.cv.clientHeight/2);
   document.getElementById('mapZoomOut').onclick=()=>this.zoomAt(.8,this.cv.clientWidth/2,this.cv.clientHeight/2);
   document.getElementById('mapReset').onclick=()=>this.reset();
   document.getElementById('mapLockHut').onclick=()=>this.select(locks[0]);
   document.getElementById('mapLockField').onclick=()=>this.select(locks[1]);
   document.getElementById('mapDirectoryToggle').onclick=e=>{const b=e.currentTarget,body=document.getElementById('mapBody'),open=b.getAttribute('aria-expanded')==='true';body.classList.toggle('hidden',open);b.setAttribute('aria-expanded',String(!open));b.textContent=open?'展开全部地点':'收起全部地点';this.draw()};
   document.getElementById('mapMute').onclick=()=>Sfx.setMuted(!Sfx.muted);
   document.getElementById('mapExit').onclick=()=>{document.getElementById('map').classList.add('hidden');Game._mapOpen=false;Game.exit()};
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
  open(){this.selected=null;this.invalidateVisits();this.reset();const current=nodes.find(n=>n.id===window.__world?.mapId);if(current)this.select(current);else document.getElementById('mapSelection').textContent='点选地图中的地点，或从下面选择活动';this.updateLocks();this.syncMute()},
  refreshSelected(){if(!this.selected)return;const box=document.getElementById('mapSelection'),active=document.activeElement,inside=box.contains(active),id=inside&&active.dataset.activityId,place=inside&&active.hasAttribute('data-place-go');
   this.select(this.selected);if(id){const next=[...box.querySelectorAll('[data-activity-id]')].find(b=>b.dataset.activityId===id);if(next){const fold=next.closest?.('details');if(fold)fold.open=true;next.focus({preventScroll:true})}}else if(place){const next=box.querySelector('[data-place-go]');if(next)next.focus({preventScroll:true})}},
  syncMute(){const b=document.getElementById('mapMute');b.setAttribute('aria-pressed',String(!!Sfx.muted));b.textContent=Sfx.muted?'开声音':'静音'},
  updateLocks(){locks.forEach(item=>{const b=document.getElementById(item.id==='hut'?'mapLockHut':'mapLockField'),remaining=HomeAccess.remaining(item.id,Robe.days),status=remaining?'再登录 '+remaining+' 天':'已解锁 · 家园入口';b.textContent=(remaining?'🔒 ':'')+item.title+' · '+status;b.setAttribute('aria-label',item.title+'，'+status)});const future=document.getElementById('mapFuture'),summary=future?.querySelector?.('summary');if(summary){const left=locks.filter(item=>HomeAccess.remaining(item.id,Robe.days)>0).length;summary.textContent=left===2?'以后可去 · 家园与田':left?'家园与田 · 还有待解锁去处':'家园与田 · 均已解锁'}},
  reset(){this.zoom=1;this.ox=0;this.oy=0;this.pointers.clear();this.gesture=null;this.draw()},
  point(e){const r=this.cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}},
  base(){return Math.min(this.cv.clientWidth/W,this.cv.clientHeight/H)*.95},
  origin(){const s=this.base()*this.zoom;return{x:(this.cv.clientWidth-W*s)/2+this.ox,y:(this.cv.clientHeight-H*s)/2+this.oy,s}},
  zoomAt(f,x,y){const old=this.origin(),next=Math.max(1,Math.min(4,this.zoom*f));if(next===this.zoom)return;
   const wx=(x-old.x)/old.s,wy=(y-old.y)/old.s;this.zoom=next;
   const o=this.origin();this.ox+=x-(o.x+wx*o.s);this.oy+=y-(o.y+wy*o.s);this.clamp();this.draw()},
  clamp(){const b=this.base()*this.zoom;const maxX=Math.max(0,(W*b-this.cv.clientWidth)/2+this.cv.clientWidth*.35),maxY=Math.max(0,(H*b-this.cv.clientHeight)/2+this.cv.clientHeight*.35);
   this.ox=Math.max(-maxX,Math.min(maxX,this.ox));this.oy=Math.max(-maxY,Math.min(maxY,this.oy))},
  down(e){e.preventDefault();this.cv.setPointerCapture(e.pointerId);const p=this.point(e);this.pointers.set(e.pointerId,p);
   if(this.pointers.size===1)this.gesture={start:p,last:p,moved:false};
   else if(this.pointers.size===2){const a=[...this.pointers.values()];this.gesture={pinch:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),moved:true}}},
  move(e){if(!this.pointers.has(e.pointerId))return;const p=this.point(e);this.pointers.set(e.pointerId,p);const g=this.gesture;if(!g)return;
   if(this.pointers.size===2){const a=[...this.pointers.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),mid={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};if(g.pinch)this.zoomAt(d/g.pinch,mid.x,mid.y);g.pinch=d;g.moved=true}
   else if(this.pointers.size===1&&g.last){this.ox+=p.x-g.last.x;this.oy+=p.y-g.last.y;g.last=p;if(Math.hypot(p.x-g.start.x,p.y-g.start.y)>5)g.moved=true;this.clamp();this.draw()}},
  up(e,cancel){if(!this.pointers.has(e.pointerId))return;const p=this.point(e),g=this.gesture;this.pointers.delete(e.pointerId);
   if(!cancel&&this.pointers.size===0&&g&&!g.moved){const o=this.origin(),x=(p.x-o.x)/o.s,y=(p.y-o.y)/o.s;const item=nodes.find(n=>x>=n.x&&x<=n.x+n.w&&y>=n.y&&y<=n.y+n.h);if(item)this.select(item)}
   if(this.pointers.size===1){const q=[...this.pointers.values()][0];this.gesture={start:q,last:q,moved:true}}else if(!this.pointers.size)this.gesture=null},
  select(item){this.selected=item;const box=document.getElementById('mapSelection');box.replaceChildren();
   if(item.days){const remaining=HomeAccess.remaining(item.id,Robe.days);box.append(document.createTextNode('我的家园 · '+item.title+(remaining?' · 还差 '+remaining+' 天，明天再来':' · 已解锁')));
    if(!remaining){const b=document.createElement('button');b.type='button';b.textContent='带我去';b.dataset.placeGo='';box.appendChild(b);b.onclick=()=>{Sfx.ui();if(!HomeAccess.canEnter(item.id,Robe.days))return;
     if(!window.__world)return;Game.goGuidedHot('home',item.id)}}return}
   const w=window.__world,here=w&&w.mapId===item.id,been=this.visited().has(item.id);
   const title=document.createElement('span');title.textContent=item.title+(here?' · 你在这里':been?' · 已到访':' · 还没去过');box.appendChild(title);
   if(!here){const b=document.createElement('button');b.type='button';b.textContent='带我去';b.dataset.placeGo='';box.appendChild(b);
    b.onclick=()=>{Sfx.ui();Game.goGuidedHot(item.id,null)}}
   const list=activities(item.id),marks=Tasks.activitySnapshot();if(list.length){let later=null;const group=document.createElement('div');group.className='mapActivities';group.setAttribute('aria-label',item.title+'的活动');box.appendChild(group);
    list.forEach(hot=>{const lock=item.id==='home'&&locks.find(n=>n.id===hot.id),remaining=lock?HomeAccess.remaining(lock.id,Robe.days):0,done=Tasks.hotspotDone(item.id,hot,marks),b=document.createElement('button');b.type='button';b.dataset.activityId=hot.id;b.textContent=hot.label+(remaining?' 🔒 · 再登录 '+remaining+' 天':done?' ✓':'');b.setAttribute('aria-label',item.title+'：'+b.textContent+(remaining?'':here||been?'':'，带我走到活动地点'));if(remaining){if(!later){later=document.createElement('details');later.className='mapLater';const summary=document.createElement('summary');summary.textContent='以后可去';later.appendChild(summary);box.appendChild(later)}later.appendChild(b)}else group.appendChild(b);
     b.onclick=()=>{Sfx.ui();if(lock){if(!HomeAccess.canEnter(lock.id,Robe.days)){this.select(lock);return}Game.goGuidedHot('home',hot.id);return}Game.goMapActivity(item.id,hot.id)};
    })}
  },
  draw(){const cv=this.cv;if(!cv||!cv.clientWidth||!cv.clientHeight)return;const dpr=Math.min(2,window.devicePixelRatio||1),cw=cv.clientWidth,ch=cv.clientHeight;
   if(cv.width!==Math.round(cw*dpr)||cv.height!==Math.round(ch*dpr)){cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr)}
   const c=this.ctx;c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#26372a';c.fillRect(0,0,cw,ch);const o=this.origin();c.translate(o.x,o.y);c.scale(o.s,o.s);
   c.fillStyle='#334936';c.fillRect(0,0,W,H);
   c.strokeStyle='#c6a270';c.lineWidth=18;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(210,790);c.lineTo(210,475);c.lineTo(210,170);c.lineTo(690,170);c.moveTo(210,790);c.lineTo(480,790);c.lineTo(480,575);c.lineTo(690,575);c.stroke();
   c.strokeStyle='#e7d3aa';c.lineWidth=4;c.setLineDash([7,12]);c.stroke();c.setLineDash([]);
   c.strokeStyle='#c6a270';c.lineWidth=5;
   // 家园只从山脚岔路口连接，小屋与田的锁态画在家园活动内。
   c.beginPath();c.moveTo(325,790);c.lineTo(350,790);c.stroke();
   const visited=this.visited();nodes.forEach(n=>this.drawNode(c,n,visited));
  },
  drawNode(c,n,visited){const w=window.__world,here=w&&w.mapId===n.id;
   c.save();c.shadowColor=n.id==='east'?'#ffe1a0':'#101d15';c.shadowBlur=n.id==='east'?30:12;c.fillStyle='#e6d1a5';c.beginPath();c.roundRect(n.x,n.y,n.w,n.h,16);c.fill();c.restore();
   c.save();c.beginPath();c.roundRect(n.x+5,n.y+5,n.w-10,n.h-10,12);c.clip();c.fillStyle='#566d4d';c.fillRect(n.x+5,n.y+5,n.w-10,n.h-10);
   const tex=w&&w.textures.get(MAPS[n.id].key),ms=MAPS[n.id];const fit=Math.min((n.w-10)/ms.w,(n.h-10)/ms.h),iw=ms.w*fit,ih=ms.h*fit,ix=n.x+(n.w-iw)/2,iy=n.y+(n.h-ih)/2;
   if(tex){const im=tex.getSourceImage();c.globalAlpha=(visited.has(n.id)||here)?0.95:0.58;c.drawImage(im,ix,iy,iw,ih);c.globalAlpha=1}
   c.fillStyle='rgba(23,31,22,.87)';c.fillRect(n.x+5,n.y+n.h-113,n.w-10,108);c.restore();
   // 总览优先把地点名读清。活动说明移到下面可触屏浏览的地点目录。
   const z=this.origin().s,line=Math.max(25,15/z);
   c.fillStyle='#fff0c8';c.textAlign='center';c.font='bold '+line+'px sans-serif';
   const label=n.id==='east'?'东院':n.id==='home'?'家园':n.id==='foot'?'山脚':n.title;
   c.fillText(label,n.x+n.w/2,n.y+n.h-44,n.w-12);
   if(here&&w.hero){const x=ix+iw*w.hero.x/w.M.w,y=iy+ih*w.hero.y/w.M.h,angle={up:-Math.PI/2,right:0,down:Math.PI/2,left:Math.PI}[w.face]||0;
    c.save();c.translate(x,y);c.fillStyle='rgba(255,241,178,'+(.35+.35*Math.sin(performance.now()/280))+')';c.beginPath();c.arc(0,0,25,0,Math.PI*2);c.fill();c.rotate(angle);c.fillStyle='#c83e32';c.strokeStyle='#fff3d2';c.lineWidth=4;c.beginPath();c.moveTo(19,0);c.lineTo(-12,-11);c.lineTo(-12,11);c.closePath();c.fill();c.stroke();c.restore()}
  }
 };
 window.Panorama=P;
})();
