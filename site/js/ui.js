/* 云栖小院 · 共用界面：顶栏/菜单/提示/弹层/水墨远山/天气粒子/计时器 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state;
  const $ = (sel, el = document) => el.querySelector(sel);
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- 提示 / 弹层 ---------- */
  let toastT = 0;
  function toast(msg, ms = 2200) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms); }
  function modal(html, { onClose, cls = '' } = {}) {
    const m = h(`<div class="modal ${cls}" role="dialog" aria-modal="true"><div class="modal-card">${html}<button class="modal-x" aria-label="关闭">×</button></div></div>`);
    const close = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 300); onClose && onClose(); };
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.modal-x') || e.target.closest('[data-close]')) close(); });
    document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    return { el: m, close };
  }

  /* ---------- 天色 ---------- */
  function applySky() { document.body.dataset.period = Y.period(); document.body.dataset.weather = Y.weather(); }

  /* ---------- 水墨远山（SVG 字符串） ---------- */
  function ridge(r, w, hgt, base, amp, steps) {
    let d = `M0 ${hgt} L0 ${base}`; const n = steps;
    let y = base;
    for (let i = 1; i <= n; i++) {
      const x = (i / n) * w; y = base - amp * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + r() * 2))) * (0.6 + r() * 0.6);
      const cx = x - w / n / 2; d += ` Q${cx.toFixed(1)} ${(y - amp * 0.25 * r()).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d + ` L${w} ${hgt} Z`;
  }
  function landscape({ seed = 'gate', layers = 4, w = 1000, hgt = 600, horizon = 0.62, mist = true } = {}) {
    const r = Y.rng(Y.hash(seed)); const p = Y.period();
    let s = `<svg class="landscape" viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="mistg-${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--mist)" stop-opacity="0"/><stop offset="1" stop-color="var(--mist)" stop-opacity=".9"/></linearGradient></defs>`;
    // 日/月
    const celX = w * (0.7 + r() * 0.15), celY = hgt * (p === 'day' ? 0.16 : 0.24);
    if (p === 'night') {
      for (let i = 0; i < 70; i++) s += `<circle class="star" cx="${(r() * w).toFixed(0)}" cy="${(r() * hgt * 0.5).toFixed(0)}" r="${(r() * 1.3 + 0.3).toFixed(1)}" style="animation-delay:${(r() * 5).toFixed(1)}s"/>`;
      s += `<circle cx="${celX}" cy="${celY}" r="26" fill="#f4ecd2" opacity=".92"/><circle cx="${celX + 10}" cy="${celY - 6}" r="24" fill="var(--sky1)" opacity=".85"/>`;
    } else s += `<circle class="sun" cx="${celX}" cy="${celY}" r="${p === 'day' ? 30 : 36}" fill="var(--sun)"/>`;
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1 || 1);
      const base = hgt * (horizon - 0.22 + k * 0.3), amp = hgt * (0.26 - k * 0.12);
      const col = `var(--m${Math.round(k * 3)})`, gid = `lg-${seed}-${i}`;
      s += `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}"/><stop offset=".55" stop-color="${col}" stop-opacity="${i === layers - 1 ? 0.92 : 0.7}"/><stop offset="1" stop-color="${col}" stop-opacity="${i === layers - 1 ? 0.85 : 0.25}"/></linearGradient>`;
      s += `<path d="${ridge(r, w, hgt, base, amp, 6 + i * 3)}" fill="url(#${gid})" ${i < 2 ? 'filter="url(#inkblur)"' : ''}/>`;
      if (mist && i < layers - 1) s += `<rect x="0" y="${base - amp * 0.2}" width="${w}" height="${amp * 0.9}" fill="url(#mistg-${seed})" opacity=".55"/>`;
    }
    return s + '</svg>';
  }


  /* ---------- 石灯笼（共用暖光元素） ---------- */
  function stoneLantern({ lit = ['dusk', 'night', 'dawn'].includes(Y.period()), cls = '' } = {}) {
    const id = 'sl' + Math.random().toString(36).slice(2, 7);
    return `<svg class="stone-lantern ${cls}" viewBox="0 0 120 200" aria-hidden="true">
      <defs><radialGradient id="${id}g"><stop offset="0" stop-color="#ffd89a" stop-opacity="${lit ? 0.85 : 0.18}"/><stop offset=".45" stop-color="#e9a95a" stop-opacity="${lit ? 0.32 : 0.06}"/><stop offset="1" stop-color="#e9a95a" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#5d5a54"/><stop offset=".45" stop-color="#8a857b"/><stop offset="1" stop-color="#4a4741"/></linearGradient></defs>
      <circle cx="60" cy="78" r="${lit ? 62 : 40}" fill="url(#${id}g)"/>
      <path d="M52 22 Q60 12 68 22 Z" fill="url(#${id}s)"/>
      <path d="M18 46 Q60 18 102 46 L94 52 Q60 36 26 52 Z" fill="url(#${id}s)"/>
      <rect x="34" y="52" width="52" height="8" fill="url(#${id}s)"/>
      <rect x="38" y="60" width="44" height="36" fill="url(#${id}s)"/>
      <rect x="47" y="66" width="26" height="24" rx="2" fill="${lit ? '#ffcf86' : '#3a3833'}"/>
      ${lit ? `<path d="M60 70 q6 9 0 16 q-6 -7 0 -16" fill="#fff3d6"><animate attributeName="opacity" values="1;.75;1" dur="2.4s" repeatCount="indefinite"/></path>` : ''}
      <rect x="30" y="96" width="60" height="9" fill="url(#${id}s)"/>
      <path d="M50 105 L70 105 L72 162 L48 162 Z" fill="url(#${id}s)"/>
      <path d="M30 162 L90 162 L96 176 L24 176 Z" fill="url(#${id}s)"/>
      <ellipse cx="60" cy="182" rx="46" ry="6" fill="#000" opacity=".18"/>
      <path d="M40 56 q4 18 -2 36" stroke="#4c5c5a" stroke-opacity=".5" stroke-width="3" fill="none"/></svg>`;
  }

  /* ---------- 天气粒子 ---------- */
  function particles(host, kind = Y.weather(), opts = {}) {
    if (kind === 'clear' && !opts.leaves) return { stop() {}, set() {} };
    const c = document.createElement('canvas'); c.className = 'fx'; host.appendChild(c);
    const g = c.getContext('2d'); let W, H, raf, dens = opts.density ?? 1; const ps = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener('resize', resize);
    const max = () => kind === 'rain' ? 260 * dens : kind === 'snow' ? 120 : kind === 'fog' ? 9 : 0;
    const spawn = (top) => ({ x: Math.random() * W, y: top ? -10 : Math.random() * H, v: kind === 'rain' ? 9 + Math.random() * 6 : kind === 'snow' ? 0.5 + Math.random() : 0.15 + Math.random() * 0.2, s: Math.random() });
    const tick = () => {
      g.clearRect(0, 0, W, H);
      while (ps.length < max()) ps.push(spawn(false)); if (ps.length > max()) ps.length = Math.floor(max());
      if (kind === 'rain') { g.strokeStyle = 'rgba(200,210,215,.45)'; g.lineWidth = 1; g.beginPath(); }
      for (const p of ps) {
        if (kind === 'rain') { g.moveTo(p.x, p.y); g.lineTo(p.x - 1.5, p.y - 10 - p.s * 8); p.y += p.v; p.x -= 0.6; }
        else if (kind === 'snow') { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(p.x, p.y, 1 + p.s * 2, 0, 7); g.fill(); p.y += p.v; p.x += Math.sin((p.y + p.s * 100) / 40) * 0.4; }
        else if (kind === 'fog') { const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 220 + p.s * 160); gr.addColorStop(0, 'rgba(240,238,232,.22)'); gr.addColorStop(1, 'rgba(240,238,232,0)'); g.fillStyle = gr; g.fillRect(p.x - 400, p.y - 400, 800, 800); p.x += p.v; if (p.x > W + 300) p.x = -300; continue; }
        if (p.y > H + 10) Object.assign(p, spawn(true));
      }
      if (kind === 'rain') g.stroke();
      raf = requestAnimationFrame(tick);
    };
    tick();
    return { set(v) { dens = v; }, stop() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); c.remove(); } };
  }

  /* ---------- 计时器组件（禅堂、竹林共用） ---------- */
  function timer(host, { options = [3, 5, 10], onStart, onDone, onTick, label = '静坐' } = {}) {
    const el = h(`<div class="timer"><div class="timer-opts">${options.map(m => `<button class="chip" data-m="${m}">${m} 分</button>`).join('')}</div>
      <div class="timer-run" hidden><span class="timer-left">00:00</span><button class="chip ghost" data-stop>结束</button></div></div>`);
    host.appendChild(el);
    let iv = 0, end = 0, total = 0, started = 0;
    const left = $('.timer-left', el), run = $('.timer-run', el), opts = $('.timer-opts', el);
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    function finish(full) {
      clearInterval(iv); iv = 0; run.hidden = true; opts.hidden = false;
      const mins = full ? total : Math.floor((Date.now() - started) / 60000);
      onDone && onDone(mins, full);
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-m]');
      if (b) { total = +b.dataset.m; started = Date.now(); end = started + total * 60000; opts.hidden = true; run.hidden = false; left.textContent = fmt(total * 60); onStart && onStart(total);
        iv = setInterval(() => { const s = Math.max(0, (end - Date.now()) / 1000); left.textContent = fmt(s); onTick && onTick(s, total); if (s <= 0) finish(true); }, 250); }
      if (e.target.closest('[data-stop]')) finish(false);
    });
    return { el, get running() { return !!iv; }, stop() { clearInterval(iv); iv = 0; } };
  }

  /* ---------- 顶栏与菜单 ---------- */
  function onScene(def) {
    applySky();
    const bar = $('#topbar'); const id = def && def.id;
    bar.hidden = id === 'login';
    $('#btn-home').style.visibility = id === 'gate' ? 'hidden' : 'visible';
    $('#title').textContent = def ? def.name : '';
    document.title = (def && id !== 'gate' && id !== 'login' ? def.name + ' · ' : '') + '山中半日 · 云栖小院';
    syncMute();
  }
  function syncMute() { const b = $('#btn-mute'); b.textContent = S.muted ? '静' : '♪'; b.classList.toggle('off', S.muted); b.setAttribute('aria-label', S.muted ? '取消静音' : '静音'); }
  function openMenu() {
    const m = modal(`<h3>${esc(S.nick)}，山中自在</h3>
      <p class="muted small">${Y.PERIOD_NAME[Y.period()]} · 今日${Y.WEATHER_NAME[Y.weather()]} · 来访 ${S.visits.length} 天</p>
      <label class="row">音量 <input type="range" min="0" max="1" step="0.05" value="${S.volume}" data-vol></label>
      <div class="menu-list">
        <button class="chip" data-act="mute">${S.muted ? '取消静音' : '全部静音'}</button>
        <button class="chip" data-act="bag">打开行囊</button>
        <button class="chip" data-act="gate">回山门</button>
        <button class="chip ghost" data-act="logout">退出登录</button>
      </div>
      <p class="muted small">所有记录只保存在本机浏览器里。不收集手机号、密码或任何个人信息。</p>`, { cls: 'menu' });
    m.el.addEventListener('input', e => { if (e.target.dataset.vol !== undefined) Y.audio.setVolume(+e.target.value); });
    m.el.addEventListener('click', e => {
      const a = e.target.closest('[data-act]'); if (!a) return; const act = a.dataset.act;
      if (act === 'mute') { Y.audio.setMuted(!S.muted); syncMute(); m.close(); }
      if (act === 'bag') { m.close(); Y.go('bag'); }
      if (act === 'gate') { m.close(); Y.go('gate'); }
      if (act === 'logout') {
        m.close();
        setTimeout(() => {
          const c = modal(`<h3>下山</h3><p>要离开小院吗？</p><div class="menu-list"><button class="chip" data-out="keep">退出，保留记录</button><button class="chip ghost" data-out="all">退出并清除本机全部记录</button><button class="chip ghost" data-close>再坐一会</button></div>`);
          c.el.addEventListener('click', ev => { const o = ev.target.closest('[data-out]'); if (!o) return; if (window.speechSynthesis) speechSynthesis.cancel(); Y.reset(o.dataset.out === 'all'); c.close(); location.hash = '#/login'; Y.route(); });
        }, 320);
      }
    });
  }
  function initChrome() {
    $('#btn-home').addEventListener('click', () => Y.go('gate'));
    $('#btn-mute').addEventListener('click', () => { Y.audio.setMuted(!S.muted); syncMute(); toast(S.muted ? '已静音' : '声音已开'); });
    $('#btn-menu').addEventListener('click', openMenu);
    applySky(); setInterval(applySky, 60000);
  }

  Y.ui = { $, h, esc, toast, modal, landscape, stoneLantern, particles, timer, onScene, initChrome, applySky, syncMute };
})();
