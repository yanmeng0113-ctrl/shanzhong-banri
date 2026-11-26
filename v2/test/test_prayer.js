'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),vm=require('./dom-vm.cjs'),fs=require('node:fs'),path=require('node:path');
const src=n=>fs.readFileSync(path.join(__dirname,'../js/',n+'.js'),'utf8');
function init(seed=new Map()){
 const state={date:'2026-11-22',write:true,read:true,blocked:false,sounds:0};
 const Store={read(k){return !state.read?{ok:false}:seed.has(k)?{ok:true,found:true,value:structuredClone(seed.get(k))}:{ok:true,found:false}},set(k,v){if(!state.write)return false;seed.set(k,structuredClone(v));return true}};
 const c=vm.createContext({Store,Tasks:{today:()=>state.date,hit(){}},Phaser:{Scene:class{}},Sfx:{tok(){state.sounds++}},Game:{ui:{blocked:()=>state.blocked,mgInfo(){},mgBtns(){}}}});
 vm.runInContext(src('prayer')+'\nthis.api=Prayer;'+src('muyu')+'\nthis.Muyu=MuyuScene;',c);return {api:c.api,Muyu:c.Muyu,state,seed};
}
test('自己、家人、朋友笔记分开，同一对象跨活动合计且刷新后仍在',()=>{
 const {api,seed}=init(),a=api.choose(' 妈妈 ','family').p.id,b=api.choose('妈妈','friend').p.id;
 assert.notEqual(a,b);assert.equal(api.choose('妈妈','family').p.id,a);
 for(let i=0;i<7;i++)assert.ok(api.record(a,'hits').ok);
 assert.ok(api.record(a,'candles').ok);assert.ok(api.record(a,'papers','plain').ok);assert.ok(api.record(b,'hits').ok);
 const found=init(seed).api.list();assert.equal(found[0].hits,7);assert.equal(found[0].papers,1);assert.equal(found[0].candles,1);assert.equal(found[1].hits,1);
});
test('素纸免费不限，松纹两张与云纹一张按北京时间在全对象之间共享',()=>{
 const {api,state}=init(),a=api.choose('自己','self').p.id,b=api.choose('朋友','friend').p.id;
 assert.ok(api.record(a,'papers','pine').ok);assert.ok(api.record(b,'papers','pine').ok);assert.equal(api.record(a,'papers','pine').ok,false);
 assert.ok(api.record(a,'papers','cloud').ok);assert.equal(api.record(b,'papers','cloud').ok,false);
 for(let i=0;i<12;i++)assert.ok(api.record(b,'papers','plain').ok);
 state.date='2026-11-23';assert.ok(api.record(b,'papers','pine').ok);assert.equal(api.list().find(p=>p.id===b).papers,14);
});
test('存档写失败既不扣纸也不计数；损坏记录不覆盖',()=>{
 const {api,state,seed}=init(),id=api.choose('爸爸','family').p.id;
 state.write=false;assert.equal(api.record(id,'papers','cloud').ok,false);assert.equal(api.left().cloud,1);assert.equal(api.list()[0].papers,0);
 state.write=true;seed.set('prayer_v1',{v:1,people:[null]});assert.equal(api.record(id,'hits').ok,false);assert.deepEqual(seed.get('prayer_v1'),{v:1,people:[null]});
});
test('昵称安全归一化，拒绝过长和控制字符；昵称不会当成标记执行',()=>{
 const {api}=init();assert.equal(api.choose('e\u0301','other').p.id,api.choose('é','other').p.id);
 assert.equal(api.choose('字'.repeat(25),'family').ok,false);assert.equal(api.choose('A\u202E','family').ok,false);
 assert.equal(api.choose('<test>','other').p.name,'<test>');assert.equal(api.choose('对象','constructor').ok,false);
});
test('佛堂未选人不敲，换人不串，界面拦截或写入失败不增加',()=>{
 const {api,Muyu,state}=init(),a=api.choose('爸爸','family').p.id,b=api.choose('自己','self').p.id;
 const scene=new Muyu(),prayer={subject:null,draw(){},tell(){},needsSubject(){state.hints=(state.hints||0)+1}};Object.assign(scene,{prayer,bonk(){},judge(){},refreshCounts(){}});
 scene.strike();assert.equal(state.sounds,0);assert.equal(state.hints,1);
 prayer.subject=a;scene.strike();scene.strike();state.blocked=true;scene.strike();state.blocked=false;
 prayer.subject=b;scene.strike();state.write=false;scene.strike();assert.equal(state.sounds,3);
 assert.equal(api.list()[0].hits,2);assert.equal(api.list()[1].hits,1);
});
function fakeDom(){
 const events={},docEvents={},timers=new Map();let seq=0;
 function element(tag){const classes=new Set();
  return {tag,children:[],value:'',textContent:'',dataset:{},setAttribute(){},classList:{
   add(c){classes.add(c)},remove(c){classes.delete(c)},toggle(c,b){b?classes.add(c):classes.delete(c)},contains(c){return classes.has(c)}},
   append(...kids){this.children.push(...kids)},replaceChildren(...kids){this.children=kids},focus(){},remove(){this.removed=true},addEventListener(){},setPointerCapture(){}};
 }
 const host=element('div'), doc={createElement:element,getElementById:()=>host,addEventListener:(n,f)=>docEvents[n]=f,removeEventListener:(n,f)=>{if(docEvents[n]===f)delete docEvents[n]}};
 const win={addEventListener:(n,f)=>events[n]=f,removeEventListener:(n,f)=>{if(events[n]===f)delete events[n]}};
 const store=new Map(),ctx=vm.createContext({document:doc,window:win,Store:{read:k=>({ok:true,found:store.has(k),value:store.get(k)}),set:(k,v)=>(store.set(k,v),true)},Tasks:{today:()=> '2026-11-22'},Sfx:{soft(){}},performance,setTimeout:(f,ms)=>(timers.set(++seq,{f,ms}),seq),clearTimeout:i=>timers.delete(i)});
 vm.runInContext(src('prayer')+'\nthis.ui=PrayerPanel;this.api=Prayer;',ctx);
 return {host,ctx,events,docEvents,runTimers(){const copy=[...timers.values()];timers.clear();copy.forEach(x=>x.f())}};
}
test('道观：未点烛不能烧；上滑与补发点击只扣一张；地图、失焦、取消不送纸',()=>{
 const {host,ctx,events,runTimers}=fakeDom();let active=true,calls=0;
 const panel=ctx.ui.open({paper:true,active:()=>active,onPaper:()=>calls++});
 const [form,,actions]=host.children[0].children,[label,relation]=form.children;
 const [,candle,,burn,types]=actions.children;const pine=types.children.find(x=>x.dataset.kind==='pine'),cloud=types.children.find(x=>x.dataset.kind==='cloud');assert.equal(types.children.length,3);
 label.children[0].value='阿姨';relation.value='family';form.onsubmit({preventDefault(){}});
 burn.onclick();assert.equal(calls,0);candle.onclick();assert.equal(ctx.api.list()[0].candles,1);pine.onclick();
 const pt=(clientY)=>({pointerId:2,clientX:30,clientY,isPrimary:true,button:0});
 burn.onpointerdown(pt(100));burn.onpointerup(pt(50));burn.onclick();
 assert.equal(calls,1);assert.equal(ctx.api.left().pine,1);runTimers();
 burn.onpointerdown(pt(100));events.blur();burn.onpointerup(pt(50));assert.equal(calls,1);
 burn.onpointerdown(pt(100));burn.onpointercancel();burn.onpointerup(pt(50));assert.equal(calls,1);
 active=false;burn.onclick();assert.equal(calls,1);active=true;cloud.onclick();burn.onpointerdown(pt(100));burn.onpointerup(pt(50));burn.onclick();assert.equal(calls,2);assert.equal(ctx.api.left().cloud,0);assert.equal(cloud.disabled,true);
 panel.close();burn.onclick();assert.equal(calls,2);assert.equal(events.blur,undefined);
});
test('已有对象可跨活动重选，新的烛火不会继承上一位',()=>{
 const {host,ctx}=fakeDom(),who=ctx.api.choose('好友','friend').p;
 let id,lit;ctx.ui.open({paper:true,onSelection:x=>id=x,onCandle:x=>lit=x});
 const [form,,actions]=host.children[0].children;
 const recent=form.children.at(-1),[,candle,edit]=actions.children;
 recent.value=String(who.id);recent.onchange();assert.equal(id,who.id);assert.equal(lit,false);
 candle.onclick();assert.equal(lit,true);edit.onclick();assert.equal(lit,false);assert.equal(id,null);
});


test('祈愿亭按真实步骤显示单一反馈，最后一件元宝的回执不变成素纸',()=>{
 const {host,ctx,runTimers}=fakeDom();ctx.ui.open({paper:true});const [form,,actions,status]=host.children[0].children;
 const [label,relation]=form.children,[current,candle,,burn,types]=actions.children;
 assert.equal(status.textContent,'');label.children[0].value='小禾<纸>';relation.value='friend';form.onsubmit({preventDefault(){}});
 assert.equal(status.textContent,'为小禾<纸>点一盏烛。');assert.doesNotMatch(current.textContent,/木鱼|送纸/);
 candle.onclick();assert.equal(status.textContent,'点一下或上滑，送出这张纸。');types.children.find(x=>x.dataset.kind==='cloud').onclick();
 burn.onclick();burn.onclick();assert.match(status.textContent,/正在为小禾<纸>焚化元宝/);runTimers();
 assert.equal(status.textContent,'已为小禾<纸>送出一个元宝，元宝已化作余烬。');assert.equal(ctx.api.list()[0].papers,1);assert.equal(ctx.api.left().cloud,0);
 runTimers();assert.equal(status.textContent,'');
});

test('对象切换或关闭时旧余烬提示计时不清掉新对象步骤',()=>{
 const {host,ctx,runTimers}=fakeDom();const ui=ctx.ui.open({paper:true});const [form,,actions,status]=host.children[0].children;
 const [label,relation]=form.children,[,candle,edit,burn]=actions.children;label.children[0].value='甲';relation.value='family';form.onsubmit({preventDefault(){}});candle.onclick();burn.onclick();runTimers();
 edit.onclick();label.children[0].value='乙';form.onsubmit({preventDefault(){}});runTimers();assert.equal(status.textContent,'为乙点一盏烛。');assert.equal(candle.disabled,false);
 candle.onclick();burn.onclick();const text=status.textContent;ui.close();runTimers();assert.equal(status.textContent,text);assert.equal(ctx.api.list().find(p=>p.name==='乙').papers,1);
});


test('祈愿亭写入失败保持道具和次数，不给成功回执',()=>{
 const {host,ctx,runTimers}=fakeDom();ctx.ui.open({paper:true});const [form,,actions,status]=host.children[0].children;
 const [label,relation]=form.children,[,candle,,burn,types]=actions.children;label.children[0].value='小禾';relation.value='family';form.onsubmit({preventDefault(){}});candle.onclick();types.children.find(x=>x.dataset.kind==='cloud').onclick();
 ctx.Store.set=()=>false;burn.onclick();runTimers();assert.match(status.textContent,/未能保存/);assert.doesNotMatch(status.textContent,/已为|余烬/);assert.equal(ctx.api.list()[0].papers,0);assert.equal(ctx.api.left().cloud,1);assert.equal(burn.disabled,false);
});
