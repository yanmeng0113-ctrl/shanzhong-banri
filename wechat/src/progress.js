'use strict';

const { KEY } = require('./save.js');

const PROGRESS_KEY = KEY + ':progress';
const missing = { ok: true, found: false, value: undefined };
const unreadable = { ok: false, found: false, value: undefined };

function dictionary(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Match the web rule modules' Store API. A failed read never creates a new save.
function openProgress(host) {
  function load() {
    try {
      const raw = host.getStorageSync(PROGRESS_KEY);
      if (raw === '' || raw === undefined) return { version: 1, data: {} };
      if (typeof raw !== 'string') return null;
      const json = JSON.parse(raw);
      return json && json.version === 1 && dictionary(json.data) &&
        (json.previous === undefined || dictionary(json.previous)) &&
        (json.active === undefined || json.active === true) ? json : null;
    } catch {
      return null;
    }
  }
  function write(record) {
    try {
      host.setStorageSync(PROGRESS_KEY, JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  }
  function read(key) {
    const record = load();
    if (!record) return unreadable;
    if (!Object.prototype.hasOwnProperty.call(record.data, key)) return missing;
    return { ok: true, found: true, value: record.data[key] };
  }
  function setMany(patch) {
    const record = load();
    if (!record) return false;
    return write({ ...record, data: { ...record.data, ...patch } });
  }
  function localDate(date = new Date()) {
    return new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10);
  }
  return {
    P: { get: () => null, has: () => false },
    localDate,
    shanghaiHour(date = new Date()) { return new Date(date.getTime() + 8 * 3600000).getUTCHours(); },
    read,
    get(key, fallback) {
      const result = read(key);
      return result.found ? result.value : fallback;
    },
    set(key, value) { return setMany({ [key]: value }); },
    setMany,
    profile() {
      const value = load();
      return value ? { ok: true, active: value.active === true, previous: value.previous, data: value.data } : { ok: false };
    },
    switchProfile(data, previous) {
      if (!load()) return false;
      return write({ version: 1, active: true, data, previous });
    },
    recordLogin() {
      const result = read('login_dates');
      if (!result.ok) return null;
      const dates = result.found ? result.value : [];
      if (!Array.isArray(dates) || dates.some(date => typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))) return null;
      const today = localDate();
      if (dates.includes(today)) return new Set(dates).size;
      const next = [...new Set([...dates, today])];
      return setMany({ login_dates: next }) ? next.length : null;
    }
  };
}

module.exports = { openProgress };
