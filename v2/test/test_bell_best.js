// 离线行为检查：调用真实 BellScene.strike；绘制、音效和存储使用最小替身。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function setup(){
 const source=fs.readFileSync(path.join(__dirname,'../js/bell.js'),'utf8');
 const store={bell_total:4},hits=[],records=[];
 const ctx={Phaser:{Scene:class {}},Sfx:{bigBell(){}},
  Journal:{recordBell(){records.push(1)}},Tasks:{hit(...args){hits.push(args)}},
  Store:{get(k,def){return store[k]??def},set(k,v){store[k]=v}},
  Game:{ui:{mgInfo(text){ctx.info=text},mgBtns(buttons){ctx.buttons=buttons},result(result){ctx.result=result}}}};
 vm.createContext(ctx);vm.runInContext(source+'\nglobalThis.BellScene=BellScene;',ctx);
 const s=new ctx.BellScene();s.SW=[.72,.9];s.strikes=[];s.bx=160;s.cy=80;
 s.ram={setAngle(){}};s.bell={setAngle(){}};s.cameras={main:{shake(){}}};
 s.tweens={killTweensOf(){},add(){}};s.addRipple=()=>{};
 s.add={text(){return {setOrigin(){return this},setDepth(){return this}}}};
 return {s,ctx,store,hits,records};
}
function play(powers){const x=setup();powers.forEach(p=>x.s.strike(p));return x}

test('清亮优于太急，即使太急的力度离目标更近',()=>{
 const {s,ctx,store,hits,records}=play([.30,.70,.91]);
 assert.deepEqual(Array.from(s.strikes,x=>x.q),['轻了','清亮','太急了']);
 assert.match(ctx.result.got[0],/清亮/);assert.match(ctx.info,/清亮/);
 assert.equal(store.bell_total,7);assert.equal(records.length,3);assert.equal(hits.length,4);
});
test('浑厚优于清亮与太急',()=>{
 const {ctx}=play([.70,.72,.91]);assert.match(ctx.result.got[0],/浑厚/);
});
test('同为低档时沿用力度离原目标最近作为次序',()=>{
 const {ctx}=play([.10,.39,.91]);assert.match(ctx.result.got[0],/太急了/);
});

test('结算显示每次释放位置、金区及轻重关系',()=>{const {ctx}=play([.30,.81,.95]);const text=ctx.result.got.join(' ');assert.match(text,/30%/);assert.match(text,/81%/);assert.match(text,/95%/);assert.match(text,/72%.*90%/);assert.match(text,/偏轻/);assert.match(text,/正好/);assert.match(text,/过重/)});

test('金区边缘的显示与真实判定一致',()=>{const {ctx}=play([.719,.72,.901]);const text=ctx.result.got.join(' ');assert.match(text,/71\.9%（偏轻）/);assert.match(text,/72%（正好）/);assert.match(text,/90\.1%（过重）/)});
