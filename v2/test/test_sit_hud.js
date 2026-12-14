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
test('打坐 HUD 在显示的秒数或累计变化时更新，旧档小数累计不提前跨越整秒',()=>{
 const {Sit,messages,reads,setTotal}=setup(10.25),scene={elapsed:0,saved:0};
 Sit.beginSession(scene);
 const tick=elapsed=>{scene.elapsed=elapsed;Sit.updateHud(scene,elapsed,'静坐中 ')};
 tick(0);tick(.1);tick(.2);tick(.25);tick(.3);tick(.49);tick(.5);tick(.75);tick(1);
 assert.deepEqual(messages,['静坐中 00:00 · 累计 10 秒','静坐中 00:00 · 累计 11 秒','静坐中 00:01 · 累计 11 秒']);
 assert.equal(reads.filter(k=>k==='sit_total').length,2);
 setTotal(20);
 tick(1.1);tick(1.5);tick(1.7);tick(2);
 assert.equal(messages.at(-1),'静坐中 00:02 · 累计 22 秒');
 assert.equal(reads.filter(k=>k==='sit_total').length,3);
});
test('听雨倒计时向上取整，音频变化立即更新，新一轮重置 HUD 快照',()=>{
 const {Sit,messages,reads}=setup(0),scene={elapsed:0,saved:0,target:300};
 Sit.beginSession(scene);
 const tick=(elapsed,note)=>{scene.elapsed=elapsed;Sit.updateHud(scene,300-elapsed,'静坐中 · 还剩 ','',note)};
 tick(.05,' · 雨声正在载入');tick(.1,' · 雨声正在载入');tick(.2,' · 雨声未能载入，请重试');tick(.5,'');
 assert.deepEqual(messages,['静坐中 · 还剩 05:00 · 累计 0 秒 · 雨声正在载入','静坐中 · 还剩 05:00 · 累计 0 秒 · 雨声未能载入，请重试','静坐中 · 还剩 05:00 · 累计 0 秒']);
 assert.equal(reads.filter(k=>k==='sit_total').length,1);
 Sit.beginSession(scene);tick(.51,'');
 assert.equal(messages.at(-1),'静坐中 · 还剩 05:00 · 累计 0 秒');
 assert.equal(messages.length,4);tick(1,'');
 assert.equal(messages.at(-1),'静坐中 · 还剩 04:59 · 累计 1 秒');
});

test('低帧率按前台实秒记账：59.65 秒不提前显示一分钟，暂停恢复与门槛去重',()=>{
 let now=0;const hits=[],writes=[],messages=[],state=new Map();
 const c=vm.createContext({window:{},document:{hidden:false},performance:{now:()=>now},Store:{P:new Map(),localDate:()=> '2026-12-14',
 read:k=>({ok:true,found:state.has(k),value:state.get(k)}),get:(k,d)=>state.get(k)??d,set:(k,v)=>{writes.push(k);state.set(k,v);return true}},
 Game:{ui:{mgInfo:text=>messages.push(text)}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/tasks.js'),'utf8'),c);c.Sit=c.window.Sit;
 const {Sit,Tasks}=c.window;Tasks.hit=id=>hits.push(id);Tasks.trackActivity=()=>{};
 const s={elapsed:0,saved:0,target:0};Sit.beginSession(s);
 const advance=ms=>{now+=ms;Sit.tickSession(s,50,'jingshi');Sit.updateHud(s,s.elapsed,'静坐中 ')};
 for(let i=0;i<596;i++)advance(100);
 advance(50);assert.match(messages.at(-1),/00:59 · 累计 59 秒/);assert.deepEqual(hits,[]);
 c.document.hidden=true;advance(60_000);c.document.hidden=false;now+=10_000;Sit.resetClock(s);
 advance(350);assert.match(messages.at(-1),/01:00 · 累计 1 分 0 秒/);assert.deepEqual(hits,['jingshi']);
 for(let i=0;i<600;i++)advance(100);
 Sit.commitSession(s,'jingshi');Sit.checkMinute(s,'jingshi',true);
 assert.equal(Sit.total(),120);assert.equal(Sit.by().jingshi,120);
 assert.equal(hits.length,1);assert.equal(messages.length,121);assert(writes.filter(k=>k==='sit_total').length<=13);
});
