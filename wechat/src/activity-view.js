'use strict';

const { meditationLayout, paintMeditation } = require('./meditation-view.js');
const { homeLayout, paintHome } = require('./home-view.js');
const { bellLayout, paintBell } = require('./bell.js');
const { sweepLayout, paintSweep } = require('./sweep.js');
const { fishingLayout, paintFishing, paintFishingOverlay } = require('./fishing.js');
const { daoLayout, paintDaoRoom } = require('./dao-rooms.js');
const { practiceStage, practiceLayout, paintPractice } = require('./dao-practice.js');
const { trailStage, trailLayout, paintTrail } = require('./trail.js');

const ROOM_COLORS = { copy: '#28251d', muyu: '#281e18', rain: '#26352d', zen: '#29231b', jingshi: '#22281e', field: '#29382d' };
const COPY_FONT = '"KaiTi", "STKaiti", "Kaiti SC", "楷体", serif';

function squareInRoom(width, top, bottom) {
  const size = Math.max(1, Math.min(width, bottom - top, 720));
  return { x: (width - size) / 2, y: (top + bottom - size) / 2, w: size, h: size };
}

function portraitRoom(viewport, room, musicState, tipHeight) {
  const { w, top, bottom } = viewport;
  const footer = bottom - 26;
  const statusOffset = musicState === 'error' ? 42 : 0;
  const bodyY = top + 88 + statusOffset + tipHeight;
  if (!Object.hasOwn(ROOM_COLORS, room.id) || footer - top < 445) return null;
  if (room.id === 'jingshi') {
    const art = squareInRoom(w, top + 78, footer - 131);
    return { art, bodyY, footer };
  }
  if (room.id === 'field') {
    const bodyY = footer - 151;
    // Keep the beds in place when the first-visit tip clears.
    const artTop = top + 135 + (musicState === 'error' ? 34 : 0);
    return { art: squareInRoom(w, artTop, bodyY - 4), bodyY, footer };
  }
  if (room.id === 'muyu') {
    const height = room.list ? 199 : room.subject ? 152 : room.people?.length || room.people === null ? 205 : 168;
    const bodyY = footer - height - 8;
    return { art: squareInRoom(w, top + 42, bodyY - 13), bodyY, footer };
  }
  if (room.id === 'rain') {
    const size = Math.max(w, footer);
    return { art: { x: (w - size) / 2, y: (footer - size) / 2, w: size, h: size }, bodyY, footer };
  }
  // Keep the indoor viewpoints from the web activity cameras.
  const copy = room.id === 'copy';
  return { art: squareInRoom(w, copy ? 88 : 82, footer - (copy ? 150 : 115)), bodyY, footer };
}

function scriptureLayout(room, w, { bodyY, footer }, { line, button, cells }) {
  const paperW = Math.min(w * .92, 460);
  const cell = Math.min(w * .13, 60);
  const gap = 4;
  const cols = Math.max(1, Math.floor((paperW - 22 + gap) / (cell + gap)));
  const cellRows = Math.ceil(room.chars.length / cols);
  const paperH = 26 + cellRows * cell + (cellRows - 1) * gap;
  const tile = 48, tileGap = 8;
  const tileCols = Math.max(1, Math.floor((paperW + tileGap) / (tile + tileGap)));
  const tileRows = Math.ceil(room.tiles.length / tileCols);
  const groupH = paperH + 34 + tileRows * tile + (tileRows - 1) * tileGap;
  const y = Math.max(bodyY + 24, Math.min(footer - groupH - 63, footer * .46 - groupH / 2));
  const sheet = { x: (w - paperW) / 2, y, w: paperW, h: paperH, font: Math.min(w * .1, 46) };
  line(room.done ? room.message + ' · ' + room.receipt : room.message, bodyY + 10, 13, '#fff3d6', true);
  room.chars.forEach((char, i) => {
    const row = Math.floor(i / cols), start = row * cols, count = Math.min(cols, room.chars.length - start);
    const x = (w - count * (cell + gap) + gap) / 2 + (i - start) * (cell + gap);
    cells.push({ x, y: y + 13 + row * (cell + gap), w: cell, h: cell, char,
      ink: i < room.cursor, next: i === room.cursor });
  });
  line(room.source, y + paperH + 14, 11, '#f3ecdf', true);
  room.tiles.forEach(({ char, used }, i) => {
    const row = Math.floor(i / tileCols), start = row * tileCols, count = Math.min(tileCols, room.tiles.length - start);
    const x = (w - count * (tile + tileGap) + tileGap) / 2 + (i - start) * (tile + tileGap);
    button(x, y + paperH + 34 + row * (tile + tileGap), tile, tile, 'tile:' + i, char,
      { art: true, copyTile: true, faded: used, disabled: used || room.done });
  });
  if (room.done) button(w / 2 - 50, footer - 58, 100, 44, 'next', '再抄一句', { art: true, copyNext: true });
  return sheet;
}

function activityLayout(viewport, room, state, musicState, tipHeight = 0) {
  const { w, h, top, bottom } = viewport;
  const margin = Math.max(12, (w - 422) / 2);
  const width = w - margin * 2;
  const y = top + (musicState === 'error' ? 126 : 82) + tipHeight;
  const exitY = bottom - 73;
  const bell = room.id === 'bell', sweep = room.id === 'sweep', fishing = room.id === 'fishing';
  const herb = room.id === 'herb';
  const practice = room.id === 'taiji' || room.id === 'star';
  const qin = room.id === 'qin';
  const npc = room.id === 'npc';
  const copy = room.id === 'copy' ? room : room.copy;
  const portrait = portraitRoom(viewport, room, musicState, tipHeight);
  const area = bell ? Math.max(w, h) : Math.min(width, 320, Math.max(80, exitY - y - (qin && copy ? 271 : 216)));
  const stage = practice ? practiceStage(viewport, room, y, exitY) :
    room.id === 'trail' ? trailStage(viewport, room, y, exitY) : null;
  const scale = portrait ? portrait.art.w / 320 : stage?.scale ?? (herb ? Math.max(w / 480, Math.min(w / 175, (exitY - y - 134) / 257)) :
    sweep || fishing ? Math.max(w / 480, Math.min(w / (sweep ? 230 : 240), h / 300)) : area / 320);
  const cameraX = Math.min(Math.max(0, (sweep ? 215 : 110) * scale - w / 2), 480 * scale - w);
  const cameraY = Math.min(Math.max(0, (sweep ? 450 : 630) * scale - h / 2), Math.max(0, 856 * scale - h));
  const art = portrait?.art ?? stage?.art ?? (herb ? { x: -Math.max(0, 88 * scale - w / 2), y: y - 355 * scale, w: 480 * scale, h: 856 * scale } :
    sweep || fishing ? { x: -cameraX, y: -cameraY, w: 480 * scale, h: 856 * scale } :
    { x: bell ? w / 2 - area * 152 / 320 : (w - area) / 2, y: bell ? (h - area) / 2 : y, w: area, h: area });
  const bodyY = portrait?.bodyY ?? stage?.bodyY ?? (herb ? exitY - 130 : bell || sweep || fishing || npc ? exitY - 185 : art.y + art.h + 8);
  const buttons = [];
  const labels = [];
  const cells = [];
  let copySheet = null;
  function button(x, by, bw, h, action, label, props = {}) {
    buttons.push({ x, y: by, w: bw, h, action: 'room:' + action, label, ...props });
  }
  function full(by, h, action, label, props) {
    button(margin, by, width, h, action, label, props);
  }
  function row(by, height, entries) {
    const gap = 6;
    const item = (width - (entries.length - 1) * gap) / entries.length;
    entries.forEach(([action, label, props], i) => button(margin + i * (item + gap), by, item, height, action, label, props));
  }
  function line(value, by, size = 13, color, backing = false) {
    if (value) labels.push({ value, x: w / 2, y: by, size, color, width, backing });
  }
  if (portrait) button(w - 98, top + 44, 86, 40, 'close', '结束活动');
  else button(w / 2 - 55, exitY, 110, 39, 'close', '结束活动');
  if (!state.ready) {
    const safeY = Math.max(art.y, top + 76 + tipHeight);
    line(state.failed ? '活动画面未能载入' : '活动画面正在载入…', safeY + 46, 16);
    if (state.failed) button(w / 2 - 70, safeY + 68, 140, 44, 'retry-art', '重试活动画面');
  } else if (room.id === 'muyu' || qin && !copy) {
    const counts = room.counts;
    line(qin ? '替自己或牵挂的人送一张祈愿纸。' : counts.known ? '今日敲击 ' + counts.today + ' 次 · 累计敲击 ' + counts.total + ' 次' +
      (counts.saved ? '' : ' · 待保存') : '累计记录暂不可读 · 本次 ' + counts.pending + ' 次待保存', bodyY + 7, 14);
    line(room.message, bodyY + 27, 13, '#e5be80');
    if (room.list) {
      const people = room.people || [];
      const page = people.slice(room.page * 3, room.page * 3 + 3);
      if (!page.length) line(room.people ? '暂无记录' : '记录暂不可读', bodyY + 69);
      page.forEach((person, i) => {
        const title = person.name + '（' + room.rules.Prayer.rel[person.relation] + '）';
        if (room.list === 'people') full(bodyY + 41 + 38 * i, 34, 'person:' + person.id, title);
        else {
          line(title, bodyY + 48 + 36 * i, 13);
          line('木鱼 ' + person.hits + ' 下 · 点烛 ' + person.candles + ' 盏 · 送纸 ' + person.papers + ' 张',
            bodyY + 63 + 36 * i, 12);
        }
      });
      const pages = [];
      if (room.page > 0) pages.push(['previous', '上一页']);
      pages.push(['close-list', '收起记录']);
      if ((room.page + 1) * 3 < people.length) pages.push(['more', '下一页']);
      row(bodyY + 157, 34, pages);
    } else {
      if (!qin) {
        button(art.x + 135 * scale, art.y + 157 * scale, 50 * scale, 56 * scale, 'hit', '', { art: true });
        button(art.x + 36 * scale, art.y + 160 * scale, 44 * scale, 98 * scale, 'slip', '', { art: true });
      }
      if (room.subject) {
        line('为 ' + room.subject.name + '（' + room.rules.Prayer.rel[room.subject.relation] + '）' +
          (qin ? '祈愿' : '祈福 · 木鱼 ' + room.subject.hits + ' 下'), bodyY + 50);
        row(bodyY + 65, 39, [
          ['candle', room.lit ? (qin ? '烛火亮着' : '烛火已点亮') : '点一盏烛', { disabled: room.lit }],
          ['edit', '换一位', { disabled: qin && room.busy > 0 }]
        ]);
        if (qin) {
          row(bodyY + 112, 36, Object.entries(room.rules.Prayer.kinds).map(([id, name]) =>
            ['sheet:' + id, name, { active: room.kind === id, disabled: !!room.busy || !room.left?.[id] }]));
          line('素纸不限量 · 纸钱剩 ' + (room.left?.pine ?? '—') + ' 张 · 元宝剩 ' + (room.left?.cloud ?? '—') + ' 件', bodyY + 160, 12);
        } else full(bodyY + 112, 36, 'history', '本机祈福记录');
      } else {
        full(bodyY + 40, 38, 'name', room.draft || '名字或称呼');
        row(bodyY + 84, 37, Object.entries(room.rules.Prayer.rel).map(([key, value]) =>
          ['relation:' + key, value, { active: room.relation === key }]));
        const actions = [['confirm', '确认对象', { disabled: !room.draft.trim() }]];
        if (room.people?.length) actions.push(['people', '选一位已有对象']);
        row(bodyY + 128, 37, actions);
        if (!qin && (room.people?.length || room.people === null)) full(bodyY + 169, 32, 'history', '本机祈福记录');
      }
      if (qin) row(bodyY + 173, 32,
        [['copy', '抄一句《道德经》', { disabled: !!room.busy }], ['history', '本机祈福记录', { disabled: !!room.busy }]]);
    }
  } else if (npc) {
    line(room.person.name, bodyY + 20, 18, '#ffe6b7');
    const visible = room.line.slice(0, room.shown);
    for (let i = 0; i * 23 < visible.length; i++) line(visible.slice(i * 23, (i + 1) * 23).join(''), bodyY + 51 + i * 24, 15);
    line(room.notice, bodyY + 133, 12, '#e5be80');
    full(bodyY + 142, 38, 'next', '继续对话');
  } else if (copy && portrait) {
    copySheet = scriptureLayout(copy, w, portrait, { line, button, cells });
  } else if (copy) {
    line(copy.message, bodyY + 8, 13);
    const cellSize = Math.min(39, (width - 8) / copy.chars.length);
    const left = (w - cellSize * copy.chars.length) / 2;
    copy.chars.forEach((char, i) => cells.push({
      x: left + i * cellSize + 2, y: bodyY + 23, w: cellSize - 4, h: 38,
      char, ink: i < copy.cursor, next: i === copy.cursor
    }));
    line(copy.source, bodyY + 74, 12, '#e5be80');
    if (copy.done) {
      line(copy.receipt, bodyY + 96, 14);
      button(w / 2 - 78, bodyY + 112, 156, 42, 'next', '再抄一句');
    } else {
      const columns = Math.min(7, Math.floor(width / 43));
      const size = Math.min(47, width / columns);
      const start = (w - columns * size) / 2;
      copy.tiles.forEach((tile, i) => {
        if (!tile.used) button(start + (i % columns) * size + 2,
          bodyY + 90 + Math.floor(i / columns) * 46, size - 4, 42, 'tile:' + i, tile.char, { paper: true });
      });
    }
    if (qin) full(exitY - 44, 36, 'prayer', '回到祈愿亭');
  } else if (room.id === 'bell') bellLayout(room, { bodyY, line, full });
  else if (room.id === 'sweep') sweepLayout(room, { bodyY, line, full });
  else if (room.id === 'fishing') fishingLayout(room, { bodyY, line, full, row });
  else if (herb || room.id === 'dan') daoLayout(room, { bodyY, line, full, row, exitY });
  else if (practice) practiceLayout(room, { bodyY, line, full, row });
  else if (room.id === 'trail') trailLayout(room, { bodyY, line, full, row });
  else if (room.id === 'hut' || room.id === 'field') homeLayout(room, { bodyY, line, row, full });
  else meditationLayout(room, { w, width, labels, bodyY, line, row, full, musicState, footer: portrait?.footer });
  return { art, scale, board: stage?.board, buttons, labels, cells, bodyY, copySheet, portrait };
}

function paintScripture(ctx, view, room, { panel, label }) {
  const sheet = view.copySheet;
  panel(ctx, sheet, '#f4ead2', room.done ? '#e9b36a' : '#c9b48a', 4);
  for (const cell of view.cells) {
    const { x, y, w, h } = cell, mx = x + w / 2, my = y + h / 2;
    panel(ctx, cell, '#f4ead2', cell.next ? '#e9b36a' : '#d08a6a88', 1);
    ctx.strokeStyle = '#d08a6a44';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + w, y + h);
    ctx.moveTo(x + w, y); ctx.lineTo(x, y + h);
    ctx.moveTo(mx, y); ctx.lineTo(mx, y + h);
    ctx.moveTo(x, my); ctx.lineTo(x + w, my);
    ctx.stroke();
    label(ctx, cell.char, mx, my, sheet.font, cell.ink ? '#1d1612' : '#d9776077', w - 2, false, 'center', COPY_FONT);
  }
  for (const button of view.buttons) {
    if (!button.copyTile && !button.copyNext) continue;
    ctx.save();
    if (button.faded) ctx.globalAlpha = .25;
    panel(ctx, button, button.copyNext ? '#e9b36a' : '#3a2c22ee', button.copyNext ? '#fff3d6' : '#8a6f52',
      button.copyNext ? 22 : 10);
    label(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2,
      button.copyNext ? 15 : 24, button.copyNext ? '#2b1d16' : '#fff3d6', button.w - 8,
      !!button.copyNext, 'center', button.copyTile ? COPY_FONT : undefined);
    ctx.restore();
  }
}

function paintActivity(ctx, viewport, model, view, images, primitives) {
  const { panel, label, circle, oval } = primitives;
  const room = model.room;
  const { art, scale, cells, labels, portrait } = view;
  if (room.id === 'npc') {
    panel(ctx, { x: 12, y: view.bodyY, w: viewport.w - 24, h: 183 }, '#27352cf5', '#b89b6a', 12);
    for (const item of labels) label(ctx, item.value, item.x, item.y, item.size, item.color, item.width);
    return;
  }
  if (portrait) {
    ctx.fillStyle = ROOM_COLORS[room.id];
    ctx.fillRect(0, 0, viewport.w, viewport.h);
  }
  if (model.roomAssets.ready) {
    const isHome = room.id === 'hut' || room.id === 'field';
    const bg = !isHome && images.get(room.definition.art[0]);
    ctx.save();
    if (view.board) {
      const { x, y, w, h } = view.board;
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
    }
    ctx.translate(art.x, art.y);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = false;
    if (bg) ctx.drawImage(bg, 0, 0, bg.width, bg.height);
    if (room.id === 'muyu') {
      oval(ctx, 58, 238, 28, 8, '#2b1d1648');
      panel(ctx, { x: 46, y: 182, w: 24, h: 54 }, '#8a5a36', '#5a3820', 4);
      panel(ctx, { x: 48, y: 184, w: 20, h: 8 }, '#c4a06a', null, 2);
      ctx.strokeStyle = '#e8d2a0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        ctx.moveTo(54 + i * 1.8, 172 - i);
        ctx.lineTo(55 + i * 1.4, 184);
      }
      ctx.stroke();
      label(ctx, '求签', 58, 246, 14, '#fff3d6', 38);
      const age = room.elapsed - room.lastHit;
      const squash = age < 160 ? (1 - age / 160) : 0;
      const fish = images.get('assets/spr/muyu.png');
      const mallet = images.get('assets/spr/mallet.png');
      if (fish) {
        const fw = fish.width * (1 + .06 * squash);
        const fh = fish.height * (1 - .08 * squash);
        ctx.drawImage(fish, 160 - fw / 2, 213 - fh, fw, fh);
      }
      const angle = age < 65 ? 46 - 36 * (age / 65) ** 2
        : age < 325 ? 10 + 26 * (1 - ((325 - age) / 260) ** 3) : 36 + 2 * Math.sin(room.elapsed / 445);
      if (mallet) {
        ctx.save();
        ctx.translate(202, 198);
        ctx.rotate(angle * Math.PI / 180);
        ctx.scale(-1, 1);
        ctx.drawImage(mallet, -mallet.width * .88, -mallet.height * .9, mallet.width, mallet.height);
        ctx.restore();
      }
      for (let i = 0; i < 3; i++) {
        const t = (age - 65 - i * 90) / 620;
        if (t < 0 || t >= 1) continue;
        ctx.globalAlpha = (1 - t) * (.75 - i * .15);
        oval(ctx, 160, 184, 40 * (1 + t * (.9 + i * .35)), 30 * (1 + t * (.7 + i * .3)), null, '#f3e3c3');
        ctx.globalAlpha = 1;
      }
      if (room.lit) {
        circle(ctx, 198, 151, 13, '#ffbb6a2e');
        ctx.fillStyle = '#d6ae7a';
        ctx.fillRect(195, 154, 6, 13);
        oval(ctx, 198, 150, 4, 7, '#ffd089');
      }
    } else if (room.id === 'qin') {
      ctx.fillStyle = '#664634';
      ctx.beginPath();
      ctx.moveTo(42, 223); ctx.lineTo(277, 223); ctx.lineTo(296, 258); ctx.lineTo(30, 258);
      ctx.closePath(); ctx.fill();
      panel(ctx, { x: 38, y: 239, w: 247, h: 13 }, '#724e39', null, 2);
      if (room.copy) {
        panel(ctx, { x: 119, y: 235, w: 60, h: 17 }, '#e0c7a0', '#bda982', 2);
        ctx.fillStyle = '#9c6949';
        ctx.fillRect(191, 243, 31, 3);
      } else {
        oval(ctx, 160, 238, 38, 14, '#4c352a');
        ctx.fillStyle = '#d6ae7a';
        ctx.fillRect(199, 217, 6, 17);
        if (room.lit) {
          circle(ctx, 202, 216, 12, '#fff1c529');
          oval(ctx, 202, 216, 6, 10, '#ffd089');
        }
        if (room.subject) {
          const t = room.busy ? 1 - room.busy / 2800 : 0;
          const colors = { plain: '#f3e5c6', pine: '#dbb97b', cloud: '#e9ba67' };
          ctx.globalAlpha = 1 - t;
          panel(ctx, { x: 127 + 8 * t, y: 250 - 36 * t, w: 66 - 16 * t, h: 24 }, colors[room.kind], '#a7834f', 3);
          if (!room.busy) label(ctx, room.lit ? '送纸' : '点烛后送纸', 160, 262, 10, '#47331f', 60);
          ctx.globalAlpha = 1;
        }
      }
    } else if (room.id === 'zen' || room.id === 'rain' || room.id === 'jingshi') {
      paintMeditation(ctx, room, images, primitives);
    } else if (room.id === 'bell') paintBell(ctx, room, images, primitives);
    else if (room.id === 'sweep') paintSweep(ctx, room, images, primitives);
    else if (room.id === 'fishing') paintFishing(ctx, room, images, primitives);
    else if (room.id === 'herb' || room.id === 'dan') paintDaoRoom(ctx, room, images, primitives);
    else if (room.id === 'taiji' || room.id === 'star') paintPractice(ctx, room, images, primitives);
    else if (room.id === 'trail') paintTrail(ctx, room, images, primitives, view);
    else if (isHome) paintHome(ctx, room, images, primitives);
    ctx.restore();
    if (room.id === 'fishing') paintFishingOverlay(ctx, viewport, room, view, images, primitives);
  }
  if (portrait) {
    const titleTextWidth = Math.max(room.definition.title.length * 16, (model.musicLabel || '').length * 10);
    const titleW = Math.min(viewport.w - 115, titleTextWidth + 18);
    panel(ctx, { x: 12, y: viewport.top + 49, w: titleW, h: 28 }, '#2b231cd9', null, 7);
    label(ctx, room.definition.title, 21, viewport.top + 56, 15, '#fff3d6', titleW - 17, true, 'left');
    label(ctx, model.musicLabel, 21, viewport.top + 72, 10, '#e9d5b1', titleW - 17, false, 'left');
    if (room.id === 'muyu' && model.roomAssets.ready) {
      panel(ctx, { x: 8, y: view.bodyY - 7, w: viewport.w - 16, h: portrait.footer - view.bodyY + 5 },
        '#271d16ed', '#8a6f52', 10);
    }
  } else {
    label(ctx, room.definition.title, viewport.w / 2, viewport.top + 56, 16, '#f2d3a0', viewport.w - 28, true);
    label(ctx, model.musicLabel, viewport.w / 2, viewport.top + 72, 10, '#e9d5b1', viewport.w - 28);
  }
  if (view.copySheet) paintScripture(ctx, view, room, primitives);
  else {
    for (const cell of cells) {
      panel(ctx, cell, '#f6e5c5', cell.next ? '#d5a362' : '#a57c53', 5);
      label(ctx, cell.char, cell.x + cell.w / 2, cell.y + cell.h / 2, 20, cell.ink ? '#242018' : '#ad6f65', cell.w - 5, cell.ink);
    }
  }
  for (const item of labels) {
    if (item.backing) {
      const w = Math.min(item.width, [...item.value].length * item.size + 18), h = item.size + 9;
      panel(ctx, { x: item.x - w / 2, y: item.y - h / 2, w, h }, '#211b16dd', null, 7);
      label(ctx, item.value, item.x, item.y, item.size, item.color, w - 10);
    } else label(ctx, item.value, item.x, item.y, item.size, item.color, item.width);
  }
}

module.exports = { activityLayout, paintActivity };
