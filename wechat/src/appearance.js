'use strict';

const rules = require('./fixed/look-rules.js');
const createPixelCanvas = require('./pixel-canvas.js');
const art = {
  walk: ['assets/hero_sheet.png', 'assets/hero_robe_mask.png'],
  sit: ['assets/hero_sit.png', 'assets/hero_sit_mask.png'],
  exercise: ['assets/hero_lian.png', 'assets/hero_lian_mask.png']
};

class Appearance {
  constructor(host, store, display) {
    this.host = host;
    this.store = store;
    this.display = display;
    this.cache = new Map();
    this.reload();
  }

  reload() {
    this.look = rules.readLook(this.store);
    this.tier = rules.TIERS[0];
    this.nick = this.store.get('nick', '');
    this.cache.clear();
    this.colorError = false;
  }

  setDays(days, visit = false) {
    this.days = days || 0;
    const id = this.store.get('robe', 'cream');
    const unlocked = rules.TIERS.filter(t => t.days <= this.days);
    this.tier = unlocked.find(t => t.id === id) || rules.TIERS[0];
    if (!visit) return '';
    const seen = this.store.get('robe_seen', ['cream']);
    if (!Array.isArray(seen)) return '';
    const pending = unlocked.filter(t => !seen.includes(t.id));
    if (pending.length && this.store.setMany({ robe_seen: [...seen, ...pending.map(t => t.id)], robe: pending.at(-1).id })) {
      this.tier = pending.at(-1);
      return '累计登录 ' + this.days + ' 天 · 已换上「' + this.tier.name + '」';
    }
    return '';
  }

  changeRobe(id) {
    const tier = rules.TIERS.find(item => item.id === id && item.days <= this.days);
    if (!tier || !this.store.set('robe', tier.id)) return false;
    this.tier = tier;
    this.cache.clear();
    this.colorError = false;
    return true;
  }

  files(kind, look = this.look || rules.original, tier = this.tier) {
    const [fallback, mask] = art[kind];
    const src = look.id === 'original' ? fallback : 'assets/looks/' + look.id + '_' + kind + '.png';
    return look.skin !== 'light' || tier.hex ? [src, mask] : [src];
  }

  actor(get, kind, look = this.look || rules.original, tier = this.tier) {
    const [file, maskFile] = this.files(kind, look, tier);
    const image = get(file);
    const mask = maskFile && get(maskFile);
    if (!image || !mask) return image;
    const key = [kind, look.id, look.skin, tier.id].join(':');
    if (this.cache.has(key)) return this.cache.get(key);
    let result = image;
    try {
      const data = createPixelCanvas(this.host, this.display, image.width, image.height);
      const ctx = data.getContext('2d');
      ctx.drawImage(mask, 0, 0);
      const alpha = ctx.getImageData(0, 0, image.width, image.height).data;
      ctx.clearRect(0, 0, image.width, image.height);
      ctx.drawImage(image, 0, 0);
      const pixels = rules.tintSkin(ctx.getImageData(0, 0, image.width, image.height), alpha, look.skin);
      if (tier.hex) {
        const d = pixels.data;
        for (let i = 0; i < d.length; i += 4) {
          if (alpha[i + 3]) d.set(rules.mapColor([d[i], d[i + 1], d[i + 2]], tier), i);
        }
      }
      ctx.putImageData(pixels, 0, 0);
      result = data;
    } catch {
      this.colorError = true;
    }
    this.cache.set(key, result);
    return result;
  }

  save(nick, look) {
    if (!this.store.setMany({ nick, look })) return false;
    this.nick = nick;
    this.look = look;
    this.cache.clear();
    this.colorError = false;
    return true;
  }
}

module.exports = { Appearance, ...rules };
