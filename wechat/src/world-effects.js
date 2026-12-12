'use strict';

const ginkgoCoversHero = require('./fixed/ginkgo-cover.js');
const createPixelCanvas = require('./pixel-canvas.js');

class WorldEffects {
  constructor(host, display) {
    this.host = host;
    this.display = display;
    this.leaves = [];
  }

  setScene(journey) {
    if (this.journey === journey && this.map === journey.map) return;
    this.journey = journey;
    this.map = journey.map;
    this.leaves = [];
    this.nextLeaf = 800;
    this.maskImage = null;
    this.mask = null;
  }

  advance(delta) {
    const fall = this.map.leafFall;
    if (!fall) return;
    this.nextLeaf -= delta;
    if (this.nextLeaf <= 0) {
      this.nextLeaf = fall.every * (.6 + Math.random() * .8);
      const x = fall.x + Math.random() * fall.w;
      const y = fall.y + Math.random() * fall.h * .5;
      const key = fall.keys[Math.floor(Math.random() * fall.keys.length)];
      this.leaves.push({ x, y, key, angle: Math.random() * 360, alpha: 1, scaleY: 1, time: 0,
        phase: Math.random() * 6.28, ground: y + fall.drop * (.7 + Math.random() * .6), depth: 8000 });
    }
    const seconds = delta / 1000;
    for (const leaf of this.leaves) {
      leaf.time += seconds;
      if (leaf.y < leaf.ground) {
        leaf.y += 20 * seconds;
        leaf.x += Math.sin(leaf.time * 2.1 + leaf.phase) * 18 * seconds;
        leaf.angle += Math.cos(leaf.time * 2.1 + leaf.phase) * 140 * seconds;
        leaf.scaleY = .5 + .5 * Math.abs(Math.cos(leaf.time * 2.7 + leaf.phase));
      } else {
        leaf.depth = 3;
        leaf.alpha -= seconds * .25;
      }
    }
    this.leaves = this.leaves.filter(leaf => leaf.alpha > 0);
  }

  underGinkgo(image, depth) {
    if (!image) return false;
    if (this.maskImage !== image) {
      this.maskImage = image;
      try {
        const { width, height } = image;
        const canvas = createPixelCanvas(this.host, this.display, width, height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        this.mask = ctx.getImageData(0, 0, width, height);
      } catch { this.mask = null; }
    }
    return ginkgoCoversHero(this.mask, this.journey.hero, depth);
  }
}

module.exports = WorldEffects;
