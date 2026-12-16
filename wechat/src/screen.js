'use strict';

const { drawAvatarFrame, frames: actorFrames } = require('./avatar-frame.js');

const { maps, homeAccess } = require('./fixed/maps.js');
const { hero, overview, pictures, npcTextures, npcSizes, overlays } = require('./fixed/meta.js');
const { activityLayout, paintActivity } = require('./activity-view.js');
const { paintHerbBeds } = require('./dao-rooms.js');
const { choices, skins, TIERS } = require('./appearance.js');
const { archiveLabels } = require('./archive-view.js');
const { layoutMap, paintMapLayout } = require('./map-view.js');

const INK = '#202a21';
const PANEL = '#27352cf2';
const GOLD = '#e5c798';
const CREAM = '#fff0d1';
const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif';
const DISCLAIMER = '仅供放松，非宗教服务或心理治疗';

function box(x, y, w, h, action, label) { return { x, y, w, h, action, label }; }
function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}
function clamp(value, low, high) { return Math.min(high, Math.max(value, low)); }
const placeName = id => ({ east: '东院', foot: '山脚', home: '家园' }[id] || maps[id].name);

function resultLines(text, width, size) {
  const lines = [];
  let line = '', used = 0;
  for (const char of text) {
    const advance = char.codePointAt(0) < 256 ? size * .56 : size;
    if (line && used + advance > width) {
      lines.push(line);
      line = '';
      used = 0;
    }
    line += char;
    used += advance;
  }
  if (line) lines.push(line);
  return lines;
}

function activityResult(viewport, room) {
  const { w, h } = viewport;
  const { ok, title = ok ? '完成了' : '还差一点', why, got, daily, taskId = room.id, extra = '' } = room.result;
  const task = daily?.tasks.find(item => item.id === taskId);
  let taskText = '';
  if (daily && !daily.verified) taskText = '今日小事待存档恢复后确认';
  else if (task) {
    const done = daily.tasks.filter(item => item.done).length;
    taskText = (task.done ? '每日任务已打勾 · ' : '每日任务还没完成 · ') + task.name + '（' + done + '/3）';
  }
  const width = Math.min(w * .86, 360);
  const whyLines = resultLines(why, width - 36, 15);
  const empty = !got.length;
  const rows = (empty ? ['这次没有新的收获'] : got).map(line => resultLines(line, width - 58, 14));
  const extras = resultLines(extra, width - 36, 12);
  const height = 147 + (whyLines.length - 1) * 20 + rows.reduce((total, line) => total + 18 + line.length * 18, 0) +
    (taskText ? 29 : 0) + extras.length * 18;
  const card = box((w - width) / 2, (h - height) / 2, width, height);
  const confirm = {
    ...box(w / 2 - 41, card.y + height - 62, 82, 44, 'room:confirm-result', '好的'),
    resultButton: true
  };
  return { card, confirm, title, whyLines, rows, empty, extras, taskText, taskDone: daily?.verified && task?.done };
}

function layout(viewport, model) {
  const { w, h, top, bottom } = viewport;
  const muteLabel = model.muted ? '开声音' : '静音';
  const result = model.mode === 'activity' && model.room.result ? activityResult(viewport, model.room) : null;
  const buttons = model.mode === 'map' ? [] : [box(w - (result ? 142 : 90), top, 78, 40, 'mute', muteLabel)];
  if (!['start', 'map', 'archive', 'look', 'exit', 'trip', 'journal'].includes(model.mode)) {
    buttons.push(result ? box(w - 60, top, 48, 40, 'leave', '离开') : box(12, top, 68, 40, 'leave', '离开'));
    if (!result) buttons.push(box(w / 2 - 36, top, 72, 40, 'map', '地图'));
  }
  const card = box(w * .075, h * .31, w * .85, Math.min(214, h * .38));
  const mapLayout = model.mode === 'map' ? layoutMap(viewport, model, box) : null;
  let activityView = null;
  let activityTip = null;
  let paperCard = null;
  let lookPreview = null;
  const archiveText = [], archivePortraits = [];
  let overlayCard = null;
  if (model.mode === 'start') {
    buttons.push(box(w / 2 - 49, card.y + card.h + 18, 98, 39, 'open-archive', '存档'));
    if (model.ready || model.failed) {
      const replay = model.canResume && !model.failed;
      const inset = card.x + 18, buttonY = card.y + card.h - 66, width = card.w - 36;
      const itemWidth = replay ? (width - 8) / 2 : width;
      buttons.push(box(inset, buttonY, itemWidth, 46, model.failed ? 'retry-images' : 'enter',
        model.failed ? '重试加载' : replay ? '继续入山' : '进入山中'));
      if (replay) buttons.push(box(inset + itemWidth + 8, buttonY, itemWidth, 46, 'fresh', '从岔路口开始'));
    }
  } else if (['trip', 'exit', 'journal'].includes(model.mode)) {
    const width = Math.min(430, w - 32), hCard = Math.min(471, bottom - top - 56);
    const left = (w - width) / 2, y = top + 55;
    overlayCard = box(left, y, width, hCard);
    const row = (offset, action, name, props) => buttons.push({
      ...box(left + 16, y + offset, width - 32, 42, action, name), ...props
    });
    const tail = hCard - 63;
    if (model.mode !== 'exit') buttons.push(box(12, top, 68, 40, 'leave', '离开'));
    if (model.mode === 'trip') {
      model.overlay.daily.tasks.filter(t => t.name).forEach((t, i) =>
        row(123 + i * 53, 'task-guide:' + t.id, t.name + (t.done ? ' ✓' : ' · 带我去'),
          { disabled: t.done || !model.overlay.daily.verified }));
      row(tail, 'dismiss-overlay', '先随便走走');
    } else if (model.mode === 'journal') row(tail, 'dismiss-overlay', '收好札记');
    else {
      const half = (width - 40) / 2;
      row(tail, 'dismiss-overlay', '继续逛逛', { w: half });
      row(tail, 'exit-confirm', '确认离开', { x: left + 24 + half, w: half });
    }
  } else if (model.mode === 'look') {
    const left = Math.max(14, (w - 420) / 2), available = w - left * 2;
    const height = bottom - (model.saveWarning ? 58 : 26) - top;
    const compact = height < 553;
    const actionY = compact ? height - 50 : 460;
    const faceY = compact ? actionY - 60 : 401;
    const skinY = faceY - (compact ? 44 : 46);
    const previewSize = compact ? clamp(skinY - 247, 0, 102) : 102;
    lookPreview = {
      size: previewSize,
      y: top + (compact ? (240 + skinY - previewSize) / 2 : 247),
      messageY: top + (compact ? actionY - 12 : 447)
    };
    const picker = model.picker;
    const pick = (x, y, width, height, action, title, active, disabled = false) => {
      const item = { ...box(x, top + y, width, height, 'look:' + action, title), active, disabled };
      buttons.push(item);
      return item;
    };
    const fromStart = picker.from === 'start';
    if (!fromStart) buttons.push(box(12, top, 68, 40, 'leave', '离开'));
    if (fromStart) pick(left, 94, available, 42, 'nick', picker.nick || '填写本机昵称');
    else pick(left, 94, available, 42, 'guest:original', '访客·原貌', picker.look?.id === 'original');
    choices.forEach((item, i) => {
      const width = (available - 6) / 2;
      const option = pick(left + (i % 2) * (width + 6), 146 + Math.floor(i / 2) * 50,
        width, 44, 'guest:' + item.id, (item.gender === 'male' ? '男 · ' : '女 · ') + item.name,
        picker.look?.id === item.id);
      option.avatar = item;
    });
    skins.forEach((skin, i) => {
      const width = (available - 12) / 3;
      pick(left + i * (width + 6), skinY, width, 38, 'skin:' + skin.id, skin.name, picker.skin === skin.id);
    });
    ['向下', '向左', '向右', '向上'].forEach((label, i) => {
      const width = (available - 18) / 4;
      pick(left + i * (width + 6), faceY, width, 36, 'face:' + i, label, picker.face === i);
    });
    const confirm = fromStart ? '确认形象并入山' : '确认更换';
    if (compact) {
      pick(left, actionY, 78, 44, 'cancel', '取消');
      pick(left + 86, actionY, available - 86, 44, 'confirm', confirm, true, !picker.look || !picker.nick);
    } else {
      pick(left, actionY, available, 44, 'confirm', confirm, true, !picker.look || !picker.nick);
      pick(w / 2 - 46, 512, 92, 33, 'cancel', '取消');
    }
  } else if (model.mode === 'map') {
    buttons.push(...mapLayout.buttons);
  } else if (model.mode === 'paper') {
    const width = Math.min(390, w - 30);
    paperCard = box((w - width) / 2, Math.min(top + 106, h * .26), width, 321);
    const { x, y, w: cardW, h: cardH } = paperCard;
    if (model.paper.error) {
      buttons.push(box(x + 17, y + cardH - 65, (cardW - 44) / 2, 42, 'retry-paper', '重试'));
      buttons.push(box(x + (cardW + 10) / 2, y + cardH - 65, (cardW - 44) / 2, 42, 'close-paper', '关闭'));
    } else buttons.push(box(w / 2 - 58, y + cardH - 61, 116, 41, 'close-paper', '收下'));
  } else if (model.mode === 'archive') {
    const left = Math.max(16, (w - 420) / 2);
    const archiveW = w - 2 * left;
    const pick = (y, action, name) => buttons.push(box(left, top + y, archiveW, 43, 'archive:' + action, name));
    const pickPair = (y, action, name, manualAction, manualName) => {
      const half = (archiveW - 8) / 2;
      buttons.push(box(left, top + y, half, 43, 'archive:' + action, name),
        box(left + half + 8, top + y, half, 43, 'archive:' + manualAction, manualName));
    };
    if (model.archiveReturn === 'start') buttons.push(box(12, top, 68, 40, 'close-archive', '返回'));
    else {
      buttons.push(box(12, top, 68, 40, 'leave', '离开'));
      buttons.push(box(w / 2 - 36, top, 72, 40, 'close-archive', '返回'));
    }
    if (archiveLabels(viewport, model, buttons, archiveText, archivePortraits)) {
      // The archive layout has handled this tab.
    } else if (model.archive.prepared) {
      pick(169, 'confirm', model.archive.prepared.type === 'restore' ? '确认恢复' : '确认导入');
      pick(222, 'cancel', '取消');
    } else {
      if (model.archive.manualAvailable) {
        pickPair(169, 'preview', '预览剪贴板存档', 'manual', '手动粘贴存档串');
      } else pick(169, 'preview', '预览剪贴板存档');
      pick(222, 'export', '生成存档串');
      if (model.archive.generated) {
        if (model.archive.manualCopyAvailable) pickPair(275, 'copy', '复制存档串', 'manual-copy', '手动复制存档串');
        else pick(275, 'copy', '复制存档串');
      }
      if (model.archive.canRestore) pick(328, 'restore', '恢复上一份');
      pick(381, 'nick', model.archive.nick ? '修改本机昵称' : '填写本机昵称');
    }
  } else if (model.mode === 'activity') {
    // The web hall and paper-prayer layouts keep the first-visit flag, but hide the shared tip.
    if (model.room.entryTip && model.room.id !== 'muyu' && model.room.id !== 'qin') {
      const width = Math.min(w - 24, 420);
      const lines = resultLines('操作提示：' + model.room.entryTip, width - 16, 11);
      const y = top + (model.musicError ? 119 : 85);
      activityTip = { ...box((w - width) / 2, y, width, lines.length * 15 + 10), lines };
    }
    activityView = activityLayout(viewport, model.room, model.roomAssets, model.musicState,
      activityTip ? activityTip.h + 8 : 0);
    if (result) buttons.push(result.confirm);
    else {
      buttons.push(...activityView.buttons);
      if (model.musicError) buttons.push(box(w / 2 - 64, top + 78, 128, 38, 'retry-music',
        model.room.id === 'rain' ? '重试雨声' : '重试背景音乐'));
    }
  } else if (model.failed) {
    buttons.push(box(w / 2 - 54, h / 2 - 21, 108, 42, 'retry-images', '重试加载'));
  } else if (model.musicError) {
    buttons.push(box(w / 2 - 64, top + 78, 128, 38, 'retry-music', '重试背景音乐'));
  }
  if (model.mode === 'world' && (model.hotspot || model.guide)) {
    const lane = top + (model.musicError ? 121 : 78);
    buttons.push(model.guide ? box(w / 2 - 77, lane, 154, 37, 'cancel-guide', '取消带路')
      : box(w / 2 - 112, lane, 224, 37, 'open-activity', model.hotspot.label));
  }
  if (model.mode === 'world') {
    buttons.push(box(12, top + 44, Math.min(65, w * .21 - 15), 30, 'open-archive', '山中记'));
    buttons.push(box(w - 54, top + 44, 42, 30, 'help', '？'));
  }
  return { buttons, card, mapLayout, mapArea: mapLayout?.area, directoryArea: mapLayout?.directoryArea,
    activityView, activityTip, paperCard, lookPreview, archiveText, archivePortraits, overlayCard, result };
}

function camera(viewport, journey) {
  const { w, h } = viewport;
  const scene = journey.map;
  const zoom = Math.max(w / scene.w, Math.min(w / 270, h / 300));
  const x = clamp(journey.hero.x - w / (2 * zoom), 0, Math.max(0, scene.w - w / zoom));
  const y = clamp(journey.hero.y - h / (2 * zoom), 0, Math.max(0, scene.h - h / zoom));
  return { zoom, x, y, padY: Math.max(0, (h - scene.h * zoom) / 2) };
}

function mapTransform(area, mapView) {
  const scale = Math.min(area.w / overview.w, area.h / overview.h) * mapView.zoom * .95;
  const width = overview.w * scale;
  const height = overview.h * scale;
  const maxX = Math.max(0, (width - area.w) / 2);
  const maxY = Math.max(0, (height - area.h) / 2);
  mapView.x = clamp(mapView.x, -maxX, maxX);
  mapView.y = clamp(mapView.y, -maxY, maxY);
  return {
    x: area.x + (area.w - width) / 2 + mapView.x,
    y: area.y + (area.h - height) / 2 + mapView.y,
    scale
  };
}

function panel(ctx, rect, fill, stroke, radius = 10) {
  const { x, y, w, h } = rect;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function label(ctx, value, x, y, size, color = CREAM, maxWidth = 480, bold = false, align = 'center', family = FONT) {
  if (value === undefined || value === null || value === '') return;
  ctx.font = (bold ? 'bold ' : '') + size + 'px ' + family;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, maxWidth);
}

function circle(ctx, x, y, radius, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function oval(ctx, x, y, w, h, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, h / w);
  circle(ctx, 0, 0, w / 2, fill, stroke);
  ctx.restore();
}

function paintArt(ctx, image, x, y, angle) {
  if (!image) return;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle * Math.PI / 180);
  ctx.drawImage(image, -image.width / 2, -image.height);
  ctx.restore();
}

// Each map arrival creates a new hero position object.
const catAnimationStarts = new WeakMap();

function catImage(hero, images, time) {
  if (!catAnimationStarts.has(hero)) catAnimationStarts.set(hero, time);
  const elapsed = time - catAnimationStarts.get(hero);
  return (Math.floor(elapsed / 5200) % 2 === 1 && images.get(pictures.cat_lie)) ||
    images.get(pictures.cat_sit);
}

function paintHero(ctx, image, journey, time) {
  if (!image) return;
  const state = journey.moving ? 'walk-' : 'idle-';
  const anim = hero.anims[state + journey.hero.face];
  const frame = anim.frames[Math.floor(time / 1000 * anim.frameRate) % anim.frames.length];
  const { displayWidth: width, displayHeight: height } = actorFrames.walk;
  const { x, y } = journey.hero;
  oval(ctx, x, y - 1, 18, 6, '#2b1d164c');
  drawAvatarFrame(ctx, image, 'walk', frame, Math.round(x - width * hero.origin.x), Math.round(y - height * hero.origin.y));
}

function paintRoute(ctx, journey) {
  const route = journey.route;
  if (!route || route.next >= route.points.length) return;
  const { hero: from } = journey;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  for (let i = route.next; i < route.points.length; i++) {
    const point = route.points[i];
    ctx.lineTo(point.x, point.y);
  }
  ctx.strokeStyle = '#ffebbe';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([3, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  const end = route.points[route.points.length - 1];
  circle(ctx, end.x, end.y, 3, '#29281aba', '#ffebbe');
}

function paintPortalSigns(ctx, viewport, model, hint) {
  const { journey } = model;
  const { map, mapId } = journey;
  const pose = camera(viewport, journey);
  const size = clamp(10 * pose.zoom, 10, 16);
  const height = size + 5;
  const safeTop = hint ? worldHintY(viewport, model) + 32 + (hint.split('\n').length - 1) * 15 :
    worldHintY(viewport, model);
  const safeBottom = viewport.bottom - 30;
  if (safeTop + height >= safeBottom) return;
  ctx.save();
  ctx.globalAlpha *= 1 - (model.fade?.alpha || 0);
  for (const hot of journey.portals) {
    if (mapId === 'foot' && hot.id === 'home') continue;
    const name = (/^(回|下山|走出)/.test(hot.label) ? '返回' : '前往') + maps[hot.to].name;
    const width = [...name].length * size + 8;
    const worldWidth = width / pose.zoom;
    const right = hot.x + hot.w >= map.w - 12;
    const left = hot.x <= 12;
    const worldX = right ? hot.x - 2 - worldWidth : left ? hot.x + hot.w + 2 : hot.x + (hot.w - worldWidth) / 2;
    const bottom = mapId === 'court' && hot.id === 'east' ? hot.y + hot.h + 29 :
      hot.y + hot.h >= map.h - 30 ? hot.y - 4 : hot.y - 6;
    const x = (worldX - pose.x) * pose.zoom;
    const y = (bottom - pose.y) * pose.zoom + pose.padY - height;
    if (x + width <= 0 || x >= viewport.w || y + height <= 0 || y >= safeBottom) continue;
    const rect = box(clamp(x, 4, viewport.w - width - 4), clamp(y, safeTop, safeBottom - height), width, height);
    panel(ctx, rect, '#3a2c22cc', null, 3);
    label(ctx, name, rect.x + width / 2, rect.y + height / 2, size, '#fff3d6', width - 5);
  }
  ctx.restore();
}

function paintWorld(ctx, viewport, model, images, time) {
  const { journey } = model;
  const { map, mapId } = journey;
  const background = images.get(pictures[map.key]);
  if (!background) return;
  const pose = camera(viewport, journey);
  ctx.save();
  ctx.translate(-pose.x * pose.zoom, pose.padY - pose.y * pose.zoom);
  ctx.scale(pose.zoom, pose.zoom);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(background, 0, 0, map.w, map.h);
  if (model.garden) {
    const { Dao, beds, plots } = model.garden;
    paintHerbBeds(ctx, images, Dao, beds, plots, { label, oval });
  }
  for (const p of journey.portals) {
    if (!p.entryCue || (p.id === 'home' && mapId === 'foot')) continue;
    const edge = mapId === 'court' && p.id === 'east';
    oval(ctx, p.entryCue.x, p.entryCue.y, edge ? 34 : 25, 9, '#f4d39564', '#ffdf9e');
  }
  if (model.mode === 'world') paintRoute(ctx, journey);
  const layers = [{ y: journey.hero.y, draw: () => paintHero(ctx, images.actor('walk'), journey, time) }];
  for (const { key, depth } of overlays[mapId] || []) {
    const image = images.get(pictures[key]);
    if (image) layers.push({ y: depth, draw: () => ctx.drawImage(image, 0, 0) });
  }
  for (const p of map.props || []) {
    layers.push({ y: p.flat ? 2 : p.y, draw: () => paintArt(ctx, images.get(pictures[p.key]), p.x, p.y, p.angle || 0) });
  }
  for (const n of map.npcs || []) {
    const texture = npcTextures[n.id];
    const image = texture === 'cat_sit' && model.mode !== 'start'
      ? catImage(journey.hero, images, time) : images.get(pictures[texture]);
    const size = npcSizes[texture];
    layers.push({ y: n.y, draw: () => {
      if (!image) return;
      if (!size) return paintArt(ctx, image, n.x, n.y, 0);
      const [w, h] = size, smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, Math.round(n.x) - w / 2, Math.round(n.y) - h, w, h);
      ctx.imageSmoothingEnabled = smooth;
    } });
  }
  if (mapId === 'east') layers.push({ y: 493, draw: () => paintEastArch(ctx, background) });
  if (model.ginkgoLocator) layers.push({ y: 511, draw: () =>
    oval(ctx, Math.round(journey.hero.x), Math.round(journey.hero.y) - 1, 24, 10, '#2b1d168c', '#ffe6a6') });
  for (const leaf of model.leaves || []) {
    const image = images.get(pictures[leaf.key]);
    if (!image) continue;
    layers.push({ y: leaf.depth, draw: () => {
      ctx.save();
      ctx.globalAlpha = leaf.alpha;
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(leaf.angle * Math.PI / 180);
      ctx.scale(1, leaf.scaleY);
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
      ctx.restore();
    } });
  }
  layers.sort((a, b) => a.y - b.y).forEach(layer => layer.draw());
  for (const sign of map.placards || []) {
    panel(ctx, box(sign.x - 26, sign.y - 8, 52, 16), '#35291ddc', null, 3);
    label(ctx, sign.text, sign.x, sign.y, 9, GOLD, 50, true);
  }
  const sprite = model.fireflies && images.get('assets/fx/fireflies.png');
  if (sprite) {
    const columns = sprite.width / 160;
    const index = Math.floor(time / 200);
    ctx.globalAlpha = .65;
    [[35, 490], [300, 600]].forEach(([x, y], i) => {
      const frame = (index + i * 13) % 60;
      ctx.drawImage(sprite, frame % columns * 160, Math.floor(frame / columns) * 90, 160, 90, x, y, 160, 90);
    });
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function paintEastArch(ctx, background) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 397, 117, 33);
  const sides = [
    [[0, 430], [32, 430], [23, 437], [15, 448], [10, 462], [10, 493], [0, 493]],
    [[58, 430], [117, 430], [117, 493], [82, 493], [82, 463], [78, 449], [71, 438]]
  ];
  for (const [start, ...rest] of sides) {
    ctx.moveTo(...start);
    rest.forEach(point => ctx.lineTo(...point));
    ctx.closePath();
  }
  ctx.clip();
  ctx.drawImage(background, 0, 0);
  ctx.restore();
}

function paintArrow(ctx, x, y, face, time, scale) {
  const angle = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[face];
  const radius = Math.max(10, 5 / scale);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  circle(ctx, 0, 0, radius + 6, 'rgba(255,222,157,' + (.46 + Math.sin(time / 320) * .28) + ')');
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(-radius * .66, -radius * .62);
  ctx.lineTo(-radius * .66, radius * .62);
  ctx.closePath();
  ctx.fillStyle = '#a93528';
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2 / scale;
  ctx.stroke();
  ctx.restore();
}

function paintMap(ctx, area, model, images, time) {
  const origin = mapTransform(area, model.mapView);
  const { marker, overviewVisited } = model.mapView;
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  ctx.fillStyle = '#26372a';
  ctx.fillRect(area.x, area.y, area.w, area.h);
  ctx.translate(origin.x, origin.y);
  ctx.scale(origin.scale, origin.scale);
  ctx.fillStyle = '#334936';
  ctx.fillRect(0, 0, overview.w, overview.h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#c6a270';
  // 山脚连接山门外、青崖小观和家园。山门外通小院，小院向东通东院。
  for (const route of overview.roads) {
    ctx.beginPath();
    ctx.moveTo(...route[0]);
    for (let i = 1; i < route.length; i += 1) ctx.lineTo(...route[i]);
    ctx.stroke();
    ctx.strokeStyle = '#e7d3aa';
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 12]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#c6a270';
  }
  for (const n of overview.nodes) {
    const here = marker?.map === n.id;
    const chosen = model.mapView.selected === n.id;
    ctx.save();
    ctx.shadowColor = n.id === 'east' ? '#ffe1a0' : '#101d15';
    ctx.shadowBlur = n.id === 'east' ? 30 * origin.scale : 12 * origin.scale;
    panel(ctx, n, '#e6d1a5', chosen ? '#ffe4ae' : null, 16);
    ctx.restore();
    panel(ctx, box(n.x + 5, n.y + 5, n.w - 10, n.h - 10), '#566d4d', null, 12);
    const map = maps[n.id];
    const picture = images.get(pictures[map.key]);
    const fit = Math.min((n.w - 10) / map.w, (n.h - 12) / map.h);
    const iw = map.w * fit;
    const ih = map.h * fit;
    const x = n.x + (n.w - iw) / 2;
    const y = n.y + (n.h - ih) / 2;
    if (picture) {
      ctx.globalAlpha = here || overviewVisited.has(n.id) ? .95 : .58;
      ctx.drawImage(picture, x, y, iw, ih);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#1d2b20e8';
    ctx.fillRect(n.x + 5, n.y + n.h - 104, n.w - 10, 98);
    const name = placeName(n.id);
    label(ctx, name, n.x + n.w / 2, n.y + n.h - 51, 40, CREAM, n.w - 16, true);
    if (here) {
      paintArrow(ctx, x + marker.x / map.w * iw, y + marker.y / map.h * ih, marker.face, time, origin.scale);
    }
  }
  ctx.restore();
}

function paintPaper(ctx, card, paper) {
  const { x, y, w, h } = card;
  panel(ctx, card, '#f1dfba', '#a27955', 12);
  label(ctx, paper.kind === 'qian' ? '今日一句' : '纸签寄语', x + w / 2, y + 55, 21, '#493628', w - 140, true);
  if (paper.error) {
    label(ctx, paper.error, x + w / 2, y + 134, 15, '#7b4129', w - 32);
    return;
  }
  const { text, rank, ch } = paper.record;
  const stamp = box(x + w - 68, y + 12, 56, 56);
  panel(ctx, stamp, '#f1dfba', '#a3533a', 4);
  const chars = [...rank];
  chars.forEach((item, i) => label(ctx, item, stamp.x + 28,
    stamp.y + 28 + (i - (chars.length - 1) / 2) * 19, chars.length === 1 ? 26 : 17, '#a04d37', 34, true));
  const lines = [...text];
  const midpoint = lines.length > 13 ? Math.ceil(lines.length / 2) : lines.length;
  label(ctx, lines.slice(0, midpoint).join(''), x + w / 2, y + 125, 24, '#38291f', w - 35);
  if (midpoint < lines.length) label(ctx, lines.slice(midpoint).join(''), x + w / 2, y + 160, 24, '#38291f', w - 35);
  label(ctx, '《道德经》第 ' + ch + ' 章', x + w / 2, y + 191, 13, '#795d42', w - 30);
  if (paper.again) label(ctx, '今日已求，明日再来', x + w / 2, y + 215, 13, '#795d42', w - 30);
  label(ctx, paper.note || '纸签寄语，仅供放松。每天按日期换一句。', x + w / 2, y + h - 81, 12, '#795d42', w - 28);
}

function paintActivityResult(ctx, viewport, result) {
  ctx.fillStyle = '#0008';
  ctx.fillRect(0, 0, viewport.w, viewport.h);
  const { card, title, whyLines, rows, empty, extras, taskText, taskDone } = result;
  const { x, y, w, h } = card;
  panel(ctx, card, '#f3e9d2', '#8a6f52', 12);
  ctx.fillStyle = '#c9b48f44';
  for (let offset = 21; offset < h - 8; offset += 32) ctx.fillRect(x + 2, y + offset, w - 4, 1);
  label(ctx, title, x + w / 2, y + 28, 13, '#8a5a3a', w - 36);
  whyLines.forEach((line, i) => label(ctx, line, x + w / 2, y + 57 + i * 20, 15, '#3a2a1e', w - 36));
  let nextY = y + 77 + (whyLines.length - 1) * 20;
  for (const lines of rows) {
    const row = box(x + 19, nextY, w - 38, 14 + lines.length * 18);
    panel(ctx, row, '#efe3c8', '#c4a06a', 8);
    lines.forEach((line, i) => label(ctx, line, row.x + 10, row.y + 16 + i * 18, 14,
      empty ? '#8a7a62' : '#5a3820', row.w - 20, false, 'left'));
    nextY += row.h + 4;
  }
  if (taskText) {
    label(ctx, taskText, x + w / 2, nextY + 10, 14, taskDone ? '#2d6a45' : '#3a2a1e', w - 36, taskDone);
    nextY += 29;
  }
  extras.forEach((line, i) => label(ctx, line, x + w / 2, nextY + 10 + i * 18, 12, '#6b4a32', w - 36));
}

function paintButton(ctx, button, model, images) {
  if (button.art) return;
  const lit = button.active || button.action === 'enter' || button.action === 'cancel-guide' || button.paper;
  const color = button.resultButton ? '#8a5a3a' : button.disabled ? '#3d4840' :
    button.action === 'cancel-guide' || button.mapButton && lit ? '#f1b969' :
      lit ? '#d8b983' : button.mapButton ? '#4b3b2d' : PANEL;
  panel(ctx, button, color, button.resultButton ? null : '#a78d68', button.resultButton ? 8 : 10);
  const avatar = button.avatar && images.actor('walk', { ...button.avatar, skin: model.picker.skin }, TIERS[0]);
  if (avatar) {
    drawAvatarFrame(ctx, avatar, 'walk', 4, button.x + 1, button.y + 1, 42, 42);
  }
  const textColor = button.disabled ? '#d3c3a7' : lit ? INK : CREAM;
  if (button.subLabel) {
    const x = button.x + button.w / 2, y = button.y + button.h / 2;
    label(ctx, button.label, x, y - 7, 12, textColor, button.w - 8, true);
    label(ctx, button.subLabel, x, y + 8, 11, textColor, button.w - 8);
    return;
  }
  label(ctx, button.label, button.x + (button.w + (button.avatar ? 30 : 0)) / 2, button.y + button.h / 2,
    button.font || (button.resultButton ? 15 : button.paper ? 19 : button.mapButton ? 12 : 14),
    textColor, button.w - (button.avatar ? 42 : 8), !button.resultButton);
}

function worldHintY(viewport, model) {
  return viewport.top + (model.musicError ? 123 : 79) + (model.hotspot || model.guide ? 39 : 0);
}

function paintWorldHint(ctx, viewport, model, text) {
  const { w } = viewport;
  const y = worldHintY(viewport, model);
  const lines = text.split('\n');
  panel(ctx, box(18, y, w - 36, 28 + (lines.length - 1) * 15), PANEL, null, 8);
  lines.forEach((line, index) => label(ctx, line, w / 2, y + 14 + index * 15, index ? 11 : 12, GOLD, w - 48));
}

function render(ctx, viewport, model, images, time) {
  const { w, h, pixelRatio, top, bottom } = viewport;
  const view = layout(viewport, model);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  if (model.mode === 'map') {
    paintWorld(ctx, viewport, model, images, time);
    if (model.mapTaskNote) paintWorldHint(ctx, viewport, model, model.mapTaskNote);
    paintMapLayout(ctx, view.mapLayout, area => paintMap(ctx, area, model, images, time),
      { panel, label, box, paintButton: button => paintButton(ctx, button, model, images) });
  } else if (model.mode === 'paper') {
    paintPaper(ctx, view.paperCard, model.paper);
  } else if (model.mode === 'archive') {
    if (model.archiveReturn === 'start') label(ctx, '山中记 · 本机存档', w / 2, top + 66, 20, GOLD, w - 30, true);
    if (model.archive.tab === 'save') {
      label(ctx, model.archive.message || '存档串包含本机昵称和祈福记录，请妥善保存。',
        w / 2, top + (model.archiveReturn === 'start' ? 119 : 145), 13, CREAM, w - 32);
    }
    for (const item of view.archivePortraits) {
      const image = images.get(item.file);
      if (!image) continue;
      const zoom = Math.min(item.w / image.width, item.h / image.height);
      const iw = image.width * zoom, ih = image.height * zoom;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, item.x + (item.w - iw) / 2, item.y + (item.h - ih) / 2, iw, ih);
    }
    for (const item of view.archiveText) label(ctx, item.value, item.x, item.y, item.size, item.color || CREAM, item.width);
  } else if (view.overlayCard) {
    paintWorld(ctx, viewport, model, images, time);
    ctx.fillStyle = '#17251dbb';
    ctx.fillRect(0, 0, w, h);
    const card = view.overlayCard, data = model.overlay;
    panel(ctx, card, PANEL, GOLD, 16);
    const line = (value, y, size = 14, color = CREAM) => label(ctx, value, w / 2, card.y + y, size, color, card.w - 30);
    if (model.mode === 'trip') {
      line('今天想去哪儿', 44, 23, GOLD);
      line('随便走走也很好，或者选一件小事。', 81);
      line(data.message, Math.min(card.h - 75, 315), 13, GOLD);
    } else {
      line(model.mode === 'exit' ? '要离开山中吗？' : '今日圆满', 44, 23, GOLD);
      line('山中札记 · ' + data.date, 76, 13);
      line('今日静坐 ' + data.sit + ' · 钓到 ' + data.fish + ' 条鱼', 114);
      line('撞钟 ' + data.bell + ' 声', 141);
      line('今日抄句 ' + data.copiesTotal + ' 句 · 累计 ' +
        (data.copyBook.verified ? data.copyBook.total + ' 句' : '暂不可核对'), 167);
      if (data.copyBook.pending) line('部分抄句记录待保存', 188, 12, GOLD);
      if (card.h >= 405) {
        data.copies.slice(-3).forEach((c, i) => line((c.source === 'qin' ? '祈愿亭' : '抄经堂') + ' · 「' + c.text + '」', 216 + i * 23, 13));
        if (data.goods.length) line('茶与香囊：' + data.goods.slice(-4).join('、'), 291, 13);
      }
      line('详情见「山中记 → 每日 → 今日札记」', Math.min(320, card.h - 87), 12, GOLD);
    }
  } else if (model.mode === 'look') {
    const picker = model.picker;
    const preview = view.lookPreview;
    label(ctx, picker.from === 'start' ? '选择访客形象' : '更换访客形象', w / 2, top + 62, 24, GOLD, w - 30, true);
    if (picker.look && preview.size > 0) {
      const image = images.actor('walk', picker.look);
      if (image) {
        ctx.imageSmoothingEnabled = false;
        drawAvatarFrame(ctx, image, 'walk', picker.face * actorFrames.walk.columns + 4,
        (w - preview.size) / 2, preview.y, preview.size, preview.size);
      }
    }
    label(ctx, picker.message || (model.appearance.colorError ? '肤色或袍色暂未能绘制' : ''), w / 2, preview.messageY, 12, GOLD, w - 26);
  } else if (model.mode === 'activity') {
    if (model.room.id === 'npc') paintWorld(ctx, viewport, model, images, time);
    paintActivity(ctx, viewport, model, view.activityView, images, { panel, label, circle, oval });
    if (view.activityTip) {
      const tip = view.activityTip;
      panel(ctx, tip, '#2b231ce8', '#8a6f5277', 7);
      tip.lines.forEach((line, i) => label(ctx, line, w / 2, tip.y + 12 + i * 15, 11, CREAM, tip.w - 16));
    }
    const stick = model.stick;
    if (stick?.active) {
      circle(ctx, stick.start.x, stick.start.y, 35, '#19251cb9', '#f0d9a590');
      circle(ctx, stick.start.x + stick.x * 28, stick.start.y + stick.y * 28, 12, GOLD);
    }
  } else {
    paintWorld(ctx, viewport, model, images, time);
    if (model.fade) {
      ctx.save();
      ctx.globalAlpha = model.fade.alpha;
      ctx.fillStyle = '#141814';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (model.mode === 'start') {
      ctx.fillStyle = '#17251d50';
      ctx.fillRect(0, 0, w, h);
      panel(ctx, view.card, PANEL, GOLD, 18);
      label(ctx, '山中半日', w / 2, view.card.y + 52, 29, CREAM, view.card.w - 16, true);
      label(ctx, model.ready ? model.journey.map.name : model.failed ? '未能载入山中风景' : '正在载入山中风景…',
        w / 2, view.card.y + 92, 15, GOLD, view.card.w - 16);
    } else {
      panel(ctx, box(w * .21, top + 46, w * .58, 28), PANEL, null, 9);
      label(ctx, model.journey.map.name, w / 2, top + 53, 13, CREAM, w * .54, true);
      label(ctx, model.musicLabel, w / 2, top + 68, 10, GOLD, w * .54);
      const hint = model.note || (model.guide ? '正前往：' + maps[model.guide.map].name : model.journey.nearbyPortal());
      if (hint) paintWorldHint(ctx, viewport, model, hint);
      if (model.mode === 'world' && model.ready) paintPortalSigns(ctx, viewport, model, hint);
      if (!model.ready && !model.failed) label(ctx, '正在载入山中风景…', w / 2, h / 2, 15, CREAM, w - 24);
      const stick = model.stick;
      if (stick && stick.active) {
        circle(ctx, stick.start.x, stick.start.y, 35, '#19251cb9', '#f0d9a590');
        circle(ctx, stick.start.x + stick.x * 28, stick.start.y + stick.y * 28, 12, GOLD);
      }
    }
  }
  if (view.result) {
    for (const button of view.activityView.buttons) {
      if (button.action !== 'room:close') paintButton(ctx, button, model, images);
    }
    paintActivityResult(ctx, viewport, view.result);
  }
  for (const button of view.buttons) if (!button.mapActivity) paintButton(ctx, button, model, images);
  if (model.showHelp) {
    const y = bottom - (model.saveWarning ? 92 : 58);
    const width = Math.min(w - 24, 248);
    panel(ctx, box((w - width) / 2, y, width, 29), '#1f291fef', null, 10);
    label(ctx, '点地面走，点发光处交互', w / 2, y + 14, 14, CREAM, width - 20);
  }
  if (model.saveWarning) {
    panel(ctx, box(12, bottom - 53, w - 24, 24), PANEL, null, 5);
    label(ctx, model.saveWarning, w / 2, bottom - 41, 12, GOLD, w - 28);
  }
  ctx.fillStyle = '#17251dce';
  ctx.fillRect(0, bottom - 26, w, h - bottom + 26);
  label(ctx, DISCLAIMER, w / 2, bottom - 13, 11, CREAM, w - 18);
}

module.exports = { layout, inside, camera, mapTransform, render };
