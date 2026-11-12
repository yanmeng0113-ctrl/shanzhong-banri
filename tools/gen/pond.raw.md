```js
/* 云栖小院 · 后院·池塘 */
(function () {
  'use strict';

  /* ---------- 鱼类图鉴数据 ---------- */
  const FISH = [
    { id: 'moli',        name: '墨鲤',        color: '#2b2a28', rarity: '常见', desc: '游近水面时，尾鳍轻拂落叶。' },
    { id: 'qingjiang',   name: '青鳉',        color: '#4c5c5a', rarity: '常见', desc: '身形细长，爱在荷叶阴影下穿梭。' },
    { id: 'yanzhi',      name: '胭脂鲫',      color: '#b5523b', rarity: '少见', desc: '鳞片泛着淡红，像沾了胭脂。' },
    { id: 'yuebai',      name: '月白鲦',      color: '#e9e3d6', rarity: '少见', desc: '月夜最爱跃出水面，身影如纸。' },
    { id: 'jinxian',     name: '金线鳑鲏',    color: '#e9b36a', rarity: '稀有', desc: '侧线闪金，逆光时最分明。' },
    { id: 'shiban',      name: '石斑小鳜',    color: '#7e8682', rarity: '稀有', desc: '伏在石隙里，只露一双眼。' },
    { id: 'wulin',       name: '雾鳞鱼',      color: '#a9aba4', rarity: '罕见', desc: '雾天或深夜才现踪，体表似蒙薄雾。' },
    { id: 'dengying',    name: '灯影锦鲤',    color: '#d9733f', rarity: '传说', desc: '灯火映照下才显现的红影，一闪即逝。' }
  ];
  window.FISH = FISH;

  /* ---------- 场景注册 ---------- */
  Y.scene({
    id: 'pond',
    name: '后院·池塘',
    mount(root) {
      /* ---- 注入样式 ---- */
      const styleId = 'pond-style';
      if (!document.getElementById(styleId)) {
        const st = document.createElement('style');
        st.id = styleId;
        st.dataset.scene = 'pond';
        st.textContent = `
          .scene-pond { display:flex; flex-direction:column; align-items:center; justify-content:flex-start; }
          .scene-pond .pond-wrap { position:relative; width:100%; max-width:720px; aspect-ratio:4/3; border-radius:12px; overflow:hidden; background:var(--sky1); box-shadow:0 10px 40px rgba(0,0,0,.15), inset 0 0 0 1px var(--line); }
          .scene-pond .pond-canvas { display:block; width:100%; height:100%; touch-action:none; }
          .scene-pond .layer { position:absolute; inset:0; pointer-events:none; z-index:6; }
          .scene-pond .charge-ui { position:absolute; left:50%; bottom:18%; transform:translateX(-50%); pointer-events:auto; display:flex; flex-direction:column; align-items:center; gap:6px; }
          .scene-pond .charge-arc { width:120px; height:120px; transform:rotate(-90deg); filter:drop-shadow(0 4px 12px rgba(0,0,0,.2)); }
          .scene-pond .charge-arc circle { transition:stroke-dashoffset .1s linear; }
          .scene-pond .charge-text { font-family:var(--serif); font-size:14px; color:var(--ink); opacity:.8; text-shadow:0 1px 2px var(--paper); }
          .scene-pond .hint-bar { position:absolute; left:0; right:0; bottom:10%; text-align:center; pointer-events:none; font-size:12px; color:var(--ink); opacity:.6; letter-spacing:.1em; text-shadow:0 1px 2px var(--paper); transition:opacity .4s; }
          .scene-pond .hint-bar.hidden { opacity:0; pointer-events:none; }
          .scene-pond .bestiary-btn { position:absolute; right:16px; bottom:16px; z-index:10; pointer-events:auto; }
          .scene-pond .fish-modal .modal-card { max-width:360px; text-align:center; }
          .scene-pond .fish-silhouette { width:180px; height:180px; margin:0 auto 12px; filter:drop-shadow(0 8px 24px rgba(0,0,0,.15)); }
          .scene-pond .fish-name { font-family:var(--serif); font-size:20px; letter-spacing:.15em; margin:0 0 4px; }
          .scene-pond .fish-meta { display:flex; justify-content:center; gap:12px; margin:0 0 10px; font-size:12px; color:var(--ink2); }
          .scene-pond .fish-desc { font-size:13px; line-height:1.8; color:var(--ink); opacity:.85; margin:0 0 16px; white-space:pre-line; }
          .scene-pond .bestiary-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-top:16px; }
          .scene-pond .bestiary-slot { aspect-ratio:1; border-radius:10px; background:var(--card); border:1px solid var(--line); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; position:relative; overflow:hidden; }
          .scene-pond .bestiary-slot.owned { background:linear-gradient(180deg,var(--card),rgba(250,246,238,.6)); }
          .scene-pond .bestiary-slot .sil { width:60px; height:60px; opacity:.9; }
          .scene-pond .bestiary-slot .name { font-size:11px; text-align:center; line-height:1.3; padding:0 4px; }
          .scene-pond .bestiary-slot .rarity { font-size:10px; color:var(--deng); opacity:.8; }
          .scene-pond .bestiary-slot.locked .sil { opacity:.15; filter:grayscale(1); }
          .scene-pond .bestiary-slot.locked .name { opacity:.3; }
          @media (max-width:420px){ .scene-pond .bestiary-grid{grid-template-columns:repeat(2,1fr)} }
        `;
        document.head.appendChild(st);
      }

      /* ---- 背景：远山 + 天气粒子 ---- */
      root.insertAdjacentHTML('afterbegin', Y.ui.landscape({ seed: 'pond', layers: 4, w: 1000, hgt: 600, horizon: 0.68, mist: true }));
      const particleCtrl = Y.ui.particles(root);

      /* ---- 结构 ---- */
      const wrap = document.createElement('div');
      wrap.className = 'pond-wrap';
      root.appendChild(wrap);

      const canvas = document.createElement('canvas');
      canvas.className = 'pond-canvas';
      wrap.appendChild(canvas);

      const layer = document.createElement('div');
      layer.className = 'layer';
      wrap.appendChild(layer);

      /* 充能 UI */
      const chargeUi = document.createElement('div');
      chargeUi.className = 'charge-ui';
      chargeUi.hidden = true;
      chargeUi.innerHTML = `
        <svg class="charge-arc" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="none" stroke="var(--line)" stroke-width="8"/>
          <circle class="charge-prog" cx="60" cy="60" r="54" fill="none" stroke="var(--deng)" stroke-width="8" stroke-linecap="round" stroke-dasharray="339" stroke-dashoffset="339"/>
        </svg>
        <span class="charge-text">蓄力中…</span>
      `;
      layer.appendChild(chargeUi);

      /* 提示条 */
      const hintBar = document.createElement('div');
      hintBar.className = 'hint-bar';
      hintBar.textContent = '按住画面蓄力，松开抛竿';
      layer.appendChild(hintBar);

      /* 图鉴按钮 */
      const bestiaryBtn = document.createElement('button');
      bestiaryBtn.className = 'chip bestiary-btn';
      bestiaryBtn.textContent = '图鉴 0/8';
      layer.appendChild(bestiaryBtn);

      /* ---- Canvas 绘制逻辑 ---- */
      const ctx = canvas.getContext('2d');
      let dpr = 1, cw = 0, ch = 0;
      let rafId = 0;
      const lilyPads = [];
      const ripples = [];
      const bambooShadows = [];
      let lastTime = 0;

      /* 鱼线/浮漂状态 */
      const rod = { x: 0, y: 0, casting: false, castProgress: 0, float: null, fishTimer: 0, fishWindow: 0, hooked: false, hookFish: null, hookStart: 0 };

      /* 环境声 */
      let ambWater = null, ambExtra = null;
      function startAmbient() {
        ambWater = Y.audio.ambient('water', 0.45);
        const p = Y.period();
        if (p === 'dawn' || p === 'day') ambExtra = Y.audio.ambient('birds', 0.5);
        else ambExtra = Y.audio.ambient('night', 0.4);
      }
      function stopAmbient() {
        ambWater && ambWater.stop();
        ambExtra && ambExtra.stop();
        ambWater = ambExtra = null;
      }
      startAmbient();

      /* 随机数生成器（基于日期种子） */
      const daySeed = Y.hash('pond' + Y.dayStr());
      const rng = Y.rng(daySeed);

      /* 初始化荷叶、竹影 */
      function initSceneObjects(w, h) {
        lilyPads.length = 0;
        bambooShadows.length = 0;
        for (let i = 0; i < 14; i++) {
          const ang = rng() * Math.PI * 2;
          const rad = 0.15 + rng() * 0.28;
          const cx = 0.5 + Math.cos(ang) * rad;
          const cy = 0.55 + Math.sin(ang) * rad * 0.8;
          lilyPads.push({
            x: cx, y: cy,
            w: 0.08 + rng() * 0.06,
            rot: rng() * Math.PI * 2,
            phase: rng() * Math.PI * 2,
            speed: 0.0003 + rng() * 0.0005,
            leaves: 1 + (rng() * 3 | 0)
          });
        }
        for (let i = 0; i < 18; i++) {
          bambooShadows.push({
            x: 0.05 + rng() * 0.9,
            y: 0.08 + rng() * 0.35,
            h: 0.25 + rng() * 0.35,
            w: 0.006 + rng() * 0.008,
            sway: rng() * Math.PI * 2,
            speed: 0.0002 + rng() * 0.0004,
            opacity: 0.04 + rng() * 0.06
          });
        }
      }

      function resize() {
        const rect = wrap.getBoundingClientRect();
        cw = rect.width; ch = rect.height;
        dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = cw * dpr; canvas.height = ch * dpr;
        canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        initSceneObjects(cw, ch);
      }
      window.addEventListener('resize', resize);
      resize();

      /* 绘制辅助 */
      function drawWaterBackground(t) {
        const g = ctx.createLinearGradient(0, 0, 0, ch);
        const p = Y.period();
        if (p === 'night') {
          g.addColorStop(0, '#1a1f2e');
          g.addColorStop(0.5, '#141821');
          g.addColorStop(1, '#0d0f14');
        } else if (p === 'dusk') {
          g.addColorStop(0, '#3d2e3a');
          g.addColorStop(0.5, '#4a3540');
          g.addColorStop(1, '#2b1f2a');
        } else if (p === 'dawn') {
          g.addColorStop(0, '#2a3a4a');
          g.addColorStop(0.5, '#3a4a5a');
          g.addColorStop(1, '#2a3a4a');
        } else {
          g.addColorStop(0, '#3a5a6a');
          g.addColorStop(0.5, '#4a6a7a');
          g.addColorStop(1, '#3a5a6a');
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, cw, ch);

        /* 远处倒影条纹 */
        ctx.save();
        ctx.globalAlpha = 0.06;
        ctx.strokeStyle = p === 'night' ? '#f4ecd2' : '#ffffff';
        ctx.lineWidth = 1;
        for (let i = 0; i < 40; i++) {
          const y = ch * (0.15 + i * 0.02) + Math.sin(t * 0.0003 + i) * 2;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(cw, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawStoneRailing() {
        ctx.save();
        ctx.translate(0, ch * 0.18);
        ctx.fillStyle = Y.period() === 'night' ? '#2a2f3a' : '#5a5650';
        ctx.globalAlpha = Y.period() === 'night' ? 0.6 : 0.4;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(cw + 10, 0);
        ctx.lineTo(cw + 10, 24);
        ctx.lineTo(-10, 24);
        ctx.closePath();
        ctx.fill();
        /* 石柱 */
        for (let i = 0; i < 6; i++) {
          const x = cw * (0.1 + i * 0.16);
          ctx.fillRect(x - 6, -12, 12, 36);
        }
        ctx.restore();
      }

      function drawBambooShadows(t) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        bambooShadows.forEach(b => {
          const swayX = Math.sin(t * b.speed + b.sway) * 8;
          ctx.fillStyle = `rgba(43,42,40,${b.opacity})`;
          ctx.fillRect(
            cw * b.x + swayX - cw * b.w / 2,
            ch * b.y,
            cw * b.w,
            ch * b.h
          );
        });
        ctx.restore();
      }

      function drawLilyPads(t) {
        lilyPads.forEach(pad => {
          const px = cw * pad.x + Math.sin(t * pad.speed + pad.phase) * 4;
          const py = ch * pad.y + Math.cos(t * pad.speed + pad.phase) * 2;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pad.rot);
          const w = cw * pad.w;
          ctx.fillStyle = Y.period() === 'night' ? 'rgba(76,92,90,0.5)' : 'rgba(76,92,90,0.35)';
          ctx.strokeStyle = Y.period() === 'night' ? 'rgba(76,92,90,0.8)' : 'rgba(76,92,90,0.5)';
          ctx.lineWidth = 1.5;
          for (let i = 0; i < pad.leaves; i++) {
            const s = 1 - i * 0.15;
            ctx.beginPath();
            ctx.ellipse(0, 0, w * s, w * s * 0.65, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            /* 叶脉 */
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(w * s * 0.9, 0);
            ctx.stroke();
          }
          ctx.restore();
        });
      }

      function drawRipples(t) {
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.life += (t - lastTime) / 1000;
          const prog = r.life / r.maxLife;
          if (prog >= 1) { ripples.splice(i, 1); continue; }
          const radius = r.startR + (r.endR - r.startR) * prog;
          const alpha = (1 - prog) * r.alpha;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = Y.period() === 'night' ? '#f4ecd2' : '#ffffff';
          ctx.lineWidth = 1.5 * (1 - prog * 0.5);
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, radius, radius * 0.6, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      function addRipple(x, y, startR, endR, maxLife, alpha) {
        ripples.push({ x, y, startR, endR, maxLife, alpha, life: 0 });
      }

      /* 鱼线与浮漂绘制 */
      function drawRodAndFloat(t) {
        if (!rod.casting && !rod.float) return;
        ctx.save();
        ctx.strokeStyle = Y.period() === 'night' ? 'rgba(244,236,210,0.6)' : 'rgba(43,42,40,0.5)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 6]);
        ctx.lineCap = 'round';

        if (rod.casting) {
          /* 抛竿动画：从右上方抛出 */
          const prog = rod.castProgress;
          const startX = cw * 0.85;
          const startY = ch * 0.15;
          const targetX = rod.float ? rod.float.x : cw * (0.3 + rng() * 0.4);
          const targetY = rod.float ? rod.float.y : ch * (0.4 + rng() * 0.35);
          const curX = startX + (targetX - startX) * prog;
          const curY = startY + (targetY - startY) * prog;
          const rodTipX = cw * 0.9;
          const rodTipY = ch * 0.1;
          ctx.beginPath();
          ctx.moveTo(rodTipX, rodTipY);
          ctx.quadraticCurveTo(cw * 0.6, ch * 0.05, curX, curY);
          ctx.stroke();
          if (prog >= 1) {
            rod.casting = false;
            rod.float = { x: targetX, y: targetY, vy: 0, submerged: false, bobPhase: rng() * Math.PI * 2 };
            Y.audio.splash();
            addRipple(targetX, targetY, 4, 40, 1.2, 0.4);
            /* 随机鱼上钩时间 3-9 秒 */
            rod.fishWindow = 3000 + rng() * 6000;
            rod.fishTimer = t + rod.fishWindow;
            hintBar.textContent = '浮漂轻漂… 等待鱼讯';
            hintBar.classList.remove('hidden');
          }
        } else if (rod.float) {
          const f = rod.float;
          const rodTipX = cw * 0.9;
          const rodTipY = ch * 0.1;
          /* 线 */
          ctx.beginPath();
          ctx.moveTo(rodTipX, rodTipY);
          ctx.quadraticCurveTo(cw * 0.65, f.y - 20, f.x, f.y);
          ctx.stroke();
          /* 浮漂 */
          ctx.setLineDash([]);
          const bob = Math.sin(t * 0.003 + f.bobPhase) * 3;
          const fx = f.x, fy = f.y + bob;
          /* 浮漂本体 */
          ctx.fillStyle = Y.period() === 'night' ? '#e9b36a' : '#b5523b';
          ctx.beginPath();
          ctx.ellipse(fx, fy, 6, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = Y.period() === 'night' ? 'rgba(244,236,210,0.8)' : 'rgba(43,42,40,0.6)';
          ctx.lineWidth = 1;
          ctx.stroke();
          /* 浮漂顶部小旗 */
          ctx.fillStyle = Y.period() === 'night' ? '#f4ecd2' : '#2b2a28';
          ctx.fillRect(fx - 1, fy - 14, 2, 6);

          /* 检测咬钩 */
          if (!rod.hooked && t >= rod.fishTimer) {
            rod.hooked = true;
            rod.hookStart = t;
            /* 根据时段/天气决定鱼 */
            rod.hookFish = pickFish();
            f.submerged = true;
            Y.audio.splash();
            addRipple(fx, fy, 6, 60, 1.5, 0.6);
            hintBar.textContent = '浮漂猛沉！点按收线！';
            hintBar.style.color = 'var(--zhu)';
          }

          /* 咬钩后的倒计时 2 秒 */
          if (rod.hooked && !rod.hookedSuccess) {
            const elapsed = t - rod.hookStart;
            if (elapsed > 2000) {
              failHook();
            }
          }
        }
        ctx.restore();
      }

      /* 拟合鱼的概率 */
      function pickFish() {
        const p = Y.period();
        const w = Y.weather();
        let weights = FISH.map(f => {
          let wt = 1;
          if (f.rarity === '常见') wt = 40;
          else if (f.rarity === '少见') wt = 25;
          else if (f.rarity === '稀有') wt = 10;
          else if (f.rarity === '罕见') wt = 4;
          else if (f.rarity === '传说') wt = 1;
          if (f.id === 'wulin' && (w === 'fog' || p === 'night')) wt *= 5;
          if (f.id === 'dengying' && p === 'night') wt *= 8;
          if (f.id === 'yuebai' && p === 'night') wt *= 2;
          return { fish: f, weight: wt };
        });
        const total = weights.reduce((s, v) => s + v.weight, 0);
        let r = rng() * total;
        for (const v of weights) {
          r -= v.weight;
          if (r <= 0) return v.fish;
        }
        return weights[0].fish;
      }

      function failHook() {
        rod.hooked = false;
        rod.hookFish = null;
        rod.casting = false;
        rod.float = null;
        hintBar.textContent = '鱼儿游走了';
        hintBar.style.color = '';
        setTimeout(() => { hintBar.textContent = '按住画面蓄力，松开抛竿'; hintBar.classList.remove('hidden'); }, 1500);
      }

      function successHook() {
        rod.hookedSuccess = true;
        rod.hooked = false;
        const fish = rod.hookFish;
        rod.hookFish = null;
        rod.casting = false;
        rod.float = null;
        hintBar.classList.add('hidden');
        showFishCard(fish);
      }

      /* 鱼卡弹窗 */
      function showFishCard(fish) {
        const owned = (Y.state.fish[fish.id] || 0) > 0;
        const svg = fishSilhouetteSVG(fish.color);
        const html = `
          <div class="fish-modal">
            <svg class="fish-silhouette" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet">${svg}</svg>
            <h3 class="fish-name serif">${fish.name}</h3>
            <div class="fish-meta">
              <span>${fish.rarity}</span>
              <span>已收集 ${Y.state.fish[fish.id] || 0} 次</span>
            </div>
            <p class="fish-desc">${fish.desc}</p>
            <div class="menu-list" style="justify-content:center">
              <button class="chip primary" data-act="keep">收入图鉴</button>
              <button class="chip ghost" data-act="release">放生</button>
            </div>
          </div>
        `;
        const m = Y.ui.modal(html, { cls: 'fish-modal' });
        m.el.addEventListener('click', e => {
          const btn = e.target.closest('[data-act]');
          if (!btn) return;
          if (btn.dataset.act === 'keep') {
            Y.state.fish[fish.id] = (Y.state.fish[fish.id] || 0) + 1;
            Y.state.interactions++;
            Y.save();
            Y.ui.toast(`已收入图鉴 · ${fish.name}`);
            updateBestiaryBtn();
          } else {
            Y.state.released = (Y.state.released || 0) + 1;
            Y.save();
            Y.ui.toast(`已放生 · ${fish.name}`);
          }
          m.close();
        });
      }

      /* 鱼的水墨剪影 SVG（程序化生成 8 种不同轮廓） */
      function fishSilhouetteSVG(color) {
        // 简单的参数化鱼形路径
        const paths = {
          moli: 'M180,60 Q140,30 100,60 Q140,90 180,60 M100,60 Q80,60 60,45 Q80,60 100,60 Q80,60 60,75 Z',
          qingjiang: 'M180,60 Q150,40 110,60 Q150,80 180,60 M110,60 Q90,60 70,50 Q90,60 110,60 Q90,60 70,70 Z',
          yanzhi: 'M175,60 Q135,25 95,60 Q135,95 175,60 M95,60 Q75,55 55,45 Q70,60 95,60 Q75,65 55,75 Z',
          yuebai: 'M180,60 Q145,35 105,60 Q145,85 180,60 M105,60 Q85,60 65,52 Q85,60 105,60 Q85,60 65,68 Z',
          jinxian: 'M178,60 Q140,28 98,60 Q140,92 178,60 M98,60 Q78,58 58,48 Q78,60 98,60 Q78,62 58,72 Z',
          shiban: 'M170,60 Q130,35 95,60 Q130,85 170,60 M95,60 Q75,60 55,50 Q75,60 95,60 Q75,60 55,70 Z',
          wulin: 'M180,60 Q145,38 105,60 Q145,82 180,60 M105,60 Q85,60 65,55 Q85,60 105,60 Q85,60 65,65 Z',
          dengying: 'M185,60 Q150,20 100,60 Q150,100 185,60 M100,60 Q80,58 60,45 Q75,60 100,60 Q80,62 60,75 Z'
        };
        const d = paths[fish.id] || paths.moli;
        return `<path d="${d}" fill="${color}" opacity="0.92"/>`;
      }

      /* 图鉴弹窗 */
      bestiaryBtn.addEventListener('click', () => {
        const ownedCount = FISH.filter(f => (Y.state.fish[f.id] || 0) > 0).length;
        const slots = FISH.map(f => {
          const cnt = Y.state.fish[f.id] || 0;
          const owned = cnt > 0;
          return `
            <div class="bestiary-slot ${owned ? 'owned' : 'locked'}">
              <svg class="sil" viewBox="0 0 200 120">${fishSilhouetteSVG(f.color)}</svg>
              <span class="name">${owned ? f.name : '？？'}</span>
              ${owned ? `<span class="rarity">${f.rarity} ×${cnt}</span>` : ''}
            </div>
          `;
        }).join('');
        const html = `<h3 class="serif" style="margin:0 0 8px;letter-spacing:.15em">鱼类图鉴</h3><p class="muted small" style="margin:0 0 12px">${ownedCount}/8 种</p><div class="bestiary-grid">${slots}</div>`;
        Y.ui.modal(html);
      });

      function updateBestiaryBtn() {
        const owned = FISH.filter(f => (Y.state.fish[f.id] || 0) > 0).length;
        bestiaryBtn.textContent = `图鉴 ${owned}/8`;
      }
      updateBestiaryBtn();

      /* 充能交互 */
      let charging = false, chargeStart = 0, chargeMax = 1500;
      const chargeProgEl = chargeUi.querySelector('.charge-prog');
      const PERIMETER = 339;

      function onPointerDown(e) {
        if (rod.casting || rod.float || charging) return;
        charging = true;
        chargeStart = performance.now();
        chargeUi.hidden = false;
        hintBar.classList.add('hidden');
        layer.style.pointerEvents = 'auto';
        e.preventDefault();
      }
      function onPointerMove(e) {
        if (!charging) return;
        const now = performance.now();
        const prog = Math.min(1, (now - chargeStart) / chargeMax);
        chargeProgEl.style.strokeDashoffset = PERIMETER * (1 - prog);
        chargeUi.querySelector('.charge-text').textContent = prog >= 1 ? '可抛竿' : '蓄力中…';
      }
      function onPointerUp(e) {
        if (!charging) return;
        charging = false;
        chargeUi.hidden = true;
        const now = performance.now();
        const power = Math.min(1, (now - chargeStart) / chargeMax);
        if (power < 0.15) { Y.ui.toast('力度太轻，再试一次'); hintBar.classList.remove('hidden'); return; }
        rod.casting = true;
        rod.castProgress = 0;
        hintBar.textContent = '抛竿中…';
        hintBar.classList.remove('hidden');
      }

      layer.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      layer.addEventListener('pointerleave', onPointerUp);
      layer.style.touchAction = 'none';

      /* 收线点击（咬钩窗口期） */
      function onTapReel(e) {
        if (rod.hooked && !rod.hookedSuccess) {
          successHook();
        }
      }
      layer.addEventListener('pointerdown', onTapReel);

      /* 主循环 */
      function tick(t) {
        if (!lastTime) lastTime = t;
        const dt = t - lastTime; lastTime = t;

        ctx.clearRect(0, 0, cw, ch);
        drawWaterBackground(t);
        drawStoneRailing();
        drawBambooShadows(t);
        drawLilyPads(t);
        drawRipples(t);

        /* 抛竿进度 */
        if (rod.casting) {
          rod.castProgress += dt / 800; // 800ms 抛竿动画
          if (rod.castProgress > 1) rod.castProgress = 1;
        }

        drawRodAndFloat(t);

        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);

      /* ---- unmount 清理 ---- */
      root._pondCleanup = function () {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        layer.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        layer.removeEventListener('pointerleave', onPointerUp);
        layer.removeEventListener('pointerdown', onTapReel);
        stopAmbient();
        particleCtrl.stop();
        const st = document.getElementById(styleId);
        st && st.remove();
      };
    },
    unmount() {
      if (currentRoot && currentRoot._pondCleanup) currentRoot._pondCleanup();
    }
  });

  /* 兼容路由器在 mount 时传入的 root 变量名 */
  let currentRoot = null;
  const originalMount = Y.scenes.pond.mount;
  Y.scenes.pond.mount = function (root) {
    currentRoot = root;
    originalMount(root);
  };

})();
```