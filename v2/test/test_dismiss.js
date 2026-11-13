// Esc 关闭最上层弹层：层叠顺序、不该响应的场合、对话，以及关闭按钮与 index.html 的对应关系。不依赖浏览器。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/dismiss.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');

function setup({started=true}={}){
 const hidden=new Set(),clicks=[],buttons={},listeners={};
 const element=id=>({
  classList:{contains:v=>v==='hidden'&&hidden.has(id)},
  querySelector:sel=>buttons[id+'|'+sel]||(buttons[id+'|'+sel]={disabled:false,click(){clicks.push(id+'|'+sel)}})
 });
 const ids=new Set();
 const document={getElementById:id=>{ids.add(id);return element(id)},addEventListener:(t,f)=>{listeners[t]=f}};
 const dialog={open:false,allowed:true,closed:0,canAdvance(){return this.allowed},close(){this.closed++}};
 const window={Game:{started},Dialog:dialog};
 const context={window,document};vm.runInNewContext(source,context);
 const {LAYERS}=window.Dismiss;
 const show=(...list)=>{hidden.clear();for(const [id] of LAYERS)if(!list.includes(id))hidden.add(id);
  for(const id of ['login','lookPicker'])if(!list.includes(id))hidden.add(id)};
 const press=(props={})=>{const e={key:'Escape',repeat:false,defaultPrevented:false,prevented:false,preventDefault(){this.prevented=true},...props};listeners.keydown(e);return e};
 return {LAYERS,show,press,clicks,dialog,window,buttons};
}

test('每一层单独打开时，Esc 点它自己的关闭按钮',()=>{
 const env=setup();
 for(const [id,selector] of env.LAYERS){
  env.clicks.length=0;env.show(id);const e=env.press();
  assert.deepEqual(env.clicks,[id+'|'+selector],id);assert.equal(e.prevented,true,id);
 }
});

test('多层同时打开时，一次 Esc 只关最上面那一层',()=>{
 const env=setup();
 env.LAYERS.forEach(([id,selector],i)=>{
  env.clicks.length=0;env.show(...env.LAYERS.slice(i).map(x=>x[0]));env.press();
  assert.deepEqual(env.clicks,[id+'|'+selector],'最上层应是 '+id);
 });
});

test('离开确认高于山中记和地图：Esc 是取消离开，不是确认离开',()=>{
 const env=setup();env.show('exitConfirm','bag','map');env.press();
 assert.deepEqual(env.clicks,['exitConfirm|#exitCancel']);
 assert.ok(!env.clicks.some(c=>c.includes('exitAccept')));
});

test('游戏中选角上方的离开确认先取消，下一次 Esc 保留选角',()=>{
 const env=setup();env.show('exitConfirm','lookPicker','bag');
 const first=env.press();assert.deepEqual(env.clicks,['exitConfirm|#exitCancel']);assert.equal(first.prevented,true);
 env.show('lookPicker','bag');const second=env.press();assert.deepEqual(env.clicks,['exitConfirm|#exitCancel']);assert.equal(second.prevented,false);
});

test('未开始或登录仍显示时不因离开确认而解除保护',()=>{
 const idle=setup({started:false});idle.show('exitConfirm','lookPicker');assert.equal(idle.press().prevented,false);assert.deepEqual(idle.clicks,[]);
 const login=setup();login.show('login','exitConfirm','lookPicker');assert.equal(login.press().prevented,false);assert.deepEqual(login.clicks,[]);
});

test('选角上方的离开取消按钮不可用时不穿透关闭下层',()=>{
 const env=setup();env.show('exitConfirm','lookPicker','bag');env.buttons['exitConfirm|#exitCancel']={disabled:true,click(){env.clicks.push('exitConfirm')}};
 const e=env.press();assert.deepEqual(env.clicks,[]);assert.equal(e.prevented,false);
});

test('登录页、选角页打开时不响应，游戏未开始也不响应',()=>{
 for(const locked of ['login','lookPicker']){
  const env=setup();env.show('bag',locked);const e=env.press();
  assert.deepEqual(env.clicks,[],locked);assert.equal(e.prevented,false,locked);
 }
 const idle=setup({started:false});idle.show('bag');idle.press();assert.deepEqual(idle.clicks,[]);
});

test('没有弹层（例如正在玩小游戏）时 Esc 什么也不做，也不拦截按键',()=>{
 const env=setup();env.show();const e=env.press();
 assert.deepEqual(env.clicks,[]);assert.equal(env.dialog.closed,0);assert.equal(e.prevented,false);
});

test('只响应 Escape 的首次按下；长按、其他键、已被处理的事件都忽略',()=>{
 const env=setup();env.show('bag');
 env.press({key:'Enter'});env.press({repeat:true});env.press({defaultPrevented:true});
 assert.deepEqual(env.clicks,[]);
 env.press();assert.equal(env.clicks.length,1);
});

test('关闭按钮不可用时，顺延到下一层而不是卡住',()=>{
 const env=setup();env.show('result','bag');env.buttons['result|#resClose']={disabled:true,click(){env.clicks.push('result')}};
 env.press();assert.deepEqual(env.clicks,['bag|[data-close="bag"]']);
});

test('NPC 对话：没有其他弹层且允许推进时，Esc 关闭对话',()=>{
 const env=setup();env.show();env.dialog.open=true;
 const e=env.press();assert.equal(env.dialog.closed,1);assert.equal(e.prevented,true);
});

test('NPC 对话：被其他弹层挡住时先关弹层，不关对话',()=>{
 const env=setup();env.show('bag');env.dialog.open=true;env.dialog.allowed=false;
 env.press();assert.equal(env.dialog.closed,0);assert.deepEqual(env.clicks,['bag|[data-close="bag"]']);
 env.show();env.press();assert.equal(env.dialog.closed,0,'canAdvance 为假时对话保持');
});

test('各层的关闭按钮确实写在 index.html 对应弹层里',()=>{
 const {LAYERS}=setup();
 for(const [id,selector] of LAYERS){
  const start=html.indexOf('<div id="'+id+'"');assert.ok(start>=0,id+' 不存在');
  const rest=html.slice(start+10),next=rest.search(/\n<div id="[A-Za-z]+" class="[^"]*hidden/);
  const segment=rest.slice(0,next<0?rest.length:next);
  const needle=selector.startsWith('#')?'id="'+selector.slice(1)+'"':selector.replace(/^\[|\]$/g,'');
  assert.ok(segment.includes(needle),id+' 内找不到 '+selector);
 }
});
