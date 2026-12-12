'use strict';

const createHomeRules = require('./fixed/home-rules.js');
const Farm = require('./fixed/farm.js');

function hutCell(point) {
  const x = Math.floor((point.x - 16) / 18), y = Math.floor((point.y - 104) / 18);
  return x >= 0 && x < 16 && y >= 0 && y < 10 ? { x, y } : null;
}

class HutRoom {
  constructor(rules) {
    this.id = 'hut';
    this.rules = rules;
    this.selected = null;
    this.page = 0;
    this.message = '';
    this.refresh();
  }

  refresh() {
    const seen = this.rules.seen();
    const layout = this.rules.read();
    this.failure = !seen.ok || !layout.ok;
    this.intro = seen.ok && !seen.value;
    this.placements = layout.ok ? layout.value.placements : {};
    this.available = this.rules.available();
    this.pages = Math.max(1, Math.ceil(this.available.length / 2));
    this.page %= this.pages;
  }

  act(action) {
    this.message = '';
    if (this.failure) return;
    if (this.intro) {
      if (action === 'welcome' || action === 'skip') {
        if (!this.rules.markSeen()) this.message = '小屋记录未能保存，请重试。';
      }
    } else if (action === 'next') this.page++;
    else if (action === 'remove' && this.selected) {
      const result = this.rules.remove(this.selected);
      if (!result.ok) this.message = result.reason;
    } else if (action.startsWith('item:')) {
      const id = action.slice(5);
      if (this.available.includes(id)) this.selected = id;
    }
    this.refresh();
  }

  gesture(start, end) {
    if (this.intro || this.failure) return;
    this.message = '';
    const before = hutCell(start), after = hutCell(end);
    if (!before) return;
    const placed = Object.keys(this.placements).find(id => {
      const p = this.placements[id];
      return p.x === before.x && p.y === before.y;
    });
    if (placed) this.selected = placed;
    if (!after) {
      if (placed) this.message = '请放在小屋格子里';
      return;
    }
    if (placed && before.x === after.x && before.y === after.y) return;
    if (!this.selected) return;
    const result = this.rules.place(this.selected, after.x, after.y);
    if (!result.ok) this.message = result.reason;
    this.refresh();
  }
}

class FieldRoom {
  constructor({ Field, Dao, transaction }, store, play) {
    this.id = 'field';
    this.Field = Field;
    this.Dao = Dao;
    this.transaction = transaction;
    this.store = store;
    this.play = play;
    this.selected = null;
    this.message = '';
    this.date = Dao.today();
    this.recover();
    this.farm = Farm.create({
      beds: Field.beds,
      read: () => { const r = Field.read(); return r.ok ? r.value : null; },
      write: plots => store.set('field_plots', plots),
      today: () => Dao.today(), stage: plot => Dao.plotStage(plot), isUnlocked: Field.canEnter
    });
    this.refresh();
  }

  recover() {
    this.recovery = this.Field.recover();
    if (this.recovery.ok && this.recovery.herb) this.reportHarvest(this.recovery.herb, true);
  }

  reportHarvest(herb, recovered = false) {
    const why = (recovered ? '已恢复收获：' : '收获了') + this.Dao.HERBS[herb].name;
    this.message = why + ' · 药材 +2，已放入山中记';
    this.result = { ok: true, why, got: ['药材 +2，已放入山中记', '可以拿去丹房'] };
  }

  refresh() {
    const seen = this.Field.seen(), r = this.Field.read();
    this.failure = !seen.ok || !r.ok;
    this.intro = seen.ok && !seen.value;
    this.plots = r.ok ? r.value : Array(6).fill(null);
  }

  update() {
    const today = this.Dao.today();
    if (today !== this.date) {
      this.date = today;
      this.message = '';
      this.refresh();
    }
  }

  act(action) {
    this.message = '';
    if (action === 'retry') this.recover();
    else if (this.failure || !this.recovery.ok) return;
    else if (this.intro) {
      if ((action === 'welcome' || action === 'skip') && !this.Field.markSeen()) this.message = '田的记录保存失败，请重试。';
    } else if (action === 'water') {
      const count = this.farm.water();
      this.message = count === false ? '保存没有成功，请重试。' : count ? '浇过水了 · 明天可以收' : '没有需要浇水的地';
    } else if (action.startsWith('seed:')) {
      const herb = action.slice(5);
      if (Object.prototype.hasOwnProperty.call(this.Dao.HERBS, herb)) this.selected = herb;
    }
    this.refresh();
  }

  gesture(start, end, dragged) {
    if (dragged || this.failure || this.intro || !this.recovery.ok || !this.Field.canEnter()) return;
    const index = this.farm.hitPlot(end.x, end.y);
    if (index < 0 || this.farm.hitPlot(start.x, start.y) !== index) return;
    const result = this.Field.read();
    if (!result.ok) {
      this.refresh();
      return;
    }
    const plot = result.value[index];
    const stage = this.Dao.plotStage(plot);
    if (stage === 'empty') {
      if (!this.selected) this.message = '先选一种草，再点空地';
      else if (!this.farm.plant(index, this.selected)) this.message = '保存没有成功，请重试。';
      else {
        this.play('rustle');
        this.message = '种下了' + this.Dao.HERBS[this.selected].name + ' · 明天北京时间 0:00 后可以收';
        this.result = { ok: true, why: '种下了' + this.Dao.HERBS[this.selected].name,
          got: ['苗已经冒出来了', '明天北京时间 0:00 后可以收'] };
      }
    } else if (stage === 'ready') {
      const harvested = this.transaction.harvest(index, plot);
      if (!harvested.ok) {
        this.recovery = harvested;
        this.message = harvested.reason;
      } else {
        this.play('rustle');
        this.play('chime');
        this.reportHarvest(plot.herb);
      }
    } else {
      this.play('soft');
      this.message = this.Dao.HERBS[plot.herb].name + '还小，明天北京时间 0:00 后可以收';
    }
    this.refresh();
  }
}

function openHomeRoom(id, store, play, days) {
  const rules = createHomeRules(store, days, Farm);
  return id === 'hut' ? new HutRoom(rules.Hut) : new FieldRoom(rules, store, play);
}

function readHomeField(store, days) {
  const { Field } = createHomeRules(store, () => days, Farm);
  if (!Field.canEnter()) return [];
  const plots = Field.read();
  return plots.ok ? plots.value : [];
}

module.exports = { openHomeRoom, readHomeField };
