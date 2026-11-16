// Verify probe fixtures against the current maps and music, without a browser or player data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),{test}=require('node:test');
const probe=fs.readFileSync(path.join(__dirname,'run_lazy_loading_safety.js'),'utf8');
const maps=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8')+'\nwindow.MAPS',{window:{}});
const array=probe.match(/const activityCases=(\[[\s\S]*?\n  \]);/);
assert(array,'activity fixture array must remain inspectable');
const fixtures=vm.runInNewContext(array[1]);

test('all activity probe destinations exist in the current maps',()=>{
 for(const fixture of fixtures){
  const map=maps[fixture.map],hot=map&&map.hotspots.find(h=>h.id===fixture.hot);
  assert(hot,`${fixture.id} fixture points to a removed hotspot`);
  assert.equal(hot.game,fixture.id,`${fixture.id} fixture must open the intended activity`);
 }
});

test('home probe starts near the current hut and field on walkable ground',()=>{
 for(const id of ['hut','field']){
  const fixture=fixtures.find(f=>f.id===id);
  assert.equal(fixture.map,'home',`${id} belongs to the separate home map`);
  const map=maps.home,hot=map.hotspots.find(h=>h.id===id),[x,y]=fixture.xy;
  assert(!map.blocks.some(([bx,by,bw,bh])=>x>=bx&&x<=bx+bw&&y>=by&&y<=by+bh),'fixture must not start inside a building');
  const distance=Math.hypot(Math.max(hot.x-x,0,x-hot.x-hot.w),Math.max(hot.y-y,0,y-hot.y-hot.h));
  assert(distance<=12,`${id} fixture must be beside the current entrance`);
 }
});

test('media probe literals name active runtime recordings',()=>{
 const music=fs.readFileSync(path.join(__dirname,'../js/music.js'),'utf8');
 const active=new Set([...music.matchAll(/src:'(audio\/bgm\/[^']+\.mp3)'/g)].map(m=>'/'+m[1]));
 const monitored=[...probe.matchAll(/['"](\/audio\/bgm\/[^'"]+\.mp3)['"]/g)].map(m=>m[1]);
 assert(active.size>0&&monitored.length>0,'runtime and monitored recording paths must be explicit');
 for(const target of monitored)assert(active.has(target),'probe must not match a retired recording');
});
