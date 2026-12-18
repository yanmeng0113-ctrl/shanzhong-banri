const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Path = require('../js/path.js');
const root = path.join(__dirname, '..');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');
const context = {window: {}};
vm.runInNewContext(source('js/maps.js'), context);
const maps = context.window.MAPS;

test('home unlock days and remaining days match the handoff', () => {
 const access = context.window.HomeAccess;
 assert.ok(access);
 for (const [id, required] of [['hut', 3], ['field', 7]]) {
  assert.equal(access.remaining(id, required - 1), 1);
  assert.equal(access.remaining(id, required), 0);
  assert.equal(access.remaining(id, 1), required - 1);
  assert.equal(access.canEnter(id, required - 1), false);
  assert.equal(access.canEnter(id, required), true);
 }
});

test('foot portal leads to the independent home map and court preserves the east passage', () => {
 const map = maps.foot, gate=map.hotspots.find(h=>h.id==='home');
 assert.ok(gate && gate.to==='home', 'foot must have a normal portal to home');
 assert.equal(maps.court.hotspots.some(h=>h.id==='home'),false);
 assert.equal(map.hotspots.some(h=>h.id==='hut'||h.id==='field'),false, 'old distributed entrances must move into home');
 const nav = {...map, blocks: [...map.blocks, ...(map.npcs||[]).map(n => [n.x-7, n.y-6.5, 14, 7])]};
 assert.ok(Path.find(nav,map.spawn,{x:gate.x+gate.w/2,y:gate.y+gate.h/2},{rect:gate,reach:6}).reached, 'home portal must be reachable');
 const east = maps.court.hotspots.find(h => h.id === 'east');
 assert.ok(east&&east.to==='east');
});

test('home hut is in front of the field; both remain reachable and the exit returns to foot', () => {
 const map = maps.home;
 assert.ok(map, 'separate home map is required');
 const nav = {...map, blocks: [...map.blocks, ...(map.npcs||[]).map(n => [n.x-7, n.y-6.5, 14, 7])]};
 const hut=map.hotspots.find(h=>h.id==='hut'),field=map.hotspots.find(h=>h.id==='field'),exit=map.hotspots.find(h=>h.id==='exit');
 assert.ok(hut&&field&&exit&&exit.to==='foot');
 assert.ok(field.y+field.h < hut.y, 'the field must be behind the hut when entering from the south');
 for (const id of ['hut', 'field']) {
  const h = map.hotspots.find(h => h.id === id);
  assert.ok(h, `missing ${id} entrance`);
  assert.equal(h.game, id);
  const sign=context.window.HomeAccess.signRect(h);
  assert.ok(sign.x>=h.x&&sign.y>=h.y&&sign.x+sign.w<=h.x+h.w&&sign.y+sign.h<=h.y+h.h, `${id} sign must fit inside its clickable hotspot`);
  assert.ok(Path.find(nav, map.spawn, {x:h.x+h.w/2,y:h.y+h.h/2}, {rect:h,reach:20}).reached, `${id} must be reachable`);
 }
});

test('world can read farm and home models before activity scenes load', () => {
 const html = source('index.html');
 const position = name => {const m=html.match(new RegExp('src="js/'+name+'\\.js(?:\\?[^\"]*)?"'));return m?html.indexOf(m[0]):-1};
 assert.ok(position('farm') >= 0 && position('farm') < position('field'));
 assert.ok(position('field') < position('main'));
 assert.ok(position('hut') >= 0 && position('hut') < position('main'));
 assert.ok(position('plant-bed') >= 0 && position('plant-bed') < position('main'));
 const scripts=JSON.parse(html.match(/<script type="application\/json" id="activityScripts">([\s\S]+?)<\/script>/)[1]);
 assert.equal(scripts.herb,'js/herb.js');
 assert.equal(scripts.field,'js/field-scene.js');
 assert.equal(scripts.hut,'js/hut-scene.js');
 for(const name of ['herb','field-scene','hut-scene'])assert.equal(position(name),-1);
});
