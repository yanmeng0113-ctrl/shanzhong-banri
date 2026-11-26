const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
function setup(days=7,visited=['foot']){
 const els={};function element(id){return els[id]||(els[id]={children:[],dataset:{},classList:{hidden:false,add(){this.hidden=true},remove(){this.hidden=false},toggle(k,on){this.hidden=on},contains(k){return k==='hidden'?this.hidden:false}},replaceChildren(){this.children=[]},append(x){this.children.push(x)},appendChild(x){this.children.push(x)},setAttribute(){}})}
 const document={getElementById:element,createElement:tag=>({tag,dataset:{},children:[],appendChild(x){this.children.push(x)},setAttribute(){}}),createTextNode:text=>({textContent:text})};
 const c={window:{},document,Phaser:{Scene:class{}},Store:{get:(k,d)=>k==='visited'?visited:k==='coach_done'?1:d,set:(k,v)=>{if(k==='visited')visited=v}},Robe:{days},Tasks:{today:()=> '2026-11-12',activitySnapshot:()=>({}),hotspotDone:()=>false},Sfx:{ui(){}},setTimeout(){},console};
 vm.createContext(c);vm.runInContext(source('maps'),c);c.MAPS=c.window.MAPS;c.HomeAccess=c.window.HomeAccess;vm.runInContext(source('minimap'),c);c.Mini=c.window.Mini;c.MiniNextHop=c.window.MiniNextHop;
 vm.runInContext(source('main').split('window.Game=Game;')[0]+'window.Game=Game;',c);c.Game=c.window.Game;c.Game.started=true;
 vm.runInContext(source('panorama'),c);c.Mini.setWorld=()=>{};
 const movements=[];function world(id){const w={mapId:id,M:c.MAPS[id],hero:{setVelocity(){}},hots:c.MAPS[id].hotspots,events:{once(){}},robe:{apply(){}},time:{delayedCall(ms,fn){fn()}},navigateHot(h,activate,options){movements.push({map:id,hot:h.id,activate,options,to:h.to});return true}};c.window.__world=w;return w}
 return {c,element,world,movements};
}
for(const id of ['hut','field'])test(`未到访家园时从山脚引路至${id}并可取消`,()=>{
 const {c,element,world,movements}=setup();world('foot');c.window.Panorama.select({id,title:id,days:id==='hut'?3:7});
 element('mapSelection').children.find(e=>e.dataset&&'placeGo' in e.dataset).onclick();
 let g=c.Game._taskGuide;assert.ok(g,'引路须记住最终目的地');assert.equal(g.map,'home');assert.equal(g.key,id);assert.equal(element('map').classList.hidden,true);
 assert.equal(movements[0].map,'foot');assert.equal(movements[0].to,'home');assert.equal(g.expectedMap,'home');
 c.Game.onWorldReady(world('home'));assert.equal(movements[1].hot,id);assert.equal(movements[1].activate,true);movements[1].options.onArrive();assert.equal(c.Game._taskGuide,null);
 // 重置为未访问小院，验证玩家取消后旧路径不再生效。
 c.Store.set('visited',['foot']);world('foot');c.window.Panorama.select({id,title:id,days:id==='hut'?3:7});element('mapSelection').children.find(e=>e.dataset&&'placeGo' in e.dataset).onclick();g=c.Game._taskGuide;
 const pending=movements.at(-1);assert.equal(pending.options.guard(),true);c.Game.cancelTaskGuide();assert.equal(pending.options.guard(),false);assert.equal(c.Game._taskGuide,null);
});
test('未解锁时不显示前往按钮',()=>{const {c,element,world}=setup(2);world('foot');c.window.Panorama.select({id:'hut',title:'小屋',days:3});assert.equal(element('mapSelection').children.some(e=>e.dataset&&'placeGo' in e.dataset),false)});

test('地点跨日期继续带路，经过下一张地图后仍朝最终目的地前行',()=>{
 const {c,world,movements}=setup();world('foot');c.Game.goGuidedHot('court',null);
 const g=c.Game._taskGuide,first=movements.at(-1);c.Tasks.today=()=> '2026-11-13';
 assert.equal(first.options.guard(),true,'午夜不应取消地点带路');
 c.Game.onWorldReady(world('outer'));assert.equal(movements.at(-1).to,'court');
 assert.equal(c.Game._taskGuide,g);
});
test('跨日期刷新保留地点带路，仍取消当日任务带路',()=>{
 const {c,world,element}=setup();world('foot');
 for(const id of ['exitConfirm','bag','map','trip','result'])element(id).classList.contains=()=>true;
 c.Tasks.dailyNeedsVerification=()=>false;
 c.Game.goGuidedHot('court',null);const place=c.Game._taskGuide;
 c.Tasks.today=()=> '2026-11-13';c.Game.refreshDailyViews();assert.equal(c.Game._taskGuide,place);
 c.Game.cancelTaskGuide();c.Tasks.today=()=> '2026-11-12';world('foot');
 c.Game.beginGuide('court','bell','bell',null);assert.ok(c.Game._taskGuide);
 c.Tasks.today=()=> '2026-11-13';c.Game.refreshDailyViews();assert.equal(c.Game._taskGuide,null);
});
test('活动引导的到达检查在跨日期时仍会取消',()=>{
 const {c,world,movements}=setup();world('foot');c.Game.beginGuide('court','bell','bell',null);
 const first=movements.at(-1);c.Tasks.today=()=> '2026-11-13';
 assert.equal(first.options.guard(),false);assert.equal(c.Game._taskGuide,null);
});
test('小屋热点引导跨日期仍沿用原有取消行为',()=>{
 const {c,world,movements}=setup();world('foot');c.Game.goGuidedHot('home','hut');
 const first=movements.at(-1);c.Tasks.today=()=> '2026-11-13';
 assert.equal(first.options.guard(),false);assert.equal(c.Game._taskGuide,null);
});


test('家园未解锁活动折叠可查询，解锁后恢复主要活动区',()=>{
 const x=setup(1);x.world('foot');x.c.window.Panorama.select({id:'home',title:'我的家园'});
 const box=x.element('mapSelection'),later=box.children.find(n=>n.tag==='details');assert(later);assert.equal(later.open,undefined);
 const locked=later.children.filter(n=>n.dataset.activityId);assert.equal(locked.length,2);locked[0].onclick();assert.match(box.children[0].textContent,/还差 2 天/);assert.equal(x.movements.length,0);
 x.c.Robe.days=7;x.c.window.Panorama.select({id:'home',title:'我的家园'});assert(!box.children.some(n=>n.tag==='details'));
 assert.equal(box.children.find(n=>n.className==='mapActivities').children.length,2);
});
