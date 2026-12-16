'use strict';

// The candidate's game.js runs in an isolated CommonJS VM. No game modules are mocked.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const build = path.resolve(process.env.SHANZHONG_P0_TEST_BUILD || path.join(__dirname, '../build'));
const config = require(path.join(build, 'game.json'));
const { KEY } = require(path.join(build, 'save.js'));
const { maps } = require(path.join(build, 'fixed/maps.js'));
const { recordings } = require(path.join(build, 'fixed/meta.js'));
const { frames: actorFrames } = require(path.join(build, 'fixed/avatar-layout.js'));
const { distanceTo, fits } = require(path.join(build, 'journey.js'));
const disclaimer = '仅供放松，非宗教服务或心理治疗';

function startRuntime(options = {}) {
  const { storage = new Map(), width = 390, height = 844 } = options;
  const origin = { a: 1, d: 1, x: 0, y: 0 };
  let matrix = { ...origin };
  const stack = [];
  let frame;
  let next;
  let now = 0;
  let viewW = width;
  let viewH = height;
  const handlers = {};
  const audio = [];
  const packageRequests = [];
  const loadedPackages = new Set();
  const storageWrites = [];
  const errors = new Set();
  let failWrites = false;
  let rejectProgress = () => false;
  let failReads = !!options.failReads;
  let date = Date.parse(options.date || '2026-12-05T10:00:00+08:00');
  let keyboard = null;
  let clipboard = options.clipboard || '';

  function beginFrame() { frame = { texts: [], draws: [], arcs: [], fills: [], paths: [], strokes: [] }; }
  beginFrame();

  const ctx = {
    setTransform(a, b, c, d, x, y) { matrix = { a, d, x, y }; },
    translate(x, y) { matrix.x += x * matrix.a; matrix.y += y * matrix.d; },
    scale(a, d) { matrix.a *= a; matrix.d *= d; },
    save() { stack.push({ matrix: { ...matrix }, alpha: this.globalAlpha, dash: this.dash }); },
    restore() {
      const state = stack.pop();
      assert(state);
      matrix = state.matrix;
      this.globalAlpha = state.alpha;
      this.dash = state.dash;
    },
    rotate() {},
    beginPath() {},
    arc(x, y, radius) { frame.arcs.push({ x, y, radius }); },
    arcTo() {},
    rect() {},
    clip() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() { frame.paths.push({ color: this.fillStyle, matrix: { ...matrix } }); },
    setLineDash(value) { this.dash = value; },
    stroke() { frame.strokes.push({ color: this.strokeStyle, dash: this.dash }); },
    fillRect(...args) { frame.fills.push({args, fill: this.fillStyle, alpha: this.globalAlpha ?? 1, matrix: {...matrix}}); },
    fillText(value, x, y) {
      frame.texts.push({ value, x, y, screenX: (matrix.x + x * matrix.a) / 2,
        screenY: (matrix.y + y * matrix.d) / 2, scaled: matrix.a !== 2, font: this.font,
        color: this.fillStyle, alpha: this.globalAlpha ?? 1 });
    },
    drawImage(image, ...args) { frame.draws.push({ file: image.src, args, matrix: { ...matrix } }); }
  };
  const canvas = { getContext(type) { assert.equal(type, '2d'); return ctx; } };
  const host = {
    createCanvas() { return canvas; },
    createWebAudioContext: options.webAudio,
    createOffscreenCanvas: options.offscreen,
    getWindowInfo() {
      return { windowWidth: viewW, windowHeight: viewH, pixelRatio: 2,
        safeArea: { top: 24, bottom: viewH - 18 } };
    },
    getMenuButtonBoundingClientRect() { return { bottom: 48 }; },
    createImage() {
      return {
        set src(name) {
          assert(/^assets\/[a-z0-9_/]+\.png$/.test(name), name);
          this.file = name;
          if ((options.imageFails || new Set()).has(name)) {
            this.onerror({ message: 'fixture decode failure' });
            return;
          }
          const decode = () => {
            const data = fs.readFileSync(path.join(build, name));
            this.width = data.readUInt32BE(16);
            this.height = data.readUInt32BE(20);
            this.onload();
          };
          if (options.heldImages?.has(name)) options.heldImages.set(name, decode);
          else decode();
        },
        get src() { return this.file; }
      };
    },
    getClipboardData(request) {
      if (options.clipboardDenied) request.fail({ errno: 1026 });
      else request.success({ data: clipboard });
    },
    setClipboardData(request) {
      if (options.clipboardDenied) request.fail({ errno: 1026 });
      else { clipboard = request.data; request.success(); }
    },
    onKeyboardConfirm(callback) { handlers.KeyboardConfirm = callback; },
    onKeyboardComplete(callback) { handlers.KeyboardComplete = callback; },
    showKeyboard(options) { keyboard = options; options.success?.(); },
    hideKeyboard() { keyboard = null; handlers.KeyboardComplete?.({ value: '' }); },
    getStorageSync(key) {
      if (failReads) throw Error('fixture read failure');
      return storage.get(key) || '';
    },
    setStorageSync(key, value) {
      assert(key === KEY || key === KEY + ':progress', key);
      storageWrites.push({ key, value });
      if (failWrites || (key === KEY + ':progress' && rejectProgress(JSON.parse(value).data))) throw Error('fixture quota failure');
      storage.set(key, value);
    },
    loadSubpackage(options) {
      const pack = config.subpackages.find(p => p.name === options.name);
      assert(pack, 'Undeclared package ' + options.name);
      packageRequests.push({
        name: options.name,
        ready() {
          assert(fs.existsSync(path.join(build, pack.root, 'game.js')));
          loadedPackages.add(pack.name);
          options.success();
        },
        fail() { options.fail({ errMsg: 'fixture load error' }); }
      });
    },
    createInnerAudioContext() {
      let onPlay;
      let onError;
      const player = {
        playCount: 0, destroyed: false, paused: true, currentTime: 0,
        onPlay(callback) { onPlay = callback; },
        onEnded(callback) { this.ended = callback; },
        onError(callback) { onError = callback; },
        play() {
          const pack = config.subpackages.find(p => this.src.startsWith(p.root));
          if (pack) assert(loadedPackages.has(pack.name), 'Played unloaded subpackage');
          else assert(/^sound\/fx\/[a-z-]+\.wav$/.test(this.src), this.src);
          assert(fs.existsSync(path.join(build, this.src)), this.src);
          this.playCount += 1;
          this.paused = false;
          onPlay?.();
        },
        pause() { this.paused = true; },
        seek(value) { this.currentTime = value; },
        destroy() { this.destroyed = true; this.paused = true; },
        fail() { onError({ errMsg: 'fixture decode error' }); }
      };
      audio.push(player);
      return player;
    }
  };
  for (const event of ['TouchStart', 'TouchMove', 'TouchEnd', 'TouchCancel', 'Hide', 'Show', 'WindowResize']) {
    host['on' + event] = callback => { handlers[event] = callback; };
  }
  let entropy = options.randomSeed;
  const gameMath = Object.create(Math);
  if (entropy !== undefined) gameMath.random = () => {
    entropy ^= entropy << 13; entropy ^= entropy >>> 17; entropy ^= entropy << 5;
    return (entropy >>> 0) / 4294967296;
  };
  const context = vm.createContext({
    Math: gameMath,
    matchMedia: options.matchMedia,
    wx: host, Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [date])); }
      static now() { return date; }
    }, requestAnimationFrame(callback) { next = callback; return 1; },
    console: { error(...args) { errors.add(String(args[0])); } }
  });
  const modules = new Map();
  function load(file) {
    const relative = path.relative(build, file);
    assert(!relative.startsWith('..') && path.extname(file) === '.js');
    if (modules.has(file)) return modules.get(file).exports;
    const mod = { exports: {} };
    modules.set(file, mod);
    const body = fs.readFileSync(file, 'utf8');
    const evaluate = new vm.Script('(function(require,module,exports){\n' + body + '\n})', { filename: file })
      .runInContext(context, { timeout: 1000 });
    evaluate(spec => load(path.resolve(path.dirname(file), spec)), mod, mod.exports);
    return mod.exports;
  }

  function tick(ms = 20) {
    assert(next, 'game.js did not schedule a frame');
    let remaining = ms;
    while (remaining > 0) {
      const dt = Math.min(20, remaining);
      now += dt;
      for (const player of audio) if (!player.paused && !player.destroyed) player.currentTime += dt / 1000;
      remaining -= dt;
      const draw = next;
      next = null;
      beginFrame();
      draw(now);
      assert.equal(stack.length, 0, 'unbalanced Canvas save/restore');
    }
  }
  function touch(kind, id, x, y) {
    const t = { identifier: id, clientX: x, clientY: y };
    handlers['Touch' + kind]({ changedTouches: [t], touches: kind === 'Move' || kind === 'Start' ? [t] : [] });
  }
  function click(x, y, id = 1) {
    touch('Start', id, x, y);
    touch('End', id, x, y);
    tick();
  }
  function ui(value) {
    const label = frame.texts.find(item => item.value === value);
    assert(label, 'Missing UI ' + value + ' in ' + frame.texts.map(p => p.value).join(' / '));
    click(label.x, label.y);
  }
  function hero() {
    const call = frame.draws.find(p => p.args.length === 8 && /^assets\/(hero_sheet|looks\/\w+_walk)\.png$/.test(p.file));
    assert(call, 'Hero not rendered');
    assert.deepEqual(call.args.slice(2, 4), [actorFrames.walk.width, actorFrames.walk.height]);
    assert.deepEqual(call.args.slice(6), [48, 48], 'Walk footprint must remain unchanged');
    return { x: call.args[4] + 24, y: call.args[5] + 45, row: call.args[1] / actorFrames.walk.height };
  }
  function worldTap(x, y) {
    const bg = frame.draws.find(p => /^assets\/map_\w+\.png$/.test(p.file) &&
      p.args[0] === 0 && p.args[1] === 0 && p.args[2] === 480 && p.args[3] === 856);
    assert(bg, 'Missing actual scene art');
    const screenX = (bg.matrix.x + x * bg.matrix.a) / 2;
    const screenY = (bg.matrix.y + y * bg.matrix.d) / 2;
    assert(screenX >= 0 && screenX <= viewW && screenY > 129 && screenY < viewH - 44,
      'Target is behind UI or offscreen: ' + JSON.stringify({ x, y, screenX, screenY }));
    click(screenX, screenY);
  }
  function walk(ms, dx, dy, cancelled = false) {
    const x = viewW / 2;
    const y = viewH * .63;
    touch('Start', 1, x, y);
    touch('Move', 1, x + dx, y + dy);
    tick(ms);
    touch(cancelled ? 'Cancel' : 'End', 1, x + dx, y + dy);
    tick();
  }

  load(path.join(build, 'game.js'));
  tick();
  return {
    storage, canvas, handlers, audio, packageRequests, storageWrites, errors,
    get frame() { return frame; },
    record() { return JSON.parse(storage.get(KEY)); },
    text: value => frame.texts.some(p => p.value === value),
    touch, click, ui, tick, walk, hero, worldTap,
    setDate(value) { date = Date.parse(value); },
    setClipboard(value) { clipboard = value; },
    clipboard() { return clipboard; },
    keyboardValue() { return keyboard?.defaultValue; },
    completeKeyboard(value, confirm = true) {
      assert(keyboard, 'Native keyboard was not requested');
      keyboard = null;
      if (confirm) handlers.KeyboardConfirm?.({ value });
      handlers.KeyboardComplete?.({ value });
      tick();
    },
    setReadFailure(value) { failReads = value; },
    setWriteFailure(value) { failWrites = value; },
    rejectProgressWrite(fn) { rejectProgress = fn; },
    resize(w, h) { viewW = w; viewH = h; handlers.WindowResize({ windowWidth: w, windowHeight: h }); tick(); }
  };
}

function fixture(map, x, y, face, muted = false) {
  return JSON.stringify({ version: 1, location: { map, x, y, face }, muted });
}
const waitAudio = () => new Promise(resolve => setImmediate(resolve));
const near = (actual, expected, tolerance = .01) => assert(Math.abs(actual - expected) <= tolerance,
  'Expected ' + expected + ' ± ' + tolerance + ', got ' + actual);

function enterFresh(app) {
  app.ui('进入山中');
  if (!app.text('选择访客形象')) return;
  app.ui('填写本机昵称');
  app.completeKeyboard('合成游测');
  app.ui('男 · 短发访客');
  app.ui('确认形象并入山');
  if (app.text('先随便走走')) app.ui('先随便走走');
}

function leaveMountain(app) {
  app.ui('离开');
  if (app.text('确认离开')) app.ui('确认离开');
}

test('untouched start, first tap and exact mountain-foot spawn at both portrait sizes', () => {
  for (const [width, height] of [[390, 844], [375, 667]]) {
    const sentinel = 'keep browser save and other game data';
    const storage = new Map([['existing-unrelated-key', sentinel]]);
    const app = startRuntime({ storage, width, height });
    assert(app.text('山中半日') && app.text(disclaimer));
    assert.equal(app.storageWrites.length, 0);
    assert.equal(app.packageRequests.length, 0);
    enterFresh(app);
    assert(app.text('地图') && app.text('静音') && app.text('离开'));
    assert.deepEqual(app.record().location, { map: 'foot', x: 240, y: 780, face: 'up' });
    assert.deepEqual(app.hero(), { x: 240, y: 780, row: 3 });
    assert.equal(app.canvas.width, width * 2);
    assert.equal(storage.get('existing-unrelated-key'), sentinel);
    assert.equal(app.errors.size, 0);
  }
});

test('joystick threshold, scaled speed, facing, owner on multi-touch, release and cancel', () => {
  const app = startRuntime();
  enterFresh(app);
  app.touch('Start', 1, 195, 545);
  app.touch('Move', 1, 195, 535);
  app.tick(600);
  assert.equal(app.hero().y, 780);
  app.touch('Move', 1, 195, 522.5);
  app.tick(1000);
  near(app.hero().y, 744, 1);
  app.touch('Start', 2, 82, 672);
  app.touch('End', 2, 82, 672);
  app.tick(500);
  near(app.hero().y, 726, 1);
  app.touch('End', 1, 195, 522.5);
  const released = app.record().location;
  app.tick(2000);
  near(app.hero().y, released.y, 0.51);
  near(released.y, 726);

  app.touch('Start', 3, 195, 545);
  app.touch('Move', 3, 150, 545);
  app.tick(600);
  app.handlers.TouchCancel({ changedTouches: [], touches: [] });
  const cancelled = app.record().location;
  app.tick(1000);
  near(cancelled.x, 196.8);
  assert.equal(cancelled.face, 'left');
  near(app.hero().x, cancelled.x, 0.51);
  assert.equal(app.hero().row, 1);
});

test('actual H5 foot bridge crosses at y=316 and the waterfall and bank block walking', () => {
  const app = startRuntime();
  enterFresh(app);
  app.walk(3900, 0, -50);
  near(app.record().location.y, 499.2);
  app.worldTap(172, 380);
  app.tick(3800);
  app.worldTap(172, 316);
  app.tick(1800);
  assert.deepEqual(app.hero(), { x: 172, y: 316, row: 3 });
  app.walk(1600, 48, 0);
  let location = app.record().location;
  near(location.x, 287.2);
  near(location.y, 316);
  assert.equal(location.face, 'right');
  app.walk(660, -48, 0);
  near(app.record().location.x, 239.68);
  app.walk(1200, 0, 47);
  location = app.record().location;
  assert(location.y > 319 && location.y <= 322, JSON.stringify(location));
  assert(fits(maps.foot, location.x, location.y));

  const bank = startRuntime();
  enterFresh(bank);
  bank.walk(1000, 45, 0);
  bank.walk(2200, 45, 0);
  const p = bank.record().location;
  assert(p.x <= 473 && fits(maps.foot, p.x, p.y), JSON.stringify(p));
});

test('tap navigation uses H5 corridor to reach other side of the bridge', () => {
  const app = startRuntime({ storage: new Map([[KEY, fixture('foot', 172, 316, 'up')]]) });
  app.ui('继续入山');
  app.worldTap(284, 316);
  for (let t = 0; t < 28; t += 1) {
    app.tick(100);
    assert(app.hero().y >= 313 && app.hero().y <= 322);
  }
  near(app.hero().x, 284, 2);
  assert.equal(app.hero().row, 2);
});

function awaitMap(app, map) {
  for (let elapsed = 0; elapsed < 720 && app.record().location.map !== map; elapsed += 20) app.tick(20);
  assert.equal(app.record().location.map, map);
}

test('mountain foot auto-enters and returns from the real home gate', () => {
  const app = startRuntime();
  enterFresh(app);
  app.walk(1400, 50, -50);
  awaitMap(app, 'home');
  assert.deepEqual(app.record().location, { map: 'home', x: 240, y: 750, face: 'up' });
  assert(app.text('我的家园'));
  assert(app.frame.draws.some(draw => draw.file === 'assets/map_home.png'));
  app.tick(1200);
  assert.equal(app.record().location.map, 'home');
  app.walk(1200, 0, 48);
  awaitMap(app, 'foot');
  assert.deepEqual(app.record().location, { map: 'foot', x: 270, y: 750, face: 'down' });
});

test('east gate opens by proximity and return gate is latched until the player steps away', () => {
  const app = startRuntime({ storage: new Map([[KEY, fixture('court', 425, 575, 'right')]]) });
  app.ui('继续入山');
  assert(app.text('靠近进入 · 东院 · 抄经堂'));
  app.walk(600, 48, 0);
  awaitMap(app, 'east');
  assert.deepEqual(app.record().location, { map: 'east', x: 62, y: 522, face: 'right' });
  app.walk(300, 0, -45);
  assert.equal(app.record().location.map, 'east');
  app.walk(800, 0, 45);
  const west = maps.east.hotspots.find(p => p.id === 'westgate');
  assert(distanceTo(app.record().location, west) > 18);
  app.walk(850, 0, -45);
  awaitMap(app, 'court');
  assert.deepEqual(app.record().location, { map: 'court', x: 440, y: 566, face: 'left' });
});

test('map names, position marker, zoom/pan and return do not move or write the player', () => {
  const app = startRuntime();
  enterFresh(app);
  app.walk(800, 0, -46);
  const saved = app.record();
  app.ui('地图');
  assert(app.text('山中地图') && app.text('山脚岔路口 · 你在这里'));
  for (const name of ['山门外', '山脚', '云栖小院', '东院', '青崖小观', '家园']) assert(app.text(name), name);
  app.ui('以后可去 · 家园与田');
  assert(app.text('进入我的小屋 · 再登录 2 天') && app.text('照看我的田 · 再登录 6 天'));
  app.ui('以后可去 · 家园与田');
  assert(app.frame.arcs.some(p => p.radius > 12), 'Map marker has no highlight');
  const thumbnail = () => app.frame.draws.find(p => p.file === 'assets/map_foot.png' && p.args[2] < 150).matrix;
  const first = thumbnail();
  const writes = app.storageWrites.length;
  app.ui('＋');
  app.ui('＋');
  const zoomed = thumbnail();
  assert(zoomed.a > first.a);
  app.touch('Start', 1, 195, 484);
  app.touch('Move', 1, 274, 482);
  app.tick(700);
  app.touch('End', 1, 274, 482);
  app.tick();
  const panned = thumbnail();
  assert(panned.x > zoomed.x + 20);
  app.ui('还原');
  const reset = thumbnail();
  assert.deepEqual(reset, first);
  app.ui('返回');
  assert(app.text('地图'));
  assert.equal(app.storageWrites.length, writes);
  assert.deepEqual(app.record(), saved);
  near(app.hero().y, saved.location.y, .51);
});

test('hide cancels motion, saves and a fresh VM cold-start reads location, facing and mute', () => {
  const app = startRuntime();
  enterFresh(app);
  app.touch('Start', 1, 195, 538);
  app.touch('Move', 1, 235, 501);
  app.tick(760);
  app.handlers.Hide();
  const before = app.record().location;
  app.tick(1500);
  app.handlers.Show();
  app.tick(750);
  near(app.hero().x, before.x, .51);
  near(app.hero().y, before.y, .51);
  app.ui('静音');
  const previous = app.record();
  const cold = startRuntime({ storage: app.storage, width: 375, height: 667 });
  assert(cold.text('继续入山') && cold.text('开声音'));
  assert.equal(cold.storageWrites.length, 0);
  cold.ui('继续入山');
  assert.deepEqual(cold.record(), previous);
  near(cold.hero().x, before.x, .51);
  near(cold.hero().y, before.y, .51);
});

test('corrupt record and read failure leave the original bytes intact', () => {
  for (const raw of ['{partial', fixture('foot', 214, 444, 'right'), fixture('__proto__', 214, 444, 'up')]) {
    const storage = new Map([[KEY, raw]]);
    const app = startRuntime({ storage });
    assert(app.text('测试存档无法读取，原记录已保留'));
    app.ui('进入山中');
    assert.equal(app.hero().x, 240);
    app.walk(800, 0, -46);
    leaveMountain(app);
    assert.equal(storage.get(KEY), raw);
    assert.equal(app.storageWrites.length, 0);
  }
  const raw = fixture('foot', 240, 780, 'up');
  const storage = new Map([[KEY, raw]]);
  const failed = startRuntime({ storage, failReads: true });
  failed.ui('进入山中');
  failed.setReadFailure(false);
  failed.walk(760, 0, -48);
  assert.equal(storage.get(KEY), raw);
  assert.equal(failed.storageWrites.length, 0);
});

test('write failure preserves a prior good record, retry persists and clears the warning', () => {
  const raw = fixture('foot', 240, 780, 'up');
  const storage = new Map([[KEY, raw]]);
  const app = startRuntime({ storage });
  app.setWriteFailure(true);
  app.ui('继续入山');
  app.walk(720, 0, -48);
  assert.equal(storage.get(KEY), raw);
  assert(app.text('本次位置未保存，可继续游玩'));
  app.setWriteFailure(false);
  leaveMountain(app);
  assert(!app.text('本次位置未保存，可继续游玩'));
  assert(app.record().location.y < 740);
});

test('missing first scene decode produces a retry button and never enters before readiness', () => {
  const imageFails = new Set(['assets/map_foot.png']);
  const app = startRuntime({ imageFails });
  assert(!app.text('进入山中'));
  assert(app.text('未能载入山中风景'));
  assert.equal(app.storageWrites.length, 0);
  imageFails.clear();
  app.ui('重试加载');
  enterFresh(app);
  assert.equal(app.record().location.map, 'foot');
});

test('rotation/resize cancels an active drag and leaves updated touch targets', () => {
  const app = startRuntime();
  enterFresh(app);
  app.touch('Start', 1, 195, 540);
  app.touch('Move', 1, 195, 488);
  app.tick(500);
  const before = app.hero();
  app.resize(375, 667);
  app.tick(1000);
  assert.deepEqual(app.hero(), before);
  assert.equal(app.canvas.height, 1334);
  app.ui('地图');
  app.ui('返回');
  assert.deepEqual(app.hero(), before);
});

test('recorded scene music loads only after the gesture; mute and hide stop pending and active players', async () => {
  const app = startRuntime({ storage: new Map([[KEY, fixture('home', 240, 750, 'up')]]) });
  assert.equal(app.audio.length + app.packageRequests.length, 0);
  app.ui('继续入山');
  assert.deepEqual(app.packageRequests.map(p => p.name), ['audio-home']);
  app.ui('静音');
  app.packageRequests[0].ready();
  await waitAudio();
  assert.equal(app.audio.length, 0);
  app.ui('开声音');
  await waitAudio();
  assert.equal(app.packageRequests.length, 1);
  assert.equal(app.audio[0].src, recordings.home.file);
  assert.equal(app.audio[0].volume, 0);
  app.tick(1250);
  near(app.audio[0].volume, .225, .00001);
  app.tick(1250);
  assert.equal(app.audio[0].volume, .45);
  assert.equal(app.audio[0].loop, true);
  assert.equal(app.audio[0].playCount, 1);
  app.handlers.Hide();
  assert(app.audio[0].destroyed);
  app.handlers.Show();
  await waitAudio();
  assert.equal(app.audio[1].playCount, 1);
  leaveMountain(app);
  assert(app.audio[1].destroyed);
  assert.equal(app.errors.size, 0);
});

test('subpackage and audio decode failures expose a retry without blocking exploration', async () => {
  const app = startRuntime({ storage: new Map([[KEY, fixture('dao', 238, 800, 'up')]]) });
  app.ui('继续入山');
  assert.equal(app.packageRequests[0].name, 'audio-dao');
  app.packageRequests[0].fail();
  await waitAudio();
  app.tick();
  assert(app.text('重试背景音乐'));
  app.walk(620, 0, -50);
  assert(app.record().location.y < 775);
  app.ui('重试背景音乐');
  app.packageRequests[1].ready();
  await waitAudio();
  app.tick(2500);
  assert.equal(app.audio[0].volume, .159);
  app.audio[0].fail();
  app.tick();
  app.ui('重试背景音乐');
  await waitAudio();
  assert(app.audio[0].destroyed);
  assert.equal(app.audio[1].src, recordings.dao.file);
  assert.equal(app.audio[1].playCount, 1);
});

test('both mountain forks and the outer courtyard gate use the fixed transfers', () => {
  const left = startRuntime({ storage: new Map([[KEY, fixture('foot', 108, 158, 'up')]]) });
  left.ui('继续入山');
  left.walk(420, 0, -50);
  awaitMap(left, 'outer');
  assert.deepEqual(left.record().location, { map: 'outer', x: 220, y: 800, face: 'up' });

  const outer = startRuntime({ storage: new Map([[KEY, fixture('outer', 196, 276, 'up')]]) });
  outer.ui('继续入山');
  outer.walk(470, 0, -50);
  awaitMap(outer, 'court');
  assert.deepEqual(outer.record().location, { map: 'court', x: 240, y: 780, face: 'up' });
  outer.walk(580, 0, 48);
  awaitMap(outer, 'outer');
  assert.deepEqual(outer.record().location, { map: 'outer', x: 188, y: 270, face: 'down' });

  const right = startRuntime({ storage: new Map([[KEY, fixture('foot', 414, 188, 'up')]]) });
  right.ui('继续入山');
  right.walk(420, 0, -50);
  awaitMap(right, 'dao');
  assert.deepEqual(right.record().location, { map: 'dao', x: 238, y: 800, face: 'up' });
  right.walk(450, 0, 50);
  awaitMap(right, 'foot');
  assert.deepEqual(right.record().location, { map: 'foot', x: 414, y: 176, face: 'down' });
  right.tick(1100);
  assert.equal(right.record().location.map, 'foot');
});

test('courtyard pond bank blocks feet and the fixed wooden platform remains reachable', () => {
  const app = startRuntime({ storage: new Map([[KEY, fixture('court', 159, 579, 'left')]]) });
  app.ui('继续入山');
  app.walk(1050, -50, 0);
  let p = app.record().location;
  assert(p.x >= 139 && p.x < 141, JSON.stringify(p));
  app.walk(715, 0, 50);
  app.walk(1020, -50, 0);
  p = app.record().location;
  assert(p.y > 617 && p.y < 635, JSON.stringify(p));
  assert(p.x >= 93 && p.x < 95, JSON.stringify(p));
  assert(fits(maps.court, p.x, p.y));
});

function followTap(app, x, y, duration) {
  app.worldTap(x, y);
  let blocked = app.text('那里过不去');
  for (let elapsed = 0; elapsed < duration; elapsed += 80) {
    app.tick(80);
    blocked = blocked || app.text('那里过不去');
  }
  return { blocked, saved: app.record() };
}

for (const [side, startX, goalX] of [['east', 172, 284], ['west', 284, 172]]) {
  test('bridge edge tap reaches the ' + side + ' side without a false blocked message', () => {
    const app = startRuntime({ storage: new Map([[KEY, fixture('foot', startX, 316, 'up', true)]]) });
    app.ui('继续入山');
    const { blocked, saved } = followTap(app, goalX, 315.75, 3000);
    near(saved.location.x, goalX, .51);
    assert.equal(blocked, false, 'Reached the far side, but displayed 那里过不去');
    near(saved.location.y, 315.75, .02);
    const cold = startRuntime({ storage: app.storage });
    assert(cold.text('继续入山') && cold.text('开声音'));
    cold.ui('继续入山');
    assert.deepEqual(cold.record(), saved);
    near(cold.hero().x, goalX, .51);
  });
}

test('bridge bank tap completes an accessible final step even when the nearest grid point is over 5.76 px away', () => {
  const app = startRuntime({ storage: new Map([[KEY, fixture('foot', 155, 345, 'up')]]) });
  app.ui('继续入山');
  const { blocked, saved } = followTap(app, 285, 350, 4600);
  assert.equal(blocked, false, 'The bank is walkable with the actual foot body');
  near(saved.location.x, 285, .02);
  near(saved.location.y, 350, .02);
});

test('bridge water and its near edge still reject taps', () => {
  for (const target of [[236, 322.5], [238, 348], [250, 350]]) {
    const app = startRuntime({ storage: new Map([[KEY, fixture('foot', 172, 316, 'right')]]) });
    app.ui('继续入山');
    const { blocked, saved } = followTap(app, ...target, 3300);
    assert.equal(blocked, true, 'Blocked water should still show feedback');
    assert(saved.location.y <= 322, 'Player entered the waterfall barrier');
    assert(fits(maps.foot, saved.location.x, saved.location.y));
  }
});

test('east gate tap still uses the hotspot approach and opens east court', () => {
  const app = startRuntime({ storage: new Map([[KEY, fixture('court', 425, 575, 'right')]]) });
  app.ui('继续入山');
  const { blocked, saved } = followTap(app, 460, 571, 1200);
  assert.equal(blocked, false);
  assert.deepEqual(saved.location, { map: 'east', x: 62, y: 522, face: 'right' });
});


test('safe bridge endpoints complete without collisions at varying frame intervals', () => {
  const { Journey } = require(path.join(build, 'journey.js'));
  for (const [start, goal] of [
    [{ x: 172, y: 316 }, { x: 284, y: 315.75 }],
    [{ x: 284, y: 316 }, { x: 172, y: 315.75 }],
    [{ x: 155, y: 345 }, { x: 285, y: 350 }]
  ]) {
    for (const ms of [1, 16, 33, 50]) {
      const journey = new Journey({ map: 'foot', ...start, face: 'up' });
      journey.navigate(goal);
      let note = '';
      for (let t = 0; journey.route && t < 8000; t += ms) {
        note = journey.advance(ms, { x: 0, y: 0 }).note || note;
        assert(fits(journey.nav, journey.hero.x, journey.hero.y));
      }
      assert.equal(journey.route, null);
      assert.equal(note, '');
      near(journey.hero.x, goal.x, .02);
      near(journey.hero.y, goal.y, .02);
    }
  }
});

test('blocked shore and water destinations preserve collision feedback at varying frame intervals', () => {
  const { Journey } = require(path.join(build, 'journey.js'));
  for (const goal of [{ x: 280, y: 350 }, { x: 250, y: 350 }, { x: 236, y: 322.5 }]) {
    for (const ms of [16, 33, 50]) {
      const journey = new Journey({ map: 'foot', x: 155, y: 345, face: 'up' });
      journey.navigate(goal);
      let note = '';
      for (let t = 0; journey.route && t < 8000; t += ms) {
        note = journey.advance(ms, { x: 0, y: 0 }).note || note;
        assert(fits(journey.nav, journey.hero.x, journey.hero.y));
      }
      assert.equal(journey.route, null);
      assert.equal(note, '那里过不去');
      assert(Math.hypot(journey.hero.x - goal.x, journey.hero.y - goal.y) > .01);
    }
  }
});

function activityStorage(map, x, y, muted = true) {
  return new Map([[KEY, fixture(map, x, y, 'up', muted)]]);
}

function progress(app) {
  const record = app.storage.get(KEY + ':progress');
  return record ? JSON.parse(record).data : {};
}

function confirmOutcome(app, why, receipts = [], title = '完成了') {
  assert(app.text('好的'), 'Missing result card: ' + why);
  const drawn = app.frame.texts.map(item => item.value);
  assert(drawn.includes(title), 'Wrong result title: ' + why);
  for (const line of [why, ...receipts]) {
    assert(drawn.includes(line) || drawn.join('').includes(line), 'Missing result text: ' + line);
  }
  const saved = app.storage.get(KEY + ':progress');
  const position = app.record().location;
  app.click(4, 300);
  assert(app.text('好的'));
  app.ui('离开');
  app.ui('继续逛逛');
  assert(app.text('好的'), 'Canceling exit must preserve the result');
  app.ui('好的');
  assert(!app.text('好的'));
  assert.equal(app.storage.get(KEY + ':progress'), saved, 'Confirming must not book the result again');
  assert.deepEqual(app.record().location, position);
}

function touchArt(app, file, xFraction = .5, yFraction = .5) {
  const image = app.frame.draws.find(p => p.file === file);
  assert(image && image.args.length === 4, 'Missing activity art ' + file);
  const [x, y, w, h] = image.args;
  const t = image.matrix;
  app.click((t.x + (x + w * xFraction) * t.a) / 2, (t.y + (y + h * yFraction) * t.d) / 2);
}

function activityArt(app, file) {
  const call = app.frame.draws.find(p => p.file === file);
  assert(call);
  const [x, y, w, h] = call.args;
  const t = call.matrix;
  return { x: (t.x + x * t.a) / 2, y: (t.y + y * t.d) / 2, w: w * t.a / 2, h: h * t.d / 2 };
}

function enterMuyu(options = {}) {
  const app = startRuntime({ storage: activityStorage('court', 240, 352), ...options });
  app.ui('继续入山');
  openHallAction(app);
  assert(app.frame.draws.some(p => p.file === 'assets/bg_hall.png'));
  return app;
}

function openHallAction(app) {
  if (!app.text('佛堂 · 敲木鱼祈福')) {
    app.worldTap(240, 280);
    app.tick(1200);
  }
  app.ui('佛堂 · 敲木鱼祈福');
}

function choosePrayer(app, name, relation = '家人') {
  app.ui('名字或称呼');
  app.completeKeyboard(name);
  app.ui(relation);
  app.ui('确认对象');
}

test('P1 the real hall can be opened via the centered action when already nearby', () => {
  const app = startRuntime({ storage: activityStorage('court', 198, 314) });
  app.ui('继续入山');
  const action = app.frame.texts.find(p => p.value === '佛堂 · 敲木鱼祈福');
  assert(action && action.x === 195 && action.y < 215, 'No centered hall action near the entrance');
  app.ui('佛堂 · 敲木鱼祈福');
  assert(app.frame.draws.some(p => p.file === 'assets/bg_hall.png'));
  const before = app.record();
  app.ui('结束活动');
  assert.equal(app.record().location.map, 'court');
  assert.deepEqual(app.record().location, before.location);
});

test('P1 woodfish requires a subject, candle is counted once, and names and counts survive cold start', () => {
  const app = enterMuyu();
  touchArt(app, 'assets/spr/muyu.png');
  assert.equal(progress(app).prayer_v1, undefined);
  assert(app.text('先写下你想为谁敲，再敲木鱼。'));
  choosePrayer(app, '  合成  家人  ');
  app.ui('点一盏烛');
  assert(app.text('烛火已点亮'));
  app.ui('烛火已点亮');
  for (let i = 0; i < 10; i++) touchArt(app, 'assets/spr/muyu.png');
  const saved = progress(app);
  assert.deepEqual(saved.prayer_v1.people[0], {
    id: 1, name: '合成 家人', relation: 'family', hits: 10, papers: 0, candles: 1
  });
  assert.equal(saved.muyu_counts.today, 10);
  assert.equal(saved.muyu_counts.total, 10);
  assert(app.text('今日敲击 10 次 · 累计敲击 10 次'));
  const cold = enterMuyu({ storage: app.storage });
  cold.ui('选一位已有对象');
  cold.ui('合成 家人（家人）');
  touchArt(cold, 'assets/spr/muyu.png');
  assert.equal(progress(cold).prayer_v1.people[0].hits, 11);
  assert.equal(progress(cold).prayer_v1.people.length, 1);
});

test('P1 midnight resets only the daily woodfish count and a write failure counts neither hit nor candle', () => {
  const app = enterMuyu({ date: '2026-12-05T23:59:59+08:00' });
  choosePrayer(app, '合成朋友', '朋友');
  touchArt(app, 'assets/spr/muyu.png');
  const original = app.storage.get(KEY + ':progress');
  app.setWriteFailure(true);
  app.ui('点一盏烛');
  touchArt(app, 'assets/spr/muyu.png');
  assert.equal(app.storage.get(KEY + ':progress'), original);
  assert(app.text('未能保存，本次未计数、未扣道具，请重试。'));
  app.setWriteFailure(false);
  app.setDate('2026-12-06T00:00:02+08:00');
  touchArt(app, 'assets/spr/muyu.png');
  const saved = progress(app);
  assert.equal(saved.prayer_v1.people[0].hits, 2);
  assert.deepEqual(saved.muyu_counts, { v: 1, date: '2026-12-06', today: 1, total: 2 });
});

function openCopy(app) {
  app.ui('继续入山');
  app.ui('入抄经堂 · 抄一句');
  assert(app.frame.draws.some(p => p.file === 'assets/bg_copy.png'));
}

function tapTile(app, value) {
  const found = app.frame.texts.filter(p => p.value === value && p.alpha === 1).sort((a, b) => b.y - a.y)[0];
  assert(found, 'Missing character tile ' + value);
  app.click(found.x, found.y);
}

const copyData = JSON.parse(fs.readFileSync(path.join(
  __dirname, '../../v2/data/copy_lines.json'), 'utf8'));

test('P21 copy puts full-width art, guide characters on the sheet, and next near the safe footer', () => {
  for (const [width, height] of [[390, 844], [375, 667]]) {
    const app = startRuntime({ storage: activityStorage('east', 240, 322), width, height });
    openCopy(app);
    const art = activityArt(app, 'assets/bg_copy.png');
    assert(Math.abs(art.w - width) < 1, 'The desk should be full width in portrait');
    const first = copyData.lines[0].text;
    const lead = app.frame.texts.find(p => p.value === first[0] && p.font?.startsWith(width / 10 + 'px '));
    assert(lead && lead.y > art.y && lead.y < art.y + art.h, 'Guide characters belong on the image');
    const close = app.frame.texts.find(p => p.value === '结束活动');
    const hint = app.frame.texts.find(p => p.value.startsWith('按顺序轻触纸面'));
    assert(hint.y - 11 >= close.y + 20, 'The two header rows need separate space');
    for (const char of first) tapTile(app, char);
    app.ui('好的');
    const next = app.frame.texts.find(p => p.value === '再抄一句');
    assert(next && next.y > height - 107 && next.y < height - 44, 'Next should sit above the safe footer');
    assert.equal(app.frame.texts.find(p => p.value === first[0] && p.font === lead.font).y, lead.y);
    app.ui('再抄一句');
    assert.equal(progress(app).copy_idx, 1);
    assert.equal(progress(app).copied, 1);
  }
});

test('P20 copy completion blocks room actions and confirmation stays in the same room', () => {
  const app = startRuntime({ storage: activityStorage('east', 240, 322), width: 375, height: 667 });
  openCopy(app);
  const exit = app.frame.texts.find(item => item.value === '结束活动');
  const line = copyData.lines[0].text;
  for (const char of line) tapTile(app, char);
  assert(app.text('完成了') && app.text('好的'), 'Copy completion must show a result card');
  assert(app.text('抄成一句：「' + line + '」') && app.text('累计抄了 1 句'));
  const writes = app.storageWrites.length;
  app.click(exit.x, exit.y);
  app.ui('再抄一句');
  assert(app.text('好的'));
  assert(app.text('开声音') && app.text('离开'));
  app.ui('好的');
  assert(!app.text('好的') && app.frame.draws.some(item => item.file === 'assets/bg_copy.png'));
  assert.equal(app.storageWrites.length, writes);
  assert.equal(progress(app).copied, 1);
  app.ui('再抄一句');
  assert.equal(progress(app).copy_idx, 1);
  assert.equal(progress(app).copied, 1);
});

test('P1 copy uses verified characters, rejects wrong order, records one completion, and rotates lines', () => {
  const app = startRuntime({ storage: activityStorage('east', 240, 322), width: 375, height: 667 });
  openCopy(app);
  assert(app.text(copyData.source));
  const [first, second] = copyData.lines;
  const [initial, wrong] = [...first.text];
  tapTile(app, wrong);
  assert(app.text('这一格是「' + initial + '」，照着淡红的底字找找看'));
  assert.equal(progress(app).copied, undefined);
  for (const char of first.text) tapTile(app, char);
  assert.equal(progress(app).copied, 1);
  assert.equal(progress(app).journal_today.copies[0].text, first.text);
  app.ui('好的');
  assert(app.text('再抄一句'));
  app.ui('再抄一句');
  assert.equal(progress(app).copy_idx, 1);
  for (const char of second.text) tapTile(app, char);
  assert.equal(progress(app).copied, 2);
  const cold = startRuntime({ storage: app.storage, width: 375, height: 667 });
  openCopy(cold);
  assert.equal(progress(cold).copy_idx, 1);
  assert.equal(progress(cold).copied, 2);
});

test('P1 court and east BGM keep the same player through their activities and map return', async () => {
  for (const [map, xy, label, pack] of [
    ['court', [240, 352], '佛堂 · 敲木鱼祈福', 'audio-court'],
    ['east', [240, 322], '入抄经堂 · 抄一句', 'audio-east']
  ]) {
    const app = startRuntime({ storage: activityStorage(map, ...xy, false) });
    app.ui('继续入山');
    assert.equal(app.packageRequests[0].name, pack);
    app.packageRequests[0].ready();
    await waitAudio();
    const bgm = app.audio[0];
    assert(bgm && bgm.playCount === 1);
    if (map === 'court') openHallAction(app);
    else app.ui(label);
    app.ui('地图');
    app.ui('返回');
    app.ui('结束活动');
    assert.equal(app.audio.length, 1);
    assert.equal(bgm.playCount, 1);
    assert.equal(bgm.destroyed, false);
    app.ui('静音');
    assert.equal(bgm.destroyed, true);
  }
});

test('P1 activity art failure presents a real retry and leaves map and mute controls usable', () => {
  const imageFails = new Set(['assets/bg_copy.png']);
  const app = startRuntime({ storage: activityStorage('east', 240, 322), imageFails });
  app.ui('继续入山');
  app.ui('入抄经堂 · 抄一句');
  assert(app.text('活动画面未能载入'));
  app.ui('地图');
  app.ui('返回');
  imageFails.clear();
  app.ui('重试活动画面');
  assert(app.frame.draws.some(p => p.file === 'assets/bg_copy.png'));
  assert(app.text('开声音'));
});

test('P1 a real wooden-fish press uses the shipped cue and total mute stops it', async () => {
  const app = enterMuyu({ storage: activityStorage('court', 240, 352, false) });
  app.packageRequests[0].ready();
  await waitAudio();
  choosePrayer(app, '声音测试');
  touchArt(app, 'assets/spr/muyu.png');
  const cue = app.audio.find(sound => sound.src === 'sound/fx/tok.wav');
  assert(cue && cue.playCount === 1);
  assert.equal(progress(app).prayer_v1.people[0].hits, 1);
  app.ui('静音');
  assert(app.audio.every(sound => sound.destroyed));
  const count = app.audio.length;
  touchArt(app, 'assets/spr/muyu.png');
  assert.equal(app.audio.length, count);
  assert.equal(progress(app).prayer_v1.people[0].hits, 2);
});

test('P1 canceling the name keyboard creates no record and a later confirm can recover', () => {
  const app = enterMuyu({ width: 375, height: 667 });
  app.ui('名字或称呼');
  app.completeKeyboard('未提交的称呼', false);
  app.ui('确认对象');
  assert.equal(progress(app).prayer_v1, undefined);
  choosePrayer(app, '确认后的称呼', '其他');
  assert.equal(progress(app).prayer_v1.people[0].relation, 'other');
});

function enterEastRoom(app, label, image) {
  app.ui('继续入山');
  app.ui(label);
  assert(app.frame.draws.some(p => p.file === image));
  return app;
}

const zenAction = '入禅堂 · 静坐';
const rainAction = '进竹林 · 听雨';

function readyZenForResult(priorSeconds) {
  const storage = activityStorage('east', 401, 404);
  storage.set(KEY + ':progress', JSON.stringify({ version: 1, data: {
    sit_total: priorSeconds, sit_by: { zen: priorSeconds },
    daily: { date: '2026-12-05', ids: ['zen', 'copy', 'dao'], done: {} }
  } }));
  const app = enterEastRoom(startRuntime({ storage, width: 375, height: 667 }), zenAction, 'assets/bg_zen.png');
  app.ui('坐上蒲团');
  return app;
}

test('P22 a short Zen session confirms in the hall, then allows another sit or return without a second write', () => {
  const app = readyZenForResult(20);
  const position = app.record().location;
  app.tick(1200);
  app.ui('起身');
  assert(app.text('还差一点') && app.text('好的'), 'A short Zen session needs its result dialog');
  assert(app.text('这次坐了 1 秒，满一分钟会记入今日小事'));
  assert(app.text('本次 1 秒') && app.text('累计 21 秒'));
  assert(app.text('每日任务还没完成 · 在禅堂静坐满一分钟（0/3）'));
  assert.equal(progress(app).sit_by.zen, 21);
  const writes = app.storageWrites.length;
  app.ui('再坐一会儿');
  assert(app.text('好的') && !app.text('坐上蒲团'));
  app.ui('好的');
  assert(!app.text('好的') && app.frame.draws.some(d => d.file === 'assets/bg_zen.png'));
  assert.equal(app.storageWrites.length, writes);
  app.ui('再坐一会儿');
  assert(app.text('坐上蒲团'));
  app.ui('结束活动');
  assert(app.text(zenAction));
  assert.deepEqual(app.record().location, position);
  const cold = enterEastRoom(startRuntime({ storage: app.storage }), zenAction, 'assets/bg_zen.png');
  assert(cold.text('累计静坐 21 秒'));
});

test('P22 a full minute in Zen shows success, both durations, and the completed daily task', () => {
  const app = readyZenForResult(0);
  app.tick(60100);
  app.ui('起身');
  assert(app.text('完成了') && app.text('好的'), 'A full Zen session needs its success dialog');
  assert(app.text('静坐满了一分钟'));
  assert(app.text('本次 1 分 0 秒') && app.text('累计 1 分 0 秒'));
  assert(app.text('每日任务已打勾 · 在禅堂静坐满一分钟（1/3）'));
  assert.equal(progress(app).sit_total, 60);
  assert.equal(progress(app).daily.done.zen, true);
  const beforeConfirm = app.storageWrites.length;
  app.ui('好的');
  assert.equal(app.storageWrites.length, beforeConfirm);
  assert(app.text('再坐一会儿'));
});

test('P21 rain fills the portrait playfield and its action remains above the safe footer', () => {
  const app = enterEastRoom(startRuntime({ storage: activityStorage('east', 257, 604), width: 375, height: 667 }),
    rainAction, 'assets/bg_rain.png');
  const art = activityArt(app, 'assets/bg_rain.png');
  assert(art.x <= 0 && art.y <= 0 && art.x + art.w >= 375 && art.y + art.h >= 623, 'Rain should cover the playfield');
  const start = app.frame.texts.find(p => p.value === '开始静坐');
  assert(start && start.y > 560 && start.y < 623);
  app.ui('开始静坐');
  assert(app.text('起身'));
});

test('P21 the short-screen Zen seat and exit occupy separate touch zones', () => {
  const app = enterEastRoom(startRuntime({ storage: activityStorage('east', 401, 404), width: 375, height: 667 }),
    zenAction, 'assets/bg_zen.png');
  assert(activityArt(app, 'assets/bg_zen.png').w >= 374, 'The hall should span the short-screen width');
  const seat = app.frame.texts.find(p => p.value === '坐上蒲团');
  const exit = app.frame.texts.find(p => p.value === '结束活动');
  assert(seat && exit && seat.y > 555 && exit.y < 150, 'The seat and exit must not share a footer row');
  app.ui('坐上蒲团');
  assert(app.text('起身'));
});

test('P21 the short-screen wooden fish shares a larger playfield with the separate name panel', () => {
  const app = enterMuyu({ width: 375, height: 667 });
  const art = activityArt(app, 'assets/bg_hall.png');
  const name = app.frame.texts.find(p => p.value === '名字或称呼');
  assert(art.w >= 337 && name.y >= art.y + art.h, 'The name panel must leave the wooden fish visible');
  choosePrayer(app, '合成小屏');
  touchArt(app, 'assets/spr/muyu.png');
  assert.equal(progress(app).muyu_counts.today, 1);
});

test('P20 rising from rain shows the recorded session and confirmation returns to the same east courtyard', () => {
  const app = enterEastRoom(startRuntime({ storage: activityStorage('east', 257, 604), width: 375, height: 667 }),
    rainAction, 'assets/bg_rain.png');
  const exit = app.frame.texts.find(item => item.value === '结束活动');
  const location = app.record().location;
  app.ui('开始静坐');
  app.tick(4000);
  app.ui('起身');
  assert(app.text('起身了') && app.text('好的'), 'Rising must show a result card');
  assert(app.text('起身了 · 本次 4 秒') && app.text('累计静坐 4 秒'));
  const writes = app.storageWrites.length;
  app.click(exit.x, exit.y);
  app.ui('再听一会儿');
  assert(app.text('好的'));
  app.ui('好的');
  assert(app.text(rainAction) && !app.text('好的'));
  assert.deepEqual(app.record().location, location);
  assert.equal(app.storageWrites.length, writes);
  assert.equal(progress(app).sit_by.rain, 4);
});

test('P20 rain timeout shows the same confirmation path without recording twice', () => {
  const app = enterEastRoom(startRuntime({ storage: activityStorage('east', 257, 604) }),
    rainAction, 'assets/bg_rain.png');
  app.ui('5 分钟');
  app.ui('开始静坐');
  app.tick(300200);
  assert(app.text('时间到了') && app.text('好的'), 'Timeout must show a result card');
  assert(app.frame.texts.map(item => item.value).join('').includes('时间到了，慢慢睁开眼睛 · 本次 5 分 0 秒'));
  assert(app.text('累计静坐 5 分 0 秒'));
  const writes = app.storageWrites.length;
  app.ui('好的');
  assert(app.text(rainAction) && !app.text('好的'));
  assert.equal(app.storageWrites.length, writes);
  assert.equal(progress(app).sit_by.rain, 300);
});

test('P2 morning Zen reads all 52 Heart Sutra characters without voice and keeps its timed session', () => {
  const contexts = [];
  const app = enterEastRoom(startRuntime({ storage: activityStorage('east', 401, 404, false),
    width: 320, height: 568, webAudio: audioProbe(contexts) }),
    zenAction, 'assets/bg_zen.png');
  const shown = () => app.frame.texts
    .filter(item => ['#fff0d1', '#ffe6a6', '#b79d71'].includes(item.color) && /^\p{Script=Han}$/u.test(item.value));
  const text = () => shown().map(item => item.value).join('');
  const highlight = () => shown().findIndex(item => item.color === '#ffe6a6');
  assert(app.text('早课默认《心经》'));
  assert(app.text('静读 · CBETA T0251 唐 玄奘 译'));
  assert(app.text('♫ 禅堂 · 程序配乐'));
  assert(contexts[0].starts.includes(130.8), 'Zen drone must be active');
  const first = '观自在菩萨行深般若波罗蜜多时';
  assert.equal(text(), first);
  app.ui('坐上蒲团');
  app.tick(1150);
  assert.equal(highlight(), 0);
  assert(app.frame.draws.some(p => p.file === 'assets/hero_sit.png' && p.args[0] === 96 && p.args[2] === 96 && p.args[3] === 126));
  app.ui('地图');
  app.tick(5000);
  app.ui('返回');
  assert.equal(highlight(), 0);
  app.tick(550);
  assert(highlight() > 0);
  app.ui('静音');
  assert(app.text('♫ 禅堂 · 已静音'));
  const before = highlight();
  app.handlers.Hide();
  app.tick(5000);
  app.handlers.Show();
  app.tick();
  assert.equal(highlight(), before);
  app.ui('开声音');
  assert(app.text('♫ 禅堂 · 程序配乐'));
  const verses = [text()];
  for (let t = 0; t < 26000 && verses.length < 5; t += 200) {
    app.tick(200);
    if (text() !== verses.at(-1)) verses.push(text());
  }
  assert.deepEqual(verses, [first, '照见五蕴皆空度一切苦厄', '舍利子色不异空空不异色', '色即是空空即是色', '受想行识亦复如是']);
  assert.equal(verses.join('').length, 52);
  app.ui('起身');
  assert.equal(progress(app).sit_by.zen, 25);
  assert.equal(progress(app).sit_total, progress(app).sit_by.zen);
  assert(!app.packageRequests.some(p => p.name === 'activity-audio'));
  assert(!app.audio.some(player => /\/chant\//.test(player.src || '')));
  app.ui('好的');
  app.ui('再坐一会儿');
  assert.equal(text(), first);
  assert.equal(highlight(), -1);
});

test('P2 evening Zen reads the Rebirth Dharani silently and keeps the chosen lesson after cold reopen', () => {
  const options = {
    storage: activityStorage('east', 401, 404),
    date: '2026-12-05T21:00:00+08:00'
  };
  const app = enterEastRoom(startRuntime(options), zenAction, 'assets/bg_zen.png');
  assert(app.text('晚课默认《往生咒》'));
  assert(app.text('静读 · CBETA T0368 刘宋 求那跋陀罗 译'));
  assert(!app.packageRequests.some(p => p.name === 'activity-audio'));
  app.ui('呼吸光圈：开');
  app.ui('坐上蒲团');
  app.tick(1300);
  assert(app.frame.texts.some(item => item.value === '南' && item.color === '#ffe6a6'));
  app.ui('地图');
  app.tick(5000);
  app.ui('返回');
  assert(app.frame.texts.some(item => item.value === '南' && item.color === '#ffe6a6'));
  app.ui('起身');
  assert.equal(progress(app).sit_by.zen, 1);
  assert(!app.audio.some(player => /\/chant\//.test(player.src || '')));
  app.ui('好的');
  app.ui('再坐一会儿');
  app.ui('经：往生咒');
  assert.equal(progress(app).zen_sutra_evening, 'xinjing');
  const cold = enterEastRoom(startRuntime(options), zenAction, 'assets/bg_zen.png');
  assert(cold.text('晚课 · 已选《心经》'));
  assert(cold.text('呼吸光圈：关'));
  assert(cold.text('静读 · CBETA T0251 唐 玄奘 译'));
  assert(!cold.packageRequests.some(p => p.name === 'activity-audio'));
});

test('P2 rain plays the source recording only and falls back to the east track upon leaving', async () => {
  const app = enterEastRoom(startRuntime({ storage: activityStorage('east', 257, 604, false) }),
    rainAction, 'assets/bg_rain.png');
  const request = app.packageRequests.find(p => p.name === 'activity-audio');
  assert(request && app.text('雨声正在载入'));
  request.fail();
  await waitAudio();
  app.tick();
  app.ui('重试雨声');
  app.packageRequests.filter(p => p.name === 'activity-audio')[1].ready();
  await waitAudio();
  app.tick();
  const rain = app.audio.find(p => p.src.endsWith('/ambient/rain-loop.mp3'));
  assert(rain && rain.loop && rain.volume === .22);
  const east = app.packageRequests.find(p => p.name === 'audio-east');
  east.ready();
  await waitAudio();
  assert(!app.audio.some(sound => sound.src === recordings.east.file));
  app.ui('开始静坐');
  app.tick(1200);
  app.ui('起身');
  assert.equal(progress(app).sit_by.rain, 1);
  app.ui('好的');
  await waitAudio();
  assert(rain.destroyed);
  assert(app.audio.some(sound => sound.src === recordings.east.file && !sound.destroyed));
});

test('P2 a five-minute rain session saves exactly once at completion and reads back the choice', () => {
  const storage = activityStorage('east', 257, 604);
  const app = enterEastRoom(startRuntime({ storage }), rainAction, 'assets/bg_rain.png');
  app.ui('5 分钟');
  app.ui('开始静坐');
  app.tick(299800);
  assert(app.text('起身'));
  app.tick(400);
  assert(app.frame.texts.map(item => item.value).join('').includes('时间到了，慢慢睁开眼睛 · 本次 5 分 0 秒'));
  app.ui('好的');
  assert.equal(progress(app).sit_by.rain, 300);
  assert.equal(progress(app).sit_total, 300);
  const cold = enterEastRoom(startRuntime({ storage }), rainAction, 'assets/bg_rain.png');
  assert.equal(progress(cold).rain_mins, 5);
  assert(cold.text('累计静坐 5 分 0 秒'));
});

function homeStorage(x, y, priorDays, data = {}) {
  const storage = activityStorage('home', x, y);
  const login_dates = Array.from({ length: priorDays }, (_, i) => '2026-11-' + String(20 + i));
  storage.set(KEY + ':progress', JSON.stringify({ version: 1, data: { login_dates, ...data } }));
  return storage;
}

test('P20 the home map states the remaining login days and keeps locked entries disabled', () => {
  const app = startRuntime({ storage: homeStorage(240, 650, 2), width: 375, height: 667 });
  app.ui('继续入山');
  app.ui('地图');
  assert(app.text('进入我的小屋'), 'The third login day should unlock the hut');
  const field = app.frame.texts.find(item => item.value === '照看我的田 · 再登录 4 天');
  assert(field, 'The map must say 再登录 4 天 for the field on the third day');
  const saved = app.record();
  app.click(field.x, field.y);
  assert(app.text('山中地图'));
  assert.deepEqual(app.record(), saved);
});

function boardPoint(app, x, y) {
  const background = app.frame.fills.find(record => record.args.join(',') === '0,0,320,300' &&
    ['#e6d5b5', '#b7c99a'].includes(record.fill));
  assert(background, 'The real home activity board is not rendered');
  return [(background.matrix.x + x * background.matrix.a) / 2, (background.matrix.y + y * background.matrix.d) / 2];
}
function onBoard(app, x, y) { app.click(...boardPoint(app, x, y)); }

test('P3 login is counted per Beijing date and the hut opens only on day three', () => {
  const app = startRuntime({ storage: homeStorage(240, 650, 1) });
  app.ui('继续入山');
  app.ui('进入我的小屋');
  assert(app.text('还差 1 天解锁小屋，明天再来'));
  leaveMountain(app);
  app.ui('继续入山');
  assert.equal(progress(app).login_dates.length, 2);
  leaveMountain(app);
  app.setDate('2026-12-06T00:00:00+08:00');
  app.ui('继续入山');
  app.ui('进入我的小屋');
  assert(app.text('进去看看'));
  app.ui('进去看看');
  assert(progress(app).hut_seen);
});

test('P3 the earned copy memento can be placed, dragged, cold-read and returned without consuming the memento', () => {
  const storage = homeStorage(240, 650, 2, { copied: 1 });
  const app = startRuntime({ storage, width: 375, height: 667 });
  app.ui('继续入山');
  app.ui('进入我的小屋');
  app.ui('跳过');
  app.ui('抄写纪念卷');
  onBoard(app, 25, 113);
  assert.deepEqual(progress(app).hut_layout.placements.copy, { x: 0, y: 0 });
  const from = boardPoint(app, 25, 113), to = boardPoint(app, 61, 149);
  app.touch('Start', 1, ...from);
  app.touch('Move', 1, ...to);
  app.touch('End', 1, ...to);
  app.tick();
  assert.deepEqual(progress(app).hut_layout.placements.copy, { x: 2, y: 2 });
  const cold = startRuntime({ storage });
  cold.ui('继续入山');
  cold.ui('进入我的小屋');
  assert(cold.text('卷'));
  onBoard(cold, 61, 149);
  cold.ui('收回');
  assert.deepEqual(progress(cold).hut_layout.placements, {});
  assert.equal(progress(cold).copied, 1);
});

test('P3 private field is locked on day six and only harvests across Beijing midnight', () => {
  const storage = homeStorage(240, 357, 5);
  const app = startRuntime({ storage, date: '2026-12-05T23:59:55+08:00' });
  app.ui('继续入山');
  app.ui('照看我的田');
  assert(app.text('还差 1 天解锁田地，明天再来'));
  leaveMountain(app);
  app.setDate('2026-12-06T00:00:00+08:00');
  app.ui('继续入山');
  app.ui('照看我的田');
  app.ui('开始种植');
  app.ui('薄荷');
  onBoard(app, 65, 106);
  confirmOutcome(app, '种下了薄荷', ['苗已经冒出来了', '明天北京时间 0:00 后可以收']);
  app.ui('浇水');
  onBoard(app, 65, 106);
  assert.deepEqual(progress(app).field_plots[0], { herb: 'mint', date: '2026-12-06', water: true });
  assert.equal(progress(app).inv, undefined);
  app.setDate('2026-12-07T00:00:00+08:00');
  app.tick(1020);
  onBoard(app, 65, 106);
  assert.equal(progress(app).field_plots[0], null);
  confirmOutcome(app, '收获了薄荷', ['药材 +2，已放入山中记', '可以拿去丹房']);
  onBoard(app, 65, 106);
  assert.deepEqual(progress(app).field_plots[0], { herb: 'mint', date: '2026-12-07', water: false });
  assert.equal(progress(app).inv.herbs.mint, 2);
  assert.equal(progress(app).field_harvest_txn, null);
  confirmOutcome(app, '种下了薄荷');
  app.ui('结束活动');
  assert.deepEqual(app.record().location, { map: 'home', x: 240, y: 357, face: 'up' });
});

test('P3 a partially saved field harvest is recovered once on the next visit', () => {
  const storage = homeStorage(240, 357, 7, {
    field_seen: true,
    field_plots: [{ herb: 'mint', date: '2026-12-04', water: false }, null, null, null, null, null]
  });
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.ui('照看我的田');
  app.rejectProgressWrite(data => data.inv?.herbs.mint === 2);
  onBoard(app, 65, 106);
  assert(progress(app).field_harvest_txn);
  assert.equal(progress(app).inv, undefined);
  const cold = startRuntime({ storage });
  cold.ui('继续入山');
  cold.ui('照看我的田');
  assert.equal(progress(cold).field_harvest_txn, null);
  assert.equal(progress(cold).inv.herbs.mint, 2);
  confirmOutcome(cold, '已恢复收获：薄荷', ['药材 +2，已放入山中记']);
  cold.ui('结束活动');
  cold.ui('照看我的田');
  assert.equal(progress(cold).inv.herbs.mint, 2);
});

const originalSaveScript = fs.readFileSync(path.join(__dirname,
  '../../v2/js/save.js'), 'utf8');
const webSave = {};
vm.runInNewContext(originalSaveScript.slice(0, originalSaveScript.indexOf('const by=id=>')) +
    'window.codec = {encode,decode};})();', { window: webSave, MAPS: maps, TextEncoder, TextDecoder, btoa, atob });
const transferData = {
  nick: '网页合成游客',
  login_dates: ['2026-12-02', '2026-12-03', '2026-12-04'],
  last_pos: { map: 'east', x: 240, y: 322, face: 'left' },
  mute: true,
  copied: 4,
  fishbook: { sample: { n: 2, max: 80 } },
  visited: ['foot', 'east']
};
const transfer = webSave.codec.encode(transferData);
const saveKey = KEY + ':progress';

test('official host clipboard write denial offers the exact web-compatible code for manual copy', () => {
  const storage = homeStorage(240, 650, 3, { nick: '导出合成档', copied: 4 });
  const original = new Map(storage);
  const app = startRuntime({ storage, clipboardDenied: true });
  app.ui('存档');
  app.ui('生成存档串');
  app.ui('复制存档串');
  app.ui('手动复制存档串');
  const exported = app.keyboardValue();
  assert.equal(webSave.codec.decode(exported).nick, '导出合成档');
  assert.equal(webSave.codec.decode(exported).copied, 4);
  app.completeKeyboard('edited');
  assert.deepEqual(storage, original);
  app.ui('手动复制存档串');
  assert.equal(app.keyboardValue(), exported);
});

test('official host node setters receive the native WebAudio node', () => {
  const { AudioDevice } = require(path.join(build, 'program-audio.js'));
  const buffers = new WeakMap();
  class NativeConvolver {
    constructor() { buffers.set(this, null); }
    set buffer(value) {
      if (!buffers.has(this)) throw new TypeError('Illegal invocation');
      buffers.set(this, value);
    }
  }
  const node = new NativeConvolver();
  const device = new AudioDevice({ createWebAudioContext: () => ({ createConvolver: () => node }) });
  const impulse = {};
  device.open().createConvolver().buffer = impulse;
  assert.equal(buffers.get(node), impulse);
});

test('official host clipboard denial allows manual preview, cancellation and confirmed import', () => {
  const storage = homeStorage(240, 650, 3, { nick: '原合成档' });
  const baseline = new Map(storage);
  const app = startRuntime({ storage, clipboardDenied: true });
  app.ui('存档');
  app.ui('预览剪贴板存档');
  app.ui('手动粘贴存档串');
  app.completeKeyboard(transfer, false);
  assert(!app.text('请粘贴存档串，点完成后预览。'));
  assert.deepEqual(storage, baseline);
  app.ui('手动粘贴存档串');
  app.completeKeyboard('YQ2.1.x');
  assert(!app.text('确认导入'));
  assert.deepEqual(storage, baseline);
  app.ui('手动粘贴存档串');
  app.completeKeyboard(transfer);
  assert(app.text('可导入：「网页合成游客」 · 3 个登录日'));
  app.ui('取消');
  assert.deepEqual(storage, baseline);
  app.ui('手动粘贴存档串');
  app.completeKeyboard(transfer);
  app.ui('确认导入');
  assert.deepEqual(progress(app), transferData);
});

test('P4 preview, damaged clipboard and cancel leave both the original position and progress byte-identical', () => {
  const storage = homeStorage(240, 650, 3, { nick: '微信合成档', copied: 1 });
  const old = new Map(storage);
  const app = startRuntime({ storage, clipboard: transfer });
  app.ui('存档');
  app.ui('预览剪贴板存档');
  assert(app.text('可导入：「网页合成游客」 · 3 个登录日'));
  assert.deepEqual(storage, old);
  app.ui('取消');
  assert.deepEqual(storage, old);
  app.setClipboard('YQ2.1.x');
  app.ui('预览剪贴板存档');
  assert(app.text('存档串不完整或损坏，原记录未改动。'));
  assert(!app.text('确认导入'));
  assert.deepEqual(storage, old);
});

test('P4 confirmed web import cold-starts at the imported position and can swap back without losing either book', () => {
  const storage = homeStorage(240, 650, 2, { nick: '微信合成档', copied: 1 });
  const formerBytes = storage.get(KEY);
  const app = startRuntime({ storage, clipboard: transfer });
  app.ui('存档');
  app.ui('预览剪贴板存档');
  app.ui('确认导入');
  assert.equal(storage.get(KEY), formerBytes);
  assert.deepEqual(progress(app), transferData);
  const cold = startRuntime({ storage });
  assert(cold.text('继续入山') && cold.text('开声音') && cold.text('东院 · 抄经堂'));
  cold.ui('继续入山');
  near(cold.hero().x, 240, .01);
  assert.equal(cold.hero().row, 1);
  cold.ui('地图');
  cold.ui('存档');
  cold.ui('恢复上一份');
  cold.ui('确认恢复');
  assert.equal(progress(cold).nick, '微信合成档');
  assert.deepEqual(progress(cold).last_pos, { map: 'home', x: 240, y: 650, face: 'up' });
  cold.ui('存档');
  cold.ui('恢复上一份');
  cold.ui('确认恢复');
  assert.equal(progress(cold).copied, 4);
  assert.deepEqual(progress(cold).fishbook, transferData.fishbook);
});

test('P4 failing the single profile switch leaves the former record active', () => {
  const storage = homeStorage(240, 650, 2, { nick: '微信合成档', copied: 1 });
  const before = storage.get(saveKey);
  const previousPosition = storage.get(KEY);
  const app = startRuntime({ storage, clipboard: transfer });
  app.ui('存档');
  app.ui('预览剪贴板存档');
  app.setWriteFailure(true);
  app.ui('确认导入');
  assert(app.text('未能切换，原记录已保留。'));
  assert.equal(storage.get(saveKey), before);
  assert.equal(storage.get(KEY), previousPosition);
  assert(app.text('确认导入'));
});

test('P4 exported clipboard is accepted by the fixed web decoder, including untouched extension fields', () => {
  const storage = homeStorage(240, 650, 2, { nick: '微信合成档', copied: 1, other_progress: { key: 9 } });
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.ui('地图');
  app.ui('存档');
  app.ui('生成存档串');
  app.ui('复制存档串');
  assert(app.clipboard().startsWith('YQ2.1.'));
  const decoded = JSON.parse(JSON.stringify(webSave.codec.decode(app.clipboard())));
  assert.equal(decoded.nick, '微信合成档');
  assert.equal(decoded.login_dates.length, 3);
  assert.deepEqual(decoded.last_pos, { map: 'home', x: 240, y: 650, face: 'up' });
  assert.deepEqual(decoded.other_progress, { key: 9 });
  assert.equal(decoded.mute, true);
});

const dailyData = JSON.parse(fs.readFileSync(path.join(
  __dirname, '../../v2/texts/daily_lines.json'), 'utf8'));
const dailyNick = '合成访客';
const paperDate = '2026-12-05';
function webIndex(text, count) {
  let hash = 2166136261;
  for (const character of text) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return (hash >>> 0) % count;
}
function cardRecord(date, prefix) {
  return { date, ...dailyData.lines[webIndex(prefix + date, dailyData.lines.length)],
    rank: ['吉', '小吉', '大吉'][webIndex('stamp-' + date + '\0' + dailyNick, 3)] };
}

test('P5 forest herbs use the fixed daily inventory rule and never award a second herb on the same day', () => {
  const app = startRuntime({ storage: activityStorage('foot', 78, 670) });
  app.ui('继续入山');
  app.ui('路边采一把草药（每天一次）');
  assert.equal(progress(app).inv.wildDate, paperDate);
  assert.equal(Object.values(progress(app).inv.herbs).reduce((a,b) => a+b), 1);
  app.ui('路边采一把草药（每天一次）');
  assert(app.text('今天已经采过了，明天再来'));
  assert.equal(Object.values(progress(app).inv.herbs).reduce((a,b) => a+b), 1);
  app.setDate('2026-12-06T00:00:00+08:00');
  app.ui('路边采一把草药（每天一次）');
  assert.equal(Object.values(progress(app).inv.herbs).reduce((a,b) => a+b), 2);
});

test('P5 courtyard burner and hall bamboo tube share one original daily slip and stamp at the top right', () => {
  const storage = activityStorage('court', 240, 352);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { nick: dailyNick } }));
  const app = startRuntime({ storage, width: 375, height: 667 });
  app.ui('继续入山');
  app.ui('香炉旁 · 求签');
  const expected = cardRecord(paperDate, 'slip-');
  assert.deepEqual(progress(app).slipbook, [expected]);
  assert(app.text('纸签寄语，仅供放松。每天一张。'));
  const stamp = app.frame.texts.filter(t => [...expected.rank].includes(t.value) && t.x > 270);
  assert.deepEqual(stamp.map(s => s.value), [...expected.rank]);
  app.ui('收下');
  app.worldTap(240, 280);
  app.tick(1200);
  app.ui('佛堂 · 敲木鱼祈福');
  touchArt(app, 'assets/bg_hall.png', 58 / 320, 210 / 320);
  assert(app.text('今日已求，明日再来'));
  assert.deepEqual(progress(app).slipbook, [expected]);
  app.ui('收下');
  assert(app.frame.draws.some(p => p.file === 'assets/bg_hall.png'));
});

test('P5 invalid or unwritable paper data remains intact, and daily line uses its distinct fixed seed', () => {
  const storage = activityStorage('dao', 178, 323);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { nick: dailyNick } }));
  const app = startRuntime({ storage });
  app.ui('继续入山');
  const before = storage.get(saveKey);
  app.setWriteFailure(true);
  app.ui('香炉前 · 取今日一句');
  assert(app.text('今日一句未能保存，请检查浏览器存储后重试。'));
  assert.equal(storage.get(saveKey), before);
  app.setWriteFailure(false);
  app.ui('重试');
  assert.deepEqual(progress(app).qian, cardRecord(paperDate, 'qx-'));
  assert(app.text('纸签寄语，仅供放松。每天按日期换一句。'));
});

function enterBell(options = {}) {
  const app = startRuntime({ storage: activityStorage('court', 403, 590), ...options });
  app.ui('继续入山');
  app.ui('上钟亭 · 撞钟');
  return app;
}

function chargeBell(app, hold, cancel = false) {
  const bg = app.frame.draws.find(row => row.file === 'assets/bg_bell.png');
  assert(bg, 'The original bell room did not render');
  const t = bg.matrix;
  const x = (t.x + 160 * t.a) / 2, y = (t.y + 145 * t.d) / 2;
  app.touch('Start', 1, x, y);
  app.tick(hold);
  app.touch(cancel ? 'Cancel' : 'End', 1, x, y);
  app.tick(1050);
}

test('P6 bell charge keeps the source timing and gold range, logs three hits and saves one complete round', () => {
  const app = enterBell({ width: 375, height: 667 });
  chargeBell(app, 300);
  assert(app.frame.texts.some(t => t.value.includes('轻了')));
  assert.equal(progress(app).journal_today.bell, 1);
  assert.equal(progress(app).bell_total, undefined);
  chargeBell(app, 650);
  assert(app.frame.texts.some(t => t.value.includes('浑厚')));
  chargeBell(app, 880);
  assert(app.text('再撞三声'));
  assert(app.text('最好的一声：「浑厚」'));
  assert.equal(progress(app).journal_today.bell, 3);
  assert.equal(progress(app).bell_total, 3);
  chargeBell(app, 650);
  assert.equal(progress(app).bell_total, 3);
  confirmOutcome(app, '三声钟响，余音还在山谷里', ['最好的一声：「浑厚」', '金区 72%–90%', '累计撞钟 3 声']);
  app.ui('再撞三声');
  assert(!app.text('最好的一声：「浑厚」'));
  assert.equal(progress(app).bell_total, 3);
});

test('P6 canceled bell gestures never strike, and a cold reopen keeps the completed record', () => {
  const app = enterBell();
  chargeBell(app, 650, true);
  assert.equal(progress(app).journal_today, undefined);
  for (let i = 0; i < 3; i++) chargeBell(app, 650);
  confirmOutcome(app, '三声钟响，余音还在山谷里');
  app.ui('结束活动');
  const cold = enterBell({ storage: app.storage });
  assert.equal(progress(cold).bell_total, 3);
  assert.equal(progress(cold).journal_today.bell, 3);
});

test('P6 bell asset retry remains reachable within the portrait layout', () => {
  const imageFails = new Set(['assets/bg_bell.png']);
  const app = enterBell({ imageFails, width: 375, height: 667 });
  assert(app.text('活动画面未能载入'));
  imageFails.clear();
  app.ui('重试活动画面');
  assert(app.frame.draws.some(row => row.file === 'assets/bg_bell.png'));
});

test('P6 bell plays a power-dependent signal and mute disconnects its live gain', () => {
  const contexts = [];
  const makeAudio = () => {
    const starts = [];
    const param = () => ({ value: 0, setValueAtTime(value) { this.value = value; },
      linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
    const node = props => ({ ...props, connect(other) { return other; },
      start() { starts.push(this.frequency?.value ?? 'noise'); }, stop() {} });
    const context = {
      starts, destination: {}, sampleRate: 16000, currentTime: 0, closed: false, gains: [],
      createOscillator: () => node({ frequency: param() }),
      createGain() { const gain = node({ gain: param() }); this.gains.push(gain); return gain; },
      createBufferSource: () => node({}),
      createBiquadFilter: () => node({ frequency: param(), Q: param() }),
      createBuffer(channels, length) { const data = new Float32Array(length); return { getChannelData: () => data }; },
      close() { this.closed = true; }
    };
    contexts.push(context);
    return context;
  };
  const app = enterBell({ storage: activityStorage('court', 403, 590, false), webAudio: makeAudio });
  chargeBell(app, 650);
  assert.equal(contexts.length, 1);
  assert(contexts[0].starts.includes(98));
  assert(contexts[0].starts.includes(49));
  const audioGraph = contexts[0];
  app.ui('静音');
  assert(audioGraph.closed && audioGraph.gains[0].gain.value === 0);
  chargeBell(app, 650);
  assert.equal(contexts.length, 1);
});

function sweepFixture() {
  const app = startRuntime({ storage: activityStorage('court', 120, 514), randomSeed: 71344 });
  app.ui('继续入山');
  app.ui('拿起扫帚 · 扫落叶');
  return app;
}
function sweepArt(app) {
  const map = app.frame.draws.find(item => item.file === 'assets/map_court.png');
  assert(map, 'The real courtyard map is absent');
  return map.matrix;
}
function sweepScreen(app, p) {
  const t = sweepArt(app);
  return [(t.x + p.x * t.a) / 2, (t.y + p.y * t.d) / 2];
}
function dragBroom(app, from, to, wait = 370) {
  app.touch('Start', 1, ...sweepScreen(app, from));
  const steps = Math.max(2, Math.ceil(wait / 20));
  for (let i = 1; i <= steps; i++) {
    const point = { x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps };
    app.touch('Move', 1, ...sweepScreen(app, point));
    app.tick(20);
  }
  app.touch('End', 1, ...sweepScreen(app, to));
  app.tick(150);
}

test('P7 sweep uses the actual courtyard, requires landed leaves and writes one sixteen-leaf completion', () => {
  const app = sweepFixture();
  assert(app.text('还剩 16 片落叶'));
  dragBroom(app, {x: 280, y: 490}, {x: 300, y: 500}, 40);
  assert(app.text('还剩 16 片落叶'));
  app.tick(5200);
  const pile = {x: 300, y: 500};
  for (let turn = 0; turn < 96 && !app.text('再扫一次'); turn++) {
    const map = sweepArt(app);
    const visible = app.frame.draws.filter(d => /leaf_(brown|ginkgo)\.png$/.test(d.file))
      .map(d => ({ x: (d.matrix.x - map.x) / map.a, y: (d.matrix.y - map.y) / map.d }))
      .filter(p => Math.hypot(p.x - pile.x, p.y - pile.y) >= 28);
    assert(visible.length, 'No live leaves remained while sweep was incomplete');
    const distance = p => Math.hypot(p.x - pile.x, p.y - pile.y);
    visible.sort((a,b) => distance(b) - distance(a));
    const leaf = visible[0], ratio = Math.max(0, 24 / distance(leaf));
    const before = {
      x: Math.max(101, Math.min(329, leaf.x + (leaf.x - pile.x) * ratio)),
      y: Math.max(371, Math.min(529, leaf.y + (leaf.y - pile.y) * ratio))
    };
    dragBroom(app, before, pile);
  }
  assert(app.text('再扫一次'), 'The touch journey did not collect all sixteen leaves: ' + app.frame.texts.map(t=>t.value).join(' | '));
  assert.equal(progress(app).sweep_clean, 1);
  assert(progress(app).sweep_best >= 1);
  app.tick(1200);
  assert.equal(progress(app).sweep_clean, 1);
  confirmOutcome(app, '落叶扫净了', ['庭院清净 +1（累计 1）', '寄语：']);
  app.ui('再扫一次');
  assert(app.text('还剩 16 片落叶'));
  assert.equal(progress(app).sweep_clean, 1);
});

function enterFishing(storage = activityStorage('court', 105, 638)) {
  const app = startRuntime({ storage, randomSeed: 21453 });
  app.ui('继续入山');
  app.ui('坐下钓鱼');
  return app;
}
function bite(app) {
  app.ui('抛竿');
  for (let i = 0; i < 56 && !app.text('起竿！'); i++) app.tick(100);
  assert(app.text('起竿！'));
}

test('P8 a lost six-second bite returns to cast with the original collection unchanged', () => {
  const app = enterFishing();
  assert(app.text('鱼类图鉴'));
  bite(app);
  app.tick(6100);
  assert(app.text('这次没赶上起竿，鱼儿游走了'));
  assert.equal(progress(app).fishbook, undefined);
  confirmOutcome(app, '这次没赶上起竿，鱼儿游走了',
    ['这次没有新的收获', '歇一歇，再试一竿。浮漂下沉后 6 秒内点「起竿」，按住或松开让绿框罩住鱼。'], '还差一点');
  assert(app.text('抛竿'));
});

function landFishByTouch(app) {
  bite(app);
  app.ui('起竿！');
  let holding = false;
  const landed = () => app.text('再钓一竿') || app.text('重试记录这条鱼');
  for (let i = 0; i < 400 && !landed(); i++) {
    const zone = app.frame.fills.find(r => ['#9fdcaacc', '#7fb38a77'].includes(r.fill));
    const fish = app.frame.fills.find(r => r.fill === '#e9b440' && r.args[2] === 12 && r.args[3] === 10);
    assert(zone && fish, 'Missing live reel meter');
    const needsLift = zone.args[1] + zone.args[3] / 2 > fish.args[1] + 5;
    if (needsLift !== holding) {
      app.touch(needsLift ? 'Start' : 'End', 1, 195, 435);
      holding = needsLift;
    }
    app.tick(20);
  }
  if (holding) app.touch('End', 1, 195, 435);
  app.tick();
  assert(landed());
}

test('P8 touch hold/release lands a fish, stores length/count and unlocks exactly one of the fixed book portraits', () => {
  const app = enterFishing();
  app.ui('鱼类图鉴');
  assert.equal(app.frame.draws.filter(d => /_sil\.png$/.test(d.file)).length, 5);
  app.ui('返回池塘');
  landFishByTouch(app);
  const scores = Object.values(progress(app).fishbook);
  assert.equal(scores.length, 1);
  assert.equal(scores[0].n, 1);
  assert(scores[0].max >= 4 && scores[0].max <= 60);
  confirmOutcome(app, '轻轻把鱼放回池中', ['鱼类图鉴 +1 · 新记录', '体长 ' + scores[0].max + ' cm', '鱼类图鉴 1 / 5']);
  app.ui('鱼类图鉴');
  assert.equal(app.frame.draws.filter(d => /_sil\.png$/.test(d.file)).length, 4);
  assert(app.text('已收集 1 / 5 种'));
});

function daoStart(label, xy, data = {}) {
  const storage = activityStorage('dao', ...xy);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { coach_done: 1, ...data } }));
  const app = startRuntime({ storage, width: 375, height: 667 });
  app.ui('继续入山');
  app.ui(label);
  return app;
}

function daoPlot(app, x = 72, y = 394) {
  const bg = app.frame.draws.find(d => d.file === 'assets/map_dao.png');
  assert(bg, 'Missing the fixed Herb map');
  app.click((bg.matrix.x + x * bg.matrix.a) / 2, (bg.matrix.y + y * bg.matrix.d) / 2);
}

test('P9 Herb grants the four starter herbs once, waters its own bed and only harvests after Beijing midnight', () => {
  const app = daoStart('药圃 · 种药采药', [142, 470]);
  assert.deepEqual(progress(app).inv.herbs, { mint: 1, ju: 1, ai: 1, jyh: 1 });
  app.ui('薄荷');
  daoPlot(app);
  confirmOutcome(app, '种下了薄荷', ['苗已经冒出来了', '再登录 1 天可收（浇水后也一样）']);
  app.ui('浇水');
  daoPlot(app);
  assert.deepEqual(progress(app).plots[0], { herb: 'mint', date: '2026-12-05', water: true });
  assert.equal(progress(app).inv.herbs.mint, 1);
  assert.equal(progress(app).field_plots, undefined);
  app.setDate('2026-12-06T00:00:00+08:00');
  app.tick(50);
  daoPlot(app);
  assert.equal(progress(app).plots[0], null);
  assert.equal(progress(app).inv.herbs.mint, 3);
  assert.equal(progress(app).herb_harvest, 1);
  assert.equal(progress(app).herb_txn, null);
  confirmOutcome(app, '收获了薄荷', ['药材 +2（山中记里现在有 3 份）', '可以拿去丹房煮茶或缝香囊']);
  app.ui('结束活动');
  app.ui('药圃 · 种药采药');
  assert.deepEqual(progress(app).inv.herbs, { mint: 3, ju: 1, ai: 1, jyh: 1 });
});

test('P9 Herb resumes a partial inventory write once and applies the harvest on the original date', () => {
  const app = daoStart('药圃 · 种药采药', [142, 470], {
    herb_starter: 1,
    plots: [{ herb: 'ju', date: '2026-12-04', water: false }, null, null],
    inv: { herbs: {}, goods: {} }
  });
  app.rejectProgressWrite(data => data.inv?.herbs.ju === 2);
  daoPlot(app);
  assert(app.text('重试保存'));
  assert(progress(app).herb_txn);
  assert.equal(progress(app).inv.herbs.ju, undefined);
  app.rejectProgressWrite(() => false);
  app.ui('重试保存');
  assert.equal(progress(app).herb_txn, null);
  assert.equal(progress(app).inv.herbs.ju, 2);
  assert.equal(progress(app).herb_harvest, 1);
  confirmOutcome(app, '已恢复收获：菊', ['药材 +2，已放入山中记']);
  app.ui('结束活动');
  app.ui('药圃 · 种药采药');
  assert.equal(progress(app).inv.herbs.ju, 2);
  assert.equal(progress(app).herb_harvest, 1);
});

test('P9 Dan requires six touches at the correct object and retries storage without a second ingredient charge', () => {
  const app = daoStart('丹房 · 煮茶缝香囊', [105, 350], {
    inv: { herbs: { mint: 3, ai: 2 }, goods: {} }
  });
  app.ui('薄荷茶');
  app.ui('开始做薄荷茶');
  touchArt(app, 'assets/bg_dan.png', .22, .50);
  assert(app.text('点炉子扇火，把水烧开（0/6）'));
  for (let i = 0; i < 5; i++) touchArt(app, 'assets/bg_dan.png', 160 / 320, 190 / 320);
  assert.equal(progress(app).inv.herbs.mint, 3);
  app.rejectProgressWrite(data => data.inv?.goods.tea_mint === 1);
  touchArt(app, 'assets/bg_dan.png', 160 / 320, 190 / 320);
  assert(app.text('重试保存'));
  assert.equal(progress(app).inv.herbs.mint, 3);
  assert.equal(progress(app).inv.goods.tea_mint, undefined);
  app.rejectProgressWrite(() => false);
  app.ui('重试保存');
  assert.equal(progress(app).inv.herbs.mint, 1);
  assert.equal(progress(app).inv.goods.tea_mint, 1);
  assert.equal(progress(app).dan_total, 1);
  assert(progress(app).journal_today.goods.includes('薄荷茶'));
  confirmOutcome(app, '做好一份「薄荷茶」', ['山中记 +1（累计做了 1 份）', '可以送给知了、松云师父或阿墨']);
  app.tick(2460);
  app.ui('艾草香囊');
  app.ui('开始做艾草香囊');
  for (let i = 0; i < 6; i++) touchArt(app, 'assets/bg_dan.png', 220 / 320, 210 / 320);
  assert.equal(progress(app).inv.goods.sachet_ai, 1);
  assert.equal(progress(app).inv.herbs.ai, undefined);
  assert.equal(progress(app).dan_total, 2);
  confirmOutcome(app, '做好一份「艾草香囊」', ['山中记 +1（累计做了 2 份）']);
});

test('P9 Dan corrects a later journal write on reopening without making the item again', () => {
  const app = daoStart('丹房 · 煮茶缝香囊', [105, 350], {
    inv: { herbs: { mint: 3 }, goods: {} }
  });
  app.ui('开始做薄荷茶');
  app.rejectProgressWrite(data => data.dan_total === 1);
  for (let i = 0; i < 6; i++) touchArt(app, 'assets/bg_dan.png', 160 / 320, 190 / 320);
  assert.equal(progress(app).inv.goods.tea_mint, 1);
  assert(progress(app).inv.pendingEvents);
  app.rejectProgressWrite(() => false);
  const cold = startRuntime({ storage: app.storage });
  cold.ui('继续入山');
  cold.ui('丹房 · 煮茶缝香囊');
  assert.equal(progress(cold).inv.goods.tea_mint, 1);
  assert.equal(progress(cold).inv.herbs.mint, 1);
  assert.equal(progress(cold).dan_total, 1);
  assert.equal(progress(cold).journal_today.goods.filter(s => s === '薄荷茶').length, 1);
});

test('P10 eight exercise beats show fixed frames and preserve the window across map pause, wrong direction, swipe and taps', () => {
  const app = daoStart('当院晨练 · 跟道长做八段锦', [213, 435]);
  app.ui('开始');
  app.tick(500);
  assert(app.text('跟着按 ↑ · 两手托天 · 1/8'));
  const coach = () => app.frame.draws.find(d => d.file === 'assets/spr/daozhang.png');
  const tourist = () => app.frame.draws.find(d => d.file === 'assets/hero_lian.png');
  assert.deepEqual(coach().args.slice(0, 4), [168, 0, 168, 168]);
  assert.deepEqual(coach().args.slice(6), [56, 56]);
  assert.equal(tourist().args[0], 0);
  app.ui('地图');
  app.tick(4300);
  app.ui('返回');
  assert(app.text('跟着按 ↑ · 两手托天 · 1/8'));
  app.ui('→');
  assert(app.text('方向不一样，试试 ↑（两手托天）'));
  app.touch('Start', 7, 197, 343);
  app.touch('Move', 7, 197, 294);
  app.touch('End', 7, 197, 294);
  app.tick(20);
  assert.deepEqual(tourist().args.slice(0, 4), [168, 0, 168, 168]);
  assert.deepEqual(tourist().args.slice(6), [56, 56]);
  const arrows = ['→', '↓', '←', '↑', '↓', '→', '←'];
  for (const [i, arrow] of arrows.entries()) {
    for (let frame = 0; frame < 36 && !app.frame.texts.some(t => t.value.endsWith('· ' + (i + 2) + '/8')); frame++) app.tick(100);
    app.ui(arrow);
  }
  app.tick(3000);
  assert(app.text('一套做完 · 跟上 8 / 8 拍'));
  assert.equal(progress(app).taiji_total, 1);
  assert.equal(progress(app).activity_marks.done.taiji, true);
  confirmOutcome(app, '一套做完，道长点点头：“明天再来。”', ['跟上 8 / 8 拍']);
  app.ui('再来一套');
});

test('P10 exercise timeouts and cancelled swipes do not earn a beat', () => {
  const app = daoStart('当院晨练 · 跟道长做八段锦', [213, 435]);
  app.ui('开始');
  app.tick(520);
  app.touch('Start', 2, 180, 325);
  app.touch('Move', 2, 180, 265);
  app.touch('Cancel', 2, 180, 265);
  app.tick(2600);
  assert(app.text('这一拍时间到了，准备下一式'));
  app.tick(24300);
  assert(app.text('一套做完 · 跟上 0 / 8 拍'));
  assert.equal(progress(app).taiji_total, 1);
  assert(!progress(app).activity_marks?.done.taiji);
  confirmOutcome(app, '一套做完，道长说：“不急，跟着走就好。”', ['跟上 0 / 8 拍'], '还差一点');
});

function enterStars(date) {
  const app = startRuntime({ storage: activityStorage('dao', 379, 387), date });
  app.ui('继续入山');
  app.ui('上观星台（19:00–05:00 连星）');
  return app;
}

function nextStar(app) {
  const star = app.frame.arcs.find(a => a.radius === 9);
  assert(star, 'Missing pulsing target');
  const bg = app.frame.draws.find(d => d.file === 'assets/bg_star.png');
  return [(bg.matrix.x + star.x * bg.matrix.a) / 2, (bg.matrix.y + star.y * bg.matrix.d) / 2];
}

test('P10 afternoon star preview does not mutate the atlas, but group selection survives a cold reopen', () => {
  const app = enterStars('2026-12-05T18:59:59+08:00');
  assert(app.frame.texts.some(t => t.value.includes('北京时间 19:00 后再来')));
  app.ui('西方白虎');
  assert(app.text('奎') && !app.text('角'));
  app.click(150, 180);
  assert.equal(progress(app).stars, undefined);
  const cold = startRuntime({ storage: app.storage, date: '2026-12-05T19:00:00+08:00' });
  cold.ui('继续入山');
  cold.ui('上观星台（19:00–05:00 连星）');
  assert(cold.frame.texts.some(t => t.value.includes('「奎」')));
});

test('P10 at night ordered touch draws the fixed constellation, with safe rejection and repeat', () => {
  const app = enterStars('2026-12-05T04:59:59+08:00');
  let first = nextStar(app);
  app.click(...first);
  const second = nextStar(app);
  assert.notDeepEqual(second, first);
  app.click(...first);
  assert.deepEqual(nextStar(app), second);
  app.rejectProgressWrite(data => Array.isArray(data.stars));
  for (let tries = 0; tries < 6 && !app.text('星图未能保存，请检查本机存储后重试'); tries++) app.click(...nextStar(app));
  assert(app.text('星图未能保存，请检查本机存储后重试'));
  assert.equal(progress(app).stars, undefined);
  assert.deepEqual(nextStar(app), first);
  app.rejectProgressWrite(() => false);
  for (let tries = 0; tries < 5 && !progress(app).stars; tries++) app.click(...nextStar(app));
  assert.deepEqual(progress(app).stars, ['角']);
  confirmOutcome(app, '点亮了「角」宿', ['「角」是东方青龙七宿的第1宿。星点位置是游戏风格化简化，不是真实星位。', '星图进度 1 / 28']);
  const cold = startRuntime({ storage: app.storage, date: '2026-12-05T22:00:00+08:00' });
  cold.ui('继续入山');
  cold.ui('上观星台（19:00–05:00 连星）');
  assert(cold.frame.texts.some(t => t.value.includes('「亢」') && t.value.includes('1 / 28')));
});

function prayerFixture() {
  return daoStart('祈愿亭 · 点烛送纸', [375, 569], {
    prayer_v1: { v: 1, seq: 1, people: [{ id: 1, name: '合成祈愿', relation: 'family', hits: 3, papers: 0, candles: 0 }],
      daily: { date: '', pine: 0, cloud: 0 } }
  });
}

test('P11 Pavilion sends only after lighting, shares the local person, and renews the two-paper limit at midnight', () => {
  const app = prayerFixture();
  app.ui('选一位已有对象');
  app.ui('合成祈愿（家人）');
  touchArt(app, 'assets/bg_qin.png', .5, .82);
  assert.equal(progress(app).prayer_v1.people[0].papers, 0);
  app.ui('点一盏烛');
  app.ui('纸钱');
  const bg = app.frame.draws.find(d => d.file === 'assets/bg_qin.png').matrix;
  const x = (bg.x + bg.a * 160) / 2, y = (bg.y + bg.d * 262) / 2;
  app.touch('Start', 2, x, y);
  app.touch('Move', 2, x + 4, y - 50);
  app.touch('End', 2, x + 4, y - 50);
  app.tick(100);
  assert.equal(progress(app).prayer_v1.daily.pine, 1);
  touchArt(app, 'assets/bg_qin.png', .5, .82);
  assert.equal(progress(app).prayer_v1.people[0].papers, 1);
  app.tick(2800);
  app.rejectProgressWrite(data => data.prayer_v1?.daily.pine === 2);
  touchArt(app, 'assets/bg_qin.png', .5, .82);
  assert.equal(progress(app).prayer_v1.daily.pine, 1);
  app.rejectProgressWrite(() => false);
  touchArt(app, 'assets/bg_qin.png', .5, .82);
  app.tick(2830);
  assert.equal(progress(app).prayer_v1.daily.pine, 2);
  assert.equal(progress(app).prayer_v1.people[0].hits, 3);
  assert.equal(progress(app).prayer_v1.people[0].candles, 1);
  assert.equal(progress(app).prayer_v1.people[0].papers, 2);
  assert(progress(app).activity_marks.done.qin_free);
  app.setDate('2026-12-06T00:00:01+08:00');
  app.tick(1020);
  app.ui('纸钱');
  touchArt(app, 'assets/bg_qin.png', .5, .82);
  assert.deepEqual(progress(app).prayer_v1.daily, { date: '2026-12-06', pine: 1, cloud: 0 });
});

test('P11 Pavilion copies the fixed passage into its own ledger and returns to the paper desk', () => {
  const app = prayerFixture();
  app.ui('抄一句《道德经》');
  const tiles = () => app.frame.texts.filter(t => t.y > 350 && /^\p{Script=Han}$/u.test(t.value));
  for (const char of '上善若水') {
    const button = tiles().sort((a, b) => b.y - a.y).find(t => t.value === char);
    assert(button, 'Missing fixed Qin tile ' + char);
    app.click(button.x, button.y);
  }
  assert.equal(progress(app).qin_copied, 1);
  assert.equal(progress(app).copied, undefined);
  assert.deepEqual(progress(app).journal_today.copies, [{ text: '上善若水', source: 'qin' }]);
  confirmOutcome(app, '抄成一句：「上善若水」', ['累计抄了 1 句']);
  app.ui('回到祈愿亭');
  assert(app.text('确认对象'));
});

test('P11 Dao quiet room reads verified subtitles without voice and pauses its original minute count on the map', async () => {
  const storage = activityStorage('dao', 297, 245, false);
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.packageRequests[0].ready();
  await waitAudio();
  const player = app.audio.find(a => a.src === recordings.dao.file);
  app.ui('进静室 · 静室打坐');
  app.ui('不限时');
  app.ui('静读《清静经》：关');
  app.ui('坐上蒲团');
  app.tick(1200);
  assert.equal(require(path.join(build, 'fixed/quiet-text.js')).lines.length, 42);
  assert(app.text('《清静经》1/42 · 维基文库 正统道藏本'));
  assert(player && !player.destroyed);
  assert.equal(app.audio.filter(a => /\/chant\//.test(a.src || '')).length, 0);
  app.ui('地图');
  app.tick(63000);
  app.ui('返回');
  app.ui('起身');
  assert(progress(app).sit_by.jingshi >= 1 && progress(app).sit_by.jingshi <= 2);
  confirmOutcome(app, '起身了 · 本次 ' + progress(app).sit_by.jingshi + ' 秒',
    ['累计静坐 ' + progress(app).sit_by.jingshi + ' 秒'], '还差一点');
  app.ui('再坐一会儿');
  app.ui('坐上蒲团');
  app.tick(60300);
  app.ui('起身');
  assert(progress(app).sit_by.jingshi >= 61);
  assert.equal(progress(app).activity_marks.done.jingshi, true);
  confirmOutcome(app, '起身了 · 本次 1 分 0 秒');
  const cold = startRuntime({ storage });
  cold.ui('继续入山');
  cold.ui('进静室 · 静室打坐');
  assert(cold.text('静读《清静经》：开'));
  assert.equal(progress(cold).js_mins, 0);
});

test('P23 timed quiet room closes the result in place and saves exactly one five-minute session', () => {
  const app = startRuntime({ storage: activityStorage('dao', 297, 245), width: 375, height: 667 });
  app.ui('继续入山');
  app.ui('进静室 · 静室打坐');
  app.ui('5 分钟');
  app.ui('坐上蒲团');
  app.tick(300200);
  confirmOutcome(app, '时间到了，慢慢睁开眼睛 · 本次 5 分 0 秒', ['累计静坐 5 分 0 秒']);
  assert.equal(progress(app).sit_by.jingshi, 300);
  app.ui('再坐一会儿');
  app.ui('结束活动');
  assert.deepEqual(app.record().location, { map: 'dao', x: 297, y: 245, face: 'up' });
});

function enterTrail(data = {}, options = {}) {
  const storage = options.storage || activityStorage('foot', 240, 807);
  if (!options.storage) storage.set(saveKey, JSON.stringify({ version: 1, data }));
  const app = startRuntime({ storage, width: 390, height: 844, ...options });
  app.ui('继续入山');
  app.ui('下山 · 林下小径');
  return app;
}

test('P12 Trail keeps original gear, holds movement on map and returns explicitly to the fight', () => {
  const app = enterTrail();
  assert(app.frame.draws.some(d => d.file === 'assets/trail/map_trail.png'));
  app.ui('行装');
  app.ui('轻履');
  app.ui('竹笛');
  app.ui('布甲');
  assert.deepEqual(progress(app).trail_eq, { weapon: 'flute', armor: 'padded', shoes: 'light' });
  app.ui('关闭行装');
  app.ui('开始探险');
  const initial = app.hero();
  app.walk(400, 0, 80, true);
  assert(app.hero().y >= initial.y + 40);
  app.ui('地图');
  app.tick(16000);
  app.ui('返回');
  app.ui('继续探路');
  assert(app.frame.texts.some(t => t.value.startsWith('体力 3/3')));
  app.ui('干粮 ×2');
  assert(app.text('体力已满，干粮先留着。'));
  app.ui('结束活动');
  assert.deepEqual(app.record().location, { map: 'foot', x: 240, y: 807, face: 'up' });
  assert.equal(progress(app).trail_win, undefined);
});

const trailGear = { weapon: 'flute', armor: 'padded', shoes: 'light' };
const trailWaves = {
  mist: { points: [[226, 157]], next: 'assets/trail/frog_sheet.png' },
  frog: { points: [[210, 210], [270, 270], [287, 329], [244, 395]], next: 'assets/trail/mossbeast_sheet.png' },
  boss: { points: [[210, 448], [250, 500], [277, 544], [259, 581], [230, 642]] }
};

function fightTrailWave(app, kind) {
  const wave = trailWaves[kind];
  const attack = app.frame.texts.find(t => t.value === '挥杖');
  assert(attack);
  app.touch('Start', 9, attack.x, attack.y);
  for (const [wx, wy] of wave.points) {
    const start = app.hero();
    const dx = wx - start.x, dy = wy - start.y;
    if (Math.hypot(dx, dy) > 8) app.walk(Math.hypot(dx, dy) / 110 * 1000, dx / 2, dy / 2);
  }
  const finished = () => wave.next ? app.frame.draws.some(d => d.file === wave.next) : app.text('走通了林下小径');
  for (let i = 0; i < 20 && !finished(); i++) app.tick(100);
  app.touch('End', 9, attack.x, attack.y);
  app.tick();
  assert(finished(), 'Fight did not advance after ' + kind);
}

test('P12 Trail goes through mist, frog, boss and unlocks its first hut souvenir through actual touch', () => {
  const app = enterTrail({ trail_eq: trailGear });
  app.ui('开始探险');
  for (const kind of Object.keys(trailWaves)) {
    fightTrailWave(app, kind);
    assert.equal(progress(app).trailbook?.[kind]?.n, 1, 'Fight did not register ' + kind);
  }
  assert(app.text('再走一遭'));
  assert.equal(progress(app).trail_win, true);
  confirmOutcome(app, '预警后的冲撞、跳砸、横扫和落石都走过去了。',
    ['山行册：雾团兽 1、岩背蛙 1、苔石巨兽 1', '小屋摆件「岭影风铃」已就绪（首次获得，不会重复）'], '走通了林下小径');
  app.ui('再走一遭');
  assert(app.text('开始探险'));
  assert.equal(progress(app).trailbook.boss.n, 1);
  assert.equal(progress(app).trail_win, true);
});

test('P12 Trail retries failed book writes by touch, keeps pending defeats between visits and cold-opens the exact totals', t => {
  const original = { mist: { n: 98 }, frog: { n: 2 }, boss: { n: 1 } };
  const encoded = JSON.stringify(original);
  let rejectBook = true;
  const app = enterTrail({ trail_eq: trailGear, trailbook: original, trail_win: true }, { width: 375, height: 667 });
  app.rejectProgressWrite(data => rejectBook && JSON.stringify(data.trailbook) !== encoded);
  const warning = '山行册待保存 · 关闭游戏会丢失未保存的记录';
  app.ui('开始探险');
  fightTrailWave(app, 'mist');
  assert(app.text(warning));
  const baseline = app.storage.get(saveKey);
  app.ui('重试保存');
  app.ui('重试保存');
  assert.equal(app.storage.get(saveKey), baseline);
  app.ui('结束活动');
  app.ui('下山 · 林下小径');
  assert(app.text(warning) && app.text('重试保存'));
  app.ui('开始探险');
  for (const kind of Object.keys(trailWaves)) fightTrailWave(app, kind);
  confirmOutcome(app, '预警后的冲撞、跳砸、横扫和落石都走过去了。', [
    '山行册：雾团兽 98、岩背蛙 2、苔石巨兽 1', warning + '。关闭结果后可重试保存。'
  ], '走通了林下小径');
  assert.deepEqual(progress(app).trailbook, original);
  const coldBeforeSave = enterTrail({}, { storage: new Map(app.storage) });
  assert(!coldBeforeSave.text('重试保存'));
  assert.deepEqual(progress(coldBeforeSave).trailbook, original);
  rejectBook = false;
  const control = app.frame.texts.find(text => text.value === '重试保存');
  assert(control);
  const before = app.storageWrites.length;
  app.ui('重试保存');
  app.click(control.x, control.y);
  assert(app.text('保存成功') && !app.text('重试保存'));
  assert.equal(app.storageWrites.length, before + 1);
  const expected = { mist: { n: 99 }, frog: { n: 3 }, boss: { n: 2 } };
  assert.deepEqual(progress(app).trailbook, expected);
  app.ui('结束活动');
  const cold = enterTrail({}, { storage: app.storage });
  assert(cold.text('开始探险') && !cold.text('重试保存'));
  assert.deepEqual(progress(cold).trailbook, expected);
  t.diagnostic(JSON.stringify({ before: original, cold: progress(cold).trailbook, recoveryWrites: 1 }));
});

test('P12 Trail does not carry unsaved defeats into an imported profile', () => {
  const app = enterTrail({ nick: '合成旧客', trail_eq: trailGear, trailbook: { mist: { n: 4 } } });
  app.rejectProgressWrite(data => data.trailbook?.mist?.n === 5);
  app.ui('开始探险');
  fightTrailWave(app, 'mist');
  assert(app.text('重试保存'));
  assert.equal(progress(app).trailbook.mist.n, 4);
  app.ui('结束活动');
  app.ui('地图');
  app.ui('存档');
  app.setClipboard(webSave.codec.encode({ ...transferData,
    last_pos: { map: 'foot', x: 240, y: 807, face: 'up' }, trail_eq: trailGear, trailbook: { mist: { n: 12 } }
  }));
  app.ui('预览剪贴板存档');
  app.ui('确认导入');
  app.ui('继续入山');
  app.ui('下山 · 林下小径');
  assert(!app.text('重试保存'));
  app.ui('开始探险');
  fightTrailWave(app, 'mist');
  assert.equal(progress(app).trailbook.mist.n, 13);
  assert.equal(JSON.parse(app.storage.get(saveKey)).previous.trailbook.mist.n, 4);
});

test('P12 a warning can be dodged, a ration restores one stamina, and defeat preserves prior souvenirs', () => {
  const app = enterTrail({ trail_win: true });
  app.ui('开始探险');
  app.walk(870, -8, 65);
  const origin = app.hero();
  app.ui('闪避');
  app.tick(250);
  assert(Math.hypot(app.hero().x - origin.x, app.hero().y - origin.y) >= 39);
  app.tick(3300);
  assert(app.frame.texts.some(t => t.value.startsWith('体力 2/3')));
  app.ui('干粮 ×2');
  assert(app.frame.texts.some(t => t.value.startsWith('体力 3/3')));
  assert(app.text('干粮 ×1'));
  app.tick(14500);
  assert(app.text('再试一次'));
  assert.equal(progress(app).trail_win, true);
  confirmOutcome(app, '没有扣除已有纪念，体力会在再进时回满，干粮也会重新带上。',
    ['这次没有新的收获', '可以再走一次，或点结束活动回到山脚。'], '先回到岔路口歇一歇');
  app.ui('再试一次');
  app.ui('开始探险');
  assert(app.text('干粮 ×2'));
});

test('P13 first visit selects one of four fixed visitors and keeps nickname and art through a cold reopen', () => {
  const app = startRuntime({ width: 375, height: 667 });
  app.ui('进入山中');
  assert(app.text('选择访客形象'));
  assert(app.text('男 · 短发访客') && app.text('男 · 发带访客') && app.text('女 · 双髻访客') && app.text('女 · 长发访客'));
  app.ui('填写本机昵称');
  app.completeKeyboard('合成访客');
  app.ui('女 · 长发访客');
  app.ui('向右');
  app.ui('确认形象并入山');
  if (app.text('先随便走走')) app.ui('先随便走走');
  assert.deepEqual(progress(app).look, { id: 'f_long', gender: 'female', skin: 'light' });
  assert.equal(progress(app).nick, '合成访客');
  assert(app.frame.draws.some(d => d.file === 'assets/looks/f_long_walk.png' && d.args.length === 8));
  assert.deepEqual(app.record().location, { map: 'foot', x: 240, y: 780, face: 'up' });
  const cold = startRuntime({ storage: app.storage });
  cold.ui('继续入山');
  assert(cold.frame.draws.some(d => d.file === 'assets/looks/f_long_walk.png' && d.args.length === 8));
});

test('P13 a reserved hut gift cannot be given, but an unreserved gift is journaled just once on NPC contact', () => {
  const data = {
    inv: { herbs: {}, goods: { tea_mint: 1, sachet_ai: 2 } },
    hut_layout: { v: 1, placements: { tea_mint: { x: 3, y: 3 } } }
  };
  const storage = activityStorage('outer', 339, 445);
  storage.set(saveKey, JSON.stringify({ version: 1, data }));
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.ui('和知了说话');
  app.ui('继续对话');
  assert(app.frame.texts.some(t => t.value.includes('艾草香囊')));
  assert.equal(progress(app).inv.goods.tea_mint, 1);
  assert.equal(progress(app).inv.goods.sachet_ai, 1);
  assert.equal(progress(app).inv.giftbook['zhiliao:sachet_ai'], '2026-12-05');
  for (let i = 0; i < 5 && app.text('继续对话'); i++) { app.tick(300); app.ui('继续对话'); }
  assert.equal(progress(app).activity_marks.done.talk_zhiliao, true);
  app.ui('和知了说话');
  assert.equal(progress(app).inv.goods.sachet_ai, 1);
  assert.equal(progress(app).inv.goods.tea_mint, 1);
});

test('P13 the fixed robe mask distinguishes robe pixels from skin and preserves the rest in all three corrected atlas layouts', () => {
  const { Appearance, mapColor, TIERS } = require(path.join(build, 'appearance.js'));
  const profile = { look: { id: 'f_buns', gender: 'female', skin: 'deep' }, robe: 'tea' };
  let composed;
  const host = {
    createOffscreenCanvas({ width, height }) {
      let bytes;
      return { getContext: () => ({
        drawImage(image) { bytes = new Uint8ClampedArray(image.data); },
        getImageData() { return { data: bytes, width, height }; },
        clearRect() { bytes = null; },
        putImageData(result) { composed = result.data; }
      }) };
    }
  };
  const appearance = new Appearance(host, { get: (key, fallback) => profile[key] ?? fallback });
  appearance.setDays(7);
  for (const [kind, f] of Object.entries(actorFrames)) {
    const width = f.width * f.columns, height = f.height * f.rows, faceY = Math.round(f.height * .44);
    const art = new Uint8ClampedArray(width * height * 4);
    const mask = new Uint8ClampedArray(art.length);
    const face = (faceY * width + 21) * 4;
    const clothing = face + 4, keep = face + 8, other = face + 12;
    art.set([248, 211, 161, 255], face);
    art.set([244, 219, 169, 255], clothing);
    art.set([88, 70, 58, 255], keep);
    art.set([244, 219, 169, 255], other);
    mask[face + 1] = 8;
    mask[clothing] = 8;
    mask[other] = 1;
    mask[other + 1] = 16;
    appearance.actor(file => ({ width, height, data: file.endsWith('_mask.png') ? mask : art }), kind);
    assert.deepEqual([...composed.slice(face, face + 4)], [156, 106, 69, 255]);
    assert.deepEqual([...composed.slice(clothing, clothing + 3)], mapColor([244, 219, 169], TIERS[2]));
    assert.deepEqual([...composed.slice(keep, keep + 4)], [88, 70, 58, 255]);
    assert.deepEqual([...composed.slice(other, other + 4)], [244, 219, 169, 255], 'Other visitors must not tint this pixel');
  }
});

test('mini game canvas factory composites the selected skin when the separate offscreen API is absent', () => {
  const { Appearance } = require(path.join(build, 'appearance.js'));
  const width = 864, height = 576;
  const index = (62 * width + 61) * 4;
  const sprite = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  sprite.data.set([248, 211, 161, 255], index);
  const mask = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  mask.data[index + 1] = 8;
  let bytes, written;
  const target = {
    getContext() {
      return {
        drawImage(image) { bytes = new Uint8ClampedArray(image.data); },
        getImageData() { return { width: target.width, height: target.height, data: bytes }; },
        clearRect() { bytes = null; },
        putImageData(image) { written = image.data; }
      };
    }
  };
  const appearance = new Appearance({ createCanvas: () => target }, { get: (_key, fallback) => fallback });
  const selected = { id: 'f_buns', gender: 'female', skin: 'deep' };
  const rendered = appearance.actor(file => file.endsWith('_mask.png') ? mask : sprite, 'walk', selected);
  assert.equal(appearance.colorError, false);
  assert.equal(rendered, target);
  assert.deepEqual([target.width, target.height], [width, height]);
  assert.deepEqual([...written.slice(index, index + 4)], [156, 106, 69, 255]);
});

test('mini game canvas factory reads the ginkgo canopy mask with the source dimensions', () => {
  const WorldEffects = require(path.join(build, 'world-effects.js'));
  const width = 480, height = 856;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (const x of [262, 270, 278]) pixels[(431 * width + x) * 4 + 3] = 255;
  const ctx = { drawImage() {}, getImageData: () => ({ width, height, data: pixels }) };
  const target = { getContext: () => ctx };
  const effects = new WorldEffects({ createCanvas: () => target });
  effects.setScene({ map: {}, hero: { x: 270, y: 465 } });
  assert.equal(effects.underGinkgo({ width, height }, 8000), true);
  assert.deepEqual([target.width, target.height], [width, height]);
});

test('pixel canvas fallback keeps the live display dimensions intact', () => {
  const createPixelCanvas = require(path.join(build, 'pixel-canvas.js'));
  const display = { width: 780, height: 1688 };
  const scratch = {};
  const host = {
    createOffscreenCanvas() { throw new Error('2D not supported'); },
    createCanvas() { return scratch; }
  };
  assert.equal(createPixelCanvas(host, display, 288, 192), scratch);
  assert.deepEqual(scratch, { width: 288, height: 192 });
  host.createCanvas = () => display;
  assert.throws(() => createPixelCanvas(host, display, 480, 856), /separate pixel canvas/);
  assert.deepEqual(display, { width: 780, height: 1688 });
});

function directory(app, place) {
  app.ui('地图');
  if (app.text('展开全部地点')) app.ui('展开全部地点');
  const spot = app.frame.texts.find(t => t.value === place && t.scaled);
  assert(spot, 'Missing destination on the overview: ' + place);
  app.click(spot.screenX, spot.screenY);
}

test('P14 an unvisited east activity walks through the original gate and opens the real Copy room', () => {
  const app = startRuntime({ storage: activityStorage('court', 425, 575) });
  app.ui('继续入山');
  directory(app, '东院');
  app.ui('入抄经堂 · 抄一句');
  assert.equal(app.record().location.map, 'court');
  assert(app.text('取消带路'));
  for (let i = 0; i < 150 && !app.frame.draws.some(d => d.file === 'assets/bg_copy.png'); i++) app.tick(100);
  assert(app.frame.draws.some(d => d.file === 'assets/bg_copy.png'));
  assert.equal(app.record().location.map, 'east');
  assert(progress(app).visited.includes('east'));
});

test('P14 a visited activity uses the map shortcut, and a locked home destination leaves the paused activity intact', () => {
  const storage = activityStorage('court', 425, 575);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { visited: ['east'] } }));
  const app = startRuntime({ storage, width: 375, height: 667 });
  app.ui('继续入山');
  directory(app, '东院');
  app.ui('入抄经堂 · 抄一句');
  app.tick(400);
  assert.equal(app.record().location.map, 'east');
  app.tick(7000);
  assert(app.frame.draws.some(d => d.file === 'assets/bg_copy.png'));
  directory(app, '家园');
  const locked = app.frame.texts.find(t => t.value.startsWith('进入我的小屋') && t.value.includes('再登录 2 天'));
  assert(locked, 'Missing exact home lock');
  app.click(locked.x, locked.y);
  assert(app.text('山中地图') && app.text('收起全部地点'));
  app.ui('返回');
  assert(app.frame.draws.some(d => d.file === 'assets/bg_copy.png'));
});

test('P14 place guidance is cancellable and then reaches the right fork without teleporting', () => {
  const app = startRuntime({ storage: activityStorage('foot', 240, 780) });
  app.ui('继续入山');
  directory(app, '青崖小观');
  app.ui('带我去');
  app.tick(1800);
  assert.equal(app.record().location.map, 'foot');
  app.ui('取消带路');
  const p = app.hero();
  app.tick(1200);
  assert.deepEqual(app.hero(), p);
  directory(app, '青崖小观');
  app.ui('带我去');
  app.tick(18000);
  assert.equal(app.record().location.map, 'dao');
});

test('P14 two-finger map zoom keeps the player still and legacy map preference remains safe after cold reopen', () => {
  const storage = activityStorage('foot', 241, 701);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { mini_min: 1 } }));
  const app = startRuntime({ storage });
  app.ui('继续入山');
  assert(!app.text('小地图 −') && !app.text('小地图 ▾'));
  app.ui('地图');
  const current = app.record().location;
  const width = () => app.frame.draws.find(d => d.file === 'assets/map_foot.png' && d.args[2] < 150).matrix.a;
  const before = width();
  app.touch('Start', 1, 148, 360);
  app.touch('Start', 2, 242, 360);
  app.touch('Move', 1, 102, 360);
  app.touch('Move', 2, 289, 360);
  app.tick();
  assert(width() > before * 1.8);
  app.touch('End', 2, 289, 360);
  app.touch('End', 1, 102, 360);
  app.tick();
  assert.deepEqual(app.record().location, current);
  const cold = startRuntime({ storage: app.storage });
  cold.ui('继续入山');
  assert(cold.text('地图') && !cold.text('小地图 ▾'));
  assert.equal(progress(cold).mini_min, 1);
});

test('P15 the archive presents fish, collectibles, Dao stock, gifts and recorded slip grades from the same profile', () => {
  const storage = activityStorage('court', 247, 355);
  const fish = require(path.join(build, 'fixed/fish-data.js'))[0];
  const record = { date: '2026-12-05', text: '上善若水', ch: 8, rank: '大吉' };
  storage.set(saveKey, JSON.stringify({ version: 1, data: {
    fishbook: { [fish.id]: { n: 2, max: 12 } },
    trailbook: { mist: { n: 1 } },
    trail_win: true,
    slipbook: [record], qian: record,
    stars: ['角'],
    inv: { herbs: { mint: 2 }, goods: { tea_mint: 1 }, giftbook: { 'zhiliao:tea_mint': '2026-12-05' } }
  } }));
  const app = startRuntime({ storage, width: 375, height: 667 });
  app.ui('继续入山');
  app.ui('山中记');
  app.ui('图鉴');
  assert(app.text('鱼类图鉴 · 已收集 1 / 5 种'));
  assert(app.frame.draws.some(d => d.file === 'assets/fish/fish_' + fish.id + '.png'));
  assert.equal(app.frame.draws.filter(d => /_sil\.png$/.test(d.file)).length, 4);
  app.ui('山行册');
  assert(app.text('岭影风铃'));
  app.ui('道观');
  assert(app.text('薄荷 × 2') && app.text('薄荷茶 × 1'));
  app.ui('星图和赠礼');
  assert(app.text('已点亮 1 / 28 宿'));
  assert(app.text('知了 · 薄荷茶'));
  app.ui('签文册');
  assert(app.text('大吉') && app.text('上善若水'));
  assert(app.text('纸签寄语，仅供放松'));
  assert.deepEqual(progress(app).slipbook, [record]);
});

test('P15 daily tasks, localization date and journal content stay linked to the actual guiding path', () => {
  const storage = activityStorage('court', 425, 575);
  storage.set(saveKey, JSON.stringify({ version: 1, data: {
    daily: { date: '2026-12-05', ids: ['copy', 'sweep', 'bell'], done: { bell: true } },
    sit_total: 73, sit_by: { zen: 44, rain: 28, jingshi: 1 },
    journal_today: { date: '2026-12-05', bell: 1, copies: [], goods: [] }
  } }));
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.ui('山中记');
  app.ui('每日');
  const action = app.frame.texts.find(t => t.value.includes('抄') && t.value.endsWith('带我去'));
  assert(action);
  app.ui('今日札记');
  assert(app.text('撞钟 1 声'));
  app.ui('今日小事');
  app.click(action.x, action.y);
  app.tick(14000);
  assert(app.frame.draws.some(d => d.file === 'assets/bg_copy.png'));
});

function audioProbe(contexts, script = false) {
  return () => {
    const p = () => ({
      value: 0,
      setValueAtTime(value) { this.value = value; },
      linearRampToValueAtTime(value) { this.value = value; },
      exponentialRampToValueAtTime(value) { this.value = value; },
      cancelScheduledValues() {}
    });
    const records = { starts: [], nodes: [], wet: [] };
    const node = extra => {
      const result = {
        connect() {}, disconnect() { this.disconnected = true; },
        start() { records.starts.push(this.frequency?.value ?? 'buffer'); },
        stop() { this.stopped = true; }, ...extra
      };
      records.nodes.push(result);
      return result;
    };
    const ctx = {
      currentTime: 0, sampleRate: 16000, destination: {},
      createOscillator: () => node({ frequency: p() }),
      createGain: () => node({ gain: p() }),
      createBufferSource: () => node(),
      createBiquadFilter: () => node({ frequency: p(), Q: p(), gain: p() }),
      createBuffer(channels, length) {
        const rows = Array.from({ length: channels }, () => new Float32Array(length));
        return { length, sampleRate: this.sampleRate, numberOfChannels: channels, getChannelData: i => rows[i] };
      },
      close() { records.closed = true; }
    };
    if (script) ctx.createScriptProcessor = (size, inputs, outputs) => {
      const out = node({ size, inputs, outputs });
      records.wet.push(out);
      return out;
    };
    else ctx.createConvolver = () => {
      const out = node();
      records.wet.push(out);
      return out;
    };
    contexts.push(records);
    return ctx;
  };
}

test('P16 convolution processes two exact channels across block boundaries', () => {
  const { partitionedConvolution } = require(path.join(build, 'reverb.js'));
  const impulse = [[.5, -.25, .2, .4, -.12, 0, .3], [.22, 0, -.3, .45, .2, .12, -.17]];
  const input = [1, -.7, .3, 0, .2, -.5, 1, .34, 0, 0, 0, 0, 0, 0, 0, 0];
  const blockSize = 4;
  const filter = partitionedConvolution(impulse.map(ch => Float32Array.from(ch)), blockSize);
  for (let off = 0; off < input.length; off += blockSize) {
    const out = [new Float32Array(blockSize), new Float32Array(blockSize)];
    filter(Float32Array.from(input.slice(off, off + blockSize)), out);
    for (let c = 0; c < 2; c++) for (let i = 0; i < blockSize; i++) {
      const t = off + i;
      const expected = impulse[c].reduce((sum, coefficient, k) => sum + coefficient * (input[t - k] || 0), 0);
      near(out[c][i], expected, .000002);
    }
  }
});

test('P16 foot real-time composition uses the fixed drone and sparse voices and mute closes the audio graph', () => {
  const contexts = [];
  const app = startRuntime({ webAudio: audioProbe(contexts), randomSeed: 1287 });
  assert.equal(contexts.length, 0);
  enterFresh(app);
  assert.equal(contexts.length, 1);
  const audio = contexts[0];
  assert.deepEqual(audio.starts.filter(v => typeof v === 'number').sort((a, b) => a - b).slice(-4), [98, 98 * 1.003, 147, 196]);
  assert.equal(audio.wet[0].buffer.numberOfChannels, 2);
  assert.equal(audio.wet[0].buffer.length, 16000 * 3.2);
  const n = audio.starts.length;
  app.tick(1550);
  assert(audio.starts.length > n);
  assert(!app.audio.some(sound => sound.src?.endsWith('/zen-bed.wav')));
  app.ui('静音');
  assert(audio.closed);
  const stopped = audio.starts.length;
  app.tick(12500);
  assert.equal(audio.starts.length, stopped);
});

test('P16 Dan and star use fixed program profiles and WeChat-compatible wet-path processing', () => {
  for (const [label, point, frequency] of [
    ['丹房 · 煮茶缝香囊', [105, 350], 82.4],
    ['上观星台（19:00–05:00 连星）', [379, 387], 55]
  ]) {
    const contexts = [];
    const app = startRuntime({ storage: activityStorage('dao', ...point, false), webAudio: audioProbe(contexts, true) });
    app.ui('继续入山');
    app.ui(label);
    const graph = contexts[0];
    assert(graph.starts.some(v => v === frequency));
    const wet = graph.wet[0];
    assert.deepEqual([wet.inputs, wet.outputs], [1, 2]);
    const sample = new Float32Array(wet.size);
    sample[0] = 1;
    const stereo = [new Float32Array(wet.size), new Float32Array(wet.size)];
    wet.onaudioprocess({ inputBuffer: { getChannelData: () => sample }, outputBuffer: { getChannelData: i => stereo[i] } });
    assert(stereo.every(ch => ch.some(v => v !== 0)));
    app.handlers.Hide();
    assert(graph.closed);
  }
});

test('P16 a failed Dao recording falls back to the fixed program while a failed hall recording stays quiet', async () => {
  for (const [map, pos, shouldFallback] of [['dao', [238, 730], true], ['court', [240, 780], false]]) {
    const contexts = [];
    const app = startRuntime({ storage: activityStorage(map, ...pos, false), webAudio: audioProbe(contexts), randomSeed: 1288 });
    app.ui('继续入山');
    app.packageRequests[0].ready();
    await waitAudio();
    const recording = app.audio.find(a => a.src === recordings[map].file);
    assert(recording?.loop);
    recording.fail();
    app.tick(1550);
    assert(recording.destroyed);
    assert(app.text('重试背景音乐'));
    assert.equal(contexts[0].wet.length > 0, shouldFallback);
    if (shouldFallback) assert(contexts[0].starts.includes(146.8 / 2));
  }
});

test('P17 first visit offers the fixed Beijing daily itinerary and permits a free walk from the foot', () => {
  const app = startRuntime({ width: 375, height: 667 });
  app.ui('进入山中');
  app.ui('填写本机昵称');
  app.completeKeyboard('合成首访');
  app.ui('男 · 发带访客');
  app.ui('确认形象并入山');
  assert(app.text('今天想去哪儿'));
  assert.equal(app.frame.texts.filter(t => t.value.endsWith('带我去')).length, 3);
  app.ui('先随便走走');
  assert.equal(app.record().location.map, 'foot');
  assert(app.text('地图') && app.text(disclaimer));
});

test('P17 leave preview pauses a real sitting session and only confirm closes the game and saves that session', () => {
  const storage = activityStorage('east', 257, 604);
  const app = enterEastRoom(startRuntime({ storage }), rainAction, 'assets/bg_rain.png');
  app.ui('开始静坐');
  app.tick(1950);
  app.ui('离开');
  assert(app.text('要离开山中吗？'));
  app.tick(12000);
  assert.equal(progress(app).sit_by, undefined);
  app.ui('继续逛逛');
  assert(app.text('起身'));
  app.tick(320);
  app.ui('离开');
  app.ui('确认离开');
  assert(app.text('继续入山'));
  assert.equal(progress(app).sit_by.rain, 2);
});

test('P17 finishing the third daily task presents the same-day journal just once', () => {
  const storage = activityStorage('foot', 120, 669);
  storage.set(saveKey, JSON.stringify({ version: 1, data: {
    daily: { date: '2026-12-05', ids: ['wild', 'herb', 'bell'], done: { herb: true, bell: true } }
  } }));
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.ui('路边采一把草药（每天一次）');
  app.tick(1300);
  assert(app.text('今日圆满'));
  app.ui('收好札记');
  app.tick(1700);
  assert(!app.text('今日圆满'));
  assert.equal(progress(app).journal_notice.status, 'seen');
});

test('P18 starting again from the fork preserves the local profile and the old visit records', () => {
  const storage = activityStorage('east', 401, 404);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { nick: '合成旧客', copied: 7, visited: ['east'] } }));
  const app = startRuntime({ storage });
  app.ui('从岔路口开始');
  app.ui('先随便走走');
  assert.deepEqual(app.record().location, { map: 'foot', x: 240, y: 780, face: 'up' });
  assert.equal(progress(app).nick, '合成旧客');
  assert.equal(progress(app).copied, 7);
  assert(progress(app).visited.includes('east'));
});

test('P18 the original foot firefly sheet is drawn only in the source Beijing night window', () => {
  const app = startRuntime({ storage: activityStorage('foot', 240, 780), date: '2026-12-05T18:59:59+08:00' });
  app.ui('继续入山');
  const lights = () => app.frame.draws.filter(d => d.file === 'assets/fx/fireflies.png');
  assert.equal(lights().length, 0);
  app.setDate('2026-12-05T19:00:00+08:00');
  app.tick(1100);
  assert.equal(lights().length, 2);
  const [a, b] = lights();
  assert.deepEqual(a.args.slice(2), [160, 90, 35, 490, 160, 90]);
  assert.deepEqual(b.args.slice(2), [160, 90, 300, 600, 160, 90]);
  app.tick(240);
  assert.notDeepEqual(lights()[0].args.slice(0, 2), a.args.slice(0, 2));
  app.setDate('2026-12-06T05:00:00+08:00');
  app.tick(1100);
  assert.equal(lights().length, 0);
});



test('P19 touch help can be opened from the HUD and clears after three seconds', () => {
  const app = startRuntime({ storage: activityStorage('foot', 172, 316) });
  app.ui('继续入山');
  app.ui('？');
  assert(app.text('点地面走，点发光处交互'));
  app.tick(2000);
  assert(app.text('点地面走，点发光处交互'));
  app.tick(1100);
  assert(!app.text('点地面走，点发光处交互'));
  app.ui('？');
  assert(app.text('点地面走，点发光处交互'));
});

test('P19 the mountain-foot trailhead shows the original gate sign', () => {
  const app = startRuntime({ storage: activityStorage('foot', 172, 316) });
  app.ui('继续入山');
  assert(app.text('前往山门外'));
});

test('P19 active ground routes render dotted feedback and cancel clears it and movement', () => {
  const app = startRuntime({ storage: activityStorage('foot', 172, 316) });
  app.ui('继续入山');
  const line = () => app.frame.strokes.some(s => s.color === '#ffebbe' && s.dash?.length);
  app.worldTap(284, 316);
  assert(line(), 'No dotted ground route after a valid tap');
  app.tick(1800);
  directory(app, '青崖小观');
  app.ui('带我去');
  assert(line(), 'No dotted ground route during map guidance');
  app.ui('取消带路');
  const position = app.hero();
  app.tick(1200);
  assert.deepEqual(app.hero(), position);
  assert(!line() && !app.text('取消带路'));
});

test('P19 the 390x844 map keeps the overview and real walking directions together', () => {
  const app = startRuntime({ storage: activityStorage('foot', 172, 316), width: 390, height: 844 });
  app.ui('继续入山');
  app.ui('地图');
  assert(app.text('山中地图'));
  assert(app.frame.texts.some(t => t.value.includes('今日想做')));
  app.ui('展开全部地点');
  assert(app.frame.draws.some(d => d.file === 'assets/map_east.png'), 'Overview art disappeared when the directory opened');
  const toggle = app.frame.texts.find(t => t.value === '收起全部地点');
  assert(toggle);
  for (let i = 0; i < 5 && !app.text('怎么走：小院右侧往东'); i++) {
    app.touch('Start', 1, 182, 776);
    app.touch('Move', 1, 182, toggle.y + 22);
    app.touch('End', 1, 182, toggle.y + 22);
    app.tick();
  }
  assert(app.text('怎么走：小院右侧往东'), 'The East Courtyard card has no walking direction');
  assert(app.frame.draws.some(d => d.file === 'assets/map_east.png'));
});

test('P19 old mini-map preference does not show a floating mini-map in world mode', () => {
  const storage = activityStorage('foot', 172, 316);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { mini_min: 0 } }));
  const app = startRuntime({ storage });
  app.ui('继续入山');
  assert(!app.text('小地图 −') && !app.text('小地图 ▾'));
  assert(app.text('地图'));
});

test('P19 the east gate fades over the original map before committing and fades into the destination', () => {
  const app = startRuntime({ storage: activityStorage('court', 425, 575) });
  app.ui('继续入山');
  app.worldTap(452, 569);
  const painted = () => app.frame.fills.some(p => p.fill === '#141814' && p.alpha > .12 && p.alpha < .92);
  let fadeOut = false, fadeIn = false, arrival = false;
  for (let i = 0; i < 180; i++) {
    if (app.record().location.map === 'court' && painted()) fadeOut = true;
    if (app.record().location.map === 'east' && painted()) fadeIn = true;
    arrival ||= app.text('东院：可以抄经、静坐或去竹林听雨。');
    app.tick(20);
  }
  assert(fadeOut, 'No visible fade-out over the old map');
  assert(fadeIn, 'No visible fade-in over the new map');
  assert(arrival, 'The original first-visit text was not shown');
  assert.equal(app.record().location.map, 'east');
});

test('P19 the packaged fireflies keep the MIT notice and source credit', () => {
  const license = path.join(build, 'third-party/pixelfx/LICENSE');
  const notice = path.join(build, 'third-party/pixelfx/NOTICE.md');
  assert(fs.existsSync(license) && fs.existsSync(notice), 'Missing PixelFX source, credit and license notices');
  assert.match(fs.readFileSync(license, 'utf8'), /MIT License[\s\S]*Hugo Duprez/);
  assert.match(fs.readFileSync(notice, 'utf8'), /Sprite Fusion/);
});


function waitForPortalFade(app) {
  const fading = () => app.frame.fills.some(p => p.fill === '#141814' && p.alpha > .2);
  for (let i = 0; i < 100 && !fading(); i++) app.tick(20);
  assert(fading(), 'Opening the map must follow the visible departure fade');
}

test('P27 a started east gate fade finishes behind the map and its arrival survives a cold start', () => {
  const storage = activityStorage('court', 425, 575);
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.worldTap(452, 569);
  waitForPortalFade(app);
  app.ui('地图');
  assert(app.text('山中地图'));
  assert.equal(app.record().location.map, 'court');
  const beforeArrival = app.storageWrites.length;
  app.tick(900);
  assert(app.text('山中地图'));
  const arrived = { map: 'east', x: 62, y: 522, face: 'right' };
  assert.deepEqual(app.record().location, arrived, 'Arrival must commit while the map stays open');
  const arrivals = app.storageWrites.slice(beforeArrival).filter(entry => entry.key === KEY);
  assert.deepEqual(arrivals.map(entry => JSON.parse(entry.value).location), [arrived]);
  app.ui('返回');
  assert(app.text(maps.east.name));
  assert(!app.frame.fills.some(p => p.fill === '#141814' && p.alpha > .01), 'A covered fade must finish on time');
  app.tick(1000);
  assert.deepEqual(app.record().location, arrived);
  const cold = startRuntime({ storage });
  cold.ui('继续入山');
  assert(cold.text(maps.east.name));
  assert.deepEqual(cold.record().location, arrived);
});

test('P27 opening the map while east art is still decoding cancels the crossing', () => {
  const eastArt = 'assets/map_east.png';
  const heldImages = new Map([[eastArt, null]]);
  const app = startRuntime({ storage: activityStorage('court', 425, 575), heldImages });
  app.ui('继续入山');
  app.worldTap(452, 569);
  app.tick(800);
  assert.equal(typeof heldImages.get(eastArt), 'function', 'The portal must be waiting for east art');
  assert(!app.frame.fills.some(p => p.fill === '#141814' && p.alpha > .01));
  app.ui('地图');
  heldImages.get(eastArt)();
  app.tick(1200);
  app.ui('返回');
  app.tick(1000);
  assert.equal(app.record().location.map, 'court');
  assert(app.text('云栖小院'));
});

test('P27 opening the map during a guided east gate fade still cancels explicit guidance', () => {
  const app = startRuntime({ storage: activityStorage('court', 425, 575) });
  app.ui('继续入山');
  directory(app, '东院');
  app.ui('带我去');
  assert(app.text('取消带路'));
  waitForPortalFade(app);
  app.ui('地图');
  app.tick(900);
  assert(app.text('山中地图'));
  app.ui('返回');
  app.tick(1200);
  assert(!app.text('取消带路'));
  assert.equal(app.record().location.map, 'court');
});

test('P19 a destination decode failure keeps the old world and permits a later crossing', () => {
  const imageFails = new Set(['assets/map_east.png']);
  const app = startRuntime({ storage: activityStorage('court', 425, 575), imageFails });
  app.ui('继续入山');
  app.worldTap(452, 569);
  app.tick(1600);
  assert.equal(app.record().location.map, 'court');
  assert(app.text('未能载入山中风景，请重试'));
  imageFails.clear();
  app.worldTap(408, 592);
  app.tick(1300);
  app.worldTap(452, 569);
  app.tick(3500);
  assert.equal(app.record().location.map, 'east');
});


test('P19 opening the archive during fade-out does not resume a stale portal on return', () => {
  const app = startRuntime({ storage: activityStorage('court', 425, 575) });
  app.ui('继续入山');
  app.worldTap(452, 569);
  for (let i = 0; i < 100 && !app.frame.fills.some(p => p.fill === '#141814' && p.alpha > .2); i++) app.tick(20);
  assert(app.frame.fills.some(p => p.fill === '#141814' && p.alpha > .2));
  app.ui('山中记');
  app.tick(1200);
  app.ui('返回');
  app.tick(1200);
  assert.equal(app.record().location.map, 'court');
});

function mapMarkerScene(app) {
  const arrow = app.frame.paths.find(shape => shape.color === '#a93528');
  assert(arrow, 'Missing painted player arrow');
  const preview = app.frame.draws.find(draw => {
    if (!/^assets\/map_\w+\.png$/.test(draw.file) || draw.args.length !== 4 || draw.args[2] >= 150) return false;
    const [x, y, w, h] = draw.args;
    const left = draw.matrix.x + x * draw.matrix.a;
    const top = draw.matrix.y + y * draw.matrix.d;
    return arrow.matrix.x >= left && arrow.matrix.x <= left + w * draw.matrix.a &&
      arrow.matrix.y >= top && arrow.matrix.y <= top + h * draw.matrix.d;
  });
  assert(preview, 'The painted marker must be on a scene thumbnail');
  return preview.file.slice('assets/map_'.length, -'.png'.length);
}

test('P28 a map opened during departure keeps the court arrow until its next redraw action', () => {
  const app = startRuntime({ storage: activityStorage('court', 425, 575) });
  app.ui('继续入山');
  app.worldTap(452, 569);
  waitForPortalFade(app);
  app.ui('地图');
  assert.equal(mapMarkerScene(app), 'court');
  app.tick(2300);
  assert.equal(app.record().location.map, 'east');
  assert.equal(mapMarkerScene(app), 'court', 'An idle map keeps the arrow where the player opened it');
  app.ui('＋');
  assert.equal(mapMarkerScene(app), 'east');
  app.ui('返回');
  app.ui('地图');
  assert.equal(mapMarkerScene(app), 'east');
});

test('P28 a foregrounded canvas reads the arrived position without saving the old marker', () => {
  const storage = activityStorage('court', 425, 575);
  const app = startRuntime({ storage });
  app.ui('继续入山');
  app.worldTap(452, 569);
  waitForPortalFade(app);
  app.ui('地图');
  app.tick(900);
  const destination = { map: 'east', x: 62, y: 522, face: 'right' };
  assert.deepEqual(app.record().location, destination);
  app.handlers.Hide();
  app.tick(1500);
  assert.deepEqual(app.record().location, destination);
  app.handlers.Show();
  app.tick();
  assert(app.text('山中地图'));
  assert.equal(mapMarkerScene(app), 'east');
  const cold = startRuntime({ storage });
  cold.ui('继续入山');
  assert(cold.text(maps.east.name));
  assert.deepEqual(cold.record().location, destination);
});

function coverEastArrival(date, daily) {
  const storage = activityStorage('court', 425, 575);
  storage.set(KEY + ':progress', JSON.stringify({ version: 1, data: { coach_done: 1, visited: ['foot', 'outer', 'court'], daily } }));
  const app = startRuntime({ storage, date });
  app.ui('继续入山');
  app.worldTap(452, 569);
  waitForPortalFade(app);
  app.ui('地图');
  app.tick(540);
  assert.deepEqual(app.record().location, { map: 'east', x: 62, y: 522, face: 'right' });
  return app;
}

test('P29 a covered arrival keeps the opening summary and selection until their own UI refreshes', () => {
  const app = coverEastArrival();
  const summary = mapName => app.frame.texts.some(label => label.value.startsWith(mapName + ' · 今日想做：'));
  const selectScene = name => {
    const label = app.frame.texts.find(label => label.scaled && label.value === name);
    assert(label, 'Missing panorama place ' + name);
    app.click(label.screenX, label.screenY);
  };
  assert(summary('云栖小院'));
  assert(app.text('云栖小院 · 你在这里'));
  assert(!app.text('带我去'));
  app.ui('＋');
  assert.equal(mapMarkerScene(app), 'east');
  app.ui('还原');
  assert(summary('云栖小院'));
  assert(app.text('云栖小院 · 你在这里'));
  selectScene('东院');
  assert(app.text('东院 · 抄经堂 · 你在这里'));
  selectScene('云栖小院');
  assert(app.text('云栖小院 · 已到访') && app.text('带我去'));
  assert(summary('云栖小院'));
  app.ui('返回');
  app.ui('地图');
  assert(summary('东院 · 抄经堂'));
  assert(app.text('东院 · 抄经堂 · 你在这里'));
});

const eastVisitTip = '东院：可以抄经、静坐或去竹林听雨。';

test('P29 showing the canvas refreshes the position arrow and retains the open map text', () => {
  const app = coverEastArrival('2026-12-06T10:00:00+08:00');
  assert.equal(mapMarkerScene(app), 'court');
  app.handlers.Hide();
  app.tick(1900);
  app.handlers.Show();
  app.tick();
  assert.equal(mapMarkerScene(app), 'east');
  assert(app.text('云栖小院 · 你在这里') && !app.text('带我去'));
  assert(app.frame.texts.some(label => label.value.startsWith('云栖小院 · 今日想做：')));
  assert.equal(app.record().location.map, 'east');
});

test('P29 a quick map return shows the east first-visit tip at its due time and reopening clears it', () => {
  const app = coverEastArrival('2026-12-06T10:00:00+08:00');
  app.ui('返回');
  assert(!app.text(eastVisitTip), 'The first-visit tip waits after a quick return');
  app.tick(1650);
  assert(app.text(eastVisitTip));
  app.ui('地图');
  app.ui('返回');
  assert(!app.text(eastVisitTip));
});

test('P29 an east first-visit tip that comes due behind the map stays dismissed', () => {
  const app = coverEastArrival('2026-12-06T10:00:00+08:00');
  app.tick(2100);
  app.ui('返回');
  assert(!app.text(eastVisitTip), 'A covered intro must not appear after its deadline');
});

test('P29 the east daily completion replaces the visit tip when the covered arrival finishes that task', () => {
  const app = coverEastArrival('2026-12-05T10:00:00+08:00');
  assert.equal(progress(app).daily.done.east, true);
  app.tick(2100);
  assert(app.text('今日小事完成 · 穿过月洞门去东院走走（1/3）'));
  app.ui('返回');
  assert(app.text('今日小事完成 · 穿过月洞门去东院走走（1/3）'));
  assert(!app.text(eastVisitTip));
});

test('P29 the last daily task keeps the full completion notice while the map is open', () => {
  const app = coverEastArrival('2026-12-05T10:00:00+08:00', {
    date: '2026-12-05', ids: ['jingshi', 'star', 'east'], done: { jingshi: true, star: true }
  });
  app.tick(690);
  assert(progress(app).daily.done.east);
  assert(app.text('山中地图'));
  assert(app.text('今日小事完成 · 穿过月洞门去东院走走（3/3）'));
  assert(app.text('今天的三件小事都做完了，慢慢逛吧'));
});

const coachText = '点地面走，点发光处交互';
const stoneText = '石碑：左边佛寺，右边道观';
const hasActivityTip = app => app.frame.texts.some(item => item.value.startsWith('操作提示：'));
const hallFromPath = app => {
  app.worldTap(240, 281);
  app.tick(2100);
};
const opensHall = app => app.frame.draws.some(item => item.file === 'assets/bg_hall.png');

test('P24 one tap opens the hall on arrival, preserves its approach, and leaves without reopening', () => {
  const app = startRuntime({ storage: activityStorage('court', 240, 432) });
  app.ui('继续入山');
  hallFromPath(app);
  assert(opensHall(app), 'A completed intentional route should enter the hall');
  assert(app.text('名字或称呼'));
  const arrival = app.record().location;
  assert.equal(arrival.map, 'court');
  assert(arrival.y < 390 && arrival.y > 330);
  assert.equal(progress(app).prayer_v1, undefined);
  app.ui('结束活动');
  app.tick(1000);
  assert(!opensHall(app));
  assert.deepEqual(app.record().location, arrival);
});

test('P24 the upper part of the visible NPC opens its conversation on arrival', () => {
  const app = startRuntime({ storage: activityStorage('outer', 270, 470) });
  app.ui('继续入山');
  app.worldTap(312, 394);
  app.tick(2200);
  assert(app.text('知了') && app.text('继续对话'));
  const arrival = app.record().location;
  app.ui('结束活动');
  app.tick(600);
  assert(!app.text('继续对话'));
  assert.deepEqual(app.record().location, arrival);
});

test('P24 nearby ground travel exposes the stone direction before a stone tap', () => {
  const app = startRuntime({ storage: activityStorage('foot', 172, 413) });
  app.ui('继续入山');
  assert(!app.text(stoneText));
  app.worldTap(211, 430);
  app.tick(1200);
  assert(app.text(stoneText), 'The approach exposes the direction in the world HUD');
  assert(!app.text('结束活动'));
  app.ui(stoneText);
  assert(app.frame.texts.filter(item => item.value === stoneText).length >= 2, 'The direction can also be read as a toast');
  app.worldTap(172, 413);
  app.tick(2450);
  assert(!app.text(stoneText));
});

test('P24 plain ground movement and a joystick pass near an activity do not activate it', () => {
  const app = startRuntime({ storage: activityStorage('court', 240, 432) });
  app.ui('继续入山');
  app.worldTap(237, 373);
  app.tick(1500);
  assert(!opensHall(app));
  app.walk(450, 40, 0);
  app.tick(1300);
  assert(!opensHall(app));
  assert(!app.text('结束活动'));
});

test('P24 a cancelled second touch and steering interrupt a pending direct interaction', () => {
  for (const cut of ['cancel-touch', 'joystick']) {
    const app = startRuntime({ storage: activityStorage('court', 240, 432) });
    app.ui('继续入山');
    app.worldTap(240, 281);
    app.tick(100);
    if (cut === 'joystick') app.walk(430, 46, 0, true);
    else {
      app.touch('Start', 1, 195, 468);
      app.tick(40);
      app.touch('Cancel', 1, 195, 468);
    }
    app.tick(2200);
    assert(!opensHall(app), cut);
    assert(!app.text('结束活动'), cut);
  }
});

test('P24 replacing a target opens only the replacement', () => {
  const app = startRuntime({ storage: activityStorage('court', 240, 432) });
  app.ui('继续入山');
  app.worldTap(240, 281);
  app.tick(80);
  app.worldTap(125, 481);
  app.tick(2700);
  assert(app.text('银杏树下 · 扫落叶') && app.text('结束活动'));
  assert(!opensHall(app));
});

test('P24 a locked activity and a fortune slip still require their original checks', () => {
  const home = startRuntime({ storage: activityStorage('home', 236, 356) });
  home.ui('继续入山');
  home.worldTap(240, 331);
  home.tick(700);
  assert(!home.text('结束活动'));
  assert(home.frame.texts.some(item => item.value.includes('天解锁田地')));

  const court = startRuntime({ storage: activityStorage('court', 240, 432) });
  court.ui('继续入山');
  court.worldTap(240, 352);
  court.tick(1500);
  assert(court.text('香炉旁 · 求签'));
  assert.equal(progress(court).slipbook, undefined);
  court.ui('香炉旁 · 求签');
  assert(court.text('纸签寄语，仅供放松。每天一张。'));
});

test('P24 the automatic coach is shown on the first itinerary and written once after its timer', () => {
  const storage = new Map();
  const app = startRuntime({ storage });
  app.ui('进入山中');
  app.ui('填写本机昵称');
  app.completeKeyboard('合成游测');
  app.ui('男 · 短发访客');
  app.ui('确认形象并入山');
  assert(app.text(coachText) && app.text('先随便走走'));
  app.ui('先随便走走');
  assert(app.text(coachText));
  assert.equal(progress(app).coach_done, undefined);
  app.tick(3050);
  assert(!app.text(coachText));
  assert.equal(progress(app).coach_done, 1);
  const reload = startRuntime({ storage });
  reload.ui('继续入山');
  assert(!reload.text(coachText));
  reload.ui('？');
  assert(reload.text(coachText));
});

test('P24 room tips mark only the opened activity and stay suppressed on reentry and cold read', () => {
  const storage = activityStorage('court', 240, 432);
  const sweepFromPath = app => {
    app.worldTap(125, 481);
    app.tick(2100);
    assert(app.text('银杏树下 · 扫落叶'));
  };
  const app = startRuntime({ storage });
  app.ui('继续入山');
  sweepFromPath(app);
  assert(hasActivityTip(app));
  assert.deepEqual(progress(app).activity_tips_seen, ['sweep']);
  app.ui('结束活动');
  sweepFromPath(app);
  assert(!hasActivityTip(app));
  const reload = startRuntime({ storage });
  reload.ui('继续入山');
  sweepFromPath(reload);
  assert(!hasActivityTip(reload));
  reload.ui('结束活动');
  hallFromPath(reload);
  assert(opensHall(reload) && !hasActivityTip(reload), 'The first-time hall flag must not add a tip over its original layout');
  assert.deepEqual(progress(reload).activity_tips_seen, ['sweep', 'muyu']);
});

test('P24 recognized seen flags from a web-format record suppress both automatic tips', () => {
  const storage = activityStorage('court', 240, 432);
  storage.set(KEY + ':progress', JSON.stringify({ version: 1, data: { coach_done: 1, activity_tips_seen: ['muyu'] } }));
  const app = startRuntime({ storage });
  app.ui('继续入山');
  assert(!app.text(coachText));
  hallFromPath(app);
  assert(opensHall(app) && !hasActivityTip(app));
  assert.deepEqual(progress(app).activity_tips_seen, ['muyu']);
});

test('P25 the courtyard and east spawn their original scenery leaves without moving the visitor or changing saves', () => {
  for (const [map, x, y] of [['court', 240, 432], ['east', 270, 465]]) {
    const app = startRuntime({ storage: activityStorage(map, x, y), randomSeed: 96 });
    app.ui('继续入山');
    const drawnLeaves = () => app.frame.draws.filter(item => /^assets\/spr\/leaf_(ginkgo|brown)\.png$/.test(item.file));
    assert.equal(drawnLeaves().length, 0);
    app.tick(900);
    assert.equal(drawnLeaves().length, 1, map + ' leaf spawn');
    const first = drawnLeaves()[0].matrix;
    app.tick(300);
    assert.notDeepEqual(drawnLeaves()[0].matrix, first);
    assert.deepEqual(app.record().location, { map, x, y, face: 'up' });
  }
});

test('P25 ginkgo uses an alpha mask and shows the foot locator only under the canopy', () => {
  const points = [[262, 431], [270, 431], [278, 431]];
  const makeCanvas = ({ width, height }) => {
    const pixels = new Uint8ClampedArray(width * height * 4);
    if (width === 480 && height === 856) {
      for (const [x, y] of points) pixels[(y * width + x) * 4 + 3] = 255;
    }
    const ctx = { drawImage() {}, getImageData: () => ({ width, height, data: pixels }) };
    return { getContext: () => ctx };
  };
  for (const [x, y, under] of [[270, 465, true], [220, 465, false], [330, 526, false]]) {
    const app = startRuntime({ storage: activityStorage('east', x, y), offscreen: makeCanvas });
    app.ui('继续入山');
    assert.equal(app.frame.strokes.some(item => item.color === '#ffe6a6'), under);
  }
});

test('P25 an exposed reduced-motion preference hides the source fireflies and reacts to changes', () => {
  const setting = { matches: true };
  const app = startRuntime({
    storage: activityStorage('foot', 172, 316),
    date: '2026-12-05T20:00:00+08:00',
    matchMedia(query) { assert.equal(query, '(prefers-reduced-motion: reduce)'); return setting; }
  });
  app.ui('继续入山');
  const draws = () => app.frame.draws.some(item => item.file === 'assets/fx/fireflies.png');
  assert.equal(draws(), false);
  setting.matches = false;
  app.tick(1100);
  assert.equal(draws(), true);
  setting.matches = true;
  app.tick(1100);
  assert.equal(draws(), false);
});

test('P25 the original hall track reports mute, load, playback, failure, and successful retry', async () => {
  const app = startRuntime({ storage: activityStorage('court', 240, 432) });
  app.ui('继续入山');
  const status = text => assert(app.text('♫ 《大悲咒》 · ' + text), text);
  status('已静音');
  app.ui('开声音');
  status('加载中');
  app.packageRequests.find(item => item.name === 'audio-court').ready();
  await waitAudio();
  app.tick();
  status('播放中');
  const player = app.audio.find(item => item.src === recordings.court.file);
  app.worldTap(240, 281);
  app.tick(1400);
  status('播放中');
  assert.equal(app.audio.filter(item => item.src === recordings.court.file).length, 1);
  player.fail();
  app.tick();
  status('未能载入');
  app.ui('重试背景音乐');
  await waitAudio();
  app.tick();
  status('播放中');
});

test('P26 the map pauses plain point-to-walk and closing resumes to the same ground target', () => {
  const app = startRuntime({ storage: activityStorage('court', 240, 432) });
  app.ui('继续入山');
  app.worldTap(302, 510);
  app.tick(160);
  app.ui('地图');
  const paused = app.hero();
  app.tick(2400);
  const held = app.hero();
  assert.deepEqual([held.x, held.y], [paused.x, paused.y]);
  app.ui('返回');
  app.tick(2200);
  near(app.hero().x, 302, 6);
  near(app.hero().y, 510, 6);
  assert(!app.text('结束活动'));
});

test('P26 both the tapped hall and the same-map activity selection resume only after closing the map', () => {
  for (const source of ['world', 'map']) {
    const app = startRuntime({ storage: activityStorage('court', 240, 432) });
    app.ui('继续入山');
    if (source === 'map') {
      app.ui('地图');
      app.ui('佛堂 · 敲木鱼祈福');
      assert(!app.text('取消带路'), 'The current-map activity uses direct walking');
    } else app.worldTap(240, 281);
    app.tick(110);
    app.ui('地图');
    const paused = app.hero();
    app.tick(1800);
    assert(!opensHall(app));
    assert.deepEqual([app.hero().x, app.hero().y], [paused.x, paused.y]);
    app.ui('返回');
    app.tick(2100);
    assert(opensHall(app));
    const arrived = app.record().location;
    app.ui('结束活动');
    app.tick(1400);
    assert(!opensHall(app));
    assert.deepEqual(app.record().location, arrived);
  }
});

test('P26 choosing another activity in the map replaces a paused direct route', () => {
  const app = startRuntime({ storage: activityStorage('court', 240, 432) });
  app.ui('继续入山');
  app.worldTap(240, 281);
  app.tick(140);
  app.ui('地图');
  app.ui('拿起扫帚 · 扫落叶');
  app.tick(2600);
  assert(!opensHall(app));
  assert(app.text('银杏树下 · 扫落叶'));
});

test('P26 opening the map or pressing cancel stops explicit guidance without resuming it', () => {
  const app = startRuntime({ storage: activityStorage('foot', 172, 316) });
  app.ui('继续入山');
  for (const interrupt of ['地图', '取消带路']) {
    directory(app, '青崖小观');
    app.ui('带我去');
    assert(app.text('取消带路'));
    app.tick(220);
    app.ui(interrupt);
    if (interrupt === '地图') {
      app.tick(1300);
      app.ui('返回');
    }
    const stopped = app.hero();
    app.tick(2600);
    assert.equal(app.record().location.map, 'foot');
    assert.deepEqual(app.hero(), stopped);
    assert(!app.text('取消带路'));
  }
});

const fishDate = '2026-12-05';
const previousFish = { mo: { n: 2, max: 52 } };
const fishTask = '在池塘钓到一条鱼';

function fishingStorage() {
  const storage = activityStorage('court', 105, 638);
  storage.set(saveKey, JSON.stringify({ version: 1, data: {
    coach_done: 1,
    fishbook: previousFish,
    daily: { date: fishDate, ids: ['fish', 'sweep', 'bell'], done: {} },
    activity_marks: { date: fishDate, done: {} },
    daily_activity: { date: fishDate, sitSeconds: 16, fish: 0 }
  } }));
  return storage;
}

function fishEvidence(app) {
  const { fishbook, daily, activity_marks, daily_activity } = progress(app);
  return {
    book: fishbook,
    taskDone: !!daily.done.fish,
    activityDone: !!activity_marks.done.fish,
    today: daily_activity.fish
  };
}

function canvasLines(app) {
  return app.frame.texts.map(entry => String(entry.value));
}

function checkFishTask(app, completed) {
  app.ui('结束活动');
  app.ui('山中记');
  app.ui('每日');
  const task = canvasLines(app).find(line => line.includes(fishTask));
  assert(task, canvasLines(app).join(' | '));
  assert.equal(task.endsWith(' ✓'), completed, task);
  return task;
}

function checkFishBook(app, count) {
  app.ui('鱼类图鉴');
  assert(app.text('已收集 ' + count + ' / 5 种'), canvasLines(app).join(' | '));
  assert(app.text('墨鳞鲤 · 2 条 · 最大 52 cm'));
  assert.equal(app.frame.draws.filter(d => /_sil\.png$/.test(d.file)).length, 5 - count);
  return canvasLines(app).find(line => line.includes('已收集'));
}

test('B32 a first catch with working storage announces a new record, persists it and completes the fish task once', t => {
  const app = enterFishing(fishingStorage());
  landFishByTouch(app);
  const settled = fishEvidence(app);
  assert.equal(Object.keys(settled.book).length, 2);
  const [id, score] = Object.entries(settled.book).find(([id]) => id !== 'mo');
  assert.equal(score.n, 1);
  const kinds = require(path.join(build, 'fixed/fish-data.js'));
  const fish = kinds.find(fish => fish.id === id);
  confirmOutcome(app, '轻轻把鱼放回池中', [
    '鱼类图鉴 +1 · 新记录「' + fish.name + '」',
    '体长 ' + score.max + ' cm', '鱼类图鉴 2 / 5'
  ]);
  const pond = canvasLines(app);
  assert(pond.includes('新图鉴 · ' + fish.name + ' · ' + score.max + ' cm'), pond.join(' | '));
  assert(!pond.includes('重试记录这条鱼'));
  const book = checkFishBook(app, 2);
  app.ui('返回池塘');
  const task = checkFishTask(app, true);
  const cold = enterFishing(app.storage);
  const coldBook = checkFishBook(cold, 2);
  cold.ui('返回池塘');
  const coldTask = checkFishTask(cold, true);
  assert.equal(settled.taskDone, true);
  assert.equal(settled.activityDone, true);
  assert.equal(settled.today, 1);
  assert.deepEqual(fishEvidence(cold), settled);
  t.diagnostic(JSON.stringify({ pond, book, task, coldBook, coldTask, settled }));
});

const retry = '重试记录这条鱼';
const catchLine = app => canvasLines(app).find(line => /^青鳉 · \d+ cm$/.test(line));
const dataWrites = app => app.storageWrites.map(({ key, value }) =>
  key === saveKey ? JSON.parse(value).data : null).filter(Boolean);
const fishTotal = book => Object.values(book || {}).reduce((sum, fish) => sum + fish.n, 0);
function rejectNewFish(app) {
  app.rejectProgressWrite(data => fishTotal(data.fishbook) > 2);
}
function editProgress(app, patch) {
  const current = JSON.parse(app.storage.get(saveKey));
  app.storage.set(saveKey, JSON.stringify({ ...current, data: { ...current.data, ...patch } }));
}
function openFishAfterFailure() {
  const app = enterFishing(fishingStorage());
  rejectNewFish(app);
  landFishByTouch(app);
  return app;
}
function storageWith(data) {
  const storage = activityStorage('court', 105, 638);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { coach_done: 1, ...data } }));
  return storage;
}
function openArchive(app, tab) {
  app.ui('山中记');
  app.ui(tab);
}

test('failed writes preserve the exact catch across retries and map, and record it once after recovery', t => {
  const app = openFishAfterFailure();
  const pending = catchLine(app);
  assert(pending);
  assert(app.text(retry));
  assert(!app.text('完成了'));
  assert(!app.text('再钓一竿'));
  assert.equal(fishTotal(progress(app).fishbook), 2);
  assert(!fishEvidence(app).taskDone && !fishEvidence(app).activityDone && fishEvidence(app).today === 0);
  app.resize(320, 568);
  app.ui(retry);
  assert.equal(catchLine(app), pending);
  app.ui('地图');
  app.ui('返回');
  assert.equal(catchLine(app), pending);
  assert.equal(dataWrites(app).filter(data => fishTotal(data.fishbook) === 3).length, 2);

  app.rejectProgressWrite(() => false);
  app.ui(retry);
  assert(app.text('完成了'));
  assert(app.text('体长 ' + pending.split(' · ')[1]));
  assert(app.text('鱼类图鉴 2 / 5'));
  app.ui('好的');
  assert(!app.text(retry));
  assert(app.text('新图鉴 · ' + pending));
  const saved = fishEvidence(app);
  assert.deepEqual(saved.book.qing, { n: 1, max: Number(pending.match(/\d+/)[0]) });
  assert.equal(saved.today, 1);
  assert(saved.taskDone && saved.activityDone);
  const cold = enterFishing(app.storage);
  cold.ui('鱼类图鉴');
  assert(cold.text('已收集 2 / 5 种'));
  assert.deepEqual(fishEvidence(cold), saved);
  t.diagnostic(JSON.stringify({ pending, beforeSuccessFishbookWrites: 2, cold: fishEvidence(cold) }));
});

test('retry after midnight updates the still-retained capture date and leaves the new day unmarked', t => {
  const app = openFishAfterFailure();
  const pending = catchLine(app);
  assert(app.text(retry));
  const next = '2026-12-06';
  app.setDate(next + 'T00:00:01+08:00');
  editProgress(app, { daily: { date: next, ids: ['fish', 'bell', 'sweep'], done: {} } });
  app.tick(100);
  app.rejectProgressWrite(() => false);
  app.ui(retry);
  assert(app.text('体长 ' + pending.split(' · ')[1]));
  assert(!canvasLines(app).some(line => line.includes('每日任务已打勾')));
  assert(!progress(app).daily.done.fish);
  assert.deepEqual(progress(app).daily_activity, { date: fishDate, sitSeconds: 16, fish: 1 });
  assert(!progress(app).activity_marks.done.fish);
  const cold = enterFishing(app.storage);
  assert.equal(progress(cold).fishbook.qing.n, 1);
  assert.equal(progress(cold).daily_activity.date, fishDate);
  t.diagnostic(JSON.stringify({ daily: progress(app).daily, dailyActivity: progress(app).daily_activity }));
});

test('retry after the new activity day is already recorded must preserve its count', t => {
  const app = openFishAfterFailure();
  assert(app.text(retry));
  const next = '2026-12-06';
  app.setDate(next + 'T00:00:01+08:00');
  const nextActivity = { date: next, sitSeconds: 52, fish: 4 };
  editProgress(app, { daily: { date: next, ids: ['fish', 'bell', 'sweep'], done: {} },
    daily_activity: nextActivity, activity_marks: { date: next, done: { bell: true } } });
  app.tick(100);
  app.rejectProgressWrite(() => false);
  app.ui(retry);
  assert.equal(progress(app).fishbook.qing.n, 1);
  assert.deepEqual(progress(app).daily_activity, nextActivity);
  assert(!progress(app).daily.done.fish);
  assert.deepEqual(progress(app).activity_marks, { date: next, done: { bell: true } });
  t.diagnostic(JSON.stringify({ daily: progress(app).daily, dailyActivity: progress(app).daily_activity }));
});

test('ending the activity releases an unrecorded catch without changing storage', () => {
  const app = openFishAfterFailure();
  assert(app.text(retry));
  app.ui('结束活动');
  const resumed = enterFishing(app.storage);
  assert(resumed.text('抛竿'));
  assert(!resumed.text(retry));
  assert.equal(fishTotal(progress(resumed).fishbook), 2);
  assert(!fishEvidence(resumed).taskDone && fishEvidence(resumed).today === 0);
});

test('both WeChat fish catalogue entry points warn about invalid stored data', () => {
  const app = startRuntime({ storage: storageWith({ fishbook: null }) });
  app.ui('继续入山');
  openArchive(app, '图鉴');
  assert(app.text('图鉴暂时无法读取'));
  assert(!app.text('鱼类图鉴 · 已收集 0 / 5 种'));
  app.ui('返回');
  app.ui('坐下钓鱼');
  app.ui('鱼类图鉴');
  assert(app.text('图鉴暂时无法读取'));
  assert(!app.text('未解锁'));
  assert.equal(progress(app).fishbook, null);
});

test('the 375px daily archive and exit preview surface copy totals, old discrepancies and extent of the summary', t => {
  const copies = ['上善若水', '知足不辱', '天长地久', '大象无形', '道法自然'].map((text, i) => ({
    text, source: i % 2 ? 'copy' : 'qin'
  }));
  const goods = ['薄荷茶', '菊花茶', '金银花茶', '艾草香囊', '四味香囊', '薄荷茶'];
  const app = startRuntime({ width: 375, height: 667, storage: storageWith({
    copied: 100, qin_copied: 50, sit_total: 60, sit_by: { zen: 90 },
    daily_activity: { date: fishDate, sitSeconds: 19, fish: 3 },
    journal_today: { date: fishDate, bell: 2, copiesTotal: 105, goodsTotal: 6, copies, goods }
  }) });
  app.ui('继续入山');
  openArchive(app, '每日');
  assert(app.text('分地点记录比累计多 30 秒，保留旧记录'));
  app.ui('今日札记');
  assert(app.text('撞钟 2 声'));
  assert(app.text('今日抄句 105 句 · 累计 150 句'));
  assert(app.text('最近保留 5 条抄句 · 6 份茶与香囊'));
  const pages = [canvasLines(app)];
  while (app.text('下一页')) {
    app.ui('下一页');
    pages.push(canvasLines(app));
    assert(pages.length <= 11);
  }
  assert(pages.flat().some(line => line.includes('四味香囊')));
  app.ui('返回');
  app.ui('离开');
  assert(app.text('今日抄句 105 句 · 累计 150 句'));
  assert(app.text('详情见「山中记 → 每日 → 今日札记」'));
  const exit = canvasLines(app);
  app.resize(320, 568);
  const hintY = app.frame.texts.find(x => x.value.startsWith('详情见')).screenY;
  const buttonY = app.frame.texts.find(x => x.value === '继续逛逛').screenY;
  assert(buttonY - hintY > 25);
  app.ui('继续逛逛');
  assert(app.text('山中记'));
  t.diagnostic(JSON.stringify({ pages, exit, compactPreview: { hintY, buttonY } }));
});

test('an unsaved copy total is marked pending in the archive until the next successful read and write', t => {
  const app = startRuntime({ storage: activityStorage('east', 240, 322), width: 375, height: 667 });
  openCopy(app);
  app.rejectProgressWrite(data => data.copied === 1);
  for (const char of copyData.lines[0].text) tapTile(app, char);
  app.ui('好的');
  app.ui('结束活动');
  openArchive(app, '每日');
  app.ui('今日札记');
  const pending = canvasLines(app).find(line => line.includes('部分记录待保存'));
  assert.equal(pending, '今日抄句 1 句 · 累计 1 句 · 部分记录待保存');
  assert.equal(progress(app).copied, undefined);
  app.ui('返回');
  app.rejectProgressWrite(() => false);
  openArchive(app, '每日');
  app.ui('今日札记');
  assert(app.text('今日抄句 1 句 · 累计 1 句'));
  assert.equal(progress(app).copied, 1);
  t.diagnostic(JSON.stringify({ pending, persistedCopies: progress(app).copied }));
});

const rendered = app => app.frame.texts.map(item => item.value).join('');

test('扫叶拒绝存档时保留清净和最佳值，山中记不累计', () => {
  const app = sweepFixture();
  const previous = progress(app);
  app.rejectProgressWrite(next => Boolean(next.sweep_clean));
  app.tick(5200);
  const pile = { x: 300, y: 500 };
  const distance = point => Math.hypot(point.x - pile.x, point.y - pile.y);
  for (let turn = 0; turn < 96 && !app.text('再扫一次'); turn++) {
    const map = sweepArt(app);
    const leaf = app.frame.draws.filter(item => /leaf_(brown|ginkgo)\.png$/.test(item.file))
      .map(item => ({ x: (item.matrix.x - map.x) / map.a, y: (item.matrix.y - map.y) / map.d }))
      .filter(point => distance(point) >= 28)
      .sort((a, b) => distance(b) - distance(a))[0];
    assert(leaf);
    const ratio = 24 / distance(leaf);
    const before = { x: Math.max(101, Math.min(329, leaf.x + (leaf.x - pile.x) * ratio)),
      y: Math.max(371, Math.min(529, leaf.y + (leaf.y - pile.y) * ratio)) };
    dragBroom(app, before, pile);
  }
  assert(app.text('好的'));
  assert.match(rendered(app), /本轮清扫未能保存/);
  assert.doesNotMatch(rendered(app), /清净 \+1|最快一次/);
  const next = progress(app);
  assert.equal(next.sweep_clean, previous.sweep_clean);
  assert.equal(next.sweep_best, previous.sweep_best);
  assert(!next.activity_marks?.done?.sweep);
});

test('八段锦首次引导中的划屏和箭头都能实际跟拍', () => {
  const app = daoStart('当院晨练 · 跟道长做八段锦', [213, 435]);
  assert.match(rendered(app), /朝提示方向划屏或点下方箭头/);
  assert.doesNotMatch(rendered(app), /方向键/);
  app.ui('开始');
  app.tick(500);
  app.touch('Start', 7, 197, 343);
  app.touch('Move', 7, 197, 294);
  app.touch('End', 7, 197, 294);
  app.tick(20);
  assert(app.text('跟上了 · 两手托天'));
  app.tick(3380);
  app.ui('→');
  assert(app.text('跟上了 · 单手上举'));
});

test('私人田首提示不要求浇水，未浇水的薄荷在北京零点后可收', () => {
  const storage = homeStorage(240, 357, 7);
  const app = startRuntime({ storage, date: '2026-12-05T23:59:55+08:00' });
  app.ui('继续入山');
  app.ui('照看我的田');
  assert.match(rendered(app), /种下后次日可收，也可以浇水照料/);
  app.ui('开始种植');
  app.ui('薄荷');
  onBoard(app, 65, 106);
  app.ui('好的');
  assert.equal(progress(app).field_plots[0].water, false);
  onBoard(app, 65, 106);
  assert.equal(progress(app).inv, undefined);
  app.setDate('2026-12-06T00:00:00+08:00');
  app.tick(1020);
  onBoard(app, 65, 106);
  assert.equal(progress(app).field_plots[0], null);
  assert.equal(progress(app).inv.herbs.mint, 2);
  app.ui('好的');
  assert.equal(progress(app).inv.herbs.mint, 2);
});

test('道长第五轮对话和网页源数据一致，提示点烛、送纸和抄写', () => {
  const storage = activityStorage('dao', 276, 316);
  storage.set(saveKey, JSON.stringify({ version: 1, data: { talk_daozhang: 4 } }));
  const app = startRuntime({ storage, width: 375, height: 667 });
  app.ui('继续入山');
  app.ui('和明溪道长说话');
  app.ui('继续对话');
  const sentence = require(path.join(build, 'fixed/npc-data.js')).daozhang.talks[4][0];
  const webNpc = fs.readFileSync(path.resolve(__dirname, '../../v2/js/npc.js'), 'utf8');
  assert(webNpc.includes("['" + sentence + "']"));
  assert.match(sentence, /祈愿亭.*点烛送纸.*抄一句《道德经》/);
  assert(rendered(app).includes(sentence));
  assert.doesNotMatch(rendered(app), /弹几声/);
  app.tick(260);
  app.ui('继续对话');
  assert(progress(app).activity_marks.done.talk_daozhang);
});

test('跨零点静坐总长满一分钟但当日不足一分钟时，结果卡不误报已完成', () => {
  const storage = activityStorage('east', 401, 404);
  const app = startRuntime({ storage, date: '2026-12-05T23:59:30+08:00' });
  app.ui('继续入山');
  app.ui('入禅堂 · 静坐');
  app.ui('坐上蒲团');
  app.tick(30000);
  app.setDate('2026-12-06T00:00:35+08:00');
  app.tick(35000);
  app.ui('起身');
  assert(app.text('还差一点'));
  assert(!app.text('静坐满了一分钟'));
  assert.match(rendered(app), /跨过零点/);
  assert.notEqual(progress(app).daily?.done?.zen, true);
});
