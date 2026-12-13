// 小屋成品预留与赠礼的真实模块回归；不启动浏览器。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup({hut = true} = {}) {
 let now=1000;
 const records = {inv:{herbs:{},goods:{tea_mint:1}}};
 const errors = {read:new Set(),write:new Set()};
 const hits=[];const toasts=[];
 const Store = {
  P:new URLSearchParams('date=2026-11-12'),
  read(k){if(errors.read.has(k))return {ok:false};return k in records?{ok:true,found:true,value:structuredClone(records[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},
  set(k,v){if(errors.write.has(k))return false;records[k]=structuredClone(v);return true},
  localDate(){return '2026-11-12'},shanghaiHour(){return 10}
 };
 const elements={};
 const makeElement=()=>({textContent:'',style:{},children:[],classList:{add(){},remove(){},contains(){return true}},
  addEventListener(){},replaceChildren(){this.children=[]},appendChild(el){this.children.push(el)},focus(){}});
 const element=id=>elements[id]||(elements[id]=makeElement());
 const context={window:{},Store,Robe:{days:3},Phaser:{Scene:class{}},
  document:{getElementById:element,createElement:makeElement},
  Game:{renderBag(){},ui:{toast:v=>toasts.push(v),setAct(){},hint(){}}},
  Tasks:{hit:id=>hits.push(id),hitForDate:id=>{hits.push(id);return true}},Sfx:{type(){},meow(){},purr(){}},
  fetch:async()=>({json:async()=>({lines:[],groups:[]})}),
  performance:{now:()=>now},setInterval:()=>1,clearInterval(){},setTimeout(){},console};
 vm.createContext(context);
 context.window.Tasks=context.Tasks;
 if(hut)vm.runInContext(fs.readFileSync('v2/js/hut.js','utf8'),context);
 vm.runInContext(fs.readFileSync('v2/js/dao.js','utf8'),context);
 context.Dao=context.window.Dao;
 vm.runInContext(fs.readFileSync('v2/js/npc.js','utf8'),context);
 return {context,records,errors,hits,toasts,advance:ms=>{now+=ms},Dao:context.Dao,Hut:context.window.Hut,Dialog:context.window.Dialog};
}

test('小屋已摆放的唯一成品不可赠送、不可通过负数 add 扣除',()=>{
 const x=setup();assert.equal(x.Hut.place('tea_mint',1,1).ok,true);
 assert.equal(x.Dao.giftFor('zhiliao'),null);
 assert.equal(x.Dao.give('zhiliao','tea_mint').ok,false);
 assert.equal(x.Dao.add('goods','tea_mint',-1),false);
 assert.equal(x.records.inv.goods.tea_mint,1);assert.deepEqual(x.hits,[]);
});

test('库存两份且预留一份时可送另一份，预留仍在且记录真实赠礼',()=>{
 const x=setup();x.records.inv.goods.tea_mint=2;assert.equal(x.Hut.place('tea_mint',1,1).ok,true);
 assert.equal(x.Dao.giftFor('zhiliao'),'tea_mint');const r=x.Dao.give('zhiliao','tea_mint');
 assert.equal(r.ok,true);assert.equal(x.records.inv.goods.tea_mint,1);assert.equal(x.Hut.reservedGoods('tea_mint'),1);
 assert.equal(x.Dao.gifts()['zhiliao:tea_mint'],'2026-11-12');assert.deepEqual(x.hits,['gift']);
});

test('布局不可读或坏档时拒绝赠送和扣成品',()=>{
 for(const mode of ['read','invalid']){
  const x=setup();if(mode==='read')x.errors.read.add('hut_layout');else x.records.hut_layout={v:1,placements:{unknown:{x:0,y:0}}};
  assert.equal(x.Dao.giftFor('zhiliao'),null);assert.equal(x.Dao.give('zhiliao','tea_mint').ok,false);
  assert.equal(x.Dao.add('goods','tea_mint',-1),false);assert.equal(x.records.inv.goods.tea_mint,1);assert.deepEqual(x.hits,[]);
 }
});

test('库存读取或写入失败时不假赠、不扣库存或记任务',()=>{
 for(const mode of ['read','write']){
  const x=setup();x.errors[mode].add('inv');const result=x.Dao.give('zhiliao','tea_mint');
  assert.equal(result.ok,false);assert.equal(x.records.inv.goods.tea_mint,1);assert.deepEqual(x.hits,[]);
  assert.equal(Object.keys(x.Dao.gifts()).length,0);
 }
});

test('实际赠送前库存变化应重新校验，显式赠礼写入失败时保留清单且不说已送出',()=>{
 const x=setup();assert.equal(x.Dao.giftFor('zhiliao'),'tea_mint');x.records.inv.goods.tea_mint=0;
 assert.equal(x.Dao.give('zhiliao','tea_mint').ok,false);assert.deepEqual(x.hits,[]);
 x.records.inv.goods.tea_mint=1;x.Dialog.start('zhiliao');x.advance(300);x.Dialog.chooseGifts();x.advance(300);
 x.errors.write.add('inv');assert.equal(x.Dialog.chooseGift('tea_mint'),false);
 assert.equal(x.Dialog.open,true);assert.equal(x.Dialog.gift,null);
 assert.equal(x.Dialog.mode,'gifts');assert(!x.Dialog.lines.join('').includes('递给'));assert.deepEqual(x.hits,[]);
 assert.equal(x.records.inv.goods.tea_mint,1);assert.match(x.toasts.at(-1),/赠礼未能保存/);
});

test('没有小屋模块的旧存档继续可赠礼，且保留旧赠礼图鉴',()=>{
 const x=setup({hut:false});x.records.giftbook={'master:tea_ju':'2026-11-10'};
 assert.equal(x.Dao.giftFor('zhiliao'),'tea_mint');const r=x.Dao.give('zhiliao','tea_mint');
 assert.equal(r.ok,true);assert.equal(x.Dao.gifts()['master:tea_ju'],'2026-11-10');
 assert.equal(x.Dao.gifts()['zhiliao:tea_mint'],'2026-11-12');assert.deepEqual(x.hits,['gift']);
});

test('药圃写入失败如实返回失败，不能让共用种植逻辑误报成功',()=>{
 const x=setup();x.errors.write.add('plots');assert.equal(x.Dao.setPlots([null,null,null]),false);
 assert.equal('plots' in x.records,false);x.errors.write.delete('plots');assert.equal(x.Dao.setPlots([null,null,null]),true);
});

test('所有库存加减在读取失败或存档损坏时都不得覆盖旧库存与附加字段',()=>{
 for(const [kind,id,amount] of [['herbs','mint',2],['herbs','mint',-1],['goods','tea_ju',1],['goods','tea_mint',-1]]){
  const x=setup();x.records.inv={herbs:{mint:2},goods:{tea_mint:1},giftbook:{'master:tea_ju':'2026-11-10'},fieldHarvestApplied:['txn-1']};
  const before=structuredClone(x.records.inv);x.errors.read.add('inv');
  assert.equal(x.Dao.add(kind,id,amount),false);assert.deepEqual(x.records.inv,before);
 }
 const x=setup();x.records.inv={herbs:null,goods:{tea_mint:1},fieldHarvestApplied:['txn-1']};
 const before=structuredClone(x.records.inv);assert.equal(x.Dao.add('goods','tea_ju',1),false);assert.deepEqual(x.records.inv,before);
});

test('库存加减遇写入失败、数量不足或超出安全整数时返回 false 并保持旧值',()=>{
 const x=setup();x.records.inv={herbs:{mint:1},goods:{tea_mint:1},fieldHarvestApplied:['txn-1']};
 const before=structuredClone(x.records.inv);x.errors.write.add('inv');
 assert.equal(x.Dao.add('goods','tea_ju',1),false);assert.deepEqual(x.records.inv,before);
 x.errors.write.delete('inv');assert.equal(x.Dao.add('herbs','mint',-2),false);assert.deepEqual(x.records.inv,before);
 x.records.inv.herbs.mint=Number.MAX_SAFE_INTEGER;const max=structuredClone(x.records.inv);
 assert.equal(x.Dao.add('herbs','mint',1),false);assert.deepEqual(x.records.inv,max);
});

test('风铃迁移任一步失败均保留原布局，再次读取可安全完成',()=>{
 for(const key of ['hut_layout_trail','hut_layout']){
  const {records,errors,Hut}=setup(),original={v:1,placements:{fish:{x:1,y:2},trail_bell:{x:2,y:3}}};
  records.hut_layout=structuredClone(original);errors.write.add(key);
  assert.equal(Hut.read().ok,false);assert.deepEqual(records.hut_layout,original);
  errors.write.clear();assert.deepEqual(JSON.parse(JSON.stringify(Hut.read().value)),original);
  assert.equal(records.hut_layout.placements.trail_bell,undefined);
  assert.deepEqual(records.hut_layout_trail.placements.trail_bell,original.placements.trail_bell);
 }
});
test('读取风铃布局失败时不允许覆盖旧摆件',()=>{
 const {records,errors,Hut}=setup();
 records.hut_layout_trail={v:1,placements:{trail_bell:{x:1,y:2}}};
 errors.read.add('hut_layout_trail');assert.equal(Hut.read().ok,false);
 assert.equal(Hut.place('tea_mint',1,2).ok,false);
 assert.equal(records.hut_layout,undefined);
});
