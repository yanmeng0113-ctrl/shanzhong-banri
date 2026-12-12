const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function prepare(initialBook) {
  let stored = initialBook;
  const events = [];
  const faults = { read: false, write: false, date: '2026-11-27' };
  const store = {
    get(key, fallback) { return structuredClone(stored ?? fallback); },
    read() {
      return faults.read ? { ok: false } :
        { ok: true, found: stored !== undefined, value: structuredClone(stored) };
    },
    set(key, value) {
      assert.equal(key, 'fishbook');
      if (faults.write) return false;
      stored = JSON.parse(JSON.stringify(value));
      return true;
    }
  };
  const ui = {
    mgInfo(message) { this.message = message; },
    mgBtns(buttons) { this.buttons = buttons; },
    result(result) { events.push(['result', result.ok]); },
    toast() {}
  };
  const context = vm.createContext({
    Phaser: { Scene: class {} }, Store: store, Game: { ui },
    Sfx: { catchJingle() { events.push(['sound']); } },
    Tasks: {
      today() { return faults.date; },
      trackActivity(kind, amount, date) { events.push(['count', date]); },
      hit() { events.push(['task']); }
    }
  });
  const source = fs.readFileSync(path.join(__dirname, '../js/fishing.js'), 'utf8');
  const Scene = vm.runInContext(source + '\nFishingScene', context);
  const scene = new Scene();
  const sprite = { setDepth() { return this; }, setScale() { return this; } };
  Object.assign(scene, {
    state: 'reel', fish: { id: 'jin', name: '黄金鲤', min: 41, max: 41 },
    bar: {style:{}}, prog: {style:{}}, reelLabel: {style:{}},
    bob: {x: 0, y: 0, setVisible() {}}, line: {clear() {}}, ripple() {},
    tweens: {add() {}}, add: {image() { return sprite; }}
  });
  return { scene, events, faults, ui, book: () => stored };
}

test('鱼类图鉴写入失败时保留这次收获，重试成功才记任务、播报并放鱼', () => {
  const t = prepare({ ji: { n: 2, max: 38 } });
  t.faults.write = true;
  t.scene.land();
  assert.deepEqual(t.events, []);
  assert.match(t.ui.buttons[0].label, /重试/);
  assert.deepEqual(t.book(), { ji: { n: 2, max: 38 } });
  t.scene.recordCatch();
  t.faults.write = false;
  t.scene.fish.max = 900; // 重试使用上岸时的体长。
  t.scene.recordCatch();
  t.scene.recordCatch();
  assert.deepEqual(t.book(), { ji: { n: 2, max: 38 }, jin: { n: 1, max: 41 } });
  assert.deepEqual(t.events, [['sound'], ['count', '2026-11-27'], ['task'], ['result', true]]);
});

test('跨日重试只按钓获日计数，不会完成次日的钓鱼任务', () => {
  const t = prepare(undefined);
  t.faults.write = true;
  t.scene.land();
  t.faults.write = false;
  t.faults.date = '2026-11-28';
  t.scene.recordCatch();
  assert.deepEqual(t.events, [['sound'], ['count', '2026-11-27'], ['result', true]]);
});

test('图鉴暂不可读时不会以空图鉴覆盖旧鱼，恢复后保留原来的最大体长', () => {
  const t = prepare({ jin: { n: 3, max: 56 } });
  t.faults.read = true;
  t.scene.land();
  assert.deepEqual(t.events, []);
  t.faults.read = false;
  t.scene.recordCatch();
  assert.deepEqual(t.book(), { jin: { n: 4, max: 56 } });
  assert.equal(t.scene.lastCatch.isNew, false);
});

test('首次钓鱼可以建立图鉴，已有的异常记录保持原样', () => {
  const t = prepare(undefined);
  t.scene.land();
  assert.deepEqual(t.book(), { jin: { n: 1, max: 41 } });
  for (const original of [null, [], { jin: { n: '2', max: 45 } }]) {
    const invalid = prepare(original);
    invalid.scene.land();
    assert.deepEqual(invalid.book(), original);
    assert.deepEqual(invalid.events, []);
  }
});
