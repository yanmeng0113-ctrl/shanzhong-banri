'use strict';

const createProgram = require('./fixed/program-sound.js');
const { createReverb } = require('./reverb.js');
const nodeFactories = new Set(['createGain', 'createOscillator', 'createBiquadFilter',
  'createBufferSource', 'createConvolver', 'createScriptProcessor']);

function webAudio(raw) {
  const unwrapped = new WeakMap();
  function wrap(node) {
    const proxy = new Proxy(node, {
      get(target, key) {
        if (key === 'connect') return output => {
          target.connect(unwrapped.get(output) || output);
          return output;
        };
        const value = Reflect.get(target, key, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
      set(target, key, value) {
        // WebAudio property setters require the native node as their receiver.
        return Reflect.set(target, key, value, target);
      }
    });
    unwrapped.set(proxy, node);
    return proxy;
  }
  return new Proxy(raw, {
    get(target, key) {
      const value = Reflect.get(target, key, target);
      if (typeof value !== 'function') return value;
      return nodeFactories.has(key) ? (...args) => wrap(value.apply(target, args)) : value.bind(target);
    }
  });
}

class AudioDevice {
  constructor(host) { this.host = host; }
  open() {
    if (this.attempted) return this.context;
    this.attempted = true;
    try {
      const raw = this.host.createWebAudioContext?.();
      if (raw) {
        const active = webAudio(raw);
        this.context = active;
        active.resume?.()?.catch?.(() => { if (this.context === active) this.close(); });
      }
    } catch {
      this.close();
      this.attempted = true;
    }
    return this.context;
  }
  retry() { if (!this.context) this.attempted = false; }
  close() {
    const ac = this.context;
    this.context = null;
    this.attempted = false;
    try { ac?.close?.()?.catch?.(() => {}); } catch { /* Buses are silenced before close. */ }
  }
}

class FrameTimers {
  constructor() {
    this.entries = new Set();
    this.now = 0;
  }
  timeout(fn, ms, repeat = false) {
    const item = { fn, due: this.now + ms, interval: repeat ? ms : 0 };
    this.entries.add(item);
    return item;
  }
  cancel(item) { this.entries.delete(item); }
  update(delta) {
    this.now += delta;
    for (const item of this.entries) {
      if (item.due > this.now) continue;
      if (item.interval) item.due += item.interval;
      else this.entries.delete(item);
      item.fn();
    }
  }
}

class ProgramAudio {
  constructor(device) { this.device = device; }

  open() {
    const ac = this.device.open();
    if (!ac) return false;
    if (this.ac === ac) return !!this.program;
    const timers = new FrameTimers();
    const master = ac.createGain();
    master.gain.value = 1;
    master.connect(ac.destination);
    this.ac = ac;
    this.timers = timers;
    this.master = master;
    this.program = createProgram(ac, master, timers, createReverb);
    return true;
  }

  select(id) {
    try {
      if (!this.open()) return false;
      this.program.select(id);
      return true;
    } catch {
      this.release();
      return false;
    }
  }

  ambient(kind) {
    if (this.ambientId === kind) return;
    try {
      if (!kind) this.program?.ambient(null);
      else if (this.open()) this.program.ambient(kind);
      this.ambientId = kind;
    } catch {
      this.release();
    }
  }

  silence() { this.program?.silence(0); }
  update(delta) {
    try {
      if (this.ac && this.ac.state === 'closed') throw Error('Audio context closed');
      this.timers?.update(delta);
      return true;
    } catch {
      this.release();
      return false;
    }
  }

  release() {
    try { if (this.master) this.master.gain.value = 0; } catch { /* Native context has closed. */ }
    try { this.program?.silence(0); } catch { /* Cancel scheduled work below. */ }
    try { this.program?.ambient(null); } catch { /* Cancel scheduled work below. */ }
    try { this.master?.disconnect(); } catch { /* Already disconnected. */ }
    this.timers?.entries.clear();
    this.timers = this.ac = this.program = this.master = null;
    this.ambientId = null;
  }
}

module.exports = { AudioDevice, ProgramAudio };
