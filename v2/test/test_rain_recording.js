const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/audio.js'),'utf8');
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}}
function boot(storedMute=false){
 const nodes=[],requests=[],timers=new Map(),events={};let timerId=0;
 const param=()=>({value:0,setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}});
 const node=kind=>{const n={kind,links:[],gain:param(),frequency:param(),Q:param(),connect(x){this.links.push(x);return x},disconnect(){this.disconnected=true},start(){this.started=true},stop(){this.stopped=true}};nodes.push(n);return n};
 class Context{constructor(){this.sampleRate=100;this.currentTime=0;this.state='running';this.destination={name:'destination'}}createGain(){return node('gain')}createBufferSource(){return node('bufferSource')}createOscillator(){return node('oscillator')}createBiquadFilter(){return node('filter')}createBuffer(c,n){return{getChannelData:()=>new Float32Array(n)}}decodeAudioData(data){return Promise.resolve({decoded:data})}resume(){this.state='running'}suspend(){this.state='suspended'}}
 const context={console,Math,Float32Array,AbortController,AudioContext:Context,Store:{get:k=>k==='mute'?storedMute:false,set(){}},Game:{started:true},document:{dispatchEvent(){},addEventListener:(name,fn)=>events[name]=fn},CustomEvent:class{},setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id},clearTimeout(id){timers.delete(id)},setInterval(){return ++timerId},clearInterval(){},fetch(url,options){const d=deferred();requests.push({url,options,...d});return d.promise}};context.window=context;vm.createContext(context);vm.runInContext(source,context);
 return{A:context.Sfx,nodes,requests,timers,events,document:context.document,timeout(){for(const [id,t] of timers)if(t.ms===10000){timers.delete(id);t.fn();return}throw Error('missing rain timeout')},async flush(){for(let i=0;i<12;i++)await Promise.resolve()},ok(r){r.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(8))})}};
}
test('等待第3段录音时不混合成雨，就绪后静音仍生效',async()=>{
 const b=boot();b.A.unlock();b.A.setMuted(true);b.A.ambient('rain');
 const live=()=>b.nodes.filter(n=>n.kind==='bufferSource'&&n.started&&!n.stopped);
 const waiting=live();assert.equal(b.A.rainStatus.mode,'loading');assert.equal(waiting.length,0,'等待时不能用合成雨冒充选定录音');assert.equal(b.A.out().gain.value,0);
 b.ok(b.requests[0]);await b.flush();assert(waiting.every(n=>n.stopped),'录音就绪后旧合成雨应停止');assert.equal(live().length,1);assert.equal(b.A.rainStatus.mode,'recorded');assert.equal(b.A.out().gain.value,0);
});
test('解锁和进入竹林前不加载；成功录音按需循环并接入静音总线',async()=>{
 const b=boot();b.A.ambient('rain');assert.equal(b.requests.length,0);b.A.unlock();assert.equal(b.requests.length,0);b.A.ambient('rain');assert.equal(b.requests.length,1);assert.equal(b.requests[0].url,'audio/ambient/rain-loop.mp3');b.ok(b.requests[0]);await b.flush();
 assert.equal(b.A.rainStatus.mode,'recorded');const s=b.nodes.find(n=>n.kind==='bufferSource'&&n.loop&&n.buffer?.decoded);assert(s&&s.started);const g=s.links[0];assert(g.links.includes(b.A.out()));b.A.setMuted(true);assert.equal(b.A.out().gain.value,0);b.A.setMuted(false);assert.equal(b.A.out().gain.value,1);
 b.A.stopAmbient();assert(s.stopped);assert.equal(b.A.rainStatus,null);
});
test('失败明确报错且不播放替代音，重新请求可以恢复',async()=>{
 const b=boot();b.A.unlock();b.A.ambient('rain');b.requests[0].resolve({ok:false,status:404});await b.flush();assert.equal(b.A.rainStatus.mode,'error');assert.equal(b.nodes.filter(n=>n.started&&!n.stopped).length,0);assert.equal(b.A.ambKind,'rain');b.A.ambient('rain');assert.equal(b.requests.length,2);b.ok(b.requests[1]);await b.flush();assert.equal(b.A.rainStatus.mode,'recorded');
});
test('超时报错，迟到响应不能在离开后复活',async()=>{
 const b=boot();b.A.unlock();b.A.ambient('rain');const old=b.requests[0];b.timeout();assert(old.options.signal.aborted);assert.equal(b.A.rainStatus.mode,'error');b.ok(old);await b.flush();assert.equal(b.A.rainStatus.mode,'error');
 b.A.stopAmbient();b.A.ambient('rain');const next=b.requests[1];b.A.stopAmbient();assert(next.options.signal.aborted);b.ok(next);await b.flush();assert.equal(b.A.ambKind,null);assert.equal(b.A.rainStatus,null);assert.equal(b.nodes.filter(n=>n.kind==='bufferSource'&&n.buffer?.decoded&&n.started).length,0);
});
test('切场后旧请求不得覆盖新雨声，重进不叠音',async()=>{
 const b=boot();b.A.unlock();b.A.ambient('rain');const first=b.requests[0];b.A.ambient('rain');const second=b.requests[1];b.ok(first);await b.flush();assert.equal(b.A.rainStatus.mode,'loading');b.ok(second);await b.flush();const s=b.nodes.find(n=>n.kind==='bufferSource'&&n.buffer?.decoded&&n.started);assert(s);b.A.ambient('forest');assert(s.stopped);assert.equal(b.A.ambKind,'forest');assert.equal(b.A.rainStatus,null);
});
test('解码失败明确报错且下次进入仍可重试',async()=>{
 const b=boot();b.A.unlock();b.A.ctx().decodeAudioData=()=>Promise.reject(Error('bad audio'));b.A.ambient('rain');b.ok(b.requests[0]);await b.flush();assert.equal(b.A.rainStatus.mode,'error');b.A.ambient('rain');assert.equal(b.requests.length,2);
});
test('解码等待期间退出或静音，迟到结果不会绕过总线或重新播放',async()=>{
 const b=boot();b.A.unlock();const decode=deferred();b.A.ctx().decodeAudioData=()=>decode.promise;b.A.ambient('rain');b.ok(b.requests[0]);await b.flush();b.A.suspend();decode.resolve({decoded:true});await b.flush();assert.equal(b.A.rainStatus,null);assert.equal(b.A.ctx().state,'suspended');assert.equal(b.nodes.filter(n=>n.kind==='bufferSource'&&n.buffer?.decoded&&n.started).length,0);
 const c=boot();c.A.unlock();c.A.ambient('rain');c.A.setMuted(true);c.ok(c.requests[0]);await c.flush();const s=c.nodes.find(n=>n.kind==='bufferSource'&&n.buffer?.decoded);assert(s.links[0].links.includes(c.A.out()));assert.equal(c.A.out().gain.value,0);c.A.setMuted(false);assert.equal(c.A.out().gain.value,1);
});
test('再次解锁会恢复被中断的音频上下文',()=>{
 const b=boot();b.A.unlock();b.A.ctx().state='interrupted';b.A.unlock();assert.equal(b.A.ctx().state,'running');
});
test('用户取消静音会恢复暂停上下文，雨声不会只改变音量',()=>{
 const b=boot();b.A.unlock();b.A.setMuted(true);b.A.ctx().state='suspended';b.A.setMuted(false);assert.equal(b.A.ctx().state,'running');assert.equal(b.A.muted,false);
});
test('恢复被拒绝时保留错误状态且无未处理拒绝，可在后续重试',async()=>{
 const b=boot();b.A.unlock();b.A.ctx().state='interrupted';b.A.ctx().resume=()=>Promise.reject(Object.assign(Error('gesture'),{name:'NotAllowedError'}));assert.equal(await b.A.resumeContext(),false);assert.equal(b.A.contextError.name,'NotAllowedError');
 b.A.ctx().resume=()=>{b.A.ctx().state='running';return Promise.resolve()};assert.equal(await b.A.resumeContext(),true);assert.equal(b.A.contextError,null);
});
test('保存的静音不会被普通真实输入或恢复逻辑擅自清除',()=>{
 const b=boot(true);b.A.unlock();assert.equal(b.A.muted,true);assert.equal(b.A.out().gain.value,0);b.A.ctx().state='interrupted';b.events.pointerdown({isTrusted:true});assert.equal(b.A.muted,true);assert.equal(b.A.ctx().state,'interrupted');
});
test('仅真实输入恢复已开启的声音，合成事件不能解锁',()=>{
 const b=boot();b.A.unlock();b.A.ctx().state='interrupted';b.events.pointerdown({isTrusted:false});assert.equal(b.A.ctx().state,'interrupted');b.events.pointerdown({isTrusted:true});assert.equal(b.A.ctx().state,'running');assert.equal(b.A.muted,false);
});

test('有静音存档时在恢复音频时钟前将总增益置零',()=>{
 const b=boot(true);b.A.unlock();const ac=b.A.ctx(),gain=b.A.out().gain;
 ac.state='suspended';gain.value=1;let firstGain;
 ac.resume=()=>{firstGain=gain.value;ac.state='running'};
 b.A.unlock();assert.equal(firstGain,0);assert.equal(b.A.muted,true);
});
test('触摸抬起可恢复中断的音频，隐藏页面、模拟触摸及静音不触发恢复',()=>{
 const b=boot();b.A.unlock();const ac=b.A.ctx();ac.state='interrupted';
 b.document.hidden=true;b.events.touchend({isTrusted:true});assert.equal(ac.state,'interrupted');b.document.hidden=false;
 b.events.touchend({isTrusted:false});assert.equal(ac.state,'interrupted');
 b.A.setMuted(true);b.events.touchend({isTrusted:true});assert.equal(ac.state,'interrupted');
 b.A.setMuted(false);ac.state='interrupted';b.events.touchend({isTrusted:true});assert.equal(ac.state,'running');
});
