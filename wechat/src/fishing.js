'use strict';

const { drawAvatarFrame } = require('./avatar-frame.js');

const fishKinds = require('./fixed/fish-data.js');
const pool = fishKinds.flatMap(fish => Array(fish.w).fill(fish));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const tips = '浮漂下沉后 6 秒内点「起竿」，按住或松开让绿框罩住鱼';

function readFishBook(store) {
  const result = store.read('fishbook');
  if (!result.ok) return null;
  if (!result.found) return {};
  const book = result.value;
  if (!book || typeof book !== 'object' || Array.isArray(book) ||
      Object.values(book).some(entry => !entry || !Number.isSafeInteger(entry.n) || entry.n < 0 ||
        !Number.isSafeInteger(entry.max) || entry.max < 0)) return null;
  return book;
}

class FishingRoom {
  constructor(rules, store, play) {
    this.id = 'fishing';
    this.rules = rules;
    this.store = store;
    this.play = play;
    this.time = 0;
    this.catalog = false;
    this.reset();
  }

  reset(note = '') {
    this.state = 'idle';
    this.holding = false;
    this.bob = null;
    this.catch = null;
    this.message = note;
  }

  press() {
    if (this.catalog) return;
    if (this.state === 'reel') this.holding = true;
    else if (this.state === 'bite') this.hook();
    else if (this.state === 'idle') this.cast();
  }

  release() { this.holding = false; }
  setVisibility(visible) { if (!visible) this.release(); }

  cast() {
    if (this.state !== 'idle') return;
    this.state = 'cast';
    this.message = '';
    this.play('fish-ui');
    this.castAt = this.time;
    this.target = { x: 40 + Math.random() * 30, y: 600 + Math.random() * 60 };
    this.bob = { x: 112, y: 618 };
  }

  hook() {
    if (this.state !== 'bite') return;
    this.state = 'reel';
    this.holding = false;
    this.fish = pool[Math.floor(Math.random() * pool.length)];
    this.zone = { y: .32, h: .36, v: 0 };
    this.track = { y: .5, t: .5, v: 0 };
    this.progress = .3;
    this.play('fish-splash');
  }

  land() {
    if (this.state !== 'reel') return;
    this.state = 'unrecorded';
    this.holding = false;
    const fish = this.fish;
    const size = Math.round(fish.min + Math.random() * (fish.max - fish.min));
    this.catch = { fish, size, date: this.rules.Tasks.today(), at: { ...this.bob } };
    this.bob = null;
    this.recordCatch();
  }

  recordCatch() {
    if (this.state !== 'unrecorded' || this.catalog) return;
    const { fish, size, date } = this.catch;
    const book = readFishBook(this.store);
    if (!book) return;
    const prior = book[fish.id] || { n: 0, max: 0 };
    if (!Number.isSafeInteger(prior.n + 1)) return;
    book[fish.id] = { ...prior, n: prior.n + 1, max: Math.max(prior.max, size) };
    if (this.store.set('fishbook', book) !== true) return;

    this.state = 'done';
    const isNew = prior.n === 0;
    this.catch.isNew = isNew;
    this.catch.time = this.time;
    const { Tasks } = this.rules;
    Tasks.trackActivity('fish', 1, date);
    const caughtToday = date === Tasks.today();
    if (caughtToday) Tasks.hit('fish', { quiet: true });
    this.play('fish-catchJingle');
    const species = fishKinds.filter(kind => book[kind.id]?.n > 0).length;
    this.result = {
      ok: true, why: '轻轻把鱼放回池中',
      got: [(isNew ? '鱼类图鉴 +1 · 新记录「' : '又钓到「') + fish.name + '」',
        '体长 ' + size + ' cm', '鱼类图鉴 ' + species + ' / ' + fishKinds.length],
      taskId: caughtToday ? 'fish' : null, daily: caughtToday ? Tasks.dailyView() : null
    };
  }

  miss(text) {
    this.play('fish-miss');
    this.reset(text);
    this.result = {
      ok: false, why: text, got: [], taskId: 'fish',
      daily: this.rules.Tasks.dailyView(), extra: '歇一歇，再试一竿。' + tips + '。'
    };
  }

  update(ms) {
    if (this.catalog) return;
    this.time += ms;
    if (this.state === 'cast') {
      const phase = Math.min(1, (this.time - this.castAt) / 600);
      this.bob.x = 112 + (this.target.x - 112) * Math.sin(phase * Math.PI / 2);
      this.bob.y = 618 + (this.target.y - 618) * (phase < .5 ? -Math.sin(phase * Math.PI) * .6 : phase);
      if (phase === 1) {
        this.play('fish-splash');
        this.state = 'wait';
        this.biteAt = this.time + 1500 + Math.random() * 3000;
        this.splashAt = this.time;
      }
    } else if (this.state === 'wait' && this.time >= this.biteAt) {
      this.state = 'bite';
      this.biteAt = this.time;
      this.play('fish-bite');
    } else if (this.state === 'bite' && this.time - this.biteAt >= 6000) {
      this.miss('这次没赶上起竿，鱼儿游走了');
    } else if (this.state === 'reel') this.reel(ms / 1000);
  }

  reel(dt) {
    const z = this.zone, p = this.track;
    z.v = (z.v + (this.holding ? 1.25 : -1.02) * dt) * .92;
    z.y = clamp(z.y + z.v * dt * 2, 0, 1 - z.h);
    if (z.y === 0 || z.y === 1 - z.h) z.v *= -.3;
    if (Math.random() < dt * (.8 + this.fish.rare * .5) * .8) p.t = Math.random();
    p.v = (p.v + (p.t - p.y) * dt * (2 + this.fish.rare) * .75) * .95;
    p.y = clamp(p.y + p.v * dt, .02, .98);
    const inside = p.y >= z.y && p.y <= z.y + z.h;
    this.progress = clamp(this.progress + dt * (inside ? .28 : -.15) / (1 + (this.fish.rare - 1) * .25), 0, 1);
    if (inside && Math.random() < dt * 8) this.play('fish-reel');
    this.bob.x += Math.sin(this.time / 120) * .2;
    if (this.progress === 1) this.land();
    else if (this.progress === 0) this.miss('鱼儿游出了绿框，轻轻游走了');
  }

  act(action) {
    if (action === 'cast') this.cast();
    else if (action === 'hook') this.hook();
    else if (action === 'again' && this.state === 'done') this.reset();
    else if (action === 'record') this.recordCatch();
    else if (action === 'book' && ['idle', 'unrecorded', 'done'].includes(this.state)) {
      this.catalog = true;
      this.book = readFishBook(this.store);
    } else if (action === 'lake') this.catalog = false;
  }
}

function fishingLayout(room, { bodyY, line, full, row }) {
  if (room.catalog) {
    full(bodyY + 123, 42, 'lake', '返回池塘');
    return;
  }
  if (room.state === 'idle') {
    line(room.message || tips, bodyY + 26);
    row(bodyY + 60, 43, [['cast', '抛竿'], ['book', '鱼类图鉴']]);
  } else if (room.state === 'bite') {
    line('浮漂下沉了！马上起竿', bodyY + 24, 16);
    full(bodyY + 58, 43, 'hook', '起竿！');
  } else if (room.state === 'reel') {
    line('按住屏幕让绿框上浮，松开下沉', bodyY + 20);
  } else if (room.state === 'unrecorded') {
    const { fish, size } = room.catch;
    line('图鉴暂时无法保存', bodyY + 20, 16);
    line(fish.name + ' · ' + size + ' cm', bodyY + 50);
    line('可在这里重试，离开活动会放走这条鱼。', bodyY + 74, 12);
    row(bodyY + 97, 43, [['record', '重试记录这条鱼'], ['book', '鱼类图鉴']]);
  } else if (room.state === 'done') {
    const caught = room.catch;
    line('轻轻把鱼放回池中', bodyY + 20, 16);
    line((caught.isNew ? '新图鉴 · ' : '') + caught.fish.name + ' · ' + caught.size + ' cm', bodyY + 50);
    row(bodyY + 97, 43, [['again', '再钓一竿'], ['book', '鱼类图鉴']]);
  } else {
    line(room.state === 'wait' && room.time >= room.biteAt - 800
      ? '浮漂轻轻晃了，留意下沉再起竿' : '静静等待……', bodyY + 24, 16);
  }
}

function paintFishing(ctx, room, images, { oval, label }) {
  oval(ctx, 128, 645, 18, 6, '#2b1d1648');
  const hero = images.actor('walk');
  const frame = room.state === 'cast' ? 11 : 10;
  drawAvatarFrame(ctx, hero, 'walk', frame, 104, 601);
  if (room.bob) {
    const x = room.bob.x, y = room.bob.y + (room.state === 'bite' ? Math.abs(Math.sin((room.time - room.biteAt) / 104)) * 3 : 0);
    ctx.strokeStyle = '#f3ecdfcc';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(112, 618);
    const mx = (112 + x) / 2, my = Math.max(618, y) + 6;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10, m = 1 - t;
      ctx.lineTo(m * m * 112 + 2 * m * t * mx + t * t * x, m * m * 618 + 2 * m * t * my + t * t * y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#6b462d';
    ctx.beginPath(); ctx.moveTo(122, 632); ctx.lineTo(112, 618); ctx.stroke();
    ctx.fillStyle = '#f3ecdf'; ctx.fillRect(x - 1.5, y - 2, 3, 4);
    ctx.fillStyle = '#d0573c'; ctx.fillRect(x - 1.5, y - 2, 3, 2);
    const since = room.time - (room.state === 'bite' ? room.biteAt : room.splashAt);
    if (since >= 0 && since < 900) oval(ctx, x, y + 1, 4 + 12 * since / 900, 2 + 4 * since / 900, null, '#d8ececa8');
    if (room.state === 'bite' && since < 900) label(ctx, '!', x, y - 15, 14, '#ffd896', 13, true);
  }
  if (room.state === 'done' && room.catch) {
    const c = room.catch, age = (room.time - c.time) / 1740;
    if (age < 1) {
      const fish = images.get('assets/fish/fish_' + c.fish.id + '.png');
      if (fish) {
        ctx.drawImage(fish, c.at.x - fish.width * .4, c.at.y - Math.sin(age * Math.PI) * 26 - fish.height * .4,
          fish.width * .8, fish.height * .8);
      }
    }
  }
}

function paintFishingOverlay(ctx, viewport, room, view, images, { label, panel }) {
  const { w, h, top, bottom } = viewport;
  if (room.catalog) {
    ctx.fillStyle = '#202a21e8'; ctx.fillRect(0, top + 77, w, bottom - top - 103);
    const seen = fishKinds.filter(fish => room.book?.[fish.id]?.n).length;
    label(ctx, room.book ? '已收集 ' + seen + ' / ' + fishKinds.length + ' 种' : '图鉴暂时无法读取', w / 2, top + 108, 16);
    if (!room.book) return;
    fishKinds.forEach((fish, i) => {
      const stat = room.book?.[fish.id];
      const y = top + 147 + i * 44;
      const image = images.get('assets/fish/fish_' + fish.id + (stat?.n ? '' : '_sil') + '.png');
      if (image && image.width && image.height) {
        const scale = Math.min(1.25, 50 / image.width, 34 / image.height);
        ctx.drawImage(image, 22, y - image.height * scale / 2, image.width * scale, image.height * scale);
      }
      label(ctx, stat?.n ? fish.name + ' · ' + stat.n + ' 条 · 最大 ' + stat.max + ' cm' : '未解锁',
        w * .55, y, 14, '#fff0d1', w * .65);
    });
    return;
  }
  if (room.state !== 'reel') return;
  const z = room.zone, p = room.track, inside = p.y >= z.y && p.y <= z.y + z.h;
  const height = Math.min(280, Math.max(110, h * .4), Math.max(110, h - 160));
  const heroX = view.art.x + 128 * view.scale, heroY = view.art.y + 646 * view.scale;
  const radius = Math.min(70, 24 * view.scale);
  let x = heroX + radius + 12;
  if (x + 54 > w - 10) x = heroX - radius - 66;
  x = clamp(x, 10, w - 64);
  const y = clamp(heroY - height / 2, top + 82, bottom - height - 50);
  panel(ctx, { x, y, w: 34, h: height }, '#1d231dcc', '#8a6f52', 10);
  ctx.fillStyle = inside ? '#9fdcaacc' : '#7fb38a77';
  ctx.fillRect(x + 3, y + height * (1 - z.y - z.h), 28, height * z.h);
  ctx.fillStyle = '#e9b440';
  ctx.fillRect(x + 11, y + height * (1 - p.y) - 5, 12, 10);
  panel(ctx, { x: x + 40, y, w: 8, h: height }, '#1d231dcc', '#8a6f52', 4);
  ctx.fillStyle = '#e9b36a';
  ctx.fillRect(x + 41, y + height * (1 - room.progress), 6, height * room.progress);
  label(ctx, '拉力 · 绿框罩住鱼', x + 24, y - 12, 12, '#fff3d6', 124);
}

module.exports = { FishingRoom, readFishBook, fishingLayout, paintFishing, paintFishingOverlay };
