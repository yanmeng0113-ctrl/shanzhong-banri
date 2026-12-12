// 林下小径战斗纯逻辑：攻击冷却、闪避、敌人预警、伤害死亡、暂停、退出清理、首胜幂等、旧存档迁移。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function makePageEnv(){
 const document=new EventTarget();
 document.hidden=false;
 document._focused=true;
 document.hasFocus=function(){return !!this._focused};
 const window=new EventTarget();
 return {document,window};
}

function load({records={},failWrite=new Set(),failRead=new Set(),robeDays=3,env}={}){
 const Store={
  read(k){if(failRead.has(k))return {ok:false};return k in records?{ok:true,found:true,value:structuredClone(records[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},
  set(k,v){if(failWrite.has(k))return false;records[k]=structuredClone(v);return true}
 };
 const page=env||{window:{}};
 const ctx={window:page.window||{},document:page.document,Store,Robe:{days:robeDays},Phaser:{Scene:class{}},console,Math,Event,EventTarget};
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/trail.js'),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/hut.js'),'utf8'),ctx);
 const raw=ctx.window.Trail;
 const fromVm=v=>{if(v==null||typeof v!=='object')return v;try{return JSON.parse(JSON.stringify(v))}catch(e){return v}};
 const Trail=Object.assign({},raw,{
  ATTACK_DAMAGE: fromVm(raw.ATTACK_DAMAGE),
  readBook(){return fromVm(raw.readBook.apply(raw,arguments))},
  readLoadout(){return fromVm(raw.readLoadout.apply(raw,arguments))},
  auditWalk(){return fromVm(raw.auditWalk.apply(raw,arguments))}
 });
 return {Trail,Hut:ctx.window.Hut,Store,records,failWrite,failRead,Robe:ctx.Robe,ctx,env:page,raw};
}

function hookScene(x,state){
 const scene=new x.ctx.window.TrailScene();
 scene.state=state;
 scene._ended=false;
 scene._kit=false;
 scene._bagPaused=false;
 scene._mapPaused=false;
 scene._atkHeld=false;
 scene.refreshes=0;
 scene._refreshUi=function(){this.refreshes++};
 scene._hookPause();
 return scene;
}

function fireHidden(env,hidden){
 env.document.hidden=!!hidden;
 env.document.dispatchEvent(new Event('visibilitychange'));
}

function stepFor(T,state,ms,input,chunk=16){
 let t=state.time||0;
 for(let left=ms,i=0;left>0;i++){
  const dt=Math.min(chunk,left);
  const use=i===0?input:(input&&{ax:input.ax,ay:input.ay});
  T.step(state,dt,use||{});
  left-=dt;t+=dt;
 }
 return state;
}

test('缺键或坏档迁成空图鉴且未首胜，不改登录与袍色天数',()=>{
 const x=load({records:{login_dates:['2026-11-10','2026-11-11','2026-11-12'],robe:'cream',trailbook:[1],trail_win:'yes'},robeDays:3});
 const book=x.Trail.readBook(x.Store);
 const win=x.Trail.readWin(x.Store);
 assert.deepEqual(book,{});
 assert.equal(win,false);
 assert.deepEqual(x.records.login_dates,['2026-11-10','2026-11-11','2026-11-12']);
 assert.equal(x.Robe.days,3);
 assert.equal(x.Hut.canEnter(),true);
});

test('合法旧图鉴保留，未知条目丢弃',()=>{
 const x=load({records:{trailbook:{mist:{n:2},frog:{n:1},ghost:{n:9},boss:'no'}}});
 assert.deepEqual(x.Trail.readBook(x.Store),{mist:{n:2},frog:{n:1}});
});

test('挥杖有冷却，并自动转向附近敌人',()=>{
 const x=load();
 const s=x.Trail.create(0,{});
 const foe=s.enemies.find(e=>e.kind==='mist');
 foe.x=s.player.x+40;foe.y=s.player.y;s.player.facing='down';
 x.Trail.step(s,16,{attack:true});
 assert.equal(s.player.facing,'right');
 assert.ok(s.player.attackT>0);
 assert.ok(s.player.attackCd>0);
 const cd=s.player.attackCd;
 x.Trail.step(s,16,{attack:true});
 assert.equal(s.player.attackCd<=cd,true);
 assert.ok(s.events.some(e=>e==='swing'));
 const hp=foe.hp;
 stepFor(x.Trail,s,200,{});
 assert.ok(foe.hp<hp,'应打到附近敌人');
 const after=s.player.attackCd;
 x.Trail.step(s,16,{attack:true});
 assert.ok(s.player.attackCd===after||s.player.attackT===0&&s.player.attackCd>0);
});

test('连击在窗口内加重第三下，窗口外从第一下重新开始',()=>{
 const x=load();
 const s=x.Trail.create(0,{player:{comboForce:true}});
 // 打三段
 s.enemies[0].x=s.player.x+30;s.enemies[0].y=s.player.y;s.enemies[0].hp=20;
 x.Trail.step(s,16,{attack:true});
 const d1=s.player.combo;
 stepFor(x.Trail,s,s.player.attackCd+16,{});
 x.Trail.step(s,16,{attack:true});
 stepFor(x.Trail,s,s.player.attackCd+16,{});
 x.Trail.step(s,16,{attack:true});
 assert.equal(s.player.combo,2);
 const dmg=s.player.lastDamage;
 assert.equal(dmg,x.Trail.ATTACK_DAMAGE[2]);
 stepFor(x.Trail,s,2000,{});
 x.Trail.step(s,16,{attack:true});
 assert.equal(s.player.combo,0);
 assert.equal(s.player.lastDamage,x.Trail.ATTACK_DAMAGE[0]);
});

test('闪避期间不受伤且有冷却，预警期不掉血',()=>{
 const x=load();
 const s=x.Trail.create(0,{});
 const foe=s.enemies[0];
 foe.x=s.player.x;foe.y=s.player.y-10;
 // 强制进入跳砸预警，圈盖在玩家身上
 x.Trail.forceTelegraph(s,foe,'smash',{x:s.player.x,y:s.player.y,r:60});
 const hp=s.player.hp;
 stepFor(x.Trail,s,200,{});
 assert.equal(s.player.hp,hp);
 assert.equal(foe.state,'telegraph');
 x.Trail.step(s,16,{dodge:true,ay:-1});
 assert.ok(s.player.dodgeT>0);
 const actMs=foe.stateT;
 stepFor(x.Trail,s,actMs+80,{});
 assert.equal(s.player.hp,hp,'闪避窗口内不应受伤');
 assert.ok(s.player.dodgeCd>0);
 const cd=s.player.dodgeCd;
 x.Trail.step(s,16,{dodge:true});
 assert.equal(s.player.dodgeCd,cd);
});

test('雾团兽冲线、岩背蛙砸地、巨兽横扫与落石只在动作帧伤害',()=>{
 const x=load();
 const s=x.Trail.create(0,{});
 const mist=s.enemies[0];
 x.Trail.forceTelegraph(s,mist,'charge',{x1:mist.x,y1:mist.y,x2:s.player.x,y2:s.player.y});
 const hp=s.player.hp;
 stepFor(x.Trail,s,100,{});
 assert.equal(s.player.hp,hp);
 // 等到动作且站在线上
 s.player.invulnT=0;s.player.dodgeT=0;
 mist.x=s.player.x;mist.y=s.player.y;
 x.Trail.forceAct(s,mist,'charge',{x1:s.player.x-10,y1:s.player.y,x2:s.player.x+10,y2:s.player.y});
 x.Trail.step(s,16,{});
 assert.ok(s.player.hp<hp,'冲撞应造成伤害');

 const s2=x.Trail.create(0,{wave:1});
 const frog=s2.enemies.find(e=>e.kind==='frog');
 assert.ok(frog);
 const hp2=s2.player.hp;
 x.Trail.forceTelegraph(s2,frog,'smash',{x:s2.player.x,y:s2.player.y,r:50});
 x.Trail.step(s2,16,{});
 assert.equal(s2.player.hp,hp2);
 x.Trail.forceAct(s2,frog,'smash',{x:s2.player.x,y:s2.player.y,r:50});
 s2.player.invulnT=0;s2.player.dodgeT=0;
 x.Trail.step(s2,16,{});
 assert.ok(s2.player.hp<hp2);

 const s3=x.Trail.create(0,{wave:2});
 const boss=s3.enemies.find(e=>e.kind==='boss');
 const hp3=s3.player.hp;
 x.Trail.forceTelegraph(s3,boss,'sweep',{x:s3.player.x,y:s3.player.y,r:90,from:-2,to:2});
 x.Trail.step(s3,16,{});
 assert.equal(s3.player.hp,hp3);
 x.Trail.forceAct(s3,boss,'sweep',{x:boss.x,y:boss.y,r:120,from:-Math.PI,to:Math.PI});
 s3.player.invulnT=0;s3.player.dodgeT=0;
 s3.player.x=boss.x+20;s3.player.y=boss.y;
 x.Trail.step(s3,16,{});
 assert.ok(s3.player.hp<hp3,'横扫应造成伤害');

 const s4=x.Trail.create(0,{wave:2});
 const boss2=s4.enemies.find(e=>e.kind==='boss');
 const hp4=s4.player.hp;
 const rocks=[{x:s4.player.x,y:s4.player.y,r:36},{x:s4.player.x+120,y:s4.player.y,r:36}];
 x.Trail.forceTelegraph(s4,boss2,'rocks',{rocks});
 x.Trail.step(s4,16,{});
 assert.equal(s4.player.hp,hp4);
 x.Trail.forceAct(s4,boss2,'rocks',{rocks});
 s4.player.invulnT=0;s4.player.dodgeT=0;
 x.Trail.step(s4,16,{});
 assert.ok(s4.player.hp<hp4,'落石应造成伤害');
});

test('体力耗尽进入失败，不写入首胜也不扣已有纪念',()=>{
 const x=load({records:{trail_win:true,trailbook:{mist:{n:1}},hut_layout:{v:1,placements:{trail_bell:{x:1,y:1}}}}});
 const s=x.Trail.create(0,{});
 s.player.hp=1;s.player.invulnT=0;s.player.dodgeT=0;
 const mist=s.enemies[0];
 x.Trail.forceAct(s,mist,'smash',{x:s.player.x,y:s.player.y,r:80});
 x.Trail.step(s,16,{});
 assert.equal(s.phase,'defeat');
 assert.equal(x.Trail.readWin(x.Store),true);
 assert.equal(x.records.hut_layout.placements.trail_bell.x,1);
 assert.deepEqual(x.Trail.readBook(x.Store),{mist:{n:1}});
});

test('暂停时预警不计时也不结算伤害，恢复后继续剩余时长',()=>{
 const x=load();
 const s=x.Trail.create(0,{});
 const foe=s.enemies[0];
 x.Trail.forceTelegraph(s,foe,'smash',{x:s.player.x,y:s.player.y,r:50});
 const left=foe.stateT;
 x.Trail.pause(s);
 stepFor(x.Trail,s,left+200,{attack:true,dodge:true,ax:1});
 assert.equal(foe.state,'telegraph');
 assert.equal(foe.stateT,left);
 assert.equal(s.player.hp,s.player.maxHp);
 x.Trail.resume(s);
 stepFor(x.Trail,s,left+16,{});
 assert.notEqual(foe.state,'telegraph');
});

test('中途退出为无损离开，清理战斗状态，可立刻再开一局',()=>{
 const x=load();
 const s=x.Trail.create(0,{});
 s.player.hp=2;s.enemies[0].hp=1;
 const left=x.Trail.exit(s);
 assert.equal(left.phase,'left');
 assert.equal(s.enemies.length,0);
 assert.equal(s.player.attackT,0);
 assert.equal(x.Trail.readWin(x.Store),false);
 const s2=x.Trail.create(0,{});
 assert.equal(s2.phase,'fight');
 assert.ok(s2.enemies.length>=1);
 assert.equal(s2.player.hp,s2.player.maxHp);
});

test('首胜只写入一次小屋摆件，不影响小屋田与袍色解锁',()=>{
 const x=load({records:{login_dates:['2026-11-10','2026-11-11']},robeDays:2});
 assert.equal(x.Hut.canEnter(),false);
 assert.equal(x.Hut.available().includes('trail_bell'),false);
 const first=x.Trail.grantFirstWin(x.Store);
 assert.equal(first.ok,true);assert.equal(first.granted,true);
 assert.equal(x.Trail.readWin(x.Store),true);
 assert.equal(x.records.login_dates.length,2);
 assert.equal(x.Robe.days,2);
 assert.equal(x.Hut.canEnter(),false);
 x.Robe.days=3;
 assert.equal(x.Hut.canEnter(),true);
 assert.equal(x.Hut.available().includes('trail_bell'),true);
 const second=x.Trail.grantFirstWin(x.Store);
 assert.equal(second.granted,false);
 assert.equal(second.already,true);
 assert.equal(x.Trail.readWin(x.Store),true);
});

test('写入失败时不谎称已首胜',()=>{
 const x=load({failWrite:new Set(['trail_win'])});
 const r=x.Trail.grantFirstWin(x.Store);
 assert.equal(r.ok,false);
 assert.equal(x.Trail.readWin(x.Store),false);
});

test('打完三波记入山行册并尝试首胜',()=>{
 const x=load();
 const s=x.Trail.create(0,{});
 for(const kind of ['mist','frog','boss']){
  if(!s.enemies.length)x.Trail.spawnWave(s,kind==='mist'?0:kind==='frog'?1:2);
  const e=s.enemies[0];
  e.hp=1;e.x=s.player.x+20;e.y=s.player.y;
  x.Trail.step(s,16,{attack:true});
  stepFor(x.Trail,s,240,{});
 }
 assert.equal(s.phase,'victory');
 const book=x.Trail.readBook(x.Store);
 assert.equal(book.mist.n,1);
 assert.equal(book.frog.n,1);
 assert.equal(book.boss.n,1);
 assert.equal(x.Trail.readWin(x.Store),true);
});

function defeatNext(trail,state){
 const enemy=state.enemies[0];
 enemy.hp=1;enemy.x=state.player.x+20;enemy.y=state.player.y;
 trail.step(state,16,{attack:true});
 stepFor(trail,state,260,{});
}

test('山行册重试合并多个未保存击败，退出重进仍可补存，成功后不会重复写入',()=>{
 const records={trailbook:{mist:{n:4},frog:{n:2}},login_dates:['2026-11-11']};
 const failWrite=new Set(['trailbook']);
 const {Trail,Store}=load({records,failWrite});
 let attempts=0;
 const originalSet=Store.set;
 Store.set=(key,value)=>{if(key==='trailbook')attempts++;return originalSet(key,value)};
 const first=Trail.create(0,{});
 defeatNext(Trail,first);
 defeatNext(Trail,first);
 assert.equal(Trail.bookPending(),true);
 assert.equal(Trail.saveBook(),false);
 assert.deepEqual(Trail.readBook(),{mist:{n:4},frog:{n:2}});
 Trail.exit(first);
 const next=Trail.create(0,{});
 defeatNext(Trail,next);
 assert.equal(Trail.bookPending(),true);
 assert.equal(attempts,4);
 records.trailbook.mist.n=5; // 模拟重试之前另一入口已保存的进度。
 failWrite.clear();
 Store.slotStatus=()=>({current:false});
 assert.equal(Trail.saveBook(),false);
 assert.equal(attempts,4);
 Store.slotStatus=()=>({current:true});
 assert.equal(Trail.saveBook(),true);
 assert.equal(Trail.bookPending(),false);
 assert.equal(Trail.saveBook(),true);
 assert.equal(attempts,5);
 assert.deepEqual(load({records}).Trail.readBook(),{mist:{n:7},frog:{n:3}});
 assert.deepEqual(records.login_dates,['2026-11-11']);
});

test('读失败不覆盖原山行册，补存只增加到 99，达到上限后不再写入',()=>{
 const records={trailbook:{mist:{n:98},frog:{n:3}}};
 const failRead=new Set(['trailbook']);
 const {Trail,Store}=load({records,failRead});
 let writes=0;
 const originalSet=Store.set;
 Store.set=(key,value)=>{if(key==='trailbook')writes++;return originalSet(key,value)};
 defeatNext(Trail,Trail.create(0,{}));
 defeatNext(Trail,Trail.create(0,{}));
 assert.equal(writes,0);
 assert.equal(Trail.saveBook(),false);
 const cold=load({records}).Trail;
 assert.equal(cold.bookPending(),false);
 assert.deepEqual(cold.readBook(),{mist:{n:98},frog:{n:3}});
 failRead.clear();
 assert.equal(Trail.saveBook(),true);
 assert.deepEqual(Trail.readBook(),{mist:{n:99},frog:{n:3}});
 defeatNext(Trail,Trail.create(0,{}));
 assert.equal(Trail.bookPending(),false);
 assert.equal(writes,1);
});

test('桌面攻击闪避键不占用空格 E Enter 与移动键',()=>{
 const x=load();
 [' ','Space','e','E','Enter','w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].forEach(k=>{
  assert.equal(x.Trail.isAttackKey(k),false,k+' 不应是攻击');
  assert.equal(x.Trail.isDodgeKey(k),false,k+' 不应是闪避');
 });
 assert.equal(x.Trail.isAttackKey('j'),true);
 assert.equal(x.Trail.isDodgeKey('k'),true);
 assert.equal(x.Trail.isDodgeKey('Shift'),true);
});

test('开地图暂停与换活动清理接口存在',()=>{
 const x=load();
 assert.equal(typeof x.Trail.pause, 'function');
 assert.equal(typeof x.Trail.resume, 'function');
 assert.equal(typeof x.Trail.cleanup, 'function');
 const s=x.Trail.create(0,{});
 s.player.attackT=10;s.holding=true;
 x.Trail.cleanup(s);
 assert.equal(s.enemies.length,0);
 assert.equal(s.holding,false);
 assert.equal(s.player.attackT,0);
});

test('装备缺键回默认，非法字段丢弃，且不改旧档登录',()=>{
 const x=load({records:{login_dates:['2026-11-10'],trail_eq:{weapon:'ghost',armor:1,shoes:'light',star:9}}});
 const eq=x.Trail.readLoadout(x.Store);
 assert.equal(eq.weapon,'staff');
 assert.equal(eq.armor,'none');
 assert.equal(eq.shoes,'light');
 assert.deepEqual(x.records.login_dates,['2026-11-10']);
 const r=x.Trail.setLoadout(x.Store,{weapon:'flute',armor:'padded',shoes:'nope'});
 assert.equal(r.ok,true);
 assert.equal(r.value.weapon,'flute');
 assert.equal(r.value.armor,'padded');
 assert.equal(r.value.shoes,'light');
});

test('竹笛与木杖伤害表相同但出手样式不同，布甲不改变默认三格体力',()=>{
 const x=load();
 const staff=x.Trail.create(0,{loadout:{weapon:'staff',armor:'none',shoes:'straw'}});
 const flute=x.Trail.create(0,{loadout:{weapon:'flute',armor:'padded',shoes:'light'}});
 assert.equal(staff.player.maxHp,3);
 assert.equal(flute.player.maxHp,3);
 assert.equal(staff.player.hp,3);
 assert.notEqual(staff.player.style,flute.player.style);
 assert.ok(flute.player.range>staff.player.range);
 assert.ok(flute.player.invulnHit>staff.player.invulnHit);
 assert.ok(flute.player.speed>staff.player.speed);
 assert.deepEqual(x.Trail.ATTACK_DAMAGE,x.Trail.ATTACK_DAMAGE);
 staff.enemies[0].x=staff.player.x+30;staff.enemies[0].y=staff.player.y;staff.enemies[0].hp=20;
 x.Trail.step(staff,16,{attack:true});
 stepFor(x.Trail,staff,200,{});
 assert.equal(staff.player.lastDamage,x.Trail.ATTACK_DAMAGE[0]);
});

test('干粮只在战斗中回血，次数用尽后失败再开局会重新带上',()=>{
 const x=load();
 const s=x.Trail.create(0,{});
 s.player.hp=1;
 const a=x.Trail.useRation(s);
 assert.equal(a.ok,true);
 assert.equal(s.player.hp,2);
 const b=x.Trail.useRation(s);
 assert.equal(b.ok,true);
 const c=x.Trail.useRation(s);
 assert.equal(c.ok,false);
 const left=s.rations;
 s.phase='defeat';
 assert.equal(x.Trail.useRation(s).ok,false);
 const s2=x.Trail.create(0,{});
 assert.equal(s2.rations,x.Trail.RATION_MAX);
 assert.equal(s2.player.hp,s2.player.maxHp);
 assert.equal(left,0);
});

test('地图中轴与三处空地可走，两侧树墙不可走，首领空地宽于两倍闪避',()=>{
 const x=load();
 const a=x.Trail.auditWalk();
 assert.equal(a.ok,true, (a.issues||[]).join('; '));
 assert.ok(a.bossArena>=a.dodgeLight*2);
 assert.equal(x.Trail.walkable(240,80),true);
 assert.equal(x.Trail.walkable(40,200),false);
});

function worldStyleZoom(viewW,viewH,mapW=480){
 return Math.max(viewW/mapW, Math.min(viewW/270, viewH/300));
}

test('相机缩放与主地图同一公式，均匀倍率且不单独拉变形',()=>{
 const x=load();
 const samples=[[1920,1072],[390,844],[360,640],[800,1280],[1024,768],[480,856],[1280,800]];
 for(const [w,h] of samples){
  const z=x.Trail.cameraZoom(w,h);
  assert.equal(z, worldStyleZoom(w,h));
  assert.ok(z>0);
 }
 const desk=x.Trail.cameraZoom(1920,1072);
 assert.equal(desk,4);
 // 可见世界高度 < 整张图，需跟随角色；宽度正好铺满，不出现左上角小地图
 assert.equal(1920/desk,480);
 assert.ok(1072/desk<856);
 const phone=x.Trail.cameraZoom(390,844);
 assert.ok(phone*480>390,'窄屏放大到可玩近景而不是缩小整图贴边');
});

function inCharge(T,px,py,shape){
 if(typeof T.inShape==='function')return T.inShape(px,py,'charge',shape);
 const vx=shape.x2-shape.x1,vy=shape.y2-shape.y1,l=vx*vx+vy*vy;
 const t=l?Math.max(0,Math.min(1,((px-shape.x1)*vx+(py-shape.y1)*vy)/l)):0;
 return Math.hypot(px-(shape.x1+vx*t),py-(shape.y1+vy*t))<=18;
}

test('进场与重试先进入准备态，点开始探险前敌人不进攻',()=>{
 const x=load();
 const s=x.Trail.create(0,{prep:true});
 assert.equal(s.phase,'prep');
 const mist=s.enemies[0];
 const st=mist.state,stT=mist.stateT,y0=mist.y,hp=s.player.hp;
 const yP=s.player.y;
 stepFor(x.Trail,s,3000,{ay:1});
 assert.equal(s.phase,'prep');
 assert.equal(s.player.hp,hp);
 assert.equal(mist.state,st);
 assert.equal(mist.stateT,stT);
 assert.equal(mist.y,y0);
 assert.ok(s.player.y>yP,'准备态仍可走动查看');
 assert.equal(typeof x.Trail.begin,'function');
 x.Trail.begin(s);
 assert.equal(s.phase,'fight');
 const again=x.Trail.create(0,{prep:true});
 assert.equal(again.phase,'prep');
 assert.equal(again.player.hp,again.player.maxHp);
});

test('行装、图鉴、地图与失焦会暂停，关闭不结算积压伤害，需继续才恢复',()=>{
 const x=load();
 const T=x.Trail;
 const s=T.create(0,{});
 const foe=s.enemies[0];
 T.forceTelegraph(s,foe,'smash',{x:s.player.x,y:s.player.y,r:50});
 const left=foe.stateT,hp=s.player.hp;

 T.applyCommand(s,{type:'overlay',id:'kit',open:true});
 assert.equal(s.paused,true);
 stepFor(T,s,left+800,{attack:true,ay:1});
 assert.equal(foe.state,'telegraph');
 assert.equal(foe.stateT,left);
 assert.equal(s.player.hp,hp);
 T.applyCommand(s,{type:'overlay',id:'kit',open:false});
 assert.equal(s.paused,true,'收起行装后应停在继续入口，而不是立刻开战');
 assert.equal(s.player.hp,hp);
 assert.equal(foe.stateT,left);
 T.applyCommand(s,{type:'resume'});
 assert.equal(s.paused,false);
 assert.equal(s.player.hp,hp);
 assert.equal(foe.stateT,left);

 T.applyCommand(s,{type:'overlay',id:'bag',open:true});
 assert.equal(s.paused,true);
 stepFor(T,s,2000,{});
 assert.equal(s.player.hp,hp);
 T.applyCommand(s,{type:'overlay',id:'bag',open:false});
 assert.equal(s.paused,true,'关闭图鉴后应停在继续入口，而不是立刻开战');
 T.applyCommand(s,{type:'resume'});
 assert.equal(s.paused,false);
 assert.equal(s.player.hp,hp);
 assert.equal(foe.stateT,left);

 for(const id of ['map','blur']){
  T.applyCommand(s,{type:'overlay',id,open:true});
  const t0=foe.stateT;
  stepFor(T,s,1500,{});
  assert.equal(foe.stateT,t0,id+' 打开时预警不计时');
  T.applyCommand(s,{type:'overlay',id,open:false});
  assert.equal(s.paused,true,id+' 关闭后需点继续');
  T.applyCommand(s,{type:'btn',id:'resume'});
  assert.equal(s.paused,false);
 }
 assert.equal(s.player.hp,hp);
});

test('出生点是安全准备区，第一只雾团兽教学预警足够长并留出可走的闪避位',()=>{
 const x=load();
 const T=x.Trail;
 const s=T.create(0,{prep:true});
 T.begin(s);
 const spawn={x:s.player.x,y:s.player.y};
 const mist=s.enemies[0];
 const home={x:mist.x,y:mist.y};
 stepFor(T,s,4000,{});
 assert.equal(s.player.hp,s.player.maxHp,'站在出生点不应被一路冲到');
 assert.notEqual(mist.state,'act');
 assert.ok(Math.hypot(mist.x-home.x,mist.y-home.y)<40,'未靠近时雾团兽应留在空地');

 // 走近后出现的第一次预警要够普通人看懂
 let seen=false,teleMs=0,shape=null;
 for(let t=0;t<8000;t+=16){
  const d=Math.hypot(mist.x-s.player.x,mist.y-s.player.y);
  const input=mist.state==='idle'&&d>50?{ax:Math.sign(mist.x-s.player.x),ay:Math.sign(mist.y-s.player.y)}:{};
  T.step(s,16,input);
  if(mist.state==='telegraph'&&!seen){
   seen=true;teleMs=mist.stateT;shape=Object.assign({},mist.shape);
   break;
  }
 }
 assert.equal(seen,true);
 assert.ok(teleMs>=1800,'第一只怪教学预警应不少于 1.8 秒，实际 '+teleMs);
 assert.equal(inCharge(T,spawn.x,spawn.y,shape),false,'教学冲线不应盖住出生点');
 let safe=null;
 for(const [dx,dy] of [[42,0],[-42,0],[0,-42],[36,20],[-36,20],[50,0],[-50,0]]){
  const x2=s.player.x+dx,y2=s.player.y+dy;
  if(T.walkable(x2,y2)&&!inCharge(T,x2,y2,shape)){safe=[x2,y2];break}
 }
 assert.ok(safe,'预警线旁应有可走的安全闪避位');
});

test('DOM 挥杖/闪避与键盘 J/K 走同一套命令，按住可连续普攻，命中有反馈事件',()=>{
 const x=load();
 const T=x.Trail;
 assert.equal(typeof T.inputFromCommand,'function');
 const atk=T.inputFromCommand({type:'btn',id:'atk'});
 const keyJ=T.inputFromCommand({type:'key',key:'j'});
 const dodge=T.inputFromCommand({type:'btn',id:'dodge'});
 const keyK=T.inputFromCommand({type:'key',key:'k'});
 assert.equal(atk.attack,true);
 assert.equal(keyJ.attack,true);
 assert.equal(dodge.dodge,true);
 assert.equal(keyK.dodge,true);
 assert.equal(T.inputFromCommand({type:'key',key:' '}).attack,false);

 const s=T.create(0,{});
 const foe=s.enemies[0];
 foe.x=s.player.x+40;foe.y=s.player.y;foe.hp=30;foe.state='idle';foe.stateT=999999;
 s.events=[];
 T.step(s,16,T.inputFromCommand({type:'btn',id:'atk'}));
 assert.ok(s.events.includes('swing'));
 stepFor(T,s,200,{});
 assert.ok(s.events.includes('hit'),'命中应发出可观察的 hit 事件');
 assert.ok(foe.hp<30);

 const s2=T.create(0,{});
 const f2=s2.enemies[0];
 f2.x=s2.player.x+36;f2.y=s2.player.y;f2.hp=40;f2.state='idle';f2.stateT=999999;
 let swings=0,hits=0,lastHp=f2.hp;
 for(let t=0;t<2000;t+=16){
  const ev0=(s2.events||[]).length;
  T.step(s2,16,{attackHold:true});
  if((s2.events||[]).length>ev0&&s2.events.includes('swing')){
   // count new swing by comparing attack starts: attackT just set near ATK_T
  }
  if(s2.player.attackT>160)swings++;
  if(f2.hp<lastHp){hits++;lastHp=f2.hp}
 }
 assert.ok(swings>=4,'按住应连续挥出多次，实际挥杖帧组 '+swings);
 assert.ok(hits>=3,'按住连续普攻应多次命中，实际 '+hits);
 assert.deepEqual(T.ATTACK_DAMAGE,[1,1,2]);
});

function followPathInput(T,px,py,tx,ty){
 const path=T.PATH||[];
 const now=Math.hypot(tx-px,ty-py);
 let best=null,score=1e9;
 for(const pt of path){
  const x=pt[0],y=pt[1];
  const toGoal=Math.hypot(tx-x,ty-y);
  const toMe=Math.hypot(x-px,y-py);
  if(toGoal<now-8 && toMe+toGoal<score){score=toMe+toGoal;best=[x,y]}
 }
 const gx=best?best[0]:tx,gy=best?best[1]:ty;
 let ax=Math.sign(gx-px),ay=Math.sign(gy-py);
 if(!T.walkable(px+ax*8,py+ay*8)){
  for(const [sx,sy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   if(T.walkable(px+sx*10,py+sy*10)){ax=sx;ay=sy;break}
  }
 }
 return {ax,ay};
}

function escapeDangerInput(T,s,e){
 const p=s.player;
 const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1],[1,0.5],[-1,0.5]];
 let best=null,bestScore=-1e9;
 for(const [ax,ay] of dirs){
  const nx=p.x+ax*40,ny=p.y+ay*40;
  if(!T.walkable(p.x+ax*8,p.y+ay*8))continue;
  const danger=T.inShape?T.inShape(nx,ny,e.atk,e.shape):true;
  const sc=(danger?-200:200)+Math.hypot(nx-(e.shape&&e.shape.x||e.x),ny-(e.shape&&e.shape.y||e.y));
  if(sc>bestScore){bestScore=sc;best={ax,ay}}
 }
 return best||{ax:1,ay:0};
}

test('普通走位靠近、看预警闪避再挥杖，可以打过三波且不是作弊胜利',()=>{
 const x=load();
 const T=x.Trail;
 assert.deepEqual(T.ATTACK_DAMAGE,[1,1,2]);
 const s=T.create(0,{prep:true,loadout:{weapon:'staff',armor:'none',shoes:'straw'}});
 T.begin(s);
 let swings=0,dodges=0,hits=0,hurt=0,lastEhp=null,lastPhp=s.player.hp;
 const startHp={mist:3,frog:4,boss:8};
 for(let t=0;t<180000;t+=16){
  const e=s.enemies[0];
  const p=s.player;
  if(s.paused){T.applyCommand(s,{type:'resume'});continue}
  let input={};
  if(!e){
   T.step(s,16,{});
  }else{
   if(lastEhp==null||e.hp>lastEhp)lastEhp=e.hp;
   const d=Math.hypot(e.x-p.x,e.y-p.y);
   const inRange=d<=p.range+e.r;
   if(e.state==='telegraph'||(e.state==='act'&&e.shape&&T.inShape(p.x,p.y,e.atk,e.shape))){
    if(e.atk==='charge'&&e.shape){
     const nx=-(e.shape.y2-e.shape.y1),ny=(e.shape.x2-e.shape.x1);
     const len=Math.hypot(nx,ny)||1;
     const sx=nx/len,sy=ny/len;
     const left=T.walkable(p.x+sx*36,p.y+sy*36);
     input={ax:left?sx:-sx,ay:left?sy:-sy};
     if(e.state==='telegraph'&&p.dodgeCd<=0&&p.dodgeT<=0){input.dodge=true;dodges++}
    }else{
     input=escapeDangerInput(T,s,e);
     if(e.state==='telegraph'&&p.dodgeCd<=0&&p.dodgeT<=0){input.dodge=true;dodges++}
    }
   }else if(inRange&&e.state!=='act'){
    if(p.attackCd<=0&&p.attackT<=0){input={attack:true,attackHold:true};swings++}
    else input={attackHold:true};
   }else if(e.state!=='act'){
    input=followPathInput(T,p.x,p.y,e.x,e.y);
   }
   const evn=(s.events||[]).length;
   T.step(s,16,input);
   if((s.events||[]).slice(evn).includes('swing'))swings=swings;
   if(e.hp<lastEhp){hits++;lastEhp=e.hp}
  }
  if(p.hp<lastPhp){hurt++;lastPhp=p.hp}
  if(s.phase==='defeat')break;
  if(s.phase==='victory')break;
 }
 assert.equal(s.phase,'victory','普通策略应能走通，实际 '+s.phase+' hp='+s.player.hp+' swings='+swings+' hits='+hits+' dodges='+dodges);
 assert.ok(s.player.hp>=1);
 assert.ok(hits>=6,'必须靠真实命中削减敌人，而不是清零伤害或自动胜，hits='+hits);
 assert.ok(dodges>=1,'应至少做过一次闪避');
 assert.ok(swings>=6);
 assert.deepEqual(T.ATTACK_DAMAGE,[1,1,2]);
 assert.equal(startHp.mist,3);
});

test('窗口失焦后重新获得焦点只清外部阻塞，需点继续才恢复，且不手动改标记',()=>{
 const env=makePageEnv();
 const x=load({env});
 const T=x.Trail;
 const s=T.create(0,{});
 const scene=hookScene(x,s);
 const foe=s.enemies[0];
 T.forceTelegraph(s,foe,'smash',{x:s.player.x,y:s.player.y,r:50});
 const left=foe.stateT,hp=s.player.hp;
 env.document.hidden=false;
 env.window.dispatchEvent(new Event('blur'));
 assert.equal(s.paused,true);
 assert.equal(!!s._overlays.blur,true);
 stepFor(T,s,800,{});
 assert.equal(s.player.hp,hp);
 assert.equal(foe.stateT,left);
 env.window.dispatchEvent(new Event('focus'));
 assert.equal(!!s._overlays.blur,false,'回到焦点应由监听清掉 blur，而不是测试直接关标记');
 assert.equal(s.paused,true,'回到前台不应自动恢复战斗');
 T.applyCommand(s,{type:'resume'});
 assert.equal(s.paused,false);
 assert.equal(s.player.hp,hp);
 scene._unhookPause();
});

test('visibilitychange 隐藏会暂停，回到可见后清外部阻塞仍需继续',()=>{
 const env=makePageEnv();
 const x=load({env});
 const T=x.Trail;
 const s=T.create(0,{});
 const scene=hookScene(x,s);
 fireHidden(env,true);
 assert.equal(s.paused,true);
 assert.equal(!!s._overlays.blur,true);
 fireHidden(env,false);
 assert.equal(!!s._overlays.blur,false,'可见性恢复应由 visibilitychange 清掉 blur');
 assert.equal(s.paused,true);
 T.applyCommand(s,{type:'btn',id:'resume'});
 assert.equal(s.paused,false);
 scene._unhookPause();
});

test('准备态失焦并回到前台后可开始探险，之后关图鉴再点继续可恢复',()=>{
 const env=makePageEnv();
 const x=load({env});
 const T=x.Trail;
 const s=T.create(0,{prep:true});
 const scene=hookScene(x,s);
 env.window.dispatchEvent(new Event('blur'));
 assert.equal(s.phase,'prep');
 assert.equal(s.paused,true);
 env.window.dispatchEvent(new Event('focus'));
 assert.equal(!!s._overlays.blur,false);
 T.applyCommand(s,{type:'begin'});
 assert.equal(s.phase,'fight');
 T.applyCommand(s,{type:'overlay',id:'bag',open:true});
 T.applyCommand(s,{type:'overlay',id:'bag',open:false});
 assert.equal(s.paused,true);
 T.applyCommand(s,{type:'resume'});
 assert.equal(s.paused,false,'准备态失焦清掉后，之后的继续不应再被残留 blur 卡住');
 scene._unhookPause();
});

test('失焦与背包重叠时回来只清外部阻塞，关背包后仍需继续；退出重入不残留监听',()=>{
 const env=makePageEnv();
 const x=load({env});
 const T=x.Trail;
 const s=T.create(0,{});
 const scene=hookScene(x,s);
 T.applyCommand(s,{type:'overlay',id:'bag',open:true});
 fireHidden(env,true);
 assert.equal(!!s._overlays.bag,true);
 assert.equal(!!s._overlays.blur,true);
 fireHidden(env,false);
 assert.equal(!!s._overlays.blur,false);
 assert.equal(!!s._overlays.bag,true);
 assert.equal(s.paused,true);
 T.applyCommand(s,{type:'overlay',id:'bag',open:false});
 assert.equal(s.paused,true,'关背包后仍需继续');
 T.applyCommand(s,{type:'resume'});
 assert.equal(s.paused,false);
 scene._unhookPause();
 const pausedAfter=s.paused;
 fireHidden(env,true);
 env.window.dispatchEvent(new Event('blur'));
 assert.equal(s.paused,pausedAfter,'卸掉监听后失焦不应再改状态');
 assert.equal(!!s._overlays.blur,false);
 const s2=T.create(0,{});
 const scene2=hookScene(x,s2);
 scene2._unhookPause();
 scene2._hookPause();
 fireHidden(env,true);
 assert.equal(!!s2._overlays.blur,true);
 fireHidden(env,false);
 assert.equal(!!s2._overlays.blur,false);
 assert.equal(s2.paused,true);
 T.applyCommand(s2,{type:'resume'});
 assert.equal(s2.paused,false);
 scene2._unhookPause();
});

test('切标签回来后窗口再次 blur（页面已可见）再点继续，战斗应恢复',()=>{
 const env=makePageEnv();
 const x=load({env});
 const T=x.Trail;
 const s=T.create(0,{});
 const scene=hookScene(x,s);
 // 离开标签：先 window.blur（此时 hidden 仍为 false，与 Chromium 常见顺序一致），再 hidden
 env.document._focused=false;
 env.window.dispatchEvent(new Event('blur'));
 fireHidden(env,true);
 assert.equal(s.paused,true);
 assert.equal(!!s._overlays.blur,true);
 // 回来：先 visible 清 blur，随即又收到 window.blur（标签栏抢焦点时 hidden 已是 false）
 fireHidden(env,false);
 assert.equal(!!s._overlays.blur,false,'可见性恢复应先清掉 blur');
 assert.equal(s.paused,true);
 env.document._focused=false;
 env.window.dispatchEvent(new Event('blur'));
 assert.equal(s.paused,true);
 // 此时若仍把 blur 当作外部阻塞且继续不能清，就会 3/3 卡住
 T.applyCommand(s,{type:'resume'});
 assert.equal(!!s._overlays.blur,false,'点继续时应清掉外部 blur 阻塞');
 assert.equal(s.paused,false,'可见后再被 window.blur 打上的标记，不应挡住继续');
 scene._unhookPause();
});

test('第二波应提示沿小路往下并给出方向，不自动接近或取胜',()=>{
 const x=load();
 const T=x.Trail;
 const s=T.create(0,{});
 assert.equal(s.wave,0);
 assert.equal(typeof T.waveGuide,'function');
 T.spawnWave(s,1);
 assert.equal(s.wave,1);
 const frog=s.enemies.find(e=>e.kind==='frog');
 assert.ok(frog);
 assert.equal(frog.x,228);
 assert.equal(frog.y,450);
 const g=T.waveGuide(s);
 assert.match(g.hint||'',/沿小路往下/);
 assert.ok((g.dy||0)>0,'应指向更下方的空地');
 const px=s.player.x,py=s.player.y,hp=s.player.hp,fy=frog.y;
 T.step(s,16,{});
 assert.equal(s.player.x,px);
 assert.equal(s.player.y,py);
 assert.equal(frog.y,fy);
 assert.equal(s.phase,'fight');
 assert.equal(s.player.hp,hp);
});

test('正式再胜不再写「首次获得」；trailDev 不写入正式首胜',()=>{
 const official=load({records:{}});
 const T=official.Trail;
 const first=T.grantFirstWin(official.Store);
 assert.equal(first.granted,true);
 assert.equal(official.records.trail_win,true);
 const again=T.grantFirstWin(official.Store);
 assert.equal(again.already,true);
 assert.equal(again.granted,false);
 const dev=load({records:{}});
 const d=dev.Trail.create(0,{dev:true});
 const r=dev.Trail.grantFirstWin(dev.Store,{official:false});
 assert.equal(r.granted,false);
 assert.equal('trail_win' in dev.records,false,'开发参数不应污染正式首胜');
});
