/* 云栖小院 · 茶室·煮茶 场景模块 */
(function () {
  'use strict';
  const TEARDOWN = { fn: null };

  /* ---------- 茶方数据（导出供行囊页使用） ---------- */
  const TEAS = [
    { id: 'songjian', name: '松间白毫', color: '#e8d9a6', desc: '松针间采得的白毫，清冽带松香。' },
    { id: 'yuqian',  name: '雨前青芽', color: '#cfe3b2', desc: '谷雨前嫩芽，汤色碧绿，回甘在喉。' },
    { id: 'yanshang',name: '岩上乌龙', color: '#d49b5a', desc: '岩韵焙火，兰花香裹着矿物感。' },
    { id: 'zhulu',   name: '竹露清饮', color: '#b8e0d2', desc: '竹筒贮存，竹露茶香互融。' },
    { id: 'chenpi',  name: '陈皮暖汤', color: '#e07b4a', desc: '三年陈皮搭配红茶，陈香暖意。' },
    { id: 'guihua',  name: '桂花熟饮', color: '#f2c96d', desc: '熟普洱窨桂花，蜜糖甜润花香。' }
  ];
  window.TEAS = TEAS;

  /* ---------- 场景注册 ---------- */
  Y.scene({
    id: 'tea',
    name: '茶室·煮茶',
    mount(root) {
      /* ----- 注入样式 ----- */
      const styleId = 'scene-tea-style';
      let styleEl = document.getElementById(styleId);
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        styleEl.dataset.scene = 'tea';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = `
        .scene-tea{display:flex;flex-direction:column;height:100%;position:relative;overflow:hidden}
        .scene-tea .window-wrap{position:absolute;top:8vh;left:50%;transform:translateX(-50%);width:min(70vw,360px);height:min(50vh,280px);z-index:1;pointer-events:none}
        .scene-tea .window-svg{width:100%;height:100%;display:block;filter:drop-shadow(0 8px 24px rgba(0,0,0,.15))}
        .scene-tea .window-inner{overflow:hidden;border-radius:6px}
        .scene-tea .layer{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:max(8vh,60px);z-index:6;position:relative}
        .scene-tea .table{width:min(90vw,520px);height:min(35vh,220px);position:relative;z-index:10}
        .scene-tea .table svg{width:100%;height:100%;display:block}
        .scene-tea .utensil{cursor:pointer;transition:transform .3s cubic-bezier(.2,.7,.2,1),filter .3s;transform-origin:center bottom}
        .scene-tea .utensil:active{transform:scale(.98)}
        .scene-tea .utensil.hint-on{filter:drop-shadow(0 0 6px var(--deng))}
        .scene-tea .steam{transform-origin:center top;animation:steamRise 4s ease-in-out infinite;opacity:0}
        .scene-tea .steam:nth-child(2){animation-delay:.8s}
        .scene-tea .steam:nth-child(3){animation-delay:1.6s}
        .scene-tea .kettle-body{transform-origin:center bottom}
        .scene-tea .kettle-body.pouring{animation:kettleTilt 2s ease-in-out forwards}
        @keyframes steamRise{0%{opacity:.6;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-40px) scale(.6)}}
        @keyframes kettleTilt{0%{transform:rotate(0)}40%{transform:rotate(-55deg)}100%{transform:rotate(-55deg)}}
        .scene-tea .step-indicator{display:flex;gap:10px;justify-content:center;padding:12px 0 4px;z-index:20}
        .scene-tea .step-dot{width:10px;height:10px;border-radius:50%;background:var(--line);transition:all .4s}
        .scene-tea .step-dot.active{background:var(--deng);box-shadow:0 0 8px var(--deng);transform:scale(1.3)}
        .scene-tea .step-dot.done{background:var(--dai)}
        .scene-tea .tea-select{position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:calc(64px + 2vh) 16px calc(44px + 2vh);overflow:auto;z-index:30;background:linear-gradient(180deg,transparent,var(--sky2) 40%,var(--sky1))}
        .scene-tea .tea-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 10px;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;transition:transform .2s,box-shadow .3s}
        .scene-tea .tea-card:active{transform:scale(.97)}
        .scene-tea .tea-card .swatch{width:28px;height:28px;border-radius:50%;border:1px solid var(--line)}
        .scene-tea .tea-card .tname{font-family:var(--serif);font-size:14px;letter-spacing:.1em}
        .scene-tea .tea-card .tdesc{font-size:11px;color:var(--ink2);text-align:center;line-height:1.5;max-width:100px}
        .scene-tea .tea-card.collected::after{content:'✓';position:absolute;top:6px;right:6px;font-size:11px;color:var(--dai);background:var(--paper);border-radius:50%;width:18px;height:18px;display:grid;place-items:center;border:1px solid var(--line)}
        .scene-tea .collect-hint{position:absolute;bottom:max(56px,10vh);left:50%;transform:translateX(-50%);font-size:12px;color:var(--ink2);opacity:.7;white-space:nowrap;pointer-events:none}
        .scene-tea .result-card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:40;background:rgba(20,18,16,.6);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .5s}
        .scene-tea .result-card.show{opacity:1;pointer-events:auto}
        .scene-tea .result-card .card-inner{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:32px 28px;text-align:center;max-width:320px;box-shadow:0 20px 60px rgba(0,0,0,.2);animation:popIn .5s cubic-bezier(.2,.7,.2,1)}
        @keyframes popIn{from{opacity:0;transform:translateY(20px) scale(.95)}to{opacity:1;transform:none}}
        .scene-tea .result-card .tea-name{font-family:var(--serif);font-size:22px;letter-spacing:.15em;margin-bottom:8px;color:var(--ink)}
        .scene-tea .result-card .tea-sip{font-size:15px;color:var(--ink2);margin-bottom:20px;line-height:1.7}
        .scene-tea .result-card .chip{margin-top:8px}
        .scene-tea .pour-ring{position:absolute;pointer-events:none}
        .scene-tea .pour-ring svg{width:60px;height:60px;transform:rotate(-90deg)}
        .scene-tea .pour-ring circle{fill:none;stroke-width:4;stroke-linecap:round}
        .scene-tea .pour-ring .bg{stroke:var(--line)}
        .scene-tea .pour-ring .fg{stroke:var(--deng);stroke-dasharray:157;stroke-dashoffset:157;transition:stroke-dashoffset .1s linear}
        .scene-tea .liquid{transform-origin:center top;opacity:0;transition:opacity .3s,transform .6s cubic-bezier(.2,.7,.2,1)}
        .scene-tea .liquid.show{opacity:1}
        .scene-tea .liquid.pouring{animation:liquidPour .8s ease-out forwards}
        @keyframes liquidPour{0%{transform:translateY(-20px) scaleY(.2);opacity:0}50%{opacity:1}100%{transform:translateY(0) scaleY(1);opacity:1}}
        @media (min-width:900px){
          .scene-tea .tea-select{grid-template-columns:repeat(6,1fr);padding-top:calc(76px + 2vh)}
          .scene-tea .window-wrap{width:min(45vw,420px);height:min(60vh,380px);top:10vh}
          .scene-tea .table{width:min(70vw,600px);height:min(40vh,300px)}
        }
        @media (prefers-reduced-motion:reduce){
          .scene-tea .steam,.scene-tea .kettle-body,.scene-tea .liquid{animation:none!important;transition:none!important}
        }
      `;

      /* ----- 状态机 ----- */
      const state = {
        phase: 'select', // select, warm, add, pour, decant, done
        selectedTea: null,
        stepDone: [false,false,false,false],
        pourProgress: 0,
        pourTimer: null,
        pourRingEl: null,
        kettleEl: null,
        gaiwanEl: null,
        fairnessEl: null,
        scoopEl: null,
        cupsEl: null,
        liquidEls: [],
        ambients: {},
        rafId: null,
        resizeHandler: null
      };

      /* ----- DOM 构建 ----- */
      // 窗景
      const windowWrap = document.createElement('div');
      windowWrap.className = 'window-wrap';
      windowWrap.innerHTML = `
        <svg class="window-svg" viewBox="0 0 300 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <clipPath id="winClip"><rect x="4" y="4" width="292" height="232" rx="6"/></clipPath>
            <linearGradient id="winGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/>
            </linearGradient>
          </defs>
          <rect width="300" height="240" fill="url(#winGrad)"/>
          <g class="window-inner" clip-path="url(#winClip)">
            ${Y.ui.landscape({seed:'tea-win', layers:3, w:300, hgt:240, horizon:.55, mist:true})}
          </g>
          <!-- 窗格 -->
          <g stroke="var(--line)" stroke-width="2" fill="none" opacity=".6">
            <rect x="4" y="4" width="292" height="232" rx="6"/>
            <line x1="150" y1="4" x2="150" y2="236"/>
            <line x1="4" y1="118" x2="296" y2="118"/>
            <line x1="75" y1="4" x2="75" y2="236" stroke-dasharray="8 4" opacity=".3"/>
            <line x1="225" y1="4" x2="225" y2="236" stroke-dasharray="8 4" opacity=".3"/>
            <line x1="4" y1="59" x2="296" y2="59" stroke-dasharray="8 4" opacity=".3"/>
            <line x1="4" y1="177" x2="296" y2="177" stroke-dasharray="8 4" opacity=".3"/>
          </g>
          <!-- 暖光晕 -->
          <ellipse cx="150" cy="260" rx="180" ry="60" fill="var(--deng)" opacity=".08" filter="url(#inkblur)"/>
        </svg>
      `;
      root.appendChild(windowWrap);

      // 前景层
      const layer = document.createElement('div');
      layer.className = 'layer';
      root.appendChild(layer);

      // 桌面与器具 SVG
      const table = document.createElement('div');
      table.className = 'table';
      table.innerHTML = `
        <svg viewBox="0 0 520 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <linearGradient id="woodGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#c9b896"/><stop offset="1" stop-color="#8b7a5c"/>
            </linearGradient>
            <filter id="inkblur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
            <radialGradient id="kettleGrad" cx="50%" cy="30%" r="60%"><stop offset="0" stop-color="#3a3530"/><stop offset="1" stop-color="#1a1816"/></radialGradient>
            <radialGradient id="copperGrad" cx="50%" cy="30%" r="60%"><stop offset="0" stop-color="#c97d4a"/><stop offset="1" stop-color="#7a3e1e"/></radialGradient>
            <radialGradient id="porcelainGrad" cx="50%" cy="20%" r="70%"><stop offset="0" stop-color="#faf8f5"/><stop offset="1" stop-color="#e8e4dc"/></radialGradient>
            <radialGradient id="teaLiquidGrad" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="#f0e0a0"/><stop offset="1" stop-color="#d4b860"/></radialGradient>
            <linearGradient id="steamGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--deng)" stop-opacity=".3"/><stop offset="1" stop-color="var(--deng)" stop-opacity="0"/></linearGradient>
          </defs>
          <!-- 桌面 -->
          <path class="table-top" d="M30,20 L490,20 L500,40 L20,40 Z" fill="url(#woodGrad)" stroke="var(--line)" stroke-width="1"/>
          <path class="table-leg" d="M50,40 L60,220" stroke="url(#woodGrad)" stroke-width="18" stroke-linecap="round" opacity=".8"/>
          <path class="table-leg" d="M470,40 L460,220" stroke="url(#woodGrad)" stroke-width="18" stroke-linecap="round" opacity=".8"/>
          <!-- 风炉 -->
          <g class="stove" transform="translate(120,60)">
            <ellipse cx="60" cy="70" rx="55" ry="12" fill="#2a2520" stroke="var(--line)" stroke-width="1"/>
            <path d="M10,70 Q60,40 110,70" fill="none" stroke="#3a3530" stroke-width="8" stroke-linecap="round"/>
            <ellipse cx="60" cy="30" rx="45" ry="8" fill="#1a1816" stroke="var(--line)" stroke-width=".5"/>
          </g>
          <!-- 铁壶 -->
          <g class="utensil kettle" id="kettle" transform="translate(100,0)" style="pointer-events:auto">
            <g class="kettle-body">
              <path d="M60,120 Q60,60 110,60 Q160,60 160,120 L145,120 Q145,75 110,75 Q75,75 75,120 Z" fill="url(#kettleGrad)" stroke="#0f0d0c" stroke-width="1.5"/>
              <path d="M160,90 Q190,90 190,110 Q190,130 160,130" fill="url(#kettleGrad)" stroke="#0f0d0c" stroke-width="1.5"/>
              <path d="M110,45 Q110,30 130,30 Q150,30 150,45" fill="none" stroke="#2a2520" stroke-width="4" stroke-linecap="round"/>
              <circle cx="110" cy="75" r="12" fill="url(#copperGrad)" stroke="#0f0d0c" stroke-width="1"/>
            </g>
            <!-- 蒸汽 -->
            <g class="steam-group" transform="translate(110,45)">
              <path class="steam" d="M0,0 Q-5,-15 0,-30 Q5,-45 0,-55" stroke="url(#steamGrad)" stroke-width="3" fill="none" stroke-linecap="round" opacity="0"/>
              <path class="steam" d="M0,0 Q-8,-18 0,-35 Q8,-50 0,-60" stroke="url(#steamGrad)" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0"/>
              <path class="steam" d="M0,0 Q3,-12 0,-28 Q-3,-42 0,-52" stroke="url(#steamGrad)" stroke-width="2" fill="none" stroke-linecap="round" opacity="0"/>
            </g>
          </g>
          <!-- 盖碗 -->
          <g class="utensil gaiwan" id="gaiwan" transform="translate(280,40)" style="pointer-events:auto">
            <path d="M50,140 Q50,90 90,90 Q130,90 130,140 L120,140 Q120,100 90,100 Q60,100 60,140 Z" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1"/>
            <path d="M40,100 Q90,75 140,100" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1"/>
            <ellipse cx="90" cy="78" rx="18" ry="4" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1"/>
            <!-- 盖碗热气 -->
            <g class="steam-group" transform="translate(90,85)" opacity="0">
              <path class="steam" d="M-8,0 Q-10,-10 -5,-20 Q0,-30 5,-20 Q10,-10 8,0" stroke="url(#steamGrad)" stroke-width="2" fill="none" stroke-linecap="round"/>
              <path class="steam" d="M0,0 Q-3,-12 0,-25 Q3,-35 0,-30" stroke="url(#steamGrad)" stroke-width="1.5" fill="none" stroke-linecap="round"/>
            </g>
          </g>
          <!-- 公道杯 -->
          <g class="utensil fairness" id="fairness" transform="translate(380,50)" style="pointer-events:auto">
            <path d="M40,135 Q40,70 85,70 Q130,70 130,135 L120,135 Q120,85 85,85 Q50,85 50,135 Z" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1"/>
            <path d="M130,100 Q150,100 150,115 Q150,130 130,130" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1.5"/>
            <!-- 茶汤 -->
            <path class="liquid" id="fairLiquid" d="M50,125 Q50,85 85,85 Q120,85 120,125 Z" fill="url(#teaLiquidGrad)" opacity="0"/>
          </g>
          <!-- 茶则 -->
          <g class="utensil scoop" id="scoop" transform="translate(420,120)" style="pointer-events:auto">
            <path d="M0,0 L-10,-50 Q-20,-70 0,-80 Q20,-70 10,-50 Z" fill="#5a4a3a" stroke="#3a2e1e" stroke-width="1.5"/>
            <ellipse cx="0" cy="-75" rx="12" ry="4" fill="#4a3a2a" stroke="#3a2e1e" stroke-width="1"/>
            <!-- 茶叶颗粒 -->
            <g class="tea-leaves" transform="translate(-8,-70)">
              <ellipse cx="0" cy="0" rx="3" ry="5" fill="#2d4a1e" opacity=".9" transform="rotate(-20)"/>
              <ellipse cx="6" cy="2" rx="2.5" ry="4" fill="#3a5a2a" opacity=".8" transform="rotate(10)"/>
              <ellipse cx="-6" cy="4" rx="2.5" ry="4" fill="#2d4a1e" opacity=".8" transform="rotate(-30)"/>
              <ellipse cx="2" cy="8" rx="2" ry="3" fill="#3a5a2a" opacity=".7" transform="rotate(15)"/>
              <ellipse cx="-4" cy="10" rx="2" ry="3" fill="#2d4a1e" opacity=".7" transform="rotate(-10)"/>
            </g>
          </g>
          <!-- 品茗杯 x3 -->
          <g class="cups" id="cups" transform="translate(260,160)">
            <g class="cup" transform="translate(-70,0)">
              <path d="M20,80 Q20,40 40,40 Q60,40 60,80 L55,80 Q55,50 40,50 Q25,50 25,80 Z" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1"/>
              <path class="liquid" d="M28,72 Q28,52 40,52 Q52,52 52,72 Z" fill="url(#teaLiquidGrad)" opacity="0"/>
            </g>
            <g class="cup" transform="translate(0,0)">
              <path d="M20,80 Q20,40 40,40 Q60,40 60,80 L55,80 Q55,50 40,50 Q25,50 25,80 Z" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1"/>
              <path class="liquid" d="M28,72 Q28,52 40,52 Q52,52 52,72 Z" fill="url(#teaLiquidGrad)" opacity="0"/>
            </g>
            <g class="cup" transform="translate(70,0)">
              <path d="M20,80 Q20,40 40,40 Q60,40 60,80 L55,80 Q55,50 40,50 Q25,50 25,80 Z" fill="url(#porcelainGrad)" stroke="var(--line)" stroke-width="1"/>
              <path class="liquid" d="M28,72 Q28,52 40,52 Q52,52 52,72 Z" fill="url(#teaLiquidGrad)" opacity="0"/>
            </g>
          </g>
        </svg>
      `;
      layer.appendChild(table);

      // 步骤指示器
      const stepInd = document.createElement('div');
      stepInd.className = 'step-indicator';
      stepInd.innerHTML = '<div class="step-dot" data-step="0"></div><div class="step-dot" data-step="1"></div><div class="step-dot" data-step="2"></div><div class="step-dot" data-step="3"></div>';
      layer.appendChild(stepInd);

      // 选茶面板
      const selectPanel = document.createElement('div');
      selectPanel.className = 'tea-select';
      selectPanel.innerHTML = TEAS.map(t => `
        <div class="tea-card" data-id="${t.id}" tabindex="0" role="button" aria-label="选择${t.name}">
          <div class="swatch" style="background:${t.color}"></div>
          <div class="tname">${t.name}</div>
          <div class="tdesc">${t.desc}</div>
        </div>
      `).join('');
      root.appendChild(selectPanel);

      // 收集提示
      const collectHint = document.createElement('div');
      collectHint.className = 'collect-hint';
      root.appendChild(collectHint);

      // 结果卡
      const resultCard = document.createElement('div');
      resultCard.className = 'result-card';
      resultCard.innerHTML = `
        <div class="card-inner">
          <div class="tea-name"></div>
          <div class="tea-sip">一盏<span class="tea-name-inline"></span>，慢慢喝。</div>
          <button class="chip primary" data-act="again">再煮一壶</button>
        </div>
      `;
      root.appendChild(resultCard);

      /* ----- 缓存 DOM 引用 ----- */
      state.kettleEl = table.querySelector('.kettle');
      state.gaiwanEl = table.querySelector('.gaiwan');
      state.fairnessEl = table.querySelector('.fairness');
      state.scoopEl = table.querySelector('.scoop');
      state.cupsEl = table.querySelector('.cups');
      state.liquidEls = [
        table.querySelector('#fairLiquid'),
        ...table.querySelectorAll('.cups .liquid')
      ];
      state.stepDots = stepInd.querySelectorAll('.step-dot');
      state.teaCards = selectPanel.querySelectorAll('.tea-card');
      state.resultCardEl = resultCard;
      state.resultNameEl = resultCard.querySelector('.tea-name');
      state.resultInlineEl = resultCard.querySelector('.tea-name-inline');
      state.kettleBody = table.querySelector('.kettle-body');
      state.gaiwanSteam = table.querySelector('.gaiwan .steam-group');
      state.scoopLeaves = table.querySelector('.scoop .tea-leaves');
      state.pourRing = null;

      /* ----- 音频启动 ----- */
      state.ambients.fire = Y.audio.ambient('fire', 0.35);
      state.ambients.boil = Y.audio.ambient('boil', 0.25);

      /* ----- 工具函数 ----- */
      const updateStepUI = () => {
        state.stepDots.forEach((dot, i) => {
          dot.classList.toggle('active', i === currentStepIndex());
          dot.classList.toggle('done', state.stepDone[i]);
        });
      };
      const currentStepIndex = () => {
        if (state.phase === 'warm') return 0;
        if (state.phase === 'add') return 1;
        if (state.phase === 'pour') return 2;
        if (state.phase === 'decant') return 3;
        return -1;
      };
      const setPhase = (p) => {
        state.phase = p;
        updateStepUI();
        updateHints();
      };
      const updateHints = () => {
        // 移除旧 hint
        document.querySelectorAll('.scene-tea .hint-on').forEach(el => el.classList.remove('hint-on'));
        if (state.phase === 'warm') state.gaiwanEl.classList.add('hint-on');
        else if (state.phase === 'add') state.scoopEl.classList.add('hint-on');
        else if (state.phase === 'pour') state.kettleEl.classList.add('hint-on');
        else if (state.phase === 'decant') state.fairnessEl.classList.add('hint-on');
      };
      const showSelect = () => {
        selectPanel.hidden = false;
        resultCard.classList.remove('show');
        state.phase = 'select';
        state.stepDone = [false,false,false,false];
        updateStepUI();
        updateHints();
        collectHint.textContent = `已收集茶方 ${Object.keys(Y.state.tea||{}).length} / 6`;
      };
      const hideSelect = () => { selectPanel.hidden = true; };
      const showResult = (tea) => {
        state.resultNameEl.textContent = tea.name;
        state.resultInlineEl.textContent = tea.name;
        resultCard.classList.add('show');
      };
      const applyTeaColor = (color) => {
        // 更新 CSS 变量或直接改 fill
        const grad = table.querySelector('#teaLiquidGrad');
        if (grad) {
          // 简单修改 stop-color
          grad.innerHTML = `<stop offset="0" stop-color="${lighten(color, 20)}"/><stop offset="1" stop-color="${color}"/>`;
        }
        state.liquidEls.forEach(l => l.style.fill = `url(#teaLiquidGrad)`);
      };
      const lighten = (hex, amt) => {
        const num = parseInt(hex.replace('#',''),16);
        const r = Math.min(255, (num>>16) + amt);
        const g = Math.min(255, ((num>>8)&0xFF) + amt);
        const b = Math.min(255, (num&0xFF) + amt);
        return '#' + (r<<16 | g<<8 | b).toString(16).padStart(6,'0');
      };
      const createPourRing = (x, y) => {
        const ring = document.createElement('div');
        ring.className = 'pour-ring';
        ring.style.left = x + 'px';
        ring.style.top = y + 'px';
        ring.innerHTML = `<svg viewBox="0 0 60 60"><circle class="bg" cx="30" cy="30" r="24"/><circle class="fg" cx="30" cy="30" r="24"/></svg>`;
        layer.appendChild(ring);
        return ring;
      };
      const removePourRing = () => { if (state.pourRing) { state.pourRing.remove(); state.pourRing = null; } };

      /* ----- 交互逻辑 ----- */
      // 选茶
      selectPanel.addEventListener('click', e => {
        const card = e.target.closest('.tea-card');
        if (!card) return;
        const id = card.dataset.id;
        const tea = TEAS.find(t => t.id === id);
        if (!tea) return;
        state.selectedTea = tea;
        applyTeaColor(tea.color);
        hideSelect();
        setPhase('warm');
        Y.ui.toast(`已选：${tea.name}。请温杯。`);
      });
      selectPanel.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.target.click(); } });

      // 通用点击处理
      const handleUtensilClick = (el, targetPhase, nextPhase, actionFn, wrongMsg) => {
        if (state.phase !== targetPhase) {
          Y.ui.toast(wrongMsg || `请先完成上一步。`);
          return;
        }
        actionFn();
        state.stepDone[['warm','add','pour','decant'].indexOf(targetPhase)] = true;
        setPhase(nextPhase);
      };

      // 1. 温杯
      state.gaiwanEl.addEventListener('click', () => handleUtensilClick(
        state.gaiwanEl, 'warm', 'add',
        () => {
          Y.audio.pour(1.2);
          state.gaiwanSteam.style.opacity = '1';
          state.gaiwanSteam.querySelectorAll('.steam').forEach(s => s.style.opacity = '0.6');
        },
        '请先温杯（点击盖碗）。'
      ));

      // 2. 投茶
      state.scoopEl.addEventListener('click', () => handleUtensilClick(
        state.scoopEl, 'add', 'pour',
        () => {
          Y.audio.swish(0.3, 0.08, 3000);
          // 茶叶落入动画
          const leaves = state.scoopLeaves.querySelectorAll('ellipse');
          leaves.forEach((leaf, i) => {
            leaf.animate([
              { transform: leaf.getAttribute('transform'), opacity: 0.9 },
              { transform: `translate(${80 + Math.random()*20}px, ${120 + Math.random()*30}px) rotate(${Math.random()*360}deg) scale(0.5)`, opacity: 0 }
            ], { duration: 800 + i*100, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
          });
          // 壶嘴冒蒸汽加强
          state.kettleEl.querySelector('.steam-group').style.opacity = '1';
        },
        '请先投茶（点击茶则）。'
      ));

      // 3. 注水（长按）
      let pourStart = 0;
      const startPour = (e) => {
        if (state.phase !== 'pour') { Y.ui.toast('请先投茶。'); return; }
        e.preventDefault();
        pourStart = Date.now();
        state.kettleBody.classList.add('pouring');
        Y.audio.pour(2);
        // 进度环
        const rect = state.kettleEl.getBoundingClientRect();
        const layerRect = layer.getBoundingClientRect();
        state.pourRing = createPourRing(rect.left - layerRect.left + 110, rect.top - layerRect.top + 30);
        state.pourProgress = 0;
        state.pourTimer = setInterval(() => {
          state.pourProgress += 1/80; // 2秒满
          if (state.pourRing) {
            state.pourRing.querySelector('.fg').style.strokeDashoffset = 157 * (1 - Math.min(1, state.pourProgress));
          }
          if (state.pourProgress >= 1) stopPour();
        }, 25);
      };
      const stopPour = () => {
        if (!state.pourTimer) return;
        clearInterval(state.pourTimer);
        state.pourTimer = null;
        state.kettleBody.classList.remove('pouring');
        removePourRing();
        if (state.pourProgress >= 0.95) {
          // 注水完成
          state.stepDone[2] = true;
          setPhase('decant');
          Y.ui.toast('水已足，请出汤。');
        } else {
          Y.ui.toast('水未满，请继续注水。');
          // 壶复位动画
          state.kettleBody.style.transform = 'rotate(0)';
        }
      };
      state.kettleEl.addEventListener('pointerdown', startPour);
      window.addEventListener('pointerup', stopPour);
      window.addEventListener('pointerleave', stopPour);

      // 4. 出汤
      state.fairnessEl.addEventListener('click', () => handleUtensilClick(
        state.fairnessEl, 'decant', 'done',
        () => {
          // 公道杯倒茶动画
          state.liquidEls[0].classList.add('show', 'pouring');
          setTimeout(() => {
            state.liquidEls[0].classList.remove('pouring');
            // 分茶到品茗杯
            state.liquidEls.slice(1).forEach((liq, i) => {
              setTimeout(() => liq.classList.add('show', 'pouring'), i * 300);
            });
          }, 600);
          // 完成
          setTimeout(() => {
            showResult(state.selectedTea);
            const first = !Y.state.tea[state.selectedTea.id];
            if (first) {
              Y.state.tea[state.selectedTea.id] = true;
              Y.bump('interactions');
              Y.ui.toast('茶方入行囊');
            }
            Y.save();
            // 更新卡片显示
            state.teaCards.forEach(c => { if (c.dataset.id === state.selectedTea.id) c.classList.add('collected'); });
            collectHint.textContent = `已收集茶方 ${Object.keys(Y.state.tea||{}).length} / 6`;
          }, 1500);
        },
        '请先注水（按住铁壶）。'
      ));

      // 再煮一壶
      resultCard.addEventListener('click', e => {
        if (e.target.dataset.act === 'again') {
          resultCard.classList.remove('show');
          state.liquidEls.forEach(l => l.classList.remove('show', 'pouring'));
          state.gaiwanSteam.style.opacity = '0';
          state.kettleBody.style.transform = 'rotate(0)';
          state.scoopLeaves.querySelectorAll('ellipse').forEach(leaf => leaf.style.transform = '', leaf.style.opacity = '');
          showSelect();
        }
      });

      /* ----- Resize / DPR 处理（SVG 为矢量无需特殊处理，但需确保容器尺寸） ----- */
      const onResize = () => {
        // 窗景保持比例，CSS 已处理
      };
      window.addEventListener('resize', onResize);
      state.resizeHandler = onResize;

      /* ----- 初始化 ----- */
      updateStepUI();
      collectHint.textContent = `已收集茶方 ${Object.keys(Y.state.tea||{}).length} / 6`;
      if (Object.keys(Y.state.tea||{}).length) {
        state.teaCards.forEach(c => { if (Y.state.tea[c.dataset.id]) c.classList.add('collected'); });
      }

      /* ----- 卸载函数 ----- */
      TEARDOWN.fn = () => {
        // 停止音频
        Object.values(state.ambients).forEach(a => a.stop());
        Y.audio.stopAll();
        // 清理定时器
        clearInterval(state.pourTimer);
        // 移除事件监听
        window.removeEventListener('pointerup', stopPour);
        window.removeEventListener('pointerleave', stopPour);
        window.removeEventListener('resize', state.resizeHandler);
        // 移除动态创建的进度环
        removePourRing();
        // 移除样式
        if (styleEl) styleEl.remove();
      };
    },
    unmount() {
      // 由路由系统调用
      if (TEARDOWN.fn) { TEARDOWN.fn(); TEARDOWN.fn = null; }
    }
  });
})();
