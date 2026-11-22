'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'),path=require('node:path');
const file=n=>fs.readFileSync(path.join(__dirname,'../js',n+'.js'),'utf8');
function boot(data=new Map(),query='', fail=()=>false){
 const localStorage={get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,
 setItem(k,v){if(fail(k))throw Error('full');data.set(k,v)},removeItem(k){data.delete(k)}};
 const ctx=vm.createContext({localStorage,location:{search:query},URLSearchParams,TextEncoder,TextDecoder,atob,btoa,crypto:require('node:crypto').webcrypto,
 MAPS:{foot:{w:320,h:400}},window:{}});
 vm.runInContext(file('store')+'\nglobalThis.Store=window.Store;\n'+file('save'),ctx);
 return {Store:ctx.window.Store,save:ctx.window.GameSave,data};
}
const date='2026-11-22';
const good={nick:'山中客',login_dates:[date],last_pos:{map:'foot',x:80,y:90,face:'up'},
 muyu_counts:{v:1,date,today:1,total:9}, prayer_v1:{v:1,seq:1,people:[{id:1,name:'家人',relation:'family',hits:1,candles:0,papers:0}],daily:{date,pine:0,cloud:0}}};
test('存档串保留中文、位置与祈福进度，可在新命名空间导入',()=>{
 const a=boot();assert.deepEqual(JSON.parse(JSON.stringify(a.save.decode(a.save.encode(good)))),good);
 a.Store.importSnapshot(good);assert.equal(a.Store.get('nick',''), '');
 const b=boot(a.data);assert.equal(b.Store.get('nick',''),'山中客');assert.equal(b.Store.get('muyu_counts').total,9);
});
test('半坏存档、非法日期、未知坐标和错误计数不会被接受',()=>{
 const a=boot();for(const change of [
  {login_dates:[]},{login_dates:['2026-02-30']},{last_pos:{map:'foot',x:721,y:10,face:'up'}},{muyu_counts:{v:1,date,today:10,total:9}}
 ])assert.throws(()=>a.save.encode({...good,...change}));
 assert.throws(()=>a.save.decode('YQ2.1.bad'));
});
test('写入空间不够时保留原活动档，清除未切换的临时档',()=>{
 const a=boot(new Map());a.Store.set('nick','旧山客');const b=boot(a.data,'',k=>k.endsWith('_last_pos'));
 assert.throws(()=>b.Store.importSnapshot(good),/原记录未动/);
 const c=boot(a.data);assert.equal(c.Store.get('nick'),'旧山客');assert(![...a.data.keys()].some(k=>k.includes('slot-')));
});
test('上一份可恢复，测试档不能带走生产档，也不覆盖它',()=>{
 const a=boot();a.Store.set('nick','旧山客');a.Store.importSnapshot(good);
 const b=boot(a.data);assert.equal(b.Store.get('nick'),'山中客');b.Store.restoreSnapshot();
 assert.equal(boot(a.data).Store.get('nick'),'旧山客');
 assert.equal(boot(a.data,'?dev&days=2').Store.get('nick',''),'');
 assert.throws(()=>b.Store.importSnapshot(good),/刷新/);
});

