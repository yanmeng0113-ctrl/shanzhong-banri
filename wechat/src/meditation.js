'use strict';

const chants = require('./fixed/chant-data.js');
const quietText = require('./fixed/quiet-text.js');
const titles = { xinjing: '心经', wangsheng: '往生咒' };
const validDurations = [5, 10, 15, 0];

class Chant {
  constructor(host, loadPackage) {
    this.host = host;
    this.loadPackage = loadPackage;
    this.player = null;
    this.version = 0;
    this.visible = false;
    this.muted = true;
    this.index = 0;
    this.highlight = -1;
    this.nextAt = null;
    this.state = 'loading';
  }

  prepare(id, retry = false) {
    this.stop();
    const version = ++this.version;
    this.manifest = chants[id];
    this.index = 0;
    this.state = 'loading';
    this.waiting = 0;
    this.loadPackage('activity-audio', retry).then(() => {
      if (this.version === version) this.state = 'ready';
    }, () => {
      if (this.version === version) this.state = 'error';
    });
  }

  setVisibility(visible, muted) {
    if (this.player) {
      this.player.volume = muted ? 0 : 1;
      if (visible && !this.visible) this.player.play();
      if (!visible && this.visible) this.player.pause();
    }
    this.visible = visible;
    this.muted = muted;
  }

  begin() {
    if (this.state !== 'ready') return;
    this.index = 0;
    this.highlight = -1;
    this.nextAt = 900;
  }

  playSegment() {
    this.nextAt = null;
    this.highlight = -1;
    const segment = this.segment;
    let player;
    try {
      player = this.host.createInnerAudioContext();
      this.player = player;
      player.volume = this.muted ? 0 : 1;
      player.onEnded(() => this.complete(player));
      player.onError(() => {
        if (this.player === player) this.fail();
      });
      player.src = segment.src;
      player.play();
    } catch {
      this.fail();
    }
  }

  get segment() { return this.manifest?.segments[this.index]; }

  complete(player) {
    if (this.player !== player) return;
    this.release();
    this.highlight = -1;
    if (this.index + 1 < this.manifest.segments.length) {
      this.index++;
      this.nextAt = 0;
    } else {
      this.index = 0;
      this.nextAt = 2500;
    }
  }

  update(delta) {
    if (this.state === 'loading') {
      this.waiting += delta;
      if (this.waiting >= 20000) this.fail();
      return;
    }
    if (!this.visible || this.state !== 'ready') return;
    if (this.player) {
      const at = this.player.currentTime;
      if (!Number.isFinite(at)) return;
      const segment = this.segment;
      let idx = -1;
      while (idx + 1 < segment.charTimes.length && at >= segment.charTimes[idx + 1]) idx++;
      this.highlight = idx;
      if (at >= segment.duration - .02) this.complete(this.player);
    } else if (this.nextAt !== null) {
      this.nextAt -= delta;
      if (this.nextAt <= 0) this.playSegment();
    }
  }

  release() {
    const player = this.player;
    this.player = null;
    if (player) player.destroy();
  }

  stop() {
    this.version++;
    this.release();
    this.nextAt = null;
    this.highlight = -1;
  }

  fail() {
    this.stop();
    this.state = 'error';
  }
}

class Meditation {
  constructor(id, rules, store, play, resources) {
    this.id = id;
    this.rules = rules;
    this.store = store;
    this.play = play;
    this.rain = id === 'rain';
    this.quiet = id === 'jingshi';
    this.state = 'ready';
    this.elapsed = 0;
    this.saved = 0;
    this.time = 0;
    this.secondCue = null;
    this.localTotal = rules.Sit.total();
    this.lastSecond = -1;
    if (this.rain || this.quiet) {
      this.durationKey = this.quiet ? 'js_mins' : 'rain_mins';
      const prior = store.get(this.durationKey, 10);
      this.mins = validDurations.includes(prior) ? prior : 10;
      if (this.quiet) {
        this.breathOn = store.get('js_breath', true) !== false;
        this.readOn = store.get('js_read', false) === true;
        this.readIndex = 0;
        this.readTime = 0;
      }
    } else {
      const hour = store.shanghaiHour();
      this.lesson = hour >= 4 && hour < 12 ? 'morning' : 'evening';
      this.first = this.lesson === 'morning' ? 'xinjing' : 'wangsheng';
      const saved = store.get('zen_sutra_' + this.lesson, this.first);
      this.sutra = Object.prototype.hasOwnProperty.call(titles, saved) ? saved : this.first;
      this.breathOn = store.get('zen_breath', true) !== false;
      this.chant = new Chant(resources.host, resources.load);
      this.chant.prepare(this.sutra);
    }
  }

  get lessonName() {
    return (this.lesson === 'morning' ? '早课' : '晚课') +
      (this.sutra === this.first ? '默认' : ' · 已选') + '《' + titles[this.sutra] + '》';
  }

  get totalLine() {
    const pending = this.state === 'sitting' ? this.elapsed - this.saved : 0;
    return '累计静坐 ' + this.rules.Sit.fmt(this.localTotal + pending);
  }

  get timerLine() {
    if (this.state === 'done') return '本次静坐 ' + this.rules.Sit.fmt(this.saved);
    if (this.state !== 'sitting') return '';
    const seconds = this.limit ? this.limit - this.elapsed : this.elapsed;
    return (this.limit ? '静坐中 · 还剩 ' : '静坐中 ') + this.rules.Sit.clock(seconds) +
      (this.durationKey && !this.limit ? '（不限时）' : '');
  }

  start() {
    this.state = 'sitting';
    this.elapsed = 0;
    this.saved = 0;
    this.lastSecond = -1;
    this.limit = this.durationKey ? this.mins * 60 : 0;
    this.phase = null;
    if (this.quiet) this.readTime = 0;
    this.rules.Sit.beginSession(this);
    this.chant?.begin();
    this.play('soft');
  }

  checkpoint() {
    if (this.state !== 'sitting') return;
    this.rules.Sit.commitSession(this, this.id);
    this.localTotal = this.rules.Sit.total();
  }

  finish(timeUp) {
    this.checkpoint();
    this.state = 'done';
    this.timeUp = timeUp;
    this.chant?.stop();
    this.play('bowl');
    this.secondCue = timeUp ? this.time + 1800 : null;
    if (this.rules.Sit.taskSecondsToday(this) + 1e-8 >= 60) this.rules.Tasks.hit(this.id, { quiet: true });
    if (this.rain) {
      this.result = {
        title: timeUp ? '时间到了' : '起身了',
        why: (timeUp ? '时间到了，慢慢睁开眼睛' : '起身了') + ' · 本次 ' + this.rules.Sit.fmt(this.saved),
        got: [this.totalLine],
        daily: this.rules.Tasks.dailyView(),
        leave: true
      };
    } else if (this.id === 'zen') {
      const completed = this.elapsed + 1e-8 >= 60;
      const session = this.rules.Sit.fmt(this.saved);
      this.result = {
        title: completed ? '完成了' : '还差一点',
        why: completed ? '静坐满了一分钟' : '这次坐了 ' + session + '，满一分钟会记入今日小事',
        got: ['本次 ' + session, '累计 ' + this.rules.Sit.fmt(this.localTotal)],
        daily: this.rules.Tasks.dailyView()
      };
    } else if (this.quiet) {
      this.result = {
        ok: this.elapsed + 1e-8 >= 60,
        why: (timeUp ? '时间到了，慢慢睁开眼睛' : '起身了') + ' · 本次 ' + this.rules.Sit.fmt(this.saved),
        got: [this.totalLine], daily: this.rules.Tasks.dailyView()
      };
    }
  }

  get reading() {
    if (!this.quiet || !this.readOn || this.state !== 'sitting') return null;
    const { lines } = quietText;
    return {
      chars: [...lines[this.readIndex]],
      highlight: Math.floor(this.readTime / .55),
      source: '《清静经》' + (this.readIndex + 1) + '/' + lines.length + ' · 维基文库 正统道藏本'
    };
  }

  update(delta) {
    this.time += delta;
    if (this.secondCue !== null && this.time >= this.secondCue) {
      this.secondCue = null;
      this.play('bowl');
    }
    this.chant?.update(delta);
    if (this.state !== 'sitting') return;
    const remaining = this.limit > 0 ? Math.max(0, this.limit - this.elapsed) : Infinity;
    const seconds = Math.min(delta / 1000, remaining);
    const totalToday = this.rules.Sit.advanceSession(this, seconds, this.id);
    const second = Math.floor(this.elapsed);
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      this.localTotal = this.rules.Sit.total();
      if (totalToday + 1e-8 >= 60) this.rules.Tasks.hit(this.id, { quiet: true });
    }
    if (this.breathOn) {
      const inhale = this.rules.Breath.cycle(this.elapsed).inh;
      if (inhale !== this.phase) {
        this.phase = inhale;
        this.play(inhale ? 'inhale' : 'exhale');
      }
    }
    const reading = this.reading;
    if (reading) {
      this.readTime += seconds;
      if (this.readTime > reading.chars.length * .55 + 2.2) {
        this.readIndex = (this.readIndex + 1) % quietText.lines.length;
        this.readTime = 0;
      }
    }
    if (this.limit && this.elapsed + 1e-8 >= this.limit) this.finish(true);
  }

  setVisibility(active, muted) { this.chant?.setVisibility(active, muted); }
  dispose() { this.chant?.stop(); }

  act(action) {
    if (action === 'rise' && this.state === 'sitting') this.finish(false);
    else if (action === 'again' && this.state === 'done') {
      this.state = 'ready';
      this.secondCue = null;
    } else if (action === 'breath' && !this.rain && this.state !== 'done') {
      const next = !this.breathOn;
      if (this.store.set(this.quiet ? 'js_breath' : 'zen_breath', next)) {
        this.breathOn = next;
        this.phase = null;
      }
    } else if (action === 'read' && this.quiet && this.state !== 'done') {
      const next = !this.readOn;
      if (this.store.set('js_read', next)) {
        this.readOn = next;
        this.readTime = 0;
      }
    } else if (this.state === 'ready') {
      if (action === 'start' && this.chant?.state !== 'loading') this.start();
      else if (this.durationKey && action.startsWith('duration:')) {
        const next = Number(action.slice(9));
        if (validDurations.includes(next) && this.store.set(this.durationKey, next)) this.mins = next;
      } else if (this.chant && action === 'sutra') {
        const next = this.sutra === 'xinjing' ? 'wangsheng' : 'xinjing';
        if (this.store.set('zen_sutra_' + this.lesson, next)) {
          this.sutra = next;
          this.chant.prepare(next);
        }
      } else if (action === 'retry-chant') this.chant?.prepare(this.sutra, true);
    }
  }
}

module.exports = { Meditation, titles };
