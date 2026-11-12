const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const WorldPath=require('../js/path.js');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8'),context);
const maps=context.window.MAPS;

test('fresh mountain-foot spawn starts below the fork and away from uphill entrances',()=>{
 const map=maps.foot,spawn=map.spawn;
 assert.ok(spawn.y>map.h*.8,'new visitors should begin at the bottom of the mountain');
 assert.ok(spawn.x>map.w*.35&&spawn.x<map.w*.65,'start on the central approach');
 assert.equal(spawn.face,'up');
 assert.ok(WorldPath.isFree(map,spawn.x,spawn.y),'start must be walkable');
 for(const h of map.hotspots.filter(h=>h.to)){
  const dx=Math.max(h.x-spawn.x,0,spawn.x-h.x-h.w),dy=Math.max(h.y-spawn.y,0,spawn.y-h.y-h.h);
  assert.ok(Math.hypot(dx,dy)>60,'start must not immediately enter an uphill portal');
  assert.ok(WorldPath.find(map,spawn,{x:h.x+h.w/2,y:h.y+h.h/2},{rect:h,reach:6}).reached,`${h.id} remains reachable`);
 }
});

test('walking downhill returns beside the route used rather than the fresh-start point',()=>{
 for(const [mapId,portalId] of [['outer','bottom'],['dao','exit']]){
  const entrance=maps[mapId].hotspots.find(h=>h.id===portalId);
  assert.equal(entrance.to,'foot');
  assert.ok(entrance.spawn.y<maps.foot.h*.3);
  assert.ok(WorldPath.isFree(maps.foot,entrance.spawn.x,entrance.spawn.y));
 }
});
