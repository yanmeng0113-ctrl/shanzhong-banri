// 林下小径 HUD：按钮节点保持稳定、闪避按下即触发、合成 click 不重复。模拟 DOM，不是真机触屏。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function makeEl(tag,id){
 const classes=new Set();
 const listeners={};
 const node={
  tagName:String(tag).toUpperCase(),
  id:id||'',
  children:[],
  parentNode:null,
  textContent:'',
  dataset:{},
  onclick:null,
  classList:{
   contains:n=>classes.has(n),
   add:(...ns)=>{ns.forEach(n=>{if(n)classes.add(n)});node.className=[...classes].join(' ')},
   remove:(...ns)=>{ns.forEach(n=>classes.delete(n));node.className=[...classes].join(' ')},
   toggle:(n,force)=>{if(force===undefined)force=!classes.has(n);if(force)classes.add(n);else classes.delete(n);node.className=[...classes].join(' ')}
  },
  addEventListener(type,fn,opts){(listeners[type]=listeners[type]||[]).push(fn);node._listeners=listeners},
  removeEventListener(type,fn){listeners[type]=(listeners[type]||[]).filter(f=>f!==fn)},
  dispatchEvent(e){
   e.target=e.target||node;e.currentTarget=node;
   (listeners[e.type]||[]).slice().forEach(fn=>fn(e));
   if(e.type==='click'&&typeof node.onclick==='function')node.onclick(e);
   return !e.defaultPrevented;
  },
  appendChild(c){if(c.parentNode)c.parentNode.removeChild(c);this.children.push(c);c.parentNode=this;return c},
  removeChild(c){this.children=this.children.filter(x=>x!==c);if(c.parentNode===this)c.parentNode=null;return c},
  insertBefore(c,ref){
   if(c.parentNode)c.parentNode.removeChild(c);
   if(!ref){this.children.push(c);c.parentNode=this;return c}
   const i=this.children.indexOf(ref);
   if(i<0)this.children.push(c);else this.children.splice(i,0,c);
   c.parentNode=this;return c;
  },
  querySelector(sel){return this.querySelectorAll(sel)[0]||null},
  querySelectorAll(sel){
   const out=[];
   const walk=n=>n.children.forEach(c=>{if(match(c,sel))out.push(c);walk(c)});
   walk(this);return out;
  }
 };
 Object.defineProperty(node,'className',{get(){return [...classes].join(' ')},set(v){classes.clear();String(v||'').split(/\s+/).filter(Boolean).forEach(n=>classes.add(n))}});
 Object.defineProperty(node,'innerHTML',{get(){return this.children.length?'x':''},set(v){if(v===''){this.children.slice().forEach(c=>this.removeChild(c))}}});
 return node;
}
function match(el,sel){
 if(sel==='button')return el.tagName==='BUTTON';
 const m=sel.match(/^\[data-id="([^"]+)"\]$/);
 if(m)return el.dataset&&el.dataset.id===m[1];
 return false;
}
function ev(type){
 return {type,preventDefault(){this.defaultPrevented=true},stopPropagation(){this._stopped=true},defaultPrevented:false};
}

function loadUi(){
 const row=makeEl('div','mgBtnRow');
 const nodes={mgBtnRow:row,mgInfo:makeEl('div','mgInfo'),mg:makeEl('div','mg'),mgTitle:makeEl('div','mgTitle')};
 const document={
  getElementById:id=>nodes[id]||null,
  createElement:tag=>makeEl(tag),
  hidden:false,
  addEventListener(){},
  removeEventListener(){}
 };
 const sfx=[];
 const window=new EventTarget();
 const ctx={
  window,document,MAPS:{},Look:{choices:[]},FISH:[],Dialog:{open:false},
  Store:{get:(k,d)=>d,set(){},read:()=>({ok:true,found:false})},
  Sfx:{ui(){sfx.push('ui')}},
  Phaser:{Scene:class{}},console,Math,Promise,setTimeout,clearTimeout,Event,EventTarget
 };
 vm.createContext(ctx);
 const src=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
 vm.runInContext(src.slice(0,src.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',ctx);
 return {Game:ctx.window.Game,row,nodes,document,sfx,ctx};
}

function loadTrail(ui){
 const records={};
 const Store={
  read(k){return k in records?{ok:true,found:true,value:structuredClone(records[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},
  set(k,v){records[k]=structuredClone(v);return true}
 };
 const ctx={
  window:ui.ctx.window,document:ui.document,Store,Robe:{days:3},
  Phaser:{Scene:class{}},console,Math,Event,EventTarget,Game:ui.Game
 };
 ui.ctx.window.Game=ui.Game;
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/trail.js'),'utf8'),ctx);
 return {Trail:ctx.window.Trail,TrailScene:ctx.window.TrailScene,ctx,Store,records};
}

test('相同按钮再次刷新时保留原节点，只更新变化的文案与高亮',()=>{
 const ui=loadUi();
 const list=()=>[
  {id:'atk',label:'挥杖',className:'trailAtk'},
  {id:'dodge',label:'闪避',className:'trailDodge'},
  {id:'food',label:'干粮 ×2',ghost:true},
  {id:'kit',label:'行装',ghost:true}
 ];
 ui.Game.ui.mgBtns(list());
 const first=[...ui.row.children];
 assert.equal(first.length,4);
 const dodge=ui.row.querySelector('[data-id="dodge"]');
 const food=ui.row.querySelector('[data-id="food"]');
 ui.Game.ui.mgBtns([
  {id:'atk',label:'挥杖',className:'trailAtk'},
  {id:'dodge',label:'闪避',className:'trailDodge'},
  {id:'food',label:'干粮 ×1',ghost:true},
  {id:'kit',label:'行装',ghost:true}
 ]);
 assert.equal(ui.row.querySelector('[data-id="dodge"]'),dodge,'闪避按钮不应因刷新被重建');
 assert.equal(ui.row.querySelector('[data-id="food"]'),food);
 assert.equal(food.textContent,'干粮 ×1');
 assert.deepEqual([...ui.row.children].map(e=>e.dataset.id),['atk','dodge','food','kit']);
 ui.Game.ui.mgBtns([{id:'resume',label:'继续探路',className:'trailAtk'},{id:'kit',label:'行装',ghost:true}]);
 assert.equal(ui.row.querySelector('[data-id="atk"]'),null);
 assert.equal(ui.row.querySelector('[data-id="dodge"]'),null);
 assert.ok(ui.row.querySelector('[data-id="resume"]'));
 assert.equal(ui.row.children.length,2);
});

test('闪避 pointerdown 即触发，随后合成 click 不重复；键盘 J/K 仍可用，触屏取消会松开按住',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{});
 scene._ended=false;scene._atkEdge=false;scene._atkHeld=false;scene._dodgeEdge=false;scene._kit=false;
 const clicks=[];
 ui.Game.ui.onMgBtn=id=>{clicks.push(id);scene.onBtn(id)};
 ui.Game.ui.mgBtns([
  {id:'atk',label:'挥杖',className:'trailAtk'},
  {id:'dodge',label:'闪避',className:'trailDodge'}
 ]);
 scene._bindHold();
 scene._bindHold();
 const dodge=ui.row.querySelector('[data-id="dodge"]');
 const atk=ui.row.querySelector('[data-id="atk"]');
 dodge.dispatchEvent(ev('pointerdown'));
 assert.equal(scene._dodgeEdge,true,'按下闪避就应触发，不必等到 click');
 scene._dodgeEdge=false;
 dodge.dispatchEvent(ev('click'));
 assert.equal(scene._dodgeEdge,false,'合成 click 不应再次触发闪避');
 assert.equal(clicks.filter(id=>id==='dodge').length<=1,true);

 assert.equal(x.Trail.isAttackKey('j'),true);
 assert.equal(x.Trail.isDodgeKey('k'),true);
 atk.dispatchEvent(ev('pointerdown'));
 assert.equal(scene._atkHeld,true);
 scene._hookPause();
 x.ctx.window.dispatchEvent(new Event('pointercancel'));
 assert.equal(scene._atkHeld,false,'pointercancel / 松开应结束按住');
 scene._unhookPause();
});

test('战斗中点选行装保留面板和高亮，关闭按钮收起后仍暂停直到继续',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const infos=[];
 const _info=ui.Game.ui.mgInfo.bind(ui.Game.ui);
 ui.Game.ui.mgInfo=t=>{infos.push(t);try{_info(t)}catch(e){}};
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{});
 scene._ended=false;scene._kit=false;scene._atkHeld=false;
 ui.Game.ui.onMgBtn=id=>scene.onBtn(id);
 scene._toggleKit();
 assert.equal(scene._kit,true);
 assert.equal(scene.state.paused,true);
 assert.equal(!!scene.state._overlays.kit,true);
 const staff=ui.row.querySelector('[data-id="w:staff"]');
 const flute=ui.row.querySelector('[data-id="w:flute"]');
 assert.ok(staff&&flute);
 assert.equal(staff.classList.contains('on'),true);
 assert.equal(flute.classList.contains('on'),false);
 scene.onBtn('w:flute');
 assert.equal(scene._kit,true,'选一件不应收起行装');
 assert.equal(scene.state.paused,true);
 assert.equal(!!scene.state._overlays.kit,true);
 assert.equal(ui.row.querySelector('[data-id="w:flute"]'),flute,'行装按钮应保持同一节点');
 assert.equal(flute.classList.contains('on'),true);
 assert.equal(staff.classList.contains('on'),false);
 assert.equal(x.Trail.readLoadout().weapon,'flute');
 scene.onBtn('kit');
 assert.equal(scene._kit,false);
 assert.equal(scene.state.paused,true,'关闭行装后应继续暂停直到点继续');
 assert.ok(ui.row.querySelector('[data-id="resume"]'));
 scene.onBtn('resume');
 assert.equal(scene.state.paused,false);
});

test('准备态可开关行装并正常开始探险',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{prep:true});
 scene._ended=false;scene._kit=false;
 ui.Game.ui.onMgBtn=id=>scene.onBtn(id);
 scene._toggleKit();
 assert.equal(scene.state.phase,'prep');
 scene.onBtn('s:light');
 assert.equal(scene._kit,true);
 assert.equal(scene.state.phase,'prep');
 scene.onBtn('kit');
 assert.equal(scene._kit,false);
 assert.equal(scene.state.phase,'prep');
 assert.ok(ui.row.querySelector('[data-id="start"]'),'收起后应回到开始探险');
 scene.onBtn('start');
 assert.equal(scene.state.phase,'fight');
 assert.equal(scene.state.paused,false);
});

test('满血点干粮给出文字提示，不扣干粮也不改体力',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{});
 scene._ended=false;scene._kit=false;
 ui.Game.ui.onMgBtn=id=>scene.onBtn(id);
 ui.Game.ui.mgBtns(scene._btns());
 const hp=scene.state.player.hp,left=scene.state.rations;
 assert.equal(hp,scene.state.player.maxHp);
 scene.onBtn('food');
 assert.equal(scene.state.player.hp,hp);
 assert.equal(scene.state.rations,left);
 const msg=ui.nodes.mgInfo.textContent||'';
 assert.match(msg,/体力已满/);
});

function stubScene(x,ui,phase){
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{});
 scene.state.phase=phase;
 scene.state.paused=true;
 scene.state.events=[phase];
 scene._ended=false;scene._kit=false;scene._evAt=0;scene._uiAt=-1;scene._note='';
 scene.hero=null;
 scene._syncOverlays=function(){};
 scene._syncFoes=function(){};
 scene._drawMarks=function(){};
 scene._onHitFx=function(){};
 scene._onHurtFx=function(){};
 scene._sfx=function(){};
 scene.gatherInput=function(){return {}};
 ui.Game.ui.result=function(payload){(ui.results=ui.results||[]).push(payload)};
 ui.Game.ui.closeResult=function(){};
 return scene;
}

test('胜利或失败当帧 _maybeEnd 后再 _refreshUi，按钮仍是再试和离开',()=>{
 for(const phase of ['victory','defeat']){
  const ui=loadUi();
  const x=loadTrail(ui);
  const scene=stubScene(x,ui,phase);
  scene.update(0,16);
  const ids=[...ui.row.children].map(e=>e.dataset.id);
  assert.deepEqual(ids,['retry','leave'],phase+' 当帧刷新后不应把结算按钮清空');
  assert.equal(scene._ended,true);
  scene.update(0,16);
  assert.deepEqual([...ui.row.children].map(e=>e.dataset.id),['retry','leave'],phase+' 结束后再次 update 也不应清掉按钮');
 }
});

test('摇杆在 pointerupoutside / pointercancel 和窗口 pointerup 时释放，不依赖画布 pointerup',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{});
 const heard={};
 scene.input={
  addPointer(n){this.added=(this.added||0)+n},
  on(ev,fn){(heard[ev]=heard[ev]||[]).push(fn)},
  keyboard:{addKeys(){return {}},removeAllKeys(){this.cleared=true}}
 };
 scene._bindInput();
 assert.ok(heard.pointerupoutside&&heard.pointerupoutside.length,'应监听 pointerupoutside');
 assert.ok(heard.pointercancel&&heard.pointercancel.length,'应监听 pointercancel');
 heard.pointerdown[0]({id:1,x:20,y:20});
 heard.pointermove[0]({id:1,x:60,y:80});
 assert.equal(scene.joy.on,true);
 heard.pointerupoutside[0]({id:1,x:200,y:200});
 assert.equal(scene.joy.on,false,'拖到按钮外松开应停止行走');
 heard.pointerdown[0]({id:2,x:20,y:20});
 heard.pointermove[0]({id:2,x:70,y:70});
 assert.equal(scene.joy.on,true);
 heard.pointercancel[0]({id:2});
 assert.equal(scene.joy.on,false,'pointercancel 应释放摇杆');
 heard.pointerdown[0]({id:3,x:20,y:20});
 heard.pointermove[0]({id:3,x:70,y:70});
 scene._hookPause();
 x.ctx.window.dispatchEvent(new Event('pointerup'));
 assert.equal(scene.joy.on,false,'DOM 截获后窗口 pointerup 仍应全局释放');
 scene._unhookPause();
});

test('林下小径底栏整行不拦截触摸，只给按钮自己开 pointer-events；不改其他活动默认',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../css/style.css'),'utf8');
 assert.match(css,/#mg\.trail-mg\s+#mgBtnRow\{[^}]*pointer-events\s*:\s*none/);
 assert.match(css,/#mg\.trail-mg\s+#mgBtnRow\s+button[^}]*pointer-events\s*:\s*auto/);
 const global=css.match(/#mgBtnRow\{[^}]+\}/);
 assert.ok(global);
 assert.match(global[0],/pointer-events\s*:\s*auto/);
});

test('再次胜利结果文案不再写首次获得',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 x.Store.set('trail_win',true);
 const scene=stubScene(x,ui,'victory');
 scene.state.winGrant=x.Trail.grantFirstWin(x.Store);
 scene.update(0,16);
 const got=(ui.results&&ui.results[0]&&ui.results[0].got||[]).join(' ');
 assert.equal(scene.state.winGrant.already,true);
 assert.doesNotMatch(got,/首次获得/);
 assert.match(got,/岭影风铃.*此前已收录/);
});

test('打赢但首通摆件写失败，结果卡和关卡提示都告知可重跑',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const scene=stubScene(x,ui,'victory');
 scene.state.winGrant=x.Trail.grantFirstWin({...x.Store,set:()=>false});
 scene.update(0,16);
 assert.equal(scene.state.winGrant.ok,false);
 assert.equal(x.Store.get('trail_win'),undefined);
 assert.match(ui.results[0].got.join(' '),/首通摆件未能保存，可以再走一遭/);
 assert.match(scene._info(),/首通摆件未能保存，可以再走一遭/);
 assert.doesNotMatch(scene._info(),/岭影风铃会在小屋等你/);
});

test('重复绑定输入不累加指针，离开后释放键盘捕获',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{});
 scene.input={
  added:0,
  addPointer(n){this.added+=n},
  on(){},off(){},
  keyboard:{addKeys(){this.n=(this.n||0)+1;return {J:1,K:1}},removeAllKeys(){this.cleared=true},clearCaptures(){this.capturesCleared=true}}
 };
 scene._bindInput();
 scene._bindInput();
 assert.equal(scene.input.added,2,'addPointer 只应首次追加');
 assert.ok(scene.keys);
 scene._tear();
 assert.equal(scene.input.keyboard.cleared,true);
 assert.equal(scene.input.keyboard.capturesCleared,true);
 assert.equal(scene.keys,null);
});

test('战斗中多次打开、点选三类行装再关闭，始终保持暂停直到继续',()=>{
 const ui=loadUi();
 const x=loadTrail(ui);
 const scene=new x.TrailScene();
 scene.state=x.Trail.create(0,{});
 scene.state.phase='fight';
 scene._ended=false;scene._kit=false;
 ui.Game.ui.onMgBtn=id=>scene.onBtn(id);
 scene._toggleKit();
 scene.onBtn('w:flute');
 scene.onBtn('a:padded');
 scene.onBtn('s:light');
 assert.equal(scene._kit,true);
 assert.equal(scene.state.paused,true);
 assert.equal(scene.state.eq.weapon,'flute');
 assert.equal(scene.state.eq.armor,'padded');
 assert.equal(scene.state.eq.shoes,'light');
 scene.onBtn('kit');
 assert.equal(scene._kit,false);
 assert.equal(scene.state.paused,true,'关闭行装后仍应暂停');
 scene.onBtn('resume');
 assert.equal(scene.state.paused,false);
 scene.onBtn('kit');
 assert.equal(scene._kit,true);
 assert.equal(scene.state.paused,true);
 scene.onBtn('w:staff');
 scene.onBtn('kit');
 assert.equal(scene._kit,false);
 assert.equal(scene.state.paused,true,'再次开关行装也不应直接恢复战斗');
});
