'use strict';

const bellSound = require('./fixed/bell-sound.js');

class Effects {
  constructor(host, device) {
    this.host = host;
    this.device = device;
    this.voices = new Set();
    this.enabled = false;
  }

  release(voice) {
    if (this.voices.delete(voice)) voice.destroy();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.closeBell();
      for (const voice of this.voices) this.release(voice);
    }
  }

  closeBell() {
    if (!this.bell) return;
    const { sound } = this.bell;
    this.bell = null;
    sound.master.gain.value = 0;
    try { sound.master.disconnect(); } catch { /* The gain is already silent. */ }
  }

  playBell(name, args) {
    if (typeof this.host.createWebAudioContext !== 'function') return false;
    try {
      if (!this.bell) {
        const context = this.device.open();
        if (!context) return false;
        const master = context.createGain();
        master.gain.value = 1;
        master.connect(context.destination);
        this.bell = { sound: bellSound(context, master) };
      }
      if (name === 'bell-hit') this.bell.sound.hit(...args);
      else if (name === 'bell-ram') this.bell.sound.prepare();
      else if (name === 'qin') this.bell.sound.qin(...args);
      else this.bell.sound.fish[name.slice(5)](...args);
      return true;
    } catch {
      this.closeBell();
      return false;
    }
  }

  play(name, ...args) {
    if (!this.enabled) return;
    if (name === 'bell-ram' || name === 'bell-hit' || name === 'qin' || name.startsWith('fish-')) return this.playBell(name, args);
    let voice;
    try {
      // Keep taps responsive if several one-shots overlap.
      if (this.voices.size >= 4) this.release(this.voices.values().next().value);
      voice = this.host.createInnerAudioContext();
      this.voices.add(voice);
      const finish = () => this.release(voice);
      voice.onEnded(finish);
      voice.onError(finish);
      voice.src = 'sound/fx/' + name + '.wav';
      voice.play();
    } catch (error) {
      if (voice) this.release(voice);
      console.error('Activity audio could not start', error);
    }
  }
}

module.exports = Effects;
