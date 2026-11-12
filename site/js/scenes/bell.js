/* 钟楼·晨钟暮鼓：晨/昼撞钟，暮/夜击鼓；余音涟漪；今日敲击数 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const css = `
  .scene-bell .layer{display:flex;flex-direction:column;align-items:center;gap:10px;min-height:calc(100dvh - 120px);justify-content:flex-end}
  .scene-bell .tower{width:min(92vw,520px);max-height:calc(100dvh - 230px);cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none}
  .scene-bell .tower:focus{outline:none}
  .scene-bell .striker{transform-origin:250px 130px;transition:transform .5s cubic-bezier(.3,1.6,.5,1)}
  .scene-bell .striker.hit{transform:translateX(-26px)}
  .scene-bell .bellg{transform-origin:250px 120px}
  .scene-bell .bellg.sway{animation:bsway 2.4s ease-out}
  @keyframes bsway{15%{transform:rotate(1.6deg)}35%{transform:rotate(-1.1deg)}55%{transform:rotate(.6deg)}75%{transform:rotate(-.3deg)}}
  .scene-bell .stick{transform-origin:380px 120px;transition:transform .18s ease-in}
  .scene-bell .stick.hit{transform:rotate(-24deg)}
  .scene-bell .drumg.thump{animation:dthump .5s ease-out}
  @keyframes dthump{30%{transform:scale(1.015)}}
  .scene-bell .drumg{transform-origin:250px 250px}
  .scene-bell .ripple{fill:none;stroke:var(--fg);stroke-width:1.4;vector-effect:non-scaling-stroke;opacity:0;transform-box:fill-box;transform-origin:center;animation:rip 4.5s ease-out forwards}
  @keyframes rip{0%{opacity:.5;transform:scale(1)}100%{opacity:0;transform:scale(8.5)}}
  .scene-bell .bar{display:flex;align-items:center;gap:10px;padding:6px 8px 6px 14px}
  .scene-bell .count{font-family:var(--serif);letter-spacing:.2em}
  .scene-bell .seg{display:flex;border:1px solid var(--line);border-radius:999px;overflow:hidden}
  .scene-bell .seg button{border:0;background:none;padding:6px 14px;font-family:var(--serif)}
  .scene-bell .seg button.on{background:var(--dai);color:var(--paper)}
  .scene-bell .note{font-family:var(--serif);letter-spacing:.14em;font-size:13px;opacity:.72;text-align:center}`;
  const wood = 'var(--ink)';
  const ROOF = `<path d="M30 70 Q250 20 470 70 L452 82 Q250 44 48 82 Z" fill="${wood}"/><path d="M14 64 Q36 70 30 70 M486 64 Q464 70 470 70" stroke="${wood}" stroke-width="6" stroke-linecap="round"/>
    <path d="M60 82 L440 82 L432 96 L68 96 Z" fill="${wood}" opacity=".85"/>
    <rect x="80" y="96" width="14" height="380" fill="${wood}"/><rect x="406" y="96" width="14" height="380" fill="${wood}"/>
    <rect x="94" y="104" width="312" height="8" fill="${wood}" opacity=".8"/>
    <rect x="60" y="470" width="380" height="14" rx="2" fill="${wood}" opacity=".9"/><rect x="40" y="484" width="420" height="10" rx="2" fill="${wood}" opacity=".6"/>`;
  const BELL = `<g class="bellg">
    <defs><linearGradient id="bronze" x1="0" x2="1"><stop offset="0" stop-color="#3f4f4a"/><stop offset=".35" stop-color="#6f8579"/><stop offset=".55" stop-color="#55685f"/><stop offset="1" stop-color="#2c3733"/></linearGradient></defs>
    <rect x="244" y="112" width="12" height="18" fill="${wood}"/><path d="M236 130 Q250 118 264 130 Z" fill="#3a4843"/>
    <path d="M196 140 Q196 128 250 128 Q304 128 304 140 L318 330 Q320 346 330 352 L170 352 Q180 346 182 330 Z" fill="url(#bronze)"/>
    <g stroke="#26302d" stroke-opacity=".6" fill="none"><path d="M192 180 H308"/><path d="M188 230 H312"/><path d="M186 236 H314"/><path d="M184 300 H316"/><rect x="214" y="186" width="30" height="40" rx="2"/><rect x="256" y="186" width="30" height="40" rx="2"/></g>
    <circle cx="250" cy="318" r="12" fill="none" stroke="#26302d" stroke-opacity=".7" stroke-width="2"/>
    <path d="M200 150 Q205 250 196 330" stroke="#a9bdb2" stroke-opacity=".35" stroke-width="5" fill="none"/></g>
    <g class="striker"><line x1="350" y1="112" x2="350" y2="300" stroke="${wood}" stroke-width="1.5"/><line x1="440" y1="112" x2="440" y2="300" stroke="${wood}" stroke-width="1.5"/><rect x="330" y="296" width="140" height="18" rx="9" fill="#8a6a48"/><circle cx="332" cy="305" r="9" fill="#6b4f36"/></g>`;
  const DRUM = `<g class="drumg">
    <path d="M150 400 L190 300 M350 400 L310 300" stroke="${wood}" stroke-width="10" stroke-linecap="round"/>
    <ellipse cx="250" cy="250" rx="118" ry="118" fill="#7a2f22"/><ellipse cx="250" cy="250" rx="118" ry="118" fill="none" stroke="#3b1a14" stroke-width="10"/>
    <circle cx="250" cy="250" r="96" fill="#e6d3ae"/><circle cx="250" cy="250" r="96" fill="url(#skin)"/>
    <defs><radialGradient id="skin"><stop offset="0" stop-color="#f2e5c8"/><stop offset="1" stop-color="#cdb487"/></radialGradient></defs>
    ${Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return `<circle cx="${250 + Math.cos(a) * 108}" cy="${250 + Math.sin(a) * 108}" r="3" fill="#d9b25e"/>`; }).join('')}
    <circle cx="250" cy="250" r="22" fill="none" stroke="#b5523b" stroke-opacity=".5" stroke-width="2"/></g>
    <g class="stick"><line x1="380" y1="120" x2="300" y2="236" stroke="#5a3e2a" stroke-width="9" stroke-linecap="round"/><circle cx="300" cy="236" r="12" fill="#b5523b"/></g>`;
  let st = null;
  function draw() {
    const isBell = st.kind === 'bell';
    st.svg.innerHTML = `${ROOF}${isBell ? BELL : DRUM}<g class="rip"></g>
      ${Y.period() === 'night' || Y.period() === 'dusk' ? `<g><line x1="100" y1="112" x2="100" y2="132" stroke="${wood}"/><ellipse cx="100" cy="148" rx="14" ry="17" fill="var(--deng)"/><circle cx="100" cy="148" r="34" fill="var(--deng)" opacity=".18"/><line x1="400" y1="112" x2="400" y2="132" stroke="${wood}"/><ellipse cx="400" cy="148" rx="14" ry="17" fill="var(--deng)"/><circle cx="400" cy="148" r="34" fill="var(--deng)" opacity=".18"/></g>` : ''}`;
    st.root.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.k === st.kind));
  }
  function strike() {
    const now = performance.now();
    if (now - st.last < 1200) { U.toast('等余音散去'); return; }
    st.last = now;
    if (st.kind === 'bell') {
      Y.audio.bell(0.7); const s = st.svg.querySelector('.striker'), b = st.svg.querySelector('.bellg');
      s.classList.add('hit'); setTimeout(() => s && s.classList.remove('hit'), 260); b.classList.remove('sway'); void b.getBBox(); b.classList.add('sway');
    } else {
      Y.audio.drum(0.85); const s = st.svg.querySelector('.stick'), d = st.svg.querySelector('.drumg');
      s.classList.add('hit'); setTimeout(() => s && s.classList.remove('hit'), 180); d.classList.remove('thump'); void d.getBBox(); d.classList.add('thump');
    }
    const cy = st.kind === 'bell' ? 250 : 250, rip = st.svg.querySelector('.rip');
    [0, 500, 1000].forEach(dl => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('class', 'ripple'); c.setAttribute('cx', 250); c.setAttribute('cy', cy); c.setAttribute('r', 30); c.style.animationDelay = dl + 'ms'; rip.appendChild(c); setTimeout(() => c.remove(), 5000 + dl); });
    if (S.bell.date !== Y.dayStr()) S.bell = { date: Y.dayStr(), n: 0 };
    S.bell.n++; S.bellTotal = (S.bellTotal || 0) + 1; S.interactions++; Y.save();
    st.count.textContent = `今日 ${S.bell.n} 响`;
  }
  Y.scene({
    id: 'bell', name: '钟楼·晨钟暮鼓',
    mount(root) {
      if (!document.querySelector('style[data-scene=bell]')) { const s = document.createElement('style'); s.dataset.scene = 'bell'; s.textContent = css; document.head.appendChild(s); }
      root.insertAdjacentHTML('afterbegin', U.landscape({ seed: 'bell', layers: 4, horizon: 0.7 }));
      const fx = U.particles(root);
      if (S.bell.date !== Y.dayStr()) S.bell = { date: Y.dayStr(), n: 0 };
      const layer = U.h(`<div class="layer">
        <svg class="tower" viewBox="0 0 500 500" role="button" tabindex="0" aria-label="敲击"></svg>
        <div class="card bar"><span class="count">今日 ${S.bell.n} 响</span><div class="seg"><button data-k="bell">钟</button><button data-k="drum">鼓</button></div></div>
        <div class="note">晨昏各有其声，敲一下，听它慢慢散开。</div></div>`);
      root.appendChild(layer);
      st = { root, fx, last: -9999, kind: ['dawn', 'day'].includes(Y.period()) ? 'bell' : 'drum', svg: layer.querySelector('svg'), count: layer.querySelector('.count') };
      draw();
      st.svg.addEventListener('pointerdown', strike);
      layer.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { st.kind = b.dataset.k; draw(); } });
      st.onKey = (e) => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); strike(); } };
      window.addEventListener('keydown', st.onKey);
      st.amb = [Y.audio.ambient('wind', 0.3)];
    },
    unmount() { if (!st) return; window.removeEventListener('keydown', st.onKey); st.amb.forEach(a => a.stop()); st.fx.stop(); st = null; }
  });
})();
