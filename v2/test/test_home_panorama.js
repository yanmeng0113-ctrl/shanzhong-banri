const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/panorama.js'),'utf8');
function setup(days=7,map='court'){
 const els={},calls=[],seen=['court','home'];
 function element(id){return els[id]||(els[id]={children:[],dataset:{},style:{},attributes:{},classList:{add(){},remove(){}},replaceChildren(){this.children=[]},append(x){this.children.push(x)},appendChild(x){this.children.push(x)},setAttribute(k,v){this.attributes[k]=v},addEventListener(){},contains(){return false}})}
 const noop=()=>{},ctx=new Proxy({},{get:(o,k)=>o[k]||noop,set:(o,k,v)=>(o[k]=v,true)}),cv=element('mapCv');Object.assign(cv,{clientWidth:960,clientHeight:970,getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}});
 const maps={};for(const id of ['court','east','outer','foot','dao','home'])maps[id]={key:'map_'+id,w:480,h:856,hotspots:[]};
 maps.home.hotspots=[{id:'hut',label:'进入我的小屋',game:'hut'},{id:'field',label:'去我的田',game:'field'}];
 const homeAccess={required:{hut:3,field:7},remaining(id,n){return Math.max(0,this.required[id]-n)},canEnter(id,n){return !!this.required[id]&&this.remaining(id,n)===0}};
 const document={getElementById:element,createElement:()=>({children:[],dataset:{},appendChild(x){this.children.push(x)},setAttribute(){}}),createTextNode:text=>({textContent:text}),addEventListener(){}};
 const c={window:{devicePixelRatio:1},document,MAPS:maps,HomeAccess:homeAccess,Robe:{days},Store:{get:()=>seen},Tasks:{activitySnapshot:()=>({}),hotspotDone:()=>false},Sfx:{ui(){}},Game:{goGuidedHot:(...args)=>calls.push(['guided',...args]),goHot:(...args)=>calls.push(['hot',...args]),goMapActivity:(...args)=>calls.push(['activity',...args])},performance:{now:()=>1000},Map,Math,HTMLButtonElement:class{}};
 c.window.__world={mapId:map,M:maps[map],hero:{x:240,y:500},face:'up',textures:{get:()=>({getSourceImage:()=>({})})}};vm.createContext(c);vm.runInContext(source,c);const P=c.window.Panorama;P.init();return{c,P,element,calls,cv};
}
for(const id of ['hut','field'])test(`${id} 无论到访状态都经家园真实路径引导`,()=>{const {P,element,calls}=setup();P.select({id,title:id,days:id==='hut'?3:7});const b=element('mapSelection').children.find(x=>x.dataset&&'placeGo' in x.dataset);assert.ok(b);b.onclick();assert.deepEqual(calls,[['guided','home',id]])});
test('未解锁锁卡不提供带路，锁定状态变化后旧按钮也不能绕过',()=>{const {P,c,element,calls}=setup(2);P.select({id:'hut',title:'我的小屋',days:3});assert.equal(element('mapSelection').children.some(x=>x.dataset&&'placeGo' in x.dataset),false);c.Robe.days=7;P.select({id:'field',title:'我的田',days:7});const b=element('mapSelection').children.find(x=>x.dataset&&'placeGo' in x.dataset);assert.ok(b);c.Robe.days=6;b.onclick();assert.deepEqual(calls,[])});
test('家园节点可在画布点选、标记当前位置并显示独立锁态活动',()=>{const {P,element,calls}=setup(3,'home');P.open();const o=P.origin(),x=o.x+435*o.s,y=o.y+780*o.s;P.down({preventDefault(){},pointerId:1,clientX:x,clientY:y});P.up({pointerId:1,clientX:x,clientY:y});assert.equal(P.selected?.id,'home');const box=element('mapSelection');assert.match(box.children[0].textContent,/你在这里/);const group=box.children.find(x=>x.className==='mapActivities');assert.ok(group);const hut=group.children.find(x=>x.dataset.activityId==='hut'),later=box.children.find(x=>x.className==='mapLater'),field=later.children.find(x=>x.dataset.activityId==='field');assert.ok(hut&&field);assert.equal(later.open,undefined);assert(!group.children.includes(field));assert.match(field.textContent,/🔒/);field.onclick();assert.deepEqual(calls,[]);assert.equal(P.selected.id,'field');P.select({id:'home',title:'我的家园'});const b=element('mapSelection').children.find(x=>x.className==='mapActivities').children.find(x=>x.dataset.activityId==='hut');b.onclick();assert.deepEqual(calls,[['guided','home','hut']])});
test('全景绘制包含独立家园节点',()=>{const {P}=setup();const ids=[];P.drawNode=(c,n)=>ids.push(n.id);P.drawLock=()=>{};P.draw();assert.ok(ids.includes('home'))});

test('旧小院旁不再绘制或命中独立小屋田节点，锁态只属于家园',()=>{
 const {P}=setup(1);let oldCards=0;P.drawLock=()=>oldCards++;P.open();assert.equal(oldCards,0);
 for(const y of [358,458]){P.selected=null;const o=P.origin(),x=o.x+440*o.s,cy=o.y+y*o.s;P.down({preventDefault(){},pointerId:1,clientX:x,clientY:cy});P.up({pointerId:1,clientX:x,clientY:cy});assert.equal(P.selected,null)}
});
