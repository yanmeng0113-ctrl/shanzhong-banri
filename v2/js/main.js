// 启动、登录、HUD、山中记、小游戏切换。
// 首屏只准备入口地图的可见道具和四种行走预览；其他道具随地图/活动准备。
const propAssets=keys=>[...new Set(keys)].map(key=>({key,url:'assets/spr/'+(key.startsWith('spr_')?key.slice(4):key==='npc_monk'?'monk':key==='npc_master'?'master':key==='npc_daozhang'?'daozhang_npc':key)+'.png'}));
const gardenAssets=()=>propAssets(['spr_h_seed','spr_h_young','spr_h_mint','spr_h_ju','spr_h_ai','spr_h_jyh']);
const entryMap=()=>Game.lastLocation?.()?.map||'foot';
const mapAssets=id=>{
 const key=MAPS[id]&&MAPS[id].key;if(!key)return [];
 const files=[{key,url:'assets/'+key+'.webp',fallback:'assets/'+key+'.png'}];
 if(id==='court')files.push({key:'court_south_gate_front',url:'assets/court_south_gate_front.png'});
 if(id==='east')files.push({key:'east_ginkgo_front',url:'assets/east_ginkgo_front.png'});
 if(id==='foot')files.push({key:'foot_home_path',url:'assets/foot_home_path.png'},{key:'foot_home_gate_front',url:'assets/foot_home_gate_front.png'});
 // WorldScene consumes these textures directly when creating the destination.
 const map=MAPS[id],keys=(map.props||[]).map(p=>p.key);
 keys.push(...(map.leafFall?.keys||[]));
 for(const n of map.npcs||[]){const npc=typeof Dialog!=='undefined'&&Dialog.NPC[n.id];if(npc){keys.push(npc.tex);if(npc.cat)keys.push('cat_sit','cat_lie')}}
 files.push(...propAssets(keys));
 // Existing saves may already contain mature plants of any herb.
 if(map.plots||map.fieldBeds)files.push(...gardenAssets());
 return files;
};
const activityAssets=id=>{
 const bg={muyu:'hall',bell:'bell',copy:'copy',zen:'zen',rain:'rain',dan:'dan',star:'star',qin:'qin',jingshi:'jingshi'}[id],files=[];
 if(bg)files.push({key:'bg_'+bg,url:'assets/bg_'+bg+'.png'});
 // 某个姿势首次生成后，换装会同时重绘该姿势，故同姿势四套形象一起准备。
 const kind=['zen','rain','jingshi'].includes(id)?'sit':id==='taiji'?'exercise':null;
 if(kind){const base=kind==='sit'?'sit':'lian';files.push({key:base+'_src',url:'assets/hero_'+base+'.png'},{key:base+'_mask',url:'assets/hero_'+base+'_mask.png'});
  Look.choices.forEach(look=>files.push({key:'look_'+look.id+'_'+kind,url:'assets/looks/'+look.id+'_'+kind+'.png'}))}
 if(id==='fishing'||id==='sweep')files.push(mapAssets('court')[0]);
 if(id==='herb'||id==='taiji')files.push(mapAssets('dao')[0]);
 if(id==='fishing')FISH.forEach(f=>files.push({key:'fish_'+f.id,url:'assets/fish/fish_'+f.id+'.png'}));
 if(id==='taiji')files.push({key:'daozhang',url:'assets/spr/daozhang.png',type:'spritesheet',frameConfig:{frameWidth:168,frameHeight:168}});
  const props={hut:['fern_pot','xianglu'],field:['d_shrub','d_rocks','d_grass','d_fern','d_flower_w','d_flower_p','p_basket'],muyu:['muyu','mallet'],bell:['bell','ram'],sweep:['broom','leaf_ginkgo','leaf_brown'],zen:['cushion'],jingshi:['cushion','xianglu','fern_pot'],rain:['leaf_bamboo'],herb:['p_basket'],dan:['p_sachet','p_tea']}[id]||[];
 files.push(...propAssets(props.map(k=>'spr_'+k)));
 if(id==='herb'||id==='field')files.push(...gardenAssets());
 if(id==='trail'){
  files.push({key:'trail_map',url:'assets/trail/map_trail.png'});
  files.push({key:'trail_mist',url:'assets/trail/mist_sheet.png',type:'spritesheet',frameConfig:{frameWidth:64,frameHeight:64}});
  files.push({key:'trail_frog',url:'assets/trail/frog_sheet.png',type:'spritesheet',frameConfig:{frameWidth:64,frameHeight:64}});
  files.push({key:'trail_boss',url:'assets/trail/mossbeast_sheet.png',type:'spritesheet',frameConfig:{frameWidth:112,frameHeight:96}});
 }
 return files;
};
class BootScene extends Phaser.Scene{
 constructor(){super('Boot')}
 preload(){
  const maps=new Set(['map_foot','map_outer','map_court','map_east','map_dao','map_home']),retried=new Set();
  window.__assetErrors=[];this._bootLoadError=file=>{
   if(maps.has(file.key)&&!retried.has(file.key)){
    retried.add(file.key);const mode=this.load.imageLoadType;this.load.imageLoadType='HTMLImageElement';
    this.load.image(file.key,'assets/'+file.key+'.png');this.load.imageLoadType=mode;return
   }
   window.__assetErrors.push(file.key);document.getElementById('loadStatus').textContent='资源未能载入，请点重试补齐素材'
  };this.load.on('loaderror',this._bootLoadError);
  const w=this.scale.width,h=this.scale.height;const t=this.add.text(w/2,h/2,'载入中…',{fontSize:'14px',color:'#c9bda2'}).setOrigin(.5);this._bootText=t;
  this._bootProgress=p=>{t.setText('载入中… '+Math.round(p*100)+'%');if(!window.__assetErrors.length&&!window.__scriptLoadFailed)document.getElementById('loadProgress').value=Math.min(99,Math.floor(p*100))};this.load.on('progress',this._bootProgress);
  this._bootFiles=mapAssets(entryMap());
  this._bootFiles.push({key:'hero_src',url:'assets/hero_sheet.png'},{key:'hero_mask',url:'assets/hero_robe_mask.png'});
  Look.choices.forEach(look=>this._bootFiles.push({key:'look_'+look.id+'_walk',url:'assets/looks/'+look.id+'_walk.png'}));
  this._bootFiles=[...new Map(this._bootFiles.map(d=>[d.key,d])).values()];
  // Match the entry image preloads so the browser can reuse them for Phaser.
  for(const d of this._bootFiles){const mode=this.load.imageLoadType;if(d.fallback||d.key==='hero_src')this.load.imageLoadType='HTMLImageElement';this.load.image(d.key,d.url);this.load.imageLoadType=mode}

 }
 create(){this.load.off('loaderror',this._bootLoadError);this.load.off('progress',this._bootProgress);if(this._bootText){if(this._bootText.destroy)this._bootText.destroy();this._bootText=null}if(this.cameras&&this.cameras.main&&this.cameras.main.setVisible)this.cameras.main.setVisible(false);Game.assetGate=AssetGate.create(this);Game.bootFiles=this._bootFiles;if(this.textures?.exists)window.__assetErrors=this._bootFiles.filter(d=>!this.textures.exists(d.key)).map(d=>d.key);window.__booted=true;const bar=document.getElementById('loadProgress'),status=document.getElementById('loadStatus');if(window.__assetErrors.length||window.__scriptLoadFailed){bar.removeAttribute('value');status.textContent=window.__scriptLoadFailed?'游戏文件未能载入，请检查网络后重新载入游戏文件':'游戏资源未能载入，请点重试补齐素材'}else{bar.value=100;status.textContent='准备就绪'}Dao.loadDaily();Game.ui.showLogin(true);Game.startupNotice?.()}
}
const $=id=>document.getElementById(id);
const Game={
 game:null,started:false,mg:null,_navVersion:0,_taskGuide:null,
 ACTIVITY_TIPS:{
  fishing:'先抛竿；看到浮漂预告后等咬钩，6 秒内点「起竿」。',
  muyu:'先确认祈福对象，可点一盏烛；轻点木鱼或按空格敲一下。',
  bell:'按住画布蓄力，指针到金色区时松开。',
  sweep:'按住画布拖动扫帚，扫过落叶，再送到叶堆。',
  copy:'照着纸上的淡字，按顺序点下方字块。',
  zen:'点「坐上蒲团」开始；点「起身」查看本次秒数。',
  rain:'点「开始静坐」听雨，起身时记录本次秒数。',
  taiji:'点开始；看到「现在按」时，轻按对应方向键或箭头。',
  herb:'先选种子再点空地；点「浇水」照料，成熟后点地块收获。',
  dan:'选方子并开始，点炉子扇火或点香囊缝针，共 6 下。',
  star:'夜里按星点的顺序连线；白天可先查看星宿。',
  qin:'选一位对象，点烛后上滑或点击送纸；也可另抄一句《道德经》。',
  jingshi:'点「坐上蒲团」静坐，起身时记录本次秒数。',
  hut:'先选纪念品，再点小屋里的位置摆放。',
  field:'先选种子，再点空地。种下后次日可收，也可以浇水照料。',
  trail:'左摇杆或点地移动；右侧大按钮或 J 挥杖，K 或 Shift 闪避。看见地上预警先让开，失败不扣纪念。'
 },
 startupNotice(){
  const retry=document.getElementById('loadRetry'),reload=document.getElementById('loadReload');
  if(retry){retry.hidden=!!window.__scriptLoadFailed||!window.__assetErrors?.length;retry.disabled=!!Game._bootRetry}
  if(reload)reload.hidden=!window.__scriptLoadFailed;
  const ready=!!window.__booted&&!window.__scriptLoadFailed&&!window.__assetErrors?.length&&!Game._bootRetry;
  const bar=document.getElementById('loadProgress'),status=document.getElementById('loadStatus');if(bar)bar.hidden=ready;if(status)status.hidden=ready;
 },
 retryStartup(){
  if(window.__scriptLoadFailed||!Game.assetGate||!window.__booted)return Promise.resolve(false);
  if(Game._bootRetry)return Game._bootRetry;
  const status=$('loadStatus'),bar=$('loadProgress');status.textContent='正在重试未完成的素材…';bar.removeAttribute('value');
  Game._bootRetry=Promise.resolve().then(()=>Game.assetGate.ensure(Game.bootFiles)).catch(()=>false).then(()=>{
   window.__assetErrors=Game.bootFiles.filter(d=>!Game.game.textures.exists(d.key)).map(d=>d.key);
   Game._bootRetry=null;
   const ok=!window.__assetErrors.length&&!window.__scriptLoadFailed;
   if(ok){bar.value=100;status.textContent='准备就绪'}else status.textContent=window.__scriptLoadFailed?'游戏文件未能载入，请检查网络后刷新页面':'素材仍未载入，可检查网络后再次重试';
   Game.ui.showLogin(true);Game.startupNotice();return ok;
  });
  Game.startupNotice();return Game._bootRetry;
 },
 assetsReady(files){return files.every(d=>Game.game.textures.exists(d.key))},
 cancelAssetWait(){const p=Game._assetWait;if(!p)return;p.cancelled=true;p.cleanup();if(p.cancel)p.cancel()},
 clearAssetNotice(){const n=Game._assetNotice;if(!n)return;Game._assetNotice=null;clearTimeout(n.timer);$('assetStatus').classList.add('hidden');$('assetStatus').textContent=''},
 waitForAssets(files,valid,ready,options={}){
  Game.clearAssetNotice();
  if(!options.loadScene&&Game.assetsReady(files)){Game.cancelAssetWait();ready();return}
  Game.cancelAssetWait();const j=options.world&&options.world.joy;
  const p={cancelled:false,world:options.world||null,joy:j?{vx:j.vx||0,vy:j.vy||0}:null,cancel:()=>{if(options.login&&$('nickErr').textContent==='正在准备山中风景，请稍等片刻')$('nickErr').textContent='';if(options.cancel)options.cancel()}};Game._assetWait=p;
  const interrupt=e=>{if(e.type==='keydown'&&e.repeat)return;Game.cancelAssetWait();if(options.consumeEscape&&e.type==='keydown'&&e.key==='Escape'){e.preventDefault();e.stopPropagation()}};
  p.cleanup=()=>{document.removeEventListener('pointerdown',interrupt,true);document.removeEventListener('keydown',interrupt,true);if(p.onVisible)document.removeEventListener('visibilitychange',p.onVisible);p.onVisible=null;if(Game._assetWait===p){Game._assetWait=null;if(!options.login){$('assetStatus').classList.add('hidden');$('assetStatus').textContent=''}}};
  document.addEventListener('pointerdown',interrupt,true);document.addEventListener('keydown',interrupt,true);
  if(options.login)$('nickErr').textContent='正在准备山中风景，请稍等片刻';else{$('assetStatus').textContent='正在准备场景，请稍等片刻';$('assetStatus').classList.remove('hidden')}
  const gate=Game.assetGate;
  const prepare=()=>{
   const textures=gate?gate.ensure(files):false;
   if(!options.loadScene)return textures;
   const requireReady=async wait=>{if(!await wait)throw new Error('场景未准备完成')};
   return Promise.all([requireReady(textures),requireReady(options.loadScene())]).then(()=>true);
  };
  Promise.resolve().then(()=>!p.cancelled&&prepare()).catch(()=>false).then(ok=>{
   if(p.cancelled)return;
   const finish=()=>{
   if(p.cancelled)return;p.cleanup();if(!valid()){if(p.cancel)p.cancel();return}
   if(!ok){if(options.fail)options.fail();if(options.login)$('nickErr').textContent='资源未能载入，请再试一次';else if(!Game._assetWait){const n=Game._assetNotice={};$('assetStatus').textContent='场景暂时没有载入，请再试一次';$('assetStatus').classList.remove('hidden');n.timer=setTimeout(()=>{if(Game._assetNotice===n)Game.clearAssetNotice()},3200)}return}
   if(options.login)$('nickErr').textContent='';ready()};
   if(document.hidden){p.onVisible=()=>{if(!document.hidden)finish()};document.addEventListener('visibilitychange',p.onVisible);return}finish();
  });
 },
 ui:{
  _blocked:false,
  blocked(ignoreMg){return document.hidden||!Game.started||!$('qian').classList.contains('hidden')||!$('slip').classList.contains('hidden')||!$('result').classList.contains('hidden')||!$('journal').classList.contains('hidden')||!$('bag').classList.contains('hidden')||!$('map').classList.contains('hidden')||!$('exitConfirm').classList.contains('hidden')||!$('daoGuide').classList.contains('hidden')||Dialog.open||(!ignoreMg&&!!Game.mg)},
  // Z5：所有小游戏结束时的统一结果卡（成功/失败、收获、每日任务是否打勾）
  result(o){
    o=o||{};
    $('resTitle').textContent=o.title||(o.ok?'完成了':'还差一点');
    $('resWhy').textContent=o.why||'';
    const got=o.got||[];
    GameHTML.into($('resGot')).value=got.length?got.map(g=>'<div class="rg">'+g+'</div>').join(''):'<div class="rg dim">这次没有新的收获</div>';
    Game.ui.renderResultTask(o,o.taskId?Tasks.dailyView():null);
    Game._resultLeave=!!o.leave;
     Game.ui.renderResultActions(o);
    Game.ui.renderResultArtwork(o);
    $('result').classList.remove('hidden');
    Game.renderBag&&Game.renderBag();
    Game.renderTasks&&Game.renderTasks();
  },
  renderResultTask(o,view){let html='';Game._resultTaskDetails={taskId:o.taskId,extra:o.extra};
    if(o.taskId){view=view||Tasks.dailyView();Game._resultViewDate=Tasks.today();Game._resultViewVerified=view.verified;
      if(!view.verified)html='<div class="rt">今日小事待存档恢复后确认</div>';
      else{const L=view.tasks,t=L.find(x=>x.id===o.taskId),n=L.filter(x=>x.done).length;
        if(t&&t.done)html='<div class="rt ok">每日任务已打勾 · '+t.name+'（'+n+'/3）</div>';
        else if(t)html='<div class="rt">每日任务还没完成 · '+t.name+'（'+n+'/3）</div>'}}
    if(o.extra)html+='<div class="rx">'+o.extra+'</div>';GameHTML.into($('resTask')).value=html},
   renderResultActions(o){const box=$('resActions');if(!box)return;box.replaceChildren();const token=Game._resultActionToken={};
     $('resClose').textContent=o.gift?'先收好':'好的';
     if(!o.gift||!window.Dao||!Dao.GOODS[o.gift])return;
     for(const [id,name] of Object.entries(Dao.GIFT_NPC)){
       const choices=Dao.giftOptions(id);if(!choices||!choices.includes(o.gift))continue;
       const b=document.createElement('button');b.type='button';b.textContent='带我去'+name;b.dataset.friend=id;
       b.onclick=e=>{e.stopPropagation();if(!Game.started||document.hidden||Game._resultActionToken!==token||$('result').classList.contains('hidden')||!$('exitConfirm').classList.contains('hidden'))return;
         Sfx.ui();Game.ui.closeResult();Game.endMinigame();Game.goTask('gift',id)};box.appendChild(b)
     }
   },
   clearResultArtwork(){Game._resultArtworkToken=null;const result=$('result'),box=$('resArtwork');if(result?.dataset)delete result.dataset.kind;
     if(!box)return;box.hidden=true;const img=box.querySelector?.('img');if(img){img.onload=null;img.onerror=null;img.hidden=true;img.removeAttribute('src')}},
   renderResultArtwork(o){Game.ui.clearResultArtwork();const box=$('resArtwork'),goods=window.Dao&&Dao.GOODS;
     const item=goods&&Object.prototype.hasOwnProperty.call(goods,o.gift)&&goods[o.gift];
     const src=item&&item.tex==='spr_p_tea'?'assets/spr/p_tea.png':item&&item.tex==='spr_p_sachet'?'assets/spr/p_sachet.png':null;
     if(!box||!src)return;const token=Game._resultArtworkToken={},img=document.createElement('img');
     img.alt='';img.hidden=true;img.draggable=false;img.decoding='async';
     // 每次创建独立图片节点，旧请求的事件不能被新一件成品的处理器接走。
     const current=()=>Game._resultArtworkToken===token&&box.firstElementChild===img;
     img.onload=()=>{if(!current()||!img.naturalWidth)return;img.hidden=false;box.hidden=false};
     img.onerror=()=>{if(!current())return;Game._resultArtworkToken=null;img.onload=null;img.onerror=null;img.hidden=true;box.hidden=true;img.removeAttribute('src')};
     box.replaceChildren(img);if($('result').dataset)$('result').dataset.kind='crafted';img.src=src;
   },
   closeResult(){$('result').classList.add('hidden');Game._resultTaskDetails=null;Game._resultLeave=false;Game._resultActionToken=null;Game.ui.clearResultArtwork();const actions=$('resActions');if(actions)actions.replaceChildren()},
  showLogin(preserveInput=false){const n=Store.get('nick','');if(!preserveInput||!$('nick').value)$('nick').value=n;if(preserveInput&&$('nickErr').textContent==='正在准备山中风景，请稍等片刻')$('nickErr').textContent='';$('login').classList.remove('hidden');$('hud').classList.add('hidden');
    const saved=Game.lastLocation(),failed=window.__scriptLoadFailed||window.__assetErrors?.length;
    const ready=window.__booted&&!failed;
    $('enter').disabled=!ready;
    $('startFresh').disabled=!ready;
    $('enter').textContent=failed?'暂时无法进入':!ready?'正在加载…':saved?'继续上次位置':'从岔路口开始';
    $('startFresh').classList.toggle('hidden',!saved)},
  setPlace(p){$('place').textContent='· '+p},
  activityTip(id=Game.mg){const el=$('activityTip');if(!el)return;const text=Game.ACTIVITY_TIPS[id];
    el.textContent='';el.classList.add('hidden');if(!text)return;
    const r=typeof Store.read==='function'?Store.read('activity_tips_seen'):{ok:true,found:true,value:Store.get('activity_tips_seen',[])};
    const valid=r.ok&&(!r.found||Array.isArray(r.value)&&r.value.every(x=>typeof x==='string')),seen=valid&&r.found?r.value:[];
    if(valid&&seen.includes(id))return;el.textContent='操作提示：'+text;el.classList.remove('hidden');if(valid)Store.set('activity_tips_seen',[...seen,id])},
  refreshMusic(){const ids=['musicStatus','mgMusicStatus'];let text='';
    if(Game.started){const r=Sfx.recordedMusic,id=Sfx.musicId,context=Sfx.ctx?.();
      const state=Sfx.muted?'已静音':!context?'背景音不可用':context.state!=='running'?'声音已暂停':null;
      if(r){const label=(r.label||'背景录音').replace(/^(背景音乐|背景唱诵)\s*[·：]?\s*/,'');
        const status={loading:'加载中',playing:'播放中','awaiting-gesture':'轻触开启',error:'未能载入','paused-for-practice':'练习时暂停'}[r.status]||'准备中';text='♫ '+label+' · '+(state||status)}
      else if(id){const name=Sfx.MUSIC?.[id]?.name||id,recorded=!Sfx.RECORDED_CATALOG||Sfx.RECORDED_CATALOG.some(t=>t.scenes.includes(id));
        text='♫ '+name+' · '+(state||(Sfx.musicError&&recorded?'程序配乐回退':'程序配乐'))}
      else if(Sfx.rainStatus?.mode==='recorded')text='♫ 竹林雨声 · '+(state||'播放中');
      else text=state?'♫ '+state:'背景音乐未播放';
    }
    ids.forEach(id=>{const el=$(id);if(!el)return;if(el.textContent!==text)el.textContent=text;el.classList.toggle('hidden',!text);el.setAttribute('aria-label',text)});
    const detail=$('mgMusicDetails'),body=$('mgMusicDetailText');if(detail&&body){const paper=$('mg').classList.contains('paper-room');detail.hidden=!paper;body.textContent=text||'背景音乐未播放'}},
  setAct(s){const b=$('act'),p=Game.ui._actPress,g=Game._taskGuide,goal=$('guideDestination');if(p&&(p.guide?p.guide!==g:!!g||p.hot!==s))Game.ui._actPress=null;
    if(!g&&s?.game==='trail')b.classList.add('optional-route');else b.classList.remove('optional-route');
    if(g){$('toast').classList.add('underGuide');const map=MAPS[g.map],key=g.key||'',npc=key.startsWith('npc:')?key.slice(4):null,hot=map&&(map.hotspots||[]).find(h=>h.id===key),person=npc&&typeof Dialog!=='undefined'&&Dialog.NPC&&Dialog.NPC[npc];
     goal.textContent='正前往：'+(map?map.name:'目的地')+(hot?' · '+hot.label:person?' · '+person.name:'');goal.classList.remove('hidden');b.textContent='取消带路';b.classList.remove('hidden');b.classList.remove('info');return}
    $('toast').classList.remove('underGuide');goal.textContent='';goal.classList.add('hidden');
    if(!s){b.classList.add('hidden');return}b.textContent=s.label;b.classList.remove('hidden');b.classList.toggle('info',!!s.info)},
  act(){if(!$('trip').classList.contains('hidden'))Game.closeTrip();const w=window.__world;if(!Game.started||Game.mg)return;if(Game._taskGuide){Game.cancelTaskGuide();return}if(w&&w.hot)w.trigger(w.hot)},
  joyShow(x,y){const j=$('joy');j.style.left=x+'px';j.style.top=(y)+'px';j.classList.remove('hidden');Game.ui.joyKnob(0,0)},
  joyKnob(dx,dy){$('knob').style.transform='translate('+dx+'px,'+dy+'px)'},
  joyHide(){$('joy').classList.add('hidden')},
  toast(html,ms=3200,scope=null){const el=$('toast');Game.ui._toastVersion=(Game.ui._toastVersion||0)+1;GameHTML.into(el).value=html;el.style.top=$('mg').classList.contains('hidden')?'':'calc(92px + env(safe-area-inset-top))';el.classList.add('on');clearTimeout(Game.ui._tt);Game.ui._toastScope=scope;Game.ui._tt=setTimeout(()=>{el.classList.remove('on');Game.ui._tt=null},ms)},
  clearToast(scope){if(!scope||Game.ui._toastScope!==scope)return;const el=$('toast');clearTimeout(Game.ui._tt);Game.ui._tt=null;Game.ui._toastScope=null;
    el.style.transition='none';el.classList.remove('on');void el.offsetWidth;el.style.transition=''},
  hint(t){const h=$('hint');if(!t){h.classList.add('hidden');return}h.textContent=t;h.classList.remove('hidden')},
  mgOpen(title,info,btns){if($('mg').dataset)$('mg').dataset.activity=Game.mg||'';$('mg').classList.remove('hidden');$('mgTitle').textContent=title;Game.ui.mgInfo(info);Game.ui.mgBtns(btns);$('hud').classList.add('hidden');$('act').classList.add('hidden');Game.ui.hint('');Game.ui.activityTip();Game.ui.refreshMusic()},
  room(kind){$('mg').classList.toggle('hall-room',kind==='hall')},
  mgInfo(t){$('mgInfo').textContent=t},
  mgBtns(list){const r=$('mgBtnRow');if(!r)return;list=list||[];
    const previous=document.activeElement,keep=new Set(list.map(b=>b.id));
    const hadFocus=previous?.parentElement===r;
    Array.from(r.children).forEach(e=>{if(!keep.has(e.dataset&&e.dataset.id))r.removeChild(e)});
    list.forEach((b,i)=>{
      let e=null;for(const c of Array.from(r.children)){if(c.dataset&&c.dataset.id===b.id){e=c;break}}
      if(!e){e=document.createElement('button');e.dataset.id=b.id;e.addEventListener('pointerdown',ev=>{ev.stopPropagation()});r.appendChild(e)}
      e.onclick=ev=>{if(e._skipClick){e._skipClick=false;ev.stopPropagation();return}ev.stopPropagation();Sfx.ui();Game.ui.onMgBtn&&Game.ui.onMgBtn(b.id)};
      if(e.textContent!==b.label)e.textContent=b.label;
      e.className=b.ghost?'ghost'+(b.on?' on':''):'';
      if(typeof b.on==='boolean')e.setAttribute?.('aria-pressed',String(b.on));else e.removeAttribute?.('aria-pressed');
      if(b.className)e.classList.add(...String(b.className).split(/\s+/).filter(Boolean));
      const cur=r.children[i];if(cur!==e)r.insertBefore(e,cur||null);
    });
    // 同一活动切换阶段时按钮会被替换，例如「开始静坐」变成「起身」。
    if(hadFocus&&document.activeElement!==previous)(r.querySelector('button:not([disabled])')||$('mgMap')).focus({preventScroll:true})},
  mgClose(){if($('mg').dataset)delete $('mg').dataset.activity;$('mg').classList.add('hidden');$('subtitle').replaceChildren();const tip=$('activityTip');if(tip){tip.textContent='';tip.classList.add('hidden')}Game.ui.onMgBtn=null;$('hud').classList.remove('hidden')},
 },
 enter(mode){
  if(window.__scriptLoadFailed){$('nickErr').textContent='游戏文件未能载入，请检查网络后刷新页面';return}
  if(!window.__booted){$('nickErr').textContent='正在准备山中风景，请稍等片刻';return}
  if(window.__assetErrors&&window.__assetErrors.length){$('nickErr').textContent='资源未能载入，请点重试补齐素材';return}
  if(mode)Game._entryMode=mode;
  $('loginSaveTools').open=false;
   const n=$('nick').value.trim();if(!n){$('nickErr').textContent='先写个昵称吧（1–12 个字）';return}
  if([...n].length>12){$('nickErr').textContent='昵称最多 12 个字';return}
  // 这些记录会在进入后立即作为数组使用；异常时保留原值，避免半进入或覆盖旧档。
  for(const key of ['robe_seen','visited']){const r=Store.read(key);if(!r.ok||(r.found&&(!Array.isArray(r.value)||r.value.some(v=>typeof v!=='string')))){$('nickErr').textContent='游戏记录暂时无法读取，请检查浏览器存储；原有数据不会清除。';return}}
  if(!Look.current()){$('lookTools').classList.add('hidden');Look.open('enter',!!Store.get('nick',''));return}
  const pendingSaved=Game._entryMode==='continue'?Game.lastLocation():null,pendingMap=pendingSaved?pendingSaved.map:'foot',pendingAssets=mapAssets(pendingMap);
  if(!Game.assetsReady(pendingAssets)){
   const entryMode=Game._entryMode;Sfx.unlock();
   Game.waitForAssets(pendingAssets,()=>{const saved=entryMode==='continue'?Game.lastLocation():null;return !Game.started&&!$('login').classList.contains('hidden')&&$('lookPicker').classList.contains('hidden')&&$('nick').value.trim()===n&&Game._entryMode===entryMode&&(saved?saved.map:'foot')===pendingMap},()=>Game.enter(),{login:true});return
  }
  const loginDays=Store.recordLogin();if(loginDays===null){$('nickErr').textContent='登录记录暂时无法读取或保存，请检查浏览器存储；原有数据不会清除。';return}
  if(Store.set('nick',n)===false){$('nickErr').textContent='未能保存昵称，请检查浏览器存储后重试。';return}
  $('nickErr').textContent='';$('nickname').textContent=n;
  Sfx.unlock();                       // 首次点击后才开声音
  $('login').classList.add('hidden');$('hud').classList.remove('hidden');
  Robe.init(loginDays);Tasks.state();Game.started=true;Dao.recoverPending();Game.renderBag();
  const sc=Game.game.scene;['World',...Object.values(Game.MG)].forEach(k=>(sc.isActive(k)||sc.isSleeping(k))&&sc.stop(k));
  const saved=Game._entryMode==='continue'?Game.lastLocation():null;Game._entryMode=null;Game._showTrip=!saved;
  Game._needUnlock=true;sc.start('World',saved?{map:saved.map,spawn:{x:saved.x,y:saved.y,face:saved.face}}:{map:'foot'});
   Store.set('visits',Store.get('visits',0)+1);
 },
 lastLocation(){const v=Store.get('last_pos',null);if(!v||typeof v.map!=='string'||!Object.prototype.hasOwnProperty.call(MAPS,v.map)||!Number.isFinite(v.x)||!Number.isFinite(v.y))return null;const m=MAPS[v.map];if(v.x<0||v.y<0||v.x>m.w||v.y>m.h)return null;return {map:v.map,x:v.x,y:v.y,face:['up','down','left','right'].includes(v.face)?v.face:'up'}},
 saveLocation(w=window.__world){if(!Game.started||!w||!w.hero||!MAPS[w.mapId])return;return Store.set('last_pos',{map:w.mapId,x:w.hero.x,y:w.hero.y,face:w.face})},
 renderJournal(target,s,detailsOnly=false){
  target.replaceChildren();const line=text=>{const p=document.createElement('p');p.textContent=text;target.appendChild(p)};
  if(!detailsOnly){line('今日静坐 '+Sit.fmt(s.sitSeconds));line('钓到 '+s.fish+' 条鱼')}
  line('撞钟 '+s.bell+' 声');
  const book=typeof CopyBook!=='undefined'?CopyBook.snapshot():null;line('今日抄句 '+Math.max(Number.isFinite(s.copiesTotal)?s.copiesTotal:0,s.copies.length)+' 句');
  if(book)line(book.verified?'累计抄句 '+book.total+' 句（抄经堂与祈愿亭合计）'+(book.pending?' · 部分记录待保存':''):'累计抄句暂不可核对');
  if(s.copies.length){line('今日抄句'+(s.copiesTotal>s.copies.length?'（最近 '+s.copies.length+' 条）':'')+'：');s.copies.forEach(c=>line((c.source==='qin'?'祈愿亭':'抄经堂')+' · 「'+c.text+'」'))}else line('今日还没有记录抄句');
  if(s.goods.length)line('茶与香囊：'+s.goods.join('、'));else line('今日还没有记录茶或香囊');
  line('仅显示本次更新后记录的内容');
 },
 queueJournal(){if(Game._journalQueued||!Game.started||!Journal.pending())return;Game._journalQueued=true;
  setTimeout(()=>{Game._journalQueued=false;Game.tryJournal()},0)},
 tryJournal(){
  if(!Game.started||!Journal.pending()||Game._assetWait||Game.mg||Game._taskGuide||Game._afterTravel||Game._showTrip||!Game.game.scene.isActive('World')||Game.ui.blocked()||!$('coach').classList.contains('hidden')||!$('lookPicker').classList.contains('hidden'))return;
  const s=Journal.snapshot();Game.renderJournal($('journalBody'),s);Game._journalDate=s.date;Game._journalReturnFocus=document.activeElement;
  $('journal').classList.remove('hidden');if(!Journal.markShown()){$('journal').classList.add('hidden');return}$('journalClose').focus();
 },
 closeJournal(){$('journal').classList.add('hidden');Game._journalDate=null;const previous=Game._journalReturnFocus;Game._journalReturnFocus=null;
  requestAnimationFrame(()=>{if(!$('exitConfirm').classList.contains('hidden'))return;if(previous&&previous.isConnected&&!previous.disabled&&previous.getClientRects().length)previous.focus();else if(Game.started)$('btnMap').focus()})},
 renderExitJournal(){const sc=Game.mg&&Game.game.scene.getScene(Game.MG[Game.mg]),s=Journal.snapshot(sc);Game._exitDate=s.date;
  $('exitSummary').textContent='今日静坐 '+Sit.fmt(s.sitSeconds)+' · 钓到 '+s.fish+' 条鱼（从本次更新开始记录）';Game.renderJournal($('exitJournal'),s,true)},
 renderTripTasks(view=Tasks.dailyView()){const box=$('tripTasks');box.replaceChildren();Game._tripViewDate=Tasks.today();Game._tripViewVerified=view.verified;
  if(!view.verified){const p=document.createElement('p');p.textContent='今日小事待存档恢复后确认';box.appendChild(p);return}
  view.tasks.forEach(t=>{const b=document.createElement('button');b.type='button';b.textContent=t.name;b.dataset.id=t.id;b.dataset.done=t.done?'yes':'no';
   b.setAttribute?.('aria-label',t.name+(t.done?'，今日已完成，带我再去':'，带我去'));b.onclick=()=>{Sfx.ui();Game.closeTrip();Game.goTask(t.id)};box.appendChild(b)})},
 openTrip(){Game.renderTripTasks();$('tripCoach').textContent=$('coachTxt').textContent;$('trip').classList.remove('hidden');$('tripSkip').focus?.({preventScroll:true})},
 closeTrip(){$('trip').classList.add('hidden');setTimeout(()=>{if(Game.started&&!Game.ui.blocked())$('btnMap').focus?.({preventScroll:true})},0)},
 cancelTaskGuide(options={}){const g=Game._taskGuide;if(!g)return false;Game._taskGuide=null;Game._navVersion++;const w=window.__world;
  if(w&&w.target&&w.target.guideToken===g.token){if(options.preservePath)w.target.guideToken=null;else{w.target=null;w._navProgress=null;if(w.hero)w.hero.setVelocity(0,0)}}
  if(w&&w._routeTransition&&w._routeTransition.guideToken===g.token){if(w._routeTransition.timer)w._routeTransition.timer.remove(false);w._routeTransition=null;w.cameras.main.fadeIn(180,20,24,20)}Game.ui.setAct(w&&w.hot);return true},
 validTaskGuide(g){if(Game._taskGuide!==g)return false;if(!Game.started||(g.date!==null&&Tasks.today()!==g.date)){Game.cancelTaskGuide();return false}
  if(g.friend&&!Dao.giftFor(g.friend)){Game.cancelTaskGuide();Game.ui.toast('当前没有可赠的成品，请先准备茶或香囊');return false}return true},
 stepTaskGuide(g){if(!Game.validTaskGuide(g))return;const w=window.__world;if(!w||!w.hero){Game.cancelTaskGuide();return}
  const final=w.mapId===g.map;if(final&&!g.key){Game._taskGuide=null;Game.ui.setAct(w.hot);return}
  const hot=final?(w.hots||[]).find(h=>h.id===(g.key.startsWith('npc:')?'npc_'+g.key.slice(4):g.key)):MiniNextHop(w.mapId,g.map);
  if(!hot){Game.cancelTaskGuide();Game.ui.toast('暂时找不到通往那里的路');return}
  const from=w.mapId;g.expectedMap=final?null:hot.to;
  const guard=()=>Game.validTaskGuide(g)&&window.__world===w&&w.mapId===from;
  const ok=w.navigateHot(hot,true,{guideToken:g.token,guard,onArrive:final?()=>{Game._taskGuide=null}:null,onFailure:()=>Game.cancelTaskGuide()});
  if(!ok)Game.cancelTaskGuide({preservePath:true})},
 goTask(id,preferredFriend=null){Game.cancelTaskGuide();Game._afterTravel=null;Game._navVersion++;const w=window.__world;if(!w||Game.mg)return;let target=Mini.TASK[id],friend=null;
  if(id==='gift'){
   const inv=Dao.readInventory(),names=Object.keys(Dao.GIFT_NPC);
   if(!inv||names.some(n=>Dao.giftOptions(n)===null)){Game.ui.toast('赠礼库存暂时无法读取，请检查存档后重试');return}
   if(preferredFriend&&!names.includes(preferredFriend))return;
   friend=preferredFriend?(Dao.giftFor(preferredFriend)?preferredFriend:null):names.find(n=>Dao.giftFor(n));
   if(friend)target=Mini.TASK['talk_'+friend];
   else{
    const book=Dao.gifts(),recipes=Object.keys(Dao.GOODS).filter(g=>names.some(n=>!book[n+':'+g]));
    if(!recipes.length){Game.ui.toast('朋友们已收齐全部茶与香囊，今天可以选另一件小事');return}
    const recipe=recipes.find(g=>Object.entries(Dao.GOODS[g].need).every(([k,n])=>Number.isSafeInteger(inv.herbs[k])&&inv.herbs[k]>=n));
    target=Mini.TASK[recipe?'dan':'herb'];friend=null;
    Game.ui.toast(recipe?'先做一份'+Dao.GOODS[recipe].name+'，带你去丹房':'先准备草药，带你去药圃；领到或收获后可直接前往丹房')
   }
  }
  if(!target)return;const [map,key]=target;Game.beginGuide(map,key,id,friend)},
 beginGuide(map,key,id,friend){const g=Game._taskGuide={token:Game._navVersion,date:key===null&&id===null?null:Tasks.today(),id,map,key,friend,expectedMap:null};Game.ui.setAct(window.__world&&window.__world.hot);Game.stepTaskGuide(g)},
 goGuidedHot(map,key){if(!Game.concludeActivityForTravel())return;
  if((key==='hut'||key==='field')&&!Game.homeAllowed(key))return;
  if(!window.__world)return;Game.cancelTaskGuide();Game._afterTravel=null;Game._navVersion++;
  $('map').classList.add('hidden');Game._mapOpen=false;Game.beginGuide(map,key,null,null)},
 requestExit(){if(!Game.started||!$('exitConfirm').classList.contains('hidden'))return;Game.cancelAssetWait();Game.cancelTaskGuide();Game._exitReturnFocus=Game._mapOpen?$('mapExit'):document.activeElement;Game.renderExitJournal();Game.pauseMinigame('exit');$('exitConfirm').classList.remove('hidden');$('exitCancel').focus()},
 cancelExit(){$('exitConfirm').classList.add('hidden');Game._exitDate=null;Game.resumeMinigame('exit');const previous=Game._exitReturnFocus;Game._exitReturnFocus=null;requestAnimationFrame(()=>{if(previous&&previous.isConnected&&!previous.disabled&&previous.getClientRects().length)previous.focus();else if(Game.started)$('btnMap').focus()})},
 // —— 地图地点按山路顺序排开；没有去过的地点可沿路引导 ——
 PLACES:[{id:'dao',name:'青崖小观',sub:'道观',route:'山脚右路上山'},{id:'foot',name:'山脚岔路口',sub:'左路去佛寺，右路去道观',route:'起点 · 从山门外下山可返回'},
  {id:'outer',name:'山门外',sub:'佛寺「云栖小院」门前',route:'山脚左路上山'},{id:'court',name:'云栖小院',sub:'佛寺院子',route:'山门外往上进山门'},{id:'east',name:'东院',sub:'抄经堂、禅堂、竹林雨亭',route:'小院右侧往东'},{id:'home',name:'我的家园',sub:'小屋与屋后的田',route:'从山脚岔路口进入'}],
 pauseMinigame(owner){if(!Game.mg||Game._mapPausedMg||Game._exitPausedMg||Game._hiddenPausedMg)return;const scene=Game.game.scene.getScene(Game.MG[Game.mg]);if(!scene||!scene.scene.isActive())return;if('holding' in scene)scene.holding=false;const chant=scene.chant,audio=chant&&chant.audio;Game['_'+owner+'PausedAudio']=audio&&!audio.paused&&!audio.ended?audio:null;if(Game['_'+owner+'PausedAudio'])audio.pause();Game['_'+owner+'PausedClock']=chant&&chant.pauseClock&&chant.pauseClock()?chant:null;Game['_'+owner+'PausedMg']=Game.mg;scene.scene.pause()},
 resumeMinigame(owner){const paused=Game['_'+owner+'PausedMg'],audio=Game['_'+owner+'PausedAudio'],clock=Game['_'+owner+'PausedClock'];Game['_'+owner+'PausedMg']=null;Game['_'+owner+'PausedAudio']=null;Game['_'+owner+'PausedClock']=null;if(paused&&Game.mg===paused){if(document.hidden){Game._hiddenResumeOwner=owner;Game['_'+owner+'PausedAudio']=audio;Game['_'+owner+'PausedClock']=clock;Game['_'+owner+'PausedMg']=paused;return}const active=Game.game.scene.getScene(Game.MG[paused]);if(active?.state==='sitting'&&active._sitDay)Sit.resetClock(active);Game.game.scene.resume(Game.MG[paused]);if(clock)clock.resumeClock();if(audio&&!audio.ended){const p=audio.play();if(p&&p.catch)p.catch(()=>Game.ui.toast('音频暂停了，可继续静坐'))}}},
 openMap(){
  Game.cancelAssetWait();Game.clearAssetNotice();Game.cancelTaskGuide();
  const w=window.__world;if(w)Game.ui.clearToast(w._introToastScope);
  Game.pauseMinigame('map');if(!Game.mg&&w?.hero)w.hero.setVelocity(0,0);
  $('bag').classList.add('hidden');$('map').classList.remove('hidden');
  Game.renderMap();Game._mapOpen=true;Panorama.open();
  $('map').scrollTop=0;$('mapClose')?.focus?.({preventScroll:true});
  // 目录和带路无需等待全山图片。共用纹理请求，单张失败不影响其余地点或已选活动。
  const ticket=Game._mapTicket={},gate=Game.assetGate;if(!gate)return;
  for(const id of Object.keys(MAPS)){
   const file=mapAssets(id)[0];if(!file||Game.assetsReady([file]))continue;
   gate.ensure([file]).then(ok=>{
    if(ok&&Game._mapOpen&&Game._mapTicket===ticket&&window.__world===w&&!document.hidden)Panorama.draw();
   }).catch(()=>{}); // 重开时可重试；真正进入地点仍须通过场景资源检查。
  }
 },
 closeMap(){$('map').classList.add('hidden');Game._mapOpen=false;Game.resumeMinigame('map');
  window.requestAnimationFrame?.(()=>{if(Game.started&&!Game.ui.blocked(true))$(Game.mg?'mgMap':'btnMap').focus({preventScroll:true})})},
 renderMap(view=Tasks.dailyView()){Game._mapViewDate=Tasks.today();Game._mapViewVerified=view.verified;const w=window.__world,cur=w&&w.mapId,seen=Store.get('visited',[]);const tg=Mini.target(view);
  $('mapSub').textContent=(w?w.M.name:'')+(!view.verified?' · 今日小事待存档恢复后确认':tg?' · 今日想做：'+tg.label:view.tasks.some(t=>!t.done)?' · 今日还有未完成的小事':' · 今日小事都做完了');
  const marks=Tasks.activitySnapshot(),acts=id=>{const M=MAPS[id];
    const hs=(M.hotspots||[]).filter(h=>(h.game||h.qian||h.wild||h.slips)&&h.id!=='hut'&&h.id!=='field');
    if(!hs.length)return '走走看看';
    return hs.map(h=>{const short=h.label.split(' · ').pop()+(Tasks.hotspotDone(id,h,marks)?' ✓':'');
     return '<button type="button" class="mpAct" data-map="'+id+'" data-hot="'+h.id+'">'+short+'</button>'}).join('')};
  GameHTML.into($('mapBody')).value='<div class="mapRoute">'+Game.PLACES.map((p,i)=>{const here=p.id===cur,been=seen.includes(p.id);
   return (i?'<div class="mapLink">│</div>':'')+'<div class="mapPl'+(here?' here':'')+'"><div class="mpN">'+p.name+' <small>'+p.sub+'</small>'+(here?'<span class="tag">你在这里</span>':'')+'</div>'
    +'<div class="mpA">'+(acts(p.id)||'走走看看')+'</div><div class="mpR">怎么走：'+p.route+'</div>'+(here?'':(been?'<button class="mpGo" data-go="'+p.id+'">带我去</button>':'<button class="mpGo" data-guide="'+p.id+'">带我去</button>'))+'</div>'}).join('')+'</div>';
  $('mapBody').querySelectorAll('.mpGo[data-go]').forEach(b=>b.onclick=e=>{e.stopPropagation();Sfx.ui();Game.goGuidedHot(b.dataset.go,null)});
  $('mapBody').querySelectorAll('.mpGo[data-guide]').forEach(b=>b.onclick=e=>{e.stopPropagation();Sfx.ui();Game.goGuidedHot(b.dataset.guide,null)});
  $('mapBody').querySelectorAll('.mpAct[data-hot]').forEach(b=>b.onclick=e=>{e.stopPropagation();Sfx.ui();Game.goMapActivity(b.dataset.map,b.dataset.hot)})},
 concludeActivityForTravel(){if(!Game.mg)return true;
  if(!$('exitConfirm').classList.contains('hidden')){Game.ui.toast('请先处理离开确认');return false}
  Game._mapPausedMg=null;Game._mapPausedAudio=null;Game._mapPausedClock=null;
  Game._exitPausedMg=null;Game._exitPausedAudio=null;Game._exitPausedClock=null;
  if(Game._mapOpen){$('map').classList.add('hidden');Game._mapOpen=false}
  Game.endMinigame();return true},
 goMapActivity(mapId,hotId){const w=window.__world;if(!w)return;
  if(w.mapId===mapId||Store.get('visited',[]).includes(mapId))Game.goHot(mapId,hotId);
  else Game.goGuidedHot(mapId,hotId)},
 // 点地图上的活动：切到该场景并走到入口（到了再自动互动）
 goHot(mapId,hotId){
  if(!Game.concludeActivityForTravel())return;
  if((hotId==='hut'||hotId==='field')&&!Game.homeAllowed(hotId))return;
  Game.cancelTaskGuide();Game._afterTravel=null;const version=++Game._navVersion;
  const run=()=>{const w=window.__world;if(!w||w.mapId!==mapId)return;const s=(w.hots||[]).find(h=>h.id===hotId);if(!s)return;
   w.navigateHot(s,true)};
  $('map').classList.add('hidden');Game._mapOpen=false;
  const w=window.__world;
  if(w&&w.mapId===mapId&&!Game.mg){run();return}
  if(!Store.get('visited',[]).includes(mapId)){Game.ui.toast('还没去过那里');return}
  Game._afterTravel={run,version,mapId};Game.travel(mapId,version)},
 travel(id,version){if(Game.mg){Game.ui.toast('先结束当前活动再出发');return}if(version===undefined){Game.cancelTaskGuide();Game._afterTravel=null;version=++Game._navVersion}
  const w=window.__world;$('map').classList.add('hidden');Game._mapOpen=false;if(!Store.get('visited',[]).includes(id))return;if(!w||!w.hero||!MAPS[id])return;
  const files=mapAssets(id);if(!Game.assetsReady(files)){w.target=null;w._navProgress=null;w.hero.setVelocity(0,0)}
  const anchor=()=>{const p=w.hero.body&&w.hero.body.position;return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:w.hero};
  const from=w.mapId,x=anchor().x,y=anchor().y,valid=()=>Game.started&&window.__world===w&&w.scene.isActive()&&!Game.mg&&!Game.ui.blocked()&&$('lookPicker').classList.contains('hidden')&&Game._navVersion===version&&w.mapId===from&&Math.hypot(anchor().x-x,anchor().y-y)<2;
  const forget=()=>{if(Game._afterTravel&&Game._afterTravel.version===version)Game._afterTravel=null};
  Game.waitForAssets(files,valid,()=>{Sfx.door&&Sfx.door();w.cameras.main.fadeOut(300,20,24,20);w.time.delayedCall(320,()=>{if(Game.started&&Game._navVersion===version&&w.mapId===from)w.scene.restart({map:id});else w.cameras.main.fadeIn(180,20,24,20)})},{world:w,cancel:forget,fail:forget})},
 // —— 地点 / 新访客引导 ——
 coach(touch){clearTimeout(Game._coachTimer);$('coachTxt').textContent=touch?'点地面走，点发光处交互':'点地面或按方向键走，靠近光点按 E 交互';$('coach').classList.remove('hidden');Game._coachTimer=setTimeout(()=>Game.coachDone(),3000)},
 coachDone(){clearTimeout(Game._coachTimer);$('coach').classList.add('hidden');Store.set('coach_done',1)},
 fitRoom(scene,options={}){const W=scene.scale.width,H=scene.scale.height,sw=scene.W||320,sh=scene.H||320;
   if(W<1||H<1)return;
   const split=options.side===true&&W>640&&H<460&&W>H; const top=Math.min(options.top??64,H*.23),bottom=Math.min(split?16:(options.bottom??68),H*.39);
   const available=Math.max(1,H-top-bottom),z=Math.min((split?W*.48:W)/sw,available/sh,options.maxZoom??2.25),cam=scene.cameras.main;
   cam.setBackgroundColor(options.color??'#282720');cam.setZoom(z);cam.centerOn(sw/2+(split?W*.25/z:0),sh/2+(bottom-top)/(2*z));},
 onWorldReady(w){Mini.setWorld(w);Game.ui.refreshMusic();w.events.once('shutdown',()=>Game.saveLocation(w));const introScope={};w._introToastScope=introScope;w.events.once('shutdown',()=>Game.ui.clearToast(introScope));const v=Store.get('visited',[]),first=!v.includes(w.mapId);if(first){v.push(w.mapId);Store.set('visited',v);window.Panorama?.invalidateVisits()}w.robe.apply(Robe.cur,Robe.cur,1);if(Game._needUnlock){Game._needUnlock=false;Game.maybeUnlock()}
  if(!Store.get('coach_done',0))Game.coach(matchMedia('(pointer:coarse)').matches);
   if(Game._showTrip){Game._showTrip=false;Game.openTrip()}
  if(first){const tips={foot:'岔路口：左路去云栖小院，右路去青崖小观。',outer:'山门外：可以和知了聊聊天，继续往上走。',court:'云栖小院：可以钓鱼、扫叶、撞钟和求签。',east:'东院：可以抄经、静坐或去竹林听雨。',dao:'青崖小观：可以晨练、种药、制茶和观星。'},toastVersion=Game.ui._toastVersion||0;setTimeout(()=>{if(Game.started&&window.__world===w&&w._introToastScope===introScope&&w.scene.isActive()&&!Game.mg&&!Game.ui.blocked()&&$('coach').classList.contains('hidden')&&$('lookPicker').classList.contains('hidden')&&(Game.ui._toastVersion||0)===toastVersion)Game.ui.toast(tips[w.mapId]||w.M.name,3200,introScope)},1600)}
  if(Game._afterTravel){const f=Game._afterTravel;Game._afterTravel=null;w.time.delayedCall(280,()=>{if(Game.started&&Game._navVersion===f.version&&w.mapId===f.mapId)f.run()})}
  if(Game._taskGuide){const g=Game._taskGuide;if(g.expectedMap===w.mapId){g.expectedMap=null;const map=w.mapId;w.time.delayedCall(280,()=>{if(Game._taskGuide===g&&w.mapId===map)Game.stepTaskGuide(g)})}else Game.cancelTaskGuide()}
  if(first)w.pulseEntryHotspots?.();if(w.mapId==='dao'&&!Store.get('dao_guide'))Game.daoGuideDone()},
 daoGuide(step){
  const steps=[
   {h:'道观里可以做什么',t:'闪着「！」和脚下光斑的地方都可以互动：跟道长做八段锦、进丹房、去药圃、上观星台、在祈愿亭送纸祈福或抄一句《道德经》。'},
   {h:'走近就会出现按钮',t:'走到跟前，屏幕上会出现「练八段锦」「进丹房」这样的按钮，点一下就开始。'},
   {h:'也可以用地图带路',t:'打开「山中地图」，点活动名称，会自动带你走过去。'}
  ];
  if(step>=steps.length){Game.daoGuideDone();return}
  $('daoGh').textContent=steps[step].h;$('daoGt').textContent=steps[step].t;$('daoGn').textContent=(step+1)+' / 3';$('daoNext').textContent=step===steps.length-1?'开始':'下一步';
  $('daoNext').onclick=()=>{Sfx.ui();Game.daoGuide(step+1)};
  $('daoSkip').onclick=()=>{Sfx.ui();Game.daoGuideDone()};
  $('daoGuide').classList.remove('hidden')},
 daoGuideDone(){$('daoGuide').classList.add('hidden');Store.set('dao_guide',1)},
 maybeUnlock(){const p=Robe.pending||[];if(!p.length)return;Robe.markSeen();
  const w=window.__world;setTimeout(()=>{w.celebrate(p);const names=p.map(t=>'<b>'+t.name+'</b>').join('、');
   Game.ui.toast('累计登录 '+Robe.days+' 天 · 解锁新袍色 '+names+'<br><span style="font-size:12px;opacity:.8">已换上「'+p[p.length-1].name+'」，可在「山中记」里随时切换</span>',4200)},500)},
 setRobe(t,anim){const from=Robe.cur;Robe.cur=t;Store.set('robe',t.id);const w=window.__world;
  if(w&&w.scene.isActive()){if(anim)w.robeTween(from,t);else w.robe.apply(t,t,1)}else if(w&&w.robe)w.robe.apply(t,t,1);Game.renderBag()},
 renderBag(){const un=Robe.unlocked();$('robeSub').textContent='累计登录 '+Robe.days+' 天'+(Store.P.has('days')?'（测试 ?days='+Robe.days+'）':'')+' · 登录满指定天数解锁新袍色';
  const L=$('robeList');L.replaceChildren();Robe.TIERS.forEach(t=>{const ok=un.includes(t),cur=Robe.cur.id===t.id;const d=document.createElement('div');d.className='sw'+(ok?'':' lock')+(cur?' cur':'');d.dataset.id=t.id;
   GameHTML.into(d).value='<span class="chip" style="background:'+Robe.chipColor(t)+'">'+(ok?'':'🔒')+'</span><span class="nm">'+t.name+'</span><span class="cd">'+(ok?(cur?'穿着中':'点击换上'):'累计登录 '+t.days+' 天解锁<br>还差 '+(t.days-Robe.days)+' 天')+'</span>';
   d.setAttribute('role','button');d.setAttribute('aria-pressed',String(cur));d.tabIndex=0;
   d.onclick=()=>{if(!ok){Game.ui.toast('再登录 '+(t.days-Robe.days)+' 天解锁「'+t.name+'」');return}
    if(cur)return;
    const focused=document.activeElement===d;Sfx.ui();Game.setRobe(t,true);
    if(focused)L.querySelector('.sw.cur')?.focus({preventScroll:true})};
   d.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(!e.repeat)d.click()}});L.appendChild(d)});
  Game.refreshFish();Game.renderTasks();Dao.renderTab();Slips.renderBook()},
 renderTasks(view=Tasks.dailyView()){const L=view.tasks,n=L.filter(t=>t.done).length;Game._taskViewDate=Tasks.today();Game._taskViewVerified=view.verified;$('taskSub').textContent=Game._taskViewDate+(view.verified?' · 今日小事 '+n+'/3 · 每天按日期换新':' · 今日小事待存档恢复后确认');const summary=typeof Sit.summary==='function'?Sit.summary():{total:Sit.total(),by:Sit.by()},by=summary.by;
  const history=summary.unassigned?' · 未分地点的历史记录 '+Sit.fmt(summary.unassigned):summary.excess?' · 分地点记录比累计多 '+Sit.fmt(summary.excess)+'（旧记录差异，保留原值）':'';
  GameHTML.into($('sitTotal')).value='累计静坐 <b>'+Sit.fmt(summary.total)+'</b><small>禅堂 '+Sit.fmt(by.zen||0)+' · 竹林 '+Sit.fmt(by.rain||0)+' · 静室 '+Sit.fmt(by.jingshi||0)+history+'<br>累计包含往日；今日时长见山中札记</small>';
  const list=$('taskList');list.replaceChildren();if(!view.verified)return;L.forEach(t=>{const b=document.createElement('button');b.type='button';b.className='task'+(t.done?' done':'');b.dataset.id=t.id;b.style.width='100%';b.style.color='inherit';b.style.textAlign='left';b.disabled=t.done;
   const ck=document.createElement('span');ck.className='ck';ck.textContent=t.done?'✓':'';const name=document.createElement('span');name.textContent=t.name+(t.done?'':' · 带我去');b.append(ck,name);
   b.setAttribute('aria-label',t.name+(t.done?'，今日已完成':'，带我去'));if(!t.done)b.onclick=()=>{Sfx.ui();$('bag').classList.add('hidden');Game.goTask(t.id)};list.appendChild(b)})},
 refreshDailyViews(){const date=Tasks.today();if(Game._taskGuide&&Game._taskGuide.date!==null&&Game._taskGuide.date!==date)Game.cancelTaskGuide();if(Game._journalDate&&Game._journalDate!==date)Game.closeJournal();
  if(!$('exitConfirm').classList.contains('hidden')&&Game._exitDate!==date){const card=$('exitConfirm').querySelector('.trip-card'),scroll=card.scrollTop;Game.renderExitJournal();card.scrollTop=scroll}
  const active=document.activeElement,bag=$('bag'),map=$('map'),trip=$('trip'),result=$('result');
  const showBag=!bag.classList.contains('hidden'),showMap=!map.classList.contains('hidden'),showTrip=!trip.classList.contains('hidden'),showResult=!result.classList.contains('hidden')&&Game._resultTaskDetails&&Game._resultTaskDetails.taskId;
  // 仅在当日任务来源尚未验证时后台重试，避免用户必须再打开面板才恢复待办。
  const view=showBag||showMap||showTrip||showResult||(Game.started&&Tasks.dailyNeedsVerification())?Tasks.dailyView():null;
  if(showBag&&(Game._taskViewDate!==date||Game._taskViewVerified!==view.verified)){const scroll=bag.scrollTop,had=$('taskList').contains(active),id=had&&active.dataset.id;Game.renderTasks(view);
   if(had){const next=[...$('taskList').querySelectorAll('button')].find(b=>b.dataset.id===id&&!b.disabled)||document.querySelector('.tabs button[data-tab="task"]');if(next)next.focus({preventScroll:true})}bag.scrollTop=scroll}
  if(showMap&&(Game._mapViewDate!==date||Game._mapViewVerified!==view.verified)){const scroll=map.scrollTop,body=$('mapBody'),had=body.contains(active),key=had?{hot:active.dataset.hot,map:active.dataset.map,go:active.dataset.go,guide:active.dataset.guide}:null;
   Game.renderMap(view);Panorama.refreshSelected();if(key){const next=[...body.querySelectorAll('button')].find(b=>b.dataset.hot===key.hot&&b.dataset.map===key.map&&b.dataset.go===key.go&&b.dataset.guide===key.guide);if(next)next.focus({preventScroll:true})}map.scrollTop=scroll}
  if(showTrip&&(Game._tripViewDate!==date||Game._tripViewVerified!==view.verified)){const had=$('tripTasks').contains(active),id=had&&active.dataset.id;Game.renderTripTasks(view);
   if(had){const next=[...$('tripTasks').querySelectorAll('button')].find(b=>b.dataset.id===id)||$('tripSkip');next.focus({preventScroll:true})}}
  if(showResult&&(Game._resultViewDate!==date||Game._resultViewVerified!==view.verified))Game.ui.renderResultTask(Game._resultTaskDetails,view);
 },
 refreshFish(){const record=Store.read('fishbook'),book=record.found?record.value:{}, G=$('fishList');
  if(!record.ok||!book||typeof book!=='object'||Array.isArray(book)||Object.values(book).some(entry=>
   !entry||!Number.isSafeInteger(entry.n)||entry.n<0||!Number.isSafeInteger(entry.max)||entry.max<0)){
   $('fishSub').textContent='图鉴暂时无法读取';G.replaceChildren();return}
  const n=FISH.filter(f=>book[f.id]?.n>0).length;$('fishSub').textContent='已收集 '+n+' / '+FISH.length+' 种（在小院池塘钓鱼）';
  GameHTML.into(G).value='<div class="fishgrid"></div>';const g=G.firstChild;
  FISH.forEach(f=>{const e=book[f.id]?.n>0?book[f.id]:null;const c=document.createElement('div');c.className='fc'+(e?'':' un');c.appendChild(fishImg(f,!e));
   const title=document.createElement('div');title.textContent=e?f.name:'？？？';
   const sub=document.createElement('small');sub.textContent=e?'钓到 '+e.n+' 次 · 最大 '+e.max+'cm':(f.rare>=3?'稀有':'尚未遇见');
   c.append(title,sub);g.appendChild(c)})},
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
 MG:{fishing:'Fishing',muyu:'Muyu',bell:'Bell',sweep:'Sweep',copy:'Copy',zen:'Zen',rain:'Rain',taiji:'Taiji',herb:'Herb',dan:'Dan',star:'Star',qin:'Qin',jingshi:'Jingshi',hut:'Hut',field:'Field',trail:'Trail'},
 homeAllowed(id){if(id!=='hut'&&id!=='field')return true;const remaining=HomeAccess.remaining(id,Robe.days);if(!remaining)return true;Game.ui.toast('还差 '+remaining+' 天解锁'+(id==='hut'?'小屋':'田地')+'，明天再来');return false},
 startMinigame(id){if(Game.mg||!Object.hasOwn(Game.MG,id))return;if(!$('trip').classList.contains('hidden'))Game.closeTrip();if(!Game.homeAllowed(id))return;
  const w=window.__world,files=activityAssets(id),sc=Game.game.scene,key=Game.MG[id],scripts=Game.activityScripts;
  const loadScene=scripts?.has(id)&&!sc.getScene(key)?()=>scripts.load(id,sc,key):null;
  if(loadScene||!Game.assetsReady(files)){if(!w||!w.hero)return;w.target=null;w._navProgress=null;w.hero.setVelocity(0,0);
   // Arcade 物理在场景更新前推进 body，sprite 坐标会在帧末同步；以脚点碰撞体为基准，避免末帧同步被误认作主动走开。
   const anchor=()=>{const p=w.hero.body&&w.hero.body.position;return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:w.hero};
   const x=anchor().x,y=anchor().y,version=Game._navVersion,hot=w.hot;
   Game.waitForAssets(files,()=>Game.started&&window.__world===w&&w.scene.isActive()&&!Game.mg&&!Game.ui.blocked()&&$('lookPicker').classList.contains('hidden')&&Game._navVersion===version&&Math.hypot(anchor().x-x,anchor().y-y)<(id==="trail"&&hot?.game===id&&w.hot===hot?6:2),()=>Game.startMinigame(id),{world:w,loadScene});return}
  if(!sc.getScene(key)){Game.ui.toast('场景暂时没有载入，请再试一次');return}
  Game.clearAssetNotice();Game.cancelTaskGuide();Game.ui.closeResult&&Game.ui.closeResult();const fr=document.getElementById('fishRule');if(fr)fr.remove();if(w)Game.ui.clearToast(w._introToastScope);
  if(!$('coach').classList.contains('hidden'))Game.coachDone();
  Game.mg=id;Game.ui.setAct(null);const tripEl=document.getElementById('trip');if(tripEl)tripEl.classList.add('hidden');sc.sleep('World');sc.run(key)},
 endMinigame(){const sc=Game.game.scene;if(!Game.mg)return;const k=Game.MG[Game.mg];sc.stop(k);Game.mg=null;Game.ui.mgClose();Game.ui.closeResult&&Game.ui.closeResult();const fr=document.getElementById('fishRule');if(fr)fr.remove();sc.wake('World');
  const w=sc.getScene('World');Sfx.ambient(w.M.ambient);Sfx.music(w.M.music||w.mapId);w.hot=null;if(w.M.plots)w.drawPlots();if(w.M.fieldBeds)w.drawHomeField()},
 exit(){Game.cancelAssetWait();Game.clearAssetNotice();Game.cancelTaskGuide();Game._afterTravel=null;Game._navVersion++;const saved=Game.saveLocation();Game.started=false;if(Dialog.open)Dialog.close();if(Game.mg){Game.endMinigame()}const sc=Game.game.scene;(sc.isActive('World')||(sc.isPaused&&sc.isPaused('World')))&&sc.stop('World');Game._hiddenGuidePause=null;Game._hiddenResumeOwner=null;Game._hiddenPausedMg=null;Game._hiddenPausedAudio=null;Game._hiddenPausedClock=null;clearTimeout(Game._coachTimer);Sfx.suspend();['bag','map','qian','slip','result','journal','daoGuide','coach','trip','exitConfirm','lookPicker','lookTools'].forEach(id=>$(id).classList.add('hidden'));Game._journalDate=null;Game._journalReturnFocus=null;Game._exitDate=null;Game._mapOpen=false;Game._mapPausedMg=null;Game._mapPausedAudio=null;Game._mapPausedClock=null;Game._exitPausedMg=null;Game._exitPausedAudio=null;Game._exitPausedClock=null;Game._exitReturnFocus=null;Game.ui.setAct(null);Game.ui.showLogin();
  $('nickErr').textContent=saved===false?'这次停留的位置未能保存，请检查浏览器存储或刷新后重试。':'';
  $('enter').focus()},
};
window.Game=Game;
// —— DOM 事件 ——
// 仅填写输入框。确认入山前不写入存档，只在主动点按时替换名字。
$('suggestNick').onclick=()=>{
 const input=$('nick'),names=['云间客','松下眠','半山月','青石','溪上舟','小满','林间鹿','听雨','白露','晚枫','问竹','南山'];
 const options=names.filter(name=>name!==input.value);
 input.value=options[Math.floor(Math.random()*options.length)];
 $('nickErr').textContent='';
};
$('nick').addEventListener('input',()=>{if($('nickErr').textContent.startsWith('先写个昵称'))$('nickErr').textContent=''});
$('enter').onclick=()=>Game.enter(Game.lastLocation()?'continue':'fresh');
$('startFresh').onclick=()=>Game.enter('fresh');
Mini.init();
Panorama.init();
$('mapExit').onclick=()=>Game.requestExit();
$('nick').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&!e.repeat){e.preventDefault();$('enter').click()}});
$('act').addEventListener('pointerdown',e=>{const w=window.__world,g=Game._taskGuide;Game.ui._actPress=w&&(g||w.hot)?{world:w,map:w.mapId,hot:w.hot,guide:g,pointerId:e.pointerId}:null});
$('act').addEventListener('pointercancel',e=>{const p=Game.ui._actPress;if(p&&p.pointerId===e.pointerId)Game.ui._actPress=null});
$('act').onclick=e=>{e.stopPropagation();const p=Game.ui._actPress;Game.ui._actPress=null;const w=window.__world;
  if(e.detail!==0&&(!p||p.world!==w||p.map!==w.mapId||(p.guide?p.guide!==Game._taskGuide:!!Game._taskGuide||p.hot!==w.hot)||$('act').classList.contains('hidden')||Game.ui.blocked()))return;
  Sfx.ui();Game.ui.act()};
$('btnMap').onclick=()=>{Sfx.ui();Game.openMap()};
$('btnBag').onclick=()=>{Sfx.ui();$('map').classList.add('hidden');Game._mapOpen=false;$('bag').classList.toggle('hidden');Game.renderBag();
 if(!Dao.xiu&&!$('bag').classList.contains('hidden'))Dao.loadStars().then(ok=>{if(ok&&!$('bag').classList.contains('hidden'))Dao.renderTab()})};
$('lookOpen').onclick=()=>{Sfx.ui();$('lookTools').classList.remove('hidden');Look.open('bag',true)};
$('lookPicker').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target instanceof HTMLButtonElement){e.preventDefault();e.stopPropagation();if(!e.repeat)e.target.click()}});
// 常用操作在山中记之后、其余面板之前。按 DOM 顺序收拢焦点，选角仍由它自己的监听器处理。
const topPanel=()=>['exitConfirm','lookPicker','map','trip','journal','result','slip','qian','daoGuide','bag','dlg'].map($).find(el=>!el.classList.contains('hidden'));
const panelEntry={bag:'.tabs button.on',result:'#resClose',slip:'#slipClose',qian:'#qianClose',daoGuide:'#daoNext'};
function restorePanelFocus(worldButton='btnMap'){
 requestAnimationFrame(()=>{
  if(topPanel()||Game.ui.blocked(true))return;
  const active=document.activeElement;
  if(active!==document.body&&active?.getClientRects().length)return;
  const target=Game.mg?($('mgBtnRow').querySelector('button:not([disabled])')||$('mgMap')):$(worldButton);
  target.focus({preventScroll:true});
 });
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 const modal=topPanel();
 if(!modal||modal.id==='lookPicker')return;
 const scope=[modal];
 if(modal.id==='bag')scope.push($('overlayControls'));
 else if(modal.id==='journal'||panelEntry[modal.id])scope.unshift($('overlayControls'));
 const list=scope.flatMap(el=>[...el.querySelectorAll('button,input,select,textarea,summary,[href],[tabindex]')])
  .filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden');
 if(!list.length){e.preventDefault();return}
 const first=list[0],last=list[list.length-1],active=document.activeElement,inside=list.includes(active);
 if(e.shiftKey?(active===first||!inside):(active===last||!inside)){
  e.preventDefault();e.stopPropagation();(e.shiftKey?last:first).focus();
 }
},true);
// Phaser 会捕获空格和 Enter；焦点位于游戏界面按钮时只激活该按钮，不把按键传给世界场景。
// 地图与选角各自已有同样的处理，避免重复触发。
document.addEventListener('keydown',e=>{const b=e.target;if(!Game.started||(!(b instanceof HTMLButtonElement)&&b.tagName!=='SUMMARY')||b.disabled||b.closest('#map,#lookPicker')||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();e.stopPropagation();if(!e.repeat)b.click()});
$('lookMute').onclick=()=>Sfx.setMuted(!Sfx.muted);$('lookExit').onclick=()=>Game.requestExit();
$('overlayMute').onclick=()=>Sfx.setMuted(!Sfx.muted);$('overlayExit').onclick=()=>Game.requestExit();
const syncOverlayControls=()=>{const visible=id=>!$(id).classList.contains('hidden');
 const confirming=visible('exitConfirm'),trip=visible('trip'),look=visible('lookPicker'),map=visible('map');
 const blocked=visible('login')||map||look||trip||confirming;
 const overlay=Game.started&&!blocked&&['bag','qian','slip','result','journal','daoGuide'].some(visible);
 $('overlayControls').classList.toggle('hidden',!overlay);
 // 上层自己的静音和离开接管操作；保留下层布局，但移除下层按钮的可见性与焦点。
 const upper=confirming||look||map||trip||overlay;
 $('hud').querySelector('.btns').classList.toggle('ui-underlay',upper);
 $('mgControls').classList.toggle('ui-underlay',upper);
  for(const id of ['worldActions','mini']){$(id).classList.toggle('ui-underlay',upper);$(id).inert=upper}
 $('mg').inert=upper;
 $('map').inert=confirming;
 $('mapControls').classList.toggle('ui-underlay',confirming||trip||look||overlay);
 $('trip').querySelector('.trip-tools').classList.toggle('ui-underlay',confirming);
 $('lookTools').classList.toggle('ui-underlay',confirming);
};
const overlayObserver=new MutationObserver(records=>{
 syncOverlayControls();
 if($('bag').classList.contains('hidden'))GameSave.cancelPreview?.();
 const panel=topPanel();
 if(panel&&panelEntry[panel.id]&&records.some(r=>r.target===panel)&&!panel.contains(document.activeElement)){
  panel.querySelector(panelEntry[panel.id])?.focus({preventScroll:true});
 }
 Game.queueJournal();
});
['login','bag','map','lookPicker','trip','exitConfirm','qian','slip','result','journal','daoGuide','coach','dlg'].forEach(id=>overlayObserver.observe($(id),{attributes:true,attributeFilter:['class']}));
window.addEventListener('journal-pending',()=>Game.queueJournal());
$('journalClose').onclick=e=>{e.stopPropagation();Sfx.ui();Game.closeJournal()};
$('journal').addEventListener('pointerdown',e=>e.stopPropagation());
$('btnHelp').onclick=()=>{Sfx.ui();Game.coach(matchMedia('(pointer:coarse)').matches)};
$('tripSkip').onclick=()=>{Sfx.ui();Game.closeTrip()};
$('tripMute').onclick=()=>Sfx.setMuted(!Sfx.muted);$('tripExit').onclick=()=>Game.requestExit();$('exitMute').onclick=()=>Sfx.setMuted(!Sfx.muted);
$('exitCancel').onclick=()=>Game.cancelExit();$('exitAccept').onclick=()=>Game.exit();
$('coachOk').onclick=e=>{e.stopPropagation();Sfx.ui();Game.coachDone()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{
 if(b.dataset.close==='map'){Game.closeMap();return}
 $(b.dataset.close).classList.add('hidden');
 restorePanelFocus('btnBag');
});
const bagTabs=document.querySelectorAll('#bag .tabs button');
bagTabs.forEach(b=>{
 b.setAttribute('aria-controls','tab-'+b.dataset.tab);
 b.setAttribute('aria-pressed',String(b.classList.contains('on')));
 b.onclick=()=>{
  if(b.dataset.tab!=='save')GameSave.cancelPreview?.();
  bagTabs.forEach(x=>{
   x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));
   $('tab-'+x.dataset.tab).classList.toggle('hidden',x!==b);
  });
 };
});
$('qianClose').onclick=e=>{e.stopPropagation();Sfx.ui();Slips.close('qian');restorePanelFocus()};
$('qian').addEventListener('pointerdown',e=>e.stopPropagation());
$('slipClose').onclick=e=>{e.stopPropagation();Sfx.ui();Slips.close('slip');restorePanelFocus()};
$('slip').addEventListener('pointerdown',e=>e.stopPropagation());
$('resClose').onclick=e=>{e.stopPropagation();Sfx.ui();const leave=Game._resultLeave;Game.ui.closeResult();if(leave)Game.endMinigame();restorePanelFocus()};
$('result').addEventListener('pointerdown',e=>e.stopPropagation());
$('daoGuide').addEventListener('pointerdown',e=>e.stopPropagation());
$('dlg').addEventListener('pointerdown',e=>{e.stopPropagation();Dialog.next()});
$('btnMute').onclick=()=>{Sfx.setMuted(!Sfx.muted)};
document.addEventListener('mute',e=>{const text=e.detail?'取消静音':'静音';['btnMute','mgMute','lookMute','tripMute','exitMute','overlayMute'].forEach(id=>{$(id).textContent=text;$(id).setAttribute('aria-label',text)});['__muyu','__zen','__qin'].forEach(id=>{const scene=window[id];if(scene&&scene.chant)scene.chant.setMuted(e.detail)});Game.ui.refreshMusic()});
$('btnExit').onclick=()=>Game.requestExit();$('mgLeave').onclick=()=>Game.requestExit();$('mgMute').onclick=()=>Sfx.setMuted(!Sfx.muted);$('mgMap').onclick=()=>Game.openMap();
$('mgExit').onclick=e=>{e.stopPropagation();Game.endMinigame()};
['act','btnMap','btnBag','btnHelp','btnMute','btnExit','mgExit','mgLeave','mgMap','mgMute','map','coachOk','trip','exitConfirm','lookTools','overlayControls'].forEach(id=>$(id).addEventListener('pointerdown',e=>e.stopPropagation()));
$('loadRetry').onclick=()=>Game.retryStartup();
GameSave.init();
// iOS 的软键盘会平移可见视口。只在编辑入口与存档时避让，祈福面板自行处理。
function bindEntryViewport(viewport){
 if(!viewport)return;
 const style=document.body.style;
 let frame=0,tracked=null,last=null;
 function update(){
  frame=0;
  const el=document.activeElement;
  const focused=el&&['nick','loginSaveCode','saveCode'].includes(el.id);
  const covered=window.innerHeight-viewport.height;
  const editing=focused&&viewport.height>0&&covered>60&&Math.abs((viewport.scale||1)-1)<.02;
  if(!editing){
   if(tracked){style.removeProperty('--entry-keyboard');style.removeProperty('--entry-top')}
   tracked=null;last=null;return;
  }
  const top=Math.max(0,Math.min(covered,viewport.offsetTop||0));
  const bottom=Math.max(0,covered-top);
  const signature=[top,bottom,viewport.height,window.innerWidth].join(',');
  if(tracked===el&&last===signature)return;
  tracked=el;last=signature;
  style.setProperty('--entry-top',top+'px');
  style.setProperty('--entry-keyboard',bottom+'px');
  el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update)}
 viewport.addEventListener('resize',schedule);
 viewport.addEventListener('scroll',schedule);
 window.addEventListener('resize',schedule);
 window.addEventListener('pageshow',schedule);
 document.addEventListener('focusin',schedule);
 document.addEventListener('focusout',schedule);
 schedule();
}
bindEntryViewport(window.visualViewport);

// 手机切后台后可能直接回收进程。沿用场景的整秒结算，两个事件连续触发也不会重复记账。
function saveBeforeBackground(){
 Game.saveLocation();
 if(!Game.started||!['zen','rain','jingshi'].includes(Game.mg))return;
 const scene=Game.game.scene.getScene(Game.MG[Game.mg]);
 if(scene?.state==='sitting')scene.commit();
}
window.addEventListener('pagehide',saveBeforeBackground);
// —— 生命周期：只恢复由本次切后台暂停的场景 ——
document.addEventListener('visibilitychange',()=>{const sc=Game.game?.scene,w=window.__world;
 document.body.classList.toggle('game-background',document.hidden);
 if(document.hidden){
  saveBeforeBackground();Game.ui.joyHide();
  if(Game.started&&Game.mg)Game.pauseMinigame('hidden');
  else if(Game.started&&w&&sc?.isActive('World')){
   w.hero?.setVelocity(0,0);w._navProgress=null;w.joy=null;w.input?.keyboard?.resetKeys?.();
   Game._hiddenGuidePause={world:w,guide:Game._taskGuide};sc.pause('World');
  }
  const a=Sfx.ctx();if(a?.state==='running')a.suspend().catch(()=>{});
 }else{
  const held=Game._hiddenGuidePause;Game._hiddenGuidePause=null;
  if(held&&Game.started&&!Game.mg&&w===held.world&&sc){
   sc.resume('World');w._navProgress=null;
   if(held.guide&&Game._taskGuide===held.guide&&!w._routeTransition&&!Game._assetWait)Game.stepTaskGuide(held.guide);
  }
  if(Game._hiddenResumeOwner){const k=Game._hiddenResumeOwner;Game._hiddenResumeOwner=null;Game.resumeMinigame(k)}
  if(Game.started){Game.resumeMinigame('hidden');Sfx.resumeContext();if(Game._mapOpen)Panorama.draw()}
 }
});
window.addEventListener('resize',()=>{if(Game._mapOpen&&!document.hidden)Panorama.draw()});
window.setInterval(()=>{if(document.hidden)return;if(Game.started)Dao.recoverPending();Game.refreshDailyViews();Game.queueJournal();Game.ui.refreshMusic()},1000);
// —— Phaser 启动 ——
// Touch WebKit can keep a live WebGL context but stop presenting frames after a viewport resize.
const touchWebKit=(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches)&&/AppleWebKit/.test(navigator.userAgent)&&
 !/(?:Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent);
Game.activityScripts=window.ActivityScripts;
const entryMapPreload=document.createElement('link');
entryMapPreload.rel='preload';entryMapPreload.as='image';entryMapPreload.type='image/webp';
entryMapPreload.href=mapAssets(entryMap())[0].url;
document.head.append(entryMapPreload);
// 音效和配乐由 Sfx 在玩家进入时统一开启，避免 Phaser 启动时另占一个音频上下文。
Game.game=new Phaser.Game({audio:{noAudio:true},type:touchWebKit?Phaser.CANVAS:Phaser.AUTO,parent:'game',pixelArt:true,roundPixels:true,backgroundColor:'#1d231d',
 scale:{mode:Phaser.Scale.RESIZE,parent:'game',width:'100%',height:'100%'},physics:{default:'arcade'},
 scene:[BootScene,WorldScene,FishingScene,MuyuScene,BellScene,SweepScene,CopyScene,ZenScene,RainScene]});

// 快速转屏时 Phaser 可能已缓存容器的新尺寸，但画布仍是上个方向。以实际绘图区为准。
(function(){
 const parent=$('game');
 let pending=false;
 function sync(){
  pending=false;
  const scale=Game.game.scale;
  if(document.hidden||!scale?.canvas||!parent.clientWidth||!parent.clientHeight)return;
  const changed=scale.getParentBounds(),size=scale.parentSize;
  if(changed||Math.abs(scale.width-size.width)>=1||Math.abs(scale.height-size.height)>=1){
   scale.refresh();
  }
 }
 function request(){if(!pending){pending=true;requestAnimationFrame(sync)}}
 if(typeof ResizeObserver==='function')new ResizeObserver(request).observe(parent);
 window.addEventListener('resize',request);
 window.addEventListener('pageshow',request);
 document.addEventListener('visibilitychange',request);
})();
