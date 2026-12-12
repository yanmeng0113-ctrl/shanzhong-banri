'use strict';

const colors = {
  fish: '#739d96', copy: '#e9dfbf', star: '#6f7da2', sweep: '#d8aa55', slip: '#f7eedb',
  tea_mint: '#98b880', tea_ju: '#dcc875', tea_jyh: '#bec780', sachet_ai: '#c78d80',
  sachet_mix: '#b38cad', trail_bell: '#8aa070'
};
const symbols = { fish: '鱼', copy: '卷', star: '★', sweep: '叶', slip: '签', tea_mint: '茶', tea_ju: '茶',
  tea_jyh: '茶', sachet_ai: '囊', sachet_mix: '囊', trail_bell: '铃' };

function homeLayout(room, { bodyY, line, row, full }) {
  const hut = room.id === 'hut';
  if (room.failure) {
    line(hut ? '小屋存档暂时无法读取' : '田的存档暂时无法读取', bodyY + 15);
    return;
  }
  if (!hut && !room.recovery.ok) {
    line(room.recovery.reason, bodyY + 15);
    full(bodyY + 45, 42, 'retry', '重试保存');
    return;
  }
  if (room.intro) {
    line(hut ? '山路走了几日，这里留给你慢慢布置。' : '这片小田留给你，慢慢种下喜欢的草。', bodyY + 15);
    line(room.message, bodyY + 36);
    row(bodyY + 54, 43, [['welcome', hut ? '进去看看' : '开始种植'], ['skip', '跳过']]);
    return;
  }
  if (hut) {
    const available = room.available;
    line(room.selected ? '已选「' + room.rules.items[room.selected] + '」 · 点格摆放或拖动' :
      available.length ? '选一件纪念，再点格子摆放' : '还没有纪念摆件，完成抄写等活动后再来看看。', bodyY + 16);
    line(room.message, bodyY + 37);
    const choices = available.slice(room.page * 2, room.page * 2 + 2).map(id => {
      const stock = room.rules.freeGoods(id);
      const good = id.startsWith('tea_') || id.startsWith('sachet_');
      return ['item:' + id, room.rules.items[id] + (good ? ' · 可用' + (stock ?? '—') : ''),
        { active: room.selected === id }];
    });
    if (choices.length) row(bodyY + 52, 43, choices);
    const actions = [];
    if (room.selected && room.placements[room.selected]) actions.push(['remove', '收回']);
    if (room.pages > 1) actions.push(['next', '换一组 ' + (room.page + 1) + '/' + room.pages]);
    if (actions.length) row(bodyY + 101, 42, actions);
  } else {
    const ready = room.plots.filter(p => room.Dao.plotStage(p) === 'ready').length;
    line('今天 ' + room.date + ' · 先选草再点空地', bodyY + 12);
    line(ready ? ready + ' 块地可以收了' : '种下后到明天北京时间 0:00 可收', bodyY + 34);
    line(room.message, bodyY + 57);
    row(bodyY + 76, 40, Object.entries(room.Dao.HERBS).map(([id, h]) => ['seed:' + id, h.name, { active: room.selected === id }]));
    full(bodyY + 123, 41, 'water', '浇水');
  }
}

function paintHome(ctx, room, images, { panel, label }) {
  const box = (x, y, w, h, fill, line, radius = 0) => panel(ctx, { x, y, w, h }, fill, line, radius);
  if (room.id === 'hut') {
    ctx.fillStyle = '#e6d5b5'; ctx.fillRect(0, 0, 320, 300);
    box(8, 8, 304, 284, '#e6d5b5', '#886446');
    box(11, 11, 298, 80, '#f3e9d4', null);
    box(22, 18, 65, 63, '#9c7451', null);
    box(27, 23, 55, 53, '#cbe1d8', null);
    box(53, 23, 3, 53, '#9c7451', null);
    box(27, 48, 55, 3, '#9c7451', null);
    box(16, 104, 288, 180, '#c2a47e', null);
    ctx.strokeStyle = '#a78b6d88';
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      ctx.moveTo(16 + 18 * i, 104); ctx.lineTo(16 + 18 * i, 284);
    }
    for (let i = 0; i <= 10; i++) {
      ctx.moveTo(16, 104 + 18 * i); ctx.lineTo(304, 104 + 18 * i);
    }
    ctx.stroke();
    for (const [id, spot] of Object.entries(room.placements)) {
      const x = 25 + spot.x * 18, y = 113 + spot.y * 18;
      box(x - 6, y - 6, 12, 12, colors[id], id === room.selected ? '#40332a' : '#846e52', 3);
      label(ctx, symbols[id], x, y, 9, '#443d32', 12);
    }
  } else {
    ctx.fillStyle = '#b7c99a'; ctx.fillRect(0, 0, 320, 300);
    box(8, 46, 304, 205, '#d9c9a3', null, 18);
    box(12, 16, 296, 28, '#8ca779', null, 12);
    label(ctx, '山间的一小块田', 160, 30, 12, '#344c32', 180);
    room.Field.beds.forEach(([x0, y0, x1, y1], i) => {
      const p = room.plots[i], stage = room.Dao.plotStage(p);
      box(x0, y0, x1 - x0, y1 - y0, p?.water ? '#79503b' : '#986b4d', null, 7);
      for (let j = 1; j < 4; j++) box(x0 + 6, y0 + j * 10, x1 - x0 - 12, 1, '#c49b73cc', null);
      const x = (x0 + x1) / 2;
      if (!p) {
        label(ctx, '空地', x, (y0 + y1) / 2, 10, '#f3e3c3', 130);
        return;
      }
      const herb = room.Dao.HERBS[p.herb];
      const tex = images.get('assets/spr/' + (stage === 'ready' ? herb.tex.slice(4) : 'h_young') + '.png');
      if (tex) {
        for (let col = 0; col < 3; col++) {
          for (let row = 0; row < 2; row++) ctx.drawImage(tex, x0 + 10 + 22 * col, y0 + 8 + 19 * row, 15, 15);
        }
      }
      label(ctx, herb.name + (stage === 'ready' ? ' · 可收' : p.water ? ' · 已浇水' : ' · 生长中'),
        x, y0 - 9, 9, '#3b392a', 90);
    });
  }
}

module.exports = { homeLayout, paintHome };
