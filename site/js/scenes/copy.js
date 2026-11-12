/* 抄经堂：心经逐句描红（T0251 玄奘译，逐字取自 CBETA 文本） */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const su = (window.SUTRAS || []).find(x => x.id === 'xinjing');
  // 只取正文句（去掉首尾经题、译者行）；去掉标点后用于描红，标点仍在原句中显示
  const LINES = su ? su.lines.filter(l => l.n !== 6 && l.n !== 7 && l.n !== 15).flatMap(l => l.s.map(s => ({ s, n: l.n }))) : [];
  const strip = (s) => s.replace(/[，。、；：！？「」『』　\s]/g, '');
  const THRESH = 0.5;
  const css = `
  .scene-copy{background:linear-gradient(180deg,#e9e0cf,#ddd2bd);color:#2b2a28}
  body[data-period=night] .scene-copy,body[data-period=dusk] .scene-copy{background:radial-gradient(ellipse at 80% 0%,rgba(233,179,106,.35),transparent 55%),linear-gradient(180deg,#3a3129,#2a231d);color:#efe6d4}
  .scene-copy .layer{max-width:820px;margin:0 auto;display:grid;gap:12px}
  .scene-copy .head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
  .scene-copy .head .t{font-family:var(--serif);letter-spacing:.2em;font-size:15px}
  .scene-copy .orig{font-family:var(--serif);font-size:15px;letter-spacing:.12em;line-height:1.8;opacity:.85;text-align:center}
  .scene-copy .paper{position:relative;border-radius:6px;background:#f6efdf;box-shadow:0 10px 40px rgba(60,40,20,.18),inset 0 0 60px rgba(170,140,100,.18);overflow:hidden}
  .scene-copy .paper::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(var(--cell) - 1px),rgba(181,82,59,.25) calc(var(--cell) - 1px) var(--cell));pointer-events:none}
  .scene-copy canvas{display:block;width:100%;touch-action:none;position:relative;cursor:crosshair}
  .scene-copy .bar{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;align-items:center}
  .scene-copy .meter{height:4px;border-radius:2px;background:rgba(0,0,0,.08);overflow:hidden}
  .scene-copy .meter i{display:block;height:100%;width:0;background:var(--zhu);transition:width .3s}
  .scene-copy .src{font-size:12px;opacity:.65;text-align:center;line-height:1.7}
  .scene-copy .chip{background:rgba(255,255,255,.45);color:#2b2a28}
  .scene-copy .done{font-family:var(--serif);text-align:center;letter-spacing:.2em}`;
  let st = null;

  function layout() {
    const { cv, wrap } = st; const W = wrap.clientWidth; const chars = strip(LINES[st.i].s).split('');
    const per = Math.max(4, Math.min(chars.length, Math.floor(W / (W < 500 ? 66 : 92))));
    const cell = Math.floor(W / per); const rows = Math.ceil(chars.length / per);
    const H = rows * cell + 20; const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
    wrap.style.setProperty('--cell', cell + 'px');
    st.geo = { W, H, cell, per, chars, dpr, ox: (W - per * cell) / 2 };
    // 目标字形蒙版（离屏）
    const m = document.createElement('canvas'); m.width = W; m.height = H; const g = m.getContext('2d');
    g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${Math.floor(cell * 0.78)}px "Songti SC","Noto Serif SC","STSong","SimSun",serif`;
    chars.forEach((c, k) => { const x = st.geo.ox + (k % per + 0.5) * cell, y = 10 + (Math.floor(k / per) + 0.5) * cell; g.fillText(c, x, y); });
    const d = g.getImageData(0, 0, W, H).data; const pts = [];
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 100) pts.push(y * W + x);
    st.mask = pts; st.maskCanvas = m;
    st.ink = document.createElement('canvas'); st.ink.width = W; st.ink.height = H; st.inkG = st.ink.getContext('2d');
    st.inkG.lineCap = st.inkG.lineJoin = 'round'; st.inkG.strokeStyle = '#1e1c1a';
    draw(); measure();
  }
  function draw() {
    const { cv, geo } = st; const g = cv.getContext('2d');
    g.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0); g.clearRect(0, 0, geo.W, geo.H);
    g.globalAlpha = 0.22; g.filter = 'none';
    // 描红：朱色淡字
    g.drawImage(st.maskCanvas, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#b5523b'; g.fillRect(0, 0, geo.W, geo.H);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.92; g.drawImage(st.ink, 0, 0); g.globalAlpha = 1;
  }
  function measure() {
    const d = st.inkG.getImageData(0, 0, st.geo.W, st.geo.H).data; let hit = 0;
    for (const p of st.mask) if (d[p * 4 + 3] > 40) hit++;
    const r = st.mask.length ? hit / st.mask.length : 0;
    st.el.meter.style.width = Math.min(100, r / THRESH * 100) + '%';
    return r;
  }
  function stroke(x0, y0, x1, y1, w) { const g = st.inkG; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  function show() {
    const L = LINES[st.i];
    st.el.orig.textContent = L.s;
    st.el.idx.textContent = `第 ${st.i + 1} / ${LINES.length} 句`;
    st.el.src.textContent = `《般若波罗蜜多心经》唐 玄奘 译 · CBETA T0251`;
    layout();
  }
  function complete() {
    const L = LINES[st.i]; S.copyLines[st.i] = true; S.interactions++;
    Y.audio.qing(0.25);
    if (st.i === LINES.length - 1) { S.copy++; Y.save(); U.toast(`抄完一卷，共 ${S.copy} 卷`, 3000); st.i = 0; }
    else { Y.save(); U.toast('这一句写好了'); st.i++; }
    S.copyAt = st.i; Y.save(); setTimeout(() => st && show(), 700);
  }

  Y.scene({
    id: 'copy', name: '抄经堂',
    mount(root) {
      if (!document.querySelector('style[data-scene=copy]')) { const s = document.createElement('style'); s.dataset.scene = 'copy'; s.textContent = css; document.head.appendChild(s); }
      if (!LINES.length) { root.textContent = '经文数据缺失'; return; }
      const layer = U.h(`<div class="layer">
        <div class="head"><span class="t">描红 · 心经</span><span class="small idx"></span></div>
        <div class="orig"></div>
        <div class="paper"><canvas aria-label="描红纸"></canvas></div>
        <div class="meter"><i></i></div>
        <div class="bar"><button class="chip" data-a="clear">重写</button><button class="chip" data-a="prev">上一句</button><button class="chip" data-a="next">下一句</button></div>
        <div class="hint small">用手指或鼠标沿着淡红色的字描一遍，描够了会自动换下一句。已抄 ${S.copy} 卷 · <span class="cnt"></span></div>
        <div class="src"></div></div>`);
      root.appendChild(layer);
      st = { i: Math.min(S.copyAt || 0, LINES.length - 1), cv: layer.querySelector('canvas'), wrap: layer.querySelector('.paper'), el: { orig: layer.querySelector('.orig'), idx: layer.querySelector('.idx'), src: layer.querySelector('.src'), meter: layer.querySelector('.meter i'), cnt: layer.querySelector('.cnt') } };
      const cnt = () => { st.el.cnt.textContent = `句目 ${Object.keys(S.copyLines).length}/${LINES.length}`; };
      cnt();
      let last = null, lastT = 0, swT = 0, checking = false;
      const pos = (e) => { const r = st.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
      st.cv.addEventListener('pointerdown', e => { st.cv.setPointerCapture(e.pointerId); last = pos(e); stroke(last.x, last.y, last.x + 0.1, last.y, st.geo.cell * 0.13); draw(); });
      st.cv.addEventListener('pointermove', e => {
        if (!last) return; const p = pos(e); const v = Math.hypot(p.x - last.x, p.y - last.y) / Math.max(1, p.t - last.t);
        const w = st.geo.cell * Math.max(0.08, 0.16 - v * 0.05); stroke(last.x, last.y, p.x, p.y, w); last = p; draw();
        if (p.t - swT > 260) { swT = p.t; Y.audio.swish(0.25, 0.03, 3500); }
      });
      const up = () => { if (!last) return; last = null; if (checking) return; checking = true; setTimeout(() => { checking = false; if (!st) return; if (measure() >= THRESH) { complete(); cnt(); } }, 120); };
      st.cv.addEventListener('pointerup', up); st.cv.addEventListener('pointercancel', up);
      layer.addEventListener('click', e => {
        const a = e.target.closest('[data-a]'); if (!a) return;
        if (a.dataset.a === 'clear') layout();
        if (a.dataset.a === 'next') { st.i = (st.i + 1) % LINES.length; S.copyAt = st.i; Y.save(); show(); }
        if (a.dataset.a === 'prev') { st.i = (st.i - 1 + LINES.length) % LINES.length; S.copyAt = st.i; Y.save(); show(); }
      });
      st.onResize = () => { clearTimeout(st.rt); st.rt = setTimeout(() => st && layout(), 200); };
      window.addEventListener('resize', st.onResize);
      show();
    },
    unmount() { if (!st) return; window.removeEventListener('resize', st.onResize); clearTimeout(st.rt); st = null; }
  });
})();
