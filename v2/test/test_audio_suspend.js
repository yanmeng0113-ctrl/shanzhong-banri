const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const src=fs.readFileSync(path.join(__dirname,'../js/audio.js'),'utf8');
  const method=src.match(/^\s+suspend\(\)\{[^\n]+/m)?.[0];
  assert.ok(method,'audio suspend entry missing');
  let ambient=0,calls=0;
  const ac={state:'running',suspend(){calls++;return Promise.reject(new Error('context closed'));}};
  const A={stopAmbient(){ambient++;}};
  const stop=vm.runInNewContext('({'+method+'}).suspend',{A,ac});
  stop();
  await new Promise(resolve=>setImmediate(resolve));
  ac.state='suspended';
  stop();
  assert.equal(ambient,2);
  assert.equal(calls,1);
})().catch(error=>{console.error(error);process.exitCode=1;});
