// 药圃与私人田共用的地块命中和种植规则；私人田收获使用可恢复事务。
(function(root){
const unlocked=(days,required)=>Number.isFinite(Number(days))&&Number(days)>=required;
function hitPlot(beds,x,y){let best=-1,dist=Infinity;beds.forEach(([x0,y0,x1,y1],i)=>{if(x>=x0-10&&x<=x1+10&&y>=y0-10&&y<=y1+10){const d=(x-(x0+x1)/2)**2+(y-(y0+y1)/2)**2;if(d<dist){best=i;dist=d}}});return best}
function create({beds,read,write,today,stage,isUnlocked=()=>true,onHarvest=()=>{}}){
 const valid=(p,i)=>Array.isArray(p)&&Number.isInteger(i)&&i>=0&&i<beds.length&&i<p.length;
 return {hitPlot:(x,y)=>hitPlot(beds,x,y),plant(i,herb){if(!isUnlocked())return false;const p=read();if(!valid(p,i)||p[i]||!herb)return false;p[i]={herb,date:today(),water:false};return write(p)!==false},
 water(){if(!isUnlocked())return false;const p=read();if(!Array.isArray(p))return false;let n=0;p.forEach(v=>{if(v&&!v.water&&(stage(v)==='seed'||stage(v)==='young')){v.water=true;n++}});return n?(write(p)===false?false:n):0},
 harvest(i){if(!isUnlocked())return false;const p=read();if(!valid(p,i)||stage(p[i])!=='ready')return false;const herb=p[i].herb;p[i]=null;if(write(p)===false)return false;onHarvest(herb,2);return true}};
}
function fieldTransactions({read,write,validHerb,id}){
 const error=()=>({ok:false,reason:'田的存档暂时无法保存或读取，请检查浏览器存储后重试'});
 const readValue=(k,fallback)=>{const r=read(k);return r&&r.ok?{ok:true,value:r.found?r.value:fallback}:{ok:false}};
 const validPlot=p=>p===null||!!p&&typeof p==='object'&&validHerb(p.herb)&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&typeof p.water==='boolean';
 const validPlots=p=>Array.isArray(p)&&p.length===6&&p.every(validPlot);
 const invOK=v=>v&&typeof v==='object'&&!Array.isArray(v)&&v.herbs&&typeof v.herbs==='object'&&!Array.isArray(v.herbs)&&v.goods&&typeof v.goods==='object'&&!Array.isArray(v.goods)&&Object.values(v.herbs).every(n=>Number.isSafeInteger(n)&&n>=0)&&(!('fieldHarvestApplied' in v)||(Array.isArray(v.fieldHarvestApplied)&&v.fieldHarvestApplied.every(x=>typeof x==='string')));
 const same=(a,b)=>!!a&&!!b&&a.herb===b.herb&&a.date===b.date&&a.water===b.water;
 function recover(){const t=readValue('field_harvest_txn',null);if(!t.ok)return error();const tx=t.value;if(tx===null)return {ok:true};
  if(!tx||typeof tx.id!=='string'||!tx.id||!Number.isInteger(tx.index)||tx.index<0||tx.index>=6||!validPlot(tx.plot)||!tx.plot)return error();
  const pr=readValue('field_plots',Array(6).fill(null)),ir=readValue('inv',{herbs:{},goods:{}});if(!pr.ok||!ir.ok||!validPlots(pr.value)||!invOK(ir.value))return error();
  const p=pr.value,inv=ir.value,applied=inv.fieldHarvestApplied||[];
  if(!applied.includes(tx.id)&&!Number.isSafeInteger((inv.herbs[tx.plot.herb]||0)+2))return error();
  if(p[tx.index]!==null){if(!same(p[tx.index],tx.plot)||applied.includes(tx.id))return error();p[tx.index]=null;if(write('field_plots',p)===false)return error()}
  if(!applied.includes(tx.id)){const n=inv.herbs[tx.plot.herb]||0;if(!Number.isSafeInteger(n+2))return error();inv.herbs[tx.plot.herb]=n+2;inv.fieldHarvestApplied=[...applied.slice(-99),tx.id];if(write('inv',inv)===false)return error()}
  if(write('field_harvest_txn',null)===false)return error();return {ok:true,herb:tx.plot.herb};
 }
 function harvest(index,plot){const ready=recover();if(!ready.ok)return ready;const pr=readValue('field_plots',Array(6).fill(null)),ir=readValue('inv',{herbs:{},goods:{}});if(!pr.ok||!ir.ok||!validPlots(pr.value)||!invOK(ir.value)||!Number.isInteger(index)||index<0||index>=6||!same(pr.value[index],plot)||!Number.isSafeInteger((ir.value.herbs[plot.herb]||0)+2))return error();
  const tx={id:id(),index,plot};if(typeof tx.id!=='string'||!tx.id||write('field_harvest_txn',tx)===false)return error();return recover()}
 return {recover,harvest,validPlots};
}
function herbTransactions({read,write,herbs,id,today,onHarvest=()=>true}){
 const fail=()=>({ok:false,reason:'药圃存档暂时无法读取或保存，请检查浏览器存储后重试'});
 const get=(k,d)=>{const r=read(k);return r&&r.ok?{ok:true,value:r.found?r.value:d}:{ok:false}};
 const herb=h=>herbs.includes(h),plot=p=>p===null||!!p&&typeof p==='object'&&herb(p.herb)&&typeof p.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&typeof p.water==='boolean';
 const plots=p=>Array.isArray(p)&&p.length===3&&p.every(plot),same=(a,b)=>!!a&&!!b&&a.herb===b.herb&&a.date===b.date&&a.water===b.water;
 const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v),invOK=v=>object(v)&&object(v.herbs)&&object(v.goods)&&Object.values(v.herbs).every(n=>Number.isSafeInteger(n)&&n>=0)&&(!('herbTxnApplied' in v)||(Array.isArray(v.herbTxnApplied)&&v.herbTxnApplied.every(x=>typeof x==='string')));
 const marker=v=>v===0||v===1||v===false||v===true;
 function readPlots(){const r=get('plots',[null,null,null]);return r.ok&&plots(r.value)?r:{ok:false}}
 function recover(){const tr=get('herb_txn',null);if(!tr.ok)return fail();const t=tr.value;if(t===null)return {ok:true};
  if(!object(t)||typeof t.id!=='string'||!t.id||!['starter','harvest'].includes(t.kind))return fail();
  if(t.kind==='harvest'&&(!Number.isInteger(t.index)||t.index<0||t.index>=3||!t.plot||!plot(t.plot)||typeof t.taskDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(t.taskDate)||!Number.isSafeInteger(t.countBefore)||t.countBefore<0||!Number.isSafeInteger(t.countBefore+1)))return fail();
  const ir=get('inv',{herbs:{},goods:{}}),other=t.kind==='starter'?get('herb_starter',0):readPlots(),cr=t.kind==='harvest'?get('herb_harvest',0):{ok:true,value:0};
  if(!ir.ok||!invOK(ir.value)||!other.ok||!cr.ok)return fail();const v=ir.value,applied=v.herbTxnApplied||[],done=applied.includes(t.id),changes=t.kind==='starter'?herbs.map(h=>[h,1]):[[t.plot.herb,2]];
  if((t.kind==='starter'&&!marker(other.value))||(t.kind==='harvest'&&(!Number.isSafeInteger(cr.value)||![t.countBefore,t.countBefore+1].includes(cr.value))))return fail();
  if(!done&&changes.some(([h,n])=>!Number.isSafeInteger((v.herbs[h]||0)+n)))return fail();
  if(t.kind==='starter'&&other.value&&!done)return fail();
  if(t.kind==='harvest'){const p=other.value;if(cr.value===t.countBefore+1&&!done)return fail();
   if(p[t.index]!==null){if(!same(p[t.index],t.plot)||done)return fail();p[t.index]=null;if(write('plots',p)===false)return fail()}}
  if(!done){changes.forEach(([h,n])=>{v.herbs[h]=(v.herbs[h]||0)+n});v.herbTxnApplied=[...applied.slice(-99),t.id];if(write('inv',v)===false)return fail()}
  if(t.kind==='starter'){if(!other.value&&write('herb_starter',1)===false)return fail()}
  else if(cr.value===t.countBefore&&write('herb_harvest',t.countBefore+1)===false)return fail();
  if(t.kind==='harvest'){try{if(onHarvest(t.plot.herb,t.taskDate)===false)return fail()}catch(e){return fail()}}
  if(write('herb_txn',null)===false)return fail();return {ok:true,kind:t.kind,herb:t.kind==='harvest'?t.plot.herb:null};
 }
 function starter(){const r=recover();if(!r.ok)return r;const m=get('herb_starter',0),ir=get('inv',{herbs:{},goods:{}});if(!m.ok||!marker(m.value)||!ir.ok||!invOK(ir.value))return fail();if(m.value)return {ok:true};
  if(herbs.some(h=>!Number.isSafeInteger((ir.value.herbs[h]||0)+1)))return fail();const t={id:id(),kind:'starter'};if(typeof t.id!=='string'||!t.id||write('herb_txn',t)===false)return fail();return recover()}
 function harvest(index,p){const r=recover();if(!r.ok)return r;const pr=readPlots(),ir=get('inv',{herbs:{},goods:{}}),cr=get('herb_harvest',0);
  if(!pr.ok||!ir.ok||!invOK(ir.value)||!cr.ok||!Number.isSafeInteger(cr.value)||cr.value<0||!Number.isSafeInteger(cr.value+1)||!Number.isInteger(index)||index<0||index>=3||!same(pr.value[index],p)||!Number.isSafeInteger((ir.value.herbs[p.herb]||0)+2))return fail();
  const taskDate=typeof today==='function'?today():null;if(typeof taskDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(taskDate))return fail();
  const t={id:id(),kind:'harvest',index,plot:p,countBefore:cr.value,taskDate};if(typeof t.id!=='string'||!t.id||write('herb_txn',t)===false)return fail();return recover()}
 return {starter,harvest,recover,readPlots};
}
const Farm={unlocked,hitPlot,create,fieldTransactions,herbTransactions};if(typeof module!=='undefined'&&module.exports)module.exports=Farm;if(root)root.Farm=Farm;
})(typeof window==='undefined'?null:window);
