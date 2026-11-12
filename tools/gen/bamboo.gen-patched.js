/* 竹林·听雨 场景模块 */
(function () {
  'use strict';

  /* ---------- SVG 资源 ---------- */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const bambooSVG = (w, h) => {
    const r = Y.rng(Y.hash('bamboo' + w + h));
    const layers = 5;
    let svg = `<svg class="bamboo-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>`;
    // 渐变：远->近
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1);
      const c1 = `hsl(${150 - k * 20}, ${30 - k * 15}%, ${45 - k * 25}%)`;
      const c2 = `hsl(${150 - k * 20}, ${30 - k * 15}%, ${30 - k * 15}%)`;
      svg += `<linearGradient id="bambooGrad${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient>`;
    }
    svg += `</defs>`;
    // 竹竿与叶丛
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1);
      const count = 3 + Math.floor(k * 6);
      const opacity = 0.15 + k * 0.25;
      const swayDur = 4 + k * 3;
      const swayDelay = r() * 5;
      svg += `<g class="bamboo-layer" style="opacity:${opacity};animation:sway ${swayDur}s ease-in-out infinite ${swayDelay}s alternate;" data-depth="${k}">`;
      for (let j = 0; j < count; j++) {
        const x = (w * 0.08) + (j / Math.max(1, count - 1)) * (w * 0.84) + (r() - 0.5) * 20;
        const baseY = h * (0.55 + k * 0.35);
        const poleH = h * (0.45 + k * 0.3);
        const poleW = 2 + k * 4;
        // 竹竿
        svg += `<path d="M${x} ${baseY} Q${x - poleW * 0.3} ${baseY - poleH * 0.3} ${x + (r()-0.5)*poleW} ${baseY - poleH} Q${x + poleW * 0.3} ${baseY - poleH * 0.7} ${x} ${baseY - poleH * 0.9}" fill="none" stroke="url(#bambooGrad${i})" stroke-width="${poleW}" stroke-linecap="round"/>`;
        // 节
        for (let n = 1; n < 5; n++) {
          const ny = baseY - poleH * n * 0.22;
          svg += `<ellipse cx="${x}" cy="${ny}" rx="${poleW * 0.7}" ry="${poleW * 0.4}" fill="url(#bambooGrad${i})" opacity="0.6"/>`;
        }
        // 叶丛
        const leafCount = 6 + Math.floor(k * 8);
        for (let l = 0; l < leafCount; l++) {
          const lx = x + (r() - 0.5) * poleW * 6;
          const ly = baseY - poleH * (0.15 + r() * 0.7);
          const len = 15 + r() * 25 * (1 + k);
          const ang = (r() - 0.5) * 1.2;
          svg += `<path class="bamboo-leaf" d="M${lx} ${ly} Q${lx + Math.cos(ang)*len} ${ly + Math.sin(ang)*len} ${lx + Math.cos(ang)*len*1.2} ${ly + Math.sin(ang)*len*0.8} Q${lx + Math.cos(ang)*len*0.6} ${ly + Math.sin(ang)*len*0.4} ${lx} ${ly}" fill="url(#bambooGrad${i})" style="transform-origin:${lx}px ${ly}px;animation:leafFlutter ${1.5 + r()*2}s ease-in-out infinite ${r()*3}s alternate;"/>`;
        }
      }
      svg += `</g>`;
    }
    svg += `</svg>`;
    return svg;
  };

  const windChimeSVG = () => `
    <svg class="wind-chime" viewBox="0 0 60 120" aria-hidden="true" xmlns="${SVG_NS}">
      <defs>
        <linearGradient id="chimeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="var(--deng)"/><stop offset="100%" stop-color="var(--zhu)"/>
        </linearGradient>
      </defs>
      <line x1="30" y1="0" x2="30" y2="22" stroke="var(--fg)" stroke-opacity=".5" stroke-width="1.2"/>
      <path d="M30 22 Q40 22 41 34 L44 56 Q45 60 48 61 L12 61 Q15 60 16 56 L19 34 Q20 22 30 22 Z" fill="#55685f" stroke="#2c3733" stroke-width="1"/>
      <path d="M22 34 Q21 48 19 58" stroke="#a9bdb2" stroke-opacity=".45" stroke-width="2" fill="none"/>
      <rect x="11" y="60" width="38" height="3" rx="1.5" fill="#2c3733"/>
      <line class="chime-tongue" x1="30" y1="50" x2="30" y2="76" stroke="#2c3733" stroke-width="1.5"/><circle cx="30" cy="70" r="3" fill="#2c3733"/>
      <path class="chime-card" d="M24 78 H36 V114 L30 110 L24 114 Z" fill="#efe6d4" stroke="var(--zhu)" stroke-opacity=".5" stroke-width=".8"/>
      <text x="30" y="90" text-anchor="middle" font-family="Songti SC,Noto Serif SC,serif" font-size="8" fill="#5a3e2a" writing-mode="tb" opacity=".8">听雨</text>
    </svg>
  `;

  const puddleSVG = (w, h) => `
    <svg class="puddles" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" xmlns="${SVG_NS}">
      <defs>
        <radialGradient id="rippleGrad" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
          <stop offset="0%" stop-color="var(--deng)" stop-opacity="0"/><stop offset="70%" stop-color="var(--deng)" stop-opacity="0.15"/><stop offset="100%" stop-color="var(--deng)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${Array.from({length: 6}, (_, i) => {
        const r = Y.rng(Y.hash('puddle' + i));
        const cx = w * (0.15 + r() * 0.7);
        const cy = h * (0.7 + r() * 0.25);
        const rx = 20 + r() * 40;
        const ry = 8 + r() * 12;
        const delay = r() * 4;
        const dur = 3 + r() * 3;
        return `<ellipse class="puddle" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="var(--ink)" opacity="0.15"/>
                <ellipse class="ripple" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#rippleGrad)" style="animation:ripple ${dur}s ease-out infinite ${delay}s;"/>`;
      }).join('')}
    </svg>
  `;

  /* ---------- 样式字符串 ---------- */
  const STYLE_ID = 'scene-bamboo-style';
  const CSS = `
  .scene-bamboo .bamboo-svg { position:absolute; inset:0; width:100%; height:100%; z-index:1; pointer-events:none; }
  .scene-bamboo .bamboo-layer { transform-origin: center bottom; will-change: transform; }
  .scene-bamboo .bamboo-leaf { transform-origin: center top; will-change: transform; }
  @keyframes sway { 0% { transform: rotate(-0.8deg); } 100% { transform: rotate(0.8deg); } }
  @keyframes leafFlutter { 0% { transform: rotate(-3deg) scaleY(1); } 100% { transform: rotate(3deg) scaleY(1.02); } }

  .scene-bamboo .wind-chime { position:absolute; right:min(5vw, 40px); top:calc(64px + min(5vh, 60px)); width:min(18vw, 70px); height:auto; z-index:6; transform-origin: 50% 15%; animation:chimeSwing 6s ease-in-out infinite; pointer-events:none; filter: drop-shadow(0 4px 12px var(--glow)); }
  .scene-bamboo .wind-chime.ring { animation:chimeRing 0.6s ease-out 3; }
  @keyframes chimeSwing { 0%,100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
  @keyframes chimeRing { 0% { transform: rotate(0); } 20% { transform: rotate(12deg); } 40% { transform: rotate(-10deg); } 60% { transform: rotate(6deg); } 80% { transform: rotate(-3deg); } 100% { transform: rotate(0); } }

  .scene-bamboo .puddles { position:absolute; left:0; bottom:0; width:100%; height:45%; z-index:2; pointer-events:none; opacity:0.6; }
  .scene-bamboo .ripple { transform-origin: center; transform: scale(0); opacity: 0; will-change: transform, opacity; }
  @keyframes ripple { 0% { transform: scale(0); opacity: 0.4; } 100% { transform: scale(2.5); opacity: 0; } }

  .scene-bamboo .layer { position:relative; z-index:6; display:flex; flex-direction:column; height:100%; justify-content:flex-end; padding-bottom:calc(44px + var(--safe-b) + 20px); align-items:center; pointer-events:none; }
  .scene-bamboo .control-card { pointer-events:auto; width:min(92vw, 420px); margin-bottom:12px; animation:cardIn 0.8s ease-out forwards; opacity:0; transform:translateY(20px); }
  @keyframes cardIn { to { opacity:1; transform:none; } }
  .scene-bamboo .control-card .serif { font-size:16px; letter-spacing:.15em; margin-bottom:8px; color:var(--ink); }
  .scene-bamboo .rain-slider { display:flex; align-items:center; gap:12px; margin:12px 0; }
  .scene-bamboo .rain-slider input[type=range] { flex:1; accent-color:var(--dai); height:4px; }
  .scene-bamboo .rain-slider span { font-family:var(--serif); font-size:14px; min-width:2.5em; text-align:right; color:var(--ink2); }
  .scene-bamboo .stat-line { text-align:center; margin-top:8px; font-size:13px; color:var(--muted); }
  .scene-bamboo .stat-line .serif { color:var(--dai); font-size:15px; }
  .scene-bamboo .timer-host { width:100%; margin-top:12px; }
  `;

  /* ---------- 场景逻辑 ---------- */
  let rainParticles = null;
  let rainAmbient = null;
  let windAmbient = null;
  let chimeTimer = null;
  let chimeEl = null;
  let resizeHandler = null;
  let styleEl = null;
  let currentRainValue = 0.5;

  function triggerChime() {
    if (!chimeEl) return;
    Y.audio.chime(0.18);
    chimeEl.classList.remove('ring');
    // 强制回流重启动画
    void chimeEl.offsetWidth;
    chimeEl.classList.add('ring');
  }

  function updateRain(v) {
    currentRainValue = Math.max(0, Math.min(1, v));
    if (rainAmbient) rainAmbient.set(currentRainValue);
    if (rainParticles) rainParticles.set(currentRainValue);
    // 更新滑块旁数值显示
    const valEl = document.querySelector('.scene-bamboo .rain-value');
    if (valEl) valEl.textContent = Math.round(currentRainValue * 100) + '%';
  }

  function onTimerDone(min, full) {
    if (full) {
      Y.state.rainMin = (Y.state.rainMin || 0) + min;
      Y.state.interactions = (Y.state.interactions || 0) + 1;
      Y.save();
      Y.ui.toast(`听雨 ${min} 分钟，心静如水`);
      // 更新统计显示
      const statEl = document.querySelector('.scene-bamboo .stat-value');
      if (statEl) statEl.textContent = Y.state.rainMin;
    }
  }

  function mount(root) {
    // 注入样式
    if (!document.getElementById(STYLE_ID)) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.dataset.scene = 'bamboo';
      styleEl.textContent = CSS;
      document.head.appendChild(styleEl);
    }

    // 背景远山
    root.insertAdjacentHTML('afterbegin', Y.ui.landscape({ seed: 'bamboo', layers: 4, horizon: 0.55 }));

    // 竹林 SVG (Canvas 尺寸自适应)
    const svgWrap = document.createElement('div');
    svgWrap.className = 'bamboo-wrap';
    svgWrap.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden;';
    root.appendChild(svgWrap);
    // 初始绘制
    const drawBamboo = () => {
      const rect = root.getBoundingClientRect();
      svgWrap.innerHTML = bambooSVG(rect.width, rect.height);
    };
    drawBamboo();
    resizeHandler = () => drawBamboo();
    window.addEventListener('resize', resizeHandler);

    // 雨粒子
    rainParticles = Y.ui.particles(root, 'rain', { density: currentRainValue });

    // 地面水洼
    const puddleWrap = document.createElement('div');
    puddleWrap.className = 'puddle-wrap';
    puddleWrap.style.cssText = 'position:absolute;left:0;bottom:0;width:100%;height:45%;z-index:2;pointer-events:none;';
    const rect = root.getBoundingClientRect();
    puddleWrap.innerHTML = puddleSVG(rect.width, rect.height);
    root.appendChild(puddleWrap);

    // 前景交互层
    const layer = document.createElement('div');
    layer.className = 'layer';
    root.appendChild(layer);

    // 风铃
    chimeEl = document.createElement('div');
    chimeEl.className = 'wind-chime';
    chimeEl.innerHTML = windChimeSVG();
    layer.appendChild(chimeEl);

    // 控制卡片
    const card = document.createElement('div');
    card.className = 'control-card card';
    const isClear = Y.weather() === 'clear';
    const title = isClear ? '竹间细雨' : '竹林·听雨';
    card.innerHTML = `
      <div class="serif">${Y.ui.esc(title)}</div>
      <div class="rain-slider">
        <span class="muted small">雨量</span>
        <input type="range" min="0" max="1" step="0.01" value="${currentRainValue}" class="rain-input" aria-label="雨量大小">
        <span class="rain-value serif">${Math.round(currentRainValue * 100)}%</span>
      </div>
      <div class="stat-line">累计听雨 <span class="stat-value serif">${Y.state.rainMin || 0}</span> 分钟</div>
      <div class="timer-host"></div>
    `;
    layer.appendChild(card);

    // 滑块事件
    const slider = card.querySelector('.rain-input');
    slider.addEventListener('input', e => updateRain(+e.target.value));

    // 计时器
    const timerHost = card.querySelector('.timer-host');
    Y.ui.timer(timerHost, {
      options: [3, 5, 10],
      label: '听雨',
      onDone: onTimerDone
    });

    // 音频启动
    rainAmbient = Y.audio.ambient('rain', currentRainValue);
    windAmbient = Y.audio.ambient('wind', 0.2);

    // 风铃定时器
    const scheduleChime = () => {
      const delay = 6000 + Math.random() * 9000; // 6-15s
      chimeTimer = setTimeout(() => {
        triggerChime();
        scheduleChime();
      }, delay);
    };
    scheduleChime();

    // 交互统计（首次拖动滑块）
    let interacted = false;
    slider.addEventListener('pointerup', () => {
      if (!interacted) {
        interacted = true;
        Y.bump('interactions');
      }
    }, { once: true });
  }

  function unmount() {
    // 清理定时器
    if (chimeTimer) clearTimeout(chimeTimer);
    chimeTimer = null;

    // 停止音频
    if (rainAmbient) { rainAmbient.stop(); rainAmbient = null; }
    if (windAmbient) { windAmbient.stop(); windAmbient = null; }

    // 停止粒子
    if (rainParticles) { rainParticles.stop(); rainParticles = null; }

    // 移除事件监听
    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;

    // 移除样式
    if (styleEl && styleEl.parentNode) {
      styleEl.remove();
      styleEl = null;
    }
  }

  /* ---------- 注册 ---------- */
  Y.scene({
    id: 'bamboo',
    name: '竹林·听雨',
    mount,
    unmount
  });

})();
