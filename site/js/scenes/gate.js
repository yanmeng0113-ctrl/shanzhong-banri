/* 山门石阶：地图入口 · 今日一句 · 阿墨 · 知了 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const PLACES = [ // 沿山路由下而上
    { id: 'sweep', name: '庭院', sub: '扫叶', x: 24, y: 80, icon: 'leaf' },
    { id: 'bell', name: '钟楼', sub: '晨钟暮鼓', x: 75, y: 72, icon: 'bell' },
    { id: 'zen', name: '禅堂', sub: '听经', x: 46, y: 61, icon: 'hall', star: 1 },
    { id: 'pond', name: '后院', sub: '池塘', x: 17, y: 50, icon: 'pond', star: 1 },
    { id: 'tea', name: '茶室', sub: '煮茶', x: 77, y: 47, icon: 'tea' },
    { id: 'copy', name: '抄经堂', sub: '描红', x: 35, y: 34, icon: 'brush' },
    { id: 'bamboo', name: '竹林', sub: '听雨', x: 76, y: 24, icon: 'bamboo', star: 1 },
    { id: 'lantern', name: '山顶', sub: '放灯', x: 50, y: 9, icon: 'lantern' }
  ];
  const ICON = {
    hall: '<path d="M4 20 L24 9 L44 20 Z" fill="var(--ink)"/><path d="M2 20 Q24 14 46 20" stroke="var(--ink)" stroke-width="2" fill="none"/><rect x="10" y="20" width="28" height="14" fill="var(--paper)" stroke="var(--ink)"/><rect x="21" y="24" width="6" height="10" fill="var(--deng)"/>',
    pond: '<ellipse cx="24" cy="26" rx="20" ry="8" fill="none" stroke="var(--dai)" stroke-width="2"/><ellipse cx="24" cy="26" rx="11" ry="4" fill="none" stroke="var(--dai)"/><path d="M18 22 q6 -8 12 0" fill="var(--ink)"/>',
    bamboo: '<g stroke="var(--dai)" stroke-width="3"><line x1="16" y1="36" x2="16" y2="4"/><line x1="28" y1="36" x2="28" y2="8"/></g><g stroke="var(--paper)" stroke-width="1.5"><line x1="13" y1="14" x2="19" y2="14"/><line x1="13" y1="25" x2="19" y2="25"/><line x1="25" y1="19" x2="31" y2="19"/></g><path d="M28 10 q10 -2 14 4 M16 8 q-8 -2 -12 4" stroke="var(--dai)" fill="none" stroke-width="2"/>',
    bell: '<path d="M8 10 L40 10" stroke="var(--ink)" stroke-width="3"/><path d="M15 32 Q15 14 24 13 Q33 14 33 32 Z" fill="var(--dai)"/><rect x="13" y="31" width="22" height="3" fill="var(--ink)"/>',
    tea: '<path d="M12 18 H36 Q35 32 24 33 Q13 32 12 18 Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6"/><path d="M18 14 q2 -4 0 -8 M26 14 q2 -4 0 -8" stroke="var(--dan)" fill="none"/>',
    brush: '<rect x="8" y="22" width="30" height="12" fill="var(--paper)" stroke="var(--ink)"/><path d="M36 4 L22 24" stroke="var(--ink)" stroke-width="3"/><path d="M22 24 l-3 5 l5 -3 z" fill="var(--ink)"/>',
    lantern: '<line x1="24" y1="2" x2="24" y2="8" stroke="var(--ink)"/><ellipse cx="24" cy="21" rx="11" ry="13" fill="var(--deng)" stroke="var(--zhu)" stroke-width="1.5"/><path d="M24 8 V34 M15 14 Q24 21 15 28 M33 14 Q24 21 33 28" stroke="var(--zhu)" fill="none" opacity=".6"/>',
    leaf: '<path d="M10 32 Q12 10 38 8 Q36 30 10 32 Z" fill="var(--zhu)" opacity=".85"/><path d="M10 32 L32 13" stroke="var(--paper)" stroke-width="1.2"/>'
  };
  const TIPS = ['竹林那边的雨声，适合闭眼听一会。', '茶室的炉火刚生好。', '钟声敲一下就好，等它散完。', '抄经不必快，一笔一笔就好。', '后院的鱼今天好像醒得早。', '山顶风大，放灯时慢一点。'];
  const css = `
  .scene-gate{padding-left:0;padding-right:0}
  .scene-gate .wrap{position:relative;z-index:6;display:grid;gap:14px;padding:0 14px;max-width:1180px;margin:0 auto}
  .scene-gate .hello{font-family:var(--serif);letter-spacing:.12em;font-size:15px;opacity:.85;display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
  .scene-gate .quote{padding:16px 18px;position:relative;overflow:hidden}
  .scene-gate .quote .lab{font-size:11px;letter-spacing:.3em;opacity:.6}
  .scene-gate .quote .txt{font-family:var(--serif);font-size:19px;line-height:1.8;letter-spacing:.14em;margin:6px 0 4px}
  .scene-gate .quote .src{font-size:12px;opacity:.62;letter-spacing:.08em}
  .scene-gate .quote::after{content:"";position:absolute;right:-20px;top:-20px;width:90px;height:90px;border-radius:50%;background:radial-gradient(var(--zhu),transparent 70%);opacity:.12}
  .scene-gate .map{position:relative;width:100%;aspect-ratio:3/4;max-height:calc(100dvh - 250px);min-height:470px}
  .scene-gate .map svg.trail{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  .scene-gate .place{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;background:none;border:0;padding:4px;animation:gfloat 6s ease-in-out infinite}
  .scene-gate .place .ic{width:54px;height:46px;border-radius:12px;background:var(--card);border:1px solid var(--line);display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.08);transition:transform .3s,box-shadow .3s;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
  .scene-gate .place .ic svg{width:40px;height:34px}
  .scene-gate .place:hover .ic,.scene-gate .place:focus-visible .ic{transform:translateY(-3px);box-shadow:0 10px 26px var(--glow),0 6px 18px rgba(0,0,0,.12)}
  .scene-gate .place b{font-family:var(--serif);font-weight:600;font-size:14px;letter-spacing:.2em;padding:1px 4px 1px calc(4px + .2em);border-radius:6px;background:var(--card)}
  .scene-gate .place i{font-style:normal;font-size:11px;opacity:.7;letter-spacing:.15em}
  .scene-gate .place.star .ic{border-color:var(--deng)}
  body[data-period=night] .scene-gate .place .ic{box-shadow:0 0 22px var(--glow);background:rgba(243,236,223,.92);--ink:#2b2a28;--paper:#f3ecdf}
  @keyframes gfloat{50%{transform:translate(-50%,calc(-50% - 3px))}}
  .scene-gate .paifang{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);width:min(230px,58%);pointer-events:none}
  .scene-gate .pet{position:absolute;background:none;border:0;padding:0;cursor:pointer}
  .scene-gate .pet svg{display:block}
  .scene-gate .cat{left:64%;bottom:2%;width:48px;animation:cat 7s ease-in-out infinite}
  .scene-gate .monk{left:22%;bottom:3%;width:40px}
  @keyframes cat{0%,100%{transform:translateX(0)}50%{transform:translateX(-14px)}}
  .scene-gate .stats{display:flex;gap:8px;flex-wrap:wrap;font-size:12px;opacity:.8}
  .scene-gate .stats span{border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:var(--card)}
  .scene-gate .bagbtn{justify-self:start}
  @media (min-width:900px){
    .scene-gate .wrap{grid-template-columns:320px 1fr;align-items:start;gap:28px}
    .scene-gate .side{position:sticky;top:80px;display:grid;gap:14px}
    .scene-gate .map{aspect-ratio:auto;height:calc(100vh - 130px);max-height:none;min-height:560px}
    .scene-gate .quote .txt{font-size:22px}
  }`;
  function trailPath(pts) { // Catmull-Rom → 贝塞尔
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
    }
    return d;
  }
  const PAIFANG = `<svg class="paifang" viewBox="0 0 240 150" aria-hidden="true">
    <path d="M6 34 Q120 14 234 34 L222 42 Q120 26 18 42 Z" fill="var(--ink)"/>
    <path d="M40 60 Q120 46 200 60 L192 66 Q120 54 48 66 Z" fill="var(--ink)"/>
    <rect x="34" y="40" width="12" height="110" fill="var(--ink)"/><rect x="194" y="40" width="12" height="110" fill="var(--ink)"/>
    <rect x="46" y="70" width="148" height="6" fill="var(--ink)"/>
    <rect x="88" y="36" width="64" height="24" rx="2" fill="var(--paper)" stroke="var(--zhu)" stroke-width="2"/>
    <text x="120" y="53" text-anchor="middle" font-family="Songti SC,Noto Serif SC,STSong,serif" font-size="14" letter-spacing="3" fill="var(--ink)">云栖小院</text>
    <g class="gate-lamps" opacity="${S.visits.length >= 2 || Y.period() === 'night' ? 1 : 0}">
      <line x1="58" y1="76" x2="58" y2="86" stroke="var(--ink)"/><ellipse cx="58" cy="96" rx="9" ry="11" fill="var(--deng)" stroke="var(--zhu)"/>
      <line x1="182" y1="76" x2="182" y2="86" stroke="var(--ink)"/><ellipse cx="182" cy="96" rx="9" ry="11" fill="var(--deng)" stroke="var(--zhu)"/>
    </g></svg>`;
  const CAT = `<svg viewBox="0 0 60 44" width="48"><path d="M8 40 Q6 22 18 20 L20 10 L26 18 L34 18 L40 10 L42 20 Q52 24 50 40 Z" fill="#232220"/><circle cx="25" cy="27" r="2.2" fill="#e9c46a"/><circle cx="36" cy="27" r="2.2" fill="#e9c46a"/><path d="M50 36 Q60 30 56 18" stroke="#232220" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
  const MONK = `<svg viewBox="0 0 40 56" width="40"><circle cx="20" cy="14" r="9" fill="#e8cfb4"/><path d="M6 54 Q6 26 20 25 Q34 26 34 54 Z" fill="#8a7a64"/><path d="M12 30 L28 46" stroke="#5e5040" stroke-width="3"/><circle cx="17" cy="14" r="1" fill="#3a3330"/><circle cx="23" cy="14" r="1" fill="#3a3330"/></svg>`;

  let amb = [], fx = null;
  Y.scene({
    id: 'gate', name: '山门石阶',
    mount(root) {
      if (!document.querySelector('style[data-scene=gate]')) { const st = document.createElement('style'); st.dataset.scene = 'gate'; st.textContent = css; document.head.appendChild(st); }
      root.insertAdjacentHTML('afterbegin', U.landscape({ seed: 'gate', layers: 5, horizon: 0.6 }));
      fx = U.particles(root);
      const q = Y.quoteOfDay();
      const pts = [[50, 100], ...PLACES.map(p => [p.x, p.y])];
      const greet = { dawn: '晨光正好', day: '日长人静', dusk: '暮色将至', night: '夜深山静' }[Y.period()];
      const wrap = U.h(`<div class="wrap">
        <div class="side">
          <div class="hello"><span>${U.esc(S.nick)}，${greet}</span><span class="small">${Y.PERIOD_NAME[Y.period()]} · ${Y.WEATHER_NAME[Y.weather()]}</span></div>
          ${q ? `<div class="quote card"><div class="lab">今日一句</div><div class="txt">${U.esc(q.text)}</div><div class="src">—— ${U.esc(q.src)}</div></div>` : ''}
          <div class="stats"><span>来访 ${S.visits.length} 天</span><span>连续 ${S.streak} 天</span><span>静坐 ${S.zenMin + S.rainMin} 分</span></div>
          <button class="chip bagbtn" data-go="bag">行囊</button>
        </div>
        <div class="map">
          <svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="${trailPath(pts)}" fill="none" stroke="var(--fg)" stroke-opacity=".22" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-dasharray="1 7" stroke-linecap="round"/>
            <path d="${trailPath(pts)}" fill="none" stroke="var(--paper)" stroke-opacity=".18" stroke-width="7" vector-effect="non-scaling-stroke" stroke-linecap="round"/>
          </svg>
          ${PAIFANG}
          ${PLACES.map((p, i) => `<button class="place${p.star ? ' star' : ''}" data-go="${p.id}" style="left:${p.x}%;top:${p.y}%;animation-delay:${-i * 0.7}s" aria-label="${p.name}·${p.sub}"><span class="ic"><svg viewBox="0 0 48 38">${ICON[p.icon]}</svg></span><b>${p.name}</b><i>${p.sub}</i></button>`).join('')}
          ${S.interactions >= 3 ? `<button class="pet cat" aria-label="小猫阿墨">${CAT}</button>` : ''}
          ${S.zenMin >= 10 ? `<button class="pet monk" aria-label="小沙弥知了">${MONK}</button>` : ''}
        </div></div>`);
      root.appendChild(wrap);
      wrap.addEventListener('click', e => {
        const g = e.target.closest('[data-go]'); if (g) { Y.audio.tone(660, 0.5, 0.05); Y.go(g.dataset.go); return; }
        if (e.target.closest('.cat')) { Y.audio.tone(880, 0.25, 0.05, 'triangle'); setTimeout(() => Y.audio.tone(700, 0.35, 0.04, 'triangle'), 160); U.toast('阿墨伸了个懒腰，喵。'); }
        if (e.target.closest('.monk')) U.toast('知了：' + TIPS[Math.floor(Math.random() * TIPS.length)], 3200);
      });
      amb = [Y.audio.ambient('wind', 0.28)];
      if (Y.period() === 'dawn' || Y.period() === 'day') amb.push(Y.audio.ambient('birds', 0.4)); else if (Y.period() === 'night') amb.push(Y.audio.ambient('night', 0.25));
      if (Y.weather() === 'rain') amb.push(Y.audio.ambient('rain', 0.2));
    },
    unmount() { amb.forEach(a => a.stop()); amb = []; fx && fx.stop(); fx = null; }
  });
})();
