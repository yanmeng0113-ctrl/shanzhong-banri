'use strict';

const { titles } = require('./meditation.js');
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
    const breath = ['breath', '呼吸光圈：' + (room.breathOn ? '开' : '关'), { active: room.breathOn }];
    const read = ['read', '跟读《清静经》：' + (room.readOn ? '开' : '关'), { active: room.readOn }];
    if (room.state === 'ready') {
      row(bodyY + 43, 38, [5, 10, 15, 0].map(m => ['duration:' + m, m ? m + ' 分钟' : '不限时', { active: m === room.mins }]));
      row(bodyY + 88, 39, [read, breath]);
      full(bodyY + 134, 44, 'start', '坐上蒲团');
    } else if (room.state === 'sitting') {
      const words = room.reading;
      if (words) subtitle(words, ui);
      row(bodyY + 121, 39, [read, breath]);
      full(bodyY + 165, 38, 'rise', '起身');
    } else {
      if (room.timeUp) line('时间到了，慢慢睁开眼睛', bodyY + 64);
      full(controlY, 42, 'again', '再坐一会儿');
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
  if (chant.state === 'loading') line('唱诵正在加载，请稍候。', bodyY + 72, 13, undefined, footer !== undefined);
  if (chant.state === 'error') line('唱诵未能加载。可以先静坐，或重新加载唱诵。', bodyY + 72, 13, undefined, footer !== undefined);
  if (chant.state === 'ready') {
    const source = chant.manifest.placeholder ? '程序合成的节奏练习，非真人唱诵' : chant.manifest.source;
    subtitle({ chars: [...chant.segment.text], highlight: chant.highlight, source },
      { ...ui, captionY: footer !== undefined ? controlY - 14 : undefined });
  }
  const breath = ['breath', '呼吸光圈：' + (room.breathOn ? '开' : '关'), { active: room.breathOn }];
  if (room.state === 'ready') {
    const nextY = footer !== undefined ? footer - 58 : controlY + 41;
    row(controlY, 36, [['sutra', '经：' + titles[room.sutra]], breath]);
    if (chant.state === 'ready') full(nextY, 44, 'start', '坐上蒲团', { active: footer !== undefined });
    if (chant.state === 'error') row(nextY, 44, [['start', '坐上蒲团（无唱诵）'], ['retry-chant', '重新加载']]);
  } else if (room.state === 'sitting') row(controlY, 44, [breath, ['rise', '起身', { active: footer !== undefined }]]);
  else full(controlY, 44, 'again', '再坐一会儿');
}

function paintMeditation(ctx, room, images, { circle, oval, label }) {
  const sitting = room.rain || room.state !== 'ready';
  const pose = room.rules.Breath.cycle(room.state === 'sitting' ? room.elapsed : room.time / 1600);
  const x = room.rain ? 158 : room.quiet ? 168 : 160, y = room.rain ? 193 : room.quiet ? 238 : 232;
  if (room.quiet) {
    ctx.fillStyle = '#fff6dc20';
    ctx.beginPath();
    ctx.moveTo(176, 206); ctx.lineTo(262, 206); ctx.lineTo(318, 300); ctx.lineTo(206, 300);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 14; i++) {
      const age = ((i / 14 + room.time / 6500) % 1) * 6.5;
      ctx.globalAlpha = Math.max(0, .5 - age * .075);
      circle(ctx, 117 + Math.sin(age * 1.4 + i) * age * 2.4, 185 - 7 * age, 1.2 + age * .5, '#f4f0e6');
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 14; i++) {
      oval(ctx, 200 + (i * 37 % 90) + Math.sin(room.time / 2300 + i) * 4, 220 + i * 19 % 60,
        12 + i % 9, 5 + i % 6, '#2a24182b');
    }
  }
  oval(ctx, x, y - 2, 32, 7, '#1a120c59');
  if (sitting) {
    const hero = images.actor('sit');
    const fw = 32 * (1 + pose.e * .015);
    const fh = 42 * (1 + pose.e * (room.state === 'sitting' ? .04 : .015));
    ctx.drawImage(hero, room.rain ? 0 : 32, 0, 32, 42, x - fw / 2, y - fh, fw, fh);
  } else {
    const cushion = images.get('assets/spr/cushion.png');
    const hero = images.actor('walk');
    ctx.drawImage(cushion, x - cushion.width / 2, y - cushion.height);
    ctx.drawImage(hero, 4 * 48, 3 * 48, 48, 48, x - 24, y - 51, 48, 48);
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
    clusters.forEach(([lx, ly], i) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(Math.sin(time / 670 + i) * (.16 + gust * .14) + (i % 3 - 1) * .48);
      ctx.drawImage(leaf, -leaf.width / 2, 0);
      ctx.restore();
    });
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
