// 自由木鱼的真实敲击与持久化；不依赖唱诵拍点。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/muyu.js'),'utf8');
function boot(seed=new Map()){
 const values=seed,events={},effects={sounds:0,bonks:0,judges:[],tasks:[],pauses:0,info:''},state={date:'2026-11-15',failRead:false,failWrite:false,blocked:false};
 const Store={read(k){if(state.failRead)return{ok:false};return values.has(k)?{ok:true,found:true,value:structuredClone(values.get(k))}:{ok:true,found:false}},get(k,d){return values.has(k)?structuredClone(values.get(k)):d},set(k,v){if(state.failWrite)return false;values.set(k,structuredClone(v));return true}};
 const c={console,Store,addEventListener:(name,fn)=>events[name]=fn,Phaser:{Scene:class{}},Sfx:{tok(){effects.sounds++},pauseMusicRecording(){effects.pauses++}},Tasks:{today:()=>state.date,hit:id=>effects.tasks.push(id)},Game:{ui:{blocked:()=>state.blocked,mgBtns(){},mgInfo:t=>effects.info=t}}};c.window=c;vm.createContext(c);vm.runInContext(source+'\nthis.Scene=MuyuScene;',c);
 c.Prayer={record:()=>({ok:true})};
 const scene=new c.Scene();Object.assign(scene,{prayer:{subject:1,draw(){},close(){},tell(){}},running:false,sub:{innerHTML:''},bonk(){effects.bonks++},judge:t=>effects.judges.push(t)});
 return{c,scene,state,values,effects,events,refresh(){scene.refreshCounts?.()},counts(){return values.get('muyu_counts')}};
}
test('一次自由敲击保存今日和累计，保留旧成绩且不暂停背景',()=>{
 const b=boot(new Map([['muyu_best',87],['inv',{herbs:{mint:3}}]]));b.scene.strike();
 assert.deepEqual(b.counts(),{v:1,date:'2026-11-15',today:1,total:1});assert.equal(b.values.get('muyu_best'),87);assert.deepEqual(b.values.get('inv'),{herbs:{mint:3}});
 assert.equal(b.effects.sounds,1);assert.equal(b.effects.bonks,1);assert.deepEqual(b.effects.judges,['轻轻一敲']);assert.equal(b.effects.pauses,0);assert.match(b.effects.info,/今日敲击 1 次.*累计.*1 次/);
});
test('重新加载保留次数，不凭旧成绩推算敲击',()=>{
 const b=boot(new Map([['muyu_best',99]]));b.scene.strike();b.scene.strike();const next=boot(b.values);next.scene.strike();assert.equal(next.counts()?.total,3);assert.equal(next.counts()?.today,3);assert.equal(next.values.get('muyu_best'),99);
});
test('十次阈值保留，第十次自由敲击才达成今日任务',()=>{
 const b=boot();for(let i=0;i<9;i++)b.scene.strike();assert.deepEqual(b.effects.tasks,[]);b.scene.strike();assert.equal(b.counts()?.today,10);assert.deepEqual(b.effects.tasks,['muyu']);
});
test('跨日只清零今日计数，累计保留',()=>{
 const b=boot();for(let i=0;i<9;i++)b.scene.strike();b.state.date='2026-11-16';b.refresh();assert.match(b.effects.info,/今日敲击 0 次.*累计.*9 次/);b.scene.strike();assert.deepEqual(b.counts(),{v:1,date:'2026-11-16',today:1,total:10});assert.deepEqual(b.effects.tasks,[]);
});
test('写入失败保留实际敲击，恢复后合并一次',()=>{
 const b=boot();b.state.failWrite=true;b.scene.strike();b.scene.strike();assert.equal(b.counts(),undefined);assert.match(b.effects.info,/今日敲击 2 次.*待保存/);b.state.failWrite=false;b.refresh();b.refresh();assert.equal(b.counts()?.total,2);assert.equal(b.counts()?.today,2);
});
test('不可读期间保留旧记录，恢复后合并本次增量',()=>{
 const b=boot(new Map([['muyu_counts',{v:1,date:'2026-11-15',today:4,total:40}]]));b.state.failRead=true;b.scene.strike();assert.equal(b.counts().total,40);assert.match(b.effects.info,/暂不可读/);b.state.failRead=false;b.refresh();assert.equal(b.counts()?.total,41);assert.equal(b.counts()?.today,5);
});
test('跨日未保存的敲击加入累计，仅新日敲击加入今日',()=>{
 const b=boot();b.state.failWrite=true;b.scene.strike();b.scene.strike();b.state.date='2026-11-16';b.scene.strike();b.state.failWrite=false;b.refresh();assert.deepEqual(b.counts(),{v:1,date:'2026-11-16',today:1,total:3});
});
test('损坏或未来日期记录不被覆盖，仍有木鱼反馈',()=>{
 for(const old of [null,[],{v:1,date:'2026-11-15',today:-1,total:9},{v:1,date:'2026-11-16',today:3,total:12}]){const b=boot(new Map([['muyu_counts',old]]));b.scene.strike();assert.deepEqual(b.counts(),old);assert.equal(b.effects.sounds,1);assert.match(b.effects.info,/待保存|暂不可读/)}
});
test('恢复时合并最新存档，保留其他页面已增加的次数',()=>{
 const b=boot();b.state.failWrite=true;b.scene.strike();b.values.set('muyu_counts',{v:1,date:'2026-11-15',today:7,total:20});b.state.failWrite=false;b.refresh();assert.equal(b.counts()?.today,8);assert.equal(b.counts()?.total,21);
});
test('界面遮挡或场景结束时不产生敲击和写入',()=>{
 const b=boot();b.state.blocked=true;b.scene.strike();assert.equal(b.effects.sounds,0);assert.equal(b.counts(),undefined);b.state.blocked=false;b.scene._closed=true;b.scene.strike();assert.equal(b.counts(),undefined);
});

test('离场仍未保存的敲击在页面隐藏前恢复写入，且不重复',()=>{
 const b=boot();b.state.failWrite=true;b.scene.strike();b.scene.strike();b.scene._closed=true;b.state.failWrite=false;b.events.pagehide?.();b.events.pagehide?.();assert.equal(b.counts()?.total,2);assert.equal(b.counts()?.today,2);
});
test('页面隐藏时仍不可读或不可写，不覆盖旧记录',()=>{
 for(const kind of ['failRead','failWrite']){const b=boot(new Map([['muyu_counts',{v:1,date:'2026-11-15',today:3,total:12}]]));b.state[kind]=true;b.scene.strike();b.events.pagehide?.();assert.deepEqual(b.counts(),{v:1,date:'2026-11-15',today:3,total:12})}
});
test('真实敲满十次即触发每日事务，不等计数恢复才越过午夜',()=>{
 const b=boot();b.state.failWrite=true;for(let i=0;i<10;i++)b.scene.strike();assert.deepEqual(b.effects.tasks,['muyu']);b.state.date='2026-11-16';b.state.failWrite=false;b.events.pagehide?.();assert.equal(b.counts()?.total,10);assert.equal(b.counts()?.today,0);assert.deepEqual(b.effects.tasks,['muyu']);
});
