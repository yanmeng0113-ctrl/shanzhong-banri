// 回访玩家可能已用完首篮草药。用实际存档、配方、野采、田和赠礼模块检查当日任务。
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scripts=['store','tasks','dao','farm','field','hut'].map(name=>new vm.Script(fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'),{filename:name+'.js'}));
const date='2026-12-13',yesterday='2026-12-12',plain=x=>JSON.parse(JSON.stringify(x));
const inv=()=>({herbs:{},goods:{},giftbook:{'zhiliao:sachet_mix':yesterday}});
const daily=()=>({date,ids:['rain','sweep','gift'],done:{rain:true,sweep:true},marker:'keep'});
function setup(seed={},day=date,days=2){
 const raw=new Map(),fail={read:'',write:''},writes=[];
 const localStorage={getItem(k){if(k===fail.read)throw Error('read');return raw.get(k)??null},
  setItem(k,v){if(k===fail.write)throw Error('quota');writes.push(k);raw.set(k,v)}};
 const c={localStorage,location:{search:''},URLSearchParams,Phaser:{Scene:class{}},Robe:{days},
  Game:{ui:{toast(){}},renderTasks(){},renderBag(){}},Sfx:{task(){}}};
 c.window=c;vm.createContext(c);for(const script of scripts)script.runInContext(c);
 const {Store,Tasks}=c;Store.localDate=()=>day;
 for(const [k,v] of Object.entries({herb_starter:1,inv:inv(),...seed}))Store.set(k,v);
 writes.length=0;
 return {c,Store,Tasks,raw,fail,writes,state:()=>plain(Tasks.state()),reload(){const x=setup({},day,days);x.raw.clear();for(const [k,v] of raw)x.raw.set(k,v);return x}};
}
function replacement(s,index){
 assert.equal(new Set(s.ids).size,3);const id=s.ids[index];assert.match(id,/^talk_/);assert.equal(s.done[id],undefined);return id
}
test('二日回访只剩一次野采且无库存，新抽与已完成两项的旧赠礼档都可当天完成',()=>{
 const fresh=setup();assert.deepEqual(plain(fresh.Tasks.pick(date)),daily().ids);
 const id=replacement(fresh.state(),2),old=daily();old.done[id]=true;
 const x=setup({daily:old}),before=x.raw.get('yq2_inv'),state=x.state();
 assert.deepEqual(state,{...daily(),ids:['rain','sweep',id]});assert.deepEqual(x.writes,['yq2_daily']);
 assert.equal(x.c.Journal.pending(),false);assert.equal(x.Tasks.hit(id,{quiet:true}),true);
 const y=x.reload();assert.equal(y.state().done[id],true);assert.equal(y.c.Journal.pending(),true);assert.equal(y.raw.get('yq2_inv'),before);
});
test('空库存时丹房和赠礼可分别替换，双抽不重名，不覆盖已完成项目',()=>{
 const d=setup({},'2026-12-16'),s=d.state();assert.deepEqual(plain(d.Tasks.pick(s.date)),['jingshi','dan','talk_amo']);
 replacement(s,1);assert.equal(s.ids[2],'talk_amo');
 const both=setup({},'2027-01-06'),b=both.state();assert.deepEqual(plain(both.Tasks.pick(b.date)),['muyu','dan','gift']);
 replacement(b,1);replacement(b,2);assert.deepEqual(both.reload().state(),b);
 for(const done of ['dan','gift']){
  const rec={date,ids:['talk_amo','dan','gift'],done:{[done]:true}},x=setup({daily:rec}),next=x.state();
  assert.equal(next.done[done],true);assert(next.ids.includes(done));replacement(next,done==='gift'?1:2);
 }
});
test('只加两份薄荷、首篮未领、药圃成熟或可进的私人田成熟都保留制作与赠礼',()=>{
 const today={date,ids:['rain','dan','gift'],done:{}},plot={date:yesterday,herb:'mint',water:false};
 for(const change of [{inv:{...inv(),herbs:{mint:2}}},{herb_starter:0},{herb_starter:false},{plots:[plot,null,null]},
   {field_plots:[null,plot,null,null,null,null]}]){
  const x=setup({daily:today,...change},date,7);
  assert.deepEqual(x.state(),today);assert.deepEqual(x.writes,[]);
 }
 const first=setup({daily:today});first.raw.delete('yq2_herb_starter');first.raw.delete('yq2_inv');assert.deepEqual(first.state(),today);
 const growing=setup({daily:today,plots:[{...plot,date,water:true},null,null],field_plots:[null,plot,null,null,null,null]});
 assert.equal(growing.c.Field.canEnter(),false);const s=growing.state();replacement(s,1);replacement(s,2);
});
test('尚可采一次时保留仅差一份的方子，真实野采后按结果重算并兼容旧野采日期',()=>{
 const today={date,ids:['rain','dan','gift'],done:{}},one={...inv(),herbs:{mint:1}};
 for(const [roll,expected] of [[0,'mint'],[.26,'ju'],[.51,'ai'],[.76,'jyh']]){
  const x=setup({daily:today,inv:one});assert.deepEqual(x.state(),today);
  vm.runInContext('Math.random=()=>'+roll,x.c);assert.equal(x.c.Dao.wild().id,expected);
  const s=x.state();if(expected==='mint')assert.deepEqual(s,today);else{replacement(s,1);replacement(s,2)}
  assert.equal(x.c.Dao.wild().reason,'done');assert.deepEqual(x.reload().state(),s);
 }
 for(const change of [{inv:one,wild_date:date},{inv:{...one,wildDate:date}}])replacement(setup({daily:today,...change}).state(),2);
});
test('赠礼仅匹配未收品种，已摆成品可收回，现成成品不能代替今日制作',()=>{
 const book={},x=setup();for(const n of Object.keys(x.c.Dao.GIFT_NPC))for(const g of Object.keys(x.c.Dao.GOODS))if(n+':'+g!=='amo:sachet_ai')book[n+':'+g]=yesterday;
 const today={date,ids:['rain','dan','gift'],done:{}};
 const wrong=setup({daily:today,giftbook:book,inv:{herbs:{mint:2},goods:{tea_mint:1}}}).state();
 assert.equal(wrong.ids[1],'dan');replacement(wrong,2);
 const right=setup({daily:today,giftbook:book,inv:{herbs:{ai:2},goods:{}}});assert.deepEqual(right.state(),today);
 const held=setup({daily:today,inv:{herbs:{},goods:{sachet_ai:1},giftbook:book}},date,3);
 assert(held.c.Hut.place('sachet_ai',2,3).ok);assert.equal(held.c.Hut.freeGoods('sachet_ai'),0);
 const state=held.state();replacement(state,1);assert.equal(state.ids[2],'gift');assert(held.c.Hut.remove('sachet_ai').ok);
 assert(held.c.Dao.give('amo','sachet_ai').ok);assert.equal(held.state().done.gift,true);
});
test('储存不可读、记录异常、药材收获或成品事务在途时不改旧档，恢复后再判定',()=>{
 const today={date,ids:['rain','dan','gift'],done:{}};
 for(const key of ['daily','inv','giftbook','plots','field_plots','herb_starter','wild_date','herb_txn','field_harvest_txn']){
  const x=setup({daily:today},date,7);x.fail.read=x.Store.NS+key;
  if(key==='daily'){assert.equal(x.Tasks.dailyView().verified,false);assert.deepEqual(JSON.parse(x.raw.get('yq2_daily')),today)}
  else assert.deepEqual(x.state().ids,today.ids,key);
  assert.deepEqual(x.writes,[],key);x.fail.read='';replacement(x.state(),1);
 }
 for(const bad of [{inv:{...inv(),herbs:{mint:-1}}},{inv:{...inv(),goods:{tea_mint:null}}},{herb_starter:'1'},
   {wild_date:'2026-02-31'},{inv:{...inv(),wildDate:'bad'}},{plots:[null,null,{}]},{field_plots:[]},
   {herb_txn:{id:'a'}},{field_harvest_txn:{id:'b'}},{inv:{...inv(),pendingEvents:'bad'}}]){
  const x=setup({daily:today,...bad},date,7);assert.deepEqual(x.state(),today);assert.deepEqual(x.writes,[]);
 }
 for(const kind of ['dan','gift']){
  const pending={id:'pending',date,kind,...(kind==='dan'?{goods:'tea_mint',total:1}:{})};
  const x=setup({daily:today,inv:{...inv(),pendingEvents:[pending]}});
  assert.deepEqual(x.state(),today);assert.deepEqual(x.writes,[]);assert(x.c.Dao.recoverPending());
  const s=x.state();assert.equal(s.done[kind],true);assert(s.ids.includes(kind));replacement(s,kind==='gift'?1:2);
 }
});
test('迁移时写入失败、跨日或别页补齐药材都不覆盖原进度',()=>{
 const x=setup({daily:daily()});x.fail.write=x.Store.NS+'daily';assert.deepEqual(x.state(),daily());assert.deepEqual(x.reload().state().done,daily().done);
 x.fail.write='';replacement(x.state(),2);
 for(const mode of ['date','inventory','complete']){
  const y=setup({daily:daily()}),read=y.Store.read;let reads=0;
  y.Store.read=k=>{
   if(k==='daily'&&++reads===2){
    if(mode==='inventory')y.raw.set('yq2_inv',JSON.stringify({...inv(),herbs:{mint:2}}));
    if(mode==='complete')y.raw.set('yq2_daily',JSON.stringify({...daily(),done:{...daily().done,gift:true}}));
    if(mode==='date')y.Store.localDate=()=> '2026-12-14';
   }
   return read(k)
  };
  const state=y.state();assert(reads>=2);assert(state.ids.includes('gift'));assert.deepEqual(y.writes,[]);
  if(mode==='complete')assert.equal(state.done.gift,true);
 }
});
test('读取最后一块田期间换日或别页完成，不把旧判断写回新任务',()=>{
 for(const mode of ['new-day','existing-day','finished']){
  const existing=mode!=='new-day',x=setup(existing?{daily:daily()}:{}),read=x.Store.read;
  const updated=mode==='finished'?{...daily(),done:{...daily().done,gift:true}}:{date:'2026-12-14',ids:['bell','fish','talk_amo'],done:{fish:true}};
  let reads=0;
  x.Store.read=k=>{
   if(k==='field_plots'&&++reads===(existing?2:1)){
    if(mode!=='finished')x.Store.localDate=()=>updated.date;
    x.raw.set('yq2_daily',JSON.stringify(updated));
   }
   return read(k)
  };
  const value=x.state();assert(reads>0);assert.deepEqual(JSON.parse(x.raw.get('yq2_daily')),updated,mode);assert.deepEqual(x.writes,[]);
  if(mode==='finished')assert.deepEqual(value,updated);
 }
});
