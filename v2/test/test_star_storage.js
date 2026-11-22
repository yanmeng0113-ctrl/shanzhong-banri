// 使用真实 Store 和 Dao，模拟 localStorage 的读取、写入异常，不启动浏览器。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('./dom-vm.cjs');
function setup(initial){
 const data=new Map(Object.entries(initial||{})),fault={read:false,write:false};
 const localStorage={getItem(k){if(fault.read)throw Error('read');return data.has(k)?data.get(k):null},
  setItem(k,v){if(fault.write)throw Error('write');data.set(k,v)},removeItem(k){data.delete(k)}};
 const elements={daoBox:{innerHTML:'',replaceChildren(){this.innerHTML=''}}};
 const box={window:{},location:{search:''},localStorage,URLSearchParams,Intl,Date,
  fetch:()=>new Promise(()=>{}),document:{getElementById:id=>elements[id]}};
 vm.createContext(box);vm.runInContext(fs.readFileSync('v2/js/store.js','utf8'),box);box.Store=box.window.Store;
 vm.runInContext(fs.readFileSync('v2/js/dao.js','utf8'),box);
 return {Dao:box.window.Dao,data,fault,elements};
}
test('旧星图续存，重试同一宿不重复计入',()=>{
 const x=setup({yq2_stars:JSON.stringify(['角'])});
 let r=x.Dao.light('亢');assert.equal(r.ok,true);assert.equal(r.count,2);assert.equal(r.already,false);
 assert.deepEqual(JSON.parse(x.data.get('yq2_stars')),['角','亢']);
 r=x.Dao.light('亢');assert.equal(r.ok,true);assert.equal(r.count,2);assert.equal(r.already,true);
 assert.deepEqual(JSON.parse(x.data.get('yq2_stars')),['角','亢']);
});
test('读取异常不得覆盖旧星图，恢复后仍可正常点亮',()=>{
 const x=setup({yq2_stars:JSON.stringify(['角'])});x.fault.read=true;
 const result=x.Dao.light('亢');assert.equal(x.data.get('yq2_stars'),'["角"]');assert.equal(result.ok,false);
 x.fault.read=false;assert.equal(x.Dao.light('亢').count,2);
});
test('写入异常不报告成功，恢复后可重试',()=>{
 const x=setup({yq2_stars:JSON.stringify(['角'])});x.fault.write=true;
 assert.equal(x.Dao.light('亢').ok,false);assert.equal(x.data.get('yq2_stars'),'["角"]');
 x.fault.write=false;assert.equal(x.Dao.light('亢').count,2);
});
test('损坏或重复的旧星图不重写，读取状态明确标为不可用',()=>{
 for(const old of ['not json','{}','["角","角"]','[null]']){
  const x=setup({yq2_stars:old});assert.equal(x.Dao.light('亢').ok,false);
  assert.equal(x.data.get('yq2_stars'),old);assert.equal(x.Dao.starState().ok,false);
 }
});
test('未创建星图和读失败可区分，首次成功可持久化',()=>{
 const x=setup();assert.equal(x.Dao.starState().ok,true);assert.equal(x.Dao.starState().stars.length,0);
 assert.equal(x.Dao.light('角').count,1);assert.equal(x.data.get('yq2_stars'),'["角"]');
 x.fault.read=true;assert.equal(x.Dao.starState().ok,false);
});
test('行囊读不到星图时提示未知，不显示零进度',()=>{
 const x=setup({yq2_stars:'["角","角"]'});assert.equal(Array.isArray(x.Dao.lit()),true);
 x.Dao.renderTab();assert.match(x.elements.daoBox.innerHTML,/星图 <small>暂时无法读取/);
 assert.doesNotMatch(x.elements.daoBox.innerHTML,/已点亮 0 \/ 28/);
});
