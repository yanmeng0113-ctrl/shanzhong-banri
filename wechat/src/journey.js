'use strict';

const { maps } = require('./fixed/maps.js');
const WorldPath = require('./fixed/path.js');
const characters = require('./fixed/npc-data.js');
const SPEED = 72;
const FACES = ['up', 'down', 'left', 'right'];
const nav = Object.fromEntries(Object.entries(maps).map(([id, map]) => [
  id, {
    w: map.w, h: map.h,
    blocks: [...map.blocks, ...(map.npcs || []).map(n => [n.x - 7, n.y - 6.5, 14, 7])]
  }
]));

function activityId(hot) {
  return hot.game || (hot.npc ? 'npc' : hot.wild ? 'wild' : hot.slips ? 'slip' : hot.qian ? 'qian' : null);
}

function distanceTo(point, rect) {
  return Math.hypot(
    Math.max(rect.x - point.x, 0, point.x - rect.x - rect.w),
    Math.max(rect.y - point.y, 0, point.y - rect.y - rect.h)
  );
}

function centerDistance(point, rect) {
  return Math.hypot(point.x - rect.x - rect.w / 2, point.y - rect.y - rect.h / 2);
}

function fits(map, x, y) {
  // H5: origin (.5, 45/48), frame 48x48, body size 14x8, offset (17, 37).
  if (x < 7 || x > map.w - 7 || y < 8 || y > map.h) return false;
  return !map.blocks.some(([bx, by, bw, bh]) =>
    x + 7 > bx && x - 7 < bx + bw && y > by && y - 8 < by + bh);
}

function clearFootSegment(map, start, end) {
  if (!fits(map, end.x, end.y)) return false;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return !map.blocks.some(([x, y, width, height]) => {
    let enter = 0;
    let exit = 1;
    for (const [origin, delta, low, high] of [
      [start.x, dx, x - 7, x + width + 7],
      [start.y, dy, y, y + height + 8]
    ]) {
      if (delta === 0) {
        if (origin <= low || origin >= high) return false;
      } else {
        const a = (low - origin) / delta;
        const b = (high - origin) / delta;
        enter = Math.max(enter, Math.min(a, b));
        exit = Math.min(exit, Math.max(a, b));
        if (enter >= exit) return false;
      }
    }
    return enter < exit;
  });
}

function validLocation(p) {
  return !!p && (typeof p.map === 'string' && Object.prototype.hasOwnProperty.call(nav, p.map)) && FACES.includes(p.face) &&
    Number.isFinite(p.x) && Number.isFinite(p.y) && fits(nav[p.map], p.x, p.y);
}

class Journey {
  constructor(saved, activities = {}) {
    this.activities = activities;
    this.arrive(saved ? saved.map : 'foot', saved || maps.foot.spawn, !saved);
  }

  arrive(map, spawn, recover) {
    this.mapId = map;
    this.map = maps[map];
    this.nav = nav[map];
    this.hotspots = [...this.map.hotspots, ...(this.map.npcs || []).map(n => ({
      id: 'npc_' + n.id, npc: n.id, x: n.x - 22, y: n.y - 14, w: 44, h: 30,
      label: characters[n.id].cat ? '摸摸' + characters[n.id].name : '和' + characters[n.id].name + '说话'
    }))];
    this.portals = this.map.hotspots.filter(hot => hot.to);
    const start = recover && !WorldPath.isFree(this.nav, spawn.x, spawn.y)
      ? WorldPath.find(this.nav, spawn, spawn).start
      : spawn;
    this.hero = { x: start.x, y: start.y, face: spawn.face };
    this.blocked = new Set(this.portals.filter(p => distanceTo(this.hero, p) <= 18).map(p => p.id));
    this.stop();
  }

  position() {
    return { map: this.mapId, ...this.hero };
  }

  stop() {
    this.route = null;
    this.selectedHot = null;
    this.moving = false;
  }

  navigate(point) {
    const hot = this.hotspots.filter(p => p.npc
      ? Math.abs(point.x - p.x - p.w / 2) < 21 && point.y > p.y - 42 && point.y < p.y + p.h + 4
      : distanceTo(point, p) === 0)
      .sort((a, b) => centerDistance(point, a) - centerDistance(point, b))[0];
    this.plan(point, hot, false, !!(hot?.game || hot?.npc));
  }

  navigateHot(hot, guided = true) { this.plan(hot, hot, guided, !guided); }

  plan(point, hot, guided, activate) {
    this.selectedHot = null;
    const rect = hot && (hot.approach || hot);
    const goal = rect ? { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 } : point;
    const result = WorldPath.find(this.nav, this.hero, goal, { rect, reach: hot ? (hot.to ? 6 : hot.npc ? 8 : 20) : 0 });
    const last = result.points[result.points.length - 1];
    if (!hot && !result.reached && last && Math.hypot(last.x - goal.x, last.y - goal.y) <= 12 &&
        clearFootSegment(this.nav, last, goal)) {
      result.points.push(goal);
      result.reached = true;
    }
    this.route = { ...result, next: 0, hot, stalled: 0, guided, activate };
  }

  move(dx, dy) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));
    const h = this.hero;
    const oldX = h.x;
    const oldY = h.y;
    for (let i = 0; i < steps; i += 1) {
      const x = Math.min(this.nav.w - 7, Math.max(7, h.x + dx / steps));
      const y = Math.min(this.nav.h, Math.max(8, h.y + dy / steps));
      if (fits(this.nav, x, h.y)) h.x = x;
      if (fits(this.nav, h.x, y)) h.y = y;
    }
    return Math.hypot(h.x - oldX, h.y - oldY);
  }

  steer(x, y, distance) {
    const h = this.hero;
    h.face = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
    return this.move(x * distance, y * distance);
  }

  walkRoute(ms) {
    const route = this.route;
    let budget = SPEED * ms / 1000;
    let moved = 0;
    while (budget > 0 && route.next < route.points.length) {
      const point = route.points[route.next];
      const x = point.x - this.hero.x;
      const y = point.y - this.hero.y;
      const distance = Math.hypot(x, y);
      if (distance < 0.01) {
        route.next += 1;
        continue;
      }
      const step = Math.min(budget, distance);
      const covered = this.steer(x / distance, y / distance, step);
      moved += covered;
      budget -= step;
      if (covered < step - 0.01) break;
    }
    this.moving = moved > 0;
    route.stalled = moved > 0.01 ? 0 : route.stalled + ms;
    const complete = route.next === route.points.length && route.reached;
    if (complete || route.stalled >= 1000 || route.next === route.points.length) {
      this.route = null;
      if (!complete) return '那里过不去';
      if (route.guided || route.activate) this.reachedHot = route.hot;
      if (route.hot && !route.hot.to) {
        if (route.hot.info || this.activities[activityId(route.hot)]) {
          this.selectedHot = route.hot;
          return '';
        }
        return route.hot.label + ' · 待接入';
      }
    }
    return '';
  }

  advance(ms, thrust, deferPortal = false) {
    this.moving = false;
    this.reachedHot = null;
    const guided = !!this.route?.guided;
    const strength = Math.hypot(thrust.x, thrust.y);
    let note = '';
    if (strength > 0.15) {
      this.route = null;
      this.selectedHot = null;
      this.moving = this.steer(thrust.x, thrust.y, SPEED * ms / 1000) > 0;
    } else if (this.route) {
      note = this.walkRoute(ms);
    }
    for (const portal of this.portals) {
      if (distanceTo(this.hero, portal) > 18) this.blocked.delete(portal.id);
    }
    const targetPortal = this.route && this.route.hot && this.route.hot.to ? this.route.hot.id : null;
    const entrance = guided && this.reachedHot?.to && distanceTo(this.hero, this.reachedHot) <= 18
      ? this.reachedHot
      : this.portals.filter(p => (!guided || p.id === targetPortal) && !this.blocked.has(p.id) &&
          (!targetPortal || p.id === targetPortal) && distanceTo(this.hero, p) <= 8)
        .sort((a, b) => distanceTo(this.hero, a) - distanceTo(this.hero, b))[0];
    if (!entrance) return { note, transition: false, reachedHot: this.reachedHot };
    if (!deferPortal) this.arrive(entrance.to, entrance.spawn, true);
    return { note: '', transition: true, portal: entrance };
  }

  nearbyActivity() {
    const selected = this.selectedHot;
    if (selected && distanceTo(this.hero, selected.approach || selected) <= 20) return selected;
    let best = Infinity;
    let nearest = null;
    for (const hot of this.hotspots) {
      if (!hot.info && !this.activities[activityId(hot)]) continue;
      const distance = centerDistance(this.hero, hot);
      const radius = Math.max(42, (hot.w + hot.h) / 2 + 18);
      if (distance < best && (distance < radius || distanceTo(this.hero, hot.approach || hot) <= 8)) {
        nearest = hot;
        best = distance;
      }
    }
    return nearest;
  }

  nearbyPortal() {
    const near = this.portals
      .filter(p => distanceTo(this.hero, p) < 80)
      .sort((a, b) => distanceTo(this.hero, a) - distanceTo(this.hero, b))[0];
    if (!near) return '';
    const name = maps[near.to].name;
    return this.blocked.has(near.id) ? '离开入口后再靠近 · ' + name : '靠近进入 · ' + name;
  }
}

module.exports = { Journey, validLocation, fits, distanceTo, activityId };
