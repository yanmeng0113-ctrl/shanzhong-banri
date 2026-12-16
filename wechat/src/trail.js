'use strict';

const { drawAvatarFrame } = require('./avatar-frame.js');

const createTrailRules = require('./fixed/trail-rules.js');
const { hero: heroSheet } = require('./fixed/meta.js');
const mapFile = 'assets/trail/map_trail.png';
const enemies = {
  mist: { file: 'assets/trail/mist_sheet.png', w: 64, h: 64, foot: 60, name: '雾团兽' },
  frog: { file: 'assets/trail/frog_sheet.png', w: 64, h: 64, foot: 60, name: '岩背蛙' },
  boss: { file: 'assets/trail/mossbeast_sheet.png', w: 112, h: 96, foot: 90, name: '苔石巨兽' }
};
const trailArt = [mapFile, 'assets/hero_sheet.png', ...Object.values(enemies).map(enemy => enemy.file)];
const category = { w: 'weapon', a: 'armor', s: 'shoes' };

class TrailRoom {
  constructor(rules, play) {
    this.id = 'trail';
    this.play = play;
    this.rules = rules;
    this.motionPreference = typeof globalThis.matchMedia === 'function'
      ? globalThis.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.reset();
  }

  reset() {
    this.state = this.rules.create(0, { prep: true });
    this.kit = false;
    this.attack = false;
    this.holding = false;
    this.dodge = false;
    this.note = '';
    this.bookSaved = false;
    this.flashAt = -Infinity;
    this.cancelDrag();
  }

  setVisibility(active) {
    if (active === this.active) return;
    this.active = active;
    if (!active) {
      this.cancelDrag();
      this.holding = false;
      this.attack = false;
      this.dodge = false;
    }
    this.rules.applyCommand(this.state, { type: 'overlay', id: 'surfaces', open: !active });
  }

  act(action) {
    const state = this.state;
    if (action === 'kit') {
      this.kit = !this.kit;
      this.cancelDrag();
      this.rules.applyCommand(state, { type: 'overlay', id: 'kit', open: this.kit });
    } else if (this.kit && category[action[0]] && action[1] === ':') {
      const k = category[action[0]];
      const result = this.rules.setLoadout(null, { [k]: action.slice(2) });
      state.eq = result.value;
      this.rules.applyLoadout(state.player, result.value);
      this.note = result.ok ? '' : '行装没有保存，请重试。';
    } else if (action === 'start') this.rules.begin(state);
    else if (action === 'resume') this.rules.resume(state);
    else if (action === 'save-book' && this.rules.bookPending()) {
      this.bookSaved = this.rules.saveBook();
    }
    else if (action === 'dodge') this.dodge = true;
    else if (action === 'food') {
      const result = this.rules.useRation(state);
      this.note = result.reason === 'full' ? '体力已满，干粮先留着。' : '';
    } else if (action === 'retry') this.reset();
  }

  hold(active, cancelled = false) {
    this.holding = active;
    if (active) this.attack = true;
    else if (cancelled) this.attack = false;
  }

  startDrag() {
    this.target = null;
    this.axis = { x: 0, y: 0 };
  }

  drag(at, from, pixels) {
    if (pixels <= 8) return;
    const dx = at.x - from.x, dy = at.y - from.y;
    const distance = Math.hypot(dx, dy);
    this.axis = { x: dx / distance, y: dy / distance };
  }

  cancelDrag() {
    this.axis = null;
    this.target = null;
  }

  gesture(start, end, _dragged, pixels) {
    this.axis = null;
    if (pixels < 10 && !this.state.paused) this.target = end;
  }

  update(delta) {
    const s = this.state;
    if (s.paused || (s.phase !== 'fight' && s.phase !== 'prep')) return;
    let axis = this.axis;
    const p = s.player;
    if (!axis && this.target) {
      const x = this.target.x - p.x, y = this.target.y - p.y;
      const distance = Math.hypot(x, y);
      if (distance < 6) this.target = null;
      else axis = { x: x / distance, y: y / distance };
    }
    const before = { x: p.x, y: p.y };
    this.rules.step(s, Math.min(48, delta), {
      attack: this.attack, attackHold: this.holding, dodge: this.dodge, ax: axis?.x, ay: axis?.y
    });
    this.attack = false;
    this.dodge = false;
    if (p.x === before.x && p.y === before.y && !p.dodgeT) this.target = null;
    const events = s.events.splice(0);
    if (events.includes('hit') || events.includes('swing')) this.play('ui');
    if (events.includes('hurt') || events.includes('defeat')) this.flashAt = s.time;
    if (events.includes('ration') || events.includes('hurt') || events.includes('wave')) this.note = '';
    if (events.includes('wave') || events.includes('victory')) this.bookSaved = false;
    if (events.includes('victory') || events.includes('defeat')) this.reportOutcome();
  }

  reportOutcome() {
    const state = this.state, ok = state.phase === 'victory';
    const got = [];
    if (ok) {
      const book = this.rules.readBook(), grant = state.winGrant || {};
      got.push('山行册：雾团兽 ' + (book.mist?.n || 0) + '、岩背蛙 ' + (book.frog?.n || 0) + '、苔石巨兽 ' + (book.boss?.n || 0));
      got.push(grant.granted && !grant.already ? '小屋摆件「岭影风铃」已就绪（首次获得，不会重复）' :
        grant.official === false ? '试玩记录未写入正式纪念' :
          grant.already ? '小屋摆件「岭影风铃」此前已收录' : '首通摆件未能保存，可以再走一遭');
    }
    this.result = {
      ok, title: ok ? '走通了林下小径' : '先回到岔路口歇一歇',
      why: ok ? '预警后的冲撞、跳砸、横扫和落石都走过去了。' : '没有扣除已有纪念，体力会在再进时回满，干粮也会重新带上。',
      got, extra: this.rules.bookPending()
        ? this.rules.BOOK_PENDING + '。关闭结果后可重试保存。' : '可以再走一次，或点结束活动回到山脚。'
    };
  }

  dispose() { this.rules.exit(this.state); }
}

function trailStage({ w }, room, y, exitY) {
  const h = Math.max(90, exitY - y - 111);
  const { W, H, cameraZoom } = room.rules;
  const scale = cameraZoom(w, h, W, H);
  const p = room.state.player;
  const offsetX = Math.max(0, Math.min(p.x * scale - w / 2, W * scale - w));
  const offsetY = Math.max(0, Math.min(p.y * scale - h / 2, H * scale - h));
  const board = { x: 0, y, w, h };
  return { board, art: { x: -offsetX, y: y - offsetY, w: W * scale, h: H * scale }, scale, bodyY: y + h };
}

function trailLayout(room, { bodyY, line, full, row }) {
  const s = room.state;
  if (room.kit) {
    line(room.note || '行装只在林下小径生效。', bodyY + 13, 13);
    const items = [['w', room.rules.WEAPONS], ['a', room.rules.ARMORS], ['s', room.rules.SHOES]];
    items.forEach(([key, values], i) => row(bodyY - 135 + 42 * i, 37,
      Object.values(values).map(item => [key + ':' + item.id, item.name, { active: s.eq[category[key]] === item.id }])));
    full(bodyY + 39, 46, 'kit', '关闭行装');
    return;
  }
  const pending = room.rules.bookPending();
  const status = pending ? room.rules.BOOK_PENDING : '';
  const save = pending || room.bookSaved ? [['save-book', pending ? '重试保存' : room.rules.BOOK_SAVED, { disabled: !pending }]] : [];
  if (s.phase === 'victory' || s.phase === 'defeat') {
    const won = s.phase === 'victory';
    line(won ? '走通了林下小径' : '先回到岔路口歇一歇', bodyY + 16, 17);
    line(won ? (s.winGrant?.granted ? '小屋摆件「岭影风铃」已就绪' :
      s.winGrant?.already ? '小屋摆件「岭影风铃」此前已收录' : '首通摆件未能保存，可以再走一遭') :
      '没有扣除已有纪念，重来时体力和干粮会恢复。', bodyY + 39, 13);
    line(status, bodyY + 55, 12, '#e5be80');
    row(bodyY + (save.length ? 65 : 58), 45, [['retry', won ? '再走一遭' : '再试一次'], ['close', '回到岔路口'], ...save]);
    return;
  }
  if (s.phase === 'prep' || s.paused) {
    line(s.paused ? '先停在这里。点「继续探路」再走。' : '摇杆或点地移动。看见预警先让到带外。', bodyY + 19);
    line(status, bodyY + 35, 12, '#e5be80');
    row(bodyY + 46, 50, [s.paused ? ['resume', '继续探路'] : ['start', '开始探险'], ['kit', '行装'], ...save]);
    return;
  }
  const p = s.player;
  const guide = room.rules.waveGuide(s);
  line(room.note || '体力 ' + p.hp + '/' + p.maxHp + ' · ' + (guide.hint || enemies[s.enemies[0].kind].name),
    bodyY + 19, 14);
  line(status, bodyY + 35, 12, '#e5be80');
  row(bodyY + 46, 50, [['atk', '挥杖'], ['dodge', '闪避'], ['food', '干粮 ×' + s.rations], ['kit', '行装'], ...save]);
}

function paintWarning(ctx, enemy, { circle }) {
  const mark = enemy.shape;
  if (!mark || !['telegraph', 'act'].includes(enemy.state)) return;
  const warm = enemy.state === 'telegraph';
  const fill = warm ? '#e9b36a4c' : '#c45c4a66';
  const stroke = warm ? '#e9b36ae6' : '#c45c4ae6';
  if (enemy.atk === 'charge') {
    ctx.beginPath(); ctx.moveTo(mark.x1, mark.y1); ctx.lineTo(mark.x2, mark.y2);
    ctx.strokeStyle = fill; ctx.lineWidth = 36; ctx.stroke();
    ctx.strokeStyle = stroke; ctx.lineWidth = 6; ctx.stroke();
  } else if (enemy.atk === 'smash') circle(ctx, mark.x, mark.y, mark.r, fill, stroke, 2);
  else if (enemy.atk === 'rocks') for (const rock of mark.rocks) circle(ctx, rock.x, rock.y, rock.r, fill, stroke, 2);
  else {
    ctx.beginPath();
    ctx.moveTo(mark.x, mark.y);
    ctx.arc(mark.x, mark.y, mark.r, mark.from, mark.to, false);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
  }
}

function paintTrailGuide(ctx, room, { art, board, scale }) {
  if (room.state.phase !== 'fight' || room.state.paused || room.kit) return;
  const { dx, dy, far } = room.rules.waveGuide(room.state);
  if (!far || (!dx && !dy)) return;
  const x = (board.x + board.w / 2 - art.x) / scale;
  const y = (board.y + board.h - 26 - art.y) / scale;
  const angle = Math.atan2(dy, dx);
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * 16 / scale, y + Math.sin(angle) * 16 / scale);
  ctx.lineTo(x + Math.cos(angle + 2.5) * 10 / scale, y + Math.sin(angle + 2.5) * 10 / scale);
  ctx.lineTo(x + Math.cos(angle - 2.5) * 10 / scale, y + Math.sin(angle - 2.5) * 10 / scale);
  ctx.closePath();
  ctx.fillStyle = '#e9b36ae6';
  ctx.fill();
  ctx.strokeStyle = '#fff3d6e6';
  ctx.lineWidth = 2 / scale;
  ctx.stroke();
}

function paintTrail(ctx, room, images, primitives, view) {
  const s = room.state;
  for (const e of s.enemies) {
    paintWarning(ctx, e, primitives);
    const { file, w, h, foot } = enemies[e.kind];
    const boss = e.kind === 'boss', rocks = e.atk === 'rocks';
    const frames = e.state === 'telegraph' ? [boss && rocks ? 16 : 8, 4, boss ? 6 : 7] :
      e.state === 'act' ? [boss && rocks ? 20 : 12, 4, boss ? 8 : 9] :
        e.hurtT > 0 ? [boss ? 24 : 16, 3, 6] : [0, 4, boss ? 5 : 6];
    const frame = frames[0] + Math.floor(s.time / 1000 * frames[2]) % frames[1];
    const image = images.get(file);
    if (image && image.width) {
      const columns = image.width / w;
      ctx.drawImage(image, frame % columns * w, Math.floor(frame / columns) * h, w, h,
        e.x - w / 2, e.y - foot, w, h);
    }
    ctx.fillStyle = '#372c23c2'; ctx.fillRect(e.x - 15, e.y - foot + 3, 30, 3);
    ctx.fillStyle = '#ddbb80'; ctx.fillRect(e.x - 15, e.y - foot + 3, 30 * Math.max(0, e.hp) / e.maxHp, 3);
  }
  const p = s.player;
  primitives.oval(ctx, p.x, p.y - 1, 18, 6, '#2b1d164c');
  const anim = heroSheet.anims['walk-' + p.facing];
  const frame = anim.frames[Math.floor(s.time * anim.frameRate / 1000) % anim.frames.length];
  const image = images.actor('walk');
  drawAvatarFrame(ctx, image, 'walk', frame, p.x - 24, p.y - 45);
  if (p.attackT) primitives.oval(ctx, p.x, p.y - 16, 50, 23, '#efd29c35', '#efd29cb0');
  const since = s.time - room.flashAt;
  if (since < 180 && !room.motionPreference?.matches) {
    ctx.fillStyle = 'rgba(255,255,255,' + (.35 * (1 - since / 180)) + ')';
    ctx.fillRect(0, 0, s.map.w, s.map.h);
  }
  paintTrailGuide(ctx, room, view);
}

module.exports = { TrailRoom, trailArt, trailStage, trailLayout, paintTrail, createTrailRules };
