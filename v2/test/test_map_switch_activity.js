// 地图选目的地：若正在活动中，一次操作应安全收尾当前活动再出发，不必先结束再重开重选。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function setup(visited=['foot','outer','court','east']){
 const nodes=new Map();
 const element=id=>{if(id==='fishRule')return null;if(!nodes.has(id)){const classes=new Set(id==='map'?[]:['hidden']);nodes.set(id,{textContent:'',innerHTML:'',value:'',style:{},classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v),toggle:(v,on)=>on?classes.add(v):classes.delete(v)}})}return nodes.get(id)};
 const toasts=[],stopped=[],results=[];
 let worldAwake=false,sceneActive=true,paused=false;
 const sceneObj={state:'sitting',elapsed:25,saved:20,commit(){this.saved=this.elapsed},cleanup(){if(this.state==='sitting')this.commit();this.state='done'},scene:{isActive:()=>sceneActive&&!paused,pause(){paused=true},resume(){paused=false}}};
 const w={mapId:'east',M:{name:'东院',ambient:'court',music:'east',w:480,h:856},hero:{x:240,y:600,body:{position:{x:240,y:600}},setVelocity(){}},hots:[{id:'bamboo',x:240,y:604,w:38,h:34,label:'听雨'}],scene:{isActive:()=>worldAwake,restart(arg){w._restart=arg}},cameras:{main:{fadeOut(){},fadeIn(){}}},time:{delayedCall(ms,fn){fn()}},navigateHot(s){w._nav=s.id}};
 const data=new Map([['visited',visited],['coach_done',1]]);
 const c={
  window:{__world:w,__booted:true},
  document:{getElementById:element,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){}},
  Phaser:{Scene:class{}},MAPS:{east:{key:'map_east',name:'东院',w:480,h:856,ambient:'court'},court:{key:'map_court',name:'云栖小院',w:480,h:856},foot:{key:'map_foot',name:'山脚',w:480,h:856}},
  FISH:[],Store:{get:(k,d)=>data.has(k)?data.get(k):d,set:(k,v)=>data.set(k,v),read:k=>data.has(k)?{ok:true,found:true,value:data.get(k)}:{ok:true,found:false}},
  Mini:{TASK:{rain:['east','bamboo']},setWorld(){},target:()=>null},MiniNextHop:()=>null,
  Robe:{cur:{},init(){},days:21},Dialog:{open:false},Sfx:{ui(){},door(){},ambient(){},music(){},unlock(){},suspend(){}},
  Look:{current:()=>true},Tasks:{state(){},today:()=>'2026-11-20',dailyView:()=>({verified:true,tasks:[]}),activitySnapshot:()=>({}),hotspotDone:()=>false},
  Dao:{recoverPending(){}},Panorama:{open(){},draw(){}},HomeAccess:{remaining:()=>0,canEnter:()=>true},
  matchMedia:()=>({matches:false}),requestAnimationFrame(){},setTimeout:()=>0,clearTimeout(){},console
 };
 vm.createContext(c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8').split('window.Game=Game;')[0]+'window.Game=Game;',c);
 const G=c.window.Game;
 G.started=true;G.mg='rain';G.MG={rain:'Rain'};G._navVersion=0;G._mapOpen=true;
 G.ui.toast=msg=>toasts.push(msg);G.ui.clearToast=()=>{};G.ui.closeResult=()=>{};G.ui.mgClose=()=>{};G.ui.setAct=()=>{};G.ui.result=()=>results.push(1);G.cancelTaskGuide=()=>{};
 G.renderMap=()=>{};G.clearAssetNotice=()=>{};
 G.game={textures:{exists:()=>true},scene:{
  getScene:name=>name==='Rain'?sceneObj:w,
  isActive:name=>name==='World'?worldAwake:!!G.mg,
  isSleeping:()=>!worldAwake,
  sleep(){worldAwake=false},
  wake(){worldAwake=true},
  run(){},stop(name){if(name==='Rain'){sceneObj.cleanup();sceneActive=false;stopped.push(name)}},
  resume(){paused=false},
  start(){}
 }};
 return {G,w,sceneObj,toasts,stopped,results,element};
}
test('活动中从地图选当前图的活动会收尾后出发，不再只提示先结束',()=>{
 const {G,w,toasts,stopped,sceneObj,element}=setup();
 G.pauseMinigame('map');
 G.goHot('east','bamboo');
 assert.ok(!toasts.some(t=>/先结束当前活动/.test(t)),'一次点选不应再要求先结束再出发');
 assert.deepEqual(stopped,['Rain']);
 assert.equal(G.mg,null);
 assert.equal(sceneObj.saved,25,'已进行的静坐秒数要提交，不能丢记录');
 assert.equal(w._nav,'bamboo');
 assert.equal(element('map').classList.contains('hidden'),true);
 assert.equal(G._mapOpen,false);
 assert.equal(G._mapPausedMg,null);
});
test('活动中从地图选已到访的其他地点会收尾后出发',()=>{
 const {G,w,toasts,stopped}=setup();
 G.pauseMinigame('map');
 G.goHot('court','pond');
 assert.ok(!toasts.some(t=>/先结束当前活动/.test(t)));
 assert.deepEqual(stopped,['Rain']);
 assert.equal(G.mg,null);
 assert.equal(G._afterTravel&&G._afterTravel.mapId,'court');
});
test('活动中点地图「带我去」地点同样先收尾再带路',()=>{
 const {G,toasts,stopped}=setup();
 G.pauseMinigame('map');
 G.goGuidedHot('foot',null);
 assert.ok(!toasts.some(t=>/先结束当前活动/.test(t)));
 assert.deepEqual(stopped,['Rain']);
 assert.equal(G.mg,null);
});
test('收尾当前活动只提交已有进度，不会额外弹出失败结果卡',()=>{
 const {G,sceneObj,results}=setup();
 G.endMinigame();
 assert.equal(results.length,0);
 assert.equal(sceneObj.saved,25);
 assert.equal(G.mg,null);
});

test('离开确认未处理时不中断当前活动',()=>{
 const {G,toasts,stopped,element}=setup();
 element('exitConfirm').classList.remove('hidden');
 G.pauseMinigame('map');
 G.goHot('east','bamboo');
 assert.ok(toasts.some(t=>/离开|确认/.test(t)));
 assert.equal(stopped.length,0);
 assert.equal(G.mg,'rain');
});
