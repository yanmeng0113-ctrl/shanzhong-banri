/* 行囊：统计 · 图鉴 · 茶方 · 抄经 · 出处 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const css = `
  .scene-bag .layer{max-width:900px;margin:0 auto;display:grid;gap:14px}
  .scene-bag h2{font-family:var(--serif);font-weight:600;letter-spacing:.3em;margin:4px 0 0;font-size:20px}
  .scene-bag .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
  .scene-bag .stat{padding:12px 14px}
  .scene-bag .stat b{display:block;font-family:var(--serif);font-size:24px;font-weight:600}
  .scene-bag .stat span{font-size:12px;opacity:.7;letter-spacing:.1em}
  .scene-bag .dex{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  .scene-bag .dex div{text-align:center;padding:10px 4px;border:1px solid var(--line);border-radius:10px;font-size:12px;background:var(--card)}
  .scene-bag .dex .no{opacity:.4}
  .scene-bag .dex svg{width:56px;height:28px;display:block;margin:0 auto 4px}
  .scene-bag .sec{padding:14px 16px}
  .scene-bag .sec h3{font-family:var(--serif);font-weight:600;letter-spacing:.2em;margin:0 0 10px;font-size:16px}
  .scene-bag .src li{font-size:12px;line-height:1.8;opacity:.85}
  @media (min-width:900px){.scene-bag .dex{grid-template-columns:repeat(8,1fr)}}`;
  const FALLBACK_FISH = [['moli', '墨鲤'], ['qingjiang', '青鳉'], ['yanzhi', '胭脂鲫'], ['yuebai', '月白鲦'], ['jinxian', '金线鳑鲏'], ['shiban', '石斑小鳜'], ['wulin', '雾鳞鱼'], ['dengying', '灯影锦鲤']].map(([id, name]) => ({ id, name, color: '#4c5c5a' }));
  const FALLBACK_TEA = [['songjian', '松间白毫'], ['yuqian', '雨前青芽'], ['yanshang', '岩上乌龙'], ['zhulu', '竹露清饮'], ['chenpi', '陈皮暖汤'], ['guihua', '桂花熟饮']].map(([id, name]) => ({ id, name, color: '#b98a4a' }));
  const fishSvg = (c) => `<svg viewBox="0 0 56 28"><path d="M4 14 Q18 2 36 10 L50 4 L46 14 L50 24 L36 18 Q18 26 4 14Z" fill="${c}"/><circle cx="12" cy="12" r="1.5" fill="#f3ecdf"/></svg>`;
  Y.scene({
    id: 'bag', name: '行囊',
    mount(root) {
      if (!document.querySelector('style[data-scene=bag]')) { const s = document.createElement('style'); s.dataset.scene = 'bag'; s.textContent = css; document.head.appendChild(s); }
      root.insertAdjacentHTML('afterbegin', U.landscape({ seed: 'bag', layers: 3, horizon: 0.85 }));
      const fish = (window.FISH && window.FISH.length ? window.FISH : FALLBACK_FISH);
      const teas = (window.TEAS && window.TEAS.length ? window.TEAS : FALLBACK_TEA);
      const copyN = Object.keys(S.copyLines).length;
      const stat = (n, l) => `<div class="card stat"><b>${n}</b><span>${l}</span></div>`;
      const sut = (window.SUTRAS || []).map(x => `<li>《${U.esc(x.title)}》${U.esc(x.translator)} · CBETA ${x.no} · ${U.esc(x.scope)}</li>`).join('');
      const qs = (window.QUOTES || []).map(q => `<li>${U.esc(q.text)} —— ${U.esc(q.src)}</li>`).join('');
      root.appendChild(U.h(`<div class="layer">
        <h2>${U.esc(S.nick)} 的行囊</h2>
        <div class="grid">
          ${stat(S.visits.length, '来访天数')}${stat(S.streak, '连续来访')}${stat(S.zenMin, '禅堂静坐 · 分')}${stat(S.rainMin, '竹林听雨 · 分')}
          ${stat(S.bellTotal || 0, '钟鼓 · 响')}${stat(S.copy + ' 卷', `抄经 · 句目 ${copyN}`)}${stat(S.lanterns, '放灯 · 盏')}${stat(S.sweeps, '扫净 · 次')}
        </div>
        <div class="card sec"><h3>池塘图鉴 ${fish.filter(f => S.fish[f.id]).length}/${fish.length}</h3><div class="dex">
          ${fish.map(f => S.fish[f.id] ? `<div>${fishSvg(f.color || '#4c5c5a')}${U.esc(f.name)}<br><span class="muted">×${S.fish[f.id]}</span></div>` : `<div class="no">${fishSvg('#9a948a')}？</div>`).join('')}</div></div>
        <div class="card sec"><h3>茶方 ${teas.filter(t => S.tea[t.id]).length}/${teas.length}</h3><div class="dex">
          ${teas.map(t => `<div class="${S.tea[t.id] ? '' : 'no'}">${S.tea[t.id] ? U.esc(t.name) : '未得'}</div>`).join('')}</div></div>
        <div class="card sec"><h3>小院里的朋友</h3><p class="small">阿墨（小猫）：${S.interactions >= 3 ? '已在山门' : `再互动 ${3 - S.interactions} 次`} · 知了（小沙弥）：${S.zenMin >= 10 ? '已在山门' : `禅堂静坐满 10 分钟`} · 山门灯笼：${S.visits.length >= 2 ? '已点亮' : '来访 2 天'}</p></div>
        <details class="card sec src"><summary class="serif">经文与诗句出处</summary><h3 style="margin-top:12px">经文（CBETA 公版文本，逐字照录）</h3><ul>${sut}</ul><h3>每日一句</h3><ul>${qs}</ul>
          <p class="small muted">经文简体为 CBETA 繁体经 OpenCC 转写；去除了 CBETA 校勘标记「[＊]」。声音全部为浏览器实时合成，图形全部为代码自绘。</p></details>
      </div>`));
    },
    unmount() {}
  });
})();
