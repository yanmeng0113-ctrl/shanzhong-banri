const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
function setup(){
 const nodes={},loaded=new Set(),calls=[];
 const node=id=>nodes[id]??={value:id==='nick'?'保留昵称':'',textContent:'',removeAttribute(){},classList:{contains:()=>false,add(){},remove(){},toggle(){}}};
 const c={window:{__booted:true,__assetErrors:['hero_src']},document:{getElementById:node},Phaser:{Scene:class{}},Look:{choices:['m_short','m_band','f_buns','f_long'].map(id=>({id}))},FISH:[],Promise};
 vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8'),c);c.MAPS=c.window.MAPS;
 c.Dialog={NPC:{zhiliao:{tex:'npc_monk'},master:{tex:'npc_master'},amo:{tex:'cat_sit',cat:true},daozhang:{tex:'npc_daozhang'}}};
 vm.runInContext(source.slice(0,source.indexOf('window.Game=Game;'))+'\nthis.G=Game;this.maps=mapAssets;this.activities=activityAssets;',c);
 const G=c.G;G.game={textures:{exists:key=>loaded.has(key)}};G.bootFiles=[{key:'ready',url:'ready.png'},{key:'hero_src',url:'hero.png'}];loaded.add('ready');
 G.ui.showLogin=()=>{node('enter').disabled=!!c.window.__assetErrors.length};
 G.assetGate={ensure:files=>new Promise(resolve=>calls.push({files:files.filter(d=>!loaded.has(d.key)),resolve}))};
 return {c,G,nodes,node,loaded,calls};
}
const flush=()=>new Promise(r=>setImmediate(r));
test('启动补载共享一次请求，重复失败可再试，成功恢复入口且昵称不变',async()=>{
 const h=setup(),first=h.G.retryStartup(),same=h.G.retryStartup();assert.equal(first,same);assert.equal(h.node('loadRetry').disabled,true);assert.equal(h.node('loadProgress').hidden,false);assert.equal(h.node('loadStatus').hidden,false);await flush();
 assert.deepEqual(h.calls[0].files.map(d=>d.key),['hero_src']);h.calls[0].resolve(false);assert.equal(await first,false);
 assert.equal(h.node('enter').disabled,true);assert.match(h.node('loadStatus').textContent,/再次重试/);assert.equal(h.node('nick').value,'保留昵称');
 const next=h.G.retryStartup();await flush();h.loaded.add('hero_src');h.calls[1].resolve(true);assert.equal(await next,true);
 assert.equal(h.node('enter').disabled,false);assert.equal(h.node('loadRetry').hidden,true);assert.equal(h.node('loadProgress').value,100);assert.equal(h.node('loadProgress').hidden,true);assert.equal(h.node('loadStatus').hidden,true);assert.equal(h.node('nick').value,'保留昵称');
});
test('依赖脚本失败不冒充素材重试，明确显示整页重载入口',async()=>{
 const h=setup();h.c.window.__scriptLoadFailed=true;h.G.startupNotice();assert.equal(h.node('loadRetry').hidden,true);assert.equal(h.node('loadReload').hidden,false);assert.equal(await h.G.retryStartup(),false);assert.equal(h.calls.length,0);
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');assert(html.indexOf('window.__reportScriptLoadFailure=fail')<html.indexOf('src="js/ui-safety.js"'));
});
test('各地图按真实道具、NPC和落叶声明准备；旧档所有成熟药草可显示',()=>{
 const h=setup();for(const [id,m] of Object.entries(h.c.MAPS)){
  const keys=new Set(h.c.maps(id).map(d=>d.key));for(const p of m.props||[])assert(keys.has(p.key),id+':'+p.key);
  for(const k of m.leafFall?.keys||[])assert(keys.has(k),id+':'+k);
  for(const n of m.npcs||[])assert(keys.has(h.c.Dialog.NPC[n.id].tex),id+':'+n.id);
  if(m.plots||m.fieldBeds)for(const k of ['seed','young','mint','ju','ai','jyh'])assert(keys.has('spr_h_'+k),id+':'+k);
  for(const d of h.c.maps(id))assert(fs.existsSync(path.join(__dirname,'..',d.url)),d.url);
 }
 const fresh=new Set(h.c.maps('foot').map(d=>d.key));assert(!fresh.has('spr_muyu'));assert(!fresh.has('spr_bell'));assert(!fresh.has('cat_sit'));
});
test('活动冷加载包含场景直接引用的道具；无关活动保持隔离',()=>{
 const h=setup();for(const id of ['fishing','muyu','bell','sweep','copy','zen','rain','taiji','herb','dan','star','qin','jingshi','hut','field','trail']){
  const text=fs.readFileSync(path.join(__dirname,'../js/'+id+'.js'),'utf8'),keys=new Set(h.c.activities(id).map(d=>d.key));
  for(const k of [...text.matchAll(/'(spr_[a-z_]+)'/g)].map(m=>m[1]))assert(keys.has(k),id+':'+k);
  for(const d of h.c.activities(id))assert(fs.existsSync(path.join(__dirname,'..',d.url)),d.url);
 }
 assert(!h.c.activities('bell').some(d=>d.key==='spr_muyu'));
});
