// 故障注入：真实丹房、库存与任务/札记模块；不启动浏览器。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sources=Object.fromEntries(['tasks','dao','dan'].map(n=>[n,fs.readFileSync(`v2/js/${n}.js`,'utf8')]));
const clone=x=>structuredClone(x);
function setup(kind){
 let date='2026-11-12',dateReads=0,rollAfter=Infinity;const blocked=new Set(),failAfterWrite=new Set(),readback=new Set(),writes=[];
 const data={inv:{herbs:{mint:2},goods:{tea_mint:1},fieldHarvestApplied:['old-tx']},
  daily:{date,ids:[kind,'fish','bell'],done:{}},activity_marks:{date,done:{}},dan_total:7};
 const Store={P:{get:k=>{if(k!=='date')return null;const value=date;if(++dateReads===rollAfter)date='2026-11-13';return value},has:()=>true},localDate:()=>date,shanghaiHour:()=>10,
  read(k){if(readback.delete(k)||blocked.has('read:'+k))return {ok:false};return Object.hasOwn(data,k)?{ok:true,found:true,value:clone(data[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},
  set(k,v){if(blocked.has('write:'+k))return false;data[k]=clone(v);writes.push([k,clone(v)]);if(failAfterWrite.delete(k))readback.add(k);return true}};
 function reload(){
  const window={addEventListener(){},dispatchEvent(){}},node=()=>({x:0,setAlpha(){return this},setScale(){return this},setDepth(){return this},destroy(){}});
  const Game={renderBag(){},renderTasks(){},ui:{blocked:()=>false,mgBtns(){},mgInfo(){},result(){},toast(){}}};
  const c=vm.createContext({window,Store,Game,Sfx:{task(){},chime(){},brush(){},sweep(){}},Phaser:{Scene:class{}},fetch:async()=>({json:async()=>({lines:[],groups:[]})}),Event:class{},console});
  vm.runInContext(sources.tasks,c);c.Tasks=window.Tasks;c.Journal=window.Journal;
  vm.runInContext(sources.dao,c);c.Dao=window.Dao;
  vm.runInContext(sources.dan+'\nthis.DanScene=DanScene',c);
  const scene=new c.DanScene();Object.assign(scene,{state:'work',n:6,goal:6,sel:'tea_mint',fire:node(),sew:{setVisible(){return this}},workX:160,workY:190,add:{image:node},tweens:{add(){}},time:{delayedCall(){}},sx:160,sy:218});
  return {c,scene,recover(){if(typeof c.Dao.recoverPending==='function')c.Dao.recoverPending()}};
 }
 return {data,blocked,failAfterWrite,writes,reload,nextDay(){date='2026-11-13'},rollAfterDateRead(n){rollAfter=n}};
}
function act(session,kind){if(kind==='dan')session.scene.done();else if(kind==='gift')assert.equal(session.c.Dao.give('amo','tea_mint').ok,true);else{assert.equal(session.c.Dao.wild().ok,true);session.c.Tasks.hit('wild')}}
for(const kind of ['dan','wild','gift'])for(const key of ['activity_marks','daily'])for(const mode of ['read','write']){
 test(`${kind} 的 ${key} ${mode} 失败后刷新恢复，库存只变化一次`,()=>{
  const x=setup(kind),s=x.reload();x.blocked.add(`${mode}:${key}`);act(s,kind);
  const inv=clone(x.data.inv);assert.deepEqual(inv.fieldHarvestApplied,['old-tx']);
  x.blocked.clear();const fresh=x.reload();fresh.recover();fresh.recover();
  assert.equal(x.data.activity_marks.done[kind],true);assert.equal(x.data.daily.done[kind],true);
  assert.deepEqual(x.data.inv.herbs,inv.herbs);assert.deepEqual(x.data.inv.goods,inv.goods);
 });
}
for(const [key,mode] of [['journal_today','read'],['journal_today','write'],['dan_total','write']]){
 test(`丹房的 ${key} ${mode} 失败后恢复，札记与累计数各计一次`,()=>{
  const x=setup('dan'),s=x.reload();x.blocked.add(`${mode}:${key}`);act(s,'dan');x.blocked.clear();
  const fresh=x.reload();fresh.recover();fresh.recover();
  assert.equal(x.data.dan_total,8);assert.deepEqual(x.data.journal_today.goods,['薄荷茶']);assert.equal(x.data.journal_today.goodsTotal,1);
  assert.equal(x.data.inv.goods.tea_mint,2);assert.equal(x.data.inv.herbs.mint,undefined);
 });
}
test('旧累计数无法读取时不消耗丹房材料，恢复读取后可以重试',()=>{
 const x=setup('dan'),s=x.reload(),before=clone(x.data.inv);x.blocked.add('read:dan_total');act(s,'dan');
 assert.deepEqual(x.data.inv,before);assert.equal(x.data.dan_total,7);
 x.blocked.clear();s.scene.button('retry');assert.equal(x.data.inv.goods.tea_mint,2);assert.equal(x.data.dan_total,8);
});
test('丹房使今日三项圆满时，通知落盘失败后刷新仍可恢复',()=>{
 const x=setup('dan');x.data.daily.done={fish:true,bell:true};const s=x.reload();
 x.blocked.add('write:journal_notice');act(s,'dan');assert.equal(x.data.daily.done.dan,true);
 x.blocked.clear();const fresh=x.reload();fresh.recover();fresh.recover();
 assert.deepEqual(x.data.journal_notice,{date:'2026-11-12',status:'pending'});
});
test('札记成功但库存待办清理失败时，反复重启恢复不重复入账',()=>{
 const x=setup('dan'),s=x.reload();x.blocked.add('write:journal_today');act(s,'dan');
 x.blocked.clear();x.blocked.add('write:inv');let fresh=x.reload();fresh.recover();
 assert.deepEqual(x.data.journal_today.goods,['薄荷茶']);assert.equal(x.data.journal_today.goodsTotal,1);
 x.blocked.clear();fresh=x.reload();fresh.recover();fresh.recover();
 assert.deepEqual(x.data.journal_today.goods,['薄荷茶']);assert.equal(x.data.journal_today.goodsTotal,1);assert.equal(x.data.dan_total,8);
});
test('跨日恢复不将旧日赠礼误记入新一天',()=>{
 const x=setup('gift'),s=x.reload();x.blocked.add('write:daily');act(s,'gift');x.blocked.clear();x.nextDay();
 x.data.daily={date:'2026-11-13',ids:['gift','fish','bell'],done:{fish:true}};x.data.activity_marks={date:'2026-11-13',done:{fish:true}};
 const before=clone({daily:x.data.daily,marks:x.data.activity_marks});const fresh=x.reload();fresh.recover();fresh.recover();
 assert.deepEqual({daily:x.data.daily,marks:x.data.activity_marks},before);assert.equal(x.data.inv.giftbook['amo:tea_mint'],'2026-11-12');
});
test('待办队列已满时禁止新交易，不丢弃原事件或扣材料',()=>{
 for(const kind of ['dan','wild','gift']){
  const x=setup(kind);x.data.inv.pendingEvents=Array.from({length:100},(_,i)=>({id:'held-'+i,kind:'gift',date:'2026-11-12'}));
  const before=clone(x.data.inv),s=x.reload();if(kind==='dan')s.scene.done();else if(kind==='wild')assert.equal(s.c.Dao.wild().ok,false);else assert.equal(s.c.Dao.give('amo','tea_mint').ok,false);
  assert.deepEqual(x.data.inv,before);
 }
});
test('坏待办、未来待办和坏札记不会被恢复操作覆盖',()=>{
 for(const kind of ['bad','bad-date','future','journal']){
  const x=setup('dan');x.data.inv.pendingEvents=[kind==='bad'?{id:'bad',kind:'unknown',date:'2026-11-12'}:{id:'held',kind:'dan',date:kind==='future'?'2026-11-13':kind==='bad-date'?'2026-02-30':'2026-11-12',goods:'tea_mint',total:8}];
  if(kind==='journal')x.data.journal_today={date:'2026-11-12',goods:[],eventIds:'坏数据'};
  const before=clone(x.data.inv),s=x.reload();s.recover();assert.deepEqual(x.data.inv,before);
  if(kind==='future')assert.equal(x.data.dan_total,7);
  if(kind==='journal')assert.equal(x.data.journal_today.eventIds,'坏数据');
 }
});
test('已展示的圆满通知不因待办重放而再次展示',()=>{
 const x=setup('dan');x.data.daily.done={fish:true,bell:true};x.data.journal_notice={date:'2026-11-12',status:'seen'};
 const s=x.reload();act(s,'dan');s.recover();assert.deepEqual(x.data.journal_notice,{date:'2026-11-12',status:'seen'});
});
for(const key of ['journal_today','activity_marks','daily','journal_notice'])test(`${key} 写入成功但读回失败时重放不重复`,()=>{
 const x=setup('dan');x.data.daily.done={fish:true,bell:true};x.failAfterWrite.add(key);const s=x.reload();act(s,'dan');
 const fresh=x.reload();fresh.recover();fresh.recover();assert.equal(x.data.dan_total,8);
 assert.deepEqual(x.data.journal_today.goods,['薄荷茶']);assert.equal(x.data.journal_today.goodsTotal,1);
 assert.equal(x.data.daily.done.dan,true);assert.equal(x.data.activity_marks.done.dan,true);assert.equal(x.data.journal_notice.status,'pending');
});
test('损坏的旧赠礼图鉴不可被丹房交易写入不可恢复的库存',()=>{
 for(const giftbook of [null,[]]){const x=setup('dan');x.data.inv.giftbook=giftbook;const before=clone(x.data.inv),s=x.reload();act(s,'dan');assert.deepEqual(x.data.inv,before);assert.equal(s.scene.state,'retry')}
});
for(const [kind,n] of [['wild',3],['gift',2]])test(`${kind} 遇北京时间零点时事实日期与事件日期一致`,()=>{
 const x=setup(kind),s=x.reload();x.rollAfterDateRead(n);act(s,kind);
 const saved=x.writes.find(([k,v])=>k==='inv'&&v.pendingEvents)?.[1];assert.ok(saved);
 const date=saved.pendingEvents[0].date;assert.equal(kind==='wild'?saved.wildDate:saved.giftbook['amo:tea_mint'],date);
});
test('旧会话札记待写入时，恢复丹房不能覆盖未来日期札记',()=>{
 const x=setup('dan'),s=x.reload();x.blocked.add('write:journal_today');s.c.Journal.recordBell();
 x.data.journal_today={date:'2026-11-13',copies:[],goods:['future'],bell:0,copiesTotal:0,goodsTotal:1};
 const before=clone(x.data.journal_today);x.blocked.clear();act(s,'dan');s.recover();
 assert.deepEqual(x.data.journal_today,before);assert.ok(x.data.inv.pendingEvents);
});
test('旧会话待写札记和丹房恢复均不覆盖字段损坏的当日札记',()=>{
 for(const [key,value] of [['goods','原始坏数据'],['copies','原始坏数据'],['bell',-1],['copiesTotal',null],['goodsTotal','3']]){
  const x=setup('dan'),s=x.reload();x.blocked.add('write:journal_today');s.c.Journal.recordBell();
  x.data.journal_today={date:'2026-11-12',[key]:value};const before=clone(x.data.journal_today);x.blocked.clear();act(s,'dan');s.recover();
  assert.deepEqual(x.data.journal_today,before);assert.ok(x.data.inv.pendingEvents);
 }
});
for(const key of ['journal_today','daily','activity_marks','journal_notice'])test(`${key} 的无效日历日期不能被待办恢复覆盖`,()=>{
 const x=setup('dan');if(key==='journal_notice')x.data.daily.done={fish:true,bell:true};
 x.data[key]=key==='journal_today'?{date:'2026-02-30',goods:['原始']}:
  key==='journal_notice'?{date:'2026-02-30',status:'seen'}:
  key==='daily'?{date:'2026-02-30',ids:['dan','fish','bell'],done:{}}:{date:'2026-02-30',done:{}};
 const before=clone(x.data[key]),s=x.reload();act(s,'dan');s.recover();assert.deepEqual(x.data[key],before);assert.ok(x.data.inv.pendingEvents);
});
