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

test('导入后旧页面的离开回写、导出和再次导入不会改动保留档',()=>{
 const a=boot(),old={...good.last_pos,x:19};
 a.Store.set('nick','旧山客');a.Store.set('last_pos',old);a.Store.recordLogin();
 const other=boot(a.data);other.Store.importSnapshot(good);
 for(const stale of [a,other]){
  assert.equal(stale.Store.set('last_pos',{...old,x:260}),false);
  assert.equal(stale.Store.recordLogin(),null);
  assert.equal(stale.Store.slotStatus().current,false);
  assert.throws(()=>stale.Store.snapshot(),/刷新/);
  assert.throws(()=>stale.Store.importSnapshot(good),/刷新/);
 }
 const active=boot(a.data);assert.equal(active.Store.snapshot().last_pos.x,good.last_pos.x);
 active.Store.restoreSnapshot();
 assert.equal(boot(a.data).Store.get('last_pos').x,19);
});
test('反复切回同一槽位时只准新会话写入，兼容旧格式指针',()=>{
 const a=boot();a.Store.importSnapshot(good);
 const original=JSON.parse(a.data.get(a.Store.slotKey));
 a.data.set(a.Store.slotKey,JSON.stringify({active:original.active,previous:original.previous}));
 const before=boot(a.data);
 assert.equal(before.Store.set('nick','第一次'),true);
 before.Store.restoreSnapshot();
 boot(a.data).Store.restoreSnapshot();
 assert.equal(before.Store.set('nick','迟到的改动'),false);
 assert.throws(()=>before.Store.restoreSnapshot(),/刷新/);
 const after=boot(a.data);assert.equal(after.Store.get('nick'),'第一次');
 assert.equal(after.Store.set('nick','新会话'),true);
});
test('损坏或误指向测试区的活动指针不能回退后覆盖正式档',()=>{
 for(const value of ['{','null','',JSON.stringify({active:'yq2t_'}),JSON.stringify({active:'yq2_',previous:'yq2_'})]){
  const a=boot();a.Store.set('nick','保留');a.data.set(a.Store.slotKey,value);
  const b=boot(a.data),before=new Map(a.data);
  for(const page of [a,b]){
   assert.equal(page.Store.set('nick','误写'),false);
   assert.throws(()=>page.Store.importSnapshot(good));
   assert.throws(()=>page.Store.snapshot());
  }
  assert.equal(b.Store.read('nick').ok,false);
  assert.deepEqual(a.data,before);
 }
});

test('重复的本地登录日期不会提前解锁，未跨日也不写回原档',()=>{
 const {Store}=boot(),d=Store.localDate();
 Store.set('login_dates',[d,d,d]);
 assert.equal(Store.recordLogin(),1);assert.deepEqual([...Store.get('login_dates')],[d,d,d]);
});

test('导入检查在离开后失效；检查后静默替换文本也不能导入先前的快照',()=>{
 const elements={},imports=[];
 const node=id=>elements[id]??={addEventListener(){},focus(){},value:'',hidden:true,textContent:''};
 const c=vm.createContext({window:{addEventListener(){}},document:{getElementById:node,addEventListener(){}},
  location:{reload(){}},Store:{slotStatus:()=>({current:true}),importSnapshot:o=>imports.push(o.nick)},
  MAPS:{foot:{w:320,h:400}},TextEncoder,TextDecoder,atob,btoa});
 vm.runInContext(file('save'),c);const save=c.window.GameSave;save.init();
 const area=node('saveCode'),preview=node('savePreview'),confirm=node('saveConfirm'),before=save.encode(good);
 area.value=before;preview.onclick();assert.equal(confirm.hidden,false);
 save.cancelPreview();assert.equal(confirm.hidden,true);assert.equal(area.value,before);confirm.onclick();assert.deepEqual(imports,[]);
 preview.onclick();area.value=save.encode({...good,nick:'新山客'});confirm.onclick();assert.equal(confirm.hidden,true);
 assert.deepEqual(imports,[]);assert.match(node('saveStatus').textContent,/重新检查/);preview.onclick();confirm.onclick();assert.deepEqual(imports,['新山客']);
});
