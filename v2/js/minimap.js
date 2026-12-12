// 右上角引导小地图：每张能走动的地图常驻。画当前地图缩略图、玩家位置点、出口和建筑短名、今日小事的目标箭头。
// 手机上小一点、可收起；点小地图展开大图（#map 面板），大图下方列出五个地点，去过的可以一键前往。
(function(){
const LBL={
 outer:{gate:'山门 · 进小院',bottom:'去山脚'},
 court:{hall:'大殿',pond:'池塘',east:['东院 →',-4,-44],bell:'钟楼',sweep:'银杏',exit:'出山门'},
 home:{hut:'小屋',field:'我的田',exit:'回岔路口'},
 east:{copy:'抄经堂',zen:'禅堂',bamboo:'竹林',westgate:'回小院'},
 foot:{up_left:'去佛寺',up_right:'去道观',home:'家园',wild:'草药',stele:'石碑'},
 dao:{taiji:'晨练',herb:'药圃',dan:'丹房',star:'观星台',qin:'琴亭',qian:'香炉',jingshi:['静室',10,-14],exit:'下山'}};
const NPCL={zhiliao:'知了',amo:'阿墨',master:'师父',daozhang:'道长'};
// 今日小事 → [地图, 热点 id 或 npc:id]；只有地图名的表示「到了就算」
const TASK={fish:['court','pond'],bell:['court','bell'],sweep:['court','sweep'],muyu:['court','hall'],copy:['east','copy'],zen:['east','zen'],rain:['east','bamboo'],
 taiji:['dao','taiji'],herb:['dao','herb'],dan:['dao','dan'],star:['dao','star'],qin:['dao','qin'],qin_free:['dao','qin'],jingshi:['dao','jingshi'],qian:['dao','qian'],talk_daozhang:['dao','npc:daozhang'],
 talk_zhiliao:['outer','npc:zhiliao'],gift:['outer','npc:zhiliao'],talk_amo:['court','npc:amo'],talk_master:['east','npc:master'],east:['east',null],dao:['dao',null],wild:['foot','wild']};
function graph(){const g={};Object.entries(MAPS).forEach(([id,M])=>{g[id]=(M.hotspots||[]).filter(h=>h.to).map(h=>({to:h.to,h}))});return g}
function nextHop(from,to){if(from===to)return null;const g=graph(),q=[[from,null]],seen={[from]:1};
 while(q.length){const [n,first]=q.shift();for(const e of g[n]||[]){if(seen[e.to])continue;seen[e.to]=1;const f=first||e.h;if(e.to===to)return f;q.push([e.to,f])}}return null}
const M={
 LBL,TASK,
 el:null,
 init(){this.el=document.getElementById('mini');this.cv=document.getElementById('miniCv');
  document.getElementById('miniTog').onclick=e=>{e.stopPropagation();Sfx.ui();this.setCollapsed(!this.el.classList.contains('min'))};
  this.cv.onclick=e=>{e.stopPropagation();Sfx.ui();Game.openMap()};
  ['pointerdown','touchstart','mousedown'].forEach(t=>this.el.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
  this.setCollapsed(!!Store.get('mini_min',0),true)},
 setCollapsed(v,quiet){this.el.classList.toggle('min',v);document.getElementById('miniTog').textContent=v?'地图 ▾':'–';if(!quiet)Store.set('mini_min',v?1:0)},
 setWorld(w){this.w=w;this.img=w.textures.get(w.M.key).getSourceImage();this.t=0;if(this.cv.clientWidth)this.draw(this.cv,true)},
 // 当前要指的目标：第一件没做完的今日小事。返回 {x,y,label,far}（far=要先出这张图）
 target(view){const w=this.w;if(!w)return null;view=view||Tasks.dailyView();if(!view.verified)return null;const t=view.tasks.find(t=>!t.done&&TASK[t.id]);if(!t)return null;const [map,key]=TASK[t.id];
  if(map!==w.mapId){const h=nextHop(w.mapId,map);if(!h)return null;return{x:h.x+h.w/2,y:h.y+h.h/2,label:t.name,far:true}}
  if(!key)return null;
  if(key.startsWith('npc:')){const n=(w.M.npcs||[]).find(n=>n.id===key.slice(4));return n?{x:n.x,y:n.y-10,label:t.name}:null}
  const h=w.M.hotspots.find(h=>h.id===key);return h?{x:h.x+h.w/2,y:h.y+h.h/2,label:t.name}:null},
 tick(time){if(!this.w||this.el.classList.contains('min'))return;if(time-this.t<90)return;this.t=time;if(this.cv.clientWidth)this.draw(this.cv)},
 // 画到任意 canvas（小地图 / 大图共用）
 draw(cv,resize){const w=this.w;if(!w||!this.img)return;const Mp=w.M,big=cv.id!=='miniCv';
  const cssW=cv.clientWidth||(big?320:88),cssH=Math.round(cssW*Mp.h/Mp.w),dpr=Math.min(3,window.devicePixelRatio||1);
  if(resize||cv.width!==Math.round(cssW*dpr)){cv.width=Math.round(cssW*dpr);cv.height=Math.round(cssH*dpr);cv.style.height=cssH+'px'}
  const c=cv.getContext('2d'),s=cv.width/Mp.w;c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=true;c.globalAlpha=1;c.drawImage(this.img,0,0,cv.width,cv.height);
  c.fillStyle='rgba(20,24,20,.18)';c.fillRect(0,0,cv.width,cv.height);c.setTransform(s,0,0,s,0,0);
  const fs=(big?11:8.5)*dpr/s;c.font='600 '+fs+'px "LXGW WenKai Sub","KaiTi",serif';c.textAlign='center';c.textBaseline='middle';
  const pill=(txt,x,y,bg,fg)=>{const tw=c.measureText(txt).width+fs*.6,th=fs*1.35;x=Math.max(tw/2+2/s,Math.min(Mp.w-tw/2-2/s,x));y=Math.max(th/2,Math.min(Mp.h-th/2,y));
   c.fillStyle=bg;c.beginPath();c.roundRect?c.roundRect(x-tw/2,y-th/2,tw,th,th/2):c.rect(x-tw/2,y-th/2,tw,th);c.fill();c.fillStyle=fg;c.fillText(txt,x,y+fs*.05)};
  const L=LBL[w.mapId]||{};
  (Mp.hotspots||[]).forEach(h=>{let t=L[h.id],ox=0,oy=0;if(!t)return;if(Array.isArray(t))[t,ox,oy]=t;pill(t,h.x+h.w/2+ox,h.y+h.h/2+oy,h.to?'rgba(58,44,34,.92)':'rgba(29,35,29,.82)',h.to?'#ffd896':'#fff3d6')});
  if(big)(Mp.npcs||[]).forEach(n=>pill(NPCL[n.id]||'',n.x,n.y-16,'rgba(29,35,29,.7)','#e9e1cc'));
  const hx=w.hero.x,hy=w.hero.y-6,tg=this.target(),ph=(performance.now()/600)%1;
  if(tg){const r=(big?10:14)/s*dpr*(1+ph*.6);c.strokeStyle='rgba(255,216,150,'+(1-ph)+')';c.lineWidth=2*dpr/s;c.beginPath();c.arc(tg.x,tg.y,r,0,7);c.stroke();
   const dx=tg.x-hx,dy=tg.y-hy,d=Math.hypot(dx,dy),R=(big?9:7)*dpr/s;
   if(d>R*3.2){const ux=dx/d,uy=dy/d,len=Math.min(d-R*1.8,R*(big?5:4.2)),ax=hx+ux*(R*1.3),ay=hy+uy*(R*1.3),bx=ax+ux*len,by=ay+uy*len;
    c.strokeStyle='#ffd896';c.fillStyle='#ffd896';c.lineWidth=2.4*dpr/s;c.lineCap='round';c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
    const hw=R*.9;c.beginPath();c.moveTo(bx+ux*hw,by+uy*hw);c.lineTo(bx-uy*hw*.8-ux*hw*.3,by+ux*hw*.8-uy*hw*.3);c.lineTo(bx+uy*hw*.8-ux*hw*.3,by-ux*hw*.8-uy*hw*.3);c.closePath();c.fill()}}
  const pr=(big?5:4)*dpr/s;c.fillStyle='#fff3d6';c.beginPath();c.arc(hx,hy,pr*1.45,0,7);c.fill();c.fillStyle='#d9483b';c.beginPath();c.arc(hx,hy,pr,0,7);c.fill();
  this.lastTarget=tg},
};
window.Mini=M;window.MiniNextHop=nextHop;
})();
