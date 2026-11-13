// 山门外返回点与真实门口判定的离线回归；不能代替浏览器实际移动。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const WorldPath = require('../js/path.js');
const mapsContext = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/maps.js'), 'utf8'), mapsContext);
const maps = mapsContext.window.MAPS;
const worldContext = {Phaser:{Scene:class{}}, Game:{ui:{blocked:()=>false}}, Dialog:{open:false}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/world.js'), 'utf8')+'\nglobalThis.WorldScene=WorldScene;', worldContext);
const gate = maps.outer.hotspots.find(h => h.id === 'gate');
const exit = maps.court.hotspots.find(h => h.id === 'exit');
function worldAt(pos) {
  const w = new worldContext.WorldScene();
  w.hero = {x:pos.x, y:pos.y};
  w.hots = maps.outer.hotspots;
  const calls = [];
  w.trigger = portal => calls.push(portal.id);
  w.preparePortalEntries();
  return {w,calls};
}
test('小院返回点避开障碍和正门缓冲，静止或继续向外走不触发', () => {
  const pos=exit.spawn, {w,calls}=worldAt(pos);
  assert.equal(WorldPath.isFree(maps.outer,pos.x,pos.y),true, '返回点须避开碰撞体');
  assert.ok(w.portalDistance(gate)>18,'返回点须位于入口防回弹缓冲之外');
  assert.equal(w._portalBlocked.has('gate'),false);
  w.updatePortalEntries();
  assert.equal(calls.length,0,'静止不能回跳');
  w.hero.y += 10;
  assert.equal(WorldPath.isFree(maps.outer,w.hero.x,w.hero.y),true);
  w.updatePortalEntries();
  assert.equal(calls.length,0,'继续向外走不能回跳');
});
test('返回后直接往山门行走可触发正门，行走路线避开障碍', () => {
  const pos=exit.spawn, {w,calls}=worldAt(pos);
  for(let y=pos.y;y>=gate.y+gate.h+8;y--) {
    assert.equal(WorldPath.isFree(maps.outer,pos.x,y),true,`门前脚点 (${pos.x},${y}) 不可走`);
    w.hero.y=y;
    w.updatePortalEntries();
    if(calls.length) break;
  }
  assert.deepEqual(calls,['gate'],'主动接近门应触发正门');
});
test('入口旁其他近距离出生点仍受防回弹保护，离开后才能再次进入', () => {
  const {w,calls}=worldAt({x:188,y:262});
  assert.equal(w._portalBlocked.has('gate'),true);
  w.updatePortalEntries();
  w.hero.y=254;w.updatePortalEntries();
  assert.equal(calls.length,0,'未离开缓冲时不得自动回跳');
  w.hero.y=270;w.updatePortalEntries();
  w.hero.y=256;w.updatePortalEntries();
  assert.deepEqual(calls,['gate'],'离开缓冲后主动靠近应触发');
});
