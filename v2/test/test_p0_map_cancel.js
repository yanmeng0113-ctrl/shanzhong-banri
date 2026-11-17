const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const main=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
const runner=fs.readFileSync(path.join(__dirname,'run_fix1112.js'),'utf8');
const z3=runner.slice(runner.indexOf("stage('Z3-slip')"),runner.indexOf('// 走到热点出按钮',runner.indexOf("stage('Z3-slip')")));
const callbacks=[...z3.matchAll(/pg\.evaluate\((\(\)=>\{[^\n]*\})\)/g)];
assert.equal(callbacks.length,1,'Z3 must contain exactly one close callback');
const closeSource=callbacks[0][1];
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setup(cached=false){
 const nodes=new Map(),listeners=new Map(),node=id=>{if(!nodes.has(id)){const classes=new Set(['hidden']);nodes.set(id,{textContent:'',classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)}})}return nodes.get(id)};
 const document={hidden:false,getElementById:id=>id==='fishRule'?null:node(id),addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
 let resolveGate,shows=0,pauses=0,resumes=0;const gate=new Promise(resolve=>{resolveGate=resolve});
 const context={window:{},document,MAPS:{court:{key:'map'}},Look:{choices:[]},FISH:[],Phaser:{Scene:class{}},Dialog:{open:false},Panorama:{open:()=>shows++,draw(){}},requestAnimationFrame(){},Promise,setTimeout:()=>{},clearTimeout(){}};
 vm.createContext(context);vm.runInContext(main.slice(0,main.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',context);
 const G=context.window.Game;G._assetWait=null;G.started=true;G.mg='test';G.MG={test:'Test'};G._navVersion=0;G.cancelTaskGuide=()=>{};G.ui.clearToast=()=>{};G.renderMap=()=>{};
 G.game={textures:{exists:()=>cached},scene:{getScene:()=>({scene:{isActive:()=>true,pause:()=>pauses++}}),resume:()=>resumes++}};G.assetGate={ensure:()=>gate};
 const close=vm.runInContext(closeSource,context);
 return {G,node,listeners,close,resolveGate,shows:()=>shows,pauses:()=>pauses,resumes:()=>resumes};
}
function assertClean(h){assert.equal(h.G._assetWait,null);assert.equal(h.listeners.has('pointerdown'),false);assert.equal(h.listeners.has('keydown'),false);assert.equal(h.node('assetStatus').classList.contains('hidden'),true);assert.equal(h.G._mapPausedMg,null);assert.equal(h.resumes(),1)}
test('Z3 close cancels pending map: late resources cannot show it',async()=>{
 const h=setup();h.G.openMap();await flush();assert.equal(h.pauses(),1);assert.ok(h.G._assetWait);h.close();h.resolveGate(true);await flush();
 assert.equal(h.node('map').classList.contains('hidden'),true,'late map must remain closed');assert.equal(h.shows(),0);assert.equal(h.G._mapOpen,false);assertClean(h);
});
test('Z3 close closes an already shown map and resumes activity',()=>{
 const h=setup(true);h.G.openMap();assert.equal(h.shows(),1);assert.equal(h.node('map').classList.contains('hidden'),false);h.close();
 assert.equal(h.node('map').classList.contains('hidden'),true);assert.equal(h.G._mapOpen,false);assertClean(h);
});
for(const type of ['pointerdown','keydown'])test(`${type} cancels a pending map and restores activity`,async()=>{
 const h=setup();h.G.openMap();await flush();const listener=h.listeners.get(type);assert.ok(listener);let prevented=false,stopped=false;
 listener({type,key:'Escape',repeat:false,preventDefault(){prevented=true},stopPropagation(){stopped=true}});assertClean(h);
 if(type==='keydown'){assert.equal(prevented,true);assert.equal(stopped,true)}
 h.resolveGate(true);await flush();assert.equal(h.shows(),0);assert.equal(h.node('map').classList.contains('hidden'),true);
});
