'use strict';

const codec = require('./fixed/save-codec.js');
const fishTypes = require('./fixed/fish-data.js');
const { readFishBook } = require('./fishing.js');
const createTrail = require('./fixed/trail-rules.js');
const xiu = require('./fixed/star-data.js');

const tabs = { robe: '袍色', fish: '图鉴', task: '每日', dao: '道观', slip: '签文册', save: '存档' };
const trailNames = { mist: '雾团兽', frog: '岩背蛙', boss: '苔石巨兽' };

class Archive {
  constructor(host, store, snapshot, switchTo, keyboard, activities, tab, loadArt) {
    this.host = host;
    this.store = store;
    this.snapshot = snapshot;
    this.switchTo = switchTo;
    this.keyboard = keyboard;
    this.activities = activities;
    this.loadArt = loadArt;
    this.trail = createTrail(store);
    this.message = '';
    this.prepared = null;
    this.generated = '';
    this.request = 0;
    this.manualAvailable = false;
    this.manualCopyAvailable = false;
    this.refresh();
    this.show(tab);
  }

  refresh() {
    const profile = this.store.profile();
    this.canRestore = !!profile.previous;
    this.nick = this.store.get('nick', '');
  }

  dispose() {
    this.request++;
    this.prepared = null;
    this.generated = '';
  }

  show(tab) {
    if (!Object.hasOwn(tabs, tab)) return;
    this.tab = tab;
    this.detail = false;
    this.page = 0;
    this.message = '';
    this.prepared = null;
    this.generated = '';
    this.request++;
    this.readTab();
  }

  readTab() {
    const { Tasks, Sit, Journal, CopyBook } = this.activities.rules;
    const { Dao, Slips } = this.activities.daily;
    this.date = Tasks.today();
    if (this.tab === 'fish') {
      const book = readFishBook(this.store);
      this.fish = book && fishTypes.map(fish => {
        const stat = book[fish.id];
        const known = stat?.n > 0;
        const file = 'assets/fish/fish_' + fish.id + (known ? '' : '_sil') + '.png';
        this.loadArt(file);
        return { file, known, label: known ? fish.name + ' · ' + stat.n + ' 条 · 最大 ' + stat.max + ' cm' :
          fish.rare >= 3 ? '？？？ · 稀有' : '？？？ · 尚未遇见' };
      });
      const trail = this.trail.readBook();
      this.trailEntries = Object.entries(trailNames).map(([key, name]) => name + ' · ' + (trail[key]?.n || 0));
      this.trailWon = this.trail.readWin();
    } else if (this.tab === 'task') {
      this.daily = Tasks.dailyView();
      this.sit = Sit.summary();
      this.journal = Journal.snapshot();
      this.copies = CopyBook.snapshot();
    } else if (this.tab === 'dao') {
      const inv = Dao.readInventory();
      this.stock = inv && [
        ...Object.entries(Dao.HERBS).map(([key, item]) => ({ item, count: inv.herbs[key] ?? 0 })),
        ...Object.entries(Dao.GOODS).map(([key, item]) => ({ item, count: inv.goods[key] ?? 0 }))
      ];
      for (const entry of this.stock || []) this.loadArt('assets/spr/' + entry.item.tex.slice(4) + '.png');
      const today = this.store.get('qian', null);
      this.qian = Slips.validRecord(today) && today.date === this.date ? { ...today, rank: Slips.safeRank(today) } : null;
      this.stars = Dao.starState();
      this.constellations = xiu.groups.map(group => ({ ...group, lit: group.xiu.filter(id => this.stars.stars.includes(id)) }));
      const given = Dao.gifts();
      this.gifts = Object.entries(Dao.GIFT_NPC).flatMap(([npc, name]) =>
        Object.entries(Dao.GOODS).filter(([item]) => given[npc + ':' + item]).map(([, item]) => name + ' · ' + item.name));
    } else if (this.tab === 'slip') {
      const slips = Slips.bookState();
      this.slips = { ok: slips.ok, book: slips.book.slice().reverse().map(s => ({ ...s, rank: Slips.safeRank(s) })) };
    }
  }

  update() {
    if (this.date !== this.activities.rules.Tasks.today()) this.readTab();
  }

  previewText(raw, request) {
    if (request !== this.request) return;
    try {
      const data = codec.decode(raw);
      this.prepared = { data, type: 'import' };
      this.message = '可导入：「' + data.nick + '」 · ' + new Set(data.login_dates).size + ' 个登录日';
    } catch (error) {
      this.message = error.message;
    }
  }

  previewManual() {
    this.prepared = null;
    this.generated = '';
    const request = ++this.request;
    this.message = '手动粘贴会先预览，确认后才替换存档。';
    this.keyboard('', raw => this.previewText(raw, request), () => {
      if (request === this.request) this.message = '键盘未能打开，请重试。';
    }, 512001); // Preserve one extra character so the codec can reject an oversized input.
  }

  previewClipboard() {
    this.prepared = null;
    this.generated = '';
    const request = ++this.request;
    this.message = '正在读取剪贴板…';
    const fail = () => {
      if (request !== this.request) return;
      this.manualAvailable = true;
      this.message = '可重试读取，或手动粘贴存档串。';
    };
    try {
      this.host.getClipboardData({
        fail,
        success: result => this.previewText(result?.data || '', request)
      });
    } catch {
      fail();
    }
  }

  previewRestore() {
    const profile = this.store.profile();
    if (!profile.ok || !profile.previous) {
      this.message = '没有可恢复的上一份存档。';
      return;
    }
    this.request++;
    this.generated = '';
    this.prepared = { data: profile.previous, type: 'restore' };
    this.message = '恢复上一份：' + (profile.previous.nick || '原来的本机记录');
  }

  generate() {
    this.request++;
    this.generated = '';
    try {
      this.generated = codec.encode(this.snapshot());
      this.message = '已生成存档串。包含本机昵称及祈福记录，请妥善保存。';
    } catch (error) {
      this.message = error.message;
    }
  }

  copy() {
    if (!this.generated) return;
    const request = ++this.request;
    const copied = ok => {
      if (request !== this.request) return;
      this.manualCopyAvailable = !ok;
      this.message = ok ? '已复制。请勿公开分享存档串。' : '可重试复制，或手动全选并复制存档串。';
    };
    try {
      this.host.setClipboardData({
        data: this.generated,
        success: () => copied(true),
        fail: () => copied(false)
      });
    } catch {
      copied(false);
    }
  }

  copyManually() {
    if (!this.generated) return;
    const request = ++this.request;
    this.message = '存档串可在文本框内全选、复制。';
    this.keyboard(this.generated, () => {}, () => {
      if (request === this.request) this.message = '键盘未能打开，请重试。';
    }, this.generated.length);
  }

  name() {
    this.keyboard(this.nick, value => {
      const nick = value.trim();
      if (!nick || [...nick].length > 12) {
        this.message = '请输入 1–12 个字符的本机昵称。';
        return;
      }
      if (this.store.set('nick', nick)) {
        this.generated = '';
        this.refresh();
        this.message = '已保存本机昵称。';
      } else this.message = '昵称未能保存，原记录已保留。';
    }, () => { this.message = '键盘未能打开，请重试。'; }, 24);
  }

  act(action) {
    if (action.startsWith('tab:')) this.show(action.slice(4));
    else if (action === 'detail') {
      this.detail = !this.detail;
      this.page = 0;
    } else if (action === 'next') this.page++;
    else if (action === 'previous') this.page = Math.max(0, this.page - 1);
    else if (action === 'cancel') {
      this.request++;
      this.prepared = null;
      this.message = '';
    } else if (action === 'confirm' && this.prepared) {
      try {
        this.switchTo(this.prepared.data);
      } catch (error) {
        this.message = error.message;
      }
    } else if (action === 'preview') this.previewClipboard();
    else if (action === 'manual') this.previewManual();
    else if (action === 'restore') this.previewRestore();
    else if (action === 'export') this.generate();
    else if (action === 'copy') this.copy();
    else if (action === 'manual-copy') this.copyManually();
    else if (action === 'nick') this.name();
  }
}

module.exports = Archive;
module.exports.tabs = tabs;
