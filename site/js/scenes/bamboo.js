/* 竹林·听雨：水墨竹层次 · 雨量滑杆 · 风铃 · 石灯笼暖光 · 计时 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const css = `
  .scene-bamboo{background:linear-gradient(180deg,var(--sky1),var(--sky2))}
  .scene-bamboo .grove{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}
  .scene-bamboo .sway{transform-box:fill-box;transform-origin:50% 100%;animation:bsway var(--d,9s) ease-in-out infinite alternate}
  @keyframes bsway{0%{transform:rotate(-.6deg)}100%{transform:rotate(.8deg)}}
  .scene-bamboo .leafs{transform-box:fill-box;transform-origin:0 0;animation:lsway var(--d,5s) ease-in-out infinite alternate}
  @keyframes lsway{0%{transform:rotate(-2deg)}100%{transform:rotate(2.5deg)}}
  .scene-bamboo .warm{position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse 60% 40% at 18% 88%,rgba(233,170,90,var(--wa,.12)),transparent 70%)}
  body[data-period=dusk] .scene-bamboo .warm{--wa:.3} body[data-period=night] .scene-bamboo .warm{--wa:.42}
  .scene-bamboo .ground{position:absolute;left:0;right:0;bottom:0;height:24%;z-index:2;pointer-events:none}
  .scene-bamboo .pud{position:absolute;border:1px solid rgba(240,236,226,.5);border-radius:50%;transform:scale(0);animation:pud 3.2s ease-out infinite}
  @keyframes pud{0%{transform:scale(.1);opacity:.7}100%{transform:scale(1.6);opacity:0}}
  .scene-bamboo .stone-lantern{position:absolute;left:4%;bottom:calc(var(--foot-h) + 4px);width:min(22vw,110px);z-index:3;pointer-events:none}
  .scene-bamboo .chime{position:absolute;right:9%;top:56px;width:min(14vw,56px);z-index:4;transform-origin:50% 0;animation:cs 6s ease-in-out infinite;pointer-events:none}
  .scene-bamboo .chime.ring{animation:cr .7s ease-out 3}
  @keyframes cs{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
  @keyframes cr{20%{transform:rotate(11deg)}50%{transform:rotate(-8deg)}80%{transform:rotate(3deg)}}
  .scene-bamboo .layer{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:calc(100dvh - 64px - var(--foot-h) - 16px)}
  .scene-bamboo .ctl{width:min(92vw,420px);display:grid;gap:10px}
  .scene-bamboo .ctl h3{margin:0;font-family:var(--serif);font-weight:600;letter-spacing:.28em;font-size:16px}
  .scene-bamboo .ctl .sub{font-size:12px;opacity:.7;letter-spacing:.1em}
  body[data-period=night] .scene-bamboo .ctl,body[data-period=dusk] .scene-bamboo .ctl{background:rgba(30,26,22,.62);color:#efe6d4;border-color:rgba(239,230,212,.14)}
  body[data-period=night] .scene-bamboo .ctl .chip,body[data-period=dusk] .scene-bamboo .ctl .chip{background:rgba(0,0,0,.2);color:#efe6d4;border-color:rgba(239,230,212,.2)}
  @media (max-width:899px){.scene-bamboo .layer{justify-content:flex-start}.scene-bamboo .ctl{background:rgba(250,246,238,.7)}.scene-bamboo .chime{top:auto;bottom:calc(var(--foot-h) + 150px)}}
  @media (min-width:900px){.scene-bamboo .layer{align-items:flex-end;padding-right:4vw}.scene-bamboo .stone-lantern{width:120px;left:8%}}`;

  // 一根竹：渐细竿身 + 竹节 + 侧光
  function stalk(r, x, w, top, bottom, col, hi) {
    const n = 5 + Math.floor(r() * 3); const seg = (bottom - top) / n; let s = '';
    const lean = (r() - 0.5) * w * 3;
    s += `<path d="M${x - w / 2} ${bottom} L${x - w * 0.4 + lean} ${top} L${x + w * 0.4 + lean} ${top} L${x + w / 2} ${bottom} Z" fill="${col}"/>`;
    s += `<path d="M${x - w * 0.22} ${bottom} L${x - w * 0.18 + lean} ${top}" stroke="${hi}" stroke-width="${Math.max(0.6, w * 0.16)}" opacity=".35"/>`;
    for (let i = 1; i < n; i++) { const y = bottom - seg * i - (r() - 0.5) * seg * 0.2; const xo = x + lean * (bottom - y) / (bottom - top); s += `<path d="M${xo - w * 0.62} ${y} Q${xo} ${y - w * 0.35} ${xo + w * 0.62} ${y}" stroke="${col}" stroke-width="${Math.max(1, w * 0.32)}" fill="none" stroke-linecap="round"/><path d="M${xo - w * 0.5} ${y + 1.5} H${xo + w * 0.5}" stroke="${hi}" stroke-width=".8" opacity=".3"/>`; }
    return { svg: s, lean };
  }
  // 「个」「介」字式叶丛：一组 3–5 片尖叶
  function leafCluster(r, x, y, size, col) {
    const k = 3 + Math.floor(r() * 3), base = 0.4 + r() * 1.6, dir = r() < 0.5 ? -1 : 1; let s = '';
    for (let i = 0; i < k; i++) {
      const a = (base + (i - (k - 1) / 2) * 0.38) * dir + Math.PI / 2 * (dir < 0 ? 0 : 0); const L = size * (0.75 + r() * 0.5), W = L * 0.13;
      const ex = x + Math.cos(a) * L, ey = y + Math.abs(Math.sin(a)) * L * 0.9 + L * 0.15;
      const nx = -Math.sin(a) * W, ny = Math.cos(a) * W;
      const mx = (x + ex) / 2, my = (y + ey) / 2;
      s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)} Q${(mx - nx * 0.6).toFixed(1)} ${(my - ny * 0.6).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Z" fill="${col}"/>`;
    }
    return `<g class="leafs" style="--d:${(4 + r() * 4).toFixed(1)}s;animation-delay:${(-r() * 6).toFixed(1)}s">${s}</g>`;
  }
  function grove(W, H) {
    const r = Y.rng(Y.hash('bamboo-grove')); const night = Y.period() === 'night';
    const L = [ // 远 → 近
      { col: 'var(--m0)', n: 14, w: [3, 6], blur: true, op: 0.55 },
      { col: 'var(--m1)', n: 10, w: [5, 9], blur: true, op: 0.75 },
      { col: 'var(--m2)', n: 7, w: [9, 15], blur: false, op: 0.9 },
      { col: night ? '#0e1218' : '#2c3532', n: 4, w: [16, 26], blur: false, op: 1 }
    ];
    let s = `<svg class="grove" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs>
      <linearGradient id="bmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--mist)" stop-opacity="0"/><stop offset=".6" stop-color="var(--mist)" stop-opacity=".7"/><stop offset="1" stop-color="var(--mist)" stop-opacity=".95"/></linearGradient></defs>`;
    L.forEach((l, i) => {
      const bottom = H * (0.74 + i * 0.08); let g = '';
      for (let j = 0; j < l.n; j++) {
        const x = (j + 0.2 + r() * 0.6) / l.n * W * 1.1 - W * 0.05; const w = l.w[0] + r() * (l.w[1] - l.w[0]);
        if (i === 3 && x > W * 0.3 && x < W * 0.7) continue; // 近景留出中间空白
        const st = stalk(r, x, w, -20, bottom, l.col, night ? '#5a6878' : '#e8efe6');
        let leaves = '';
        const nl = 2 + Math.floor(r() * (i < 2 ? 3 : 4));
        for (let q = 0; q < nl; q++) { const y = H * (0.05 + r() * (i === 3 ? 0.3 : 0.5)); leaves += leafCluster(r, x + st.lean * (bottom - y) / bottom, y, w * (i < 2 ? 5 : 3.4) + 16, l.col); }
        g += `<g class="sway" style="--d:${(7 + r() * 6).toFixed(1)}s;animation-delay:${(-r() * 8).toFixed(1)}s">${st.svg}${leaves}</g>`;
      }
      s += `<g opacity="${l.op}" ${l.blur ? 'filter="url(#inkblur)"' : ''}>${g}</g>`;
      if (i < 3) s += `<rect x="0" y="${H * (0.38 + i * 0.1)}" width="${W}" height="${H * 0.62}" fill="url(#bmist)" opacity="${0.55 - i * 0.12}"/>`;
    });
    // 地面：淡墨地与石径
    s += `<path d="M0 ${H * 0.86} Q${W * 0.5} ${H * 0.8} ${W} ${H * 0.87} L${W} ${H} L0 ${H} Z" fill="${night ? '#151a22' : 'var(--m1)'}" opacity=".55"/>`;
    for (let i = 0; i < 6; i++) { const y = H * (0.88 + i * 0.022), x = W * (0.42 + Math.sin(i * 1.3) * 0.08); s += `<ellipse cx="${x}" cy="${y}" rx="${18 + i * 7}" ry="${4 + i * 1.6}" fill="${night ? '#2a313c' : 'var(--m2)'}" opacity=".55"/>`; }
    return s + '</svg>';
  }
  const CHIME = `<svg class="chime" viewBox="0 0 60 130" aria-hidden="true"><line x1="30" y1="0" x2="30" y2="22" stroke="currentColor" stroke-opacity=".5"/>
    <path d="M30 22 Q40 22 41 34 L44 56 Q45 60 48 61 L12 61 Q15 60 16 56 L19 34 Q20 22 30 22 Z" fill="#55685f" stroke="#2c3733"/>
    <path d="M22 34 Q21 48 19 58" stroke="#a9bdb2" stroke-opacity=".45" stroke-width="2" fill="none"/><rect x="11" y="60" width="38" height="3" rx="1.5" fill="#2c3733"/>
    <line x1="30" y1="50" x2="30" y2="76" stroke="#2c3733" stroke-width="1.5"/><circle cx="30" cy="70" r="3" fill="#2c3733"/>
    <path d="M24 78 H36 V120 L30 115 L24 120 Z" fill="#efe6d4" stroke="#b5523b" stroke-opacity=".5" stroke-width=".8"/></svg>`;

  let st = null;
  Y.scene({
    id: 'bamboo', name: '竹林·听雨',
    mount(root) {
      if (!document.querySelector('style[data-scene=bamboo]')) { const s = document.createElement('style'); s.dataset.scene = 'bamboo'; s.textContent = css; document.head.appendChild(s); }
      st = { v: 0.5 };
      root.insertAdjacentHTML('afterbegin', U.landscape({ seed: 'bamboo', layers: 3, horizon: 0.45 }));
      const host = document.createElement('div'); host.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none';
      root.appendChild(host);
      const draw = () => { host.innerHTML = grove(Math.max(320, root.clientWidth), Math.max(560, root.clientHeight)); };
      draw(); st.onResize = () => { clearTimeout(st.rt); st.rt = setTimeout(() => st && draw(), 250); }; window.addEventListener('resize', st.onResize);
      root.insertAdjacentHTML('beforeend', `<div class="warm"></div>`);
      const ground = U.h(`<div class="ground">${Array.from({ length: 7 }, (_, i) => `<i class="pud" style="left:${8 + i * 13 + (i % 2) * 4}%;top:${30 + (i * 37) % 50}%;width:${50 + (i % 3) * 22}px;height:${12 + (i % 3) * 5}px;animation-delay:${(i * 0.47).toFixed(2)}s"></i>`).join('')}</div>`);
      root.appendChild(ground);
      root.insertAdjacentHTML('beforeend', U.stoneLantern({}) + CHIME);
      st.chime = root.querySelector('.chime');
      st.fx = U.particles(root, 'rain', { density: st.v });
      const title = Y.weather() === 'clear' ? '竹间细雨' : '竹林听雨';
      const layer = U.h(`<div class="layer"><div class="card ctl">
        <div><h3>${title}</h3><div class="sub">雨落在竹叶上，慢慢听。</div></div>
        <label class="row" style="margin:0">雨量 <input type="range" min="0" max="1" step="0.01" value="${st.v}" aria-label="雨量"><span class="serif rv" style="min-width:3em;text-align:right">50%</span></label>
        <div class="small">累计听雨 <b class="serif rm">${S.rainMin}</b> 分钟</div>
        <div class="tbox"></div></div></div>`);
      root.appendChild(layer);
      const rv = layer.querySelector('.rv');
      layer.querySelector('input').addEventListener('input', e => { st.v = +e.target.value; rv.textContent = Math.round(st.v * 100) + '%'; st.rain.set(0.15 + st.v * 0.75); st.fx.set(Math.max(0.05, st.v)); });
      st.timer = U.timer(layer.querySelector('.tbox'), {
        options: [3, 5, 10], label: '听雨', onStart: () => Y.audio.chime(0.18),
        onDone: (min) => { if (min > 0) { S.rainMin += min; S.interactions++; Y.save(); layer.querySelector('.rm').textContent = S.rainMin; } Y.audio.chime(0.2); U.toast(min > 0 ? `听雨 ${min} 分钟` : '雨还在下，随时再来'); }
      });
      st.rain = Y.audio.ambient('rain', 0.15 + st.v * 0.75); st.wind = Y.audio.ambient('wind', 0.2);
      const ring = () => { if (!st) return; Y.audio.chime(0.16); st.chime.classList.remove('ring'); void st.chime.getBBox(); st.chime.classList.add('ring'); st.ct = setTimeout(ring, 6000 + Math.random() * 9000); };
      st.ct = setTimeout(ring, 4000);
    },
    unmount() { if (!st) return; clearTimeout(st.ct); clearTimeout(st.rt); window.removeEventListener('resize', st.onResize); st.timer.stop(); st.rain.stop(); st.wind.stop(); st.fx.stop(); st = null; }
  });
})();
