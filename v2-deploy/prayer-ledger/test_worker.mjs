import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const token='b'.repeat(64), origin='https://example.test', subject='09418397-4b9f-4731-8acf-98539612cdc5';
function setup(){
 const db=new Map();
 const database={
  prepare(sql){return {bind(...args){return {args,async all(){
   const prefix=args[0]+':';return {results:[...db].filter(([k])=>k.startsWith(prefix)).map(([,row])=>row)};
  }}}}},
  async batch(cmd){
   for(const {args:[d,s,h,p,c]} of cmd){
    const k=d+':'+s,prev=db.get(k)||{hits:0,papers:0,candles:0};
    db.set(k,{subject_id:s,hits:Math.max(h,prev.hits),papers:Math.max(p,prev.papers),candles:Math.max(c,prev.candles)});
   }
  }
 };
 const env={PRAYER_ORIGIN:origin,PRAYER_DB:database};
 const req=(method='POST',payload,auth=token,o=origin)=>worker.fetch(new Request('https://ledger.example.test/v1/counts',{method,headers:{origin:o,authorization:'Bearer '+auth,'content-type':'application/json'},body:payload===undefined?undefined:JSON.stringify(payload)}),env);
 return {req,db};
}
const counts=(h,p=0)=>({subject_id:subject,hits:h,papers:p,candles:1});
test('拒绝真实名字字段、未知来源、无授权和违规计数',async()=>{
 const {req,db}=setup();assert.equal((await req('POST',[{...counts(3),name:'妈妈'}])).status,400);
 assert.equal((await req('POST',[counts(-1)])).status,400);assert.equal((await req('POST',[counts(1)],'bad')).status,401);
 assert.equal((await req('POST',[counts(1)],token,'https://else.test')).status,403);assert.equal(db.size,0);
});
test('重发与乱序不双计；不同设备无法查询对方记录',async()=>{
 const {req,db}=setup();assert.equal((await req('POST',[counts(8,1)])).status,200);
 assert.equal((await req('POST',[counts(2,2)])).status,200);assert.equal((await req('POST',[counts(8,1)])).status,200);
 assert.deepEqual(await (await req('GET')).json(),[counts(8,2)]);
 assert.deepEqual(await (await req('GET',undefined,'c'.repeat(64))).json(),[]);
 assert.ok([...db.keys()].every(k=>!k.includes(token)));
});
