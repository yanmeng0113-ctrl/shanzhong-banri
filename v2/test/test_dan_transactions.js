// 丹房真实场景和库存模块的离线故障注入，不启动浏览器。
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('./dom-vm.cjs');

function setup(){
 const records={inv:{herbs:{mint:1,ju:1,ai:1,jyh:1},goods:{}}};
 const errors={read:new Set(),write:new Set()};
 const results=[],hits=[],journal=[],buttons=[],infos=[];
 const Store={P:new URLSearchParams(),read(k){if(errors.read.has(k))return {ok:false};return k in records?{ok:true,found:true,value:structuredClone(records[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},set(k,v){if(errors.write.has(k))return false;records[k]=structuredClone(v);return true},localDate:()=> '2026-11-12',shanghaiHour:()=>10};
 const node=()=>({setAlpha(){return this},setScale(){return this},setDepth(){return this},setPosition(x,y){this.x=x;this.y=y;return this},setVisible(v){this.visible=v;return this},destroy(){},x:0});
 const Game={renderBag(){},ui:{blocked:()=>false,mgInfo:s=>infos.push(s),mgBtns:b=>buttons.push(b),result:r=>results.push(r),toast(){}}};
 const Tasks={hitForDate:id=>{hits.push(id);return true}},Journal={recordGoodsEvent:n=>{if(errors.write.has('journal_today'))return false;journal.push(n);return true}};
 const context={window:{Tasks,Journal},Store,Game,Phaser:{Scene:class{}},Tasks,Journal,Sfx:{sweep(){},brush(){},chime(){}},fetch:async()=>({json:async()=>({lines:[],groups:[]})}),console};
 vm.createContext(context);vm.runInContext(fs.readFileSync('v2/js/dao.js','utf8'),context);context.Dao=context.window.Dao;
 vm.runInContext(fs.readFileSync('v2/js/dan.js','utf8')+'\nthis.DanScene=DanScene',context);
 const scene=new context.DanScene();Object.assign(scene,{state:'pick',sel:'sachet_mix',pick:{style:{},querySelectorAll:()=>[]},fire:node(),hit:node(),sew:node(),add:{image:node,circle:node,rectangle:node},tweens:{add(){}},time:{delayedCall(){}},sx:160,sy:218});
 return {scene,records,errors,results,hits,journal,buttons,infos,Dao:context.Dao};
}
function finish(s){for(let i=0;i<6;i++)s.work()}
test('香囊制作对象和点击区在桌面，煮茶仍在炉子',()=>{
 const a=setup();a.scene.start();assert.equal(a.scene.hit.x,220);assert.equal(a.scene.hit.y,210);assert.equal(a.scene.sew.visible,true);
 const b=setup();b.scene.sel='tea_mint';b.records.inv.herbs.mint=2;b.scene.start();assert.equal(b.scene.hit.x,160);assert.equal(b.scene.hit.y,190);assert.equal(b.scene.sew.visible,false);
});

test('开始与中途退出不消耗材料，多种材料和成品在完成时一次写入',()=>{
 const x=setup(),before=structuredClone(x.records.inv);x.scene.start();assert.deepEqual(x.records.inv,before);
 x.scene.work();assert.deepEqual(x.records.inv,before);for(let i=0;i<5;i++)x.scene.work();
 assert.deepEqual(x.records.inv,{herbs:{},goods:{sachet_mix:1},danTotal:1});assert.equal(x.hits.length,1);assert.equal(x.results.length,1);
 assert.equal(x.results[0].got[0],'山中记 +1（累计做了 1 份）');
});
test('成品保存后札记暂不可写，结算标待补并在存储恢复后只补记一次',()=>{
 const x=setup();
 x.errors.write.add('journal_today');x.scene.start();finish(x.scene);
 assert.deepEqual(x.records.inv.herbs,{});
 assert.deepEqual(x.records.inv.goods,{sachet_mix:1});
 assert.equal(x.records.inv.pendingEvents.length,1);
 assert.equal(x.results[0].got[0],'成品已保存，山中记待补写');
 assert.deepEqual(x.journal,[]);
 assert.deepEqual(x.hits,[]);
 x.errors.write.delete('journal_today');
 assert.equal(x.Dao.recoverPending(),true);
 assert.equal(x.Dao.recoverPending(),true);
 assert.deepEqual(x.records.inv.goods,{sachet_mix:1});
 assert.equal(x.records.inv.pendingEvents,undefined);
 assert.equal(x.journal.length,1);
 assert.deepEqual(x.hits,['dan']);
});
test('完成时读写失败不扣料、不虚报，恢复后可重试且不会重复入账',()=>{
 for(const mode of ['read','write']){const x=setup(),before=structuredClone(x.records.inv);x.scene.start();x.errors[mode].add('inv');finish(x.scene);
  assert.deepEqual(x.records.inv,before);assert.deepEqual(x.hits,[]);assert.deepEqual(x.journal,[]);assert.deepEqual(x.results,[]);
  assert(x.buttons.at(-1).some(b=>b.id==='retry'));assert(x.buttons.at(-1).some(b=>b.id==='cancel'));
  x.errors[mode].delete('inv');x.scene.button('retry');assert.equal(x.records.inv.goods.sachet_mix,1);assert.equal(x.hits.length,1);assert.equal(x.results.length,1);
  x.scene.button('retry');x.scene.done();assert.equal(x.records.inv.goods.sachet_mix,1);assert.equal(x.hits.length,1);
 }
});
test('制作中材料变化必须重新检查，失败后可取消或补齐材料重试',()=>{
 const x=setup();x.scene.start();delete x.records.inv.herbs.ai;const before=structuredClone(x.records.inv);finish(x.scene);
 assert.deepEqual(x.records.inv,before);assert.deepEqual(x.hits,[]);assert.deepEqual(x.results,[]);
 x.records.inv.herbs.ai=1;x.scene.done();assert.equal(x.records.inv.goods.sachet_mix,1);assert.equal(x.hits.length,1);
});
test('保存失败可返回选方子，重新读取失败不会覆盖存档',()=>{
 const x=setup(),before=structuredClone(x.records.inv);x.scene.start();x.errors.write.add('inv');finish(x.scene);
 x.scene.button('cancel');assert.equal(x.scene.state,'pick');assert.deepEqual(x.records.inv,before);
 x.errors.read.add('inv');x.scene.button('make');assert.equal(x.scene.state,'pick');assert.deepEqual(x.records.inv,before);
 assert(x.infos.at(-1).includes('无法读取'));assert(x.buttons.at(-1).some(b=>b.id==='cancel'));
 x.errors.read.delete('inv');x.scene.button('cancel');assert.equal(x.scene.state,'pick');assert.deepEqual(x.records.inv,before);
});
test('旧存档和扩展字段保留，小屋已预留成品不会减少',()=>{
 const x=setup();Object.assign(x.records.inv,{goods:{sachet_mix:1},giftbook:{'amo:tea_mint':'2026-11-11'},fieldHarvestApplied:['tx1']});
 x.scene.start();finish(x.scene);assert.deepEqual(x.records.inv,{herbs:{},goods:{sachet_mix:2},giftbook:{'amo:tea_mint':'2026-11-11'},fieldHarvestApplied:['tx1'],danTotal:1});
});
test('坏档与超安全整数不得覆盖',()=>{
 for(const value of [null,[],{herbs:null,goods:{}},{herbs:{mint:1,ju:1,ai:1,jyh:1},goods:{sachet_mix:Number.MAX_SAFE_INTEGER}}]){
  const x=setup();x.scene.start();x.records.inv=value;const before=structuredClone(value);finish(x.scene);
  assert.deepEqual(x.records.inv,before);assert.deepEqual(x.hits,[]);assert.deepEqual(x.results,[]);
 }
});
