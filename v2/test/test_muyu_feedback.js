// 木鱼每次敲击都给反馈；未合拍不伪造得分或修改每日任务。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/muyu.js'),'utf8');
function makeScene(){
 const effects={sounds:[],judges:[],bonks:0,tasks:[]};
 const context=vm.createContext({Phaser:{Scene:class{}},Sfx:{tok:value=>effects.sounds.push(value)},Tasks:{today:()=> '2026-11-13',hit:id=>effects.tasks.push(id)}});
 vm.runInContext(source+'\nglobalThis.MuyuScene=MuyuScene',context);
 const scene=new context.MuyuScene();
 Object.assign(scene,{running:true,hit:new Set(),stats:{perfect:0,good:0,miss:0,combo:0,best:0},_taskDate:'2026-11-13',_taskHits:0,combo:{setText(){}},bonk(){effects.bonks++},judge:(label)=>effects.judges.push(label)});
 return {scene,effects};
}
test('自由敲击有反馈，不记节拍或任务',()=>{
 const {scene,effects}=makeScene();scene.running=false;scene.strike();
 assert.equal(effects.bonks,1);assert.deepEqual(effects.judges,['轻轻一敲']);assert.deepEqual(effects.tasks,[]);assert.equal(scene.stats.perfect+scene.stats.good+scene.stats.miss,0);
});
test('音频节拍暂不可读时仍反馈，不记分',()=>{
 const {scene,effects}=makeScene();scene.beatsNow=()=>null;scene.strike();
 assert.equal(effects.bonks,1);assert.deepEqual(effects.judges,['轻轻一敲']);assert.equal(scene.hit.size,0);assert.deepEqual(effects.tasks,[]);
});
test('远离节拍敲击反馈但不占用拍点，稍后合拍仍可命中',()=>{
 const {scene,effects}=makeScene();scene.beatsNow=()=>({i:0,beats:[1],t:0});scene.strike();
 assert.deepEqual(effects.judges,['轻轻一敲']);assert.equal(scene.hit.size,0);assert.equal(scene.stats.perfect+scene.stats.good+scene.stats.miss,0);assert.deepEqual(effects.tasks,[]);
 scene.beatsNow=()=>({i:0,beats:[1],t:1});scene.strike();
 assert.deepEqual(effects.judges,['轻轻一敲','妙']);assert.equal(scene.stats.perfect,1);assert.equal(scene.hit.size,1);assert.equal(scene._taskHits,1);
});
test('所有拍点已命中时再次敲击仍有反馈，不重复计分',()=>{
 const {scene,effects}=makeScene();scene.hit.add('0:0');scene.beatsNow=()=>({i:0,beats:[1],t:1});scene.strike();
 assert.deepEqual(effects.judges,['轻轻一敲']);assert.equal(scene.hit.size,1);assert.equal(scene.stats.perfect+scene.stats.good+scene.stats.miss,0);assert.deepEqual(effects.tasks,[]);
});
test('原有妙、好、早晚判断与十拍任务阈值不变',()=>{
 const {scene,effects}=makeScene();scene._taskHits=9;scene.beatsNow=()=>({i:0,beats:[1],t:1.1});scene.strike();
 assert.deepEqual(effects.judges,['好']);assert.equal(scene.stats.good,1);assert.deepEqual(effects.tasks,['muyu']);
 scene.beatsNow=()=>({i:0,beats:[2],t:1.75});scene.hit.clear();scene.strike();
 assert.deepEqual(effects.judges,['好','早']);assert.equal(scene.stats.miss,1);assert.deepEqual(effects.tasks,['muyu']);
});
