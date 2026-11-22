const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('./dom-vm.cjs');
const path = require('node:path');

function setup(herbs) {
  const inventory = { herbs: { ...herbs }, goods: {} };
  const state = { info: '', buttons: [], writes: 0 };
  const Dao = {
    HERBS: { mint: { name: '薄荷' }, ju: { name: '菊' } },
    GOODS: {
      tea_mint: { name: '薄荷茶', tex: 'spr_p_tea', need: { mint: 2 }, desc: '薄荷茶描述' },
      mixed: { name: '混合香囊', tex: 'spr_p_sachet', need: { mint: 1, ju: 1 }, desc: '香囊描述' }
    },
    readInventory: () => inventory
  };
  const Game = { ui: { mgInfo: x => state.info = x, mgBtns: x => state.buttons = x } };
  const sandbox = { Phaser: { Scene: class {} }, Dao, Game, Sfx: { ui() {} }, Store: { read() { return {ok:true,found:true,value:1}; }, set() { state.writes++; } } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/dan.js'), 'utf8') + '\nglobalThis.TestDanScene = DanScene;', sandbox);
  const scene = new sandbox.TestDanScene();
  const pick = scene.pick = {
    style: {}, scrollTop: 0,
    set innerHTML(v) { this.html = v; this.entries = [...v.matchAll(/<button[^>]*data-k="([^"]+)"[^>]*>/g)].map(m => ({
      dataset: { k: m[1] }, addEventListener() {}, focus() { this.focused = true; }
    })); },
    querySelectorAll() { return this.entries || []; },
    querySelector(sel) { return (this.entries || []).find(e => sel.includes('"' + e.dataset.k + '"')) || null; }
  };
  scene.state = 'pick'; scene.sel = null;
  return { scene, pick, state, inventory };
}

test('材料不足方子可聚焦，显示当前数量并说明不足且无开始按钮', () => {
  const { scene, pick, state, inventory } = setup({ mint: 1 });
  scene.draw();
  assert.match(pick.html, /<button\b/);
  assert.match(pick.html, /薄荷\s*1\s*\/\s*2/);
  assert.match(pick.html, /菊\s*0\s*\/\s*1/);
  const card = pick.entries.find(e => e.dataset.k === 'tea_mint');
  assert.ok(card && typeof card.onclick === 'function');
  card.onclick({ stopPropagation() {} });
  assert.match(state.info, /材料不足/);
  assert.match(state.info, /薄荷\s*1\s*\/\s*2/);
  assert.ok(state.buttons.some(b => b.id === 'herb'));
  assert.ok(!state.buttons.some(b => b.id === 'make'));
  scene.start();
  assert.equal(scene.state, 'pick');
  assert.deepEqual(inventory, { herbs: { mint: 1 }, goods: {} });
  assert.equal(state.writes, 0);
});

test('可以选择可做方子，材料变化后不能绕过检查开做', () => {
  const { scene, pick, state, inventory } = setup({ mint: 2 });
  scene.draw();
  assert.ok(state.buttons.some(b => b.id === 'make'));
  const card = pick.entries.find(e => e.dataset.k === 'mixed');
  card.onclick({ stopPropagation() {} });
  assert.match(state.info, /材料不足/);
  assert.ok(state.buttons.some(b => b.id === 'herb'));
  assert.ok(!state.buttons.some(b => b.id === 'make'));
  pick.entries.find(e => e.dataset.k === 'tea_mint').onclick({ stopPropagation() {} });
  assert.ok(state.buttons.some(b => b.id === 'make'));
  delete inventory.herbs.mint;
  scene.start();
  assert.equal(scene.state, 'pick');
  assert.ok(state.buttons.some(b => b.id === 'herb'));
  assert.ok(!state.buttons.some(b => b.id === 'make'));
  assert.equal(state.writes, 0);
});
