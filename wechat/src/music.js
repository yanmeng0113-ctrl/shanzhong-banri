'use strict';

const { recordings, recordingAliases, programScenes, programTitles } = require('./fixed/meta.js');
const { ProgramAudio } = require('./program-audio.js');

const tracks = {
  ...Object.fromEntries(programScenes.map(id => [id, { synth: id, title: programTitles[id] }])),
  ...recordings,
  ...Object.fromEntries(Object.entries(recordingAliases).map(([id, key]) => [id, recordings[key]])),
  rain: {
    package: 'activity-audio',
    file: 'sound/activity-audio/audio/ambient/rain-loop.mp3',
    volume: .22, timeout: 10000, immediate: true, title: '竹林雨声'
  }
};

class SceneMusic {
  constructor(host, device) {
    this.host = host;
    this.loaded = new Map();
    this.track = null;
    this.player = null;
    this.version = 0;
    this.state = 'silent';
    this.usingFallback = false;
    this.fade = null;
    this.program = new ProgramAudio(device);
  }

  stop(stopProgram = true) {
    this.version += 1;
    this.track = null;
    this.state = 'silent';
    this.usingFallback = false;
    this.fade = null;
    const player = this.player;
    this.player = null;
    if (player) player.destroy();
    if (stopProgram) this.program.silence();
  }

  load(name, force = false) {
    if (!name) return Promise.resolve();
    if (force) this.loaded.delete(name);
    if (!this.loaded.has(name)) {
      const task = new Promise((resolve, reject) => {
        this.host.loadSubpackage({ name, success: resolve, fail: reject });
      }).catch(error => {
        if (this.loaded.get(name) === task) this.loaded.delete(name);
        throw error;
      });
      this.loaded.set(name, task);
    }
    return this.loaded.get(name);
  }

  sync(mapId, permitted, retry = false) {
    const track = permitted && tracks[mapId] || null;
    const sameFile = !!(this.track?.file && track?.file && this.track.file === track.file);
    if ((this.track === track || sameFile) && !retry) {
      this.track = track;
      if (this.scene !== mapId && this.state === 'error' && track?.file) {
        this.program.silence();
        this.fallback(mapId);
      } else if (sameFile && this.player && this.state === 'playing') {
        if (this.fade) this.fade.volume = track.volume;
        else {
          try { this.player.volume = track.volume; } catch (_) {}
        }
      }
      this.scene = mapId;
      return;
    }
    this.stop(!(track?.synth && this.track?.synth && !retry));
    if (!track) return;
    this.track = track;
    this.scene = mapId;
    if (track.synth) {
      this.state = this.program.select(track.synth) ? 'playing' : 'error';
      return;
    }
    const version = this.version;
    this.state = 'loading';
    this.age = 0;
    this.load(track.package, retry && this.timedOut === track).then(() => {
      if (this.version !== version) return;
      const player = this.host.createInnerAudioContext();
      this.player = player;
      player.loop = true;
      player.volume = track.immediate ? track.volume : 0;
      player.onPlay(() => {
        if (this.version === version) {
          this.state = 'playing';
          this.timedOut = null;
          if (!track.immediate && player.volume === 0) this.fade = { player, age: 0, volume: track.volume };
        }
      });
      player.onError(() => {
        this.failed(version, this.scene);
      });
      player.src = track.file;
      player.play();
    }).catch(() => {
      this.failed(version, this.scene);
    });
  }

  failed(version, scene) {
    if (this.version !== version) return;
    this.version++;
    const player = this.player;
    this.player = null;
    this.fade = null;
    if (player) player.destroy();
    this.fallback(scene);
    this.state = 'error';
  }

  fallback(scene) {
    this.usingFallback = !['court', 'muyu', 'rain'].includes(scene) && programScenes.includes(scene) &&
      this.program.select(scene);
  }

  label(scene, muted) {
    const track = tracks[scene];
    if (!track) return muted ? '♫ 已静音' : '背景音乐未播放';
    let status = '准备中';
    if (muted) status = '已静音';
    else if (this.state === 'error') status = this.usingFallback ? '程序配乐回退' : '未能载入';
    else if (this.state === 'loading') status = '加载中';
    else if (this.state === 'playing') status = track.synth ? '程序配乐' : '播放中';
    return '♫ ' + track.title + ' · ' + status;
  }

  syncAmbient(kind, permitted) { this.program.ambient(permitted ? kind : null); }

  update(delta) {
    if (!this.program.update(delta)) {
      this.usingFallback = false;
      if (this.track?.synth) this.state = 'error';
    }
    if (this.fade) {
      const fade = this.fade;
      fade.age = Math.min(2500, fade.age + delta);
      try {
        fade.player.volume = fade.volume * fade.age / 2500;
        if (fade.age >= 2500) this.fade = null;
      } catch (_) {
        this.fade = null;
      }
    }
    if (this.state !== 'loading' || !this.track) return;
    this.age += delta;
    if (this.age < (this.track.timeout || 20000)) return;
    const track = this.track;
    this.timedOut = track;
    this.failed(this.version, this.scene);
  }
}

module.exports = SceneMusic;
