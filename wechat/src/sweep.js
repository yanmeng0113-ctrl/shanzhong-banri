'use strict';

const daily = require('./fixed/daily-paper-data.js');

const AREA = { x: 130, y: 388, w: 180, h: 120 };
const PILE = { x: 300, y: 500, r: 16 };
const COUNT = 16;
const LEAVES = ['ginkgo', 'ginkgo', 'ginkgo', 'brown'];
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function generateLeaf(index) {
  let x, y;
  do {
    x = AREA.x + Math.random() * AREA.w;
    y = AREA.y + Math.random() * AREA.h;
  } while (distance({ x, y }, PILE) < 40);
  return {
    image: 'assets/spr/leaf_' + LEAVES[index % LEAVES.length] + '.png',
    x, y, tx: x, ty: y, startY: y - 90 - Math.random() * 90,
    angle: Math.random() * 360, alpha: 0, vx: 0, vy: 0, spin: 0,
    scaleY: 1, ease: 1.4 + Math.random() * 1.4, delay: index * .12 + Math.random() * .3,
    phase: Math.random() * 6.28, falling: true, got: false
  };
}

class SweepRoom {
  constructor(rules, store, play) {
    this.id = 'sweep';
    this.rules = rules;
    this.store = store;
    this.play = play;
    this.reset();
  }

  reset() {
    this.head = { x: 240, y: 470 };
    this.angle = 0;
    this.lastTime = 0;
    this.started = null;
    this.swish = 0;
    this.leaves = Array.from({ length: COUNT }, (_, i) => generateLeaf(i));
    this.got = 0;
    this.done = false;
    this.dragging = false;
    this.aim = null;
    this.showGuide = !this.store.get('sweep_guide_seen', false);
    if (this.showGuide) this.store.set('sweep_guide_seen', true);
    this.message = '';
  }

  startDrag(point) {
    if (this.done) return;
    this.dragging = true;
    this.aim = point;
    this.head = { x: clamp(point.x, 100, 340), y: clamp(point.y, 370, 530) };
  }

  drag(point) {
    if (this.dragging) this.aim = point;
  }

  cancelDrag() {
    this.dragging = false;
    this.aim = null;
  }

  gesture() { this.dragging = false; }
  setVisibility(active) { if (!active) this.cancelDrag(); }

  settle(leaf, dt) {
    const k = Math.max(0, (this.lastTime / 1000 - leaf.delay) / leaf.ease);
    if (!k) return;
    leaf.alpha = Math.min(1, k * 4);
    if (k >= 1) {
      leaf.falling = false;
      leaf.x = leaf.tx;
      leaf.y = leaf.ty;
      leaf.scaleY = 1;
    } else {
      leaf.y = leaf.startY + (leaf.ty - leaf.startY) * k;
      leaf.x = leaf.tx + Math.sin(k * 9 + leaf.phase) * 10 * (1 - k);
      leaf.angle += Math.cos(k * 9 + leaf.phase) * 220 * dt;
      leaf.scaleY = .55 + .45 * Math.abs(Math.cos(k * 7 + leaf.phase));
    }
  }

  collect(leaf) {
    leaf.got = true;
    this.got++;
    this.play('rustle');
    leaf.x = PILE.x + (Math.random() - .5) * 14;
    leaf.y = PILE.y - 2 - Math.min(6, this.got * .4) + (Math.random() - .5) * 4;
    leaf.scaleY = .8;
    if (this.got === COUNT) this.finish();
  }

  finish() {
    this.done = true;
    const now = this.lastTime, seconds = Math.max(1, Math.round((now - (this.started ?? now)) / 1000));
    const best = this.store.get('sweep_best', 0), prior = this.store.get('sweep_clean', 0);
    const freshBest = !best || seconds < best;
    const patch = { sweep_clean: prior + 1 };
    if (freshBest) patch.sweep_best = seconds;
    const saved = Number.isSafeInteger(prior) && prior >= 0 && Number.isSafeInteger(prior + 1) &&
      this.store.setMany(patch);
    if (saved) this.rules.Tasks.hit('sweep', { quiet: true });
    this.play('chime');
    let hash = 2166136261;
    for (const c of 'sw-' + this.store.localDate()) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    const verse = daily.lines[(hash >>> 0) % daily.lines.length];
    this.message = saved ? '庭院清净 +1（累计 ' + patch.sweep_clean + '）' : '本轮清扫未能保存';
    this.timing = '用时 ' + seconds + ' 秒' + (freshBest && saved ? '（最快一次）' : '');
    this.verse = '「' + verse.text + '」（只当寄语）';
    this.result = {
      ok: true, why: '落叶扫净了',
      got: [this.message, this.timing, '寄语：' + this.verse],
      daily: this.rules.Tasks.dailyView()
    };
  }

  update(ms) {
    if (this.done) return;
    this.lastTime += ms;
    const dt = Math.max(.001, ms / 1000);
    const h = this.head, old = { ...h };
    if (this.aim) {
      h.x = clamp(h.x + (this.aim.x - h.x) * Math.min(1, dt * 14), 100, 340);
      h.y = clamp(h.y + (this.aim.y - h.y) * Math.min(1, dt * 14), 370, 530);
    }
    const vx = (h.x - old.x) / dt, vy = (h.y - old.y) / dt;
    const speed = Math.hypot(vx, vy);
    this.angle = clamp(vx * .08, -25, 25);
    if (speed > 30) {
      if (this.started === null) this.started = this.lastTime;
      this.swish -= ms;
      if (this.swish <= 0) { this.play('sweep'); this.swish = 170; }
    }
    for (const leaf of this.leaves) {
      if (leaf.falling) this.settle(leaf, dt);
      if (leaf.got || leaf.falling) continue;
      if (distance(leaf, h) < 32 && speed > 6) {
        const ux = vx / speed, uy = vy / speed;
        const ahead = (leaf.x - h.x) * ux + (leaf.y - h.y) * uy;
        if (ahead < 6) { leaf.x += ux * (6 - ahead); leaf.y += uy * (6 - ahead); }
        const c = Math.min(1, 170 / speed) * 1.05;
        leaf.vx = vx * c; leaf.vy = vy * c;
        leaf.spin = (Math.random() - .5) * 600;
        if (leaf.rustle === undefined || this.lastTime - leaf.rustle > 300) {
          this.play('rustle');
          leaf.rustle = this.lastTime;
        }
      }
      leaf.x = clamp(leaf.x + leaf.vx * dt, 100, 340);
      leaf.y = clamp(leaf.y + leaf.vy * dt, 370, 530);
      const decay = .04 ** dt;
      leaf.vx *= decay; leaf.vy *= decay;
      leaf.angle += leaf.spin * dt;
      leaf.spin *= .05 ** dt;
      if (distance(leaf, PILE) < PILE.r + 12) this.collect(leaf);
    }
  }

  act(action) { if (action === 'again' && this.done) this.reset(); }
}

function sweepLayout(room, { bodyY, line, full }) {
  if (room.done) {
    line('落叶扫净了', bodyY + 21, 18);
    line(room.message, bodyY + 50);
    line(room.timing, bodyY + 76);
    line(room.verse, bodyY + 101);
    full(bodyY + 122, 41, 'again', '再扫一次');
  } else {
    line('还剩 ' + (COUNT - room.got) + ' 片落叶', bodyY + 32, 16);
    if (room.showGuide) line('按住扫帚拖过落叶，归拢到右下角圆圈', bodyY + 61);
  }
}

function paintSweep(ctx, room, images, { oval }) {
  oval(ctx, PILE.x, PILE.y, PILE.r * 2 + 6, PILE.r * 1.2 + 4, '#2b1d162e', '#8a6f52');
  for (const leaf of room.leaves) {
    if (!leaf.alpha) continue;
    const art = images.get(leaf.image);
    if (!art) continue;
    ctx.save();
    ctx.translate(leaf.x, leaf.y);
    ctx.rotate(leaf.angle * Math.PI / 180);
    ctx.scale(1, leaf.scaleY);
    ctx.globalAlpha = leaf.alpha;
    ctx.drawImage(art, -art.width / 2, -art.height / 2);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  const broom = images.get('assets/spr/broom.png');
  if (broom) {
    ctx.save();
    ctx.translate(room.head.x, room.head.y);
    ctx.rotate(room.angle * Math.PI / 180);
    ctx.drawImage(broom, -broom.width / 2, -broom.height * .92);
    ctx.restore();
  }
}

module.exports = { SweepRoom, sweepLayout, paintSweep };
