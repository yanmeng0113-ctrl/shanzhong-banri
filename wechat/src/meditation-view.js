'use strict';

const { drawAvatarFrame } = require('./avatar-frame.js');

const { titles } = require('./meditation.js');
const quietRoom = require('./fixed/quiet-room.js');
const rainMotion = typeof globalThis.matchMedia === 'function'
  ? globalThis.matchMedia('(prefers-reduced-motion: reduce)') : null;
const puddles = [[100,232,10],[136,262,8],[206,250,11],[76,286,9],
  [242,292,10],[170,302,12],[118,206,7],[282,236,8]];

function paintRainSurface(ctx, time, wind, oval) {
  puddles.forEach(([x, y, radius], i) => {
    const age = ((time + i * 187) % 1460) / 1460;
    const r = 1 + age * radius;
    ctx.globalAlpha = .55 * (1 - age);
    oval(ctx, x, y, r * 2, r * .9, null, '#cfe0e4');
    if (age < .16) {
      const rise = age * 22;
      ctx.fillStyle = '#e6eef0';
      ctx.fillRect(x - rise, y - rise, 1, 1);
      ctx.fillRect(x + rise + wind * 4, y - rise * .8, 1, 1);
    }
  });
  ctx.globalAlpha = 1;
}

function subtitle({ chars, highlight, source }, { bodyY, line, width, w, labels, captionY }) {
  const cols = Math.min(18, Math.max(1, Math.floor(width / 17)));
  const rows = Math.ceil(chars.length / cols);
  const top = captionY === undefined ? bodyY + 68 : captionY - 20 - 18 * (rows - 1);
  for (let i = 0; i < chars.length; i++) {
    const start = Math.floor(i / cols) * cols, length = Math.min(cols, chars.length - start);
    labels.push({
      value: chars[i], x: (w - length * 17) / 2 + (i - start + .5) * 17,
      y: top + 18 * Math.floor(i / cols), size: 16,
      color: i === highlight ? '#ffe6a6' : i < highlight ? '#b79d71' : '#fff0d1',
      width: 17
    });
  }
  line(source, top + 20 + 18 * (rows - 1), 11, '#e5be80', captionY !== undefined);
}

function meditationLayout(room, ui) {
  const { bodyY, line, row, full, footer } = ui;
  let controlY = bodyY + 83;
  line(room.totalLine, bodyY + 6, 14, undefined, footer !== undefined);
  line(room.timerLine, bodyY + 28, 13, undefined, footer !== undefined);
  if (room.quiet) {
    const controls = footer === undefined ? bodyY + 88 : footer - 94;
    const primary = footer === undefined ? bodyY + 134 : footer - 48;
    const breath = ['breath', '呼吸光圈：' + (room.breathOn ? '开' : '关'), { active: room.breathOn }];
    const read = ['read', '静读《清静经》：' + (room.readOn ? '开' : '关'), { active: room.readOn }];
    if (room.state === 'ready') {
      row(controls - 45, 38, [5, 10, 15, 0].map(m => ['duration:' + m, m ? m + ' 分钟' : '不限时', { active: m === room.mins }]));
      row(controls, 39, [read, breath]);
      full(primary, 44, 'start', '坐上蒲团', { active: true });
    } else if (room.state === 'sitting') {
      const words = room.reading;
      if (words) subtitle(words, { ...ui, captionY: footer === undefined ? undefined : controls - 15 });
      row(footer === undefined ? bodyY + 121 : controls, 39, [read, breath]);
      full(footer === undefined ? bodyY + 165 : primary, 38, 'rise', '起身');
    } else {
      if (room.timeUp) line('时间到了，慢慢睁开眼睛', bodyY + 64);
      full(footer === undefined ? controlY : primary, 42, 'again', '再坐一会儿');
    }
    return;
  }
  if (room.rain) {
    const status = {
      loading: '雨声正在载入',
      error: '雨声未能载入，请重试'
    }[ui.musicState];
    line(status, bodyY + 51, 13, '#e5be80', footer !== undefined);
    const primary = footer !== undefined ? footer - 58 : controlY;
    if (room.state === 'ready') {
      row(footer !== undefined ? primary - 46 : controlY, 39,
        [5, 10, 15, 0].map(m => ['duration:' + m, m ? m + ' 分钟' : '不限时', { active: m === room.mins }]));
      full(footer !== undefined ? primary : controlY + 47, 44, 'start', '开始静坐', { active: footer !== undefined });
    } else if (room.state === 'sitting') full(primary, 44, 'rise', '起身', { active: footer !== undefined });
    else {
      if (room.timeUp) line('时间到了，慢慢睁开眼睛', bodyY + 64);
      full(primary, 44, 'again', '再听一会儿', { active: footer !== undefined });
    }
    return;
  }

  controlY = footer !== undefined ? footer - (room.state === 'ready' ? 104 : 58) : bodyY + 127;
  line(room.lessonName, bodyY + 50, 13, undefined, footer !== undefined);
  const chant = room.chant;
  const source = '静读 · ' + chant.manifest.source;
  subtitle({ chars: [...chant.segment.text], highlight: chant.highlight, source },
    { ...ui, captionY: footer !== undefined ? controlY - 14 : undefined });
  const breath = ['breath', '呼吸光圈：' + (room.breathOn ? '开' : '关'), { active: room.breathOn }];
  if (room.state === 'ready') {
    const nextY = footer !== undefined ? footer - 58 : controlY + 41;
    row(controlY, 36, [['sutra', '经：' + titles[room.sutra]], breath]);
    full(nextY, 44, 'start', '坐上蒲团', { active: footer !== undefined });
  } else if (room.state === 'sitting') row(controlY, 44, [breath, ['rise', '起身', { active: footer !== undefined }]]);
  else full(controlY, 44, 'again', '再坐一会儿');
}

function paintMeditation(ctx, room, images, { circle, oval, label }) {
  const sitting = room.rain || room.state !== 'ready';
  const pose = room.rules.Breath.cycle(room.state === 'sitting' ? room.elapsed : room.time / 1600);
  const x = room.rain ? 158 : room.quiet ? 168 : 160, y = room.rain ? 193 : room.quiet ? 238 : 232;
  if (room.quiet) {
    ctx.fillStyle = '#ffe4ac';
    for (const { alpha, points } of quietRoom.panes) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of quietRoom.objects)
      ctx.drawImage(images.get('assets/spr/' + p.key + '.png'), p.x - p.w / 2, p.y - p.h, p.w, p.h);
    quietRoom.incense(rainMotion?.matches ? 0 : room.time, (x, y, radius, alpha) => {
      ctx.globalAlpha = alpha;
      circle(ctx, x, y, radius, '#f4f0e6');
    });
    ctx.globalAlpha = 1;
  }
  oval(ctx, x, y - 2, 32, 7, '#1a120c59');
  if (sitting) {
    const hero = images.actor('sit');
    const fw = 32 * (1 + pose.e * .015);
    const fh = 42 * (1 + pose.e * (room.state === 'sitting' ? .04 : .015));
    drawAvatarFrame(ctx, hero, 'sit', room.rain ? 0 : 1, x - fw / 2, y - fh, fw, fh);
  } else {
    const cushion = images.get('assets/spr/cushion.png');
    const hero = images.actor('walk');
    if (cushion) ctx.drawImage(cushion, x - cushion.width / 2, y - cushion.height);
    drawAvatarFrame(ctx, hero, 'walk', 22, x - 24, y - 51);
  }

  if (room.rain) {
    const leaf = images.get('assets/spr/leaf_bamboo.png');
    const clusters = [[18,24],[46,8],[30,60],[70,36],[10,104],[56,92],[300,20],[272,6],
      [288,64],[250,40],[310,108],[262,96],[96,10],[226,12],[124,28],[196,26],[92,66],[232,64],[150,6],[176,8]];
    const reduced = rainMotion?.matches === true;
    const time = reduced ? 0 : room.time;
    const gust = reduced ? 0 : Math.max(0, Math.sin(time / 1700)) ** 3;
    const wind = .12 + gust * .19;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, 320, 320); ctx.clip();
    if (!reduced) paintRainSurface(ctx, time, wind, oval);
    ctx.strokeStyle = '#dae7ee56';
    ctx.lineWidth = .75;
    ctx.beginPath();
    for (let i = 0; i < (reduced ? 24 : 72); i++) {
      const speed = i % 3 ? 220 : 349;
      const dropY = ((i * 37 + time * speed / 1000) % (195 + i % 125));
      const dropX = (19 + i * 47 + dropY * wind) % 320;
      if (dropX > 126 && dropX < 192 && dropY > 116 && dropY < 200) continue;
      const length = i % 3 ? 6 : 12;
      ctx.moveTo(dropX - length * wind, dropY - length);
      ctx.lineTo(dropX, dropY);
    }
    ctx.stroke();
    if (leaf) {
      clusters.forEach(([lx, ly], i) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(Math.sin(time / 670 + i) * (.16 + gust * .14) + (i % 3 - 1) * .48);
        ctx.drawImage(leaf, -leaf.width / 2, 0);
        ctx.restore();
      });
    }
    if (!reduced && leaf) {
      const fall = Math.floor(time / 2600);
      const age = (time % 2600) / 1000;
      const [x, y] = clusters[fall % clusters.length];
      ctx.save();
      ctx.globalAlpha = Math.min(1, (2.6 - age) * 1.8);
      ctx.translate(x + age * wind * 30 + Math.sin(age * 3 + fall) * 11, y + age * 31);
      ctx.rotate(age * 1.7);
      ctx.drawImage(leaf, -leaf.width / 2, 0);
      ctx.restore();
    }
    ctx.restore();
  } else {
    if (!room.quiet) circle(ctx, 155, 62, 8 + Math.sin(room.time / 390), '#ffd8962e');
    if (room.breathOn && room.state === 'sitting') {
      circle(ctx, x, y - 22, 16 + pose.e * 22, '#ffe9bf14', '#ffe9bf92', 1.4);
      label(ctx, pose.inh ? '吸 ……' : '呼 ……', x, y - 51 - pose.e * 17, 9, '#fff3d6', 44);
    }
  }
}

module.exports = { meditationLayout, paintMeditation };
