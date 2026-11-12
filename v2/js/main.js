// 启动、登录、HUD、行囊、小游戏切换。
class BootScene extends Phaser.Scene{
 constructor(){super('Boot')}
 preload(){
  const w=this.scale.width,h=this.scale.height;const t=this.add.text(w/2,h/2,'载入中…',{fontSize:'14px',color:'#c9bda2'}).setOrigin(.5);
  this.load.on('progress',p=>t.setText('载入中… '+Math.round(p*100)+'%'));
  this.load.image('map_outer','assets/map_outer.png');this.load.image('map_court','assets/map_court.png');
  this.load.image('hero_src','assets/hero_sheet.png');this.load.image('hero_mask','assets/hero_robe_mask.png');
  this.load.image('map_east','assets/map_east.png');
  ['hall','bell','copy','zen','rain'].forEach(k=>this.load.image('bg_'+k,'assets/bg_'+k+'.png'));
  ['bell','ram','muyu','mallet','broom','brush','ink','cushion','fern_pot','leaf_ginkgo','leaf_brown','leaf_bamboo'].forEach(k=>this.load.image('spr_'+k,'assets/spr/'+k+'.png'));
  ['grass','flower_w','flower_p','rocks','shrub','moss','steps','fern','shoots'].forEach(k=>this.load.image('d_'+k,'assets/spr/d_'+k+'.png'));
  this.load.image('sit_src','assets/hero_sit.png');this.load.image('sit_mask','assets/hero_sit_mask.png');
  this.load.image('npc_monk','assets/spr/monk.png');this.load.image('npc_master','assets/spr/master.png');
  this.load.image('cat_sit','assets/spr/cat_sit.png');this.load.image('cat_lie','assets/spr/cat_lie.png');
  FISH.forEach(f=>this.load.image('fish_'+f.id,'assets/fish/fish_'+f.id+'.png'));
  // 里程碑 4：山脚、道观及其玩法
  this.load.image('map_foot','assets/map_foot.png');this.load.image('map_dao','assets/map_dao.png');
  ['star','qin','dan','jingshi'].forEach(k=>this.load.image('bg_'+k,'assets/bg_'+k+'.png'));
  ['jingchuang','xianglu','stove','plot','h_seed','h_young','h_mint','h_ju','h_ai','h_jyh','p_tea','p_sachet','p_herb','p_seed','p_basket'].forEach(k=>this.load.image('spr_'+k,'assets/spr/'+k+'.png'));
  this.load.image('npc_daozhang','assets/spr/daozhang_npc.png');
  this.load.spritesheet('daozhang','assets/spr/daozhang.png',{frameWidth:56,frameHeight:56});
  this.load.image('lian_src','assets/hero_lian.png');this.load.image('lian_mask','assets/hero_lian_mask.png');
 }
 create(){window.__booted=true;Game.ui.showLogin()}
}
const $=id=>document.getElementById(id);
const Game={
 game:null,started:false,mg:null,
 ui:{
  _blocked:false,
  blocked(ignoreMg){return !Game.started||!$('qian').classList.contains('hidden')||!$('slip').classList.contains('hidden')||!$('result').classList.contains('hidden')||!$('bag').classList.contains('hidden')||!$('map').classList.contains('hidden')||Dialog.open||(!ignoreMg&&!!Game.mg)},
  // Z5：所有小游戏结束时的统一结果卡（成功/失败、收获、每日任务是否打勾）
  result(o){
    o=o||{};
    $('resTitle').textContent=o.ok?'完成了':'还差一点';
    $('resWhy').textContent=o.why||'';
    const got=o.got||[];
    $('resGot').innerHTML=got.length?got.map(g=>'<div class="rg">'+g+'</div>').join(''):'<div class="rg dim">这次没有新的收获</div>';
    let html='';
    if(o.taskId){
      const L=Tasks.list(),t=L.find(x=>x.id===o.taskId),n=L.filter(x=>x.done).length;
      if(!t) html='<div class="rt">「'+((Tasks.POOL.find(p=>p.id===o.taskId)||{}).name||o.taskId)+'」不在今天的三件小事里</div>';
      else if(t.done) html='<div class="rt ok">每日任务已打勾 · '+t.name+'（'+n+'/3）</div>';
      else html='<div class="rt">每日任务还没完成 · '+t.name+'（'+n+'/3）</div>';
    }
    if(o.extra) html+='<div class="rx">'+o.extra+'</div>';
    $('resTask').innerHTML=html;
    $('result').classList.remove('hidden');
    Game.renderBag&&Game.renderBag();
    Game.renderTasks&&Game.renderTasks();
  },
  closeResult(){$('result').classList.add('hidden')},
  showLogin(){const n=Store.get('nick','');$('nick').value=n;$('login').classList.remove('hidden');$('hud').classList.add('hidden');
    $('enter').textContent=n?'继续，'+n:'进入';document.querySelector('#login h1').textContent='山中半日'},
  setPlace(p){$('place').textContent='· '+p},
  setAct(s){const b=$('act');if(!s){b.classList.add('hidden');return}b.textContent=s.label;b.classList.remove('hidden');b.classList.toggle('info',!!s.info)},
  act(){const w=window.__world;if(w&&w.hot&&Game.started&&!Game.mg)w.trigger(w.hot)},
  joyShow(x,y){const j=$('joy');j.style.left=x+'px';j.style.top=(y)+'px';j.classList.remove('hidden');Game.ui.joyKnob(0,0)},
  joyKnob(dx,dy){$('knob').style.transform='translate('+dx+'px,'+dy+'px)'},
  joyHide(){$('joy').classList.add('hidden')},
  toast(html,ms=3200){const el=$('toast');el.innerHTML=html;el.style.top=$('mg').classList.contains('hidden')?'':'calc(92px + env(safe-area-inset-top))';el.classList.add('on');clearTimeout(Game.ui._tt);Game.ui._tt=setTimeout(()=>el.classList.remove('on'),ms)},
  hint(t){const h=$('hint');if(!t){h.classList.add('hidden');return}h.textContent=t;h.classList.remove('hidden')},
  mgOpen(title,info,btns){$('mg').classList.remove('hidden');$('mgTitle').textContent=title;Game.ui.mgInfo(info);Game.ui.mgBtns(btns);$('hud').classList.add('hidden');$('act').classList.add('hidden');Game.ui.hint('')},
  mgInfo(t){$('mgInfo').textContent=t},
  mgBtns(list){const r=$('mgBtnRow');r.innerHTML='';list.forEach(b=>{const e=document.createElement('button');e.textContent=b.label;e.dataset.id=b.id;if(b.ghost)e.className='ghost'+(b.on?' on':'');
    e.addEventListener('pointerdown',ev=>{ev.stopPropagation()});e.onclick=ev=>{ev.stopPropagation();Sfx.ui();Game.ui.onMgBtn&&Game.ui.onMgBtn(b.id)};r.appendChild(e)})},
  mgClose(){$('mg').classList.add('hidden');$('subtitle').innerHTML='';Game.ui.onMgBtn=null;$('hud').classList.remove('hidden')},
 },
 enter(){
  const n=$('nick').value.trim();if(!n){$('nickErr').textContent='先写个昵称吧（1–12 个字）';return}
  if([...n].length>12){$('nickErr').textContent='昵称最多 12 个字';return}
  $('nickErr').textContent='';Store.set('nick',n);$('nickname').textContent=n;
  Sfx.unlock();                       // 首次点击后才开声音
  $('login').classList.add('hidden');$('hud').classList.remove('hidden');
  Robe.init(Store.recordLogin());Tasks.state();Game.started=true;Game.renderBag();
  const sc=Game.game.scene;['World',...Object.values(Game.MG)].forEach(k=>(sc.isActive(k)||sc.isSleeping(k))&&sc.stop(k));
  Game._needUnlock=true;sc.start('World',{map:'outer'});
  const touch=matchMedia('(pointer:coarse)').matches;
  Game.ui.hint(touch?'点地面或拖动即可走动 · 右上小地图标着能去的地方':'方向键 / WASD 或点地面走动 · 空格互动 · 右上小地图标着能去的地方');
  setTimeout(()=>Game.ui.hint(''),12000);
  if(!Store.get('coach_done',0))Game.coach(touch);
  if(Store.get('visits',0)===0)Game.ui.toast('欢迎，'+n+'。慢慢走，随处看看。');Store.set('visits',Store.get('visits',0)+1);
 },
 // —— 地图：五个地点按山路顺序排开；游戏里地点没有解锁门槛，所以都能一键前往，没去过的标「还没去过」——
 PLACES:[{id:'dao',name:'青崖小观',sub:'道观',route:'山脚右路上山'},{id:'foot',name:'山脚岔路口',sub:'左路去佛寺，右路去道观',route:'山门外往下走'},
  {id:'outer',name:'山门外',sub:'佛寺「云栖小院」门前',route:'起点'},{id:'court',name:'云栖小院',sub:'佛寺院子',route:'山门外往上进山门'},{id:'east',name:'东院',sub:'抄经堂、禅堂、竹林雨亭',route:'小院右侧往东'}],
 openMap(){$('bag').classList.add('hidden');Game.renderMap();$('map').classList.remove('hidden');Game._mapOpen=true;
  const loop=()=>{if(!Game._mapOpen||$('map').classList.contains('hidden')){Game._mapOpen=false;return}Mini.draw($('mapCv'));requestAnimationFrame(loop)};requestAnimationFrame(loop)},
 renderMap(){const w=window.__world,cur=w&&w.mapId,seen=Store.get('visited',[]);const tg=Mini.target();
  $('mapSub').textContent=(w?w.M.name:'')+(tg?' · 金色箭头：'+tg.label+(tg.far?'（先从这里出去）':''):' · 今日小事都做完了');Mini.draw($('mapCv'),true);
  const acts=id=>{const M=MAPS[id],vis=id===cur||seen.includes(id);
    const hs=(M.hotspots||[]).filter(h=>h.game||h.qian||h.wild||h.slips);
    if(!hs.length)return '走走看看';
    return hs.map(h=>{const short=h.label.split(' · ').pop();
     return vis?'<button type="button" class="mpAct" data-map="'+id+'" data-hot="'+h.id+'">'+short+'</button>':'<span class="mpAct dim">'+short+'</span>'}).join('')};
  $('mapBody').innerHTML='<div class="mapRoute">'+Game.PLACES.map((p,i)=>{const here=p.id===cur,been=seen.includes(p.id);
   return (i?'<div class="mapLink">│</div>':'')+'<div class="mapPl'+(here?' here':'')+'"><div class="mpN">'+p.name+' <small>'+p.sub+'</small>'+(here?'<span class="tag">你在这里</span>':'')+'</div>'
    +'<div class="mpA">'+(acts(p.id)||'走走看看')+'</div><div class="mpR">怎么走：'+p.route+'</div>'+(here?'':(been?'<button class="mpGo" data-go="'+p.id+'">前往</button>':'<button class="mpGo" disabled>还没去过</button>'))+'</div>'}).join('')+'</div>';
  $('mapBody').querySelectorAll('.mpGo[data-go]').forEach(b=>b.onclick=e=>{e.stopPropagation();Sfx.ui();Game.travel(b.dataset.go)});
  $('mapBody').querySelectorAll('.mpAct[data-hot]').forEach(b=>b.onclick=e=>{e.stopPropagation();Sfx.ui();Game.goHot(b.dataset.map,b.dataset.hot)})},
 // 点地图上的活动：切到该场景并走到入口（到了再自动互动）
 goHot(mapId,hotId){
  const run=()=>{const w=window.__world;if(!w||w.mapId!==mapId)return;const s=(w.hots||[]).find(h=>h.id===hotId);if(!s)return;
   const x=s.x+s.w/2,y=s.y+s.h+6;w.target={x,y,after:()=>{w.hot=s;Game.ui.setAct(s);w.trigger(s)}};w.ring&&w.ring(x,y)};
  $('map').classList.add('hidden');Game._mapOpen=false;
  const w=window.__world;
  if(w&&w.mapId===mapId&&!Game.mg){run();return}
  if(!Store.get('visited',[]).includes(mapId)){Game.ui.toast('还没去过那里');return}
  Game._afterTravel=run;Game.travel(mapId)},
 travel(id){const w=window.__world;$('map').classList.add('hidden');Game._mapOpen=false;if(!Store.get('visited',[]).includes(id))return;if(!w||Game.mg||!MAPS[id])return;Sfx.door&&Sfx.door();
  w.cameras.main.fadeOut(300,20,24,20);w.time.delayedCall(320,()=>w.scene.restart({map:id}))},
 // —— 第一次进入：居中提示卡（不挡点击），点「知道了」或走出一小段就收起 ——
 coach(touch){$('coachTxt').innerHTML=(touch?'<p>· <b>轻点地面</b>：走过去</p><p>· <b>按住拖动</b>：像摇杆一样走</p>':'<p>· <b>方向键 / WASD</b> 或 <b>点地面</b>：走动</p>')
   +'<p>· 走到门口、人或物件旁，下面会出现按钮，点一下就进去 / 互动</p><p>· 右上 <b>小地图</b>：红点是你，金色箭头指向今日小事；点开看大图</p>';$('coach').classList.remove('hidden');Game._coachT=performance.now()},
 coachDone(){$('coach').classList.add('hidden');Store.set('coach_done',1)},
 onWorldReady(w){Mini.setWorld(w);const v=Store.get('visited',[]);if(!v.includes(w.mapId)){v.push(w.mapId);Store.set('visited',v)}w.robe.apply(Robe.cur,Robe.cur,1);if(Game._needUnlock){Game._needUnlock=false;Game.maybeUnlock()}
  if(Game._afterTravel){const f=Game._afterTravel;Game._afterTravel=null;w.time.delayedCall(280,f)}
  if(w.mapId==='dao'&&!Store.get('dao_guide'))Game.daoGuide(0)},
 daoGuide(step){
  const steps=[
   {h:'道观里可以做什么',t:'闪着「！」和脚下光斑的地方都可以互动：跟道长做八段锦、进丹房、去药圃、上观星台、在琴亭抄经或抚琴。'},
   {h:'走近就会出现按钮',t:'走到跟前，屏幕上会出现「练八段锦」「进丹房」这样的按钮，点一下就开始。'},
   {h:'也可以用地图带路',t:'打开「山中地图」，点活动名称，会自动带你走过去。'}
  ];
  if(step>=steps.length){Game.daoGuideDone();return}
  $('daoGh').textContent=steps[step].h;$('daoGt').textContent=steps[step].t;$('daoGn').textContent=(step+1)+' / 3';
  $('daoNext').onclick=()=>{Sfx.ui();Game.daoGuide(step+1)};
  $('daoSkip').onclick=()=>{Sfx.ui();Game.daoGuideDone()};
  $('daoGuide').classList.remove('hidden')},
 daoGuideDone(){$('daoGuide').classList.add('hidden');Store.set('dao_guide',1)},
 maybeUnlock(){const p=Robe.pending||[];if(!p.length)return;Robe.markSeen();
  const w=window.__world;setTimeout(()=>{w.celebrate(p);const names=p.map(t=>'<b>'+t.name+'</b>').join('、');
   Game.ui.toast('累计登录 '+Robe.days+' 天 · 解锁新袍色 '+names+'<br><span style="font-size:12px;opacity:.8">已换上「'+p[p.length-1].name+'」，可在「行囊」里随时切换</span>',4200)},500)},
 setRobe(t,anim){const from=Robe.cur;Robe.cur=t;Store.set('robe',t.id);const w=window.__world;
  if(w&&w.scene.isActive()){if(anim)w.robeTween(from,t);else w.robe.apply(t,t,1)}else if(w&&w.robe)w.robe.apply(t,t,1);Game.renderBag()},
 renderBag(){const un=Robe.unlocked();$('robeSub').textContent='累计登录 '+Robe.days+' 天'+(Store.TEST?'（测试 ?days='+Robe.days+'）':'')+' · 登录满指定天数解锁新袍色';
  const L=$('robeList');L.innerHTML='';Robe.TIERS.forEach(t=>{const ok=un.includes(t),cur=Robe.cur.id===t.id;const d=document.createElement('div');d.className='sw'+(ok?'':' lock')+(cur?' cur':'');d.dataset.id=t.id;
   d.innerHTML='<span class="chip" style="background:'+Robe.chipColor(t)+'">'+(ok?'':'🔒')+'</span><span class="nm">'+t.name+'</span><span class="cd">'+(ok?(cur?'穿着中':'点击换上'):'累计登录 '+t.days+' 天解锁<br>还差 '+(t.days-Robe.days)+' 天')+'</span>';
   if(ok)d.onclick=()=>{if(!cur){Sfx.ui();Game.setRobe(t,true)}};L.appendChild(d)});
  Game.refreshFish();Game.renderTasks();Dao.renderTab();Slips.renderBook()},
 renderTasks(){const L=Tasks.list(),n=L.filter(t=>t.done).length;$('taskSub').textContent=Tasks.state().date+' · 今日小事 '+n+'/3 · 每天按日期换新';const by=Sit.by();$('sitTotal').innerHTML='累计静坐 <b>'+Sit.fmt(Sit.total())+'</b><small>禅堂 '+Sit.fmt(by.zen||0)+' · 竹林 '+Sit.fmt(by.rain||0)+'</small>';
  $('taskList').innerHTML=L.map(t=>'<div class="task'+(t.done?' done':'')+'" data-id="'+t.id+'"><span class="ck">'+(t.done?'✓':'')+'</span><span>'+t.name+'</span></div>').join('')},
 refreshFish(){const book=Store.get('fishbook',{});const n=FISH.filter(f=>book[f.id]).length;$('fishSub').textContent='已收集 '+n+' / '+FISH.length+' 种（在小院池塘钓鱼）';
  const G=$('fishList');G.innerHTML='<div class="fishgrid"></div>';const g=G.firstChild;
  FISH.forEach(f=>{const e=book[f.id];const c=document.createElement('div');c.className='fc'+(e?'':' un');c.appendChild(fishImg(f,!e));
   c.insertAdjacentHTML('beforeend','<div>'+(e?f.name:'？？？')+'</div><small>'+(e?'钓到 '+e.n+' 次 · 最大 '+e.max+'cm':(f.rare>=3?'稀有':'尚未遇见'))+'</small>');g.appendChild(c)})},
 onCanvas(p){const t=p&&p.event&&p.event.target;return !t||t.tagName==='CANVAS'}, // 只认落在画布上的点按（DOM 按钮上的按下不算）
 pointerWorld(scene,p){
  const cam=scene.cameras.main,canvas=scene.game.canvas,r=canvas.getBoundingClientRect();
  let sx,sy;const ev=p.event||p.originalEvent;
  if(ev&&typeof ev.clientX==='number'&&r.width&&r.height){
   sx=(ev.clientX-r.left)*(scene.scale.width/r.width);
   sy=(ev.clientY-r.top)*(scene.scale.height/r.height);
  }else{sx=p.x;sy=p.y}
  return cam.getWorldPoint(sx,sy);
 },
 MG:{fishing:'Fishing',muyu:'Muyu',bell:'Bell',sweep:'Sweep',copy:'Copy',zen:'Zen',rain:'Rain',taiji:'Taiji',herb:'Herb',dan:'Dan',star:'Star',qin:'Qin',jingshi:'Jingshi'},
 startMinigame(id){Game.ui.closeResult&&Game.ui.closeResult();const fr=document.getElementById('fishRule');if(fr)fr.remove();const sc=Game.game.scene;Game.mg=id;Game.ui.setAct(null);sc.sleep('World');sc.run(Game.MG[id])},
 endMinigame(){const sc=Game.game.scene;if(!Game.mg)return;const k=Game.MG[Game.mg];sc.stop(k);Game.mg=null;Game.ui.mgClose();Game.ui.closeResult&&Game.ui.closeResult();const fr=document.getElementById('fishRule');if(fr)fr.remove();sc.wake('World');
  const w=sc.getScene('World');Sfx.ambient(w.M.ambient);Sfx.music(w.mapId);w.hot=null;if(w.M.plots)w.drawPlots()},
 exit(){Game.started=false;if(Dialog.open)Dialog.close();if(Game.mg){Game.endMinigame()}const sc=Game.game.scene;sc.isActive('World')&&sc.stop('World');Sfx.suspend();$('bag').classList.add('hidden');$('qian').classList.add('hidden');$('slip').classList.add('hidden');$('result').classList.add('hidden');$('daoGuide').classList.add('hidden');Game.ui.setAct(null);Game.ui.showLogin()},
};
window.Game=Game;
// —— DOM 事件 ——
$('enter').onclick=()=>Game.enter();
Mini.init();
$('nick').addEventListener('keydown',e=>{if(e.key==='Enter')Game.enter()});
$('act').onclick=e=>{e.stopPropagation();Sfx.ui();Game.ui.act()};
$('btnBag').onclick=()=>{Sfx.ui();$('map').classList.add('hidden');Game._mapOpen=false;$('bag').classList.toggle('hidden');Game.renderBag()};
$('coachOk').onclick=e=>{e.stopPropagation();Sfx.ui();Game.coachDone()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).classList.add('hidden'));
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));['robe','fish','task','dao','slip'].forEach(t=>$('tab-'+t).classList.toggle('hidden',b.dataset.tab!==t))});
$('qianClose').onclick=e=>{e.stopPropagation();Sfx.ui();$('qian').classList.add('hidden')};
$('qian').addEventListener('pointerdown',e=>e.stopPropagation());
$('slipClose').onclick=e=>{e.stopPropagation();Sfx.ui();$('slip').classList.add('hidden')};
$('slip').addEventListener('pointerdown',e=>e.stopPropagation());
$('resClose').onclick=e=>{e.stopPropagation();Sfx.ui();Game.ui.closeResult()};
$('result').addEventListener('pointerdown',e=>e.stopPropagation());
$('daoGuide').addEventListener('pointerdown',e=>e.stopPropagation());
$('dlg').addEventListener('pointerdown',e=>{e.stopPropagation();Dialog.next()});
$('btnMute').onclick=()=>{Sfx.setMuted(!Sfx.muted)};
document.addEventListener('mute',e=>{$('btnMute').textContent=e.detail?'声音：关':'声音：开';const m=window.__muyu;if(m&&m.chant)m.chant.setMuted(e.detail)});
$('btnExit').onclick=()=>Game.exit();
$('mgExit').onclick=e=>{e.stopPropagation();Game.endMinigame()};
['act','btnBag','btnMute','btnExit','mgExit','map','coachOk'].forEach(id=>$(id).addEventListener('pointerdown',e=>e.stopPropagation()));
document.addEventListener('visibilitychange',()=>{const a=Sfx.ctx();if(!a)return;if(document.hidden)a.suspend();else if(Game.started)a.resume()});
Game.game=new Phaser.Game({type:Phaser.AUTO,parent:'game',pixelArt:true,roundPixels:true,backgroundColor:'#1d231d',
 scale:{mode:Phaser.Scale.RESIZE,parent:'game',width:'100%',height:'100%'},physics:{default:'arcade'},
 scene:[BootScene,WorldScene,FishingScene,MuyuScene,BellScene,SweepScene,CopyScene,ZenScene,RainScene,TaijiScene,HerbScene,DanScene,StarScene,QinScene,JingshiScene]});
