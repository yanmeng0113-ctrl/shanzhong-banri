// 私人田：与药圃隔离存档，沿用相同的生长日期与点击坐标。
(function(){
const beds=[[26,82,104,132],[121,82,199,132],[216,82,294,132],[26,168,104,218],[121,168,199,218],[216,168,294,218]];
const tx=Farm.fieldTransactions({read:k=>Store.read(k),write:(k,v)=>Store.set(k,v),validHerb:id=>Object.prototype.hasOwnProperty.call(Dao.HERBS,id),id:()=>globalThis.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)});
const Field={beds,canEnter:()=>Farm.unlocked(Robe.days,7),recover:()=>tx.recover(),harvest:tx.harvest,
 read(){const r=Store.read('field_plots');if(!r.ok)return {ok:false};const value=r.found?r.value:Array(6).fill(null);return tx.validPlots(value)?{ok:true,value}:{ok:false}},
 seen(){const r=Store.read('field_seen');return r.ok&&(!r.found||typeof r.value==='boolean')?{ok:true,value:r.found?r.value:false}:{ok:false}},
 markSeen(){const r=this.seen();return r.ok&&(r.value||Store.set('field_seen',true))}};
window.Field=Field;
})();
