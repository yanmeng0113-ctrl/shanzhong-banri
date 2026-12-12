'use strict';

const characters = require('./fixed/npc-data.js');

class Dialogue {
  constructor(id, store, rules, Dao, play) {
    this.id = 'npc';
    this.person = characters[id];
    this.rules = rules;
    this.play = play;
    this.i = 0;
    this.elapsed = 0;
    this.shown = 0;
    this.readyAt = null;
    const good = Dao.giftFor(id);
    const gift = good && Dao.give(id, good);
    if (gift?.ok) {
      this.lines = ['（你把一份' + Dao.GOODS[good].name + '递给' + this.person.name + '）', ...gift.lines];
      this.gift = '赠礼图鉴 +1 · ' + this.person.name + '收下了' + Dao.GOODS[good].name;
    } else {
      this.notice = gift?.reason;
      const key = 'talk_' + id, raw = store.get(key, 0);
      const index = Number.isSafeInteger(raw) && raw >= 0 ? raw : 0;
      if (Number.isSafeInteger(index + 1)) store.set(key, index + 1);
      this.lines = this.person.talks[index % this.person.talks.length];
    }
    this.line = [...this.lines[0]];
  }

  begin() {
    if (this.person.cat) this.play(Math.random() < .5 ? 'meow' : 'purr');
  }

  doneTyping() {
    this.shown = this.line.length;
    this.readyAt = this.elapsed + 250;
  }

  act(id) {
    if (id !== 'next' || this.finished) return;
    if (this.readyAt === null) this.doneTyping();
    else if (this.elapsed >= this.readyAt) {
      this.i++;
      if (this.i < this.lines.length) {
        this.started = this.elapsed;
        this.shown = 0;
        this.line = [...this.lines[this.i]];
        this.readyAt = null;
      } else {
        this.finished = true;
        this.rules.Tasks.hit(this.person.task);
      }
    }
  }

  update(delta) {
    this.elapsed += delta;
    if (this.readyAt !== null) return;
    const count = Math.floor((this.elapsed - (this.started || 0)) / 45);
    if (count > this.shown && count % 2 === 0) this.play('type');
    if (count >= this.line.length) this.doneTyping();
    else this.shown = count;
  }
}

module.exports = { Dialogue, characters };
