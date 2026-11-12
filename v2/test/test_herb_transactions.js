const test=require('node:test'),assert=require('node:assert/strict');
const Farm=require('../js/farm.js');const copy=v=>structuredClone(v);const herbs=['mint','ju','ai','jyh'];
function fixture(type,which,n){const plot={herb:'mint',date:'2026-11-11',water:false},s={inv:{herbs:{mint:3},goods:{tea_mint:1}},plots:[plot,null,null],herb_harvest:4};if(type==='harvest')s.herb_starter=1;
 let count=0,broken=true;const fail=k=>broken&&k===which&&++count===n;
 const read=k=>fail('read')?{ok:false}:Object.hasOwn(s,k)?{ok:true,found:true,value:copy(s[k])}:{ok:true,found:false};
 const write=(k,v)=>{if(fail('write'))return false;s[k]=copy(v);return true};
 const tx=()=>Farm.herbTransactions({read,write,herbs,id:()=>type+'-tx',today:()=> '2026-11-12'});
 return {s,plot,tx,repair(){broken=false}};
}
for(const type of ['starter','harvest'])for(const which of ['read','write'])test(`${type} 的 ${which} 故障可刷新恢复，库存不丢失也不重复`,()=>{
 for(let n=1;n<=12;n++){const f=fixture(type,which,n),a=f.tx();let r=type==='starter'?a.starter():a.harvest(0,f.plot);f.repair();
  const b=f.tx();if(!r.ok){r=b.recover();assert.equal(r.ok,true,`${type} ${which} ${n} recovery`);if(!f.s.herb_txn){if(type==='starter')r=b.starter();else if(f.s.plots[0])r=b.harvest(0,f.plot);}}
  assert.equal(r.ok,true,`${type} ${which} ${n} retry`);assert.equal(b.recover().ok,true);
  if(type==='starter'){assert.equal(b.starter().ok,true);assert.deepEqual(f.s.inv.herbs,{mint:4,ju:1,ai:1,jyh:1});assert.equal(f.s.herb_starter,1);assert.equal(f.s.herb_harvest,4);assert.deepEqual(f.s.plots,[f.plot,null,null]);}
  else{assert.equal(f.s.inv.herbs.mint,5);assert.equal(f.s.plots[0],null);assert.equal(f.s.herb_harvest,5)}assert.deepEqual(f.s.inv.goods,{tea_mint:1});
 }
});
test('损坏或溢出的库存不得改地块，也不得标记已经领取',()=>{for(const type of ['starter','harvest']){const f=fixture(type,'none',0);f.s.inv.herbs.mint=Number.MAX_SAFE_INTEGER;const before=copy(f.s);const result=type==='starter'?f.tx().starter():f.tx().harvest(0,f.plot);assert.equal(result.ok,false);assert.deepEqual(f.s,before)}});
test('收获的任务记录失败时保留待恢复事务，重试不再重复发药',()=>{const f=fixture('harvest','none',0);let calls=0;
 const a=Farm.herbTransactions({read:k=>Object.hasOwn(f.s,k)?{ok:true,found:true,value:copy(f.s[k])}:{ok:true,found:false},write:(k,v)=>{f.s[k]=copy(v);return true},herbs,id:()=> 'task-tx',today:()=> '2026-11-12',onHarvest:()=>{if(++calls===1)throw Error('task failed')}});
 assert.equal(a.harvest(0,f.plot).ok,false);assert.equal(f.s.inv.herbs.mint,5);assert.equal(f.s.herb_harvest,5);assert.ok(f.s.herb_txn);
 assert.equal(a.recover().ok,true);assert.equal(f.s.inv.herbs.mint,5);assert.equal(f.s.herb_harvest,5);assert.equal(calls,2);
});
test('收获按原日期调用任务接口，明确返回 false 保留事务且不重复入账',()=>{const f=fixture('harvest','none',0);let date='2026-11-12',accept=false;const received=[];
 const t=Farm.herbTransactions({read:k=>Object.hasOwn(f.s,k)?{ok:true,found:true,value:copy(f.s[k])}:{ok:true,found:false},write:(k,v)=>{f.s[k]=copy(v);return true},herbs,id:()=> 'date-tx',today:()=>date,onHarvest:(h,d)=>{received.push([h,d]);return accept}});
 assert.equal(t.harvest(0,f.plot).ok,false);assert.equal(f.s.herb_txn.taskDate,'2026-11-12');date='2026-11-13';accept=true;assert.equal(t.recover().ok,true);assert.deepEqual(received,[['mint','2026-11-12'],['mint','2026-11-12']]);assert.equal(f.s.inv.herbs.mint,5);assert.equal(f.s.herb_harvest,5);
});
