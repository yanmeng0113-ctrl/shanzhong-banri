const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
function setup(total){
 const messages=[],reads=[];
 const c={window:{},Store:{P:new Map(),localDate:()=> '2026-11-27',read:k=>{reads.push(k);return k==='sit_total'?{ok:true,found:true,value:total}:{ok:true,found:false}},set:()=>true},
  Game:{ui:{mgInfo:text=>messages.push(text)}}};
 vm.createContext(c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/tasks.js'),'utf8'),c);
 c.Sit=c.window.Sit;
 return {Sit:c.Sit,messages,reads,setTotal:n=>{total=n}};
}
test('打坐 HUD 在显示的秒数或累计变化时更新，保留旧档小数累计的显示边界',()=>{
 const {Sit,messages,reads,setTotal}=setup(10.25),scene={elapsed:0,saved:0};
 Sit.beginSession(scene);
 const tick=elapsed=>{scene.elapsed=elapsed;Sit.updateHud(scene,elapsed,'静坐中 ')};
 tick(0);tick(.1);tick(.2);tick(.25);tick(.3);tick(.49);tick(.5);
 assert.deepEqual(messages,['静坐中 00:00 · 累计 10 秒','静坐中 00:00 · 累计 11 秒','静坐中 00:01 · 累计 11 秒']);
 assert.equal(reads.filter(k=>k==='sit_total').length,2);
 setTotal(20);
 tick(.9);tick(1.5);tick(1.7);
 assert.equal(messages.at(-1),'静坐中 00:02 · 累计 22 秒');
 assert.equal(reads.filter(k=>k==='sit_total').length,3);
});
test('听雨倒计时保留四舍五入，音频变化立即更新，新一轮重置 HUD 快照',()=>{
 const {Sit,messages,reads}=setup(0),scene={elapsed:0,saved:0};
 Sit.beginSession(scene);
 const tick=(elapsed,note)=>{scene.elapsed=elapsed;Sit.updateHud(scene,300-elapsed,'静坐中 · 还剩 ','',note)};
 tick(.05,' · 雨声正在载入');tick(.1,' · 雨声正在载入');tick(.2,' · 雨声未能载入，请重试');tick(.5,'');
 assert.deepEqual(messages,['静坐中 · 还剩 05:00 · 累计 0 秒 · 雨声正在载入','静坐中 · 还剩 05:00 · 累计 0 秒 · 雨声未能载入，请重试','静坐中 · 还剩 05:00 · 累计 1 秒']);
 assert.equal(reads.filter(k=>k==='sit_total').length,1);
 Sit.beginSession(scene);tick(.51,'');
 assert.equal(messages.at(-1),'静坐中 · 还剩 04:59 · 累计 1 秒');
});
