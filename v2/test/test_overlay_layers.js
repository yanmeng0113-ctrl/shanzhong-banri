const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
function setup(){
 const ids=['login','bag','map','lookPicker','trip','exitConfirm','qian','slip','result','journal','daoGuide','overlayControls','mapControls','lookTools','worldActions','mini','mg'];
 const nodes=new Map();
 function node(id,hidden=true){const classes=new Set(hidden?['hidden']:[]);return {id,classList:{contains:x=>classes.has(x),toggle:(x,v)=>{if(v)classes.add(x);else classes.delete(x)},add:x=>classes.add(x),remove:x=>classes.delete(x)}}}
 for(const id of ids)nodes.set(id,node(id));
 nodes.set('hudButtons',node('hudButtons',false));nodes.set('mgControls',node('mgControls',false));nodes.set('tripTools',node('tripTools',false));
 nodes.set('hud',{querySelector:s=>s==='.btns'?nodes.get('hudButtons'):null});nodes.get('trip').querySelector=s=>s==='.trip-tools'?nodes.get('tripTools'):null;
 const ctx={Game:{started:true},$:id=>nodes.get(id)};vm.createContext(ctx);
 const start=source.indexOf('const syncOverlayControls=');const end=source.indexOf('const overlayObserver=',start);assert(start>=0&&end>start);
 vm.runInContext(source.slice(start,end)+'\nthis.sync=syncOverlayControls;',ctx);
 return {nodes,sync:ctx.sync,show:id=>nodes.get(id).classList.remove('hidden'),hide:id=>nodes.get(id).classList.add('hidden'),under:id=>nodes.get(id).classList.contains('ui-underlay')};
}
test('背包只保留上层常用按钮并隐藏下层按钮',()=>{const x=setup();x.show('bag');x.sync();assert.equal(x.nodes.get('overlayControls').classList.contains('hidden'),false);assert.equal(x.under('hudButtons'),true);assert.equal(x.under('mgControls'),true)});
test('地图覆盖世界或活动后只保留地图按钮，关闭恢复',()=>{const x=setup();x.show('map');x.sync();assert.equal(x.under('hudButtons'),true);assert.equal(x.under('mgControls'),true);assert.equal(x.under('mapControls'),false);assert.equal(x.nodes.get('worldActions').inert,true);x.hide('map');x.sync();assert.equal(x.under('hudButtons'),false);assert.equal(x.under('mgControls'),false)});
test('离开确认覆盖地图、旅程或选角后只保留确认按钮，取消恢复原层',()=>{for(const id of ['map','trip','lookPicker']){const x=setup();x.show(id);x.show('exitConfirm');x.sync();assert.equal(x.under('hudButtons'),true);assert.equal(x.under('mgControls'),true);assert.equal(x.under(id==='map'?'mapControls':id==='trip'?'tripTools':'lookTools'),true);x.hide('exitConfirm');x.sync();assert.equal(x.under(id==='map'?'mapControls':id==='trip'?'tripTools':'lookTools'),false)}});
test('结果和札记使用上层按钮，关闭后恢复活动按钮',()=>{for(const id of ['result','journal','qian','slip','daoGuide']){const x=setup();x.show(id);x.sync();assert.equal(x.nodes.get('overlayControls').classList.contains('hidden'),false);assert.equal(x.under('mgControls'),true);x.hide(id);x.sync();assert.equal(x.under('mgControls'),false)}});


test('首访卡仅保留自己的静音离开，关闭后顶栏恢复',()=>{const x=setup();x.show('trip');x.sync();assert.equal(x.under('hudButtons'),true);assert.equal(x.under('mgControls'),true);assert.equal(x.under('tripTools'),false);assert.equal(x.nodes.get('overlayControls').classList.contains('hidden'),true);x.hide('trip');x.sync();assert.equal(x.under('hudButtons'),false)});
test('地图下的活动和离开确认下的地图都不能接收焦点，取消后恢复',()=>{
 const x=setup();x.show('map');x.sync();assert.equal(x.nodes.get('mg').inert,true);
 x.show('exitConfirm');x.sync();assert.equal(x.nodes.get('map').inert,true);
 x.hide('exitConfirm');x.sync();assert.equal(x.nodes.get('map').inert,false);
 x.hide('map');x.sync();assert.equal(x.nodes.get('mg').inert,false);
});
