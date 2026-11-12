/* 云栖小院 · 庭院·扫叶 */
(function () {
  'use strict';

  // ---------- 样式 ----------
  const STYLE_ID = 'style-sweep';
  const CSS = `
    .scene-sweep { display:flex; flex-direction:column; align-items:center; justify-content:flex-start; }
    .scene-sweep .landscape { z-index:0; }
    .scene-sweep .fx { z-index:5; }
    .scene-sweep .layer { position:absolute; inset:0; z-index:6; }
    .scene-sweep #sweep-canvas { position:absolute; inset:0; display:block; touch-action:none; background:transparent; }
    .scene-sweep .decor { position:absolute; pointer-events:none; }
    .scene-sweep .decor-tree { top:20px; right:-6%; width:38vw; max-width:220px; height:auto; opacity:.9; filter:drop-shadow(0 4px 12px rgba(0,0,0,.15)); }
    .scene-sweep .decor-lantern { top:auto; bottom:calc(var(--foot-h) + 24px); left:4%; width:14vw; max-width:90px; height:auto; }
    .scene-sweep .lantern-glow { filter:drop-shadow(0 0 6px var(--deng)) drop-shadow(0 0 14px var(--deng)); transition:filter 1.5s ease, opacity 1.5s ease; opacity:0; }
    body[data-period=night] .scene-sweep .lantern-glow { opacity:1; filter:drop-shadow(0 0 10px var(--deng)) drop-shadow(0 0 24px var(--deng)); }
    .scene-sweep .progress-card { position:absolute; top:64px; padding:10px 16px; left:50%; transform:translateX(-50%); z-index:10; pointer-events:none; }
    .scene-sweep .hint { margin-top:12px; text-align:center; }
    @media (min-width:900px) {
      .scene-sweep .decor-tree { width:28vw; max-width:300px; }
      .scene-sweep .decor-lantern { width:10vw; max-width:100px; }
    }
    @media (prefers-reduced-motion:reduce) {
      .scene-sweep .lantern-glow { transition:none; }
    }
  `;

  // ---------- 工具 ----------
  const $ = (sel, el = document) => el.querySelector(sel);
  const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- 叶子形状预生成 ----------
  function buildLeafPaths() {
    const paths = { ginkgo: [], maple: [] };
    const g = new Path2D();
    // 银杏：扇形，中间裂口
    g.moveTo(0, -1);
    g.bezierCurveTo(0.6, -0.8, 1, -0.2, 1, 0.4);
    g.bezierCurveTo(0.8, 0.7, 0, 1, 0, 1);
    g.bezierCurveTo(0, 1, -0.8, 0.7, -1, 0.4);
    g.bezierCurveTo(-1, -0.2, -0.6, -0.8, 0, -1);
    paths.ginkgo.push(g);

    // 枫叶：掌状 5 裂
    for (let v = 0; v < 3; v++) {
      const m = new Path2D();
      const r = 1 + v * 0.15;
      m.moveTo(0, -r);
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + i * 2 * Math.PI / 5;
        const tipX = Math.cos(ang) * r;
        const tipY = Math.sin(ang) * r;
        const cp1a = Math.cos(ang - 0.4) * r * 0.45;
        const cp1b = Math.sin(ang - 0.4) * r * 0.45;
        const cp2a = Math.cos(ang + 0.4) * r * 0.45;
        const cp2b = Math.sin(ang + 0.4) * r * 0.45;
        m.bezierCurveTo(cp1a, cp1b, tipX, tipY, tipX, tipY);
        m.bezierCurveTo(tipX, tipY, cp2a, cp2b, 0, 0);
      }
      m.closePath();
      paths.maple.push(m);
    }
    return paths;
  }
  const LEAF_PATHS = buildLeafPaths();

  // ---------- 石板背景生成 ----------
  function generateStonePattern(w, h, seed) {
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const g = off.getContext('2d'); const r = rng(seed); const night = Y.period() === 'night', dusk = Y.period() === 'dusk';
    const base = night ? [58, 62, 70] : dusk ? [168, 150, 138] : [196, 188, 172];
    g.fillStyle = `rgb(${base.map(v => v - 30).join(',')})`; g.fillRect(0, 0, w, h);
    const rows = Math.ceil(h / 74);
    for (let i = 0; i < rows; i++) {
      const y0 = i * 74, off0 = (i % 2) * 48 - r() * 30; let x = off0 - 60;
      while (x < w + 40) {
        const sw = 70 + r() * 70, sh = 74; const v = (r() - 0.5) * 22;
        const c = base.map(k => Math.round(k + v + (r() - 0.5) * 6));
        g.fillStyle = `rgb(${c.join(',')})`;
        g.beginPath(); const p = 3; g.moveTo(x + p + r() * 3, y0 + p); g.lineTo(x + sw - p - r() * 3, y0 + p + r() * 2); g.lineTo(x + sw - p, y0 + sh - p - r() * 3); g.lineTo(x + p + r() * 2, y0 + sh - p); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(40,36,32,.22)'; g.lineWidth = 1.2; g.stroke();
        const gr = g.createLinearGradient(x, y0, x + sw, y0 + sh); gr.addColorStop(0, 'rgba(255,250,240,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = gr; g.fill();
        x += sw;
      }
    }
    // 苔痕沿石缝
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${night ? '60,80,70' : '86,104,84'},${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * w, Math.round(r() * rows) * 74 + (r() - 0.5) * 6, 4 + r() * 14, 2 + r() * 3, 0, 0, 7); g.fill(); }
    // 砂砾
    for (let i = 0; i < w * h / 160; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.05})`; g.fillRect(r() * w, r() * h, 1, 1); }
    // 树影（墨色斑驳）与暖光、暗角
    g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 26; i++) { const cx = w * (0.55 + r() * 0.6), cy = h * (r() * 0.55), rr = 30 + r() * 90; const sg = g.createRadialGradient(cx, cy, 0, cx, cy, rr); sg.addColorStop(0, 'rgba(40,50,46,.35)'); sg.addColorStop(1, 'rgba(40,50,46,0)'); g.fillStyle = sg; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
    g.globalCompositeOperation = 'source-over';
    const warm = g.createRadialGradient(w * 0.12, h * 0.3, 0, w * 0.12, h * 0.3, Math.max(w, h) * 0.6);
    warm.addColorStop(0, `rgba(233,170,90,${night ? 0.32 : dusk ? 0.22 : 0.1})`); warm.addColorStop(1, 'rgba(233,170,90,0)'); g.fillStyle = warm; g.fillRect(0, 0, w, h);
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(20,16,12,${night ? 0.55 : 0.28})`); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    return off;
  }

  // ---------- 场景逻辑 ----------
  let rafId = null;
  let resizeHandler = null;
  let periodCheckTimer = null;
  let windAmbient = null;
  let birdAmbient = null;
  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let cw = 0, ch = 0;
  let stonePattern = null;
  let leaves = [];
  let drag = { x: 0, y: 0, px: 0, py: 0, active: false, trail: [] };
  let lastSwish = 0;
  let progressEl = null;
  let countEl = null;
  let isNight = false;
  let cleaningUp = false;

  function spawnLeaves(count, bounds, r, falling) {
    const arr = [];
    const types = ['ginkgo', 'maple'];
    const colors = {
      ginkgo: ['#d9a93a', '#c8962e', '#e0b85a', '#b8862a'],
      maple:  ['#a8432c', '#b5523b', '#8f3a28', '#c46a3a', '#7a3a2a']
    };
    for (let i = 0; i < count; i++) {
      const type = types[r() * 2 | 0];
      const path = LEAF_PATHS[type][r() * LEAF_PATHS[type].length | 0];
      const scale = 14 + r() * 10;
      const color = colors[type][r() * colors[type].length | 0];
      // 首轮直接铺在地上；之后从上方飘落到地面
      const x = bounds.w * (0.06 + r() * 0.88);
      const ground = bounds.h * (0.2 + r() * 0.72);
      const y = falling ? -30 - r() * bounds.h * 0.6 : ground;
      arr.push({
        x, y,
        ground, vx: 0,
        vy: falling ? 0.6 + r() * 0.8 : 0,
        sway: r() * 6,
        rot: r() * Math.PI * 2,
        av: (r() - 0.5) * 0.02,
        type, path, scale, color,
        // 叶脉绘制参数
        veinColor: type === 'ginkgo' ? 'rgba(60,50,30,0.35)' : 'rgba(50,30,20,0.35)'
      });
    }
    return arr;
  }

  function drawLeaf(ctx, leaf) {
    ctx.save();
    ctx.translate(leaf.x, leaf.y);
    ctx.rotate(leaf.rot);
    ctx.scale(leaf.scale, leaf.scale);
    ctx.fillStyle = 'rgba(20,16,12,.22)'; ctx.translate(0.12, 0.16); ctx.fill(leaf.path); ctx.translate(-0.12, -0.16);
    // 叶片主体
    ctx.fillStyle = leaf.color;
    ctx.fill(leaf.path);
    // 叶脉
    ctx.strokeStyle = leaf.veinColor;
    ctx.lineWidth = 0.6 / leaf.scale;
    ctx.lineCap = 'round';
    if (leaf.type === 'ginkgo') {
      // 扇形平行叶脉
      for (let v = -0.9; v <= 0.9; v += 0.15) {
        ctx.beginPath();
        ctx.moveTo(v, -1);
        ctx.quadraticCurveTo(v * 0.6, 0, v * 0.3, 1);
        ctx.stroke();
      }
    } else {
      // 掌状叶脉
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + i * 2 * Math.PI / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 0.9, Math.sin(ang) * 0.9);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function updateLeaves(dt, bounds) {
    const remaining = [];
    const centerRect = {
      x: bounds.w * 0.1,
      y: bounds.h * 0.1,
      w: bounds.w * 0.8,
      h: bounds.h * 0.8
    };
    let inCenter = 0;
    for (const leaf of leaves) {
      // 物理
      if (leaf.y < leaf.ground && leaf.vy > 0.2 && !leaf.pushed) { // 飘落中
        leaf.x += Math.sin((leaf.y + leaf.sway * 40) / 50) * 0.5 * dt; leaf.av = 0.01;
        if (leaf.y + leaf.vy * dt >= leaf.ground) { leaf.vy = 0; leaf.av = 0; }
      } else { leaf.vx *= 0.9; leaf.vy *= 0.9; leaf.av *= 0.9; }
      leaf.x += leaf.vx * dt;
      leaf.y += leaf.vy * dt;
      leaf.rot += leaf.av * dt;

      // 拖拽影响
      if (drag.active) {
        const dx = leaf.x - drag.x;
        const dy = leaf.y - drag.y;
        const dist = Math.hypot(dx, dy);
        const influenceRadius = 100;
        if (dist < influenceRadius && dist > 1) {
          const force = (1 - dist / influenceRadius) * 1.8;
          leaf.pushed = true; leaf.vx += (dx / dist) * force * dt * 0.6;
          leaf.vy += (dy / dist) * force * dt * 0.6;
          leaf.av += (drag.x - drag.px) * 0.0008;
        }
      }

      // 边界：飘出屏幕视为扫走
      const margin = 80;
      if (leaf.x < -margin || leaf.x > bounds.w + margin || leaf.y > bounds.h + margin || (leaf.pushed && leaf.y < -margin)) {
        continue; // 移除
      }

      // 统计中心区
      if (leaf.x > centerRect.x && leaf.x < centerRect.x + centerRect.w &&
          leaf.y > centerRect.y && leaf.y < centerRect.y + centerRect.h) {
        inCenter++;
      }
      remaining.push(leaf);
    }
    leaves = remaining;
    return { total: leaves.length, inCenter };
  }

  function render() {
    if (!ctx || cleaningUp) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    // 石板背景
    if (stonePattern) ctx.drawImage(stonePattern, 0, 0, cw, ch);

    // 扫痕轨迹
    if (drag.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(100,90,80,0.18)';
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'multiply';
      ctx.beginPath();
      ctx.moveTo(drag.trail[0].x, drag.trail[0].y);
      for (let i = 1; i < drag.trail.length; i++) ctx.lineTo(drag.trail[i].x, drag.trail[i].y);
      ctx.stroke();
      ctx.restore();
    }

    // 叶子
    for (const leaf of leaves) drawLeaf(ctx, leaf);
  }

  function loop(ts) {
    if (cleaningUp) return;
    const dt = Math.min(32, ts - (loop.last || ts));
    loop.last = ts;
    const bounds = { w: cw, h: ch };
    const stats = updateLeaves(dt / 16.67, bounds); // dt 归一化到 60fps
    render();
    updateProgress(stats);
    checkComplete(stats);
    rafId = requestAnimationFrame(loop);
  }

  function updateProgress(stats) {
    if (!progressEl) return;
    const total = Math.max(1, initialCount);
    const pct = Math.max(0, Math.round((1 - stats.inCenter / total) * 100));
    progressEl.textContent = `扫净进度 ${pct}% · 中心剩余 ${stats.inCenter} 片`;
  }

  function checkComplete(stats) {
    const falling = leaves.some(l => l.vy > 0.2 && !l.pushed && l.y < l.ground);
    if (initialCount > 0 && !falling && stats.inCenter / initialCount <= 0.15) {
      onComplete();
    }
  }

  function onComplete() {
    if (cleaningUp) return;
    cleaningUp = true;
    cancelAnimationFrame(rafId); rafId = null;
    Y.ui.toast('扫净了，风又会送来新的。', 2600);
    Y.bump('sweeps', 1);
    updateCount();
    setTimeout(() => {
      cleaningUp = false;
      resetLeaves(true);
      rafId = requestAnimationFrame(loop);
    }, 3000);
  }

  let initialCount = 0, pt = null;
  function resetLeaves(falling) {
    const r = rng(Y.hash('sweep' + Date.now()));
    const count = 140 + Math.floor(r() * 61); // 140-200
    leaves = spawnLeaves(count, { w: cw, h: ch }, r, falling);
    initialCount = leaves.filter(l => l.ground > ch * 0.1 && l.ground < ch * 0.9).length;
  }

  function updateCount() {
    if (countEl) countEl.textContent = `已扫净 ${Y.state.sweeps || 0} 次`;
  }

  // ---------- 事件 ----------
  function onPointerDown(e) {
    drag.active = true;
    drag.x = e.clientX - canvas.getBoundingClientRect().left;
    drag.y = e.clientY - canvas.getBoundingClientRect().top;
    drag.px = drag.x; drag.py = drag.y;
    drag.trail = [{ x: drag.x, y: drag.y }];
    canvas.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e) {
    if (!drag.active) return;
    const rect = canvas.getBoundingClientRect();
    drag.px = drag.x; drag.py = drag.y;
    drag.x = e.clientX - rect.left;
    drag.y = e.clientY - rect.top;
    drag.trail.push({ x: drag.x, y: drag.y });
    if (drag.trail.length > 30) drag.trail.shift();

    const now = performance.now();
    if (now - lastSwish > 180) {
      Y.audio.swish(0.3, 0.08, 2500);
      lastSwish = now;
    }
  }
  function onPointerUp(e) {
    drag.active = false;
    drag.trail = [];
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
  }

  function onResize() {
    if (cleaningUp) return;
    const layer = canvas.parentElement;
    if (!layer) return;
    const rect = layer.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = Math.floor(rect.width);
    ch = Math.floor(rect.height);
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    stonePattern = generateStonePattern(cw, ch, Y.hash('sweep-stone'));
    // 叶子重新分布（保留数量）
    const r = rng(Y.hash('sweep-resize' + Date.now()));
    leaves = leaves.map(l => ({
      ...l,
      x: clamp(l.x, 0, cw),
      y: clamp(l.y, -100, ch + 100)
    }));

  }

  function checkPeriod() {
    const p = Y.period();
    const night = p === 'night';
    if (night !== isNight) {
      isNight = night;
      // 灯笼由 CSS 控制，仅需重启鸟鸣
      if (birdAmbient) { birdAmbient.stop(); birdAmbient = null; }
      if (p === 'dawn' || p === 'day') {
        birdAmbient = Y.audio.ambient('birds', 0.3);
      }
    }
  }

  // ---------- Mount / Unmount ----------
  function mount(root) {
    // 注入样式
    if (!document.getElementById(STYLE_ID)) {
      const st = document.createElement('style');
      st.id = STYLE_ID;
      st.dataset.scene = 'sweep';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    // 背景远山
    root.insertAdjacentHTML('afterbegin', Y.ui.landscape({
      seed: 'sweep',
      layers: 4,
      w: 1000,
      hgt: 600,
      horizon: 0.65,
      mist: true
    }));

    // 天气粒子
    cleaningUp = false; loop.last = 0;
    pt = Y.ui.particles(root);

    // 前景层
    const layer = document.createElement('div');
    layer.className = 'layer';
    root.appendChild(layer);

    // Canvas
    canvas = document.createElement('canvas');
    canvas.id = 'sweep-canvas';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d');

    // 装饰 SVG：树冠 + 灯笼
    const decorSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    decorSvg.setAttribute('class', 'decor decor-tree');
    decorSvg.setAttribute('viewBox', '0 0 200 260');
    decorSvg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    decorSvg.innerHTML = `
      <defs>
        <linearGradient id="leafGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7a8a5a"/><stop offset="100%" stop-color="#4a5a3a"/>
        </linearGradient>
        <radialGradient id="lanternGlow" cx="50%" cy="40%" r="50%">
          <stop offset="0%" stop-color="var(--deng)" stop-opacity="0.6"/>
          <stop offset="70%" stop-color="var(--deng)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g filter="url(#inkblur)" opacity=".78">
        <ellipse cx="120" cy="70" rx="90" ry="56" fill="var(--m3)" opacity=".55"/>
        <ellipse cx="70" cy="110" rx="62" ry="40" fill="var(--m3)" opacity=".5"/>
        <ellipse cx="160" cy="130" rx="60" ry="42" fill="var(--m2)" opacity=".55"/>
        <ellipse cx="110" cy="150" rx="46" ry="30" fill="var(--m3)" opacity=".45"/>
      </g>
      <path d="M200 30 Q150 70 140 120 Q130 170 150 260" stroke="var(--ink)" stroke-width="9" fill="none" stroke-linecap="round" opacity=".85"/>
      <path d="M146 110 Q100 100 70 118 M150 80 Q180 60 196 64" stroke="var(--ink)" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>
    `;
    layer.appendChild(decorSvg);

    const lanternSvg = Y.ui.h(Y.ui.stoneLantern({ cls: 'decor decor-lantern' }));
    layer.appendChild(lanternSvg);

    // 进度卡片
    const card = document.createElement('div');
    card.className = 'card progress-card serif';
    card.style.minWidth = '180px';
    card.innerHTML = `<div id="sweep-progress" class="hint">扫净进度 0%</div><div id="sweep-count" class="small muted" style="margin-top:6px;text-align:center">已扫净 0 次</div>`;
    layer.appendChild(card);
    progressEl = $('#sweep-progress', card);
    countEl = $('#sweep-count', card);
    updateCount();

    // 初始化 Canvas
    onResize();
    resetLeaves();

    // 音频
    windAmbient = Y.audio.ambient('wind', 0.3);
    if (Y.period() === 'dawn' || Y.period() === 'day') {
      birdAmbient = Y.audio.ambient('birds', 0.3);
    }

    // 事件
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    resizeHandler = onResize;
    window.addEventListener('resize', resizeHandler);

    periodCheckTimer = setInterval(checkPeriod, 1000);

    rafId = requestAnimationFrame(loop);
  }

  function unmount() {
    cleaningUp = true;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (resizeHandler) { window.removeEventListener('resize', resizeHandler); resizeHandler = null; }
    if (periodCheckTimer) { clearInterval(periodCheckTimer); periodCheckTimer = null; }
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    }
    if (pt) { pt.stop(); pt = null; }
    if (windAmbient) { windAmbient.stop(); windAmbient = null; }
    if (birdAmbient) { birdAmbient.stop(); birdAmbient = null; }
    // 样式清理留给路由统一处理，但保险起见移除
    const st = document.getElementById(STYLE_ID);
    if (st) st.remove();
    // 清理引用
    canvas = null; ctx = null; stonePattern = null; leaves = [];
    drag = { x: 0, y: 0, px: 0, py: 0, active: false, trail: [] };
    progressEl = null; countEl = null; isNight = false;
  }

  // ---------- 注册 ----------
  Y.scene({
    id: 'sweep',
    name: '庭院·扫叶',
    mount,
    unmount
  });
})();
