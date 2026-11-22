// Private sync candidate for a separate Worker. No real names or relations are accepted.
export const UPSERT = `INSERT INTO prayer_counts(device_digest,subject_id,hits,papers,candles)
 VALUES (?1,?2,?3,?4,?5) ON CONFLICT(device_digest,subject_id) DO UPDATE SET
 hits=max(prayer_counts.hits,excluded.hits), papers=max(prayer_counts.papers,excluded.papers),
 candles=max(prayer_counts.candles,excluded.candles)`;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const keys=['candles','hits','papers','subject_id'];
const size=16384;
const count=n=>Number.isInteger(n)&&n>=0&&n<=10000000;
function valid(v){return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join()===keys.join()&&uuid.test(v.subject_id)&&['hits','papers','candles'].every(k=>count(v[k]))}
async function readJson(req){
 const r=req.body?.getReader();if(!r)throw new Error('body');const chunks=[];let length=0;
 while(true){const {done,value}=await r.read();if(done)break;length+=value.length;if(length>size){await r.cancel();throw new Error('limit')}chunks.push(value)}
 const decoder=new TextDecoder('utf-8',{fatal:true});return JSON.parse(chunks.map(c=>decoder.decode(c,{stream:true})).join('')+decoder.decode());
}
export default {async fetch(req,env){
 const origin=req.headers.get('Origin');
 if(!origin||!env.PRAYER_ORIGIN||origin!==env.PRAYER_ORIGIN)return new Response(null,{status:403});
 const head={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'authorization, content-type','Cache-Control':'no-store','Vary':'Origin'};
 const reply=(n,v)=>Response.json(v,{status:n,headers:head});
 if(new URL(req.url).pathname!=='/v1/counts')return reply(404,{error:'not_found'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:head});
 const auth=req.headers.get('Authorization')||'',match=auth.match(/^Bearer ([0-9a-f]{64})$/);
 if(!match)return reply(401,{error:'device_token_required'});
 if(!env.PRAYER_DB)return reply(503,{error:'unavailable'});
 const key=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(match[1]));
 const device=Array.from(new Uint8Array(key),x=>x.toString(16).padStart(2,'0')).join('');
 try{
  if(req.method==='GET'){
   const rs=await env.PRAYER_DB.prepare('SELECT subject_id,hits,papers,candles FROM prayer_counts WHERE device_digest=?1 ORDER BY subject_id LIMIT 60').bind(device).all();
   return reply(200,rs.results);
  }
  if(req.method!=='POST')return reply(405,{error:'method'});
  if(!(req.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return reply(415,{error:'content_type'});
  let rows;try{rows=await readJson(req)}catch{return reply(400,{error:'invalid_body'})}
  if(!Array.isArray(rows)||!rows.length||rows.length>60||!rows.every(valid)||new Set(rows.map(x=>x.subject_id)).size!==rows.length)return reply(400,{error:'invalid_records'});
  const existing=await env.PRAYER_DB.prepare('SELECT subject_id FROM prayer_counts WHERE device_digest=?1').bind(device).all();
  if(new Set([...existing.results,...rows].map(x=>x.subject_id)).size>60)return reply(409,{error:'device_limit'});
  await env.PRAYER_DB.batch(rows.map(x=>env.PRAYER_DB.prepare(UPSERT).bind(device,x.subject_id,x.hits,x.papers,x.candles)));
  return reply(200,{accepted:rows.length});
 }catch{return reply(503,{error:'unavailable'})}
}};
