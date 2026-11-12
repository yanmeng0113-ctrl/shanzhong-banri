/* 云栖小院 · 核心：状态 / 时间 / 天气 / 路由 / 场景注册 */
(function () {
  'use strict';
  const KEY = 'yunqi.v1';
  const pad = (n) => String(n).padStart(2, '0');
  const dayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const defaults = () => ({
    nick: '', firstDay: '', visits: [], streak: 0,
    zenMin: 0, rainMin: 0, fish: {}, tea: {}, copy: 0, copyLines: {},
    lanterns: 0, sweeps: 0, bell: { date: '', n: 0 }, bellTotal: 0,
    interactions: 0, script: 'simp', volume: 0.8, muted: false
  });
  let state;
  try { state = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch (e) { state = defaults(); }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 隐私模式 */ } }

  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  // 时段：晨 5–8 / 昼 8–17 / 暮 17–19 / 夜；?t=dawn|day|dusk|night 可覆写（测试用）
  const qs = new URLSearchParams(location.search);
  function period(d = new Date()) {
    const o = qs.get('t'); if (['dawn', 'day', 'dusk', 'night'].includes(o)) return o;
    const h = d.getHours();
    if (h >= 5 && h < 8) return 'dawn'; if (h >= 8 && h < 17) return 'day'; if (h >= 17 && h < 19) return 'dusk'; return 'night';
  }
  const PERIOD_NAME = { dawn: '晨', day: '昼', dusk: '暮', night: '夜' };
  function weather(d = new Date()) {
    const o = qs.get('w'); if (['clear', 'rain', 'fog', 'snow'].includes(o)) return o;
    const m = d.getMonth() + 1; const winter = m >= 11 || m <= 2;
    const r = hash('yunqi' + dayStr(d)) % 100;
    if (r < 46) return 'clear'; if (r < 68) return 'rain'; if (r < 84) return 'fog';
    return winter ? 'snow' : 'clear';
  }
  const WEATHER_NAME = { clear: '晴', rain: '雨', fog: '雾', snow: '雪' };

  function recordVisit() {
    const t = dayStr();
    if (!state.firstDay) state.firstDay = t;
    if (!state.visits.includes(t)) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      state.streak = state.visits.includes(dayStr(y)) ? state.streak + 1 : 1;
      state.visits.push(t); if (state.visits.length > 400) state.visits.shift();
    }
    if (state.bell.date !== t) state.bell = { date: t, n: 0 };
    save();
  }
  function bump(k, n = 1) { state[k] = (state[k] || 0) + n; state.interactions++; save(); }
  function quoteOfDay() { const q = window.QUOTES || []; return q.length ? q[hash('q' + dayStr()) % q.length] : null; }

  // 场景注册与 hash 路由
  const scenes = {}; const order = [];
  let current = null; let currentRoot = null;
  function scene(def) { scenes[def.id] = def; if (!order.includes(def.id)) order.push(def.id); }
  function go(id) { if (location.hash !== '#/' + id) location.hash = '#/' + id; else route(); }
  function route() {
    const id = (location.hash.replace(/^#\/?/, '') || 'gate').split('?')[0];
    if (!state.nick && id !== 'login') { show('login'); return; }
    show(scenes[id] ? id : 'gate');
  }
  function show(id) {
    const stage = document.getElementById('stage');
    if (current && current.unmount) { try { current.unmount(); } catch (e) { console.warn(e); } }
    if (window.Y.audio) window.Y.audio.stopAll();
    stage.innerHTML = '';
    const def = scenes[id]; current = def;
    currentRoot = document.createElement('section');
    currentRoot.className = 'scene scene-' + id; currentRoot.dataset.scene = id;
    stage.appendChild(currentRoot);
    document.body.dataset.scene = id;
    window.Y.ui && window.Y.ui.onScene(def);
    def.mount(currentRoot);
    window.scrollTo(0, 0);
  }

  window.Y = {
    state, save, bump, dayStr, hash, rng, period, PERIOD_NAME, weather, WEATHER_NAME,
    recordVisit, quoteOfDay, scene, scenes, order, go, route,
    reset(all) { const keep = all ? defaults() : Object.assign({}, state, { nick: '' }); Object.keys(state).forEach(k => delete state[k]); Object.assign(state, keep); save(); },
    qs
  };
})();
