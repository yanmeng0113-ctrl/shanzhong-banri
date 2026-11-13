// fastsit 必须隔离测试进度；days 仍独立控制登录天数覆盖。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/store.js'),'utf8');
function setup(search){
 const data=new Map([['yq2_nick',JSON.stringify('真实昵称')],['yq2t_login_dates',JSON.stringify(['2000-01-01','2000-01-02'])]]);
 const localStorage={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
 const c=vm.createContext({window:{},URLSearchParams,location:{search},localStorage,Intl,Date});vm.runInContext(source,c);
 return{Store:c.window.Store,data};
}
test('无测试参数时继续使用真实命名空间',()=>{const {Store}=setup('');assert.equal(Store.NS,'yq2_');assert.equal(Store.TEST,false);assert.equal(Store.get('nick'),'真实昵称')});
test('仅 fastsit 也隔离存档，登录天数仍按测试存档累计',()=>{const {Store,data}=setup('?fastsit');assert.equal(Store.NS,'yq2t_');assert.equal(Store.TEST,true);assert.equal(Store.recordLogin(),3);Store.set('nick','测试');assert.equal(JSON.parse(data.get('yq2_nick')),'真实昵称')});
test('days 仅在 dev 下覆盖登录天数',()=>{const old=setup('?days=7').Store;assert.equal(old.NS,'yq2t_');assert.equal(old.recordLogin(),3);const dev=setup('?dev&days=7').Store;assert.equal(dev.NS,'yq2t_');assert.equal(dev.recordLogin(),7)});
test('本地写入返回明确成功或失败，且失败不向外抛异常',()=>{
 const {Store}=setup('');assert.equal(Store.set('test',{a:1}),true);
 const blocked={getItem:()=>null,setItem:()=>{throw new Error('quota')},removeItem(){}};
 const c=vm.createContext({window:{},URLSearchParams,location:{search:''},localStorage:blocked,Intl,Date});vm.runInContext(source,c);
 assert.equal(c.window.Store.set('test',1),false);
});
test('读取回执区分键缺失、正常内容和读取异常或无效 JSON',()=>{
 const {Store,data}=setup('');assert.deepEqual(JSON.parse(JSON.stringify(Store.read('missing'))),{ok:true,found:false});
 Store.set('entry',{n:2});assert.deepEqual(JSON.parse(JSON.stringify(Store.read('entry'))),{ok:true,found:true,value:{n:2}});
 data.set('yq2_bad','{');assert.deepEqual(JSON.parse(JSON.stringify(Store.read('bad'))),{ok:false});assert.equal(Store.get('bad',7),7);
 const blocked={getItem:()=>{throw new Error('denied')},setItem(){},removeItem(){}};
 const c=vm.createContext({window:{},URLSearchParams,location:{search:''},localStorage:blocked,Intl,Date});vm.runInContext(source,c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.Store.read('x'))),{ok:false});
});
