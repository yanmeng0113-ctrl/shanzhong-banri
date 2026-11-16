const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'../js/main.js'),'utf8').split('\nconst $=')[0];
function boot(saved=null){
 const nodes={loadStatus:{textContent:''},loadProgress:{value:0,removeAttribute(){this.value=null}}};
 const events={},images=[];let dailyLoads=0;
 class Scene { constructor(){this.load={imageLoadType:'XHR',on:(name,fn)=>{events[name]=fn},off:(name)=>{delete events[name]},image:(key,path)=>images.push({key,path,mode:this.load.imageLoadType}),spritesheet:(key,path)=>images.push({key,path})};this.scale={width:1280,height:800};this.add={text:()=>({setOrigin(){return this},setText(){}})};}}
 const MAPS=Object.fromEntries(['foot','outer','court','east','dao','home'].map(id=>[id,{key:'map_'+id}]));
 const context={Phaser:{Scene},MAPS,Dao:{loadDaily(){dailyLoads++;return Promise.resolve(true)}},AssetGate:{create(){return {}}},window:{},document:{getElementById:id=>nodes[id]},Look:{choices:[]},FISH:[],Game:{lastLocation(){return saved?{map:saved}:null},ui:{showLogin(){}}}};
 vm.createContext(context);vm.runInContext(source+'\nthis.BootScene=BootScene;',context);
 const scene=new context.BootScene();scene.preload();return {nodes,events,images,context,scene,dailyLoads:()=>dailyLoads};
}
{
 const f=boot();f.scene.create();assert.equal(f.dailyLoads(),1,'启动非阻塞预取签文，直接扫叶也能使用寄语库');
}
const maps=['map_foot','map_outer','map_court','map_east','map_dao','map_home'];
{
 for(const key of maps){const {events,images,context,scene}=boot(key.slice(4));
 assert(images.some(i=>i.key===key&&i.path===`assets/${key}.webp`&&i.mode==='HTMLImageElement'),`${key} must load via an image element so decoding errors fire loaderror`);
 assert(images.some(i=>i.key==='map_foot'),'fresh entry map must remain available');
 assert.equal(images.filter(i=>maps.includes(i.key)).length,key==='map_foot'?1:2,'do not load unrelated maps at boot');
 assert.strictEqual(scene.load.imageLoadType,'XHR','other files retain the original load mode');
 events.loaderror({key});
 assert(images.some(i=>i.key===key&&i.path===`assets/${key}.png`&&i.mode==='HTMLImageElement'),`${key} must fall back to PNG and detect decode errors`);
 assert.strictEqual(context.window.__assetErrors.length,0,'recoverable WebP failures must not block entry');
 scene.create();
 assert.strictEqual(context.window.__assetErrors.length,0);
 assert(!events.loaderror&&!events.progress,'boot listeners must not handle later loads');
 }
}
{
 const {nodes,events,images,context,scene}=boot();
 events.loaderror({key:'map_foot'});
 assert(images.some(i=>i.key==='map_foot'&&i.path==='assets/map_foot.png'));
 events.loaderror({key:'map_foot'});events.progress(1);scene.create();
 assert(context.window.__assetErrors.includes('map_foot'),'failed PNG fallback must block entry');
 assert.match(nodes.loadStatus.textContent,/未能载入/);
 assert.notStrictEqual(nodes.loadProgress.value,100);
}
{
 const {events,context}=boot();events.loaderror({key:'hero_src'});
 assert(context.window.__assetErrors.includes('hero_src'),'unrelated failures remain fatal');
}
console.log('WebP failure fallback and fatal error handling passed');
