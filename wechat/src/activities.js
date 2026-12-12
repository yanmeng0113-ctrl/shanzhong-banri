'use strict';

const activityTips = require('./fixed/activity-tips.js');

const createRules = require('./fixed/activity-rules.js');
const copyData = require('./fixed/copy-data.js');
const qinData = require('./fixed/qin-data.js');
const { Meditation } = require('./meditation.js');
const { openHomeRoom } = require('./home-activities.js');
const createDailyRules = require('./fixed/daily-rules.js');
const { BellRoom } = require('./bell.js');
const { SweepRoom } = require('./sweep.js');
const { FishingRoom } = require('./fishing.js');
const fishPictures = require('./fixed/fish-pictures.js');
const { HerbRoom, DanRoom, herbFiles } = require('./dao-rooms.js');
const { ExerciseRoom, StarRoom } = require('./dao-practice.js');
const { TrailRoom, trailArt, createTrailRules } = require('./trail.js');
const { Dialogue } = require('./dialogue.js');
const createHomeRules = require('./fixed/home-rules.js');
const Farm = require('./fixed/farm.js');

const touchActivityTips = {
  taiji: '点开始；看到「现在按」时，朝提示方向划屏或点下方箭头。',
  field: '先选种子，再点空地。种下后次日可收，也可以浇水照料。',
  trail: '在画面中拖动或点地移动。点下方「挥杖」攻击，按住可连挥；点「闪避」躲开地上的预警。'
};

const definitions = {
  wild: {}, slip: {}, qian: {},
  npc: { art: [] },
  bell: { title: '钟亭 · 撞钟', music: 'bell', art: ['assets/bg_bell.png', 'assets/spr/bell.png', 'assets/spr/ram.png'] },
  fishing: {
    title: '后院池塘 · 钓鱼', music: 'court',
    art: ['assets/map_court.png', 'assets/hero_sheet.png', ...fishPictures]
  },
  sweep: {
    title: '银杏树下 · 扫落叶',
    music: 'court',
    art: ['assets/map_court.png', 'assets/spr/broom.png', 'assets/spr/leaf_ginkgo.png', 'assets/spr/leaf_brown.png']
  },
  muyu: {
    title: '佛堂 · 敲木鱼祈福',
    music: 'muyu',
    art: ['assets/bg_hall.png', 'assets/spr/muyu.png', 'assets/spr/mallet.png']
  },
  copy: {
    title: '抄经堂 · 抄一句',
    music: 'copy',
    art: ['assets/bg_copy.png']
  },
  zen: {
    title: '禅堂 · 静坐',
    music: 'zen',
    art: ['assets/bg_zen.png', 'assets/hero_sit.png', 'assets/spr/cushion.png', 'assets/hero_sheet.png']
  },
  rain: {
    title: '竹林 · 听雨',
    music: 'rain',
    art: ['assets/bg_rain.png', 'assets/hero_sit.png', 'assets/spr/leaf_bamboo.png']
  },
  hut: { title: '我的小屋', music: 'home', art: [] },
  field: {
    title: '我的田',
    music: 'home',
    art: herbFiles
  },
  herb: { title: '药圃 · 种药采药', music: 'dao', art: ['assets/map_dao.png', 'assets/spr/p_basket.png', ...herbFiles] },
  dan: { title: '丹房 · 煮茶缝香囊', music: 'dan', art: ['assets/bg_dan.png', 'assets/spr/p_tea.png', 'assets/spr/p_sachet.png'] },
  taiji: { title: '当院晨练 · 八段锦（简化）', music: 'dao', art: ['assets/map_dao.png', 'assets/spr/daozhang.png', 'assets/hero_lian.png'] },
  star: { title: '观星台 · 二十八宿', music: 'star', art: ['assets/bg_star.png'] },
  trail: { title: '下山 · 林下小径', music: 'foot', art: trailArt },
  qin: { title: '青崖小观 · 祈愿亭', music: 'dao', art: ['assets/bg_qin.png'] },
  jingshi: {
    title: '静室 · 打坐', music: 'jingshi',
    art: ['assets/bg_jingshi.png', 'assets/hero_sit.png', 'assets/spr/cushion.png', 'assets/hero_sheet.png',
      'assets/spr/xianglu.png', 'assets/spr/fern_pot.png']
  }
};

class PrayerRoom {
  constructor(rules, play, input) {
    this.rules = rules;
    this.play = play;
    this.input = input;
    this.subject = null;
    this.draft = '';
    this.relation = 'family';
    this.lit = false;
    this.list = '';
    this.page = 0;
    this.message = '使用称呼即可，记录只保存在本机。';
    this.people = rules.Prayer.list();
  }

  refresh() { this.people = this.rules.Prayer.list(); }

  setSubject(person) {
    this.subject = person;
    this.lit = false;
    this.list = '';
    if (person) {
      this.draft = person.name;
      this.relation = person.relation;
      this.message = this.id === 'qin' ? '为' + person.name + '点一盏烛。' : '可先点一盏烛，再轻敲木鱼。';
    } else {
      this.message = '使用称呼即可，记录只保存在本机。';
    }
  }

  choose() {
    const result = this.rules.Prayer.choose(this.draft, this.relation);
    if (result.ok) this.setSubject(result.p);
    else this.message = result.reason;
    this.refresh();
  }

  commit(action) {
    if (!this.subject || this.list) {
      this.message = this.list ? '先收起本机祈福记录，再继续。' : '先写下你想为谁敲，再敲木鱼。';
      return;
    }
    const result = this.rules.Prayer.record(this.subject.id, action);
    if (!result.ok) {
      this.message = result.reason;
      return;
    }
    this.subject = result.p;
    if (action === 'candles') {
      this.lit = true;
      this.play('soft');
      this.refresh();
      this.message = this.id === 'qin' ? '点一下或向上滑，送出这张纸。' : '烛火已点亮。';
    }
    return result;
  }

  act(action) {
    if (action === 'name') {
      this.input(this.draft, value => { this.draft = value; }, () => {
        this.message = '键盘未能打开，请重试。';
      });
    } else if (action === 'confirm') this.choose();
    else if (action === 'candle' && !this.lit) this.commit('candles');
    else if (action === 'edit') this.setSubject(null);
    else if (action === 'history' || action === 'people') {
      this.refresh();
      this.list = action;
      this.page = 0;
    } else if (action === 'close-list') this.list = '';
    else if (action === 'previous') this.page = Math.max(0, this.page - 1);
    else if (action === 'more') this.page++;
    else if (action.startsWith('relation:')) this.relation = action.slice(9);
    else if (action.startsWith('person:')) {
      const person = this.people?.find(item => item.id === Number(action.slice(7)));
      if (person) this.setSubject(person);
    }
  }
}

class Muyu extends PrayerRoom {
  constructor(rules, play, input) {
    super(rules, play, input);
    this.id = 'muyu';
    this.elapsed = 0;
    this.lastHit = -Infinity;
    this.refresh();
  }

  refresh(counts = this.rules.MuyuCounts.snapshot()) {
    super.refresh();
    this.counts = counts;
    this.lastRead = this.elapsed;
    if (counts.today >= 10) this.rules.Tasks.hit('muyu', { quiet: true });
  }

  update(delta) {
    this.elapsed += delta;
    if (this.elapsed - this.lastRead >= 1000 || this.counts.date !== this.rules.Tasks.today()) this.refresh();
  }

  act(action) {
    if (action !== 'hit') return super.act(action);
    if (!this.commit('hits')) return;
    this.lastHit = this.elapsed;
    this.play('tok');
    this.message = '轻轻一敲';
    this.refresh(this.rules.MuyuCounts.hit());
  }
}

class Copy {
  constructor(rules, store, play, id = 'copy') {
    this.rules = rules;
    this.store = store;
    this.play = play;
    this.id = id;
    this.data = id === 'qin' ? qinData : copyData;
    this.loadLine(0);
  }

  loadLine(step) {
    const lines = this.data.lines;
    const key = this.id + '_idx';
    const saved = this.store.get(key, 0);
    const previous = Number.isSafeInteger(saved) && saved >= 0 ? saved : 0;
    const index = (previous + step) % lines.length;
    const wrote = this.store.set(key, index);
    this.source = this.id === 'qin' ? '《道德经》第 ' + lines[index].ch + ' 章（王弼本，维基文库）' : this.data.source;
    this.line = lines[index].text;
    this.chars = [...this.line];
    this.cursor = 0;
    this.done = false;
    this.receipt = '';
    const pool = [...new Set(lines.flatMap(line => [...line.text]).filter(char => !this.chars.includes(char)))];
    const extra = [];
    const extraCount = Math.min(3, pool.length);
    while (extra.length < extraCount) extra.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    this.tiles = [...this.chars, ...extra].map(char => ({ char, used: false })).sort(() => Math.random() - .5);
    this.message = wrote ? '按顺序轻触纸面下方的字块（共 ' + this.chars.length + ' 字）' : '本次句序未能保存。';
  }

  act(action) {
    if (action === 'next' && this.done) {
      this.loadLine(1);
      return;
    }
    if (this.done || !action.startsWith('tile:')) return;
    const tile = this.tiles[Number(action.slice(5))];
    if (!tile || tile.used) return;
    const expected = this.chars[this.cursor];
    if (tile.char !== expected) {
      this.play('soft');
      this.message = '这一格是「' + expected + '」，照着淡红的底字找找看';
      return;
    }
    tile.used = true;
    this.cursor++;
    this.play('brush');
    this.message = '按顺序轻触纸面下方的字块（共 ' + this.chars.length + ' 字）';
    if (this.cursor === this.chars.length) {
      this.done = true;
      const record = this.rules.CopyBook.record(this.line, this.id);
      this.rules.Tasks.hit(this.id, { quiet: true });
      this.play('chime');
      this.message = '抄成一句：「' + this.line + '」';
      const count = record.verified ? '累计抄了 ' + record.total + ' 句' : '累计暂不可核对';
      this.receipt = count + (record.pending ? ' · 本次记录待保存' : '');
      this.result = {
        title: '完成了', why: this.message,
        got: [count, ...(record.pending ? ['本次抄句暂存于当前页面，存档待恢复'] : [])],
        daily: this.rules.Tasks.dailyView()
      };
    }
  }
}

class QinRoom extends PrayerRoom {
  constructor(rules, play, input, store) {
    super(rules, play, input);
    this.id = 'qin';
    this.store = store;
    this.kind = 'plain';
    this.busy = 0;
    this.date = rules.Tasks.today();
    this.refresh();
  }

  get result() { return this.copy?.result; }
  set result(value) { if (this.copy) this.copy.result = value; }

  refresh() {
    super.refresh();
    this.left = this.rules.Prayer.left();
    if (!this.busy && !this.left?.[this.kind]) this.kind = 'plain';
  }

  act(action) {
    if (this.busy) return;
    if (this.copy) {
      if (action === 'prayer') {
        this.copy = null;
        this.kind = 'plain';
        this.setSubject(null);
        this.refresh();
      } else this.copy.act(action);
    } else if (action === 'copy') {
      this.copy = new Copy(this.rules, this.store, this.play, 'qin');
    } else if (action.startsWith('sheet:')) {
      const kind = action.slice(6);
      if (this.left?.[kind]) this.kind = kind;
    } else super.act(action);
  }

  gesture(start, end, dragged, pixels) {
    if (this.copy || this.busy || !this.subject || !this.lit || this.list) return;
    if (Math.abs(start.x - 160) > 37 || Math.abs(start.y - 262) > 26) return;
    if (dragged) {
      const dx = end.x - start.x, up = start.y - end.y;
      const scale = pixels / Math.hypot(dx, up);
      if (up * scale < 36 || Math.abs(dx * scale) >= 96) return;
    }
    const result = this.rules.Prayer.record(this.subject.id, 'papers', this.kind);
    if (!result.ok) {
      this.refresh();
      this.message = result.reason;
      return;
    }
    this.subject = result.p;
    this.busy = 2800;
    this.message = '正在为' + this.subject.name + '焚化' + this.rules.Prayer.kinds[this.kind] + '…';
    this.rules.Tasks.hit('qin_free');
    this.play('soft');
    this.refresh();
  }

  update(delta) {
    const today = this.rules.Tasks.today();
    if (today !== this.date) {
      this.date = today;
      this.refresh();
    }
    if (!this.busy) return;
    this.busy = Math.max(0, this.busy - delta);
    if (!this.busy) {
      this.message = '已为' + this.subject.name + '送出' + this.rules.Prayer.kinds[this.kind] + '。';
      this.refresh();
    }
  }
}

class Activities {
  constructor(store, play, input, resources) {
    this.resources = resources;
    this.rules = createRules(store, play);
    const { Hut } = createHomeRules(store, resources.days, Farm);
    this.daily = createDailyRules(store, this.rules.Tasks, this.rules.Journal, play, Hut);
    this.trailRules = createTrailRules(store);
    this.store = store;
    this.play = play;
    this.input = input;
    this.room = null;
  }

  enter(id, option) {
    switch (id) {
      case 'bell': this.room = new BellRoom(this.rules, this.store, this.play); break;
      case 'sweep': this.room = new SweepRoom(this.rules, this.store, this.play); break;
      case 'fishing': this.room = new FishingRoom(this.rules, this.store, this.play); break;
      case 'npc': this.room = new Dialogue(option, this.store, this.rules, this.daily.Dao, this.play); break;
      case 'herb': this.room = new HerbRoom(this.daily.Dao, this.rules.Tasks, this.store, this.play); break;
      case 'dan': this.room = new DanRoom(this.daily.Dao, this.rules.Tasks, this.store, this.play); break;
      case 'taiji': this.room = new ExerciseRoom(this.rules.Tasks, this.store, this.play); break;
      case 'star': this.room = new StarRoom(this.daily.Dao, this.rules.Tasks, this.store, this.play); break;
      case 'trail': this.room = new TrailRoom(this.trailRules, this.play); break;
      case 'muyu': this.room = new Muyu(this.rules, this.play, this.input); break;
      case 'qin': this.room = new QinRoom(this.rules, this.play, this.input, this.store); break;
      case 'copy': this.room = new Copy(this.rules, this.store, this.play); break;
      case 'zen':
      case 'jingshi':
      case 'rain': this.room = new Meditation(id, this.rules, this.store, this.play); break;
      case 'hut':
      case 'field': this.room = openHomeRoom(id, this.store, this.play, this.resources.days); break;
      default: return null;
    }
    this.room.definition = definitions[id];
    const tip = touchActivityTips[id] ?? activityTips[id];
    if (tip) {
      const read = this.store.read('activity_tips_seen');
      const valid = read.ok && (!read.found || Array.isArray(read.value) && read.value.every(item => typeof item === 'string'));
      const seen = valid && read.found ? read.value : [];
      if (!seen.includes(id)) {
        this.room.entryTip = tip;
        if (valid) this.store.set('activity_tips_seen', [...seen, id]);
      }
    }
    return this.room;
  }

  flush() {
    this.room?.checkpoint?.();
    this.rules.flush();
  }

  close() {
    if (!this.room) return;
    this.flush();
    this.room.dispose?.();
    this.room = null;
  }
}

module.exports = { Activities, definitions };
