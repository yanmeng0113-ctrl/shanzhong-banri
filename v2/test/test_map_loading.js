const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'../js/main.js'),'utf8').split('\nconst $=')[0];
function boot(){
 const nodes={loadStatus:{textContent:''},loadProgress:{value:0,removeAttribute(){this.value=null}}};
 const events={},images=[];
 class Scene { constructor(){this.load={imageLoadType:'XHR',on:(name,fn)=>{events[name]=fn},image:(key,path)=>images.push({key,path,mode:this.load.imageLoadType}),spritesheet:(key,path)=>images.push({key,path})};this.scale={width:1280,height:800};this.add={text:()=>({setOrigin(){return this},setText(){}})};}}
 const context={Phaser:{Scene},window:{},document:{getElementById:id=>nodes[id]},Look:{choices:[]},FISH:[],Game:{ui:{showLogin(){}}}};
 vm.createContext(context);vm.runInContext(source+'\nthis.BootScene=BootScene;',context);
 const scene=new context.BootScene();scene.preload();return {nodes,events,images,context,scene};
}
const maps=['map_foot','map_outer','map_court','map_east','map_dao'];
{
 const {events,images,context,scene}=boot();
 for(const key of maps) assert(images.some(i=>i.key===key&&i.path===`assets/${key}.webp`&&i.mode==='HTMLImageElement'),`${key} must load via an image element so decoding errors fire loaderror`);
 assert.strictEqual(scene.load.imageLoadType,'XHR','other files retain the original load mode');
 for(const key of maps) events.loaderror({key});
 for(const key of maps) assert(images.some(i=>i.key===key&&i.path===`assets/${key}.png`&&i.mode==='HTMLImageElement'),`${key} must fall back to PNG and detect decode errors`);
 assert.strictEqual(context.window.__assetErrors.length,0,'recoverable WebP failures must not block entry');
 scene.create();
 assert.strictEqual(context.window.__assetErrors.length,0);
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
