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
test('days 参数仍覆盖登录天数',()=>{const {Store}=setup('?days=7');assert.equal(Store.NS,'yq2t_');assert.equal(Store.recordLogin(),7)});
