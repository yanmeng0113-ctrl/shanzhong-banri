const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function boot(fetchImpl){
 const ui={info:'',buttons:[]},timers=new Map(),rendered=[],paper={classList:{},replaceChildren(){this.cleared=true},remove(){this.removed=true}};let nextTimer=0;
 const c={Phaser:{Scene:class{}},AbortController,Promise,fetch:fetchImpl,console,window:{},setTimeout(fn){const id=++nextTimer;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id),
  document:{createElement:()=>paper,getElementById:()=>({appendChild(){}})},Sfx:{ambient(){},stopAmbient(){},music(){}},Game:{ui:{mgInfo:s=>ui.info=s,mgBtns:b=>ui.buttons=b,mgOpen(t,s,b){ui.info=s;ui.buttons=b}}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/copy.js'),'utf8')+'\nglobalThis.Copy=CopyScene',c);
 const scene=new c.Copy();Object.assign(scene,{add:{image:()=>({setOrigin(){}})},fit(){},scale:{on(){},off(){}},events:{once(){}},cameras:{main:{fadeIn(){}}},loadLine(){rendered.push(this.data)}});
 return {scene,c,ui,timers,rendered,paper};
}
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
const payload={source:'测试来源',lines:[{text:'测试句'}]},response=data=>({ok:true,json:async()=>data});
test('抄经内容未返回时明确显示加载，不提供无效操作',()=>{
 const b=boot(()=>new Promise(()=>{}));b.scene.create();assert.match(b.ui.info,/加载/);assert.equal(b.ui.buttons.length,0);
});
test('抄经请求失败后提示重试，恢复后使用真实按钮重新读取内容',async()=>{
 let attempts=0;const b=boot(()=>++attempts===1?Promise.reject(Error('offline')):Promise.resolve(response(payload)));b.scene.create();await settle();
 assert.match(b.ui.info,/未能加载.*重试/);assert(b.ui.buttons.some(x=>x.id==='retry'));assert.equal(b.rendered.length,0);
 b.c.Game.ui.onMgBtn('retry');await settle();assert.equal(attempts,2);assert.equal(b.rendered[0],payload);
});
test('HTTP失败不能把响应体当成可抄写内容',async()=>{
 const b=boot(async()=>({ok:false,status:503,json:async()=>payload}));b.scene.create();await settle();assert.equal(b.rendered.length,0);assert(b.ui.buttons.some(x=>x.id==='retry'));
});
test('抄经空内容或错误结构显示恢复提示',async()=>{
 for(const data of [{lines:[]},{lines:[{}]},{lines:[{text:''}]},null]){const b=boot(async()=>response(data));b.scene.create();await settle();assert.equal(b.rendered.length,0);assert.match(b.ui.info,/未能加载/)}
});
test('JSON拒绝被处理，重试按钮仍可用',async()=>{
 const b=boot(async()=>({ok:true,json:async()=>{throw Error('bad json')}}));b.scene.create();await settle();assert(b.ui.buttons.some(x=>x.id==='retry'));assert.equal(b.rendered.length,0);
});
test('响应体超时后迟到的数据不能替换失败提示',async()=>{
 let release,signal;const b=boot(async(u,o)=>{signal=o.signal;return {ok:true,json:()=>new Promise(r=>release=r)}});b.scene.create();await settle();[...b.timers.values()][0]();await settle();assert(signal.aborted);assert.match(b.ui.info,/未能加载/);
 release(payload);await settle();assert.equal(b.rendered.length,0);assert.match(b.ui.info,/未能加载/);
});
test('退出会取消读取，迟到的响应不改其他场景界面',async()=>{
 let release,signal;const b=boot((u,o)=>{signal=o.signal;return new Promise(r=>release=r)});b.scene.create();b.scene.cleanup();b.ui.info='其他场景';release(response(payload));await settle();assert(signal.aborted);assert.equal(b.ui.info,'其他场景');assert.equal(b.rendered.length,0);assert(b.paper.removed);
});
test('再次加载只采用最新请求，旧响应不能回填',async()=>{
 const pending=[],b=boot(()=>new Promise(r=>pending.push(r)));b.scene.create();const newer=b.scene.loadData();pending[1](response(payload));await newer;pending[0](response({lines:[{text:'旧内容'}]}));await settle();assert.equal(b.rendered.length,1);assert.equal(b.rendered[0],payload);
});
