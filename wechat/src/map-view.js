'use strict';

const { maps, homeAccess } = require('./fixed/maps.js');
const { overview, places } = require('./fixed/meta.js');

const LINE = '#8a6f52';
const TEXT = '#fff3d6';
const GOLD = '#ffd896';
const MUTED = '#c9bda2';
const activityHeight = 36, activityGap = 4;

function activities(place) {
  return maps[place].hotspots.filter(h => h.game || h.qian || h.wild || h.slips);
}

function activityButton(model, place, hot, short) {
  const remaining = homeAccess.remaining(hot.id, model.loginDays);
  const state = model.mapView.marks;
  const done = state && (hot.wild ? state.wild || state.done.wild : hot.qian ? state.qian || state.done.qian :
    hot.slips ? state.slip : hot.id === 'pond' ? state.done.fish : hot.id === 'qin' ? state.done.qin || state.done.qin_free : state.done[hot.game]);
  const name = short ? hot.label.split(' · ').pop() : hot.label;
  return {
    action: 'destination:' + place + ':' + hot.id,
    label: name + (remaining ? ' · 再登录 ' + remaining + ' 天' : done ? ' ✓' : ''),
    disabled: remaining > 0,
    mapButton: true
  };
}

function wrap(items, left, top, width, height, font, gap = 4) {
  let x = left, y = top;
  const buttons = items.map(item => {
    const w = Math.min(width, Math.max(42, [...item.label].length * font + 20));
    if (x > left && x + w > left + width) {
      x = left;
      y += height + gap;
    }
    const button = { ...item, x, y, w, h: height, font };
    x += w + gap;
    return button;
  });
  return { buttons, end: top === y && !items.length ? top : y + height };
}

function homeButtons(model, x, width) {
  const home = activities('home').filter(h => h.id === 'hut' || h.id === 'field');
  const gap = 4, w = (width - gap) / 2;
  const compact = w < 152;
  const h = compact ? 37 : 31;
  const buttons = home.map((hot, i) => {
    const item = { ...activityButton(model, 'home', hot, false), x: x + i * (w + gap), y: 0, w, h, font: 11 };
    if (!compact) return item;
    const subLabel = item.disabled ? item.label.slice(hot.label.length + 3) : '已解锁';
    return { ...item, label: hot.label, subLabel };
  });
  return { buttons, end: h };
}

function layoutMap(viewport, model, box) {
  const { w, top, bottom } = viewport;
  const width = Math.min(600, w - 16), left = (w - width) / 2, panelEnd = bottom - 30;
  const panel = box(left, top, width, panelEnd - top);
  const x = left + 12, inner = width - 24, right = x + inner;
  const { selected, openedScene, selectedHere: here, selectedVisited } = model.mapView;
  const place = overview.nodes.find(item => item.id === selected);
  const status = place.title + (here ? ' · 你在这里' : selectedVisited ? ' · 已到访' : ' · 还没去过');
  const currentTask = model.mapView.daily?.tasks?.find(item => !item.done);
  const daily = maps[openedScene].name + (currentTask ? ' · 今日想做：' + currentTask.name : '');
  const buttons = [
    box(right - 142, top + 8, 48, 32, 'mute', model.muted ? '开声音' : '静音'),
    box(right - 90, top + 8, 42, 32, 'leave', '离开'),
    box(right - 44, top + 8, 44, 32, 'close-map', '返回')
  ].map(b => ({ ...b, mapButton: true }));
  const entries = activities(selected).map(hot => activityButton(model, selected, hot, false));
  const futurePills = model.mapView.future ? homeButtons(model, x, inner) : null;
  const futureHeight = futurePills ? 38 + futurePills.end : 33;
  const pillsTop = top + 96;
  const pills = wrap(entries, x, pillsTop, inner, activityHeight, 12, activityGap);
  const zoomGap = 18, zoomHeight = 36, directoryMinimum = 76;
  const minimumMapSpace = model.mapView.directory ? 78 + directoryMinimum : 120;
  const mapBottomSpace = futureHeight + 43;
  const pillBudget = Math.max(activityHeight, panelEnd - pillsTop - zoomGap - zoomHeight - mapBottomSpace - minimumMapSpace);
  const activityStep = activityHeight + activityGap;
  const wholeRows = Math.floor((pillBudget + activityGap) / activityStep);
  const pillHeight = Math.min(pills.end - pillsTop, wholeRows * activityStep - activityGap);
  const activityMax = pills.end - pillsTop - pillHeight;
  const activityArea = activityMax ? box(x, pillsTop, inner, pillHeight) : null;
  const activityScroll = Math.max(0, Math.min(model.mapView.activityScroll || 0, activityMax));
  const activityButtons = activityArea ? pills.buttons.map(button => ({
    ...button, y: button.y - activityScroll, mapActivity: true
  })).filter(button => button.y + button.h >= pillsTop && button.y <= pillsTop + pillHeight) : [];
  buttons.push(...(activityArea ? activityButtons.filter(button =>
    button.y >= pillsTop && button.y + button.h <= pillsTop + pillHeight) : pills.buttons));
  if (!here) buttons.push({ ...box(right - 67, top + 62, 67, 30, 'map-go:' + selected, '带我去'), mapButton: true, active: true });
  const zoomY = pillsTop + pillHeight + zoomGap;
  const zoom = [
    box(right - 126, zoomY, 34, 30, 'zoom-out', '−'),
    box(right - 88, zoomY, 34, 30, 'zoom-in', '＋'),
    box(right - 50, zoomY, 50, 30, 'zoom-reset', '还原')
  ];
  if (!model.room) zoom.unshift(box(x, zoomY, 56, 30, 'open-archive', '存档'));
  buttons.push(...zoom.map(b => ({ ...b, mapButton: true })));

  const mapTop = zoomY + zoomHeight;
  const remaining = Math.max(56, panelEnd - mapTop - mapBottomSpace);
  const mapHeight = model.mapView.directory
    ? Math.max(55, Math.min(300, Math.floor(remaining * .59), remaining - directoryMinimum)) : remaining;
  const area = box(x, mapTop, inner, mapHeight);
  const futureY = mapTop + mapHeight + 5;
  buttons.push({ ...box(x, futureY, inner, 28, 'map-future', '以后可去 · 家园与田'), mapButton: true });
  if (futurePills) buttons.push(...futurePills.buttons.map(button => ({ ...button, y: futureY + 29 })));
  const toggleY = mapTop + mapHeight + futureHeight;
  buttons.push({ ...box(x, toggleY, 116, 32, 'map-directory', model.mapView.directory ? '收起全部地点' : '展开全部地点'), mapButton: true });
  let directoryArea = null, directoryMax = 0, cards = [];
  if (model.mapView.directory) {
    const listY = toggleY + 38;
    directoryArea = box(x, listY, inner, Math.max(0, panelEnd - listY - 4));
    let y = 0;
    const catalog = places.map(item => {
      const here = openedScene === item.id;
      const hasGo = !here;
      const pills = wrap(activities(item.id).map(hot => activityButton(model, item.id, hot, true)),
        x + 8, y + 32, inner - (hasGo ? 90 : 16), 32, 12);
      const card = { ...item, y, here, h: Math.max(pills.end, hasGo ? y + 63 : y + 32) - y + 25, buttons: pills.buttons };
      if (hasGo) card.buttons.push({ ...box(right - 74, y + 31, 65, 32, 'map-go:' + item.id, '带我去'), mapButton: true, active: true });
      y += card.h + 10;
      return card;
    });
    directoryMax = Math.max(0, y - 10 - directoryArea.h);
    const offset = listY - Math.max(0, Math.min(model.mapView.scroll, directoryMax));
    cards = catalog.map(card => ({ ...card, y: card.y + offset }));
    for (const card of catalog) {
      for (const button of card.buttons) {
        const y = button.y + offset;
        if (y >= listY && y + button.h <= listY + directoryArea.h) buttons.push({ ...button, y });
      }
    }
  }
  return { panel, area, buttons, activityArea, activityButtons, activityMax, activityStep,
    directoryArea, directoryMax, cards, status, daily, zoomY, left: x, inner };
}

function paintMapLayout(ctx, view, paintOverview, { panel, label, box, paintButton }) {
  const { area, status, daily, zoomY, left, inner, directoryArea, activityArea, activityButtons } = view;
  const y = view.panel.y;
  panel(ctx, view.panel, '#2d271eea', LINE, 13);
  label(ctx, '山中地图', left, y + 23, 16, GOLD, 120, true, 'left');
  label(ctx, daily, left, y + 50, 12, MUTED, inner, false, 'left');
  label(ctx, status, left, y + 76, 13, TEXT, inner - 72, true, 'left');
  if (activityArea) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(activityArea.x - 1, activityArea.y - 1, activityArea.w + 2, activityArea.h + 2);
    ctx.clip();
    activityButtons.forEach(paintButton);
    ctx.restore();
  }
  label(ctx, activityArea ? '滑动查看更多活动 · 地图可拖动缩放' : '拖动地图 · 双指缩放',
    left, zoomY - 8, 12, MUTED, inner, false, 'left');
  panel(ctx, area, '#253228', LINE, 9);
  paintOverview(area);
  if (!directoryArea || directoryArea.h < 1) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(directoryArea.x, directoryArea.y, directoryArea.w, directoryArea.h);
  ctx.clip();
  for (const card of view.cards) {
    if (card.y + card.h < directoryArea.y || card.y >= directoryArea.y + directoryArea.h) continue;
    panel(ctx, box(left, card.y, inner, card.h), card.here ? '#3a2c22' : '#392d22be', card.here ? '#e9b36a' : '#8a6f528f', 9);
    label(ctx, card.name + '  ' + card.sub, left + 9, card.y + 16, 13, TEXT, inner - (card.here ? 78 : 18), true, 'left');
    if (card.here) {
      const tag = box(left + inner - 63, card.y + 7, 54, 18);
      panel(ctx, tag, '#e9b36a', null, 6);
      label(ctx, '你在这里', tag.x + tag.w / 2, card.y + 16, 11, '#2b1d16', tag.w - 8);
    }
    label(ctx, '怎么走：' + card.route, left + 9, card.y + card.h - 11, 12, MUTED, inner - 18, false, 'left');
  }
  ctx.restore();
}

module.exports = { layoutMap, paintMapLayout };
