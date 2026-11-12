/* 茶室·煮茶：选茶 → 温杯 → 投茶 → 注水（按住）→ 出汤；茶方收集 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const TEAS = [
    { id: 'songjian', name: '松间白毫', color: '#d9c98a', desc: '白毫细软，汤色清浅，有一点松风。' },
    { id: 'yuqian', name: '雨前青芽', color: '#b9c46a', desc: '雨前采下的嫩芽，入口是青草的味道。' },
    { id: 'yanshang', name: '岩上乌龙', color: '#c0803a', desc: '焙火温和，香气沉稳，像晒过太阳的石头。' },
    { id: 'zhulu', name: '竹露清饮', color: '#cfd9b0', desc: '一点竹叶，一点清水，淡得刚刚好。' },
    { id: 'chenpi', name: '陈皮暖汤', color: '#a8582c', desc: '陈皮与老茶同煮，暖暖的橙色。' },
    { id: 'guihua', name: '桂花熟饮', color: '#8a4a26', desc: '熟茶醇厚，落几粒桂花，甜香绕杯。' }
  ];
  window.TEAS = TEAS;
  const STEPS = ['温杯', '投茶', '注水', '出汤'];
  const css = `
  .scene-tea{background:radial-gradient(ellipse at 30% 70%,rgba(233,179,106,.28),transparent 55%),linear-gradient(180deg,#e8dccb,#d6c6ae);color:#2b2a28}
  body[data-period=night] .scene-tea,body[data-period=dusk] .scene-tea{background:radial-gradient(ellipse at 30% 70%,rgba(233,160,90,.35),transparent 55%),linear-gradient(180deg,#3a2f27,#251d18);color:#efe6d4}
  .scene-tea .wall{position:absolute;inset:0;pointer-events:none}
  .scene-tea .win{position:absolute;left:50%;top:70px;transform:translateX(-50%);width:min(70vw,460px);aspect-ratio:16/10;border:8px solid #5a4330;border-radius:4px;overflow:hidden;background:linear-gradient(180deg,var(--sky1),var(--sky2));box-shadow:inset 0 0 30px rgba(0,0,0,.25)}
  .scene-tea .win .landscape{position:absolute;inset:0;width:100%;height:100%}
  .scene-tea .win::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 49.3%,#5a4330 49.3% 50.7%,transparent 50.7%),linear-gradient(0deg,transparent 49%,#5a4330 49% 51%,transparent 51%)}
  .scene-tea{padding-left:4px;padding-right:4px}
  .scene-tea .layer{display:flex;flex-direction:column;align-items:center;min-height:calc(100dvh - 110px);justify-content:flex-end;gap:10px}
  .scene-tea .steps{display:flex;gap:6px;align-items:center;font-family:var(--serif);font-size:13px;letter-spacing:.12em}
  .scene-tea .steps span{padding:4px 10px;border-radius:999px;border:1px solid rgba(90,67,48,.3);opacity:.55}
  .scene-tea .steps span.cur{opacity:1;border-color:#b5523b;color:#b5523b}
  .scene-tea .steps span.done{opacity:.9;background:rgba(90,67,48,.12)}
  .scene-tea svg.table{width:min(100%,820px);touch-action:none;-webkit-user-select:none;user-select:none}
  .scene-tea [data-tool]{cursor:pointer}
  .scene-tea [data-tool].glow{filter:drop-shadow(0 0 6px rgba(233,179,106,.95))}
  .scene-tea .kettle{transform-origin:150px 150px;transition:transform .6s ease}
  .scene-tea .kettle.tilt{transform:rotate(-24deg) translate(20px,-6px)}
  .scene-tea .steam path{fill:none;stroke:rgba(255,255,255,.7);stroke-width:3;stroke-linecap:round;animation:steam 3.2s ease-in-out infinite;opacity:0}
  .scene-tea .steam path:nth-child(2){animation-delay:1.1s}.scene-tea .steam path:nth-child(3){animation-delay:2.1s}
  @keyframes steam{0%{opacity:0;transform:translateY(8px)}40%{opacity:.7}100%{opacity:0;transform:translateY(-26px)}}
  .scene-tea .hintline{font-family:var(--serif);letter-spacing:.16em;font-size:14px;min-height:1.5em;text-align:center}
  .scene-tea .picker{position:absolute;left:50%;top:50%;transform:translate(-50%,-46%);z-index:9;width:min(560px,92vw);background:rgba(246,239,226,.94);color:#2b2a28;border-radius:16px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
  .scene-tea .picker h3{font-family:var(--serif);letter-spacing:.3em;margin:0 0 4px;text-align:center;font-weight:600}
  .scene-tea .picker .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:10px}
  .scene-tea .picker button{text-align:left;border:1px solid rgba(43,42,40,.14);background:rgba(255,255,255,.6);border-radius:12px;padding:10px 12px;display:grid;grid-template-columns:22px 1fr;gap:2px 8px;align-items:center}
  .scene-tea .picker button i{grid-row:span 2;width:22px;height:22px;border-radius:50%}
  .scene-tea .picker button b{font-family:var(--serif);font-weight:600;letter-spacing:.1em}
  .scene-tea .picker button small{font-size:11px;opacity:.7;line-height:1.5}
  .scene-tea .picker button.got b::after{content:" · 已得";color:#b5523b;font-size:11px;font-weight:400}
  .scene-tea .fin{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);z-index:9;text-align:center;width:min(360px,86vw)}
  @media (max-width:699px){.scene-tea .win{top:64px;width:80vw;max-width:340px}.scene-tea .layer{justify-content:flex-start;padding-top:calc(min(80vw,340px) * .625 + 16px);min-height:0}.scene-tea svg.table{width:calc(100% + 16px);margin:0 -8px}}
  @media (min-width:900px){.scene-tea .picker .grid{grid-template-columns:repeat(3,1fr)}.scene-tea .win{width:380px}}`;
  const SVG = (m) => `<svg class="table" viewBox="${m ? '14 96 540 318' : '70 110 720 290'}" aria-label="茶席">
    <defs>
      <linearGradient id="tw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6446"/><stop offset="1" stop-color="#5a3f2a"/></linearGradient>
      <linearGradient id="iron" x1="0" x2="1"><stop offset="0" stop-color="#2a2826"/><stop offset=".4" stop-color="#4a4743"/><stop offset="1" stop-color="#1e1c1a"/></linearGradient>
      <linearGradient id="cel" x1="0" x2="1"><stop offset="0" stop-color="#cfd8cf"/><stop offset=".5" stop-color="#eef2ea"/><stop offset="1" stop-color="#b9c4ba"/></linearGradient>
      <radialGradient id="fire"><stop offset="0" stop-color="#ffd27a"/><stop offset=".6" stop-color="#e07a3a"/><stop offset="1" stop-color="#e07a3a" stop-opacity="0"/></radialGradient>
      <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="lq0" stop-color="#d9c98a"/><stop offset="1" class="lq1" stop-color="#b89a5a"/></linearGradient>
    </defs>
    ${m ? '<path d="M40 292 L528 292 L552 390 L16 390 Z" fill="url(#tw)"/><path d="M16 390 L552 390 L548 404 L20 404 Z" fill="#4a3322"/><path d="M40 292 L528 292" stroke="#a7825f" stroke-width="2"/>' : '<path d="M10 300 L790 300 L770 330 L30 330 Z" fill="url(#tw)"/><rect x="60" y="330" width="22" height="60" fill="#4a3322"/><rect x="718" y="330" width="22" height="60" fill="#4a3322"/><path d="M10 300 L790 300" stroke="#a7825f" stroke-width="2"/>'}
    <!-- 风炉 + 铁壶 -->
    <g><path d="M90 300 L104 222 L196 222 L210 300 Z" fill="#7b5a40"/><ellipse cx="150" cy="222" rx="46" ry="8" fill="#5a3f2a"/><ellipse cx="150" cy="270" rx="22" ry="14" fill="url(#fire)"><animate attributeName="rx" values="22;25;21;22" dur="1.8s" repeatCount="indefinite"/></ellipse></g>
    <g class="kettle" data-tool="kettle">
      <path d="M100 210 Q96 150 150 146 Q204 150 200 210 Z" fill="url(#iron)"/>
      <path d="M196 182 Q228 168 238 150" stroke="#2a2826" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M118 150 Q150 96 182 150" stroke="#2a2826" stroke-width="5" fill="none"/><rect x="136" y="138" width="28" height="10" rx="4" fill="#3a3734"/>
      <g fill="#5a5650" opacity=".5">${Array.from({ length: 18 }, (_, i) => `<circle cx="${112 + (i % 6) * 15}" cy="${168 + Math.floor(i / 6) * 12}" r="2.2"/>`).join('')}</g>
      <g class="steam" transform="translate(238 146)"><path d="M0 0 q6 -10 0 -20"/><path d="M4 0 q-6 -10 0 -22"/><path d="M-2 0 q8 -12 2 -24"/></g>
      <path class="stream" d="M240 150 Q300 150 350 236" stroke="#d8e4e6" stroke-width="4" fill="none" opacity="0"/>
    </g>
    <!-- 盖碗 -->
    <g data-tool="gaiwan" transform="translate(${m ? 330 : 370} 0)">
      <ellipse cx="0" cy="296" rx="44" ry="7" fill="#9a8f80" opacity=".5"/><path d="M-40 290 Q0 300 40 290 L36 282 L-36 282 Z" fill="url(#cel)"/>
      <path d="M-38 236 Q-36 286 0 288 Q36 286 38 236 Z" fill="url(#cel)" stroke="#9fb0a2"/>
      <ellipse class="gw-liq" cx="0" cy="240" rx="34" ry="5" fill="url(#liq)" opacity="0"/>
      <path d="M-44 236 Q0 216 44 236 Q0 242 -44 236 Z" fill="url(#cel)" stroke="#9fb0a2"/><circle cx="0" cy="224" r="6" fill="#dfe6dd" stroke="#9fb0a2"/>
      <g class="steam gw-steam" style="display:none"><path d="M-10 214 q6 -10 0 -20"/><path d="M8 214 q-6 -10 0 -22"/></g>
    </g>
    <!-- 茶则 -->
    <g data-tool="scoop" transform="${m ? 'translate(-150 74)' : ''}"><path d="M250 296 Q300 278 340 288 Q300 300 250 296 Z" fill="#b48a5a" stroke="#7b5a40"/><g class="leaves">${Array.from({ length: 9 }, (_, i) => `<ellipse cx="${282 + i * 5}" cy="${288 + (i % 2) * 2}" rx="5" ry="2" fill="#4a5a3a" transform="rotate(${i * 37} ${282 + i * 5} ${288})"/>`).join('')}</g></g>
    <!-- 公道杯 -->
    <g data-tool="pitcher" transform="translate(${m ? 466 : 520} 0)">
      <path d="M-30 230 L30 230 L26 292 Q0 300 -26 292 Z" fill="rgba(235,242,240,.55)" stroke="#a9b8b4" stroke-width="1.5"/>
      <path class="pc-liq" d="M-28 292 L28 292 L28 292 L-28 292 Z" fill="url(#liq)"/>
      <path d="M30 232 Q44 228 40 220" stroke="#a9b8b4" stroke-width="2" fill="none"/>
    </g>
    <!-- 品茗杯 -->
    ${(m ? [300, 370, 440] : [630, 690, 750]).map((x, i) => `<g transform="translate(${x} ${m ? 74 : 0})"><path d="M-22 270 Q-20 294 0 296 Q20 294 22 270 Z" fill="url(#cel)" stroke="#9fb0a2"/><ellipse class="cup-liq" cx="0" cy="273" rx="18" ry="3.5" fill="url(#liq)" opacity="0"/></g>`).join('')}
  </svg>`;
  let st = null;
  function setStep(i) {
    st.step = i;
    st.steps.forEach((el, k) => { el.classList.toggle('cur', k === i); el.classList.toggle('done', k < i); });
    const tool = ['gaiwan', 'scoop', 'kettle', 'pitcher'][i];
    st.svg.querySelectorAll('[data-tool]').forEach(t => t.classList.toggle('glow', t.dataset.tool === tool));
    st.hint.textContent = ['点一下盖碗，先温杯', '点一下茶则，投茶', '按住铁壶，慢慢注水', '点一下公道杯，出汤', ''][i] || '';
  }
  function choose() {
    const pk = U.h(`<div class="picker"><h3>今日煮什么茶</h3><p class="small" style="text-align:center;opacity:.7">茶方 ${TEAS.filter(t => S.tea[t.id]).length}/6</p><div class="grid">
      ${TEAS.map(t => `<button data-id="${t.id}" class="${S.tea[t.id] ? 'got' : ''}"><i style="background:${t.color}"></i><b>${t.name}</b><small>${t.desc}</small></button>`).join('')}</div></div>`);
    st.root.appendChild(pk);
    pk.addEventListener('click', e => {
      const b = e.target.closest('[data-id]'); if (!b) return;
      st.tea = TEAS.find(t => t.id === b.dataset.id); pk.remove();
      st.svg.querySelector('.lq0').setAttribute('stop-color', st.tea.color); st.svg.querySelector('.lq1').setAttribute('stop-color', st.tea.color);
      reset(); setStep(0); Y.audio.tone(523, 0.6, 0.05);
    });
  }
  function reset() {
    const q = (s) => st.svg.querySelectorAll(s);
    q('.cup-liq').forEach(c => c.setAttribute('opacity', 0)); st.svg.querySelector('.gw-liq').setAttribute('opacity', 0);
    st.svg.querySelector('.pc-liq').setAttribute('d', 'M-28 292 L28 292 L28 292 L-28 292 Z');
    st.svg.querySelector('.gw-steam').style.display = 'none'; st.svg.querySelector('.leaves').style.opacity = 1; st.pour = 0;
  }
  function tool(name) {
    const want = ['gaiwan', 'scoop', 'kettle', 'pitcher'][st.step];
    if (!st.tea) return;
    if (name !== want) { U.toast(['先点盖碗温杯', '先点茶则投茶', '先按住铁壶注水', '先点公道杯出汤'][st.step] || '稍等'); return; }
    if (name === 'gaiwan') { Y.audio.pour(1.2, 0.12); st.svg.querySelector('.gw-steam').style.display = ''; setStep(1); }
    if (name === 'scoop') {
      Y.audio.swish(0.3, 0.08, 3000); const lv = st.svg.querySelector('.leaves');
      lv.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(70px,-40px)', opacity: 0.6 }, { transform: 'translate(80px,-50px)', opacity: 0 }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
      setTimeout(() => st && setStep(2), 900);
    }
    if (name === 'pitcher') {
      Y.audio.pour(1.4, 0.12); const pc = st.svg.querySelector('.pc-liq');
      pc.setAttribute('d', 'M-27 254 L27 254 L26 292 Q0 300 -26 292 Z');
      st.svg.querySelectorAll('.cup-liq').forEach((c, i) => setTimeout(() => { if (!st) return; c.setAttribute('opacity', 1); Y.audio.pour(0.5, 0.08); }, 900 + i * 600));
      setTimeout(() => st && finish(), 2900); setStep(4);
    }
  }
  function finish() {
    const first = !S.tea[st.tea.id]; S.tea[st.tea.id] = true; S.interactions++; Y.save();
    if (first) U.toast('茶方入行囊');
    const d = U.h(`<div class="card fin"><h3 class="serif" style="letter-spacing:.2em;margin:4px 0 8px">一盏${st.tea.name}，慢慢喝。</h3><p class="small muted">茶方 ${TEAS.filter(t => S.tea[t.id]).length}/6</p><button class="chip primary">再煮一壶</button></div>`);
    st.root.appendChild(d); d.querySelector('button').addEventListener('click', () => { d.remove(); st.tea = null; reset(); setStep(-1); choose(); });
  }
  Y.scene({
    id: 'tea', name: '茶室·煮茶',
    mount(root) {
      if (!document.querySelector('style[data-scene=tea]')) { const s = document.createElement('style'); s.dataset.scene = 'tea'; s.textContent = css; document.head.appendChild(s); }
      root.insertAdjacentHTML('afterbegin', `<div class="wall"><div class="win">${U.landscape({ seed: 'teawin', layers: 3, horizon: 0.75 })}</div></div>`);
      const layer = U.h(`<div class="layer"><div class="steps">${STEPS.map(s => `<span>${s}</span>`).join('')}</div>${SVG(window.innerWidth < 700)}<div class="hintline"></div></div>`);
      root.appendChild(layer);
      st = { root, svg: layer.querySelector('svg'), steps: [...layer.querySelectorAll('.steps span')], hint: layer.querySelector('.hintline'), step: -1, pour: 0 };
      const kettle = st.svg.querySelector('.kettle'), stream = st.svg.querySelector('.stream');
      const stopPour = () => {
        if (!st || !st.pouring) return; st.pouring = false; clearInterval(st.piv); kettle.classList.remove('tilt'); stream.setAttribute('opacity', 0);
        if (st.pour < 1) st.hint.textContent = `再按住一会儿（${Math.round(st.pour * 100)}%）`;
      };
      st.svg.addEventListener('pointerdown', e => {
        const t = e.target.closest('[data-tool]'); if (!t) return;
        if (t.dataset.tool === 'kettle' && st.step === 2) {
          e.preventDefault(); st.pouring = true; kettle.classList.add('tilt'); setTimeout(() => st && st.pouring && stream.setAttribute('opacity', 0.8), 400);
          Y.audio.pour(2.2 * (1 - st.pour) + 0.3, 0.16);
          st.piv = setInterval(() => {
            st.pour = Math.min(1, st.pour + 0.05 / 2.2); st.svg.querySelector('.gw-liq').setAttribute('opacity', st.pour);
            st.hint.textContent = `注水 ${Math.round(st.pour * 100)}%`;
            if (st.pour >= 1) { stopPour(); setStep(3); }
          }, 50);
          return;
        }
        tool(t.dataset.tool);
      });
      st.onUp = stopPour; window.addEventListener('pointerup', st.onUp); window.addEventListener('pointercancel', st.onUp);
      setStep(-1); choose();
      st.amb = [Y.audio.ambient('fire', 0.35), Y.audio.ambient('boil', 0.2)];
    },
    unmount() { if (!st) return; clearInterval(st.piv); window.removeEventListener('pointerup', st.onUp); window.removeEventListener('pointercancel', st.onUp); st.amb.forEach(a => a.stop()); st = null; }
  });
})();
