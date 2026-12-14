const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const source=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
function setup(visited=['foot']){
 const els={};
 function element(id){return els[id]||(els[id]={children:[],dataset:{},classList:{add(){},remove(){},contains(){return true}},replaceChildren(){this.children=[]},append(x){this.children.push(x)},appendChild(x){this.children.push(x)},setAttribute(){},querySelectorAll(selector){
  const classes=selector.startsWith('.mpAct')?'mpAct':'mpGo';return (this._buttons||[]).filter(b=>b.classes.includes(classes)&&(!selector.includes('[data-hot]')||'hot' in b.dataset)&&(!selector.includes('[data-go]')||'go' in b.dataset)&&(!selector.includes('[data-guide]')||'guide' in b.dataset))
 },set innerHTML(v){this._html=v;this._buttons=[...v.matchAll(/<button\b([^>]*)>(.*?)<\/button>/g)].map(m=>{const a=m[1],clazz=/class="([^"]+)"/.exec(a),dataset={};for(const d of a.matchAll(/data-([\w-]+)="([^"]*)"/g))dataset[d[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=d[2];return {dataset,classes:clazz?clazz[1].split(' '):[],textContent:m[2]}})},get innerHTML(){return this._html||''}})}
 const document={getElementById:element,createElement:()=>({dataset:{},children:[],setAttribute(){},appendChild(x){this.children.push(x)}}),createTextNode:text=>({textContent:text})};
 const c={window:{},document,Phaser:{Scene:class{}},Store:{get:(k,d)=>k==='visited'?visited:d},Robe:{days:7},Tasks:{today:()=> '2026-11-13',activitySnapshot:()=>({}),hotspotDone:()=>false},Sfx:{ui(){}},console};
 vm.createContext(c);vm.runInContext(source('maps'),c);c.MAPS=c.window.MAPS;c.HomeAccess=c.window.HomeAccess;vm.runInContext(source('minimap'),c);c.Mini=c.window.Mini;c.Mini.target=()=>null;c.MiniNextHop=c.window.MiniNextHop;
 vm.runInContext(source('main').split('window.Game=Game;')[0]+'window.Game=Game;',c);c.Game=c.window.Game;c.Game.started=true;
 vm.runInContext(source('panorama'),c);c.window.__world={mapId:'foot',M:c.MAPS.foot};
 const calls=[];c.Game.goHot=(map,hot)=>calls.push(['visited',map,hot]);c.Game.goGuidedHot=(map,hot)=>calls.push(['guided',map,hot]);
 return {c,element,calls};
}
test('带路期间提示最终目的地，取消后清除',()=>{const {c,element}=setup();c.Game._taskGuide={map:'dao',key:'dan'};c.Game.ui.setAct(null);assert.match(element('guideDestination').textContent,/青崖小观/);assert.match(element('guideDestination').textContent,/丹房/);assert.equal(element('act').textContent,'取消带路');c.Game._taskGuide=null;c.Game.ui.setAct(null);assert.equal(element('guideDestination').textContent,'')});
test('打开全景地图默认显示当前位置',()=>{const {c}=setup();const P=c.window.Panorama;P.reset=()=>{};P.updateLocks=()=>{};P.syncMute=()=>{};P.open();assert.equal(P.selected?.id,'foot')});
test('全景未到访活动保留跨图最终目标',()=>{const {c,element,calls}=setup();c.window.Panorama.select({id:'court',title:'云栖小院'});const b=element('mapSelection').children.flatMap(x=>x.children||[]).find(x=>x.dataset&&x.dataset.activityId==='sweep');assert.ok(b);b.onclick();assert.deepEqual(calls,[['guided','court','sweep']])});
test('全景已到访活动保持原有 goHot',()=>{const {c,element,calls}=setup(['foot','court']);c.window.Panorama.select({id:'court',title:'云栖小院'});element('mapSelection').children.flatMap(x=>x.children||[]).find(x=>x.dataset&&x.dataset.activityId==='sweep').onclick();assert.deepEqual(calls,[['visited','court','sweep']])});
test('地图列表未到访活动可点且保留最终目标',()=>{const {c,element,calls}=setup();c.Game.renderMap({verified:true,tasks:[]});const b=element('mapBody').querySelectorAll('.mpAct[data-hot]').find(x=>x.dataset.map==='court'&&x.dataset.hot==='sweep');assert.ok(b,'未到访活动应是按钮');/* 从同一渲染结果捕获绑定后的按钮。 */assert.equal(typeof b.onclick,'function');b.onclick({stopPropagation(){}});assert.deepEqual(calls,[['guided','court','sweep']])});
test('地图列表已到访活动保持原有 goHot',()=>{const {c,element,calls}=setup(['foot','court']);c.Game.renderMap({verified:true,tasks:[]});const b=element('mapBody').querySelectorAll('.mpAct[data-hot]').find(x=>x.dataset.map==='court'&&x.dataset.hot==='sweep');assert.ok(b);b.onclick({stopPropagation(){}});assert.deepEqual(calls,[['visited','court','sweep']])});

test('全景重绘复用到访快照，首次到访后立即更新，重开时重新读取',()=>{
 const visited=['foot'],{c,element}=setup(visited),P=c.window.Panorama,w=c.window.__world,shading=new Map();
 let reads=0,activityReads=0;
 c.Store.get=(k,d)=>k==='visited'?(reads++,[...visited]):k==='coach_done'?1:d;
 c.Store.set=(k,v)=>{assert.equal(k,'visited');visited.splice(0,visited.length,...v);return true};
 c.Tasks.activitySnapshot=()=>{activityReads++;return{}};
 c.performance={now:()=>1000};
 c.setTimeout=()=>0;
 c.Mini.setWorld=()=>{};
 c.Game.ui.refreshMusic=()=>{};
 const methods=new Proxy({drawImage(key){shading.set(key,this.globalAlpha)}},{get:(obj,k)=>k in obj?obj[k]:()=>{}});
 P.cv={clientWidth:320,clientHeight:420};
 P.ctx=methods;
 P.pointers=new Map();
 P.updateLocks=()=>{};P.syncMute=()=>{};
 w.textures={exists:()=>true,get:key=>({getSourceImage:()=>key})};w.events={once(){}};w.robe={apply(){}};
 P.open();
 assert.equal(shading.get('map_court'),.58);
 assert.equal(reads,1);
 const selectedMarks=activityReads;
 for(let i=0;i<3;i++)P.draw();
 assert.equal(reads,1);
 assert.equal(activityReads,selectedMarks);
 w.mapId='court';
 c.Game.onWorldReady(w);
 w.mapId='foot';
 P.draw();
 assert.equal(shading.get('map_court'),.95);
 P.select({id:'court',title:'云栖小院'});
 assert.match(element('mapSelection').children[0].textContent,/已到访/);
 visited.push('east');
 P.open();
 assert.equal(shading.get('map_east'),.95);
});
