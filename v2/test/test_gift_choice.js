// 使用真实 Dao / Hut / Dialog 模块，检验明确选择才赠礼及输入、存档边界。
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function setup({hut=true,goods={tea_mint:1}}={}){
 let now=1000;
 const records={inv:{herbs:{mint:2},goods:structuredClone(goods)}},errors={read:new Set(),write:new Set()},hits=[],toasts=[],writes=[],timeouts=[];
 const Store={P:new URLSearchParams('date=2026-12-13'),localDate:()=> '2026-12-13',shanghaiHour:()=>10,
  read(k){if(errors.read.has(k))return {ok:false};return k in records?{ok:true,found:true,value:structuredClone(records[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},
  set(k,v){if(errors.write.has(k))return false;writes.push(k);records[k]=structuredClone(v);return true}};
 const listeners={};
 const document={hidden:false,activeElement:null,
  addEventListener(type,fn){(listeners[type]||(listeners[type]=[])).push(fn)},
  dispatchEvent(e){for(const fn of listeners[e.type]||[])fn(e)}};
 class Element{
  constructor(tag='DIV'){this.tagName=tag;this.children=[];this.parentNode=document;this.listeners={};this.textContent='';this.style={};this.classes=new Set(['hidden']);
   this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),contains:k=>this.classes.has(k)}}
  addEventListener(type,fn){(this.listeners[type]||(this.listeners[type]=[])).push(fn)}
  appendChild(el){el.parentNode=this;this.children.push(el);return el}
  replaceChildren(){for(const c of this.children)c.parentNode=null;this.children=[]}
  get firstElementChild(){return this.children[0]||null}
  focus(){document.activeElement=this}
  dispatch(type,extra={}){const e={type,target:this,repeat:false,defaultPrevented:false,stopped:false,
   preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true},...extra};
   for(let el=this;el&&!e.stopped;el=el.parentNode){for(const fn of el===document?listeners[type]||[]:el.listeners[type]||[])fn(e)}return e}
  click(){return this.dispatch('click')}
 }
 const ids=['dlg','dlgName','dlgText','dlgMore','dlgActions','login','lookPicker','trip','exitConfirm','qian','slip','result','journal','bag','map','daoGuide'];
 const elements=Object.fromEntries(ids.map(id=>[id,new Element()]));
 elements.dlg.appendChild(elements.dlgActions);
 document.getElementById=id=>elements[id]||null;document.createElement=tag=>new Element(tag.toUpperCase());
 const c={window:{},document,Store,Phaser:{Scene:class{}},Robe:{days:7},
  Game:{started:true,renderBag(){},ui:{toast:s=>toasts.push(s),setAct(){},hint(){}}},
  Tasks:{hit:id=>hits.push(id),hitForDate:id=>{hits.push(id);return true}},Sfx:{type(){},meow(){},purr(){}},
  performance:{now:()=>now},setInterval:()=>1,clearInterval(){},setTimeout:fn=>timeouts.push(fn),console};
 vm.createContext(c);c.window.Tasks=c.Tasks;
 const load=name=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8'),c);
 if(hut)load('hut');load('dao');c.Dao=c.window.Dao;load('npc');const d=c.window.Dialog;
 // 与页面相同的父级 pointerdown 翻页监听，验证礼物按钮不会落入此入口。
 let parentPresses=0;elements.dlg.addEventListener('pointerdown',e=>{e.stopPropagation();parentPresses++;d.next()});
 const buttons=()=>elements.dlgActions.children;
 const button=label=>{const b=buttons().find(b=>b.textContent===label);assert(b,'应展示按钮：'+label);return b};
 const advance=(ms=300)=>{now+=ms};
 const choose=label=>{advance();const b=button(label);b.dispatch('pointerdown');b.click();return b};
 const finish=()=>{for(let i=0;i<10&&d.open;i++){advance();d.next()}};
 return {c,d,Dao:c.Dao,Hut:c.window.Hut,records,errors,hits,toasts,writes,elements,buttons,button,advance,choose,finish,
  parentPresses:()=>parentPresses,flushTimeouts:()=>{for(const fn of timeouts.splice(0))fn()}};
}

test('带着茶见朋友先显示选择；菜单、翻页输入及告辞均不消费也不计聊天',()=>{
 const x=setup(),before=structuredClone(x.records.inv);x.d.start('zhiliao');
 assert.deepEqual(x.buttons().map(b=>b.textContent),['聊一聊','送一件东西','先告辞']);
 assert.equal(x.d.mode,'choices');assert.deepEqual(x.records.inv,before);assert.deepEqual(x.writes,[]);
 x.d.next();x.advance();x.d.next();assert.equal(x.d.mode,'choices');
 x.choose('先告辞');assert.equal(x.d.open,false);assert.deepEqual(x.records.inv,before);assert.deepEqual(x.hits,[]);
 assert.equal(x.records.talk_zhiliao,undefined);assert.equal(x.parentPresses(),0);
});

test('普通聊天不自动送礼；只有完整结束普通对白才计聊天任务',()=>{
 const x=setup(),before=structuredClone(x.records.inv);x.d.start('zhiliao');x.choose('聊一聊');
 assert.equal(x.d.mode,'chat');assert.equal(x.d.gift,null);assert.equal(x.records.talk_zhiliao,1);assert.deepEqual(x.records.inv,before);
 x.d.close();assert.deepEqual(x.hits,[]);x.d.start('zhiliao');x.choose('聊一聊');x.finish();
 assert.deepEqual(x.hits,['talk_zhiliao']);assert.deepEqual(x.records.inv,before);
});

test('明确点哪件就只送哪件一份；成功赠礼只计 gift，旧按钮连点不重复扣除',()=>{
 const x=setup({goods:{tea_mint:1,tea_ju:2}});x.d.start('zhiliao');x.choose('送一件东西');
 assert.deepEqual(x.buttons().slice(0,2).map(b=>b.textContent),['送出薄荷茶 ×1','送出菊花茶 ×1']);
 const old=x.choose('送出菊花茶 ×1');old.click();x.advance();old.click();
 assert.equal(x.d.mode,'gift');assert.equal(x.d.gift.g,'tea_ju');assert.deepEqual(x.records.inv.goods,{tea_mint:1,tea_ju:1});
 assert.equal(x.records.inv.giftbook['zhiliao:tea_ju'],'2026-12-13');assert.deepEqual(x.hits,['gift']);
 assert.equal(x.parentPresses(),0);x.finish();x.flushTimeouts();assert.deepEqual(x.hits,['gift']);assert.match(x.toasts.at(-1),/知了.*菊花茶/);
 assert.equal(x.Dao.give('zhiliao','tea_ju').ok,false);assert.equal(x.records.inv.goods.tea_ju,1);
});

test('清单返回、告辞无副作用；旧会话按钮不能给后来遇到的另一位朋友送礼',()=>{
 const x=setup(),before=structuredClone(x.records.inv);x.d.start('zhiliao');x.choose('送一件东西');const old=x.button('送出薄荷茶 ×1');
 x.choose('返回');x.choose('先告辞');x.d.start('master');x.choose('送一件东西');x.advance();old.click();
 assert.deepEqual(x.records.inv,before);assert.deepEqual(x.hits,[]);assert.equal(x.d.who,'master');assert.equal(x.d.mode,'gifts');
 x.choose('先告辞');assert.deepEqual(x.records.inv,before);
});

test('按钮按键防 repeat、阻止父级事件，250 ms 内不能连选；正常按键可明确赠礼',()=>{
 const x=setup();x.d.start('zhiliao');x.advance();const menu=x.button('送一件东西');
 const ev=menu.dispatch('keydown',{key:'Enter'});assert.equal(ev.defaultPrevented,true);assert.equal(ev.stopped,true);assert.equal(x.d.mode,'gifts');
 const gift=x.button('送出薄荷茶 ×1');gift.dispatch('keydown',{key:' ',repeat:true});assert.equal(x.records.inv.goods.tea_mint,1);
 gift.dispatch('keydown',{key:' '});assert.equal(x.records.inv.goods.tea_mint,1,'250 ms 操作锁应拦截连按');
 x.advance();gift.dispatch('keydown',{key:'Enter'});gift.dispatch('keydown',{key:'Enter',repeat:true});
 assert.equal(x.records.inv.goods.tea_mint,undefined);assert.deepEqual(x.hits,['gift']);assert.equal(x.d.i,0);assert.equal(x.d.typing,true);
});

test('更高层面板或隐藏页阻止旧清单提交，恢复后才可赠礼',()=>{
 const x=setup();x.d.start('zhiliao');x.choose('送一件东西');x.advance();const gift=x.button('送出薄荷茶 ×1');
 for(const id of ['exitConfirm','journal','map','bag']){x.elements[id].classList.remove('hidden');gift.click();assert.equal(x.records.inv.goods.tea_mint,1);x.elements[id].classList.add('hidden')}
 x.c.document.hidden=true;gift.click();assert.equal(x.records.inv.goods.tea_mint,1);x.c.document.hidden=false;gift.click();assert.deepEqual(x.hits,['gift']);
});

test('清单展开后库存或小屋预留变化，提交重新校验并保留原记录',()=>{
 for(const change of ['empty','reserved','given']){const x=setup();x.d.start('zhiliao');x.choose('送一件东西');const b=x.button('送出薄荷茶 ×1');
  if(change==='empty')x.records.inv.goods={};else if(change==='reserved')assert.equal(x.Hut.place('tea_mint',1,1).ok,true);else x.records.giftbook={'zhiliao:tea_mint':'2026-12-12'};
  const before=structuredClone(x.records);x.advance();b.click();assert.deepEqual(x.records,before);assert.deepEqual(x.hits,[]);assert.equal(x.d.mode,'gifts');assert.equal(x.d.gift,null);
  assert.match(x.toasts.at(-1),/暂时无法赠送/);assert(!x.buttons().some(b=>b.textContent.startsWith('送出')))
 }
});

test('写入失败不伪造成功；恢复后从刷新清单重试只赠送一次并保留扩展字段',()=>{
 const x=setup();x.records.inv.fieldHarvestApplied=['field-1'];x.records.inv.danTotal=3;const before=structuredClone(x.records.inv);
 x.d.start('zhiliao');x.choose('送一件东西');x.errors.write.add('inv');x.choose('送出薄荷茶 ×1');
 assert.deepEqual(x.records.inv,before);assert.equal(x.d.gift,null);assert.deepEqual(x.hits,[]);assert.match(x.toasts.at(-1),/未能保存/);
 x.errors.write.clear();x.choose('送出薄荷茶 ×1');assert.deepEqual(x.hits,['gift']);assert.deepEqual(x.records.inv.fieldHarvestApplied,['field-1']);assert.equal(x.records.inv.danTotal,3);
});

test('读取异常显示重试且不当成空库存，恢复后可选；损坏数量与预留返回 null',()=>{
 const x=setup(),before=structuredClone(x.records.inv);x.errors.read.add('inv');x.d.start('zhiliao');x.choose('送一件东西');
 assert.equal(x.Dao.giftOptions('zhiliao'),null);assert.match(x.elements.dlgText.textContent,/暂时无法读取/);assert.deepEqual(x.records.inv,before);
 x.errors.read.clear();x.choose('重试');assert(x.button('送出薄荷茶 ×1'));
 for(const value of [null,false,'1',-1,Number.MAX_SAFE_INTEGER+1]){x.records.inv.goods.tea_mint=value;assert.equal(x.Dao.giftOptions('zhiliao'),null)}
 x.records.inv.goods.tea_mint=1;x.errors.read.add('hut_layout');assert.equal(x.Dao.giftOptions('zhiliao'),null);x.errors.read.clear();
 x.records.giftbook=[];assert.equal(x.Dao.giftOptions('zhiliao'),null);assert.deepEqual(x.hits,[]);
});

test('旧赠礼图鉴兼容，可用清单排除已送和小屋预留；两份预留一份仍可送另一份',()=>{
 const x=setup({goods:{tea_mint:2,tea_ju:1,sachet_ai:1}});x.records.giftbook={'zhiliao:tea_ju':'2026-12-12'};
 assert.equal(x.Hut.place('tea_mint',1,1).ok,true);assert.equal(x.Hut.place('sachet_ai',2,1).ok,true);
 assert.deepEqual(Array.from(x.Dao.giftOptions('zhiliao')),['tea_mint']);assert.equal(x.Dao.giftFor('zhiliao'),'tea_mint');
 x.d.start('zhiliao');x.choose('送一件东西');x.choose('送出薄荷茶 ×1');
 assert.equal(x.records.inv.goods.tea_mint,1);assert.equal(x.Hut.reservedGoods('tea_mint'),1);assert.equal(x.Dao.gifts()['zhiliao:tea_ju'],'2026-12-12');
 assert.deepEqual(Array.from(x.Dao.giftOptions('zhiliao')),[]);assert.equal(x.Dao.giftFor('zhiliao'),null);
});

test('无收礼设定的道长保持直接聊天；非 NPC 与对象原型名不能进入赠礼',()=>{
 const x=setup();x.d.start('daozhang');assert.equal(x.d.mode,'chat');assert.equal(x.buttons().length,0);x.finish();assert.deepEqual(x.hits,['talk_daozhang']);
 const before=structuredClone(x.records.inv);assert.deepEqual(Array.from(x.Dao.giftOptions('daozhang')),[]);assert.equal(x.Dao.give('toString','tea_mint').ok,false);assert.deepEqual(x.records.inv,before);
});

test('延迟赠礼回执只属于原会话；开始另一段对话后不会串到新 NPC',()=>{
 const x=setup();x.d.start('zhiliao');x.choose('送一件东西');x.choose('送出薄荷茶 ×1');x.d.close();x.d.start('master');x.flushTimeouts();assert.deepEqual(x.toasts,[]);
 x.d.close();x.Dao.add('goods','tea_ju',1);x.d.start('master');x.choose('送一件东西');x.choose('送出菊花茶 ×1');x.d.close();x.flushTimeouts();
 assert.match(x.toasts.at(-1),/松云师父.*菊花茶/);assert(!x.toasts.at(-1).includes('薄荷茶'));
});
