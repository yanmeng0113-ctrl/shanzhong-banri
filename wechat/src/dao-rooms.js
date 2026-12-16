'use strict';

const { maps } = require('./fixed/maps.js');
const Farm = require('./fixed/farm.js');

const herbFiles = ['h_seed', 'h_young', 'h_mint', 'h_ju', 'h_ai', 'h_jyh'].map(name => 'assets/spr/' + name + '.png');
const herbBeds = maps.dao.plots;
const owns = (record, key) => Object.prototype.hasOwnProperty.call(record, key);

class HerbRoom {
  constructor(Dao, Tasks, store, play) {
    this.id = 'herb';
    this.Dao = Dao;
    this.Tasks = Tasks;
    this.play = play;
    this.selected = null;
    this.date = Dao.today();
    this.beds = herbBeds;
    this.transaction = Farm.herbTransactions({
      read: store.read, write: store.set, herbs: Object.keys(Dao.HERBS),
      id: () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
      today: Dao.today, onHarvest: (_herb, date) => Tasks.hitForDate('herb', date)
    });
    const read = () => {
      const result = this.transaction.readPlots();
      return result.ok ? result.value : null;
    };
    this.farm = Farm.create({ beds: this.beds, read, write: Dao.setPlots, today: Dao.today, stage: Dao.plotStage });
    this.plots = [];
    this.prepare();
  }

  fail(reason) {
    this.failure = true;
    this.message = reason.replace('浏览器存储', '本机存储');
  }

  refresh() {
    const result = this.transaction.readPlots();
    this.inventory = this.Dao.readInventory();
    if (result.ok) this.plots = result.value;
    else this.fail('药圃存档暂时无法读取，请检查本机存储后重试。');
  }

  prepare() {
    const recovered = this.transaction.recover();
    if (!recovered.ok) return this.fail(recovered.reason);
    const given = this.transaction.starter();
    if (!given.ok) return this.fail(given.reason);
    this.failure = false;
    this.message = recovered.kind === 'harvest'
      ? '已恢复收获：' + this.Dao.HERBS[recovered.herb].name + ' · 药材 +2'
      : given.kind === 'starter' || recovered.kind === 'starter'
        ? '明溪道长送来薄荷、菊、艾草、金银花各一份。'
        : '';
    this.refresh();
    if (recovered.kind === 'harvest') this.reportHarvest(recovered.herb, true);
  }

  reportHarvest(herb, recovered = false) {
    const total = this.inventory?.herbs[herb];
    this.result = {
      ok: true, why: (recovered ? '已恢复收获：' : '收获了') + this.Dao.HERBS[herb].name,
      got: [!recovered && Number.isSafeInteger(total) ? '药材 +2（山中记里现在有 ' + total + ' 份）'
        : '药材 +2，已放入山中记', '可以拿去丹房煮茶或缝香囊'],
      daily: this.Tasks.dailyView()
    };
  }

  update() {
    const today = this.Dao.today();
    if (today === this.date) return;
    this.date = today;
    if (!this.failure) this.refresh();
  }

  act(action) {
    if (action === 'retry') return this.prepare();
    if (this.failure) return;
    if (action === 'water') {
      const count = this.farm.water();
      if (count) this.play('splash');
      this.message = count === false ? '浇水没有成功，请检查存档后重试。' :
        count ? '浇过水了 · 再登录 1 天可收' : '没有需要浇水的地';
    } else if (action.startsWith('seed:')) {
      const herb = action.slice(5);
      if (!owns(this.Dao.HERBS, herb)) return;
      this.selected = herb;
      this.message = '已选' + this.Dao.HERBS[herb].name + '，点一块空地种下。';
    }
    this.refresh();
  }

  gesture(start, end, dragged) {
    if (this.failure || dragged) return;
    const i = this.farm.hitPlot(end.x, end.y);
    if (i < 0 || this.farm.hitPlot(start.x, start.y) !== i) return;
    this.refresh();
    if (this.failure) return;
    const plot = this.plots[i];
    const stage = this.Dao.plotStage(plot);
    if (stage === 'empty') {
      if (!this.selected) this.message = '先选择一种种子。';
      else if (!this.farm.plant(i, this.selected)) this.message = '种植没有成功，请检查存档后重试。';
      else {
        this.play('rustle');
        this.Tasks.hit('herb', { quiet: true });
        this.message = '种下了' + this.Dao.HERBS[this.selected].name + ' · 明天北京时间 0:00 后能收';
        this.result = {
          ok: true, why: '种下了' + this.Dao.HERBS[this.selected].name,
          got: ['苗已经冒出来了', '再登录 1 天可收（浇水后也一样）'], daily: this.Tasks.dailyView()
        };
      }
    } else if (stage === 'ready') {
      const result = this.transaction.harvest(i, plot);
      if (!result.ok) return this.fail(result.reason);
      this.play('rustle');
      this.play('chime');
      this.message = '收获了' + this.Dao.HERBS[plot.herb].name + ' · 药材 +2，已放入山中记';
    } else {
      this.play('soft');
      this.message = this.Dao.HERBS[plot.herb].name + '还小，北京时间明天 0:00 后可收。';
    }
    this.refresh();
    if (stage === 'ready') this.reportHarvest(plot.herb);
  }
}

class DanRoom {
  constructor(Dao, Tasks, store, play) {
    this.id = 'dan';
    this.Dao = Dao;
    this.Tasks = Tasks;
    this.store = store;
    this.play = play;
    this.selected = null;
    this.state = 'pick';
    this.n = 0;
    this.resultAge = 0;
    this.Dao.recoverPending();
    this.choose();
  }

  can(id, inventory = this.inventory) {
    return inventory && id && Object.entries(this.Dao.GOODS[id].need)
      .every(([name, amount]) => Number.isSafeInteger(inventory.herbs[name]) && inventory.herbs[name] >= amount);
  }

  choose() {
    this.inventory = this.Dao.readInventory();
    if (!this.inventory) {
      this.message = '库存暂时无法读取，请检查本机存储。';
      return;
    }
    this.selected ||= Object.keys(this.Dao.GOODS).find(id => this.can(id)) || null;
    this.message = this.can(this.selected) ? this.Dao.GOODS[this.selected].desc :
      this.selected ? '材料不足，可以去药圃种一些或在山脚采草。' : '首次去药圃可以领一小篮草药。';
  }

  act(action) {
    if (action === 'retry' && this.state === 'retry') this.finish();
    else if (action === 'pick' && ['pick', 'retry', 'done'].includes(this.state)) {
      this.state = 'pick';
      this.choose();
    } else if (this.state === 'pick' && action.startsWith('recipe:')) {
      const id = action.slice(7);
      if (owns(this.Dao.GOODS, id)) this.selected = id;
      this.choose();
    } else if (this.state === 'pick' && action === 'make') {
      this.choose();
      if (!this.can(this.selected)) return;
      this.state = 'work';
      this.n = 0;
      this.tea = this.selected.startsWith('tea');
      this.workX = this.tea ? 160 : 220;
      this.workY = this.tea ? 190 : 210;
      this.message = this.tea ? '点炉子扇火，把水烧开（0/6）' : '点桌上的香囊，缝一针（0/6）';
    }
  }

  gesture(start, end, dragged) {
    if (this.state !== 'work' || dragged) return;
    const atObject = p => Math.abs(p.x - this.workX) <= 40 && Math.abs(p.y - this.workY) <= 40;
    if (!atObject(start) || !atObject(end)) return;
    this.n++;
    this.play(this.tea ? 'sweep' : 'brush');
    this.message = (this.tea ? '扇火（' : '缝针（') + this.n + '/6）';
    if (this.n === 6) this.finish();
  }

  retry(message) {
    this.state = 'retry';
    this.message = message;
  }

  finish() {
    const id = this.selected;
    const inventory = this.Dao.readInventory();
    if (!inventory || !this.can(id, inventory)) {
      return this.retry(inventory ? '草药数量发生变化，材料不足。' : '库存暂时无法读取，请重试。');
    }
    const current = inventory.goods[id] === undefined ? 0 : inventory.goods[id];
    if (!Number.isSafeInteger(current) || current < 0 || !Number.isSafeInteger(current + 1)) {
      return this.retry('成品库存异常，暂时不能保存。');
    }
    const event = this.Dao.prepareEvent(inventory, 'dan', id);
    if (!event) return this.retry('成品记录暂时无法保存，请检查本机存储后重试。');
    for (const [name, amount] of Object.entries(this.Dao.GOODS[id].need)) {
      inventory.herbs[name] -= amount;
      if (inventory.herbs[name] === 0) delete inventory.herbs[name];
    }
    inventory.goods[id] = current + 1;
    if (!this.store.set('inv', inventory)) return this.retry('成品没有保存，请检查本机存储后重试。');
    this.state = 'done';
    this.resultAge = 0;
    const recorded = this.Dao.recoverPending();
    this.message = '做好一份「' + this.Dao.GOODS[id].name + '」' +
      (recorded ? ' · 累计 ' + event.total + ' 份' : ' · 成品已保存，山中记待补写');
    this.play('chime');
    this.result = {
      ok: true, why: '做好一份「' + this.Dao.GOODS[id].name + '」',
      got: [recorded ? '山中记 +1（累计做了 ' + event.total + ' 份）' : '成品已保存，山中记待补写',
        '可以送给知了、松云师父或阿墨'], daily: this.Tasks.dailyView()
    };
  }

  update(delta) {
    if (this.state !== 'done') return;
    this.resultAge += delta;
    if (this.resultAge >= 2300) this.act('pick');
  }
}

function daoLayout(room, { bodyY, line, row, full, exitY }) {
  line(room.message, bodyY + 13, 13, '#e5be80');
  if (room.id === 'herb') {
    if (room.failure) {
      full(exitY - 86, 39, 'retry', '重试保存');
      return;
    }
    line('今天 ' + room.date + ' · 种下后隔天可收', exitY - 106);
    row(exitY - 92, 40, Object.entries(room.Dao.HERBS).map(([id, herb]) =>
      ['seed:' + id, herb.name, { active: room.selected === id, badge: String(room.inventory?.herbs[id] ?? '—') }]));
    full(exitY - 46, 39, 'water', '浇水');
    return;
  }
  if (room.state === 'retry') {
    row(bodyY + 40, 40, [['retry', '重试保存'], ['pick', '返回选方子']]);
    return;
  }
  if (room.state === 'done') {
    line('可以送给知了、松云师父或阿墨', bodyY + 40);
    return;
  }
  if (room.state !== 'pick') return;
  if (!room.inventory) {
    full(bodyY + 40, 40, 'pick', '重试读取');
    return;
  }
  const entries = Object.entries(room.Dao.GOODS).map(([id, goods]) =>
    ['recipe:' + id, goods.name, { active: room.selected === id }]);
  row(bodyY + 31, 36, entries.slice(0, 3));
  row(bodyY + 73, 36, entries.slice(3));
  const choice = room.selected;
  if (choice) {
    const ingredients = Object.entries(room.Dao.GOODS[choice].need).map(([id, amount]) =>
      room.Dao.HERBS[id].name + ' ' + (room.inventory.herbs[id] ?? 0) + '/' + amount);
    line(ingredients.join(' · '), bodyY + 126);
  }
  if (room.can(choice)) full(bodyY + 140, 40, 'make', '开始做' + room.Dao.GOODS[choice].name);
  else full(bodyY + 140, 40, 'herb', '前往药圃');
}

function paintHerbBeds(ctx, images, Dao, beds, plots, primitives, selected = null, labels = false) {
  const { label, oval } = primitives;
  beds.forEach(([x0, y0, x1, y1], index) => {
    const plot = plots[index], stage = Dao.plotStage(plot);
    const w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2;
    if (stage === 'empty') {
      if (labels && selected) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffd896';
        ctx.beginPath();
        ctx.rect(x0, y0, w, h);
        ctx.stroke();
      }
      if (labels) label(ctx, selected ? '可种植' : '空地', x, y0 + h / 2, 9, '#f3e3c3', w);
      return;
    }
    if (plot.water) oval(ctx, x, y0 + h / 2 + 2, w * .92, h * .72, '#2a160c7a');
    const herb = Dao.HERBS[plot.herb];
    const seed = stage === 'seed' && !labels;
    const texture = stage === 'ready' ? herb.tex.slice(4) : seed ? 'h_seed' : 'h_young';
    const plant = images.get('assets/spr/' + texture + '.png');
    if (plant) {
      for (const [fy, scale, offset] of [[.47, .68, -.06], [.9, .78, .06]]) {
        for (let i = 0; i < 3; i++) {
          const xx = x0 + w * ((i + .5) / 3 + offset), y = y0 + h * fy;
          const plantScale = seed ? scale * .9 : scale;
          const pw = plant.width * plantScale, ph = plant.height * plantScale;
          oval(ctx, xx + 1.5, y - .5, pw * .85, Math.max(3, pw * .28), '#1a0e0661');
          ctx.drawImage(plant, xx - pw / 2, y + .5 - ph, pw, ph);
        }
      }
    }
    if (labels) {
      label(ctx, herb.name + ' · ' + (stage === 'ready' ? '可以收了' : plot.water ? '浇过水了' : '刚种下'),
        x, y0 + 6, 8, stage === 'ready' ? '#ffe2a0' : '#f3e3c3', w);
    }
  });
}

function paintDaoRoom(ctx, room, images, primitives) {
  const { oval } = primitives;
  if (room.id === 'herb') {
    paintHerbBeds(ctx, images, room.Dao, herbBeds, room.plots, primitives, room.selected, true);
    const basket = images.get('assets/spr/p_basket.png');
    if (basket) ctx.drawImage(basket, 128 - basket.width / 2, 600 - basket.height);
    return;
  }
  if (room.state === 'work' || room.state === 'retry') {
    if (room.tea && room.n) {
      oval(ctx, 160, 218, 10 * (1 + room.n * .25), 6 * (1 + room.n * .25), '#ffa040a5');
      for (let i = 0; i < room.n + 2; i++) oval(ctx, 147 + i * 3, 151 - (i * 23) % 41, 5, 5, '#f3ecdf76');
    } else if (!room.tea) {
      const cloth = images.get('assets/spr/p_sachet.png');
      if (cloth) ctx.drawImage(cloth, 220 - cloth.width * .75, 210 - cloth.height * .75, cloth.width * 1.5, cloth.height * 1.5);
      ctx.fillStyle = '#c94a3a';
      for (let i = 1; i <= room.n; i++) ctx.fillRect(room.workX + (i - 3.5) * 5, room.workY, 3, 1);
    }
  } else if (room.state === 'done') {
    const item = images.get('assets/spr/' + room.Dao.GOODS[room.selected].tex.slice(4) + '.png');
    if (item) {
      const t = Math.min(1, room.resultAge / 700), scale = .5 + t * 1.5;
      ctx.drawImage(item, room.workX - item.width * scale / 2, room.workY - 40 * t - item.height * scale / 2,
        item.width * scale, item.height * scale);
    }
  }
}

module.exports = { HerbRoom, DanRoom, herbFiles, daoLayout, paintHerbBeds, paintDaoRoom };
