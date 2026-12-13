// 收齐赠礼图鉴后，每日三件小事仍应可完成；待补写的真实赠礼优先恢复。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
const DATE='2026-12-13',plain=value=>JSON.parse(JSON.stringify(value));
function setup(seed){
 const data=seed?structuredClone(seed):{inv:{herbs:{},goods:{},giftbook:{}}};
 const errors={read:new Set(),write:new Set()},writes=[],sounds=[];
 const Store={P:{get:k=>k==='date'?DATE:null},localDate:()=>DATE,
  read(k){return errors.read.has(k)?{ok:false}:k in data?{ok:true,found:true,value:structuredClone(data[k])}:{ok:true,found:false}},
  get(k,fallback){const r=this.read(k);return r.ok&&r.found?r.value:fallback},
  set(k,v){writes.push(k);if(errors.write.has(k))return false;data[k]=structuredClone(v);return true}};
 const c={window:{},Store,Sfx:{task(){sounds.push('task')}},Game:{ui:{toast(){}},renderTasks(){},renderBag(){}}};
 vm.createContext(c);for(const name of ['tasks','dao']){vm.runInContext(read(name),c);Object.assign(c,c.window)}
 return {data,errors,writes,sounds,Store,Tasks:c.Tasks,Dao:c.Dao,Journal:c.Journal};
}
function fullBook(x){
 const book={};for(const npc of Object.keys(x.Dao.GIFT_NPC))for(const goods of Object.keys(x.Dao.GOODS))book[npc+':'+goods]='2026-12-12';return book;
}
function completedCollection(){const x=setup();x.data.inv.giftbook=fullBook(x);return x}
function currentDaily(x){x.data.daily={date:DATE,ids:['rain','sweep','gift'],done:{rain:true,sweep:true},auditMarker:'keep'};return x}
function replacement(x){const state=x.Tasks.state();assert.equal(state.ids.length,3);assert.equal(new Set(state.ids).size,3);assert.deepEqual(Array.from(state.ids.slice(0,2)),['rain','sweep']);
 const next=state.ids[2];assert.notEqual(next,'gift','fully collected gift may not remain an impossible daily');assert.match(next,/^talk_/);return {state,next};}

test('收齐15/15后的新一天替换不可达赠礼任务，列表与刷新保持稳定',()=>{
 const x=completedCollection(),before=structuredClone(x.data.inv);assert.ok(x.Tasks.pick(DATE).includes('gift'),'fixture date naturally chooses gift');
 const {state,next}=replacement(x);assert.equal(state.done[next],undefined);assert.deepEqual(x.data.inv,before);
 assert.deepEqual(plain(x.Tasks.state()),plain(state));assert.deepEqual(plain(setup(x.data).Tasks.state()),plain(state));
});
test('旧档2/3保留原进度，替代聊天必须真实完成才触发3/3札记',()=>{
 const x=currentDaily(completedCollection()),before=structuredClone(x.data.inv),{state,next}=replacement(x);
 assert.equal(state.done.rain,true);assert.equal(state.done.sweep,true);assert.equal(state.auditMarker,'keep');assert.equal(x.Journal.pending(),false);assert.equal(x.sounds.length,0);
 assert.equal(x.Tasks.hit(next,{quiet:true}),true);assert.equal(x.Tasks.state().ids.every(id=>x.Tasks.state().done[id]===true),true);assert.equal(x.Journal.pending(),true);
 assert.equal(x.Tasks.hit(next,{quiet:true}),false);assert.equal(x.sounds.length,1);assert.deepEqual(x.data.inv,before);
});
test('已完成赠礼、尚余一种赠礼或读取失败时不改当日任务',()=>{
 for(const mode of ['done','one-left','inv-read','book-read','daily-read','bad-inv','bad-book']){
  const x=currentDaily(completedCollection());
  if(mode==='done')x.data.daily.done.gift=true;
  if(mode==='one-left')delete x.data.inv.giftbook['amo:sachet_mix'];
  if(mode==='inv-read')x.errors.read.add('inv');if(mode==='book-read')x.errors.read.add('giftbook');if(mode==='daily-read')x.errors.read.add('daily');
  if(mode==='bad-inv')x.data.inv=null;if(mode==='bad-book')x.data.giftbook=[];
  const before=structuredClone(x.data);const state=x.Tasks.state();assert.ok(state.ids.includes('gift'),mode);assert.deepEqual(x.data,before,mode);
 }
});
test('旧giftbook和inv内新giftbook合并确认15项，替代不重复现有聊天',()=>{
 const x=completedCollection(),entries=Object.entries(x.data.inv.giftbook);x.data.giftbook=Object.fromEntries(entries.slice(0,7));x.data.inv.giftbook=Object.fromEntries(entries.slice(7));
 x.data.daily={date:DATE,ids:['talk_zhiliao','talk_amo','gift'],done:{talk_zhiliao:true}};
 const before=structuredClone(x.data.inv),state=x.Tasks.state();assert.equal(new Set(state.ids).size,3);assert.deepEqual(Array.from(state.ids.slice(0,2)),['talk_zhiliao','talk_amo']);assert.match(state.ids[2],/^talk_/);assert.notEqual(state.ids[2],'gift');assert.equal(state.done.talk_zhiliao,true);assert.deepEqual(x.data.inv,before);
});
test('当前最后一份礼的outbox恢复优先，日任务写入失败及刷新不被替换',()=>{
 const x=currentDaily(completedCollection());x.data.inv.giftbook['amo:sachet_mix']=DATE;x.data.inv.pendingEvents=[{id:'last-gift',kind:'gift',date:DATE}];
 x.errors.write.add('daily');assert.ok(x.Tasks.state().ids.includes('gift'));assert.equal(x.Dao.recoverPending(),false);assert.ok(x.data.inv.pendingEvents.length);
 const y=setup(x.data);assert.ok(y.Tasks.state().ids.includes('gift'),'state is called before outbox recovery on boot');
 assert.equal(y.Dao.recoverPending(),true);const state=y.Tasks.state();assert.ok(state.ids.includes('gift'));assert.equal(state.done.gift,true);assert.equal(y.data.inv.pendingEvents,undefined);assert.equal(y.Journal.pending(),true);
});
test('已有任务迁移写入失败保留原档，恢复可写后才显示稳定新任务',()=>{
 const x=currentDaily(completedCollection()),before=structuredClone(x.data);x.errors.write.add('daily');
 assert.ok(x.Tasks.state().ids.includes('gift'));assert.deepEqual(x.data,before);x.errors.write.clear();
 const {state,next}=replacement(x);assert.equal(x.data.daily.ids[2],next);assert.deepEqual(plain(setup(x.data).Tasks.state()),plain(state));
});
test('既有完成记录待补写时先保全增量，再迁移不可达赠礼',()=>{
 const x=completedCollection();x.data.daily={date:DATE,ids:['rain','sweep','gift'],done:{rain:true}};x.errors.write.add('daily');
 assert.equal(x.Tasks.hit('sweep',{quiet:true}),true);assert.equal(x.data.daily.done.sweep,undefined);x.errors.write.clear();
 const {state,next}=replacement(x);assert.equal(state.done.rain,true);assert.equal(state.done.sweep,true);assert.equal(state.done[next],undefined);assert.equal(x.data.daily.done.sweep,true);
});
test('迁移写前回读保留另一标签最新完成与任务，读失败或换日不写未知档',()=>{
 for(const mode of ['other-done','gift-done','already-replaced','next-date','read-failed']){
  const x=currentDaily(completedCollection());delete x.data.daily.done.sweep;
  const original=x.Store.read.bind(x.Store);let dailyReads=0,latest;
  x.Store.read=k=>{
   if(k==='daily'&&++dailyReads===2){
    if(mode==='other-done')x.data.daily.done.sweep=true;
    if(mode==='gift-done')x.data.daily.done.gift=true;
    if(mode==='already-replaced'){x.data.daily.ids[2]='talk_master';x.data.daily.done.talk_master=true}
    if(mode==='next-date')x.data.daily={date:'2026-12-14',ids:['fish','bell','talk_amo'],done:{fish:true}};
    latest=structuredClone(x.data.daily);if(mode==='read-failed')return {ok:false};
   }
   return original(k);
  };
  const state=x.Tasks.state();assert.ok(dailyReads>=2,mode+' must check the latest daily before migration');
  if(mode==='other-done'){
   assert.equal(state.done.sweep,true);assert.notEqual(state.ids[2],'gift');assert.equal(x.data.daily.done.sweep,true);
  }else{
   assert.deepEqual(x.data.daily,latest,mode+' must preserve the newer record');assert.equal(x.writes.filter(k=>k==='daily').length,0,mode);
   if(mode==='gift-done'){assert.ok(state.ids.includes('gift'));assert.equal(state.done.gift,true)}
   if(mode==='already-replaced'){assert.equal(state.ids[2],'talk_master');assert.equal(state.done.talk_master,true)}
  }
 }
});
