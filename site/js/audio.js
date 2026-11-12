/* 云栖小院 · 声音：全部 Web Audio 实时合成，无音频文件。
   首次 pointerdown / keydown 后才创建/恢复 AudioContext（iOS Safari、微信内置浏览器要求）。 */
(function () {
  'use strict';
  const S = window.Y.state;
  let ac = null, master = null, comp = null, noiseBuf = null, brownBuf = null;
  const live = new Set();   // 正在运行的环境声，切场景时统一停止

  let gestured = false;
  function ensure() {
    if (!gestured) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC();
      comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
      master = ac.createGain(); master.gain.value = S.muted ? 0 : S.volume;
      master.connect(comp); comp.connect(ac.destination);
      const len = ac.sampleRate * 3;
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate); brownBuf = ac.createBuffer(1, len, ac.sampleRate);
      const w = noiseBuf.getChannelData(0), b = brownBuf.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { const r = Math.random() * 2 - 1; w[i] = r; last = (last + 0.02 * r) / 1.02; b[i] = last * 3.5; }
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  const unlock = () => { gestured = true; ensure(); A.ready = !!ac; document.dispatchEvent(new Event('yunqi-audio')); };
  ['pointerdown', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));

  function noiseSrc(brown) { const s = ac.createBufferSource(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; s.loopStart = Math.random(); return s; }
  function env(g, t, a, peak, d) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function lfo(param, rate, depth, base) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); if (base !== undefined) param.value = base; o.start(); return o; }

  /* ---------- 环境声：返回 {set(v), stop()} ；v 为 0..1 强度 ---------- */
  // 未解锁时返回占位句柄，首次点按后自动真正启动
  function ambient(kind, level = 0.5) {
    if (ensure()) return realAmbient(kind, level);
    let real = null, lv = level, stopped = false;
    const onU = () => { if (!stopped && !real && ensure()) real = realAmbient(kind, lv); };
    document.addEventListener('yunqi-audio', onU);
    const h = { set(v) { lv = v; real && real.set(v); }, stop() { stopped = true; live.delete(h); document.removeEventListener('yunqi-audio', onU); real && real.stop(); } };
    live.add(h); return h;
  }
  function realAmbient(kind, level) {
    const out = ac.createGain(); out.gain.value = 0; out.connect(master);
    const nodes = []; let timer = null; let lv = level;
    const t = ac.currentTime;
    const add = (n) => { nodes.push(n); return n; };
    if (kind === 'wind') {
      const n = add(noiseSrc(true)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
      add(lfo(f.frequency, 0.07, 220, 420)); n.connect(f); f.connect(out); n.start();
    } else if (kind === 'rain') {
      const n = add(noiseSrc(false)), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 900; lp.type = 'lowpass'; lp.frequency.value = 7000;
      n.connect(hp); hp.connect(lp); lp.connect(out); n.start();
      const n2 = add(noiseSrc(true)), lp2 = ac.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 500; const g2 = ac.createGain(); g2.gain.value = 0.6; n2.connect(lp2); lp2.connect(g2); g2.connect(out); n2.start();
      // 偶发水滴
      timer = setInterval(() => { if (Math.random() < 0.3 + lv * 0.6) drop(out, 0.05 + lv * 0.08); }, 120);
    } else if (kind === 'water') {
      const n = add(noiseSrc(true)), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650;
      add(lfo(f.frequency, 0.18, 180, 650)); n.connect(f); f.connect(out); n.start();
      timer = setInterval(() => { if (Math.random() < 0.35) drop(out, 0.04, 300 + Math.random() * 500); }, 400);
    } else if (kind === 'fire') {
      const n = add(noiseSrc(true)), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; n.connect(f); f.connect(out); n.start();
      timer = setInterval(() => { if (Math.random() < 0.5) crackle(out); }, 90);
    } else if (kind === 'boil') {
      const n = add(noiseSrc(false)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.4; n.connect(f); f.connect(out); n.start();
      timer = setInterval(() => { drop(out, 0.03 + lv * 0.05, 500 + Math.random() * 900); }, 70);
    } else if (kind === 'drone') {
      [65.4, 98, 130.8].forEach((fr, i) => {
        const o = add(ac.createOscillator()), g = ac.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = fr; o.detune.value = (i - 1) * 4;
        g.gain.value = [0.35, 0.18, 0.1][i]; add(lfo(g.gain, 0.05 + i * 0.03, 0.06)); o.connect(g); g.connect(out); o.start();
      });
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 800; out.disconnect(); out.connect(lp); lp.connect(master);
    } else if (kind === 'birds') {
      timer = setInterval(() => { if (Math.random() < 0.25 * (0.4 + lv)) bird(out); }, 900);
    } else if (kind === 'night') {
      timer = setInterval(() => { if (Math.random() < 0.5) cricket(out); }, 700);
    }
    out.gain.setTargetAtTime(lv, t, 1.2);
    const h = {
      set(v) { lv = v; if (ac) out.gain.setTargetAtTime(v, ac.currentTime, 0.4); },
      stop() {
        live.delete(h); clearInterval(timer);
        if (!ac) return; out.gain.setTargetAtTime(0, ac.currentTime, 0.3);
        setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { out.disconnect(); } catch (e) {} }, 1500);
      }
    };
    live.add(h); return h;
  }

  /* ---------- 一次性音色 ---------- */
  function drop(dest, vol = 0.06, freq) {
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    const f0 = freq || 1200 + Math.random() * 2500; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 1.8, t + 0.04);
    env(g, t, 0.003, vol, 0.06); o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + 0.1);
  }
  function crackle(dest) {
    const t = ac.currentTime, n = noiseSrc(false), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 3000; f.Q.value = 3; env(g, t, 0.001, 0.15 * Math.random(), 0.03);
    n.connect(f); f.connect(g); g.connect(dest); n.start(t); n.stop(t + 0.06);
  }
  function bird(dest) {
    const t0 = ac.currentTime, base = 2600 + Math.random() * 1800, notes = 2 + (Math.random() * 4 | 0);
    for (let i = 0; i < notes; i++) {
      const t = t0 + i * (0.09 + Math.random() * 0.08), o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.25), t); o.frequency.exponentialRampToValueAtTime(base * (1.1 + Math.random() * 0.4), t + 0.07);
      env(g, t, 0.01, 0.05, 0.08); o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + 0.12);
    }
  }
  function cricket(dest) {
    const t0 = ac.currentTime;
    for (let i = 0; i < 3; i++) { const t = t0 + i * 0.06, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 4400; env(g, t, 0.005, 0.02, 0.03); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.05); }
  }
  // 加法合成的金属音（钟、磬、风铃）：非整数倍泛音
  function metal(freq, partials, dur, vol, dest) {
    if (!ensure()) return; const t = ac.currentTime, out = ac.createGain(); out.gain.value = vol; out.connect(dest || master);
    partials.forEach(([ratio, amp, decay]) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq * ratio; o.detune.value = (Math.random() - 0.5) * 6;
      env(g, t, 0.004, amp, dur * decay); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur * decay + 0.1);
    });
  }
  const bell = (vol = 0.6) => metal(72, [[1, 0.6, 1], [2.0, 0.35, 0.8], [2.76, 0.3, 0.6], [5.4, 0.15, 0.35], [8.9, 0.06, 0.2], [0.5, 0.3, 1]], 9, vol);
  const qing = (vol = 0.5) => metal(740, [[1, 0.6, 1], [2.32, 0.3, 0.7], [4.25, 0.18, 0.45], [6.8, 0.07, 0.25]], 6, vol);
  const chime = (vol = 0.25) => { const f = [1046, 1174, 1318, 1568, 1760][Math.random() * 5 | 0]; metal(f, [[1, 0.6, 1], [2.76, 0.2, 0.5], [5.4, 0.08, 0.3]], 2.5, vol); };
  function muyu(vol = 0.5) {
    if (!ensure()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sine'; o.frequency.setValueAtTime(820, t); o.frequency.exponentialRampToValueAtTime(560, t + 0.08);
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 2; env(g, t, 0.002, vol, 0.14); o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
  }
  function drum(vol = 0.8) {
    if (!ensure()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.5); env(g, t, 0.004, vol, 1.4); o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.6);
    const n = noiseSrc(true), lp = ac.createBiquadFilter(), g2 = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 300; env(g2, t, 0.002, vol * 0.5, 0.25); n.connect(lp); lp.connect(g2); g2.connect(master); n.start(t); n.stop(t + 0.4);
  }
  function swish(dur = 0.35, vol = 0.12, freq = 2500) { // 扫帚、纸笔、衣袖
    if (!ensure()) return; const t = ac.currentTime, n = noiseSrc(false), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq * 0.6, t); f.frequency.linearRampToValueAtTime(freq, t + dur); f.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + dur + 0.05);
  }
  function splash(vol = 0.25) { if (!ensure()) return; swish(0.5, vol, 1200); for (let i = 0; i < 6; i++) setTimeout(() => ac && drop(master, 0.05, 600 + Math.random() * 1200), i * 40); }
  function pour(dur = 2, vol = 0.18) { // 注水
    if (!ensure()) return; const t = ac.currentTime, n = noiseSrc(false), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1600, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.15); g.gain.setValueAtTime(vol, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + dur + 0.05);
  }
  function tone(freq = 440, dur = 0.4, vol = 0.12, type = 'sine') { // UI 轻提示
    if (!ensure()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = freq; env(g, t, 0.01, vol, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  function applyVolume() { if (master) master.gain.setTargetAtTime(S.muted ? 0 : S.volume, ac.currentTime, 0.1); }
  const A = {
    ready: false, ensure, ambient, bell, qing, chime, muyu, drum, swish, splash, pour, tone,
    bird: () => ensure() && bird(master), drop: (v, f) => ensure() && drop(master, v, f),
    stopAll() { [...live].forEach(h => h.stop()); },
    setMuted(m) { S.muted = m; window.Y.save(); applyVolume(); if (m && window.speechSynthesis) speechSynthesis.cancel(); },
    setVolume(v) { S.volume = v; window.Y.save(); applyVolume(); },
    get ctx() { return ac; }
  };
  window.Y.audio = A;
})();
