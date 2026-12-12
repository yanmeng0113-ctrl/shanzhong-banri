'use strict';

const { tabs } = require('./archive.js');
const { TIERS } = require('./appearance.js');

function archiveLabels(viewport, model, buttons, labels, portraits) {
  const { w, top, bottom } = viewport;
  const { archive: book, archiveReturn, appearance } = model;
  const left = Math.max(12, (w - 480) / 2), width = w - left * 2;
  const start = archiveReturn === 'start';
  const pick = (by, action, name, extra = {}) => buttons.push({
    x: left, y: top + by, w: width, h: 40, action: 'archive:' + action, label: name, ...extra
  });
  const line = (value, y, size = 14, extra = {}) => {
    if (value) labels.push({ value, x: w / 2, y: top + y, size, width, ...extra });
  };
  const picture = (file, x, y, sw, sh) => portraits.push({ file, x, y: top + y, w: sw, h: sh });
  const toggle = value => pick(bottom - top - 62, 'detail', value);
  function pages(total, size) {
    const page = Math.min(book.page, Math.max(0, Math.ceil(total / size) - 1));
    if (page > 0) pick(bottom - top - 110, 'previous', '上一页', { w: 100 });
    if ((page + 1) * size < total) pick(bottom - top - 110, 'next', '下一页', { x: w - left - 100, w: 100 });
    return page * size;
  }
  if (start) return false;
  const groupSize = (width - 5 * 4) / 6;
  Object.entries(tabs).forEach(([key, name], i) => pick(87, 'tab:' + key, name, {
    x: left + i * (groupSize + 4), w: groupSize, h: 34, active: book.tab === key
  }));
  line('山中记 · ' + (book.tab === 'save' ? '本机存档' : tabs[book.tab]), 63, 19);
  if (book.tab === 'save') return false;
  if (book.tab === 'robe') {
    line(book.message || '累计登录 ' + appearance.days + ' 天', 150);
    TIERS.forEach((tier, i) => {
      const locked = tier.days > appearance.days;
      pick(178 + i * 47, tier.id, tier.name + (locked ? ' · 累计登录 ' + tier.days + ' 天解锁' : ''), {
        action: 'robe:' + tier.id, disabled: locked, active: appearance.tier.id === tier.id
      });
    });
    pick(424, '', '更换访客形象', { action: 'open-look' });
  } else if (book.tab === 'fish') {
    if (book.detail) {
      line('山行册', 150, 17);
      book.trailEntries.forEach((value, i) => line(value, 196 + i * 42));
      if (book.trailWon) line('岭影风铃', 335, 17);
      toggle('鱼类图鉴');
    } else {
      if (book.fish) {
        line('鱼类图鉴 · 已收集 ' + book.fish.filter(f => f.known).length + ' / ' + book.fish.length + ' 种', 150, 16);
        book.fish.forEach(({ label, file }, i) => {
          const y = 191 + i * 53;
          picture(file, left + 7, y - 19, 54, 38);
          line(label, y, 14, { x: w / 2 + 28, width: width - 70 });
        });
      } else line('图鉴暂时无法读取', 150, 16);
      toggle('山行册');
    }
  } else if (book.tab === 'task') {
    if (!book.detail) {
      const list = book.daily.tasks.filter(task => task.id && task.name);
      line(book.date + (book.daily.verified ? ' · 今日小事 ' + list.filter(t => t.done).length + '/3' : ' · 记录待确认'), 151);
      list.forEach((task, i) => pick(177 + i * 47, task.id, task.name + (task.done ? ' ✓' : ' · 带我去'),
        { disabled: task.done || !book.daily.verified, action: 'task-guide:' + task.id }));
      const { total, by, unassigned, excess } = book.sit;
      const fmt = book.activities.rules.Sit.fmt;
      line('累计静坐 ' + fmt(total), 345, 16);
      line('禅堂 ' + fmt(by.zen) + ' · 竹林 ' + fmt(by.rain) + ' · 静室 ' + fmt(by.jingshi), 373, 13);
      if (unassigned) line('未分地点的历史记录 ' + fmt(unassigned), 402, 12);
      if (excess) line('分地点记录比累计多 ' + fmt(excess) + '，保留旧记录', 402, 12);
      toggle('今日札记');
    } else {
      const journal = book.journal;
      line('今日札记 · ' + journal.date, 150, 16);
      const fmt = book.activities.rules.Sit.fmt;
      line('静坐 ' + fmt(journal.sitSeconds) + ' · 钓到 ' + journal.fish + ' 条鱼', 184);
      line('撞钟 ' + journal.bell + ' 声', 210);
      line('今日抄句 ' + journal.copiesTotal + ' 句 · 累计 ' +
        (book.copies.verified ? book.copies.total + ' 句' : '暂不可核对') +
        (book.copies.pending ? ' · 部分记录待保存' : ''), 238, 13);
      if (journal.copiesTotal > journal.copies.length || journal.goodsTotal > journal.goods.length) {
        line('最近保留 ' + journal.copies.length + ' 条抄句 · ' + journal.goods.length + ' 份茶与香囊', 264, 12);
      }
      const entries = [...journal.copies.map(c => (c.source === 'qin' ? '祈愿亭' : '抄经堂') + ' · 「' + c.text + '」'),
        ...journal.goods.map(name => '制成「' + name + '」')];
      const count = Math.max(1, Math.floor((bottom - top - 415) / 33));
      const offset = pages(entries.length, count);
      entries.slice(offset, offset + count).forEach((value, i) => line(value, 300 + 33 * i, 13));
      if (!entries.length) line('今日还没有抄句或茶与香囊记录', 300, 13);
      toggle('今日小事');
    }
  } else if (book.tab === 'dao') {
    if (book.detail) {
      line(book.stars.ok ? '已点亮 ' + book.stars.stars.length + ' / 28 宿' : '星图暂时无法读取', 149);
      for (const [i, group] of book.constellations.entries()) {
        const y = 180 + i * 32;
        line(group.dir + group.xiang, y, 13, { x: left + 48, width: 90 });
        group.xiu.forEach((name, j) => line(name, y, 13, {
          x: left + 99 + j * (width - 104) / 7, width: 26, color: group.lit.includes(name) ? '#ffdb9b' : '#9fa79a'
        }));
      }
      line('赠礼图鉴 · ' + book.gifts.length + ' / 15', 320, 15);
      const count = Math.max(1, Math.floor((bottom - top - 460) / 27));
      const offset = pages(book.gifts.length, count);
      book.gifts.slice(offset, offset + count).forEach((value, i) => line(value, 349 + i * 27));
      if (!book.gifts.length) line('尚无赠礼', 349);
      toggle('药材和成品');
    } else {
      line(book.qian ? '今日一句 · ' + book.qian.rank + ' · 「' + book.qian.text + '」' : '今日还未去香炉前取一句', 148, 13);
      if (!book.stock) line('库存暂时无法读取', 184);
      for (const [i, { item, count }] of (book.stock || []).entries()) {
        const x = left + i % 2 * width / 2;
        const y = 188 + Math.floor(i / 2) * 50;
        picture('assets/spr/' + item.tex.slice(4) + '.png', x + 5, y - 16, 34, 32);
        line(item.name + ' × ' + count, y, 14, { x: x + Math.min(width / 4 + 14, 128), width: width / 2 - 45 });
      }
      toggle('星图和赠礼');
    }
  } else if (book.tab === 'slip') {
    const slips = book.slips.book;
    line(book.slips.ok ? '收过 ' + slips.length + ' 张纸签' : '签文册暂时无法读取', 150);
    if (!slips.length && book.slips.ok) line('去云栖小院签筒取一张纸签', 195);
    const size = Math.max(1, Math.floor((bottom - top - 298) / 55));
    const offset = pages(slips.length, size);
    slips.slice(offset, offset + size).forEach((s, i) => {
      const y = 186 + i * 55;
      line(s.text, y, 17, { x: w / 2 - 16, width: width - 75 });
      line(s.rank, y, 15, { x: w - left - 29, width: 53, color: '#f4a984' });
      line(s.date + ' · 《道德经》第 ' + s.ch + ' 章', y + 22, 12);
    });
    line('纸签寄语，仅供放松', bottom - top - 62, 12);
  }
  return true;
}

module.exports = { archiveLabels };
