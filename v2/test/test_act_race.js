const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
function setup(){
 const elements={};function element(id){return elements[id]||(elements[id]={listeners:{},classList:{hidden:false,add(){this.hidden=true},remove(){this.hidden=false},toggle(){},contains(){return this.hidden}},addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)},dispatch(type,event={}){event.stopPropagation=()=>{};(this.listeners[type]||[]).forEach(fn=>fn(event));if(type==='click'&&this.onclick)this.onclick(event)}})}
 const ctx={window:{},document:{getElementById:element},Phaser:{Scene:class{}},Mini:{init(){}},Panorama:{init(){}},Sfx:{ui(){}},setTimeout(){},console};vm.createContext(ctx);
 const init=source.slice(0,source.indexOf("$('btnMap').onclick="));vm.runInContext(init,ctx);const game=ctx.window.Game;game.started=true;game.cancelTaskGuide=()=>{};game.ui.blocked=()=>!game.started||!!game.mg;
 const calls=[],pond={id:'pond',label:'坐下钓鱼'},cat={id:'npc_amo',label:'摸摸阿墨'},world={mapId:'court',hot:pond,trigger:hot=>calls.push(hot.id)};ctx.window.__world=world;game.ui.setAct(pond);
 return {game,world,pond,cat,calls,button:element('act'),ctx};
}
const down=b=>b.dispatch('pointerdown',{pointerId:1,button:0});const click=(b,detail=1)=>b.dispatch('click',{detail});
test('按下后热点变化不能误触新的目标',()=>{const {world,cat,calls,button,game}=setup();down(button);world.hot=cat;game.ui.setAct(cat);click(button);assert.deepEqual(calls,[])});
test('普通鼠标或触摸点击仍触发原热点',()=>{const {calls,button}=setup();down(button);click(button);assert.deepEqual(calls,['pond'])});
test('热点离开后重新出现也不能沿用之前按下',()=>{const {world,pond,calls,button,game}=setup();down(button);world.hot=null;game.ui.setAct(null);world.hot=pond;game.ui.setAct(pond);click(button);assert.deepEqual(calls,[])});
test('指针取消或地图切换后不触发，下一次点击可用',()=>{const {world,calls,button}=setup();down(button);button.dispatch('pointercancel',{pointerId:1});click(button);assert.deepEqual(calls,[]);down(button);world.mapId='east';click(button);assert.deepEqual(calls,[]);down(button);click(button);assert.deepEqual(calls,['pond'])});
test('键盘和世界场景直接调用仍可激活',()=>{const {game,button,calls}=setup();down(button);button.dispatch('pointercancel',{pointerId:1});click(button,0);game.ui.act();assert.deepEqual(calls,['pond','pond'])});
test('世界替换或游戏状态失效时取消',()=>{const {ctx,world,game,calls,button}=setup();down(button);ctx.window.__world={...world};click(button);assert.deepEqual(calls,[]);down(button);game.mg='fish';click(button);assert.deepEqual(calls,[])});
