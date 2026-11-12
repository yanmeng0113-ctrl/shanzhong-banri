const test = require('node:test');
const assert = require('node:assert/strict');
const Path = require('../js/path.js');

test('routes around a wall without crossing it', () => {
 const map={w:160,h:160,blocks:[[72,0,16,110]]};
 const route=Path.find(map,{x:36,y:36},{x:124,y:36});
 assert.equal(route.reached,true);
 assert.ok(route.points.some(p=>p.y>118),'route should go below the obstacle');
 for(const p of route.points) assert.equal(Path.isFree(map,p.x,p.y),true);
});

test('unreachable target selects closest reachable point and reports failure', () => {
 const map={w:160,h:160,blocks:[[72,0,16,160]]};
 const route=Path.find(map,{x:36,y:36},{x:124,y:36});
 assert.equal(route.reached,false);
 assert.ok(route.points.at(-1).x < 72);
});

test('an embedded spawn is moved to a legal position', () => {
 const map={w:160,h:160,blocks:[[32,32,64,64]]};
 const route=Path.find(map,{x:60,y:60},{x:120,y:120});
 assert.ok(route.recovered);
 assert.ok(Path.isFree(map,route.start.x,route.start.y));
 assert.ok(route.reached);
});

test('interaction reach allows approaching blocked hotspot without entering wall', () => {
 const map={w:160,h:160,blocks:[[72,32,48,48]]};
 const route=Path.find(map,{x:32,y:56},{x:80,y:56},{reach:24});
 assert.ok(route.reached);
 assert.ok(Path.isFree(map,route.points.at(-1).x,route.points.at(-1).y));
});

test('successive points never cut through a wall corner', () => {
 const map={w:160,h:160,blocks:[[64,48,32,64]]};
 const route=Path.find(map,{x:32,y:32},{x:128,y:128});
 assert.ok(route.reached);
 for(let i=1;i<route.points.length;i++){
  const a=route.points[i-1],b=route.points[i];
  for(let s=0;s<=8;s++) assert.ok(Path.isFree(map,a.x+(b.x-a.x)*s/8,a.y+(b.y-a.y)*s/8));
 }
});

test('rejects out-of-bounds destinations without triggering success', () => {
 const map={w:96,h:96,blocks:[]};
 const route=Path.find(map,{x:24,y:24},{x:300,y:300});
 assert.equal(route.reached,false);
 assert.ok(route.points.length>0);
});

test('all existing scene hotspots are reachable from scene spawns', () => {
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8'),context);
 const maps=context.window.MAPS;
 for(const [name,map] of Object.entries(maps)){
  const nav={...map,blocks:[...map.blocks,...(map.npcs||[]).map(n=>[n.x-7,n.y-6.5,14,7])]};
  assert.ok(Path.isFree(nav,map.spawn.x,map.spawn.y),`${name} spawn blocked`);
  for(const h of map.hotspots){
   const area=h.approach||h,reach=h.to?6:20;
   const result=Path.find(nav,map.spawn,{x:area.x+area.w/2,y:area.y+area.h/2},{rect:area,reach});
   assert.ok(result.reached,`${name}/${h.id} unreachable`);
   const end=result.points.at(-1),dx=Math.max(area.x-end.x,0,end.x-area.x-area.w),dy=Math.max(area.y-end.y,0,end.y-area.y-area.h);
   assert.ok(Math.hypot(dx,dy)<=reach,`${name}/${h.id} endpoint too far`);
   if(h.to)assert.ok(Path.isFree(maps[h.to],h.spawn.x,h.spawn.y),`${name}/${h.id} arrival blocked`);
  }
 }
});

test('wide portals route close to their actual rectangle, not a large centre radius', () => {
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),context={window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8'),context);
 const map=context.window.MAPS.outer,hot=map.hotspots.find(h=>h.id==='gate');
 const route=Path.find(map,map.spawn,{x:hot.x+hot.w/2,y:hot.y+hot.h/2},{rect:hot,reach:6});
 assert.ok(route.reached,'gate should be approachable despite blocked centre');
 const end=route.points.at(-1),dx=Math.max(hot.x-end.x,0,end.x-(hot.x+hot.w)),dy=Math.max(hot.y-end.y,0,end.y-(hot.y+hot.h));
 assert.ok(Math.hypot(dx,dy)<=6,`gate entry too far: ${JSON.stringify(end)}`);
});

test('east moon gate has a walkable opening through the painted doorway', () => {
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),context={window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8'),context);
 const map=context.window.MAPS.east,route=Path.find(map,{x:62,y:522},{x:44,y:380});
 assert.ok(route.reached);
 const gap=route.points.filter(p=>p.y>=397&&p.y<=493);
 assert.ok(gap.length>0&&gap.every(p=>p.x<82),`moon gate opening blocked: ${JSON.stringify(gap)}`);
});
