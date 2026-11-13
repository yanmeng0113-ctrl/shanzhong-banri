// 所有存档均为此进程内的可丢弃替身，绝不读取浏览器真实存档。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = name => fs.readFileSync(path.join(__dirname, '../js', name), 'utf8');
function boot(search) {
  const storage = {};
  Object.defineProperties(storage, {
    getItem: {value(key) { return Object.hasOwn(this, key) ? this[key] : null; }},
    setItem: {value(key, value) { this[key] = String(value); }},
    removeItem: {value(key) { delete this[key]; }}
  });
  storage.setItem('yq2_nick', JSON.stringify('真实存档替身'));
  storage.setItem('yq2t_nick', JSON.stringify('测试存档替身'));
  const instant = Date.parse('2026-11-12T00:00:00.000Z'); // 北京时间 08:00
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [instant])); }
    static now() { return instant; }
  }
  const context = vm.createContext({window: {}, location: {search}, localStorage: storage,
    URLSearchParams, Intl, Date: FakeDate, Phaser: {Scene: class {}}});
  vm.runInContext(source('store.js'), context);
  context.Store = context.window.Store;
  vm.runInContext(source('zen.js') + '\nglobalThis.lessonForTest = lessonNow;', context);
  return {Store: context.Store, lesson: context.lessonForTest, storage};
}

test('普通及无关查询参数保留真实命名空间和既有存档', () => {
  for (const search of ['', '?utm_source=friend']) {
    const {Store, storage} = boot(search);
    assert.equal(Store.NS, 'yq2_');
    assert.equal(Store.get('nick'), '真实存档替身');
    assert.equal(storage.yq2_nick, JSON.stringify('真实存档替身'));
  }
});

test('旧测试链接不清除任何存档，忽略测试参数并隔离后续写入', () => {
  for (const search of ['?reset', '?date=1901-01-01', '?hour=23', '?days=99', '?fastsit', '?debug',
    '?reset&date=1901-01-01&hour=23&days=99&fastsit&debug']) {
    const {Store, storage, lesson} = boot(search);
    assert.equal(Store.NS, 'yq2t_', search);
    for (const key of ['reset', 'date', 'hour', 'days', 'fastsit', 'debug']) assert.equal(Store.P.has(key), false, search + ' ' + key);
    assert.equal(storage.yq2_nick, JSON.stringify('真实存档替身'), search);
    assert.equal(storage.yq2t_nick, JSON.stringify('测试存档替身'), search);
    assert.equal(lesson(), 'morning', search);
    Store.set('nick', '新测试数据');
    assert.equal(storage.yq2_nick, JSON.stringify('真实存档替身'), search);
    assert.equal(storage.yq2t_nick, JSON.stringify('新测试数据'), search);
  }
});

test('显式 dev 独立于真实存档，reset 只清测试存档且全部参数可用', () => {
  const {Store, storage, lesson} = boot('?dev&reset&date=1901-01-01&hour=23&days=9&fastsit&debug');
  assert.equal(Store.NS, 'yq2t_');
  assert.equal(storage.yq2_nick, JSON.stringify('真实存档替身'));
  assert.equal(storage.yq2t_nick, undefined);
  assert.equal(Store.P.get('date'), '1901-01-01');
  assert.equal(Store.P.get('hour'), '23');
  assert.equal(Store.P.has('fastsit'), true);
  assert.equal(Store.P.has('debug'), true);
  assert.equal(Store.recordLogin(), 9);
  assert.equal(lesson(), 'evening');
  assert.equal(storage.yq2_nick, JSON.stringify('真实存档替身'));
});

test('单独 dev 也只使用测试存档并允许测试代码更新日期', () => {
  const {Store, storage} = boot('?dev');
  assert.equal(Store.NS, 'yq2t_');
  Store.P.set('date', '2026-11-13');
  assert.equal(Store.P.get('date'), '2026-11-13');
  Store.set('nick', '新测试数据');
  assert.equal(storage.yq2_nick, JSON.stringify('真实存档替身'));
});

test('未经 dev 开启的小时参数不能改变禅堂早晚课', () => {
  const {Store, lesson} = boot('?days=1&hour=23');
  assert.equal(Store.NS, 'yq2t_');
  assert.equal(lesson(), 'morning');
});
