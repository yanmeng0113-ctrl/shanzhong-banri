'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { optimizePng } = require('./optimize-png.cjs');
const { bakeAvatars } = require('./avatar-art.cjs');

const packageBudget = { mainRawBytes: 4000000, totalRawBytes: 30000000 };
const root = path.join(__dirname, '..');
const repoRoot = path.dirname(root);
const output = path.join(root, 'build');
const proofPath = path.join(root, 'build-manifest.json');
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const asJson = value => JSON.stringify(value, null, 2) + '\n';
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const used = new Map();
const payload = new Map();

function getFixed(file) {
  assert(/^v2\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+$/.test(file) &&
    !file.split('/').includes('..'), 'Invalid v2 input: ' + file);
  if (!used.has(file)) {
    const bytes = fs.readFileSync(path.join(repoRoot, file));
    used.set(file, { bytes, size: bytes.length, sha256: sha256(bytes) });
  }
  return used.get(file).bytes;
}

function getText(file) {
  return getFixed(file).toString('utf8').replace(/\r\n/g, '\n');
}

function put(dest, data, h5Path = null) {
  assert(/^(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+$/.test(dest));
  assert(!dest.split('/').includes('..') && !payload.has(dest), dest);
  payload.set(dest, { bytes: Buffer.from(data), h5Path });
}

function putFixed(dest, file) {
  const bytes = getFixed(file);
  put(dest, file.endsWith('.png') ? optimizePng(bytes) : bytes, file);
}
function exported(value) { return "'use strict';\nmodule.exports = " + asJson(value).trimEnd() + ';\n'; }

const mapsFile = 'v2/js/maps.js';
const mapsCode = getText(mapsFile);
const world = { window: {} };
vm.runInNewContext(mapsCode, world, { timeout: 1000 });
const maps = world.window.MAPS;
put('fixed/maps.js', "'use strict';\nconst window = {};\n" + mapsCode +
  '\nmodule.exports = { maps: window.MAPS, homeAccess: window.HomeAccess };\n', mapsFile);
putFixed('fixed/path.js', 'v2/js/path.js');
putFixed('fixed/quiet-room.js', 'v2/js/quiet-room.js');
putFixed('assets/spr/xianglu.png', 'v2/assets/spr/xianglu.png');
const weather = getText('v2/js/ambient-fx.js');
put('fixed/ambient-mode.js', "'use strict';\n" + section(weather, ' function mode(', ' function mount(') +
  '\nmodule.exports = mode;\n', 'v2/js/ambient-fx.js');
const mainFile = 'v2/js/main.js';
const mainCode = getText(mainFile);
const tipsCode = section(mainCode, ' ACTIVITY_TIPS:{', ' startupNotice(){');
const activityTips = vm.runInNewContext('({' + tipsCode + '}).ACTIVITY_TIPS', {}, { timeout: 1000 });
put('fixed/activity-tips.js', exported(activityTips), mainFile);
putFixed('assets/fx/fireflies.png', 'v2/assets/fx/fireflies.png');
for (const notice of ['LICENSE', 'NOTICE.md']) {
  const file = 'third-party/pixelfx/' + notice;
  const h5 = 'v2/' + file;
  const bytes = getFixed(h5);
  put(file, bytes, h5);
}
const minimap = getText('v2/js/minimap.js');
assert(minimap.indexOf('const LBL=') >= 0 && minimap.indexOf('const M={') > minimap.indexOf('const LBL='));
put('fixed/guide-rules.js', [
  "'use strict';",
  "const {maps: MAPS} = require('./maps.js');",
  minimap.slice(minimap.indexOf('const LBL='), minimap.indexOf('const M={')),
  'module.exports = {labels:LBL, tasks:TASK, nextHop};'
].join('\n'), 'v2/js/minimap.js');

const panorama = getText('v2/js/panorama.js');
const prefixEnd = panorama.indexOf(' const locks=');
assert(prefixEnd > 0, 'Missing H5 town overview data');
const overview = vm.runInNewContext(panorama.slice(0, prefixEnd) + '\nreturn {w: W, h: H, nodes};\n})();',
  {}, { timeout: 1000 });
// Copy the Web atlas topology, sampling each cubic into the existing Mini Game polyline view.
const roadStart = panorama.indexOf("c.lineCap='round';c.lineJoin='round';c.beginPath();");
const roadEnd = panorama.indexOf('c.lineWidth=18', roadStart);
assert(roadStart >= 0 && roadEnd > roadStart, 'Missing H5 travel lines');
const roads = [];
for (const match of panorama.slice(roadStart, roadEnd).matchAll(/c\.(moveTo|lineTo|bezierCurveTo)\s*\(([^)]+)\)/g)) {
  const method = match[1], args = match[2].split(',').map(Number);
  assert(args.every(Number.isFinite), 'Unexpected H5 road command');
  if (method === 'moveTo') {
    assert.equal(args.length, 2);
    roads.push([args]);
  } else {
    const route = roads.at(-1);
    assert(route, 'Road command without start');
    if (method === 'lineTo') {
      assert.equal(args.length, 2);
      route.push(args);
    } else {
      assert.equal(args.length, 6);
      const [x0, y0] = route.at(-1);
      const [x1, y1, x2, y2, x3, y3] = args;
      for (let i = 1; i <= 16; i++) {
        const t = i / 16, u = 1 - t;
        const cubic = (a, b, c, d) => a*u*u*u + 3*b*u*u*t + 3*c*u*t*t + d*t*t*t;
        route.push([cubic(x0, x1, x2, x3), cubic(y0, y1, y2, y3)]);
      }
    }
  }
}
assert.equal(roads.length, 3);
assert(roads.every(route => route.length > 1));
overview.roads = roads;

const npcFile = 'v2/js/npc.js';
const npcCode = getText(npcFile);
const npcData = vm.runInNewContext(before(npcCode, 'const $=id') + '\nreturn NPC;})();',
  {}, { timeout: 1000 });
put('fixed/npc-data.js', exported(npcData), npcFile);
const npcIds = Object.values(maps).flatMap(map => (map.npcs || []).map(n => n.id));
const npcTextures = Object.fromEntries(npcIds.map(id => {
  const match = npcCode.match(new RegExp('\\b' + id + ":\\{name:'[^']+',tex:'([^']+)'"));
  assert(match, 'Unknown H5 NPC texture ' + id);
  return [id, match[1]];
}));
const overlays = {
  foot: [{ key: 'foot_home_path', depth: 1 }, { key: 'foot_home_gate_front', depth: 712 }],
  court: [{ key: 'court_south_gate_front', depth: 802 }],
  east: [{ key: 'east_ginkgo_front', depth: 510 }]
};
const layers = getText('v2/js/world.js');
const npcSizeLiteral = layers.match(/\bconst npcSize=(\{[^}]+\});/);
assert(npcSizeLiteral, 'Missing H5 NPC display sizes');
const npcSizes = vm.runInNewContext('(' + npcSizeLiteral[1] + ')', {}, { timeout: 1000 });
put('fixed/ginkgo-cover.js', "'use strict';\n" + section(layers, 'const GINKGO_MARKER_SAMPLES=', '// 入口光圈') +
  '\nmodule.exports = ginkgoCoversHero;\n', 'v2/js/world.js');
for (const { key, depth } of Object.values(overlays).flat()) {
  assert(layers.includes("'" + key + "').setOrigin(0).setDepth(" + depth + ')'), key + ' layer differs from the v2 scene');
}

const hero = JSON.parse(getText('v2/assets/hero_sheet.json'));
const lookSource = getText('v2/js/look.js');
const robeSource = getText('v2/js/robe.js');
const lookCore = lookSource.slice(lookSource.indexOf('const choices='), lookSource.indexOf('function sourceKey('));
const robeCore = robeSource.slice(robeSource.indexOf('const TIERS='), robeSource.indexOf('class RobeTex'));
put('fixed/look-rules.js', [
  "'use strict';",
  lookCore,
  robeCore,
  'module.exports = {choices, original, skins, bitFor, tintSkin, TIERS, mapColor, readLook(Store){return readCurrent(Store)}};'
].join('\n').replace('let sessionLook=null;\n', '')
  .replace('const current=()=>{\n const value=sessionLook||Store.get', 'const readCurrent=Store=>{\n const value=Store.get'), 'v2/js/look.js');
const looks = vm.runInNewContext(lookCore + '\nchoices;', {}, { timeout: 1000 });
assert.equal(looks.length, 4);
const actorArt = {
  walk: ['assets/' + hero.image, 'assets/hero_robe_mask.png'],
  sit: ['assets/hero_sit.png', 'assets/hero_sit_mask.png'],
  exercise: ['assets/hero_lian.png', 'assets/hero_lian_mask.png']
};
const actorFrames = {
  walk: { width: hero.frameWidth, height: hero.frameHeight, columns: hero.columns, rows: hero.rows,
    displayWidth: 48, displayHeight: 48 },
  sit: { width: 96, height: 126, columns: 2, rows: 1, displayWidth: 32, displayHeight: 42 },
  exercise: { width: 168, height: 168, columns: 5, rows: 1, displayWidth: 56, displayHeight: 56 }
};
for (const layout of Object.values(actorFrames)) {
  assert(layout.width === 3 * layout.displayWidth && layout.height === 3 * layout.displayHeight,
    'Web RC3 source density differs from the Mini Game footprint');
}
const poseCode = section(lookSource, 'function poseVisitor(', 'const Look=');
const { poseVisitor, bitFor } = vm.runInNewContext(lookCore + '\n' + poseCode + '\n({poseVisitor, bitFor});',
  {}, { timeout: 1000 });
const avatarFrameCount = bakeAvatars({ getFixed, put, art: actorArt, layouts: actorFrames, looks, poseVisitor, bitFor });
assert.equal(avatarFrameCount, 155);
put('fixed/avatar-layout.js', exported({ art: actorArt, frames: actorFrames }), 'v2/js/look.js');
const pictures = { hero: 'assets/' + hero.image };
for (const map of Object.values(maps)) {
  pictures[map.key] = 'assets/' + map.key + '.png';
  for (const prop of map.props || []) pictures[prop.key] = 'assets/spr/' + prop.key.replace(/^spr_/, '') + '.png';
  for (const key of map.leafFall?.keys || []) pictures[key] = 'assets/spr/' + key.replace(/^spr_/, '') + '.png';
}
for (const { key } of Object.values(overlays).flat()) pictures[key] = 'assets/' + key + '.png';
const npcFiles = {
  npc_monk: 'monk', npc_master: 'master', cat_sit: 'cat_sit', npc_daozhang: 'daozhang_npc'
};
pictures.cat_lie = 'assets/spr/cat_lie.png';
for (const key of Object.values(npcTextures)) {
  assert(npcFiles[key], key);
  pictures[key] = 'assets/spr/' + npcFiles[key] + '.png';
}
for (const file of new Set(Object.values(pictures))) if (file !== actorArt.walk[0]) putFixed(file, 'v2/' + file);

function dimensions(file) {
  const bytes = payload.get(file).bytes;
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}
assert.deepEqual(dimensions(pictures.hero), [hero.columns * hero.frameWidth, hero.rows * hero.frameHeight]);
assert.deepEqual(hero.rowsOrder, ['down', 'left', 'right', 'up']);
for (const [key, size] of Object.entries(npcSizes)) {
  assert.deepEqual(dimensions(pictures[key]), Array.from(size, n => 3*n), key + ' texture density');
}
assert.equal(hero.origin.x, .5);
assert.equal(hero.origin.y, 45 / 48);
for (const animation of Object.values(hero.anims)) {
  assert(animation.frames.every(frame => frame >= 0 && frame < hero.columns * hero.rows));
}
for (const map of Object.values(maps)) assert.deepEqual(dimensions(pictures[map.key]), [map.w, map.h]);
const [fireflyW, fireflyH] = dimensions('assets/fx/fireflies.png');
assert(fireflyW % 160 === 0 && fireflyH % 90 === 0 && fireflyW / 160 * fireflyH / 90 >= 60);

const sound = { window: { Sfx: {}, addEventListener() {} }, document: { addEventListener() {} } };
vm.runInNewContext(getText('v2/js/music.js'), sound, { timeout: 1000 });
const catalog = sound.window.Sfx.RECORDED_CATALOG;
const subpackages = [];
const recordings = {};
const recordingAliases = {};
const outdoor = new Set();
const purposes = {};
function addSubpackage(name) {
  const packRoot = 'sound/' + name + '/';
  subpackages.push({ name, root: packRoot });
  put(packRoot + 'game.js', "'use strict';\n// Audio assets are loaded by the main game's scene controller.\n");
  return packRoot;
}
for (const track of catalog) {
  const scenes = track.scenes.filter(id => id in maps);
  if (!scenes.length) continue;
  const name = 'audio-' + scenes[0];
  const packRoot = addSubpackage(name);
  const src = 'v2/' + track.src;
  assert(track.src.startsWith('audio/bgm/') && track.src.endsWith('.mp3'), 'Invalid scene recording: ' + track.src);
  const file = packRoot + track.src;
  putFixed(file, src);
  outdoor.add(src);
  purposes[name] = '按需播放 · ' + scenes.map(id => maps[id].name).join('、');
  const title = track.label.replace(/^背景(?:音乐|唱诵)\s*[·：]?\s*/, '');
  for (const id of scenes) recordings[id] = { package: name, file, volume: track.volume, title };
  for (const id of track.scenes.filter(id => !Object.hasOwn(maps, id))) recordingAliases[id] = scenes[0];
}
assert.deepEqual(Object.keys(recordings).sort(), ['court', 'dao', 'east', 'home', 'outer']);
const activityRoot = addSubpackage('activity-audio');
purposes['activity-audio'] = '按需播放 · 竹林雨声';
const rain = getText('v2/js/audio.js').match(/\bRAIN_SRC='(audio\/ambient\/[^']+\.mp3)'/);
assert(rain, 'Missing rain recording path');
putFixed(activityRoot + rain[1], 'v2/' + rain[1]);
const chantData = {};
for (const chant of ['wangsheng', 'xinjing']) {
  const file = 'audio/chant/' + chant + '/manifest.json';
  const manifest = JSON.parse(getFixed('v2/' + file));
  assert(manifest.id === chant && manifest.audioMode === 'silent' &&
    !manifest.pending && manifest.segments.length > 0, 'Missing silent reading: ' + chant);
  for (const segment of manifest.segments) {
    assert(segment.src == null, 'Silent text references audio: ' + chant);
    assert(segment.duration > 0 && segment.charTimes.length === [...segment.text].length);
  }
  chantData[chant] = manifest;
}
put('fixed/chant-data.js', exported(chantData));

const tasksCode = getText('v2/js/tasks.js');
const prayerCode = getText('v2/js/prayer.js');
const muyuCode = getText('v2/js/muyu.js');
function before(text, mark) {
  const end = text.indexOf(mark);
  assert(end > 0, 'Missing fixed source boundary: ' + mark);
  return text.slice(0, end);
}
const rules = [
  "'use strict';",
  'module.exports = function createRules(Store, play) {',
  'const closing = [];',
  'const window = {addEventListener(event, fn) { if (event === "pagehide") closing.push(fn); }};',
  'const globalThis = window;',
  'const Game = {ui: {toast() {}, mgInfo() {}}};',
  'const Sfx = {task:()=>play("task")};',
  tasksCode,
  'const {Tasks, Sit} = window;',
  before(prayerCode, 'const PrayerPanel='),
  before(muyuCode, '// 佛堂自由敲木鱼'),
  'return {Prayer, MuyuCounts, Tasks, Journal: window.Journal, CopyBook: window.CopyBook, Sit, Breath: window.Breath,',
  '  flush(){ for (const listener of closing) listener(); }};',
  '};'
].join('\n');
put('fixed/activity-rules.js', rules);
const copyData = JSON.parse(getFixed('v2/data/copy_lines.json'));
assert(copyData.schema === 'yunqi.copy.v1' && copyData.lines.every(line => typeof line.text === 'string' && line.text));
put('fixed/copy-data.js', exported(copyData), 'v2/data/copy_lines.json');
const qinText = JSON.parse(getFixed('v2/texts/qin_lines.json'));
assert(qinText.lines.length && qinText.lines.every(l => Number.isInteger(l.ch) && typeof l.text === 'string' && l.text));
put('fixed/qin-data.js', exported(qinText), 'v2/texts/qin_lines.json');
const quietText = JSON.parse(getFixed('v2/texts/qingjing.simp.json'));
assert.equal(quietText.paras.length, 3);
put('fixed/quiet-text.js', exported({
  lines: quietText.paras.flatMap(p => p.split(/(?<=[。；？])/).map(s => s.trim()).filter(Boolean))
}), 'v2/texts/qingjing.simp.json');
for (const file of ['bg_qin.png', 'bg_jingshi.png']) putFixed('assets/' + file, 'v2/assets/' + file);
for (const file of ['bg_hall.png', 'bg_copy.png', 'spr/muyu.png', 'spr/mallet.png', 'bg_zen.png', 'bg_rain.png', 'spr/cushion.png', 'spr/leaf_bamboo.png']) {
  putFixed('assets/' + file, 'v2/assets/' + file);
}
putFixed('fixed/farm.js', 'v2/js/farm.js');
const daoCode = getText('v2/js/dao.js');
function section(source, start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
  assert(first >= 0 && last > first, 'Cannot locate fixed section ' + start);
  return source.slice(first, last);
}
// The H5 scenes load separately. Use the complete standalone model modules.
const hutRules = getText('v2/js/hut.js');
// Keep the Mini Game migration atomic: Web copies to the new key before removing the old one.
const legacyMigration = "if(!Store.set(TRAIL_LAYOUT,{v:1,placements:trailPl}))return {ok:false};\n if(!Store.set('hut_layout',{v:1,placements:next}))return {ok:false};";
assert(hutRules.includes(legacyMigration), 'Missing legacy hut migration in H5 rules');
const atomicHut = hutRules.replace(legacyMigration,
  "if(!Store.setMany({hut_layout:{v:1,placements:next},[TRAIL_LAYOUT]:{v:1,placements:trailPl}}))return {ok:false};");
const fieldRules = getText('v2/js/field.js');
const fieldExport = 'window.Field=Field;';
assert.equal(fieldRules.split(fieldExport).length, 2, 'Expected one H5 Field model export');
const fieldWithTransaction = fieldRules.replace(fieldExport, fieldExport + '\nwindow.fieldTransaction=tx;');
put('fixed/home-rules.js', [
  "'use strict';",
  'module.exports = function createHomeRules(Store, getDays, Farm) {',
  'const window = {};',
  'const Robe = { get days() { return getDays(); } };',
  section(daoCode, 'const HERBS=', 'const GOODS='),
  'const Dao = {HERBS,today(){return Store.localDate()},',
  section(daoCode, ' plotStage(p){', ' // 野采'),
  '};',
  'const D = Dao;',
  atomicHut,
  fieldWithTransaction,
  'return {Hut:window.Hut, Field:window.Field, Dao, transaction:window.fieldTransaction};',
  '};'
].join('\n'));
for (const name of ['h_seed', 'h_young', 'h_mint', 'h_ju', 'p_basket', 'p_tea', 'p_sachet']) {
  putFixed('assets/spr/' + name + '.png', 'v2/assets/spr/' + name + '.png');
}
putFixed('assets/bg_dan.png', 'v2/assets/bg_dan.png');

const saveCodecSource = before(getText('v2/js/save.js'), 'const by=id=>');
put('fixed/utf8-base64.js', fs.readFileSync(path.join(root, 'src', 'utf8-base64.js')));
put('fixed/save-codec.js', [
  "'use strict';",
  "const { maps: MAPS } = require('./maps.js');",
  "const { btoa, atob, TextEncoder, TextDecoder } = require('./utf8-base64.js');",
  saveCodecSource,
  'module.exports = {encode,decode};})();'
].join('\n'), 'v2/js/save.js');
require('./build-daily.cjs')({ getFixed, put, exported });
const fishSource = getText('v2/js/fishing.js');
const fishTypes = vm.runInNewContext(section(fishSource, 'const FISH=', '// 鱼的图标') + '\nFISH',
  {}, { timeout: 1000 });
assert.equal(fishTypes.length, 5);
const fishPictures = [];
for (const {id} of fishTypes) {
  for (const suffix of ['', '_sil']) {
    const file = 'assets/fish/fish_' + id + suffix + '.png';
    putFixed(file, 'v2/' + file);
    fishPictures.push(file);
  }
}
put('fixed/fish-data.js', exported(fishTypes), 'v2/js/fishing.js');
put('fixed/fish-pictures.js', exported(fishPictures));
const bellAudio = getText('v2/js/audio.js');
put('fixed/bell-sound.js', [
  "'use strict';",
  'module.exports=function bellSound(ac, master){',
  'const effects=master;',
  'const qinSources=new Set();',
  'const muyuOnly=false;',
  'const A={',
  section(bellAudio, ' tone(f,dur', ' // —— 音效'),
  section(bellAudio, ' splash(){', ' door(){'),
  section(bellAudio, ' bigBell(power,harsh)', ' sweep(){'),
  section(bellAudio, ' qin(f,', ' stopAmbient()'),
  '};',
  'const fish={splash:A.splash,bite:A.bite,reel:A.reel,catchJingle:A.catchJingle,miss:A.miss,ui:A.ui};',
  'return {master,hit:A.bigBell,prepare:A.ramCreak,fish,qin:A.qin};',
  '};'
].join('\n'), 'v2/js/audio.js');
const programMusic = getText('v2/js/music.js');
const sceneSynth = section(programMusic, 'function voice(', 'function playRecording(')
  .replace('clearCourtRetry();practiceSynth=null;', '');
const sceneData = section(programMusic, 'const PENTA=', 'const LIST=')
  .replace('const cv=ac.createConvolver();cv.buffer=b;', 'const cv=makeReverb(ac,b);');
assert(sceneData.includes('makeReverb(ac,b)') && !sceneSynth.includes('clearCourtRetry()'));
put('fixed/program-sound.js', [
  "'use strict';",
  'module.exports = function createProgram(ac, master, timers, makeReverb) {',
  'const setTimeout=(fn,ms)=>timers.timeout(fn,ms), clearTimeout=id=>timers.cancel(id);',
  'const setInterval=(fn,ms)=>timers.timeout(fn,ms,true), clearInterval=clearTimeout;',
  'let cur=null,verb=null,amb=null; const fading=new Set(),qinSources=new Set();',
  'const effects=master,muyuOnly=false;',
  section(bellAudio, 'function stopAmbientSource()', '// 仅在进入雨景后请求'),
  'function recordedRain(){throw Error("Rain uses its original recording");}',
  'const A={ctx:()=>ac,out:()=>master,stopAmbient:stopAmbientSource,',
  ' canScheduleAmbient:()=>!ac.state||ac.state==="running",',
  section(bellAudio, ' tone(f,dur', ' // —— 音效'),
  section(bellAudio, ' ambient(kind)', ' // 雨：'),
  section(bellAudio, ' qin(f,', ' stopAmbient()'),
  '};',
  sceneData,
  sceneSynth,
  'return {select:synthMusic,silence:A.musicOff,ambient(kind){if(kind)A.ambient(kind);else stopAmbientSource()}};',
  '};'
].join('\n'), 'v2/js/music.js');
for (const file of ['bg_bell.png','spr/bell.png','spr/ram.png']) {
  putFixed('assets/' + file, 'v2/assets/' + file);
}
for (const file of ['spr/daozhang.png', 'bg_star.png']) putFixed('assets/' + file, 'v2/assets/' + file);
assert.deepEqual(dimensions('assets/spr/daozhang.png'), [actorFrames.exercise.width * 5, actorFrames.exercise.height]);
const star = getText('v2/js/star.js');
const xiu = JSON.parse(getFixed('v2/texts/xiu28.json'));
assert.equal(new Set(xiu.groups.flatMap(g => g.xiu)).size, 28);
put('fixed/star-data.js', exported(xiu), 'v2/texts/xiu28.json');
put('fixed/star-layout.js', [
  "'use strict';",
  'module.exports = {',
  section(star, ' rng(seed)', ' day(){').trimEnd() + ',',
  section(star, ' build(){', ' savedGroup(){').trimEnd() + ',',
  '};'
].join('\n'), 'v2/js/star.js');
const taiji = getText('v2/js/taiji.js');
const exercise = vm.runInNewContext('(function(){' + section(taiji, '  this.MOVES=', "  this.add.image") +
  ';return {moves:this.MOVES, sequence:this.SEQ, beat:this.BEAT, window:this.WIN};}).call({})', {}, { timeout: 1000 });
assert.equal(exercise.sequence.length, 8);
put('fixed/exercise-data.js', exported(exercise), 'v2/js/taiji.js');
const trail = getText('v2/js/trail.js');
put('fixed/trail-rules.js', [
  "'use strict';",
  'module.exports = function createTrailRules(Store) {',
  section(trail, 'const W=480,H=856;', 'class TrailScene extends Phaser.Scene'),
  'return {...Trail, applyLoadout};',
  '};'
].join('\n'), 'v2/js/trail.js');
for (const file of ['map_trail.png', 'mist_sheet.png', 'frog_sheet.png', 'mossbeast_sheet.png']) {
  putFixed('assets/trail/' + file, 'v2/assets/trail/' + file);
}
assert.deepEqual(dimensions('assets/trail/map_trail.png'), [480, 856]);
for (const [file, width, height, frames] of [
  ['mist_sheet.png', 64, 64, 23], ['frog_sheet.png', 64, 64, 23], ['mossbeast_sheet.png', 112, 96, 31]
]) {
  const [w, h] = dimensions('assets/trail/' + file);
  assert(w % width === 0 && h % height === 0 && w / width * h / height >= frames, file + ' frame geometry');
}
const { renderEffects, renderDailyQin } = require('./render-fx.cjs');
const cues = [
  'tok', 'soft', 'brush', 'chime', 'rustle', 'sweep', 'splash', 'task', 'ui', 'type', 'meow', 'purr',
  { name: 'bowl', method: 'bowl', sampleRate: 8000 },
  { name: 'inhale', method: 'breath', args: [true], sampleRate: 8000 },
  { name: 'exhale', method: 'breath', args: [false], sampleRate: 8000 }
];
for (const [name, wav] of renderEffects(getText('v2/js/audio.js'), cues)) {
  put('sound/fx/' + name + '.wav', wav, 'v2/js/audio.js');
}

put('sound/fx/daily-qin.wav', renderDailyQin(getText('v2/js/audio.js')), 'v2/js/audio.js');
const programScenes = Object.keys(sound.window.Sfx.MUSIC).filter(id => sound.window.Sfx.MUSIC[id] && id !== 'rain');
const programTitles = Object.fromEntries(programScenes.map(id => [id, sound.window.Sfx.MUSIC[id].name || id]));
const main = getText('v2/js/main.js');
const placesSource = section(main, ' PLACES:', '\n pauseMinigame').slice(' PLACES:'.length).trim().replace(/,$/, '');
const places = vm.runInNewContext(placesSource, {}, { timeout: 1000 });
assert.deepEqual(places.map(place => place.id).sort().join(','), Object.keys(maps).sort().join(','));
put('fixed/meta.js', exported({ hero, overview, pictures, overlays, npcTextures, npcSizes, recordings, recordingAliases, programScenes, programTitles, places }));
for (const file of ['game.js', 'journey.js', 'world-effects.js', 'music.js', 'save.js', 'screen.js', 'map-view.js', 'progress.js', 'effects.js', 'activities.js', 'activity-view.js', 'meditation.js', 'meditation-view.js', 'home-activities.js', 'home-view.js', 'archive.js', 'archive-view.js', 'bell.js', 'sweep.js', 'fishing.js', 'dao-rooms.js', 'dao-practice.js', 'trail.js', 'appearance.js', 'avatar-frame.js', 'pixel-canvas.js', 'dialogue.js', 'program-audio.js', 'reverb.js']) {
  put(file, fs.readFileSync(path.join(root, 'src', file)));
}
put('game.json', asJson({ deviceOrientation: 'portrait', subpackages }));
put('project.config.json', asJson({
  appid: 'touristappid', compileType: 'game', projectname: 'shanzhong-banri-wechat-core',
  miniprogramRoot: './', setting: { es6: true, minified: false, urlCheck: true }
}));

const sorted = [...payload.keys()].sort();
for (const file of sorted) {
  if (!file.endsWith('.js')) continue;
  const script = payload.get(file).bytes.toString('utf8');
  new vm.Script(script, { filename: file });
  for (const match of script.matchAll(/\brequire\(['"]([^'"]+)['"]\)/g)) {
    assert(match[1].startsWith('./') && payload.has(path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1]))),
      file + ' missing local module ' + match[1]);
  }
}
const files = sorted.map(file => {
  const { bytes, h5Path } = payload.get(file);
  const pack = subpackages.find(item => file.startsWith(item.root));
  return {
    path: file, package: pack ? pack.name : 'main', bytes: bytes.length, sha256: sha256(bytes),
    ...(h5Path ? { h5Path, h5Sha256: used.get(h5Path).sha256, byteIdentical: bytes.equals(used.get(h5Path).bytes) } : {})
  };
});

function measure(rows) {
  return {
    files: rows.length, bytes: rows.reduce((sum, item) => sum + item.bytes, 0),
    sha256: sha256(rows.map(item => item.path + '\0' + item.bytes + '\0' + item.sha256 + '\n').join(''))
  };
}

const packages = [
  { name: 'main', root: './', purpose: '启动、探索、地图和测试存档' },
  ...subpackages.map(pack => ({ ...pack, purpose: purposes[pack.name] }))
].map(pack => ({ ...pack, ...measure(files.filter(file => file.package === pack.name)) }));
const total = measure(files);
assert(packages[0].bytes <= packageBudget.mainRawBytes, 'Main package exceeds the local raw byte budget');
assert(total.bytes <= packageBudget.totalRawBytes, 'Total exceeds the local raw byte budget');
assert(!files.some(file => file.package === 'main' && file.path.endsWith('.mp3')), 'MP3 in main package');
const stagedAudio = files.filter(file => file.path.endsWith('.mp3'));
assert.equal(stagedAudio.length, outdoor.size + 1);
assert(stagedAudio.every(file => file.byteIdentical), 'Staged audio differs from v2');

const wechatInputs = [
  ...namesAt(path.join(root, 'src'), 'src/'),
  'tools/build.cjs', 'tools/build-daily.cjs', 'tools/optimize-png.cjs', 'tools/render-fx.cjs', 'tools/avatar-art.cjs'
].sort().map(file => {
  const bytes = fs.readFileSync(path.join(root, file));
  return { path: file, size: bytes.length, sha256: sha256(bytes) };
});
const manifest = {
  packageBudget,
  note: 'Local raw file sizes include project.config.json. DevTools upload package size is separate.',
  digest: 'SHA-256 over sorted UTF-8 lines: path + NUL + decimal byte count + NUL + lowercase file SHA-256 + LF',
  total, packages,
  audio: {
    sceneTracks: [...outdoor].sort(),
    activityTracksStaged: ['v2/' + rain[1]]
  },
  avatars: { poseSource: 'v2/js/look.js', frames: avatarFrameCount, layout: actorFrames },
  h5Inputs: [...used.keys()].sort().map(file => ({
    path: file, size: used.get(file).size, sha256: used.get(file).sha256
  })),
  wechatInputs,
  files
};

function namesAt(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const relative = prefix + entry.name;
    assert(entry.isFile() || entry.isDirectory(), 'No links or extra entries: ' + relative);
    return entry.isDirectory() ? namesAt(path.join(dir, entry.name), relative + '/') : [relative];
  });
}
const checkOnly = process.argv.includes('--check');
if (!checkOnly) {
  if (fs.existsSync(output)) {
    for (const file of namesAt(output)) assert(payload.has(file), 'Unknown file in candidate output: ' + file);
  }
  for (const file of sorted) {
    const full = path.join(output, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, payload.get(file).bytes);
  }
  fs.writeFileSync(proofPath, asJson(manifest));
}
assert.deepEqual(namesAt(output).sort(), sorted, 'Candidate file list differs');
for (const file of files) {
  const bytes = fs.readFileSync(path.join(output, file.path));
  assert.equal(bytes.length, file.bytes, file.path + ' written size');
  assert.equal(sha256(bytes), file.sha256, file.path + ' written digest');
}
assert.deepEqual(json(proofPath), manifest);
console.log(asJson({ action: checkOnly ? 'verified' : 'built and verified', total, packages }));
