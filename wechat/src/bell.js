'use strict';

const GOLD = [.72, .9];
const SWING_MS = 220;
const REBOUND_MS = 760;
const quality = { 浑厚: 2, 清亮: 1, 轻了: 0, 太急了: 0 };

function position(power) {
  const p = Math.round(power * 10000) / 100;
  return p + '%（' + (power < GOLD[0] ? '偏轻' : power > GOLD[1] ? '过重' : '正好') + '）';
}

class BellRoom {
  constructor(rules, store, play) {
    this.id = 'bell';
    this.rules = rules;
    this.store = store;
    this.play = play;
    this.power = 0;
    this.time = 0;
    this.state = 'idle';
    this.strikes = [];
    this.lastStrike = null;
  }

  press() {
    if (this.state !== 'idle') return;
    this.state = 'charge';
    this.hold = 0;
    if (this.play('bell-ram') === false) this.soundFailed = true;
  }

  release(cancelled) {
    if (this.state !== 'charge') return;
    if (cancelled) {
      this.state = 'idle';
      return;
    }
    this.state = 'swing';
    this.swingAt = this.time;
    this.swingPower = this.power;
  }

  setVisibility(visible) {
    if (!visible) this.release(true);
  }

  strike() {
    const p = this.swingPower;
    const sweet = p >= GOLD[0] && p <= GOLD[1];
    const harsh = p > GOLD[1];
    const q = sweet ? '浑厚' : harsh ? '太急了' : p >= .4 ? '清亮' : '轻了';
    if (this.play('bell-hit', Math.max(.25, p), harsh) === false) this.soundFailed = true;
    this.strikes.push({ p: Math.round(p * 100) / 100, raw: p, q });
    this.lastStrike = { p, sweet, at: this.time, q };
    this.state = 'rebound';
    this.rules.Journal.recordBell();
    this.rules.Tasks.hit('bell', { quiet: true });
    if (this.strikes.length === 3) {
      this.best = [...this.strikes].sort((a, b) => quality[b.q] - quality[a.q] ||
        Math.abs(a.p - .81) - Math.abs(b.p - .81))[0];
      const saved = this.store.get('bell_total', 0);
      this.savedRound = Number.isSafeInteger(saved) && saved >= 0 && this.store.set('bell_total', saved + 3);
      this.total = this.savedRound ? saved + 3 : saved;
      this.result = {
        ok: true,
        why: '三声钟响，余音还在山谷里',
        got: ['最好的一声：「' + this.best.q + '」', '金区 72%–90%',
          '三次落点：' + this.strikes.map(item => position(item.raw)).join('、'),
          this.savedRound ? '累计撞钟 ' + this.total + ' 声' : '本轮累计未能写入'],
        daily: this.rules.Tasks.dailyView()
      };
    }
  }

  update(delta) {
    this.time += delta;
    if (this.state === 'charge') {
      this.hold += delta / 1000;
      this.power = (1 - Math.cos(this.hold * Math.PI / .9)) / 2;
    } else if (this.state === 'idle') this.power = Math.max(0, this.power - delta / 500);
    else if (this.state === 'swing' && this.time - this.swingAt >= SWING_MS) this.strike();
    else if (this.state === 'rebound' && this.time - this.lastStrike.at >= REBOUND_MS) {
      this.state = this.strikes.length === 3 ? 'done' : 'idle';
    }
  }

  act(action) {
    if (action === 'again' && this.state === 'done') {
      this.strikes = [];
      this.best = null;
      this.state = 'idle';
    }
  }
}

function bellLayout(room, { bodyY, line, full }) {
  if (room.best) {
    line('三声钟响，余音还在山谷里', bodyY + 20);
    line('最好的一声：「' + room.best.q + '」', bodyY + 46, 16);
    line('三次落点：' + room.strikes.map(item => position(item.raw)).join('、'), bodyY + 73, 12);
    line(room.savedRound ? '累计撞钟 ' + room.total + ' 声' : '本轮累计未能写入', bodyY + 96, 13);
    if (room.state === 'done') full(bodyY + 127, 43, 'again', '再撞三声');
  } else {
    line('按住撞木蓄力，金色区间松手', bodyY + 21, 15);
    line('金区 72%–90%', bodyY + 47, 13);
    if (room.state === 'charge') line('力度 ' + Math.round(room.power * 100) + '%', bodyY + 73);
    else if (room.strikes.length) {
      const last = room.strikes[room.strikes.length - 1];
      line('第 ' + room.strikes.length + ' 声：「' + last.q + '」 · 落点 ' + position(last.raw), bodyY + 73);
    }
  }
  if (room.soundFailed) line('钟声播放暂不可用', bodyY + 181, 12);
}

function paintBell(ctx, room, images, { label, oval }) {
  const bell = images.get('assets/spr/bell.png'), ram = images.get('assets/spr/ram.png');
  if (!bell || !ram) return;
  const hit = room.lastStrike;
  const age = hit ? room.time - hit.at : Infinity;
  const beta = age < 3500 ? Math.cos(age / 419 * Math.PI) * (2 + hit.p * 7) * Math.exp(-age / 2070) : 0;
  const cy = 52 + bell.height * .55;
  ctx.fillStyle = '#3b2618';
  ctx.fillRect(158.5, 46, 3, 12);
  ctx.save();
  ctx.translate(160, 52);
  ctx.rotate(beta * Math.PI / 180);
  ctx.drawImage(bell, -bell.width / 2, 0);
  ctx.restore();
  const ramAngle = room.state === 'swing'
    ? 34 * room.swingPower + (-4 - 34 * room.swingPower) * ((room.time - room.swingAt) / 220) ** 2
    : room.state === 'charge' ? 34 * room.power : age < 760 ? 10 * hit.p * Math.sin(age / 760 * Math.PI) : 0;
  const bx = 160 - bell.width / 2 - 2, width = ram.width * .7, height = ram.height * .7;
  ctx.save();
  ctx.translate(bx - width / 2, 48);
  ctx.rotate(ramAngle * Math.PI / 180);
  ctx.drawImage(ram, -width / 2, 0, width, height);
  ctx.restore();
  ctx.fillStyle = '#1d231dbf';
  ctx.fillRect(205, 57, 10, 76);
  ctx.fillStyle = '#e9b36aa0';
  ctx.fillRect(207, 60 + 70 * (1 - GOLD[1]), 6, 70 * (GOLD[1] - GOLD[0]));
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(207, 60 + 70 * (1 - room.power), 6, 2);
  if (hit) {
    const waves = hit.sweet ? 6 : Math.max(2, Math.round(2 + hit.p * 3));
    for (let n = 0; n < waves; n++) {
      const elapsed = age - n * 260, max = 90 + hit.p * 90 + (hit.sweet ? 40 : 0);
      const radius = 10 + elapsed / 1000 * 48;
      if (elapsed < 0 || radius >= max) continue;
      ctx.globalAlpha = .72 * (1 - radius / max);
      oval(ctx, 160, cy, radius * 2, radius * 1.2, null, '#fff3d6');
      ctx.globalAlpha = 1;
    }
    if (age < 1700) label(ctx, hit.q, 160, cy - 46 - age / 1700 * 14, 14, hit.sweet ? '#ffd896' : '#fff3d6', 75, true);
  }
}

module.exports = { BellRoom, bellLayout, paintBell };
