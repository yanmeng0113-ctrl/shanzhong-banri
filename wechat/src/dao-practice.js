'use strict';

const { drawAvatarFrame } = require('./avatar-frame.js');

const { moves, sequence, beat, window: inputWindow } = require('./fixed/exercise-data.js');
const xiu = require('./fixed/star-data.js');
const starLayout = require('./fixed/star-layout.js');

const cueDelay = 500;
const exerciseNotes = [196, 220, 246.9, 293.7];
const starNotes = [293.7, 329.6, 392, 440, 493.9];
const arrowOrder = ['up', 'left', 'down', 'right'];

class ExerciseRoom {
  constructor(Tasks, store, play) {
    this.id = 'taiji';
    this.tasks = Tasks;
    this.store = store;
    this.play = play;
    this.state = 'ready';
    this.message = '明溪道长在前面做，你跟着比划。';
    this.coach = 0;
    this.hero = 0;
  }

  act(action) {
    if (action === 'begin' && this.state !== 'play') {
      this.state = 'play';
      this.elapsed = 0;
      this.index = 0;
      this.score = 0;
      this.nextBeat();
    } else if (Object.hasOwn(moves, action)) this.input(action);
  }

  nextBeat() {
    this.coach = 0;
    this.hero = 0;
    this.cue = null;
    this.glowAt = -Infinity;
    this.message = '稍候，准备下一式';
  }

  input(direction) {
    if (this.state !== 'play' || !this.cue || this.cue.done) return;
    const move = moves[this.cue.direction];
    if (direction !== this.cue.direction) {
      this.play('soft');
      this.message = '方向不一样，试试 ' + move.arr + '（' + move.name + '）';
      return;
    }
    this.cue.done = true;
    this.score++;
    this.hero = move.f;
    this.glowAt = this.elapsed;
    this.play('qin', exerciseNotes[this.score % exerciseNotes.length], { vol: .12 });
    this.message = '跟上了 · ' + move.name;
  }

  gesture(start, end, dragged, pixels) {
    if (!dragged || pixels < 30) return;
    const dx = end.x - start.x, dy = end.y - start.y;
    this.input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }

  update(delta) {
    if (this.state !== 'play') return;
    this.elapsed += delta;
    const index = Math.floor(this.elapsed / beat);
    if (index >= sequence.length) return this.finish();
    if (index !== this.index) {
      this.index = index;
      this.nextBeat();
    }
    const age = this.elapsed - index * beat;
    if (age >= cueDelay && !this.cue) {
      const direction = sequence[index], move = moves[direction];
      this.cue = { direction, done: false };
      this.coach = move.f;
      this.message = '现在按 ' + move.arr + ' · ' + move.name;
      this.play('tok');
    }
    if (this.cue && !this.cue.done && age >= cueDelay + inputWindow) {
      this.cue.done = true;
      this.message = '这一拍时间到了，准备下一式';
    }
    this.remaining = Math.max(0, 1 - (age - cueDelay) / inputWindow);
  }

  finish() {
    this.state = 'done';
    this.coach = 4;
    this.hero = this.score ? 4 : 0;
    const previous = this.store.get('taiji_total', 0);
    const saved = Number.isSafeInteger(previous) && previous >= 0 && Number.isSafeInteger(previous + 1) &&
      this.store.set('taiji_total', previous + 1);
    if (this.score >= 5) this.tasks.hit('taiji', { quiet: true });
    this.message = '一套做完 · 跟上 ' + this.score + ' / ' + sequence.length + ' 拍';
    this.receipt = (this.score >= 5 ? '道长点点头：“明天再来。”' : '道长说：“不急，跟着走就好。”') +
      (saved ? '' : ' · 本轮累计未保存');
    this.play('qin', 196, { vol: .14, glide: 2 });
    this.result = {
      ok: this.score >= 5, why: '一套做完，' + this.receipt,
      got: ['跟上 ' + this.score + ' / ' + sequence.length + ' 拍'], daily: this.tasks.dailyView()
    };
  }
}

class StarRoom {
  constructor(Dao, Tasks, store, play) {
    this.id = 'star';
    this.Dao = Dao;
    this.Tasks = Tasks;
    this.store = store;
    this.play = play;
    this.night = Dao.isNight();
    this.hour = Dao.hour();
    this.X = xiu;
    this.rng = starLayout.rng;
    const group = store.get('star_group', 0);
    this.group = Number.isInteger(group) && group >= 0 && group < xiu.groups.length ? group : 0;
    this.k = 0;
    this.age = 0;
    const random = this.rng('bg');
    this.sparkles = Array.from({ length: 150 }, () => [random() * 320, -300 + random() * 490, .25 + random() * .4]);
    this.refresh();
    Tasks.hit('star');
  }

  fit({ w, h }, scale, x, y, board) {
    const sig = [w, h, scale, x, y, board.y].join('/');
    if (sig === this.size) return;
    this.size = sig;
    this.short = w < h && h / w < 1.9;
    this.sk = w < h ? 1.5 : 1;
    const top = (board.y - y) / scale;
    this.z = scale;
    const bottom = (board.y + board.h - y) / scale - 30;
    this.sky = [top, Math.max(top + 24, Math.min(170, bottom))];
    starLayout.build.call(this);
  }

  refresh() {
    this.data = this.Dao.starState();
    this.current = this.X.groups[this.group];
    this.target = this.night && this.data.ok ? this.current.xiu.find(id => !this.data.stars.includes(id)) : null;
  }

  act(action) {
    if (!action.startsWith('group:')) return;
    const n = Number(action.slice(6));
    if (!Number.isInteger(n) || !this.X.groups[n]) return;
    this.notice = this.store.set('star_group', n) ? '' : '星图分组偏好未能保存';
    this.group = n;
    this.k = 0;
    this.refresh();
  }

  gesture(start, end, dragged) {
    if (dragged || !this.target) return;
    this.refresh();
    if (!this.target) return;
    const pts = this.S[this.target].pts;
    const distance = point => Math.hypot(end.x - point[0], end.y - point[1]);
    const d = distance(pts[this.k]);
    if (d > 16 * this.sk || pts.slice(0, this.k).some(p => distance(p) <= d)) return;
    this.k++;
    this.notice = '';
    this.play('qin', starNotes[this.k % starNotes.length], { vol: .1 });
    if (this.k === pts.length) {
      this.k = 0;
      const result = this.Dao.light(this.target);
      if (result.ok) {
        const rank = this.current.xiu.indexOf(this.target) + 1;
        this.notice = '点亮「' + this.target + '」宿 · ' + this.current.dir + this.current.xiang + '第 ' + rank + ' 宿';
        this.play('chime');
        this.result = {
          ok: true, why: '点亮了「' + this.target + '」宿',
          got: ['「' + this.target + '」是' + this.current.dir + this.current.xiang + '七宿的第' + rank +
            '宿。星点位置是游戏风格化简化，不是真实星位。', '星图进度 ' + result.count + ' / 28'],
          daily: this.Tasks.dailyView()
        };
      } else this.notice = '星图未能保存，请检查本机存储后重试';
      this.refresh();
    }
  }

  update(delta) { this.age += delta; }
}

function practiceStage(viewport, room, y, exitY) {
  const { w, h } = viewport;
  const star = room.id === 'star';
  const scale = star ? Math.min(w / 320, (exitY - y - 111) / 334) :
    Math.min(w / 190, (exitY - y - 113) / 163);
  const available = exitY - y - (star ? 106 : 112);
  const board = { x: 0, y, w, h: available };
  const art = star ? { x: (w - 320 * scale) / 2, y: y + available - 320 * scale, w: 320 * scale, h: 320 * scale } :
    { x: w / 2 - 211 * scale, y: y + available / 2 - 410 * scale, w: 480 * scale, h: 856 * scale };
  if (star) room.fit({ w, h }, scale, art.x, art.y, board);
  return { art, scale, board, bodyY: y + available };
}

function practiceLayout(room, { bodyY, line, row, full }) {
  if (room.id === 'taiji') {
    if (room.state === 'play' && room.cue && !room.cue.done) {
      const move = moves[room.cue.direction];
      line('跟着按 ' + move.arr + ' · ' + move.name + ' · ' + (room.index + 1) + '/' + sequence.length, bodyY - 28, 17);
    }
    line(room.message, bodyY + 15, 14, '#e5be80');
    if (room.state === 'done') line(room.receipt, bodyY + 36, 13);
    if (room.state === 'play') row(bodyY + 39, 48, arrowOrder.map(dir => [dir, moves[dir].arr]));
    else full(bodyY + 58, 42, 'begin', room.state === 'done' ? '再来一套' : '开始');
    return;
  }
  const count = room.data.stars.length;
  const group = room.current.dir + room.current.xiang;
  const info = !room.data.ok ? '星图暂时无法读取，请检查本机存储' :
    !room.night ? '星宿要入夜后才能看清，北京时间 19:00 后再来 · 已点亮 ' + count + ' / 28 宿' :
      (room.target ? '轻触发亮的星，连起「' + room.target + '」宿' : group + '七宿都点亮了') + ' · 全图 ' + count + ' / 28';
  line(room.notice || info, bodyY + 15, 13, '#e5be80');
  row(bodyY + 28, 42, room.X.groups.map((g, i) => ['group:' + i, g.dir + g.xiang, { active: room.group === i }]));
  line(room.X.note, bodyY + 87, 12);
}

function paintPractice(ctx, room, images, { oval, circle, label }) {
  if (room.id === 'taiji') {
    const actors = [[images.get('assets/spr/daozhang.png'), 182, room.coach], [images.actor('exercise'), 240, room.hero]];
    for (const [actor, x, frame] of actors) {
      oval(ctx, x, 455, 22, 7, '#2b1d164d');
      drawAvatarFrame(ctx, actor, 'exercise', frame, x - 28, 402);
    }
    const age = room.elapsed - room.glowAt;
    if (age < 800) oval(ctx, 240, 452, 16 + 38 * age / 800, 5 + 12 * age / 800, null, '#fff3d6aa');
    if (room.state === 'play' && room.cue && !room.cue.done) {
      ctx.fillStyle = '#211d15bd';
      ctx.fillRect(150, 463, 122, 4);
      ctx.fillStyle = '#f5d99e';
      ctx.fillRect(150, 463, 122 * room.remaining, 4);
    }
    return;
  }
  for (const [x, y, opacity] of room.sparkles) {
    ctx.fillStyle = room.night ? 'rgba(223,232,255,' + opacity + ')' : '#9aa8ba65';
    ctx.fillRect(x, y, 1, 1);
  }
  if (!room.night) {
    ctx.fillStyle = room.hour < 12 ? '#bfd6e670' : '#e6cfa870';
    ctx.fillRect(0, -500, 320, 820);
  }
  for (const id of room.current.xiu) {
    const { pts, cx, cy } = room.S[id];
    const lit = room.data.stars.includes(id), active = id === room.target;
    const connected = !room.night || lit ? pts.length : active ? room.k : 0;
    if (connected >= 2) {
      ctx.strokeStyle = room.night ? '#e9c98ad9' : '#3d46508c';
      ctx.lineWidth = room.sk;
      ctx.beginPath();
      ctx.moveTo(...pts[0]);
      pts.slice(1, connected).forEach(point => ctx.lineTo(...point));
      ctx.stroke();
    }
    pts.forEach(([x, y], i) => {
      const selected = room.night && (lit || active && i < room.k);
      circle(ctx, x, y, (selected ? 2.6 : 2) * room.sk, selected ? '#fff2c8' : room.night ? '#b8c6e096' : '#5a657088');
      if (active && i === room.k) {
        ctx.globalAlpha = .55 + .4 * Math.sin(room.age / 200);
        circle(ctx, x, y, 6 * room.sk, null, '#fff2c8');
        ctx.globalAlpha = 1;
      }
    });
    label(ctx, id, cx, cy + room.lab, 12, lit ? '#ffe2a0' : '#a8b4c9', 44);
  }
}

module.exports = { ExerciseRoom, StarRoom, practiceStage, practiceLayout, paintPractice };
