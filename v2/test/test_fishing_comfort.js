// 离线行为检查：调用真实 FishingScene 方法；Phaser 绘制和声音仅作最小替身。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function scene(){
 const source=fs.readFileSync(path.join(__dirname,'../js/fishing.js'),'utf8');
 const math=Object.create(Math);math.random=()=>0.999;
 const saved={fishbook:{jil:{n:1,max:32}}};
 const ctx={Phaser:{Scene:class {}},Math:math,Sfx:{splash(){},reel(){},miss(){}},
  Game:{ui:{mgInfo(){},mgBtns(){},result(r){ctx.result=r}}},
  Store:{get(key,fallback){return saved[key]??fallback},set(key,value){saved[key]=value}}};
 vm.createContext(ctx);vm.runInContext(source+'\nglobalThis.FishingScene=FishingScene;',ctx);
 const s=new ctx.FishingScene();s.state='bite';s._bt={remove(){}};
 const els={};s.bar={style:{},clientHeight:200,querySelector(k){return els[k]??=( {style:{}} )}};
 s.prog={style:{}};s.reelLabel={style:{}};s.progIn={style:{}};s.layoutReel=()=>{};s.showRule=()=>{};s.drawLine=()=>{};
 s.bob={x:0,setVisible(){}};s.line={clear(){}};s.hero={setFrame(){}};
 s.hook();return {s,ctx,saved};
}
function frames(s,n){for(let i=0;i<n;i++)s.update(i*1000/60,1000/60)}

test('拉力区更宽，按住时仍能控制且移动更从容',()=>{
 const {s}=scene();assert.ok(s.zone.h>=.36,'绿框至少占总高度 36%');
 s.zone.y=.1;s.holding=true;s.fishPos={y:.8,t:.8,v:0};frames(s,60);
 assert.ok(s.zone.y>.1,'按住仍应上浮');assert.ok(s.zone.y<.53,'一秒内绿框移动应慢于原先约半条');
});
test('鱼游向目标时变慢，仍保留移动',()=>{
 const {s}=scene();s.fish={rare:1};s.zone={y:0,h:.36,v:0};s.fishPos={y:.2,t:.8,v:0};s.holding=false;
 frames(s,60);assert.ok(s.fishPos.y>.2,'鱼仍会向目标移动');assert.ok(s.fishPos.y<.50,'一秒内鱼不应游过原来约 0.53 的位置');
});
test('暂时离开绿框不会立刻失败，但持续离开仍会失败且不给鱼',()=>{
 const {s,ctx,saved}=scene();s.fish={rare:1};s.zone={y:0,h:.36,v:0};s.fishPos={y:.98,t:.98,v:0};s.holding=false;
 const before=JSON.stringify(saved.fishbook);frames(s,100);assert.equal(s.state,'reel','脱框约 1.67 秒后仍可补救');
 frames(s,100);assert.equal(s.state,'idle','持续脱框仍会失败');assert.equal(JSON.stringify(saved.fishbook),before,'失败不能获得鱼');assert.equal(ctx.result.ok,false);
});
test('失败说明鼓励再试，不展示图鉴仍为多少',()=>{
 const {s,ctx,saved}=scene();const before=JSON.stringify(saved.fishbook);s.miss('这次鱼儿游走了');
 assert.equal(ctx.result.ok,false);assert.match(ctx.result.extra,/再试|再来/);assert.doesNotMatch(ctx.result.extra,/图鉴还是/);
 assert.equal(JSON.stringify(saved.fishbook),before);
});
