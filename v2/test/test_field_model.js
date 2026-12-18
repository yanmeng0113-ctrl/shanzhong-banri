// 未来 farm.js 的行为契约；只用内存存档，不接浏览器或真实玩家数据。
// Farm.create({beds, read, write, today, stage, isUnlocked, onHarvest})：
//   hitPlot(x,y) 使用药圃既有的 10px 容差、重叠时取最近地块；
//   plant(index,herb)、water()、harvest(index) 修改注入的存档；
//   onHarvest(herb,count) 仅在实际收获时调用一次。
// Farm.unlocked(days,required) 按累计登录天数判断。原药圃可注入恒真 isUnlocked。
// 点击的屏幕坐标仍由场景通过 Game.pointerWorld 转换，本单测只传世界坐标。
const test = require('node:test');
const assert = require('node:assert/strict');

const beds = [
  [0,0,20,20], [35,0,55,20], [70,0,90,20],
  [0,40,20,60], [35,40,55,60], [70,40,90,60],
];
const empty = count => Array.from({length:count}, () => null);
const copy = value => structuredClone(value);
const beijingDate = instant => new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit',
}).format(instant);

function setup() {
  let Farm;
  try { Farm = require('../js/farm.js'); }
  catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND' || !error.message.includes("'../js/farm.js'")) throw error;
    assert.fail('待实现 farm.js：私人田共用模型尚未接入');
  }
  const state = {plots:empty(3), field_plots:empty(6)};
  const harvested = [];
  let days = 6;
  let instant = new Date('2026-11-12T15:59:00.000Z');
  const today = () => beijingDate(instant);
  const stage = plot => !plot ? 'empty' : today() > plot.date ? 'ready' : plot.water ? 'young' : 'seed';
  const controller = Farm.create({
    beds, read:()=>copy(state.field_plots), write:plots=>{state.field_plots=copy(plots)},
    today, stage, isUnlocked:()=>Farm.unlocked(days,7),
    onHarvest:(herb,count)=>harvested.push({herb,count}),
  });
  return {Farm,state,harvested,controller,today,setDays:n=>{days=n},setInstant:s=>{instant=new Date(s)}};
}

test('6 天上锁、7 天解锁；锁定状态下种浇收不改变存档或库存', () => {
  const x=setup(), original=copy(x.state);
  assert.equal(x.Farm.unlocked(6,7),false);
  assert.equal(x.Farm.unlocked(7,7),true);
  x.controller.plant(0,'mint');x.controller.water();x.controller.harvest(0);
  assert.deepEqual(x.state,original);
  assert.deepEqual(x.harvested,[]);
  x.setDays(7);x.controller.plant(0,'mint');
  assert.equal(x.state.field_plots[0].herb,'mint');
  assert.deepEqual(x.state.plots,original.plots);
});

test('六块地按药圃容差命中，重叠区域取最近中心，越界不改状态', () => {
  const x=setup();x.setDays(7);
  assert.equal(x.controller.hitPlot(10,10),0);
  assert.equal(x.controller.hitPlot(80,50),5);
  assert.equal(x.controller.hitPlot(28,10),1);
  assert.equal(x.controller.hitPlot(-11,10),-1);
  const original=copy(x.state);
  x.controller.plant(-1,'mint');x.controller.plant(6,'mint');
  assert.deepEqual(x.state,original);
});

test('北京午夜前不可收、午夜后收获一次并与原药圃隔离', () => {
  const x=setup();x.setDays(7);
  x.state.plots[1]={herb:'ju',date:'2026-11-11',water:false};
  const originalPlots=copy(x.state.plots);
  assert.equal(x.today(),'2026-11-12');
  x.controller.plant(0,'mint');
  assert.deepEqual(x.state.field_plots[0],{herb:'mint',date:'2026-11-12',water:false});
  x.controller.water();assert.equal(x.state.field_plots[0].water,true);
  x.controller.harvest(0);assert.deepEqual(x.harvested,[]);
  assert.equal(x.state.field_plots[0].herb,'mint');
  x.setInstant('2026-11-12T16:00:00.000Z');
  assert.equal(x.today(),'2026-11-13');
  x.controller.harvest(0);x.controller.harvest(0);
  assert.equal(x.state.field_plots[0],null);
  assert.deepEqual(x.harvested,[{herb:'mint',count:2}]);
  assert.deepEqual(x.state.plots,originalPlots);
});

test('保持既有药圃规则：不浇水也可在次日收获，不覆盖其他地块', () => {
  const x=setup();x.setDays(7);
  x.controller.plant(0,'mint');x.controller.plant(5,'ju');
  x.setInstant('2026-11-12T16:00:00.000Z');
  x.controller.harvest(0);
  assert.deepEqual(x.harvested,[{herb:'mint',count:2}]);
  assert.equal(x.state.field_plots[0],null);
  assert.deepEqual(x.state.field_plots[5],{herb:'ju',date:'2026-11-12',water:false});
});

test('田的收获事务在每次写入失败后都可恢复且只加一次库存', () => {
  const Farm=require('../js/farm.js');
  for(let fail=1; fail<=4; fail++){
    const state={field_plots:[{herb:'mint',date:'2026-11-12',water:false},null,null,null,null,null],inv:{herbs:{mint:1},goods:{}}};
    let writes=0, broken=true;
    const read=k=>Object.hasOwn(state,k)?{ok:true,found:true,value:copy(state[k])}:{ok:true,found:false};
    const write=(k,v)=>{writes++;if(broken&&writes===fail)return false;state[k]=copy(v);return true};
    const tx=Farm.fieldTransactions({read,write,validHerb:id=>id==='mint',id:()=>`tx-${fail}`});
    tx.harvest(0,state.field_plots[0]);broken=false;
    if(fail===1)assert.equal(tx.harvest(0,state.field_plots[0]).ok,true);
    assert.equal(tx.recover().ok,true);
    assert.equal(tx.recover().ok,true);
    assert.equal(state.field_plots[0],null);
    assert.equal(state.inv.herbs.mint,3);
  }
});

test('存档损坏或读取失败时不覆盖已有数据', () => {
  const Farm=require('../js/farm.js');let writes=0;
  const tx=Farm.fieldTransactions({read:k=>k==='field_plots'?{ok:true,found:true,value:'corrupt'}:{ok:true,found:false},write:()=>{writes++;return true},validHerb:()=>true,id:()=> 'id'});
  assert.equal(tx.harvest(0,{herb:'mint',date:'2026-11-12',water:false}).ok,false);
  assert.equal(writes,0);
});

test('每一次存档读取失败后恢复且收成只入账一次', () => {
  const Farm=require('../js/farm.js');
  for(let fail=1;fail<=6;fail++){
    const state={field_plots:[{herb:'mint',date:'2026-11-12',water:false},null,null,null,null,null],inv:{herbs:{mint:1},goods:{}}};
    let reads=0,broken=true;
    const read=k=>{if(broken&&++reads===fail)return {ok:false};return Object.hasOwn(state,k)?{ok:true,found:true,value:copy(state[k])}:{ok:true,found:false}};
    const write=(k,v)=>{state[k]=copy(v);return true};
    const tx=Farm.fieldTransactions({read,write,validHerb:id=>id==='mint',id:()=>`read-${fail}`});
    assert.equal(tx.harvest(0,state.field_plots[0]).ok,false);broken=false;
    if(!state.field_harvest_txn)assert.equal(tx.harvest(0,state.field_plots[0]).ok,true);
    else assert.equal(tx.recover().ok,true);
    assert.equal(tx.recover().ok,true);assert.equal(state.field_plots[0],null);assert.equal(state.inv.herbs.mint,3);
  }
});

test('库存数量无法增加时不得清除地块或留下事务', () => {
  const Farm=require('../js/farm.js'),plot={herb:'mint',date:'2026-11-12',water:false};
  const state={field_plots:[plot,null,null,null,null,null],inv:{herbs:{mint:Number.MAX_SAFE_INTEGER},goods:{}}}, original=copy(state);let writes=0;
  const tx=Farm.fieldTransactions({read:k=>Object.hasOwn(state,k)?{ok:true,found:true,value:copy(state[k])}:{ok:true,found:false},write:(k,v)=>{writes++;state[k]=copy(v);return true},validHerb:id=>id==='mint',id:()=> 'overflow'});
  assert.equal(tx.harvest(0,plot).ok,false);assert.equal(writes,0);assert.deepEqual(state,original);
});

test('首次仪式尚未完成时仍可以重试之前失败的事务', () => {
  const fs=require('node:fs'),vm=require('node:vm'),Farm=require('../js/farm.js');
  const window={},context={window,Farm,Phaser:{Scene:class{}},Store:{read:()=>({ok:true,found:false}),set:()=>true},Dao:{HERBS:{mint:{}}},Robe:{days:7},Game:{ui:{toast:()=>{}}},crypto:{randomUUID:()=> 'id'},globalThis:{}};
  vm.createContext(context);
  for(const file of ['field','field-scene'])vm.runInContext(fs.readFileSync(require.resolve('../js/'+file+'.js'),'utf8'),context);
  let refreshed=0;const scene={showIntro:true,error:{ok:false},refresh:()=>{refreshed++}};
  window.FieldScene.prototype.button.call(scene,'retry');
  assert.equal(scene.error.ok,true);assert.equal(refreshed,1);assert.equal(scene.showIntro,true);
});

test('恢复待处理事务遇到库存溢出保留原地块，已入账事务仍可完成清理', () => {
  const Farm=require('../js/farm.js'),plot={herb:'mint',date:'2026-11-12',water:false};
  const state={field_plots:[plot,null,null,null,null,null],inv:{herbs:{mint:Number.MAX_SAFE_INTEGER},goods:{}},field_harvest_txn:{id:'pending',index:0,plot}},original=copy(state);
  const tx=Farm.fieldTransactions({read:k=>Object.hasOwn(state,k)?{ok:true,found:true,value:copy(state[k])}:{ok:true,found:false},write:(k,v)=>{state[k]=copy(v);return true},validHerb:id=>id==='mint',id:()=> 'next'});
  assert.equal(tx.recover().ok,false);assert.deepEqual(state,original);
  state.field_plots[0]=null;state.inv.fieldHarvestApplied=['pending'];assert.equal(tx.recover().ok,true);
  assert.equal(state.inv.herbs.mint,Number.MAX_SAFE_INTEGER);assert.equal(state.field_harvest_txn,null);
});

function sceneHarness(file, extras={}) {
  const fs=require('node:fs'),vm=require('node:vm'),window={},events=[];
  const ui={blocked:()=>false,toast:(s,ms,scope)=>events.push(['toast',s,scope]),clearToast:scope=>events.push(['clearToast',scope]),result:o=>events.push(['result',o]),mgInfo:()=>{},mgBtns:()=>{}};
  const context={window,Phaser:{Scene:class{}},Farm:require('../js/farm.js'),Game:{ui,onCanvas:()=>true,pointerWorld:()=>({x:50,y:100}),renderBag:()=>events.push(['bag'])},
    Dao:{HERBS:{mint:{name:'薄荷'}},plots:()=>[null,null,null],plotStage:p=>p?'ready':'empty',today:()=> '2026-11-12',count:()=>0},
    Sfx:{rustle:()=>events.push(['rustle']),chime:()=>events.push(['chime']),soft:()=>{},splash:()=>events.push(['splash'])},
    Tasks:{hit:()=>events.push(['task'])},Store:{get:()=>0,set:()=>true},Robe:{days:7},...extras};
  vm.createContext(context);
  if(file==='field')vm.runInContext(fs.readFileSync(require.resolve('../js/field.js'),'utf8'),context);
  const script=file==='field'?'field-scene':file;
  vm.runInContext(fs.readFileSync(require.resolve('../js/'+script+'.js'),'utf8')+(file==='herb'?';window.HerbScene=HerbScene;':''),context);
  return {context,window,events};
}

test('药圃种植保存失败不得显示成功或记录任务', () => {
  const {window,events}=sceneHarness('herb');const scene={sel:'mint',farm:{plant:()=>false},dirt:()=>events.push(['dirt']),draw:()=>events.push(['draw'])};
  window.HerbScene.prototype.tapPlot.call(scene,0);
  assert.equal(events.some(([k])=>['task','result','rustle','dirt','bag'].includes(k)),false);
  assert.match(events.find(([k])=>k==='toast')[1],/失败|没有成功/);
});

test('药圃浇水保存失败应提示失败而不是浇水成功', () => {
  const {window,events}=sceneHarness('herb');window.HerbScene.prototype.water.call({farm:{water:()=>false}});
  assert.equal(events.some(([k])=>k==='splash'),false);assert.match(events.find(([k])=>k==='toast')[1],/失败|没有成功/);
});

test('田的共享浇水模型区分无操作与存储失败', () => {
  const Farm=require('../js/farm.js');let plots=[{herb:'mint',date:'2026-11-12',water:false}];
  const model=Farm.create({beds:[[0,0,10,10]],read:()=>copy(plots),write:()=>false,today:()=> '2026-11-12',stage:()=> 'seed'});
  assert.equal(model.water(),false);plots=[null];assert.equal(model.water(),0);
});

test('田收获恢复成功应报告收获并刷新山中记', () => {
  const Farm=require('../js/farm.js'),state={field_plots:[null,null,null,null,null,null],inv:{herbs:{},goods:{}},field_harvest_txn:{id:'recover',index:0,plot:{herb:'mint',date:'2026-11-11',water:false}}};
  const store={read:k=>Object.hasOwn(state,k)?{ok:true,found:true,value:copy(state[k])}:{ok:true,found:false},set:(k,v)=>{state[k]=copy(v);return true}};
  const {window,events}=sceneHarness('field',{Store:store,Farm,crypto:{randomUUID:()=> 'id'},globalThis:{}});
  window.FieldScene.prototype.button.call({showIntro:false,error:{ok:false},refresh:()=>{}},'retry');
  assert.equal(events.some(([k])=>k==='bag'),true);
  assert.equal(events.some(([k,v])=>(k==='toast'||k==='result')&&JSON.stringify(v).includes('薄荷')),true);
});

test('私人田种下和收获均显示统一结果卡', () => {
  const state={field_plots:[null,null,null,null,null,null],inv:{herbs:{},goods:{}}},store={read:k=>Object.hasOwn(state,k)?{ok:true,found:true,value:copy(state[k])}:{ok:true,found:false},set:(k,v)=>{state[k]=copy(v);return true}};
  const dao={HERBS:{mint:{name:'薄荷'}},today:()=> '2026-11-12',plotStage:p=>!p?'empty':p.date==='2026-11-11'?'ready':'seed'};
  const {window,events}=sceneHarness('field',{Store:store,Dao:dao,crypto:{randomUUID:()=> 'field-result'},globalThis:{}});
  const scene={showIntro:false,error:{ok:true},selected:'mint',farm:{hitPlot:()=>0,plant:()=>{state.field_plots[0]={herb:'mint',date:'2026-11-12',water:false};return true}},refresh:()=>{}};
  window.FieldScene.prototype.tap.call(scene,{});assert.equal(events.filter(([k])=>k==='result').length,1);
  window.FieldScene.prototype.tap.call(scene,{});assert.equal(events.find(([k])=>k==='toast')[2],scene);
  state.field_plots[0].date='2026-11-11';window.FieldScene.prototype.tap.call(scene,{});assert.equal(events.filter(([k])=>k==='result').length,2);
  assert.equal(events.find(([k])=>k==='clearToast')[1],scene);
});

test('锁定私人田时直接运行场景会停止自身，且仅在无其他小游戏时唤醒沉睡的世界', () => {
  for(const current of [null,'hut'])for(const sleeping of [false,true]){
    const calls=[],manager={isSleeping:id=>id==='World'&&sleeping,wake:id=>calls.push(['wake',id])};
    const Game={mg:current,game:{scene:manager},ui:{toast:()=>{},mgClose:()=>calls.push(['close'])},endMinigame:()=>calls.push(['end'])};
    const {window}=sceneHarness('field',{Game,Robe:{days:6},Store:{read:()=>({ok:true,found:false}),set:()=>true},crypto:{randomUUID:()=> 'id'},globalThis:{}});
    window.FieldScene.prototype.create.call({scene:{stop:()=>calls.push(['stop'])}});
    assert.equal(calls.filter(([k])=>k==='stop').length,1);assert.equal(calls.filter(([k])=>k==='end').length,0);
    assert.equal(calls.filter(([k])=>k==='wake').length,!current&&sleeping?1:0);
    assert.equal(calls.filter(([k])=>k==='close').length,!current&&sleeping?1:0);
  }
});

test('锁定私人田且它是当前小游戏时走正常结束流程', async () => {
  const calls=[],Game={mg:'field',game:{scene:{isSleeping:()=>true,wake:()=>calls.push('wake')}},ui:{toast:()=>{}},endMinigame:()=>calls.push('end')};
  const {window}=sceneHarness('field',{Game,Robe:{days:6},Store:{read:()=>({ok:true,found:false}),set:()=>true},crypto:{randomUUID:()=> 'id'},globalThis:{}});
  window.FieldScene.prototype.create.call({scene:{stop:()=>calls.push('stop')}});await Promise.resolve();assert.deepEqual(calls,['end']);
});
