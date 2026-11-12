/* 云栖小院 · 入口：轻登录（只要昵称）+ 启动 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const css = `
  .scene-login{display:flex;align-items:center;justify-content:center;padding-top:20px}
  .scene-login .login{position:relative;z-index:6;width:min(360px,88vw);text-align:center;padding:28px 22px 22px;margin-bottom:12vh}
  .scene-login h1{font-family:var(--serif);font-weight:600;font-size:40px;letter-spacing:.35em;margin:0 0 4px;padding-left:.35em}
  .scene-login .sub{font-family:var(--serif);letter-spacing:.5em;opacity:.7;margin:0 0 22px;padding-left:.5em}
  .scene-login .seal{display:inline-block;writing-mode:vertical-rl;background:var(--zhu);color:#f6efe2;font-family:var(--serif);font-size:12px;padding:6px 3px;border-radius:3px;letter-spacing:.2em;position:absolute;right:16px;top:18px;opacity:.9}
  .scene-login input{width:100%;font:inherit;font-size:17px;text-align:center;letter-spacing:.15em;padding:12px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.35);color:var(--fg);outline:none}
  body[data-period=night] .scene-login input{background:rgba(0,0,0,.2)}
  .scene-login input:focus{border-color:var(--dai)}
  .scene-login .go{margin-top:14px;width:100%;padding:12px;font-size:16px;letter-spacing:.4em}
  .scene-login .note{margin-top:14px}`;
  Y.scene({
    id: 'login', name: '入山',
    mount(root) {
      if (!document.querySelector('style[data-scene=login]')) { const st = document.createElement('style'); st.dataset.scene = 'login'; st.textContent = css; document.head.appendChild(st); }
      root.insertAdjacentHTML('afterbegin', U.landscape({ seed: 'login', layers: 5, horizon: 0.7 }));
      this.fx = U.particles(root);
      const box = U.h(`<form class="login card" autocomplete="off">
        <span class="seal">云栖</span>
        <h1>山中半日</h1><p class="sub">云栖小院</p>
        <input name="nick" maxlength="12" placeholder="给自己起个山中名字" aria-label="昵称" required>
        <button class="chip primary go" type="submit">入 山</button>
        <p class="note muted small">只需一个昵称，保存在本机浏览器。<br>不收集手机号、密码或任何个人信息。</p></form>`);
      root.appendChild(box);
      const inp = box.querySelector('input'); inp.value = '';
      box.addEventListener('submit', e => {
        e.preventDefault(); const v = inp.value.trim().replace(/[<>]/g, '').slice(0, 12);
        if (!v) { U.toast('写一个名字吧'); inp.focus(); return; }
        S.nick = v; Y.recordVisit(); Y.audio.ensure(); setTimeout(() => Y.audio.qing(0.35), 60);
        Y.go('gate');
      });
    },
    unmount() { this.fx && this.fx.stop(); }
  });

  function boot() {
    U.initChrome();
    if (S.nick) Y.recordVisit();
    window.addEventListener('hashchange', Y.route);
    // 页面隐藏时停止朗读，避免后台继续出声
    document.addEventListener('visibilitychange', () => { if (document.hidden && window.speechSynthesis) speechSynthesis.cancel(); });
    Y.route();
  }
  boot();
})();
