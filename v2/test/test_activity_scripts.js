const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

const loader=fs.readFileSync(path.join(__dirname,'../js/activity-scripts.js'),'utf8');
const dan=fs.readFileSync(path.join(__dirname,'../js/dan.js'),'utf8');

function setup(){
 const tags=[],timers=new Map(),registered=new Map();
 const document={
  currentScript:null,
  getElementById:()=>({textContent:JSON.stringify({dan:'js/dan.0123456789abcdef.js'})}),
  createElement:()=>({dataset:{},remove(){this.removed=true}}),
  head:{append:tag=>{tags.push(tag)}}
 };
 const context=vm.createContext({
  document,
  Phaser:{Scene:class{}},
  setTimeout(fn,ms){const id=Symbol();timers.set(id,{fn,ms});return id},
  clearTimeout:id=>timers.delete(id)
 });
 context.window=context;
 vm.runInContext(loader,context);
 const scenes={
  getScene:key=>registered.get(key),
  add(key,Scene){registered.set(key,Scene)}
 };
 function execute(tag,source=dan){
  document.currentScript=tag;
  try{vm.runInContext(source,context)}finally{document.currentScript=null}
 }
 const scripts=context.ActivityScripts;
 return {scripts,context,tags,timers,scenes,registered,execute};
}

test('拒绝加载玩法清单以外的键',async()=>{
 const {scripts,tags,timers,scenes}=setup();
 for(const id of ['toString','__proto__','missing']){
  assert.equal(scripts.has(id),false);
  assert.equal(await scripts.load(id,scenes,'Dan'),false);
 }
 assert.equal(tags.length,0);
 assert.equal(timers.size,0);
});

test('挂起脚本在 14 秒失败，清理标签并可重试，迟到脚本和回调不影响新场景',async()=>{
 const {scripts,context,tags,timers,scenes,execute}=setup();
 const first=scripts.load('dan',scenes,'Dan');
 assert.equal(scripts.load('dan',scenes,'Dan'),first);
 assert.equal(tags.length,1);
 const initial=tags[0],lateLoad=initial.onload,{fn,ms}=[...timers.values()][0];
 assert.equal(ms,14000);
 fn();
 assert.equal(await first,false);
 assert.equal(timers.size,0);
 assert.equal(initial.removed,true);
 assert.equal(initial.onload,null);
 assert.equal(initial.onerror,null);
 assert.equal(initial.dataset.activityScriptExpired,'true');

 const retry=scripts.load('dan',scenes,'Dan');
 assert.equal(tags[1].src,'js/dan.0123456789abcdef.js?retry=1');
 execute(initial);
 lateLoad();
 assert.equal(context.DanScene,undefined);
 assert.equal(scenes.getScene('Dan'),undefined);
 assert.equal(timers.size,1);

 execute(tags[1]);
 tags[1].onload();
 assert.equal(await retry,true);
 const active=scenes.getScene('Dan');
 assert.equal(typeof active,'function');
 execute(initial);
 lateLoad();
 assert.equal(context.DanScene,active);
 assert.equal(scenes.getScene('Dan'),active);
 assert.equal(timers.size,0);
 assert.equal(tags[1].removed,true);
});

test('加载完成后场景管理器查不到场景时仍返回失败',async()=>{
 const {scripts,scenes,tags,timers,execute}=setup();
 scenes.add=()=>({});
 const pending=scripts.load('dan',scenes,'Dan');
 execute(tags[0]);
 tags[0].onload();
 assert.equal(await pending,false);
 assert.equal(timers.size,0);
 assert.equal(tags[0].removed,true);
});
