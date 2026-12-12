const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function boot(muted) {
  const nodes = [], media = [], values = new Map([['mute', muted]]);
  const param = () => ({value: 1, setValueAtTime(v) {this.value = v;}, setTargetAtTime(v) {this.value = v;}, linearRampToValueAtTime(v) {this.value = v;}, exponentialRampToValueAtTime(v) {this.value = v;}, cancelScheduledValues() {}});
  const node = kind => {
    const n = {kind, links: [], gain: param(), frequency: param(), Q: param(), connect(dest) {this.links.push(dest); return dest;}, disconnect() {this.links = [];}, start() {this.started = true;}, stop() {this.stopped = true;}};
    nodes.push(n);
    return n;
  };
  class Context {
    constructor() {this.currentTime = 0; this.sampleRate = 1000; this.state = 'running'; this.destination = node('destination');}
    createGain() {return node('gain');}
    createBufferSource() {return node('buffer');}
    createOscillator() {return node('oscillator');}
    createBiquadFilter() {return node('filter');}
    createConvolver() {return node('convolver');}
    createBuffer(channels, length) {const data = Array.from({length: channels}, () => new Float32Array(length)); return {duration: length / this.sampleRate, getChannelData: c => data[c]};}
    createMediaElementSource(a) {a.source = node('media'); return a.source;}
  }
  class Audio {
    constructor() {this.paused = true; this.currentTime = 17; media.push(this);}
    play() {const starting = this.paused; this.paused = false; if (starting && this.onplaying) this.onplaying(); return Promise.resolve();}
    pause() {this.paused = true;}
    removeAttribute(k) {delete this[k];}
    load() {}
  }
  const c = {console, Math, Float32Array, AudioContext: Context, Audio, AbortController,
    Phaser: {Scene: class {}, BlendModes: {ADD: 1}},
    Store: {P: {has: () => false}, get: (k, fallback) => values.has(k) ? values.get(k) : fallback, set(k, value) {values.set(k, value); return true;}},
    document: {hidden: false, addEventListener() {}, dispatchEvent() {}, getElementById: () => ({innerHTML: ''})},
    CustomEvent: class {}, addEventListener() {}, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    fetch: () => Promise.resolve({ok: true, json: () => Promise.resolve({paras: ['大道无形，生育天地；']})}),
    Robe: {cur: {}, RobeTex: class {apply() {}}}, Sit: {fmt: () => '0', total: () => 0},
    Game: {ui: {toast() {}, mgOpen() {}}}};
  c.window = c;
  vm.createContext(c);
  const load = name => vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', name), 'utf8'), c);
  load('audio.js'); c.Sfx.unlock(); load('music.js'); load('quiet-room.js');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/jingshi.js'), 'utf8') + '\nglobalThis.JingshiSceneUnderTest = JingshiScene;', c);
  const graphic = new Proxy({}, {get: (_, key) => key === 'then' ? undefined : () => graphic});
  const scene = new c.JingshiSceneUnderTest();
  Object.assign(scene, {add: {image: () => graphic, graphics: () => graphic, ellipse: () => graphic, circle: () => graphic, text: () => graphic}, cameras: {main: {fadeIn() {}}}, scale: {on() {}, off() {}}, events: {once() {}}, fit() {}});
  return {c, scene, nodes, media, values};
}

for (const muted of [false, true]) {
  test(`静室清理来路环境声并只延续空山归背景，保持主动静音=${muted}`, () => {
    const {c, scene, nodes, media, values} = boot(muted);
    c.Sfx.ambient('wind');
    const oldAmbient = nodes.find(n => n.kind === 'buffer' && n.started && !n.stopped);
    assert(oldAmbient);
    c.Sfx.music('dao');
    const recording = media[0], source = recording.source;
    scene.create();
    assert.equal(nodes.filter(n => n.kind === 'buffer' && n.loop && n.started && !n.stopped).length, 0, '静室不得在原曲上叠加持续合成环境声');
    assert.equal(oldAmbient.stopped, true, '进入静室须停止上一场景环境声');
    assert.equal(c.Sfx.ambKind, null);
    assert.equal(c.Sfx.recordedMusic.src, 'audio/bgm/kongshan-gui.mp3');
    assert.equal(c.Sfx.recordedMusic.id, 'jingshi');
    assert.equal(media.length, 1, '静室沿用道观媒体实例');
    assert.equal(recording.source, source);
    assert.equal(recording.currentTime, 17, '场景切换不重置背景进度');
    assert.equal(recording.paused, false);
    assert.equal(c.Sfx.muted, muted);
    assert.equal(values.get('mute'), muted);
    assert.equal(c.Sfx.out().gain.value, muted ? 0 : 1);
  });
}

test('后台和音频暂停时不排队合成乐音，恢复后继续正常调度', () => {
  const {c, nodes} = boot(false);
  const timers = [];
  c.setTimeout = fn => timers.push(fn);
  c.Sfx.music('foot');
  const tick = () => timers.splice(0).forEach(fn => fn());
  const count = nodes.length;
  c.document.hidden = true;
  tick();
  c.document.hidden = false;
  c.Sfx.ctx().state = 'suspended';
  tick();
  assert.equal(nodes.length, count);
  c.Sfx.ctx().state = 'running';
  tick();
  assert.ok(nodes.length > count);
});
