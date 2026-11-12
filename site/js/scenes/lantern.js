/* 云栖小院 · 场景：山顶·放灯 */
(function () {
  'use strict';

  /* ---------- 样式注入 ---------- */
  const STYLE_ID = 'style-scene-lantern';
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.dataset.scene = 'lantern';
    style.textContent = `
      .scene-lantern .layer{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:calc(100dvh - 120px);padding-bottom:20vh;gap:16px;position:relative;z-index:6}
      .scene-lantern .far{position:absolute;width:6px;height:8px;border-radius:50%;background:#ffd59a;box-shadow:0 0 10px 4px rgba(233,179,106,.55);animation:far-rise linear infinite;opacity:.8}
      @keyframes far-rise{0%{transform:translateY(0);opacity:0}10%{opacity:.85}100%{transform:translateY(-55vh);opacity:0}}
      .scene-lantern .lantern-title{font-family:var(--serif);font-size:clamp(20px,4.5vw,28px);letter-spacing:.2em;color:var(--ink);opacity:.9;text-shadow:0 1px 2px var(--paper);margin-bottom:4px}
      .scene-lantern .lantern-card{width:min(92vw,420px);position:relative}
      .scene-lantern .lantern-ta{width:100%;min-height:96px;padding:14px 16px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);font:inherit;font-size:15px;line-height:1.7;resize:none;box-sizing:border-box;outline:none;transition:border-color .2s,box-shadow .2s}
      .scene-lantern .lantern-ta:focus{border-color:var(--deng);box-shadow:0 0 0 3px rgba(233,179,106,.25)}
      .scene-lantern .lantern-foot{display:flex;align-items:center;justify-content:space-between;margin-top:10px;gap:12px;flex-wrap:wrap}
      .scene-lantern .lantern-count{font-family:var(--serif);font-size:14px;color:var(--ink);opacity:.7}
      .scene-lantern .lantern-btn{flex-shrink:0}
      .scene-lantern .lantern-hint{margin-top:10px;font-size:12px;color:var(--ink);opacity:.55;text-align:center;line-height:1.6}
      .scene-lantern .lantern-sky{position:absolute;inset:0;pointer-events:none;z-index:5;overflow:hidden}
      .scene-lantern .lantern{position:absolute;left:var(--x,50%);bottom:var(--y,18vh);width:70px;height:92px;transform:translateX(-50%);animation:lantern-rise var(--dur,12s) cubic-bezier(.4,.05,.6,1) forwards;z-index:10;filter:drop-shadow(0 0 18px rgba(233,160,70,.55))}
      .scene-lantern .lantern-inner{width:100%;height:100%;transform-origin:center bottom;animation:lantern-sway 3.6s ease-in-out infinite}
      .scene-lantern .lantern-body{width:100%;height:100%;border-radius:50% 50% 35% 35% / 30% 30% 70% 70%;background:linear-gradient(160deg,#f5c87a 0%,#e99e4a 45%,#c86a2a 100%);box-shadow:inset 0 -8px 18px rgba(0,0,0,.15),inset 0 2px 4px rgba(255,255,255,.25),0 6px 18px rgba(0,0,0,.25);position:relative;overflow:hidden}
      .scene-lantern .lantern-body::before{content:"";position:absolute;inset:0;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' opacity='.06'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");mix-blend-mode:overlay;pointer-events:none}
      .scene-lantern .lantern-glow{position:absolute;left:50%;top:18%;transform:translateX(-50%);width:60%;height:55%;background:radial-gradient(ellipse at center,rgba(255,240,180,.45) 0%,rgba(233,150,40,.15) 55%,transparent 80%);border-radius:50%;filter:blur(2px);opacity:.7;animation:lantern-breath 2.4s ease-in-out infinite}
      .scene-lantern .lantern-text{position:absolute;inset:14% 18%;writing-mode:vertical-rl;text-orientation:mixed;font-family:var(--serif);font-size:10px;line-height:1.35;color:#5a2e14;opacity:.85;white-space:pre-wrap;overflow:hidden;pointer-events:none}
      .scene-lantern .lantern-flame{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);width:14px;height:20px;background:radial-gradient(ellipse at center bottom,#fffbe6 0%,#ffd46a 35%,#e99e4a 70%,transparent 100%);border-radius:50% 50% 20% 20%;filter:blur(.5px);animation:lantern-flicker .12s linear infinite alternate}
      .scene-lantern .lantern-tassel{position:absolute;left:50%;bottom:-10px;transform:translateX(-50%);width:2px;height:14px;background:linear-gradient(180deg,var(--zhu),#8a3a28);border-radius:1px;opacity:.8}
      .scene-lantern .lantern-tassel::after{content:"";position:absolute;left:-3px;bottom:-2px;width:8px;height:8px;border:1.5px solid var(--zhu);border-radius:50%;opacity:.6}
      @keyframes lantern-rise{0%{transform:translateX(-50%) translateY(0) scale(1);opacity:1}70%{opacity:.9}100%{transform:translateX(-50%) translateY(-70vh) scale(.2);opacity:0}}
      @keyframes lantern-sway{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}
      @keyframes lantern-breath{0%,100%{opacity:.55;transform:translateX(-50%) scale(1)}50%{opacity:.85;transform:translateX(-50%) scale(1.05)}}
      @keyframes lantern-flicker{0%{transform:translateX(-50%) scaleY(1) scaleX(1);opacity:.95}100%{transform:translateX(-50%) scaleY(1.18) scaleX(.92);opacity:1}}

      .scene-lantern .lt-glow{position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(ellipse 90% 35% at 50% 62%,rgba(233,160,90,.28),transparent 70%)}
      body[data-period=night] .scene-lantern .lt-glow{background:radial-gradient(ellipse 90% 30% at 50% 64%,rgba(233,150,80,.22),transparent 70%),linear-gradient(180deg,rgba(10,12,22,.35),transparent 50%)}
      .scene-lantern .lt-clouds{position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;pointer-events:none;filter:url(#inkblur)}
      .scene-lantern .lt-cloud{animation:ltdrift linear infinite alternate}
      @keyframes ltdrift{from{transform:translateX(0)}to{transform:translateX(-40px)}}
      .scene-lantern .lt-peak{position:absolute;left:0;right:0;bottom:0;width:100%;height:34%;z-index:2;pointer-events:none}
      .scene-lantern .lt-sl{position:absolute;left:7%;bottom:calc(var(--foot-h) + 3vh);width:min(16vw,92px);z-index:3;pointer-events:none}
      body[data-period=night] .scene-lantern .lantern-card,body[data-period=dusk] .scene-lantern .lantern-card{background:rgba(30,26,22,.62);border-color:rgba(239,230,212,.14);color:#efe6d4}
      body[data-period=night] .scene-lantern .lantern-ta,body[data-period=dusk] .scene-lantern .lantern-ta{background:rgba(0,0,0,.25);color:#efe6d4;border-color:rgba(239,230,212,.18)}
      body[data-period=night] .scene-lantern .lantern-count,body[data-period=night] .scene-lantern .lantern-hint,body[data-period=dusk] .scene-lantern .lantern-count,body[data-period=dusk] .scene-lantern .lantern-hint{color:#efe6d4}
      body[data-period=night] .scene-lantern .lantern-btn,body[data-period=dusk] .scene-lantern .lantern-btn{background:#e9b36a;color:#2b2a28;border-color:#e9b36a}
      @media (prefers-reduced-motion:reduce){.scene-lantern .lantern,.scene-lantern .lantern-inner,.scene-lantern .lantern-glow,.scene-lantern .lantern-flame{animation-duration:.01s!important}}
      @media (min-width:900px){.scene-lantern .lantern-text{font-size:11px}}
    `;
    document.head.appendChild(style);
  }

  /* ---------- 工具 ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const verticalText = (str, maxLen = 60) => {
    const t = (str || '').slice(0, maxLen);
    // 竖排：每 8-10 字换列，用 \n 分隔，CSS writing-mode: vertical-rl 会自动右向左排列
    // 这里直接返回原字符串，靠换行符控制列高，或让其自然换行
    // 为了美观，按 9 字一列插入换行
    const cols = [];
    for (let i = 0; i < t.length; i += 9) cols.push(t.slice(i, i + 9));
    return cols.join('\n');
  };


  /* ---------- 山顶布景：暖色天际、云海、山顶平台、松、石灯笼 ---------- */
  function scenery() {
    const night = Y.period() === 'night';
    const band = (y, a, op, dur, col) => `<g class="lt-cloud" style="animation-duration:${dur}s"><path d="M0 ${y} ${Array.from({ length: 17 }, (_, i) => `Q${i * 50 + 25} ${y - a - (i % 3) * 6} ${i * 50 + 50} ${y}`).join(' ')} L850 400 L0 400 Z" fill="${col}" opacity="${op}"/></g>`;
    const cloudCol = night ? '#3a4458' : '#f6efe4';
    const pine = `<g fill="${night ? '#07090d' : '#22282a'}">
      <path d="M332 200 Q326 150 340 120 Q352 96 336 70" stroke="${night ? '#07090d' : '#22282a'}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M338 104 Q300 96 272 104" stroke="${night ? '#07090d' : '#22282a'}" stroke-width="4" fill="none"/>
      <ellipse cx="270" cy="100" rx="30" ry="9"/><ellipse cx="300" cy="92" rx="26" ry="8"/><ellipse cx="340" cy="66" rx="34" ry="10"/><ellipse cx="368" cy="80" rx="26" ry="8"/><ellipse cx="352" cy="118" rx="22" ry="7"/></g>`;
    return `<div class="lt-glow"></div>
      <svg class="lt-clouds" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">
        ${band(250, 16, 0.5, 90, cloudCol)}${band(285, 12, 0.65, 70, cloudCol)}${band(322, 10, 0.8, 55, cloudCol)}</svg>
      <svg class="lt-peak" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs><linearGradient id="ltrock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#151922' : '#4a4e4e'}"/><stop offset="1" stop-color="${night ? '#07090d' : '#262a2b'}"/></linearGradient></defs>
        <path d="M-10 200 L-10 150 Q30 132 80 140 Q130 126 190 136 Q250 128 300 142 Q360 132 410 150 L410 200 Z" fill="url(#ltrock)"/>
        <path d="M40 146 Q120 136 200 142" stroke="${night ? '#2a3140' : '#7a7d78'}" stroke-width="1.2" fill="none" opacity=".6"/>
        ${pine}</svg>
      ${Y.ui.stoneLantern({ cls: 'lt-sl' })}`;
  }

  /* ---------- 场景实现 ---------- */
  let windAmbient = null, nightAmbient = null, particlesHandle = null;
  let skyEl = null, layerEl = null, countEl = null, taEl = null, charEl = null;
  let periodCheckTimer = null;

  function updateAmbient() {
    const isNight = Y.period() === 'night';
    if (nightAmbient) nightAmbient.set(isNight ? 0.2 : 0);
  }

  function updateCounter() {
    if (countEl) countEl.textContent = `已放 ${Y.state.lanterns || 0} 盏`;
  }

  function launchLantern() {
    const raw = taEl.value;
    const text = raw.trim() ? raw.trim() : '无事';
    const vText = verticalText(text);

    // 创建灯笼 DOM
    const lantern = document.createElement('div');
    lantern.className = 'lantern';
    // 随机水平位置：按钮附近 ±30vw
    const centerX = 50; // vw
    const offset = (Math.random() - 0.5) * 60; // -30~30 vw
    const x = clamp(centerX + offset, 15, 85);
    const dur = 11 + Math.random() * 3; // 11-14s
    const delay = Math.random() * 0.2;

    lantern.style.setProperty('--x', `${x}vw`);
    lantern.style.setProperty('--y', Math.min(window.innerHeight * 0.5, layerEl.querySelector('.lantern-card').getBoundingClientRect().height + 90) + 'px'); // 从卡片上方升起
    lantern.style.setProperty('--dur', `${dur}s`);
    lantern.style.animationDelay = `${delay}s`;

    lantern.innerHTML = `
      <div class="lantern-inner">
        <div class="lantern-body">
          <div class="lantern-glow" aria-hidden="true"></div>
          <div class="lantern-text" aria-hidden="true">${esc(vText)}</div>
          <div class="lantern-flame" aria-hidden="true"></div>
        </div>
      </div>
      <div class="lantern-tassel" aria-hidden="true"></div>
    `;

    skyEl.appendChild(lantern);

    // 动画结束移除
    lantern.addEventListener('animationend', () => lantern.remove(), { once: true });

    // 声音 & 统计
    Y.audio.swish(0.8, 0.06, 900);
    Y.audio.tone(392, 1.5, 0.06);
    Y.bump('lanterns', 1);
    Y.bump('interactions', 1);
    updateCounter();

    // 清空输入
    taEl.value = '';
    if (charEl) charEl.textContent = '0 / 60';
    taEl.blur();
  }

  function onInput() {
    const len = taEl.value.length;
    if (charEl) charEl.textContent = `${len} / 60`;
  }

  function mount(root) {
    injectStyle();

    // 背景：山景 + 天气粒子
    root.insertAdjacentHTML('afterbegin', Y.ui.landscape({ seed: 'lantern', layers: 3, horizon: 0.5, mist: true }) + scenery());
    particlesHandle = Y.ui.particles(root);

    // 环境音
    windAmbient = Y.audio.ambient('wind', 0.35);
    nightAmbient = Y.audio.ambient('night', 0); // 初始 0，由 updateAmbient 控制
    updateAmbient();

    // 前景层
    layerEl = document.createElement('div');
    layerEl.className = 'layer';
    root.appendChild(layerEl);

    // 灯笼升空层（在 landscape/particles 之上，layer 之下）
    skyEl = document.createElement('div');
    skyEl.className = 'lantern-sky';
    root.appendChild(skyEl);

    // 远处已放的灯（只是光点，与文字无关）
    for (let i = 0; i < Math.min(14, (Y.state.lanterns || 0) + 3); i++) {
      const d = document.createElement('i'); d.className = 'far';
      d.style.cssText = `left:${8 + Math.random() * 84}%;top:${30 + Math.random() * 40}%;animation-duration:${18 + Math.random() * 20}s;animation-delay:${-Math.random() * 30}s;transform:scale(${0.5 + Math.random()})`;
      skyEl.appendChild(d);
    }

    // 卡片
    const card = document.createElement('div');
    card.className = 'card lantern-card';
    card.innerHTML = `
      <textarea class="lantern-ta" maxlength="60" placeholder="把此刻的心事写下来，放它走。文字不会被保存。" aria-label="心事输入"></textarea>
      <div class="lantern-foot">
        <span class="lantern-count" aria-live="polite">已放 0 盏</span>
        <button class="chip primary lantern-btn" type="button">放灯</button>
      </div>
      <p class="lantern-hint">文字只在本机屏幕上出现，不保存、不上传。</p>
    `;
    layerEl.appendChild(card);

    // 绑定元素
    taEl = card.querySelector('.lantern-ta');
    countEl = card.querySelector('.lantern-count');
    charEl = document.createElement('span');
    charEl.style.cssText = 'position:absolute;right:12px;top:10px;font-size:11px;color:var(--ink);opacity:.4;font-family:var(--serif)';
    charEl.textContent = '0 / 60';
    // 插入到 textarea 旁边（相对定位容器）
    const taWrap = document.createElement('div');
    taWrap.style.position = 'relative';
    taEl.parentNode.insertBefore(taWrap, taEl);
    taWrap.appendChild(taEl);
    taWrap.appendChild(charEl);

    // 事件
    taEl.addEventListener('input', onInput);
    card.querySelector('.lantern-btn').addEventListener('click', launchLantern);
    // Enter 不换行，改为放灯（Shift+Enter 换行）
    taEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        launchLantern();
      }
    });

    // 初始计数
    updateCounter();

    // 昼夜变化轮询（简易）
    periodCheckTimer = setInterval(updateAmbient, 30000);

    // 处理窗口 resize：粒子已自管，灯笼用 vw/vh 无需处理
  }

  function unmount() {
    // 停止环境音
    if (windAmbient) { windAmbient.stop(); windAmbient = null; }
    if (nightAmbient) { nightAmbient.stop(); nightAmbient = null; }
    // 停止粒子
    if (particlesHandle) { particlesHandle.stop(); particlesHandle = null; }
    // 清理定时器
    if (periodCheckTimer) { clearInterval(periodCheckTimer); periodCheckTimer = null; }
    // 移除事件监听（通过移除节点自动解绑，但显式清理更稳妥）
    if (taEl) taEl.removeEventListener('input', onInput);
    // 清空天空中残留灯笼
    if (skyEl) skyEl.innerHTML = '';
    // 样式保留（data-scene 标记），路由切换时由 core.js 统一清理或复用，此处不移除 style 避免闪烁
  }

  /* ---------- 注册 ---------- */
  Y.scene({
    id: 'lantern',
    name: '山顶·放灯',
    mount,
    unmount
  });
})();
