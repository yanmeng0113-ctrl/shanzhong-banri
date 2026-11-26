// 首次引导：新访客先清楚怎么走和用地图，不被当日小事直接带到琴亭抄经；提示要写明交互位置；不清理老存档。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
function setup({coachDone=0,visits=0,keys={}}={}){
 const entries=new Map(),events={},timers=[];
 function element(id){if(id==='fishRule')return null;if(!entries.has(id)){const classes=new Set(id==='login'?[]:['hidden']);const children=[];entries.set(id,{style:{},innerHTML:'',textContent:'',value:'',offsetWidth:1,focus(){},setAttribute(){},appendChild(ch){children.push(ch);return ch},replaceChildren(...ch){children.length=0;children.push(...ch)},children,classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v),toggle:(v,on)=>on?classes.add(v):classes.delete(v)}})}return entries.get(id)}
 const data=new Map([['coach_done',coachDone],['visits',visits],['sit_total',120],['nick','旧昵称'],...Object.entries(keys)]);
 const Store={get:(k,d)=>data.has(k)?data.get(k):d,read:k=>data.has(k)?{ok:true,found:true,value:data.get(k)}:{ok:true,found:false},set:(k,v)=>{data.set(k,v);return true},recordLogin:()=>1};
 const w={mapId:'foot',M:{name:'山脚'},hero:{},robe:{apply(){}},events:{once:(name,fn)=>{(events[name]??=[]).push(fn)}},scene:{isActive:()=>true}};
 const c={window:{__world:w,__booted:true},document:{getElementById:element,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({type:'',textContent:'',dataset:{},style:{},setAttribute(){},onclick:null}),addEventListener(){}},Phaser:{Scene:class{}},MAPS:{foot:{key:'map_foot'}},FISH:[],Store,Mini:{setWorld(){}},Robe:{cur:{},init(){}},Dialog:{open:false},Sfx:{unlock(){},suspend(){}},Look:{choices:[],current:()=>true},Tasks:{state(){},today:()=>'2026-11-20',dailyView:()=>({verified:true,tasks:[{id:'qin_free',name:'随手抚琴',done:false},{id:'qin',name:'抚琴抄经',done:false},{id:'talk_daozhang',name:'与道长一叙',done:false}]})},Dao:{recoverPending(){}},matchMedia:()=>({matches:false}),performance:{now:()=>0},setTimeout:fn=>(timers.push(fn),timers.length),clearTimeout(){},console};
 vm.createContext(c);vm.runInContext(source.slice(0,source.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',c);
 const G=c.window.Game;G.game={textures:{exists:()=>true},scene:{sleep(){},run(){},isActive:()=>false,isSleeping:()=>false,stop(){},start(){}}};G.ui.closeResult=()=>{};G.ui.showLogin=()=>{};G.saveLocation=()=>{};G.renderBag=()=>{};element('nick').value='新山客';
 return {G,w,el:element,data,timers};
}
test('2026-11-20 的每日小事前两项都在琴亭，所以新客不能先弹出今日小事带路',()=>{
 const POOL=[{id:'fish',game:1},{id:'bell',game:1},{id:'copy',game:1},{id:'sweep',game:1},{id:'muyu',game:1},{id:'zen',game:1},{id:'rain',game:1},{id:'taiji',game:1},{id:'herb',game:1},{id:'dan',game:1},{id:'star',game:1},{id:'qin',game:1},{id:'jingshi',game:1},{id:'qin_free',game:1},{id:'talk_zhiliao'},{id:'talk_amo'},{id:'talk_master'},{id:'east'},{id:'dao'},{id:'talk_daozhang'},{id:'qian'},{id:'wild'},{id:'gift'}];
 function rng(seed){let h=2166136261;for(const ch of seed)h=Math.imul(h^ch.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
 function pick(date){const r=rng('yunqi-'+date),g=POOL.filter(t=>t.game),o=POOL.filter(t=>!t.game),sh=a=>a.map(x=>[r(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);return [...sh(g).slice(0,2),sh(o)[0]].map(t=>t.id)}
 assert.deepEqual(pick('2026-11-20'),['qin_free','qin','talk_daozhang']);
});
test('新访客同时看到轻提示和不遮挡场景的每日卡片',()=>{
 const x=setup({coachDone:0,visits:0});
 x.G.enter();
 x.G._showTrip=true;
 x.G.onWorldReady(x.w);
 assert.equal(x.el('coach').classList.contains('hidden'),false,'应先显示操作引导');
 assert.match(x.el('coachTxt').textContent,/方向键|WASD/);
 assert.match(x.el('coachTxt').textContent,/光点/);
 assert.equal(x.el('trip').classList.contains('hidden'),false,'每日卡不再依赖操作引导的确认按钮');
});
test('新访客引导写明先走动或用地图，而不是直接去抄经抚琴',()=>{
 const x=setup({coachDone:0});
 x.G.onWorldReady(x.w);
 const html=x.el('coachTxt').textContent;
 assert.match(html,/光点/);
 assert.doesNotMatch(html,/道德经|抄一句|第一个字/);
});
test('老存档已完成引导的人仍可在新开局看到今日小事，且不清理累计记录',()=>{
 const x=setup({coachDone:1,visits:4,keys:{sit_total:120,visited:['foot']}});
 x.G.enter();
 assert.equal(x.data.get('sit_total'),120);
 assert.equal(x.data.get('coach_done'),1);
 x.G._showTrip=true;
 x.G.onWorldReady(x.w);
 assert.equal(x.el('trip').classList.contains('hidden'),false);
 assert.equal(x.el('coach').classList.contains('hidden'),true);
 assert.equal(x.data.get('sit_total'),120);
});
test('首次行动引导收起后每日卡保持独立',()=>{
 const x=setup({coachDone:0,visits:0});
 x.G._showTrip=true;
 x.G.onWorldReady(x.w);
 assert.equal(x.el('trip').classList.contains('hidden'),false);
 x.G.coachDone();
 assert.equal(x.data.get('coach_done'),1);
 assert.equal(x.el('coach').classList.contains('hidden'),true);
 assert.equal(x.el('trip').classList.contains('hidden'),false);
});
test('抄经和琴亭操作提示要写明字块及祈愿送纸操作',()=>{
 const x=setup({coachDone:1});
 assert.match(x.G.ACTIVITY_TIPS.copy,/下方/);
 assert.match(x.G.ACTIVITY_TIPS.qin,/下方|纸/);
 assert.match(x.G.ACTIVITY_TIPS.qin,/点烛/);
 assert.match(x.G.ACTIVITY_TIPS.qin,/上滑或点击送纸/);
});


test('收起首访卡后延后一帧恢复顶栏焦点，新弹层打开时不抢焦点',()=>{
 const x=setup();let focused=false;x.G.started=true;x.G.ui.blocked=()=>false;x.el('btnMap').focus=()=>{focused=true;assert(x.el('trip').classList.contains('hidden'))};
 x.el('trip').classList.remove('hidden');x.G.closeTrip();assert.equal(focused,false);x.timers.at(-1)();assert.equal(focused,true);
 focused=false;x.G.ui.blocked=()=>true;x.G.closeTrip();x.timers.at(-1)();assert.equal(focused,false);
});
