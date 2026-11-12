```js
/* 山中半日·云栖小院 — 钟楼·晨钟暮鼓 */
(function () {
  'use strict';

  const Y = window.Y;
  if (!Y || !Y.scene) return;

  // ---------- 样式注入 ----------
  const styleId = 'scene-bell-style';
  function injectStyle() {
    if (document.getElementById(styleId)) return;
    const css = `
      .scene-bell { display:flex; flex-direction:column; align-items:center; justify-content:flex-start; }
      .scene-bell .landscape { z-index:0; }
      .scene-bell .fx { z-index:1; }
      .scene-bell .layer { position:relative; z-index:6; width:100%; max-width:720px; margin:0 auto; padding-top:2vh; display:flex; flex-direction:column; align-items:center; gap:1.5rem; }
      .scene-bell .tower-wrap { position:relative; width:100%; max-width:360px; aspect-ratio: 3/5; }
      .scene-bell .tower-svg { width:100%; height:100%; display:block; filter: drop-shadow(0 4px 12px rgba(0,0,0,.15)); }
      .scene-bell .tower-svg * { transition: transform .6s cubic-bezier(.2,.8,.2,1); }
      /* 撞木摆动 */
      .scene-bell .striker { transform-origin: center top; }
      .scene-bell .striker.swing { animation: bellSwing .9s cubic-bezier(.2,.8,.2,1); }
      @keyframes bellSwing {
        0%   { transform: rotate(0deg); }
        20%  { transform: rotate(22deg); }
        40%  { transform: rotate(-18deg); }
        60%  { transform: rotate(12deg); }
        80%  { transform: rotate(-6deg); }
        100% { transform: rotate(0deg); }
      }
      /* 钟体微晃 */
      .scene-bell .bell-body { transform-origin: center -40px; }
      .scene-bell .bell-body.shake { animation: bellShake 1.2s cubic-bezier(.2,.8,.2,1); }
      @keyframes bellShake {
        0%   { transform: rotate(0deg); }
        15%  { transform: rotate(3deg); }
        30%  { transform: rotate(-2.5deg); }
        45%  { transform: rotate(1.5deg); }
        60%  { transform: rotate(-1deg); }
        100% { transform: rotate(0deg); }
      }
      /* 鼓槌敲击 */
      .scene-bell .drumstick { transform-origin: bottom center; }
      .scene-bell .drumstick.hit { animation: drumHit .35s ease-out; }
      @keyframes drumHit {
        0%   { transform: rotate(-10deg); }
        50%  { transform: rotate(25deg); }
        100% { transform: rotate(-10deg); }
      }
      /* 鼓面震动 */
      .scene-bell .drum-skin.hit { animation: drumVibrate .6s ease-out; }
      @keyframes drumVibrate {
        0%   { transform: scale(1); }
        20%  { transform: scale(1.02, 0.98); }
        40%  { transform: scale(0.99, 1.01); }
        60%  { transform: scale(1.005, 0.995); }
        100% { transform: scale(1); }
      }
      /* 涟漪 */
      .scene-bell .ripple { pointer-events:none; }
      .scene-bell .ripple circle { transform-origin: center; animation: rippleAnim 2.2s ease-out forwards; }
      @keyframes rippleAnim {
        0%   { transform: scale(0); opacity: .45; }
        100% { transform: scale(6); opacity: 0; }
      }
      .scene-bell .ctrl { display:flex; align-items:center; gap:.6rem; flex-wrap:wrap; justify-content:center; padding:.2rem .6rem; background:var(--card); border:1px solid var(--line); border-radius:999px; backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); }
      .scene-bell .ctrl button { background:none; border:0; font:inherit; color:var(--fg); padding:.2rem .6rem; border-radius:999px; opacity:.7; transition:opacity .2s, background .2s; }
      .scene-bell .ctrl button.active { opacity:1; background:var(--dai); color:var(--paper); }
      .scene-bell .count { font-family:var(--serif); font-size:1.1rem; letter-spacing:.08em; color:var(--ink2); }
      .scene-bell .hint { font-size:.75rem; letter-spacing:.12em; opacity:.6; text-align:center; padding:0 .5rem; }
      @media (prefers-reduced-motion:reduce) {
        .scene-bell .striker.swing, .scene-bell .bell-body.shake, .scene-bell .drumstick.hit, .scene-bell .drum-skin.hit, .scene-bell .ripple circle { animation:none!important; }
      }
    `;
    const st = document.createElement('style');
    st.id = styleId;
    st.dataset.scene = 'bell';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // ---------- SVG 生成 ----------
  // 视图框 300x500，钟楼简笔画风格
  function buildTowerSVG(mode) {
    // mode: 'bell' | 'drum'
    const isBell = mode === 'bell';
    // 颜色使用 CSS 变量，在 SVG 内通过 currentColor 继承，或直接填 var()
    // 这里用 currentColor 技巧：在 .tower-svg 上设置 color: var(--ink) 等，但 SVG 内部不直接支持 var()，改用 style 填充
    // 我们在 SVG 上设置 style="color:var(--ink); --zhu:var(--zhu); --deng:var(--deng)" 然后用 currentColor 和 var()
    // 但为简化，直接在 path 上用 fill="var(--ink)" 等，现代浏览器支持 SVG 内部 var()（需在同一 shadow DOM 或全局定义）。我们在 style 中已定义了 --ink 等全局变量，SVG 内联可直接使用。
    return `
<svg class="tower-svg" viewBox="0 0 300 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${isBell ? '青铜钟与撞木' : '大鼓与鼓槌'}">
  <defs>
    <linearGradient id="woodGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--dai)" stop-opacity=".6"/>
      <stop offset="100%" stop-color="var(--ink)" stop-opacity=".3"/>
    </linearGradient>
    <linearGradient id="bellGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8b6b4a"/>
      <stop offset="100%" stop-color="#4a3a2a"/>
    </linearGradient>
    <linearGradient id="drumGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#7a4a2e"/>
      <stop offset="100%" stop-color="#3d2416"/>
    </linearGradient>
    <filter id="inkblur"><feGaussianBlur stdDeviation="1.5"/></filter>
  </defs>
  <!-- 柱子与屋檐 -->
  <g class="structure" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".85">
    <!-- 四根立柱 -->
    <path d="M60,460 L60,120" />
    <path d="M240,460 L240,120" />
    <path d="M90,460 L90,160" />
    <path d="M210,460 L210,160" />
    <!-- 横梁 -->
    <path d="M60,120 L240,120" />
    <path d="M60,160 L240,160" />
    <!-- 屋檐 -->
    <path d="M40,100 Q150,60 260,100" stroke-width="3" fill="url(#woodGrad)" opacity=".9"/>
    <path d="M45,110 Q150,80 255,110" stroke-width="1.5" stroke="var(--ink)" fill="none" opacity=".6"/>
    <!-- 斗拱简化 -->
    <g stroke-width="1.5" opacity=".7">
      <path d="M70,120 L70,110 Q80,105 85,110 L85,120"/>
      <path d="M230,120 L230,110 Q220,105 215,110 L215,120"/>
      <path d="M100,160 L100,150 Q110,145 115,150 L115,160"/>
      <path d="M200,160 L200,150 Q190,145 185,150 L185,160"/>
    </g>
  </g>

  ${isBell ? `
  <!-- 悬挂青铜钟 -->
  <g class="bell-group" transform="translate(150, 165)">
    <!-- 钟绳 -->
    <path class="bell-rope" d="M0,-40 L0,0" stroke="var(--dai)" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    <!-- 撞木（横吊原木） -->
    <g class="striker" transform="translate(-70, -30)">
      <rect x="-65" y="-8" width="130" height="16" rx="8" fill="url(#woodGrad)" stroke="var(--ink)" stroke-width="1"/>
      <circle cx="-65" cy="0" r="8" fill="url(#woodGrad)"/>
      <circle cx="65" cy="0" r="8" fill="url(#woodGrad)"/>
      <!-- 悬挂绳 -->
      <path d="M-65,-8 L-65,-30" stroke="var(--dai)" stroke-width="1.5" opacity=".7"/>
      <path d="M65,-8 L65,-30" stroke="var(--dai)" stroke-width="1.5" opacity=".7"/>
    </g>
    <!-- 钟体 -->
    <g class="bell-body" transform="translate(0,0)">
      <path d="M-80,0 Q-80,-40 -40,-60 L40,-60 Q80,-40 80,0 L80,80 Q60,110 -60,110 L-80,80 Z" fill="url(#bellGrad)" stroke="var(--ink)" stroke-width="1.5"/>
      <ellipse cx="0" cy="-60" rx="40" ry="6" fill="#5a4532" opacity=".8"/>
      <!-- 钟纹 -->
      <g stroke="var(--zhu)" stroke-width="1.5" opacity=".6" fill="none">
        <path d="M-60,10 L60,10"/>
        <path d="M-55,35 L55,35"/>
      </g>
      <!-- 钟钩 -->
      <path d="M-10,-70 Q0,-80 10,-70" stroke="var(--ink)" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
  </g>
  ` : `
  <!-- 架上大鼓 -->
  <g class="drum-group" transform="translate(150, 280)">
    <!-- 鼓架 -->
    <g fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" opacity=".8">
      <path d="M-90,80 L-90,-40" />
      <path d="M90,80 L90,-40" />
      <path d="M-90,-40 L90,-40" />
      <path d="M-90,20 L90,20" stroke-width="2" stroke-dasharray="8 4" opacity=".5"/>
    </g>
    <!-- 鼓身 -->
    <g class="drum-body">
      <ellipse class="drum-skin" cx="0" cy="-10" rx="85" ry="18" fill="url(#drumGrad)" stroke="var(--ink)" stroke-width="2"/>
      <path d="M-85,-10 L-85,70" stroke="var(--ink)" stroke-width="2" fill="none"/>
      <path d="M85,-10 L85,70" stroke="var(--ink)" stroke-width="2" fill="none"/>
      <path d="M-85,70 Q0,90 85,70" stroke="var(--ink)" stroke-width="2" fill="none"/>
      <!-- 鼓钉装饰 -->
      <g fill="var(--deng)" opacity=".9">
        <circle cx="-60" cy="5" r="3"/>
        <circle cx="60" cy="5" r="3"/>
        <circle cx="0" cy="-20" r="3"/>
      </g>
    </g>
    <!-- 鼓槌（双） -->
    <g class="drumsticks">
      <g class="drumstick" transform="translate(-110, -60) rotate(-10)">
        <path d="M0,0 L0,70" stroke="var(--dai)" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="0" cy="0" rx="8" ry="12" fill="url(#woodGrad)"/>
      </g>
      <g class="drumstick" transform="translate(110, -60) rotate(10)">
        <path d="M0,0 L0,70" stroke="var(--dai)" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="0" cy="0" rx="8" ry="12" fill="url(#woodGrad)"/>
      </g>
    </g>
  </g>
  `}

  <!-- 涟漪层（点击时动态插入 circle） -->
  <g class="ripple-layer" pointer-events="none"></g>
</svg>`;
  }

  // ---------- 场景注册 ----------
  Y.scene({
    id: 'bell',
    name: '钟楼·晨钟暮鼓',
    mount(root) {
      injectStyle();

      // 背景远山
      root.insertAdjacentHTML('afterbegin', Y.ui.landscape({ seed: 'bell', layers: 4, horizon: 0.6 }));
      // 天气粒子
      const particles = Y.ui.particles(root);

      // 前景层
      const layer = document.createElement('div');
      layer.className = 'layer';
      root.appendChild(layer);

      // 状态
      let mode = 'bell'; // 'bell' | 'drum'
      let lastStrike = 0;
      const COOLDOWN = 1200; // ms
      let ambientHandle = null;
      let periodCheckTimer = null;

      // 初始模式由时段决定
      const initialMode = (Y.period() === 'dawn' || Y.period() === 'day') ? 'bell' : 'drum';
      mode = initialMode;

      // 渲染塔体 SVG
      function renderTower() {
        layer.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'tower-wrap';
        wrap.innerHTML = buildTowerSVG(mode);
        layer.appendChild(wrap);

        // UI 控制栏
        const ctrl = document.createElement('div');
        ctrl.className = 'ctrl';
        ctrl.innerHTML = `
          <button type="button" data-mode="bell" class="${mode === 'bell' ? 'active' : ''}" aria-pressed="${mode === 'bell'}">钟</button>
          <span class="count" aria-live="polite">今日 ${getTodayCount()} 响</span>
          <button type="button" data-mode="drum" class="${mode === 'drum' ? 'active' : ''}" aria-pressed="${mode === 'drum'}">鼓</button>
        `;
        layer.appendChild(ctrl);

        // 底部提示
        const hint = document.createElement('p');
        hint.className = 'hint';
        hint.textContent = '晨昏各有其声，敲一下，听它慢慢散开。';
        layer.appendChild(hint);

        // 绑定切换按钮
        ctrl.querySelectorAll('[data-mode]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (btn.dataset.mode !== mode) {
              mode = btn.dataset.mode;
              Y.audio.tone(520, 0.08, 0.06);
              renderTower(); // 重渲染 SVG 与 UI
            }
          });
        });

        // 绑定敲击区域
        const svg = wrap.querySelector('.tower-svg');
        if (svg) {
          svg.style.touchAction = 'none';
          svg.addEventListener('pointerdown', onStrike);
        }

        // 空格键
        window.addEventListener('keydown', onKeyDown);
      }

      // 获取今日计数
      function getTodayCount() {
        const today = Y.dayStr();
        if (Y.state.bell.date !== today) return 0;
        return Y.state.bell.n || 0;
      }

      // 更新计数显示
      function updateCountDisplay() {
        const el = layer.querySelector('.count');
        if (el) el.textContent = `今日 ${getTodayCount()} 响`;
      }

      // 敲击处理
      function onStrike(e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const now = Date.now();
        if (now - lastStrike < COOLDOWN) {
          Y.ui.toast('等余音散去');
          return;
        }
        lastStrike = now;
        doStrike();
      }

      function onKeyDown(e) {
        if (e.code === 'Space' && !e.repeat) {
          e.preventDefault();
          onStrike({ pointerType: 'keyboard' });
        }
      }

      // 执行敲击：动画 + 声音 + 统计
      function doStrike() {
        const svg = layer.querySelector('.tower-svg');
        if (!svg) return;

        // 触发动画
        if (mode === 'bell') {
          const striker = svg.querySelector('.striker');
          const bellBody = svg.querySelector('.bell-body');
          if (striker) { striker.classList.add('swing'); setTimeout(() => striker.classList.remove('swing'), 900); }
          if (bellBody) { bellBody.classList.add('shake'); setTimeout(() => bellBody.classList.remove('shake'), 1200); }
          Y.audio.bell(0.7);
        } else {
          const sticks = svg.querySelectorAll('.drumstick');
          const skin = svg.querySelector('.drum-skin');
          sticks.forEach(s => { s.classList.add('hit'); setTimeout(() => s.classList.remove('hit'), 350); });
          if (skin) { skin.classList.add('hit'); setTimeout(() => skin.classList.remove('hit'), 600); }
          Y.audio.drum(0.8);
        }

        // 涟漪：从 SVG 中心扩散 3 圈
        spawnRipples(svg);

        // 统计
        const today = Y.dayStr();
        if (Y.state.bell.date !== today) Y.state.bell = { date: today, n: 0 };
        Y.state.bell.n++;
        Y.state.bellTotal = (Y.state.bellTotal || 0) + 1;
        Y.state.interactions++;
        Y.save();
        updateCountDisplay();
      }

      // 涟漪生成
      function spawnRipples(svg) {
        const layerG = svg.querySelector('.ripple-layer');
        if (!layerG) return;
        const cx = 150, cy = mode === 'bell' ? 165 : 270; // 近似中心
        for (let i = 0; i < 3; i++) {
          const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          circle.setAttribute('cx', cx);
          circle.setAttribute('cy', cy);
          circle.setAttribute('r', '1');
          circle.setAttribute('fill', 'none');
          circle.setAttribute('stroke', 'var(--ink)');
          circle.setAttribute('stroke-width', '1.5');
          circle.setAttribute('opacity', '0.45');
          circle.style.animationDelay = `${i * 0.15}s`;
          layerG.appendChild(circle);
          circle.addEventListener('animationend', () => circle.remove(), { once: true });
        }
      }

      // 环境音
      ambientHandle = Y.audio.ambient('wind', 0.3);

      // 定时检查时段变化（可选，若用户手动切换则不再自动切换）
      // 这里不自动切换，尊重用户选择；仅在挂载时按时段初始化。

      // 初始渲染
      renderTower();

      // ---------- 卸载清理 ----------
      root._bellCleanup = function () {
        if (ambientHandle) { ambientHandle.stop(); ambientHandle = null; }
        if (periodCheckTimer) { clearInterval(periodCheckTimer); periodCheckTimer = null; }
        window.removeEventListener('keydown', onKeyDown);
        // SVG 内部 pointerdown 会随 root 移除自动解绑
        particles.stop();
      };
    },
    unmount() {
      // root 已在 route() 中被清空，但我们在 mount 时挂载了清理函数到 root._bellCleanup
      // 这里由 core.js 的 route() 调用 unmount，此时 root 仍在 DOM 中
      const root = document.querySelector('.scene-bell');
      if (root && root._bellCleanup) root._bellCleanup();
    }
  });
})();
```