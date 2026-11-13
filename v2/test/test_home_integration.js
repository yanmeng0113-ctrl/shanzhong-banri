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

test('both home entries are reachable and clear of the east passage', () => {
 const map = maps.court;
 const nav = {...map, blocks: [...map.blocks, ...map.npcs.map(n => [n.x-7, n.y-6.5, 14, 7])]};
 for (const id of ['hut', 'field']) {
  const h = map.hotspots.find(h => h.id === id);
  assert.ok(h, `missing ${id} entrance`);
  assert.equal(h.game, id);
  const sign=context.window.HomeAccess.signRect(h);
  assert.ok(sign.x>=h.x&&sign.y>=h.y&&sign.x+sign.w<=h.x+h.w&&sign.y+sign.h<=h.y+h.h, `${id} sign must fit inside its clickable hotspot`);
  assert.ok(h.y + h.h < 552, `${id} should not block the east passage`);
  assert.ok(Path.find(nav, map.spawn, {x:h.x+h.w/2,y:h.y+h.h/2}, {rect:h,reach:20}).reached, `${id} must be reachable`);
 }
 const east = map.hotspots.find(h => h.id === 'east');
 assert.ok(Path.find(nav,map.spawn,{x:east.x+east.w/2,y:east.y+east.h/2},{rect:east,reach:6}).reached);
});

test('game loads farm before herb and field, and registers home scenes', () => {
 const html = source('index.html'), main = source('js/main.js');
 const position = name => html.indexOf(`src="js/${name}.js"`);
 assert.ok(position('farm') >= 0 && position('farm') < position('herb'));
 assert.ok(position('herb') < position('field') && position('field') < position('main'));
 assert.ok(position('hut') >= 0 && position('hut') < position('main'));
 assert.match(main, /\bHutScene\b/);
 assert.match(main, /\bFieldScene\b/);
});
