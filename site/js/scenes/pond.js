/* 后院·池塘：抛竿 → 等浮漂 → 下沉时点按收线 → 收入图鉴 / 放生 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const FISH = [
    { id: 'moli', name: '墨鲤', color: '#2f3432', rarity: '常见', w: 22, desc: '像一笔没干透的墨，在水里慢慢化开。' },
    { id: 'qingjiang', name: '青鳉', color: '#5f7f78', rarity: '常见', w: 22, desc: '小小一尾，总是成群地路过。' },
    { id: 'yanzhi', name: '胭脂鲫', color: '#b5523b', rarity: '少见', w: 14, desc: '鳞上一抹淡红，像傍晚落进了池子。' },
    { id: 'yuebai', name: '月白鲦', color: '#b8c2c0', rarity: '少见', w: 14, desc: '游得很快，只留下一道浅浅的白。' },
    { id: 'jinxian', name: '金线鳑鲏', color: '#c79a3e', rarity: '少见', w: 12, desc: '侧身有一线金色，晴天里格外亮。' },
    { id: 'shiban', name: '石斑小鳜', color: '#6b5a44', rarity: '少见', w: 10, desc: '爱躲在石缝边，花纹像青苔。' },
    { id: 'wulin', name: '雾鳞鱼', color: '#8d9aa6', rarity: '稀有', w: 4, desc: '起雾或入夜时才肯浮上来看看。' },
    { id: 'dengying', name: '灯影锦鲤', color: '#e9a14e', rarity: '珍稀', w: 2, desc: '水面映着灯笼时，它也像一盏灯。' }
  ];
  window.FISH = FISH;
  const fishSvg = (c, big) => `<svg viewBox="0 0 120 60" width="${big ? 200 : 64}" height="${big ? 100 : 32}" aria-hidden="true">
    <defs><radialGradient id="fg${c.slice(1)}" cx=".35" cy=".45"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}"/></radialGradient></defs>
    <path d="M8 30 C26 6 62 4 84 22 L108 8 Q102 30 108 52 L84 38 C62 56 26 54 8 30 Z" fill="url(#fg${c.slice(1)})" filter="url(#inkedge)"/>
    <path d="M44 14 Q54 4 66 12" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M30 30 Q46 24 62 30" stroke="#f3ecdf" stroke-opacity=".25" stroke-width="1.5" fill="none"/>
    <circle cx="22" cy="27" r="2.6" fill="#f3ecdf"/><circle cx="22" cy="27" r="1.2" fill="#1d1c1a"/></svg>`;
  const css = `
  .scene-pond{padding:0}
  .scene-pond canvas.pondc{position:absolute;inset:0;width:100%;height:100%;touch-action:none;z-index:3;cursor:pointer}
  .scene-pond .ui{position:absolute;left:0;right:0;bottom:calc(var(--foot-h) + 14px);z-index:7;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
  .scene-pond .ui>*{pointer-events:auto}
  .scene-pond .msg{font-family:var(--serif);letter-spacing:.18em;font-size:15px;padding:8px 18px;border-radius:999px;background:var(--card);border:1px solid var(--line);transition:opacity .4s}
  .scene-pond .dexbtn{position:absolute;right:14px;top:64px;z-index:7}
  .scene-pond .fishcard{text-align:center}
  .scene-pond .fishcard .rar{display:inline-block;font-size:11px;letter-spacing:.2em;border:1px solid var(--zhu);color:var(--zhu);border-radius:4px;padding:1px 8px;margin-bottom:6px}
  .scene-pond .fishcard p{font-family:var(--serif);letter-spacing:.08em;line-height:1.8}
  .scene-pond-dex{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}
  .scene-pond-dex div{text-align:center;font-size:12px;padding:8px 2px;border:1px solid rgba(0,0,0,.08);border-radius:8px}
  .scene-pond-dex .no{opacity:.35}`;
  let st = null;

  function pick() {
    const p = Y.period(), wx = Y.weather();
    const pool = FISH.map(f => {
      let w = f.w;
      if (f.id === 'wulin' && (wx === 'fog' || p === 'night')) w *= 4;
      if (f.id === 'dengying' && p === 'night') w *= 4;
      if (f.id === 'jinxian' && wx === 'clear' && p === 'day') w *= 1.5;
      return [f, w];
    });
    let r = Math.random() * pool.reduce((a, b) => a + b[1], 0);
    for (const [f, w] of pool) { r -= w; if (r <= 0) return f; }
    return FISH[0];
  }

  function setup(root) {
    const c = document.createElement('canvas'); c.className = 'pondc'; root.appendChild(c);
    const g = c.getContext('2d');
    st.c = c; st.g = g;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1); st.W = c.clientWidth; st.H = c.clientHeight;
      c.width = st.W * dpr; c.height = st.H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.horizon = st.H * 0.36;
      const r = Y.rng(Y.hash('pond' + Y.dayStr()));
      st.leaves = Array.from({ length: 9 }, (_, i) => ({ x: r() * st.W, y: st.horizon + 30 + r() * (st.H - st.horizon) * 0.8, s: 18 + r() * 26, a: r() * 6, flower: r() < 0.25 }));
      st.shadows = Array.from({ length: 5 }, () => ({ x: r() * st.W, y: st.horizon + 60 + r() * (st.H - st.horizon - 120), v: (r() - 0.5) * 0.5, s: 14 + r() * 14, ph: r() * 6 }));
      st.rodBase = { x: st.W * 0.92, y: st.H * 0.98 };
    };
    resize(); st.onResize = resize; window.addEventListener('resize', resize);
  }

  function drawLeaf(g, l, t) {
    const sway = Math.sin(t / 2400 + l.a) * 2;
    g.save(); g.translate(l.x + sway, l.y); g.scale(1, 0.42);
    g.fillStyle = 'rgba(70,98,84,.82)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, l.s, l.a, l.a + Math.PI * 1.88); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,50,40,.35)'; g.lineWidth = 1.5;
    for (let k = 0; k < 7; k++) { const an = l.a + k * 0.9; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an) * l.s * 0.9, Math.sin(an) * l.s * 0.9); g.stroke(); }
    g.restore();
    if (l.flower) { g.fillStyle = 'rgba(232,170,170,.9)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(l.x + sway + Math.cos(k * 1.25) * 5, l.y - 8 + Math.sin(k * 1.25) * 2, 4, 9, k * 1.25, 0, 7); g.fill(); } g.fillStyle = '#e9c46a'; g.beginPath(); g.arc(l.x + sway, l.y - 9, 3, 0, 7); g.fill(); }
  }

  function frame(t) {
    if (!st) return;
    const { g, W, H, horizon } = st; const night = Y.period() === 'night', dusk = Y.period() === 'dusk';
    g.clearRect(0, 0, W, H);
    // 水面
    const wg = g.createLinearGradient(0, horizon, 0, H);
    if (night) { wg.addColorStop(0, '#2a3446'); wg.addColorStop(1, '#0f141c'); }
    else if (dusk) { wg.addColorStop(0, '#b9928c'); wg.addColorStop(1, '#3b3a44'); }
    else { wg.addColorStop(0, '#a9b9b4'); wg.addColorStop(0.4, '#6f8a86'); wg.addColorStop(1, '#2f4442'); }
    g.fillStyle = wg; g.fillRect(0, horizon, W, H - horizon);
    // 岸线与石栏倒影
    g.fillStyle = night ? 'rgba(10,12,18,.6)' : 'rgba(43,42,40,.35)'; g.fillRect(0, horizon - 4, W, 6);
    g.strokeStyle = night ? 'rgba(234,228,214,.08)' : 'rgba(255,255,255,.18)'; g.lineWidth = 1;
    for (let i = 0; i < 26; i++) { const y = horizon + 10 + Math.pow(i / 26, 1.6) * (H - horizon); const off = Math.sin(t / 1800 + i) * 18; g.beginPath(); g.moveTo(W * 0.1 + off, y); g.lineTo(W * (0.35 + (i % 5) * 0.1) + off, y); g.stroke(); }
    if (night) { // 灯笼倒影
      const lx = W * 0.2; const gr = g.createRadialGradient(lx, horizon + 50, 0, lx, horizon + 50, 120); gr.addColorStop(0, 'rgba(233,179,106,.45)'); gr.addColorStop(1, 'rgba(233,179,106,0)'); g.fillStyle = gr; g.fillRect(lx - 120, horizon, 240, 200);
      g.fillStyle = 'rgba(233,179,106,.5)'; for (let i = 0; i < 6; i++) g.fillRect(lx - 8 + Math.sin(t / 500 + i) * 4, horizon + 20 + i * 14, 16 - i * 2, 2);
    }
    // 鱼影
    for (const f of st.shadows) {
      f.x += f.v + Math.sin(t / 2000 + f.ph) * 0.2; if (f.x < -40) f.x = W + 40; if (f.x > W + 40) f.x = -40;
      g.save(); g.translate(f.x, f.y); g.scale(f.v < 0 ? -1 : 1, 1); g.fillStyle = night ? 'rgba(0,0,0,.35)' : 'rgba(25,35,33,.22)';
      g.beginPath(); g.ellipse(0, 0, f.s, f.s * 0.32, 0, 0, 7); g.moveTo(-f.s, 0); g.lineTo(-f.s * 1.5, -f.s * 0.3 + Math.sin(t / 200 + f.ph) * 2); g.lineTo(-f.s * 1.5, f.s * 0.3); g.fill(); g.restore();
    }
    // 涟漪
    st.ripples = st.ripples.filter(r => r.a > 0.02);
    for (const r of st.ripples) { r.r += r.v; r.a *= 0.975; g.strokeStyle = `rgba(240,240,232,${r.a})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * 0.36, 0, 0, 7); g.stroke(); }
    if (Math.random() < 0.02) st.ripples.push({ x: Math.random() * W, y: horizon + 20 + Math.random() * (H - horizon - 40), r: 2, v: 0.4, a: 0.35 });
    if (Y.weather() === 'rain' && Math.random() < 0.5) st.ripples.push({ x: Math.random() * W, y: horizon + 10 + Math.random() * (H - horizon), r: 1, v: 0.5, a: 0.4 });
    for (const l of st.leaves) drawLeaf(g, l, t);
    // 钓竿与线
    const fl = st.float, base = st.rodBase, tip = { x: W * 0.62, y: H * 0.56 };
    if (st.mode === 'charge') { st.power = Math.min(1, (t - st.chargeAt) / 1300); tip.x -= st.power * 30; tip.y += st.power * 40; }
    g.strokeStyle = night ? '#a58c6a' : '#5a4632'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(base.x, base.y); g.quadraticCurveTo((base.x + tip.x) / 2 + 20, (base.y + tip.y) / 2 + 10, tip.x, tip.y); g.stroke();
    g.lineWidth = 2; g.strokeStyle = night ? '#c9b08a' : '#7a6248'; for (let k = 1; k < 4; k++) { const q = k / 4; const x = base.x + (tip.x - base.x) * q, y = base.y + (tip.y - base.y) * q; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.stroke(); }
    if (fl) {
      if (st.mode === 'flying') { const k = Math.min(1, (t - fl.t0) / 700); fl.x = fl.sx + (fl.tx - fl.sx) * k; fl.y = fl.sy + (fl.ty - fl.sy) * k - Math.sin(k * Math.PI) * 120; if (k >= 1) { st.mode = 'wait'; Y.audio.splash(0.2); st.ripples.push({ x: fl.tx, y: fl.ty, r: 2, v: 0.9, a: 0.7 }); st.biteAt = t + 3000 + Math.random() * 6000; msg('静静等浮漂……'); } }
      let fy = fl.y, dip = 0;
      if (st.mode === 'wait') { fy = fl.ty + Math.sin(t / 700) * 1.5; if (t > st.biteAt) { st.mode = 'bite'; st.biteEnd = t + 2000; Y.audio.drop(0.12, 500); msg('浮漂沉了，点一下！'); } }
      if (st.mode === 'bite') { dip = 6 + Math.sin(t / 60) * 3; fy = fl.ty + dip; if (Math.random() < 0.2) st.ripples.push({ x: fl.x, y: fl.ty, r: 3, v: 1.1, a: 0.6 }); if (t > st.biteEnd) { st.mode = 'idle'; st.float = null; U.toast('鱼儿游走了'); msg('按住画面蓄力，松开抛竿'); } }
      g.strokeStyle = night ? 'rgba(234,228,214,.5)' : 'rgba(43,42,40,.45)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(tip.x, tip.y); g.quadraticCurveTo((tip.x + fl.x) / 2, Math.max(tip.y, fy) + 30, fl.x, fy); g.stroke();
      if (st.float) { g.fillStyle = '#b5523b'; g.beginPath(); g.ellipse(fl.x, fy - 6, 3.2, 7, 0, 0, 7); g.fill(); g.fillStyle = '#f3ecdf'; g.beginPath(); g.ellipse(fl.x, fy - 1, 3.2, 3, 0, 0, 7); g.fill(); }
    }
    if (st.mode === 'charge') { // 力度弧
      g.strokeStyle = 'rgba(233,179,106,.85)'; g.lineWidth = 4; g.beginPath(); g.arc(st.px, st.py, 36, -Math.PI / 2, -Math.PI / 2 + st.power * Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.beginPath(); g.arc(st.px, st.py, 36, 0, 7); g.stroke();
    }
    st.raf = requestAnimationFrame(frame);
  }
  function msg(s) { if (st) st.msgEl.textContent = s; }
  function caught() {
    const f = pick(); st.mode = 'idle'; st.float = null; Y.audio.splash(0.3); setTimeout(() => Y.audio.chime(0.15), 300);
    const m = U.modal(`<div class="scene-pond fishcard" style="padding:0;min-height:0">${fishSvg(f.color, true)}<div class="rar">${f.rarity}</div><h3>${f.name}</h3><p>${f.desc}</p>
      <div class="menu-list" style="justify-content:center"><button class="chip primary" data-k="keep">收入图鉴</button><button class="chip" data-k="free">放生</button></div></div>`, { onClose: () => msg('按住画面蓄力，松开抛竿') });
    m.el.addEventListener('click', e => {
      const k = e.target.closest('[data-k]'); if (!k) return;
      if (k.dataset.k === 'keep') { const first = !S.fish[f.id]; S.fish[f.id] = (S.fish[f.id] || 0) + 1; S.interactions++; Y.save(); U.toast(first ? `${f.name} 记入图鉴` : `${f.name} ×${S.fish[f.id]}`); }
      else { S.released = (S.released || 0) + 1; S.interactions++; Y.save(); U.toast('它游回去了'); Y.audio.splash(0.15); }
      updDex(); m.close();
    });
  }
  function updDex() { if (st) st.dexBtn.textContent = `图鉴 ${FISH.filter(f => S.fish[f.id]).length}/8`; }
  function openDex() {
    U.modal(`<h3>池塘图鉴</h3><p class="small muted">雾天与夜里，水下会有不一样的影子。</p><div class="scene-pond-dex">${FISH.map(f => S.fish[f.id] ? `<div>${fishSvg(f.color)}<br>${f.name}<br><span class="muted">×${S.fish[f.id]}</span></div>` : `<div class="no">${fishSvg('#9a948a')}<br>？</div>`).join('')}</div>`);
  }

  Y.scene({
    id: 'pond', name: '后院·池塘',
    mount(root) {
      if (!document.querySelector('style[data-scene=pond]')) { const s = document.createElement('style'); s.dataset.scene = 'pond'; s.textContent = css; document.head.appendChild(s); }
      root.insertAdjacentHTML('afterbegin', U.landscape({ seed: 'pond', layers: 4, horizon: 0.3, mist: true }));
      st = { mode: 'idle', ripples: [], float: null };
      setup(root);
      st.fx = U.particles(root);
      const ui = U.h(`<div class="ui"><div class="msg">按住画面蓄力，松开抛竿</div></div>`); root.appendChild(ui); st.msgEl = ui.querySelector('.msg');
      st.dexBtn = U.h(`<button class="chip dexbtn"></button>`); root.appendChild(st.dexBtn); st.dexBtn.addEventListener('click', openDex); updDex();
      const c = st.c;
      c.addEventListener('pointerdown', e => {
        if (!st) return; const r = c.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
        if (st.mode === 'bite') { caught(); return; }
        if (st.mode === 'wait' || st.mode === 'flying') { st.mode = 'idle'; st.float = null; msg('收竿了。按住蓄力，再抛一次'); return; }
        st.mode = 'charge'; st.chargeAt = performance.now(); st.power = 0; st.px = x; st.py = y; c.setPointerCapture(e.pointerId);
      });
      const release = () => {
        if (!st || st.mode !== 'charge') return;
        const p = Math.max(0.15, st.power); const tip = { x: st.W * 0.62, y: st.H * 0.56 };
        const ty = st.H * 0.52 - p * (st.H * 0.52 - st.horizon - 30); const tx = st.W * (0.2 + Math.random() * 0.5);
        st.float = { sx: tip.x, sy: tip.y, tx, ty, x: tip.x, y: tip.y, t0: performance.now() }; st.mode = 'flying';
        Y.audio.swish(0.4, 0.08, 1800);
      };
      c.addEventListener('pointerup', release); c.addEventListener('pointercancel', release);
      const p = Y.period();
      st.amb = [Y.audio.ambient('water', 0.45), p === 'dawn' || p === 'day' ? Y.audio.ambient('birds', 0.5) : Y.audio.ambient('night', 0.4)];
      st.raf = requestAnimationFrame(frame);
    },
    unmount() { if (!st) return; cancelAnimationFrame(st.raf); window.removeEventListener('resize', st.onResize); st.amb.forEach(a => a.stop()); st.fx && st.fx.stop(); st = null; }
  });
})();
