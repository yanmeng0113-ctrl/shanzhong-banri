// Shared lifetime copy counts and honest daily journal data; real storage adapters run in VM.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));
function boot(seed={},legacy=false){
 const data=structuredClone(seed),blocked=new Set(),failWrites=new Set(),readbackFail=new Set();let day='2026-11-17';
 const Store={P:{get:k=>k==='date'?day:null,has:k=>k==='date'},localDate:()=>day,
  read(k){if(blocked.has(k))return {ok:false};if(readbackFail.has(k)){readbackFail.delete(k);return {ok:false}}return k in data?{ok:true,found:true,value:structuredClone(data[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},set(k,v){if(failWrites.has(k))return legacy?undefined:false;data[k]=structuredClone(v);return legacy?undefined:true}};
 const infos=[],results=[],listeners={},c={window:{addEventListener:(k,f)=>listeners[k]=f},Store,Math,Phaser:{Scene:class{}},Sfx:{task(){},chime(){}},
  Game:{renderTasks(){},ui:{mgInfo:v=>infos.push(v),mgBtns(){},result:v=>results.push(v),toast(){}}}};
 vm.createContext(c);function reload(){vm.runInContext(source('tasks'),c);Object.assign(c,{Tasks:c.window.Tasks,Journal:c.window.Journal,Sit:c.window.Sit});return c.window.CopyBook}reload();
 vm.runInContext(source('copy')+'\nglobalThis.Copy=CopyScene;',c);vm.runInContext(source('qin')+'\nglobalThis.Qin=QinScene;',c);
 return {data,blocked,failWrites,readbackFail,Store,c,infos,results,listeners,reload,day:d=>day=d,book:()=>c.window.CopyBook};
}
test('legacy lifetime keys sum without inventing daily events and reload preserves both keys',()=>{
 const b=boot({copied:20,qin_copied:8}),s=b.book().snapshot();assert.equal(s.total,28);assert.equal(s.today,0);assert.deepEqual(plain(s.totalBySource),{copy:20,qin:8});
 b.book().record('观自在菩萨','copy');b.book().record('道可道','qin');assert.equal(b.book().snapshot().total,30);assert.equal(b.book().snapshot().today,2);
 assert.equal(b.data.copied,21);assert.equal(b.data.qin_copied,9);assert.equal(b.reload().snapshot().total,30);assert.equal(b.book().snapshot().today,2);
 b.day('2026-11-18');assert.equal(b.book().snapshot().today,0);assert.equal(b.book().snapshot().total,30);
});
test('write failure retains per-key delta and journal once, then recovers against newer stored counts',()=>{
 const b=boot({copied:4,qin_copied:6});b.failWrites.add('copied');b.failWrites.add('journal_today');
 b.book().record('甲','copy');b.book().record('乙','copy');b.book().record('丙','qin');assert.equal(b.book().snapshot().total,13);assert.equal(b.book().snapshot().today,3);
 b.data.copied=5;b.failWrites.clear();for(let n=0;n<3;n++)assert.equal(b.book().snapshot().total,14);
 assert.equal(b.data.copied,7);assert.equal(b.reload().snapshot().total,14);assert.equal(b.book().snapshot().today,3);
});
test('unreadable or malformed lifetime counts are never overwritten with a default',()=>{
 for(const value of ['bad',-1,1.5,{},null]){const b=boot({copied:value,qin_copied:3});b.book().record('甲','copy');assert.deepEqual(b.data.copied,value);assert.equal(b.book().snapshot().verified,false)}
 const b=boot({copied:10,qin_copied:3});b.blocked.add('copied');b.book().record('甲','copy');assert.equal(b.data.copied,10);assert.equal(b.book().snapshot().verified,false);
 b.blocked.clear();assert.equal(b.book().snapshot().total,14);assert.equal(b.data.copied,11);assert.equal(b.book().snapshot().today,1);
});
test('successful writes with failed legacy readback are not counted again on recovery',()=>{
 const b=boot({copied:2,qin_copied:3},true),original=b.Store.set.bind(b.Store);let once=true;
 b.Store.set=(k,v)=>{const r=original(k,v);if(k==='copied'&&once){once=false;b.readbackFail.add(k)}return r};
 b.book().record('甲','copy');assert.equal(b.book().snapshot().total,6);assert.equal(b.data.copied,3);assert.equal(b.reload().snapshot().total,6);
});
test('explicit failure must not mistake another page same count for its own saved delta',()=>{
 const b=boot({copied:2});b.failWrites.add('copied');b.book().record('甲','copy');b.data.copied=3;assert.equal(b.book().snapshot().total,4);
 b.failWrites.clear();b.listeners.pagehide();assert.equal(b.reload().snapshot().total,4);
});
test('journal failure is reported separately from the already persisted lifetime count',()=>{
 const b=boot();b.failWrites.add('journal_today');const s=b.book().record('甲','copy');assert.equal(s.total,1);assert.equal(s.today,1);assert.equal(s.pending,true);assert.equal(b.data.copied,1);
 b.failWrites.clear();assert.equal(b.book().snapshot().pending,false);assert.equal(b.reload().snapshot().today,1);assert.equal(b.book().snapshot().total,1);
});
test('actual Store parse failure preserves damaged bytes until restored and pagehide flushes once',()=>{
 const raw=new Map([['yq2t_copied','{'],['yq2t_qin_copied','3']]),listeners={},c={location:{search:'?dev&date=2026-11-17'},window:{addEventListener:(k,f)=>listeners[k]=f},
  localStorage:{getItem:k=>raw.has(k)?raw.get(k):null,setItem:(k,v)=>raw.set(k,v)},URLSearchParams,Intl,Date,Math,Game:{renderTasks(){}}};
 vm.createContext(c);vm.runInContext(source('store'),c);c.Store=c.window.Store;vm.runInContext(source('tasks'),c);c.window.CopyBook.record('甲','copy');
 assert.equal(raw.get('yq2t_copied'),'{');assert.equal(c.window.CopyBook.snapshot().verified,false);
 raw.set('yq2t_copied','10');listeners.pagehide();listeners.pagehide();assert.equal(raw.get('yq2t_copied'),'11');assert.equal(c.window.CopyBook.snapshot().total,14);assert.equal(c.window.CopyBook.snapshot().today,1);
});
test('Copy and Qin finish once per loaded line and show the same combined lifetime total',()=>{
 const b=boot({copied:2,qin_copied:3});b.data.daily={date:'2026-11-17',ids:['copy','qin','fish'],done:{}};
 const paper={classList:{add(){},remove(){}},querySelectorAll:()=>[],querySelector:()=>({classList:{add(){}}})};
 for(const [Cls,src] of [[b.c.Copy,'copy'],[b.c.Qin,'qin']]){
  const scene=new Cls();Object.assign(scene,{paper,data:{source:'测试',lines:[{text:'甲'}]},onFinish(){}});
  scene.loadLine(0);scene.finish();scene.finish();assert.equal(b.book().snapshot().today,src==='copy'?1:2);
  assert.match(b.infos.at(-1),new RegExp('累计抄了 '+(src==='copy'?6:7)+' 句'));
 }
 assert.equal(b.book().snapshot().total,7);assert.equal(b.results.length,2);assert.equal(b.data.daily.done.copy,true);assert.equal(b.data.daily.done.qin,true);
 // A fresh entry does not count until the new line is completed, even when it is the same text.
 const again=new b.c.Copy();Object.assign(again,{paper,data:{source:'测试',lines:[{text:'甲'}]},onFinish(){}});again.loadLine(0);assert.equal(b.book().snapshot().total,7);again.finish();assert.equal(b.book().snapshot().total,8);
});
test('summary names all three sitting sources and reports unmatched history without rewriting it',()=>{
 for(const [total,by,delta] of [[140,{zen:10,rain:20,jingshi:30},80],[40,{zen:10,rain:20,jingshi:30},-20]]){
  const b=boot({sit_total:total,sit_by:by}),s=b.c.Sit.summary();assert.deepEqual(plain(s.by),by);assert.equal(s.total,total);assert.equal(s.knownTotal,60);assert.equal(s.delta,delta);assert.equal(s.unassigned,Math.max(0,delta));assert.equal(s.excess,Math.max(0,-delta));
  assert.deepEqual(b.data,{sit_total:total,sit_by:by});
 }
});
test('Qin hides unavailable chant and keeps the ready manifest path',()=>{
 const b=boot(),q=new b.c.Qin();for(const m of [null,{pending:true},{pending:false},{ready:true,pending:true}]){q.chantM=m;assert.equal(q.btns().some(x=>x.id==='yunqiang'),false)}
 q.chantM={ready:true,pending:false};assert.equal(q.btns().some(x=>x.id==='yunqiang'),true);
 assert.doesNotMatch(source('qin'),/之后补上|待接入/);
});
test('Zen identifies placeholder material as generated rhythm practice without dropping scripture selection',()=>{
 const b=boot();vm.runInContext(source('zen')+'\nglobalThis.Zen=ZenScene;',b.c);const z=new b.c.Zen();Object.assign(z,{lesson:'morning',sutra:'xinjing',man:{placeholder:true},_chantLoadState:'ready'});
 assert.match(z.readyInfo(),/程序合成.*节奏练习.*非真人唱诵/);assert(z.readyBtns().some(x=>x.id==='sutra'));
});
