const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
function setup(){
 const entries=new Map();
 function element(id){if(!entries.has(id)){const classes=new Set(id==='mg'?['hidden']:[]);entries.set(id,{style:{},innerHTML:'',offsetWidth:42,classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)}})}return entries.get(id)}
 let next=0;const timers=new Map();
 const ctx={window:{},Phaser:{Scene:class{}},document:{getElementById:element},setTimeout:fn=>{const id=++next;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id)};
 vm.createContext(ctx);vm.runInContext(source.slice(0,source.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',ctx);
 return {ui:ctx.window.Game.ui,toast:element('toast'),timers};
}
test('离开来源场景只清除该场景的导航提示',()=>{
 const {ui,toast,timers}=setup(),scope={};ui.toast('那里过不去',3200,scope);
 assert.equal(toast.classList.contains('on'),true);assert.equal(timers.size,1);
 ui.clearToast(scope);assert.equal(toast.classList.contains('on'),false);assert.equal(timers.size,0);
});
test('新提示覆盖旧导航提示后，旧场景清理不能清掉新提示',()=>{
 const {ui,toast,timers}=setup(),old={};ui.toast('那里过不去',3200,old);ui.toast('采到药材',3800);
 ui.clearToast(old);assert.equal(toast.innerHTML,'采到药材');assert.equal(toast.classList.contains('on'),true);assert.equal(timers.size,1);
});
test('不同场景的导航提示互不清理，定时结束后也安全',()=>{
 const {ui,toast,timers}=setup(),a={},b={};ui.toast('那里过不去',3200,a);ui.toast('那里过不去',3200,b);
 ui.clearToast(a);assert.equal(toast.classList.contains('on'),true);[...timers.values()][0]();assert.equal(ui._toastScope,b,'淡出期间仍属于原场景');ui.clearToast(b);
 assert.equal(toast.classList.contains('on'),false);
});
