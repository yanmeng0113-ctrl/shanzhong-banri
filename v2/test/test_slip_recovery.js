// 求签加载与存储故障：使用真实 Store、Dao、Slips；仅替换浏览器边界。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const daily=JSON.parse(fs.readFileSync(path.join(__dirname,'../texts/daily_lines.json'),'utf8'));
function fixture(initial={}){
 const data=new Map(Object.entries(initial)),fault={read:false,write:false},effects={chime:0,qin:0,tasks:0,bag:0,toasts:[]};
 const elements=new Map();
 const el=id=>{if(!elements.has(id)){const classes=new Set(['hidden']);elements.set(id,{textContent:'',innerHTML:'',onclick:null,disabled:false,
  classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},setAttribute(){}})}return elements.get(id)};
 const pending=[],timers=new Map();let timerId=0;
 const c={window:null,location:{search:''},URLSearchParams,Intl,Date,AbortController,
  localStorage:{getItem(k){if(fault.read)throw Error('read');return data.has(k)?data.get(k):null},setItem(k,v){if(fault.write)throw Error('write');data.set(k,v)},removeItem:k=>data.delete(k)},
  document:{getElementById:el},setTimeout(fn){timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id),
  fetch(url,opts){return new Promise((resolve,reject)=>pending.push({url,opts,resolve,reject}))},
  Sfx:{chime(){effects.chime++},qin(){effects.qin++}},Tasks:{hit(){effects.tasks++;return true}},
  Game:{started:true,ui:{toast:t=>effects.toasts.push(t)},renderBag(){effects.bag++}}};c.window=c;
 vm.createContext(c);for(const file of ['store','dao','slips'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/'+file+'.js'),'utf8'),c);
 return {c,data,fault,effects,el,pending,timers,
  ready(){c.Dao.daily=structuredClone(daily)},
  answer(value=daily,ok=true){const req=pending.find(r=>r.url==='texts/daily_lines.json'&&!r.done);assert.ok(req,'已发出签文请求');req.done=true;req.resolve({ok,status:ok?200:503,json:async()=>value});return req},
  async flush(){await new Promise(resolve=>setImmediate(resolve))}};
}
const hidden=(f,id)=>f.el(id).classList.contains('hidden');
const oldRec={date:'2026-11-01',ch:1,text:daily.lines[0].text,rank:'小吉'};
for(const id of ['slip','qian']){
 const open=f=>id==='slip'?f.c.Slips.draw():f.c.Dao.showQian();
 test(id+' 首次加载有明确状态，HTTP失败后实际重试可取签',async()=>{
  const f=fixture(),first=open(f);assert.equal(hidden(f,id),false);assert.match(f.el(id+'Text').textContent,/加载/);
  f.answer(daily,false);await first;await f.flush();assert.equal(hidden(f,id+'Retry'),false);
  assert.match(f.el(id+'Text').textContent,/未能加载/);assert.equal(f.data.has('yq2_'+(id==='slip'?'slipbook':'qian')),false);
  const retry=f.el(id+'Retry').onclick({stopPropagation(){}});f.answer();await retry;await f.flush();
  assert.equal(hidden(f,id+'Retry'),true);assert.equal(f.el(id+'Close').textContent,'收下');
  assert.ok(f.data.has('yq2_'+(id==='slip'?'slipbook':'qian')));
 });
 test(id+' 写入失败不报告成功，恢复后只保存一条',async()=>{
  const f=fixture();f.ready();f.fault.write=true;await open(f);
  assert.equal(f.effects.chime+f.effects.qin,0);assert.equal(f.effects.tasks,0);assert.equal(f.effects.bag,0);
  assert.equal(hidden(f,id),false);assert.match(f.el(id+'Text').textContent,/未能保存/);assert.equal(hidden(f,id+'Retry'),false);
  f.fault.write=false;await f.el(id+'Retry').onclick({stopPropagation(){}});
  const saved=JSON.parse(f.data.get('yq2_'+(id==='slip'?'slipbook':'qian')));assert.equal(id==='slip'?saved.length:!!saved, id==='slip'?1:true);
  assert.equal(f.effects.chime+f.effects.qin,1);
 });
 test(id+' 读失败不覆盖已有档，恢复后可重试',async()=>{
  const key='yq2_'+(id==='slip'?'slipbook':'qian'),raw=JSON.stringify(id==='slip'?[oldRec]:oldRec),f=fixture({[key]:raw});f.ready();f.fault.read=true;
  await open(f);assert.equal(f.data.get(key),raw);assert.equal(f.effects.chime+f.effects.qin,0);assert.match(f.el(id+'Text').textContent,/无法读取/);
  f.fault.read=false;await f.el(id+'Retry').onclick({stopPropagation(){}});assert.notEqual(f.data.get(key),raw);
 });
 test(id+' 关闭加载面板后晚到响应不会取签或重开',async()=>{
  const f=fixture(),p=open(f);assert.equal(hidden(f,id),false);
  assert.equal(typeof f.c.Slips.close,'function');f.c.Slips.close(id);f.answer();await p;await f.flush();
  assert.equal(hidden(f,id),true);assert.equal(f.effects.chime+f.effects.qin+f.effects.tasks,0);
  assert.equal(f.data.has('yq2_'+(id==='slip'?'slipbook':'qian')),false);
 });
 test(id+' 离开游戏后晚到响应不再写档',async()=>{
  const f=fixture(),p=open(f);f.c.Game.started=false;f.answer();await p;await f.flush();
  assert.equal(f.effects.chime+f.effects.qin+f.effects.tasks,0);assert.equal(f.data.has('yq2_'+(id==='slip'?'slipbook':'qian')),false);
 });
 for(const raw of ['not json','{}','[null]',JSON.stringify(id==='slip'?[{...oldRec,date:'2026-99-99'}]:{...oldRec,date:'2026-99-99'}),JSON.stringify(id==='slip'?[{...oldRec,rank:123}]:{...oldRec,rank:123})])test(id+' 损坏档 '+raw+' 不被空档覆盖',async()=>{
  const key='yq2_'+(id==='slip'?'slipbook':'qian'),f=fixture({[key]:raw});f.ready();
  await open(f);assert.equal(f.data.get(key),raw);assert.equal(f.effects.chime+f.effects.qin+f.effects.tasks,0);assert.match(f.el(id+'Text').textContent,/无法读取/);
 });
}
test('同日纸签重复查看不再写档，不改签文及印章',()=>{
 const f=fixture();f.ready();f.c.Slips.draw();const raw=f.data.get('yq2_slipbook');f.fault.write=true;f.c.Slips.draw();
 assert.equal(f.data.get('yq2_slipbook'),raw);assert.equal(f.effects.chime,1);assert.equal(hidden(f,'slip'),false);assert.match(f.el('slipCh').textContent,/今日已求/);
 const rec=JSON.parse(raw)[0];assert.ok(['吉','小吉','大吉'].includes(rec.rank));assert.equal(f.el('slipNote').textContent,'纸签寄语，仅供放松。每天一张。');
});
for(const id of ['slip','qian'])test(id+' 旧签缺rank的迁移确认保存后，同日改昵称也不变',async()=>{
 const f=fixture();f.ready();const key='yq2_'+(id==='slip'?'slipbook':'qian'),rec={date:f.c.Slips.today(),ch:1,text:daily.lines[0].text},raw=JSON.stringify(id==='slip'?[rec]:rec);
 f.data.set(key,raw);f.c.Store.set('nick','山中客');f.fault.write=true;
 const open=()=>id==='slip'?f.c.Slips.draw():f.c.Dao.showQian();await open();assert.equal(f.data.get(key),raw);assert.match(f.el(id+'Text').textContent,/未能保存/);
 f.fault.write=false;await f.el(id+'Retry').onclick({stopPropagation(){}});const saved=f.data.get(key),stamp=f.el(id+'Stamp').innerHTML;
 const value=JSON.parse(saved),rank=(id==='slip'?value[0]:value).rank;assert.ok(['吉','小吉','大吉'].includes(rank));
 f.c.Store.set('nick','旅人');await open();assert.equal(f.data.get(key),saved);assert.equal(f.el(id+'Stamp').innerHTML,stamp);
});
test('签文册读取失败显示未知而不是空册',()=>{
 const f=fixture({yq2_slipbook:'not json'});f.c.Slips.renderBook();assert.match(f.el('slipSub').textContent,/无法读取/);assert.doesNotMatch(f.el('slipSub').textContent,/还没有/);
});
for(const bad of [null,{lines:[]},{lines:[{text:'',ch:1}]},{lines:[{text:'测试',ch:0}]}])test('拒绝无效签文结构 '+JSON.stringify(bad),async()=>{
 const f=fixture(),p=f.c.Slips.draw();assert.equal(hidden(f,'slip'),false);f.answer(bad);await p;await f.flush();
 assert.equal(hidden(f,'slipRetry'),false);assert.equal(f.c.Dao.daily,null);assert.equal(f.data.has('yq2_slipbook'),false);
});
test('加载超时后可恢复且不依赖fetch对abort的响应',async()=>{
 const f=fixture(),p=f.c.Slips.draw();assert.equal(hidden(f,'slip'),false);assert.ok(f.timers.size>0);for(const fn of f.timers.values())fn();await p;await f.flush();
 assert.equal(hidden(f,'slipRetry'),false);const retry=f.el('slipRetry').onclick({stopPropagation(){}});
 // 第一次即便忽略abort而晚到，也不能替代第二次请求。
 f.answer({lines:[]});f.answer();await retry;await f.flush();assert.ok(f.data.has('yq2_slipbook'));
});
test('两处同时等候复用同一次请求，关闭一处不影响另一处',async()=>{
 const f=fixture(),a=f.c.Slips.draw(),b=f.c.Dao.showQian();assert.equal(hidden(f,'qian'),false);f.c.Slips.close('slip');
 assert.equal(f.pending.filter(r=>r.url==='texts/daily_lines.json').length,1);f.answer();await Promise.all([a,b]);await f.flush();
 assert.equal(hidden(f,'slip'),true);assert.equal(f.data.has('yq2_slipbook'),false);assert.ok(f.data.has('yq2_qian'));
});
