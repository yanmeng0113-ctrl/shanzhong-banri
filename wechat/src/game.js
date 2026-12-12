'use strict';

const { maps, homeAccess } = require('./fixed/maps.js');
const { overview, pictures, overlays, npcTextures } = require('./fixed/meta.js');
const { Journey, validLocation, activityId } = require('./journey.js');
const { openStore } = require('./save.js');
const SceneMusic = require('./music.js');
const Effects = require('./effects.js');
const { AudioDevice } = require('./program-audio.js');
const Archive = require('./archive.js');
const { openProgress } = require('./progress.js');
const { Activities, definitions } = require('./activities.js');
const { herbFiles } = require('./dao-rooms.js');
const { readHomeField } = require('./home-activities.js');
const { Appearance, choices, original } = require('./appearance.js');
const { nextHop, tasks: taskTargets } = require('./fixed/guide-rules.js');
const ambientMode = require('./fixed/ambient-mode.js');
const screen = require('./screen.js');
const WorldEffects = require('./world-effects.js');

const host = wx;
const motionPreference = typeof globalThis.matchMedia === 'function'
  ? globalThis.matchMedia('(prefers-reduced-motion: reduce)') : null;
const canvas = typeof GameGlobal !== 'undefined' && GameGlobal.canvas || host.createCanvas();
const worldEffects = new WorldEffects(host, canvas);
const ctx = canvas.getContext('2d');
const requestFrame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame
  : typeof canvas.requestAnimationFrame === 'function' ? canvas.requestAnimationFrame.bind(canvas)
  : callback => setTimeout(() => callback(Date.now()), 16);
const progress = openProgress(host);
const appearance = new Appearance(host, progress, canvas);
let store = openStore(host, progress);
let journey = new Journey(store.saved && store.saved.location, definitions);
const device = new AudioDevice(host);
const music = new SceneMusic(host, device);
const effects = new Effects(host, device);
const activityResources = { days: () => loginDays };
function activitiesForProfile() {
  return new Activities(progress, (...args) => effects.play(...args), requestKeyboard, activityResources);
}
let activities = activitiesForProfile();
const still = { x: 0, y: 0 };
const visitTips = {
  foot: '岔路口：左路去云栖小院，右路去青崖小观。',
  outer: '山门外：可以和知了聊聊天，继续往上走。',
  court: '云栖小院：可以钓鱼、扫叶、撞钟和求签。',
  east: '东院：可以抄经、静坐或去竹林听雨。',
  dao: '青崖小观：可以晨练、种药、制茶和观星。'
};
const transitionTimes = { out: 300, commit: 320, in: 350 };
const ginkgoLayer = overlays.east.find(layer => layer.key === 'east_ginkgo_front');
const mapView = {
  zoom: 1, x: 0, y: 0, directory: false, future: false, scroll: 0, activityScroll: 0,
  openedScene: journey.mapId, selected: journey.mapId, selectedHere: true, selectedVisited: false,
  marker: null, overviewVisited: new Set()
};
const cache = new Map();
const images = {
  get(file) {
    const value = cache.get(file);
    return value && value.state === 'ready' ? value.image : null;
  },
  actor: (kind, look, tier) => appearance.actor(images.get, kind, look, tier)
};

let mode = 'start';
let muted = store.saved?.muted ?? (progress.profile().active && progress.get('mute', false) === true);
let canResume = !!store.saved;
let entered = false;
let dirty = false;
let hidden = false;
let pointer = null;
let trailHold = null;
let mapPinch = null;
let clock = 0;
let lastFrame = null;
let lastSave = -Infinity;
let viewport;
let helpUntil = 0;
let note = '';
let noteUntil = 0;
let coveredEastNotice = null;
let coveredEastTaskText = null;
let keyboardRequest = null;
let loginDays = null;
let archive = null;
let archiveReturn = null;
let paper = null;
let picker = null;
let overlay = null;
let lastJournalCheck = -Infinity;
let lastClimateCheck = -Infinity;
let lastReducedMotion = false;
let fireflies = false;
let gardenPlots = [];
let guide = null;
let transfer = null;
let visited = readVisited();

function resize(event) {
  const info = typeof host.getWindowInfo === 'function' ? host.getWindowInfo() : host.getSystemInfoSync();
  const w = event && event.windowWidth || info.windowWidth || 390;
  const h = event && event.windowHeight || info.windowHeight || 844;
  const pixelRatio = Math.min(2, Math.max(1, info.pixelRatio || 1));
  const safe = info.safeArea || {};
  let top = Math.max(8, (safe.top || 0) + 8);
  if (typeof host.getMenuButtonBoundingClientRect === 'function') {
    const menu = host.getMenuButtonBoundingClientRect();
    if (menu && menu.bottom > 0) top = Math.max(top, menu.bottom + 6);
  }
  viewport = { w, h, top, bottom: Math.min(h, safe.bottom || h), pixelRatio };
  canvas.width = Math.round(w * pixelRatio);
  canvas.height = Math.round(h * pixelRatio);
  pointer = null;
  mapPinch = null;
  if (trailHold) trailHold.room.hold(false, true);
  trailHold = null;
  activities.room?.release?.(true);
  activities.room?.cancelDrag?.();
  cancelGuide();
  if (!hidden) refreshMapMarker();
}

function loadImage(file, retry = false) {
  const previous = cache.get(file);
  if (previous && !(retry && previous.state === 'failed')) return;
  const record = { state: 'loading', image: null };
  cache.set(file, record);
  try {
    const image = host.createImage();
    record.image = image;
    image.onload = () => { record.state = image.width > 0 && image.height > 0 ? 'ready' : 'failed'; };
    image.onerror = () => { record.state = 'failed'; };
    image.src = file;
  } catch (_) {
    record.state = 'failed';
  }
}

function criticalFiles(map = journey.map) {
  return [pictures[map.key], ...appearance.files('walk')];
}

function roomFiles(room) {
  const kinds = {
    trail: ['walk'], fishing: ['walk'], zen: ['walk', 'sit'], rain: ['sit'], jingshi: ['walk', 'sit'], taiji: ['exercise']
  }[room.id] || [];
  return [...room.definition.art, ...kinds.flatMap(kind => appearance.files(kind))];
}

function loadCurrent(retry = false) {
  const { map, mapId } = journey;
  worldEffects.setScene(journey);
  const keys = [
    ...criticalFiles(),
    ...(overlays[mapId] || []).map(layer => pictures[layer.key]),
    ...(map.props || []).map(prop => pictures[prop.key]),
    ...(map.npcs || []).map(npc => pictures[npcTextures[npc.id]]),
    ...((map.npcs || []).some(npc => npcTextures[npc.id] === 'cat_sit') ? [pictures.cat_lie] : []),
    ...(map.leafFall?.keys || []).map(key => pictures[key]),
    ...(map.plots || map.fieldBeds ? herbFiles : [])
  ];
  refreshGarden();
  refreshClimate(retry);
  keys.forEach(file => loadImage(file, retry));
}

function refreshClimate(retry = false) {
  lastClimateCheck = clock;
  lastReducedMotion = motionPreference?.matches === true;
  fireflies = ambientMode(journey.mapId, progress.shanghaiHour(), lastReducedMotion) === 'fireflies';
  if (fireflies) loadImage('assets/fx/fireflies.png', retry);
}

function refreshGarden() {
  const value = journey.mapId === 'dao' ? progress.get('plots', []) :
    journey.mapId === 'home' ? readHomeField(progress, loginDays) : [];
  gardenPlots = Array.isArray(value) ? value : [];
}

function assetState(files) {
  const states = files.map(file => cache.get(file)?.state);
  return { ready: states.every(state => state === 'ready'), failed: states.some(state => state === 'failed') };
}

function model() {
  const world = assetState(criticalFiles());
  const room = activities.room;
  const beds = journey.map.plots || journey.map.fieldBeds;
  return {
    mode, muted, canResume, journey, mapView, room, archive, archiveReturn, paper, loginDays, picker, appearance, guide,
    overlay, fireflies, fade: worldFade(), showHelp: (mode === 'world' || mode === 'trip') && clock < helpUntil, ...world,
    hotspot: mode === 'world' && !transferPending() && world.ready ? journey.nearbyActivity() : null,
    garden: mode === 'world' && beds && gardenPlots.length
      ? { Dao: activities.daily.Dao, beds, plots: gardenPlots } : null,
    roomAssets: room ? assetState(roomFiles(room)) : null,
    musicLabel: music.label(room?.definition.music || journey.mapId, muted),
    leaves: worldEffects.leaves,
    ginkgoLocator: journey.mapId === 'east' && worldEffects.underGinkgo(images.get(pictures[ginkgoLayer.key]), ginkgoLayer.depth),
    musicState: music.state,
    musicError: music.state === 'error',
    saveWarning: store.warning,
    note: clock < noteUntil ? note : '',
    mapTaskNote: clock < noteUntil && note === coveredEastTaskText ? note : '',
    stick: pointer && (pointer.kind === 'world' || mode === 'activity' && room?.id === 'trail' && pointer.kind === 'room-board') ? pointer : null
  };
}

function persist() {
  if (!entered || !dirty) return;
  lastSave = clock;
  if (store.write(journey.position(), muted)) {
    canResume = true;
    dirty = false;
  }
}

function syncMusic(retry = false) {
  const enabled = entered && mode !== 'start' && (mode !== 'archive' || archiveReturn !== 'start') && !hidden && !muted;
  const room = activities.room;
  const ambience = { bell: 'forest', dan: 'hall', zen: 'zen', star: 'forest',
    copy: null, muyu: null, rain: null, jingshi: null, qin: room?.copy ? null : 'forest' };
  const ambient = room && Object.hasOwn(ambience, room.id) ? ambience[room.id] : journey.map.ambient;
  if (retry) device.retry();
  music.sync(room?.definition.music || journey.mapId, enabled, retry);
  music.syncAmbient(ambient, enabled);
  effects.setEnabled(enabled && (mode === 'activity' || mode === 'world' || mode === 'paper'));
  if (activities.room?.id !== 'bell' && activities.room?.id !== 'fishing') effects.closeBell();
  activities.room?.setVisibility?.(mode === 'activity' && !hidden, muted);
  if (!enabled) {
    music.program.release();
    device.close();
  }
  if (trailHold && (mode !== 'activity' || hidden || trailHold.room !== activities.room)) {
    trailHold.room.hold(false, true);
    trailHold = null;
  }
}

function requestKeyboard(value, accept, reject, maxLength = 48) {
  if (keyboardRequest || !['activity', 'archive', 'look'].includes(mode) || hidden) return;
  if (typeof host.showKeyboard !== 'function') {
    reject();
    return;
  }
  const lease = { mode, room: activities.room, archive, accept };
  keyboardRequest = lease;
  const fail = () => {
    if (keyboardRequest !== lease) return;
    keyboardRequest = null;
    reject();
  };
  try {
    host.showKeyboard({ defaultValue: value, maxLength, multiple: false, confirmHold: false, confirmType: 'done', fail });
  } catch {
    fail();
  }
}

function dismissKeyboard() {
  if (!keyboardRequest) return;
  keyboardRequest = null;
  try { host.hideKeyboard?.({}); } catch { /* The lease has already been cancelled. */ }
}

function openPaper(kind) {
  const returnTo = mode;
  journey.stop();
  persist();
  mode = 'paper';
  syncMusic();
  paper = { kind, returnTo, ...activities.daily.makePaper(kind) };
}

function closePaper() {
  if (!paper) return;
  mode = paper.returnTo;
  paper = null;
  syncMusic();
}

function gatherHerb() {
  const dao = activities.daily.Dao;
  const result = dao.wild();
  if (result.ok) {
    effects.play('rustle');
    activities.rules.Tasks.hit('wild', { quiet: true });
    note = '采到一把 ' + dao.HERBS[result.id].name + '（药材 +1）';
  } else {
    note = result.reason === 'done' ? '今天已经采过了，明天再来' : '采药未能保存，请检查本机存储';
  }
  noteUntil = clock + 2300;
}

function enterActivity(hotspot = journey.nearbyActivity()) {
  if (mode !== 'world' || transferPending() || !hotspot || !model().ready) return;
  if (hotspot.info) {
    note = hotspot.label;
    noteUntil = clock + 2300;
    return;
  }
  const kind = activityId(hotspot);
  if (kind === 'wild') {
    journey.stop();
    gatherHerb();
    return;
  }
  if (kind === 'slip' || kind === 'qian') {
    openPaper(kind);
    return;
  }
  const required = homeAccess.required[kind];
  if (required && !homeAccess.canEnter(hotspot.game, loginDays)) {
    note = loginDays === null ? '登录记录暂时无法读取或保存' :
      '还差 ' + homeAccess.remaining(hotspot.game, loginDays) + ' 天解锁' + (hotspot.game === 'hut' ? '小屋' : '田地') + '，明天再来';
    noteUntil = clock + 2300;
    return;
  }
  const room = activities.enter(kind, hotspot.npc);
  if (!room) return;
  journey.stop();
  persist();
  mode = 'activity';
  roomFiles(room).forEach(loadRoomArt);
  syncMusic();
  room.begin?.();
}

function loadRoomArt(file) { loadImage(file, true); }

function roomAction(id) {
  if (mode !== 'activity' || !activities.room) return;
  const room = activities.room;
  if (room.result) {
    if (id !== 'confirm-result') return;
    const { leave } = room.result;
    room.result = null;
    if (!leave) return;
    id = 'close';
  }
  if (id === 'close') {
    dismissKeyboard();
    activities.close();
    if (room.id === 'herb' || room.id === 'field') refreshGarden();
    mode = 'world';
    syncMusic();
  } else if (id === 'slip' && room.id === 'muyu' && !room.list && !keyboardRequest && assetState(roomFiles(room)).ready) {
    openPaper('slip');
  } else if (id === 'herb' && room.id === 'dan' && room.state === 'pick' && !room.can(room.selected)) {
    startGuide('dao', 'herb');
  } else if (id === 'retry-art') {
    roomFiles(room).forEach(loadRoomArt);
  } else if (!keyboardRequest && assetState(roomFiles(room)).ready) {
    room.act(id);
    if (room.id === 'qin' && (id === 'copy' || id === 'prayer')) syncMusic();
    if (room.id === 'npc' && room.finished) {
      if (room.gift) { note = room.gift; noteUntil = clock + 3200; }
      roomAction('close');
    }
  }
}

function viewportLayout() { return screen.layout(viewport, model()); }

function refreshMapMarker() {
  if (mode !== 'map') return;
  mapView.marker = journey.position();
  mapView.overviewVisited = new Set(visited);
}

function selectMapPlace(id) {
  mapView.selected = id;
  mapView.selectedHere = journey.mapId === id;
  mapView.selectedVisited = visited.has(id);
  mapView.activityScroll = 0;
}

function setMapZoom(zoom) {
  if (zoom === mapView.zoom) return;
  mapView.zoom = zoom;
  refreshMapMarker();
}

function snapshotProfile() {
  const current = progress.profile();
  if (store.locked || !current.ok) throw Error('本机原记录无法读取，已保留。');
  const data = { ...current.data, mute: muted };
  if (canResume || entered) data.last_pos = journey.position();
  return data;
}

function switchProfile(data) {
  const previous = snapshotProfile();
  let next = data;
  if (data.last_pos && !validLocation(data.last_pos)) {
    const { map } = data.last_pos;
    const checked = new Journey();
    checked.arrive(map, data.last_pos, true);
    if (!validLocation(checked.position())) checked.arrive(map, maps[map].spawn, true);
    if (!validLocation(checked.position())) throw Error('该存档的位置无法恢复，原记录已保留。');
    next = { ...data, last_pos: checked.position() };
  }
  if (!progress.switchProfile(next, previous)) throw Error('未能切换，原记录已保留。');
  dismissKeyboard();
  archive.dispose();
  archive = null;
  archiveReturn = null;
  overlay = null;
  store = openStore(host, progress);
  appearance.reload();
  visited = readVisited();
  Object.assign(mapView, { directory: false, future: false, scroll: 0 });
  guide = null;
  transfer = null;
  coveredEastNotice = null;
  journey = new Journey(store.saved?.location, definitions);
  activities = activitiesForProfile();
  muted = store.saved?.muted ?? (progress.get('mute', false) === true);
  canResume = !!store.saved;
  loginDays = null;
  entered = false;
  dirty = false;
  note = '';
  helpUntil = 0;
  mode = 'start';
  loadCurrent();
  syncMusic();
}

function openArchive() {
  if (!['start', 'world', 'map'].includes(mode) || activities.room) return;
  if (transferPending()) cancelGuide();
  archiveReturn = mode;
  archive = new Archive(host, progress, () => {
    activities.flush();
    return snapshotProfile();
  }, switchProfile, requestKeyboard, activities, mode === 'world' ? 'robe' : 'save', loadRoomArt);
  mode = 'archive';
  syncMusic();
}

function closeArchive() {
  if (mode !== 'archive') return;
  dismissKeyboard();
  archive.dispose();
  archive = null;
  mode = archiveReturn;
  archiveReturn = null;
  syncMusic();
}

function enterMountain(restart = false) {
  transfer = null;
  coveredEastNotice = null;
  helpUntil = progress.get('coach_done', 0) ? 0 : clock + 3000;
  const firstVisit = restart || !canResume && !store.locked;
  if (restart) journey = new Journey(null, definitions);
  if (!store.locked) loginDays = progress.recordLogin();
  const unlock = appearance.setDays(loginDays, !store.locked);
  if (unlock) { note = unlock; noteUntil = clock + 3800; }
  if (!store.locked) activities.daily.Dao.recoverPending();
  entered = true;
  dirty = true;
  mode = 'world';
  loadCurrent();
  markVisit();
  persist();
  if (firstVisit) {
    overlay = { date: activities.rules.Tasks.today(), daily: activities.rules.Tasks.dailyView() };
    mode = 'trip';
  }
  syncMusic();
}

function readVisited() {
  const raw = progress.get('visited', []);
  return new Set(Array.isArray(raw) ? raw.filter(map => Object.hasOwn(maps, map)) : []);
}

function markVisit() {
  const id = journey.mapId;
  if (!visited.has(id) && !store.locked) {
    const next = [...visited, id];
    if (progress.set('visited', next)) visited.add(id);
  }
  if (!store.locked && (id === 'east' || id === 'dao')) return activities.rules.Tasks.hit(id, { quiet: true });
  return false;
}

function cancelGuide() {
  guide = null;
  journey.stop();
  if (transferPending()) {
    if (transfer.portal) journey.blocked.add(transfer.portal.id);
    transfer = null;
  }
}

function beginTransfer(map, spawn, portal = null) {
  journey.stop();
  pointer = null;
  note = '';
  coveredEastNotice = null;
  const files = criticalFiles(maps[map]);
  files.forEach(file => loadImage(file, true));
  transfer = { map, spawn, portal, files, phase: 'loading', elapsed: 0 };
}

function transferPending() { return transfer && transfer.phase !== 'in'; }

function eastGateFading() {
  return !guide && transfer?.portal?.id === 'east' && transfer.phase !== 'loading';
}

function worldFade() {
  if (!transfer || transfer.phase === 'loading' || mode !== 'world') return null;
  const out = transfer.phase === 'out';
  const progress = Math.min(1, transfer.elapsed / transitionTimes[transfer.phase]);
  return { progress, out, alpha: out ? progress : 1 - progress };
}

function queueCoveredEastNotice(first, completedTask) {
  if (completedTask) {
    const daily = activities.rules.Tasks.dailyView();
    const task = daily.tasks.find(item => item.id === 'east');
    const count = daily.tasks.filter(item => item.done).length;
    const text = daily.verified && task
      ? '今日小事完成 · ' + task.name + '（' + count + '/3）' +
        (count === 3 ? '\n今天的三件小事都做完了，慢慢逛吧' : '')
      : '已记录活动，今日小事待存档恢复后确认';
    coveredEastNotice = { at: clock + 600, text, duration: 3600, intro: false };
  } else if (first) {
    coveredEastNotice = { at: clock + 1600, text: visitTips.east, duration: 3200, intro: true };
  }
}

function showCoveredEastNotice() {
  if (!coveredEastNotice || clock < coveredEastNotice.at) return;
  const pending = coveredEastNotice;
  coveredEastNotice = null;
  if (mode !== 'world' && mode !== 'map') return;
  if (pending.intro && (mode !== 'world' || note || guide || clock < helpUntil)) return;
  note = pending.text;
  noteUntil = clock + pending.duration;
  if (!pending.intro) coveredEastTaskText = note;
}

function advanceTransfer(dt) {
  if (transfer.phase === 'loading') {
    const { ready, failed } = assetState(transfer.files);
    if (failed) {
      cancelGuide();
      note = '未能载入山中风景，请重试';
      noteUntil = clock + 3200;
    } else if (ready) transfer.phase = 'out';
    return;
  }
  transfer.elapsed += dt;
  if (transfer.phase === 'in') {
    if (transfer.elapsed >= transitionTimes.in) transfer = null;
    return;
  }
  if (transfer.elapsed < transitionTimes.commit) return;
  const { map, spawn } = transfer;
  const first = !visited.has(map);
  journey.arrive(map, spawn, true);
  transfer.phase = 'in';
  transfer.elapsed = 0;
  dirty = true;
  loadCurrent();
  const completedTask = markVisit();
  syncMusic();
  persist();
  if (mode === 'map' && map === 'east') {
    queueCoveredEastNotice(first, completedTask);
  } else if (first && visitTips[map]) {
    note = visitTips[map];
    noteUntil = clock + 3800;
  }
  guideStep();
}

function guideStep() {
  if (!guide) return;
  const { map, key } = guide;
  const final = journey.mapId === map;
  if (final && !key) {
    guide = null;
    return;
  }
  const hot = final ? journey.hotspots.find(h => h.id === key) : nextHop(journey.mapId, map);
  if (hot) {
    const direct = final && guide.direct;
    if (direct) guide = null;
    journey.navigateHot(hot, !direct);
  } else {
    cancelGuide();
    note = '暂时找不到通往那里的路';
    noteUntil = clock + 2300;
  }
}

function startGuide(map, key, direct = false) {
  if (!Object.hasOwn(maps, map) || key && homeAccess.required[key] && !homeAccess.canEnter(key, loginDays)) return;
  dismissKeyboard();
  if (activities.room?.id === 'herb' || activities.room?.id === 'field') refreshGarden();
  activities.close();
  if (archive) closeArchive();
  mode = 'world';
  overlay = null;
  cancelGuide();
  const directWalk = direct && (journey.mapId === map || visited.has(map));
  guide = { map, key, direct: directWalk, date: key && !directWalk ? activities.rules.Tasks.today() : null };
  note = '';
  if (directWalk && journey.mapId !== map) beginTransfer(map, maps[map].spawn);
  else guideStep();
  syncMusic();
}

function summary(returnTo = 'world') {
  const { Journal, Sit, CopyBook } = activities.rules;
  const value = Journal.snapshot(activities.room);
  return {
    returnTo, date: value.date, sit: Sit.fmt(value.sitSeconds), bell: value.bell, fish: value.fish,
    copies: value.copies, copiesTotal: Math.max(value.copies.length, value.copiesTotal),
    copyBook: CopyBook.snapshot(), goods: value.goods
  };
}

function finishExit() {
  helpUntil = 0;
  coveredEastNotice = null;
  archive?.dispose();
  archive = null;
  archiveReturn = null;
  paper = picker = overlay = null;
  dismissKeyboard();
  activities.close();
  cancelGuide();
  mode = 'start';
  transfer = null;
  persist();
  syncMusic();
}

function dismissOverlay() {
  const closing = overlay;
  mode = closing.returnTo || 'world';
  overlay = closing.previous || null;
  syncMusic();
}

function openPicker(from) {
  picker = { from, nick: progress.get('nick', ''), look: appearance.look, skin: appearance.look?.skin || 'light', face: 0 };
  mode = 'look';
  loadLookPreview();
  syncMusic();
}

function loadLookPreview() {
  for (const choice of choices) appearance.files('walk', { ...choice, skin: picker.skin }, { id: 'cream' }).forEach(loadRoomArt);
  if (picker.look) appearance.files('walk', { ...picker.look, skin: picker.skin }).forEach(loadRoomArt);
}

function lookAction(id) {
  if (!picker || keyboardRequest) return;
  const from = picker.from;
  const finish = () => {
    picker = null;
    mode = from;
    if (from === 'start') enterMountain();
    else {
      archive.refresh();
      loadCurrent();
      syncMusic();
    }
  };
  picker.message = '';
  if (id === 'cancel') {
    picker = null;
    mode = from;
    syncMusic();
  } else if (id === 'nick') {
    requestKeyboard(picker.nick, raw => {
      const nick = raw.trim();
      if (nick && [...nick].length <= 12) picker.nick = nick;
      else picker.message = '请输入 1–12 个字符的本机昵称。';
    }, () => { picker.message = '键盘未能打开，请重试。'; }, 24);
  } else if (id.startsWith('guest:')) {
    const item = [...choices, original].find(look => look.id === id.slice(6));
    if (item) picker.look = { id: item.id, gender: item.gender, skin: picker.skin };
    loadLookPreview();
  } else if (id.startsWith('skin:')) {
    picker.skin = id.slice(5);
    if (picker.look) picker.look = { ...picker.look, skin: picker.skin };
    loadLookPreview();
  } else if (id.startsWith('face:')) {
    picker.face = Number(id.slice(5));
  } else if (id === 'confirm' && picker.nick && picker.look) {
    if (!assetState(appearance.files('walk', picker.look)).ready) {
      loadLookPreview();
      picker.message = '形象正在载入，请稍候。';
      return;
    }
    if (appearance.save(picker.nick, picker.look)) finish();
    else picker.message = '形象没有保存，请重试。';
  }
}

function action(id) {
  if (id.startsWith('look:') && mode === 'look') return lookAction(id.slice(5));
  if (id.startsWith('task-guide:') && (mode === 'trip' || mode === 'archive' && archive.tab === 'task')) {
    const task = id.slice(11);
    const view = mode === 'trip' ? overlay : archive;
    if (!view.daily?.verified || !view.daily.tasks.some(item => item.id === task && !item.done)) return;
    let target = taskTargets[task];
    if (task === 'gift') {
      const Dao = activities.daily.Dao;
      const npc = Object.keys(Dao.GIFT_NPC).find(person => Dao.giftFor(person));
      target = npc ? taskTargets['talk_' + npc] : null;
      if (!target) view.message = '先去丹房做一份可以赠送的茶或香囊。';
    }
    if (target) startGuide(target[0], target[1]?.replace('npc:', 'npc_') || null);
    return;
  }
  if (mode === 'map') {
    if (id.startsWith('map-go:')) {
      startGuide(id.slice(7), null);
      return;
    }
    if (id.startsWith('destination:')) {
      const [, map, key] = id.split(':');
      startGuide(map, key, key !== 'hut' && key !== 'field');
      return;
    }
  }
  if (id.startsWith('robe:') && mode === 'archive' && archive.tab === 'robe') {
    const changed = appearance.changeRobe(id.slice(5));
    archive.message = changed ? '已换上' + appearance.tier.name : '袍色没有保存，请重试。';
    if (changed) loadCurrent();
    return;
  }
  if (id.startsWith('archive:')) {
    if (mode === 'archive' && !keyboardRequest) archive.act(id.slice(8));
    return;
  }
  if (id.startsWith('room:')) return roomAction(id.slice(5));
  switch (id) {
    case 'close-paper':
      closePaper();
      break;
    case 'retry-paper':
      if (paper) paper = { kind: paper.kind, returnTo: paper.returnTo, ...activities.daily.makePaper(paper.kind) };
      break;
    case 'open-archive':
      openArchive();
      break;
    case 'open-look':
      if (mode === 'archive') openPicker('archive');
      break;
    case 'close-archive':
      closeArchive();
      break;
    case 'open-activity':
      enterActivity();
      break;
    case 'enter':
      if (!canResume && !store.locked && (!appearance.look || !appearance.nick)) openPicker('start');
      else enterMountain();
      break;
    case 'fresh':
      if (mode === 'start' && canResume && !store.locked) enterMountain(true);
      break;
    case 'help':
      if (mode === 'world') helpUntil = clock + 3000;
      break;
    case 'leave':
      dismissKeyboard();
      cancelGuide();
      overlay = { ...summary(mode), previous: overlay };
      mode = 'exit';
      syncMusic();
      break;
    case 'exit-confirm':
      if (mode === 'exit') finishExit();
      break;
    case 'dismiss-overlay':
      if (['exit', 'trip', 'journal'].includes(mode)) dismissOverlay();
      break;
    case 'mute':
      muted = !muted;
      dirty = true;
      persist();
      syncMusic();
      break;
    case 'map':
      closePaper();
      dismissKeyboard();
      if (note === visitTips.east) note = '';
      if (!eastGateFading() && (guide || transferPending())) cancelGuide();
      journey.moving = false;
      mode = 'map';
      Object.assign(mapView, { zoom: 1, x: 0, y: 0, openedScene: journey.mapId,
        marks: activities.rules.Tasks.activitySnapshot(), daily: activities.rules.Tasks.dailyView() });
      selectMapPlace(journey.mapId);
      refreshMapMarker();
      Object.values(maps).forEach(map => loadImage(pictures[map.key], true));
      persist();
      syncMusic();
      break;
    case 'close-map':
      mode = activities.room ? 'activity' : 'world';
      syncMusic();
      break;
    case 'map-directory':
      if (mode === 'map') {
        mapView.directory = !mapView.directory;
        refreshMapMarker();
      }
      break;
    case 'map-future':
      mapView.future = !mapView.future;
      break;
    case 'cancel-guide':
      cancelGuide();
      persist();
      break;
    case 'zoom-in':
      setMapZoom(Math.min(4, mapView.zoom * 1.25));
      break;
    case 'zoom-out':
      setMapZoom(Math.max(1, mapView.zoom / 1.25));
      break;
    case 'zoom-reset':
      Object.assign(mapView, { zoom: 1, x: 0, y: 0 });
      refreshMapMarker();
      break;
    case 'retry-images':
      loadCurrent(true);
      break;
    case 'retry-music':
      syncMusic(true);
      break;
  }
}

function pointOf(touch) {
  if (!touch) return null;
  const x = Number.isFinite(touch.clientX) ? touch.clientX : touch.x;
  const y = Number.isFinite(touch.clientY) ? touch.clientY : touch.y;
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function owner(touch) { return touch.identifier === undefined ? 0 : touch.identifier; }
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function roomPoint(point) {
  const { art, scale } = viewportLayout().activityView;
  return { x: (point.x - art.x) / scale, y: (point.y - art.y) / scale };
}

function startTouch(event) {
  if (hidden) return;
  const touch = (event.changedTouches || event.touches || [])[0];
  const start = pointOf(touch);
  if (!start) return;
  const view = viewportLayout();
  if (mode === 'map' && pointer?.kind === 'map' && !mapPinch && owner(touch) !== pointer.id &&
      screen.inside(start, view.mapArea)) {
    pointer.active = true;
    mapPinch = { id: owner(touch), point: start, gap: Math.max(1, distance(start, pointer.last)) };
    return;
  }
  const button = view.buttons.find(candidate => !candidate.disabled && screen.inside(start, candidate));
  const room = activities.room;
  if (mode === 'activity' && room?.id === 'trail' && button) {
    if (button.action === 'room:atk' && !trailHold) {
      trailHold = { id: owner(touch), room };
      room.hold(true);
      return;
    }
    if (button.action === 'room:dodge') {
      room.act('dodge');
      return;
    }
  }
  if (pointer) return;
  let kind = button && 'button';
  if (mode === 'map' && view.directoryArea && screen.inside(start, view.directoryArea)) kind = 'map-list';
  if (mode === 'map' && view.mapLayout.activityArea && screen.inside(start, view.mapLayout.activityArea)) kind = 'map-activities';
  if (!kind && mode === 'map' && screen.inside(start, view.mapArea)) kind = 'map';
  if (!kind && mode === 'activity' && !room.result && model().roomAssets.ready &&
      screen.inside(start, view.activityView.board || view.activityView.art)) {
    if (activities.room.press && start.y > viewport.top + 76 && start.y < viewport.bottom - 26) kind = 'room-hold';
    else if (activities.room.gesture) kind = 'room-board';
  }
  if (!kind && mode === 'world' && !transferPending() && model().ready &&
      start.y > viewport.top + 75 && start.y < viewport.bottom - 26) kind = 'world';
  if (!kind) return;
  if (mode === 'world' && journey.route?.activate &&
      (kind === 'world' || ['leave', 'open-archive'].includes(button?.action))) journey.stop();
  pointer = { id: owner(touch), start, last: start, time: clock, kind, button, x: 0, y: 0, active: false };
  if (kind === 'room-hold') activities.room.press();
  if (kind === 'room-board') activities.room.startDrag?.(roomPoint(start));
}

function moveTouch(event) {
  if (!pointer) return;
  const list = event.changedTouches && event.changedTouches.length ? event.changedTouches : event.touches || [];
  if (mapPinch && pointer.kind === 'map') {
    moveMapPinch(Array.from(list));
    return;
  }
  const touch = Array.from(list).find(item => owner(item) === pointer.id);
  const at = pointOf(touch);
  if (!at) return;
  const current = pointer;
  const length = distance(at, current.start);
  if (length > 12 && !current.active) {
    current.active = true;
    if (current.kind === 'world') cancelGuide();
  }
  if (current.active && current.kind === 'world') {
    const radius = Math.max(45, length);
    current.x = (at.x - current.start.x) / radius;
    current.y = (at.y - current.start.y) / radius;
  } else if (current.active && current.kind === 'map') {
    mapView.x += at.x - current.last.x;
    mapView.y += at.y - current.last.y;
    screen.mapTransform(viewportLayout().mapArea, mapView);
    refreshMapMarker();
  } else if (current.active && current.kind === 'map-list') {
    const limit = viewportLayout().mapLayout.directoryMax;
    mapView.scroll = Math.max(0, Math.min(limit, mapView.scroll + current.last.y - at.y));
  } else if (current.active && current.kind === 'map-activities') {
    const limit = viewportLayout().mapLayout.activityMax;
    mapView.activityScroll = Math.max(0, Math.min(limit, mapView.activityScroll + current.last.y - at.y));
  } else if (current.kind === 'room-board' && mode === 'activity' && activities.room.drag) {
    activities.room.drag(roomPoint(at), roomPoint(current.start), length);
    if (activities.room.id === 'trail' && length > 8) {
      current.active = true;
      const radius = Math.max(45, length);
      current.x = (at.x - current.start.x) / radius;
      current.y = (at.y - current.start.y) / radius;
    }
  }
  current.last = at;
}

function moveMapPinch(touches) {
  const a = pointOf(touches.find(touch => owner(touch) === pointer.id)) || pointer.last;
  const b = pointOf(touches.find(touch => owner(touch) === mapPinch.id)) || mapPinch.point;
  const gap = Math.max(1, distance(a, b));
  const area = viewportLayout().mapArea;
  const old = screen.mapTransform(area, mapView);
  const before = { x: (pointer.last.x + mapPinch.point.x) / 2, y: (pointer.last.y + mapPinch.point.y) / 2 };
  const after = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  setMapZoom(Math.max(1, Math.min(4, mapView.zoom * gap / mapPinch.gap)));
  const next = screen.mapTransform(area, mapView);
  mapView.x += after.x - (next.x + (before.x - old.x) * next.scale / old.scale);
  mapView.y += after.y - (next.y + (before.y - old.y) * next.scale / old.scale);
  screen.mapTransform(area, mapView);
  pointer.last = a;
  mapPinch.point = b;
  mapPinch.gap = gap;
}

function endTouch(event, cancelled) {
  const changed = Array.from(event.changedTouches || []);
  if (trailHold && (changed.some(touch => owner(touch) === trailHold.id) ||
      cancelled && !changed.length && !Array.from(event.touches || []).some(touch => owner(touch) === trailHold.id))) {
    trailHold.room.hold(false, cancelled);
    trailHold = null;
  }
  if (!pointer) return;
  if (mapPinch && (changed.some(touch => owner(touch) === mapPinch.id || owner(touch) === pointer.id) || cancelled && !changed.length)) {
    mapPinch = null;
  }
  const touch = changed.find(item => owner(item) === pointer.id);
  const ownerStillDown = Array.from(event.touches || []).some(item => owner(item) === pointer.id);
  if (!touch && (changed.length > 0 || ownerStillDown)) return;
  const current = pointer;
  pointer = null;
  if (current.kind === 'world' && current.active) {
    journey.stop();
    persist();
  }
  if (current.kind === 'map-activities' && current.active && mode === 'map') {
    const { activityMax, activityStep } = viewportLayout().mapLayout;
    const offset = mapView.activityScroll;
    if (offset < activityMax) mapView.activityScroll = Math.min(activityMax, Math.round(offset / activityStep) * activityStep);
  }
  if (current.kind === 'room-hold' && mode === 'activity') {
    activities.room.release(cancelled);
    return;
  }
  const at = pointOf(touch);
  if (current.kind === 'room-board' && mode === 'activity') {
    if (cancelled || !at || activities.room.result) activities.room.cancelDrag?.();
    else {
      const pixels = distance(at, current.start);
      activities.room.gesture(roomPoint(current.start), roomPoint(at), current.active || pixels > 12, pixels);
    }
    return;
  }
  if (cancelled || !at) return;
  if (current.active || distance(at, current.start) > 12) return;
  const view = viewportLayout();
  if (current.button) {
    if (view.buttons.some(button => !button.disabled && button.action === current.button.action && screen.inside(at, button))) {
      action(current.button.action);
    }
  } else if (current.kind === 'map' && screen.inside(at, view.mapArea)) {
    const origin = screen.mapTransform(view.mapArea, mapView);
    const p = { x: (at.x - origin.x) / origin.scale, y: (at.y - origin.y) / origin.scale };
    const node = overview.nodes.find(item => screen.inside(p, item));
    if (node) selectMapPlace(node.id);
  } else if (current.kind === 'world' && mode === 'world' && !transferPending() && clock - current.time < 400 &&
      at.x >= 0 && at.x <= viewport.w && at.y > viewport.top + 75 && at.y < viewport.bottom - 26) {
    const camera = screen.camera(viewport, journey);
    cancelGuide();
    journey.navigate({ x: camera.x + at.x / camera.zoom, y: camera.y + (at.y - camera.padY) / camera.zoom });
  }
}

function frame(stamp) {
  clock = Number.isFinite(stamp) ? stamp : Date.now();
  const elapsed = lastFrame === null ? 0 : Math.max(0, Math.min(50, clock - lastFrame));
  lastFrame = clock;
  if (!hidden) {
    if (helpUntil && clock >= helpUntil) {
      helpUntil = 0;
      progress.set('coach_done', 1);
    }
    if (journey.mapId === 'foot' &&
        (clock - lastClimateCheck >= 1000 || (motionPreference?.matches === true) !== lastReducedMotion)) refreshClimate();
    if (entered && (!activities.room || activities.room.id === 'npc')) worldEffects.advance(elapsed);
    if (mode === 'world' && guide?.date && guide.date !== activities.rules.Tasks.today()) cancelGuide();
    if (transfer && (mode === 'world' || (mode === 'map' && eastGateFading()))) advanceTransfer(elapsed);
    showCoveredEastNotice();
    if (mode === 'world' && !transferPending() && elapsed > 0 && assetState(criticalFiles()).ready) {
      const face = journey.hero.face;
      const steered = pointer && pointer.kind === 'world' && pointer.active;
      const result = journey.advance(elapsed, steered ? pointer : still, true);
      if (journey.moving || result.transition || face !== journey.hero.face) dirty = true;
      if (result.transition) beginTransfer(result.portal.to, result.portal.spawn, result.portal);
      if (result.note) {
        if (guide) cancelGuide();
        note = result.note;
        noteUntil = clock + 2300;
      }
      if (result.reachedHot && !result.reachedHot.to) {
        guide = null;
        enterActivity(result.reachedHot);
      }
      if (dirty && clock - lastSave > 900) persist();
    }
    music.update(elapsed);
    if (mode === 'archive') archive.update();
    if (overlay && overlay.date !== activities.rules.Tasks.today()) {
      if (mode === 'journal') dismissOverlay();
      else if (mode === 'exit') overlay = { ...summary(overlay.returnTo), previous: overlay.previous };
      else if (mode === 'trip') overlay = { date: activities.rules.Tasks.today(), daily: activities.rules.Tasks.dailyView() };
    }
    if (mode === 'world' && !transfer && !guide && !pointer && clock - lastJournalCheck >= 600) {
      lastJournalCheck = clock;
      if (activities.rules.Journal.pending() && activities.rules.Journal.markShown()) {
        overlay = summary();
        mode = 'journal';
        syncMusic();
      }
    }
    if (mode === 'activity' && elapsed > 0 && assetState(roomFiles(activities.room)).ready) activities.room.update?.(elapsed);
    screen.render(ctx, viewport, model(), images, clock);
  }
  requestFrame(frame);
}

resize();
loadCurrent();
host.onTouchStart(startTouch);
host.onTouchMove(moveTouch);
host.onTouchEnd(event => endTouch(event || {}, false));
host.onTouchCancel(event => endTouch(event || {}, true));
host.onKeyboardConfirm?.(event => {
  const request = keyboardRequest;
  if (request && !hidden && request.mode === mode && request.room === activities.room && request.archive === archive && typeof event?.value === 'string') {
    request.accept(event.value);
  }
});
host.onKeyboardComplete?.(() => { keyboardRequest = null; });
host.onHide(() => {
  dismissKeyboard();
  activities.flush();
  pointer = null;
  mapPinch = null;
  cancelGuide();
  hidden = true;
  lastFrame = null;
  persist();
  syncMusic();
});
host.onShow(() => {
  hidden = false;
  lastFrame = null;
  refreshMapMarker();
  syncMusic();
});
if (typeof host.onWindowResize === 'function') host.onWindowResize(resize);
requestFrame(frame);
