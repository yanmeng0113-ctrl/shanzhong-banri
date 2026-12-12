'use strict';

const { validLocation } = require('./journey.js');
const KEY = 'shanzhong-banri:wechat-core:109541f:v1';

function openStore(host, progress) {
  let saved = null;
  let protectedRead = false;
  let warning = '';
  try {
    const profile = progress?.profile();
    if (profile && !profile.ok) throw Error('Invalid progress');
    const raw = profile?.active ? (profile.data.last_pos && JSON.stringify({
      version: 1, location: profile.data.last_pos, muted: profile.data.mute === true
    })) : host.getStorageSync(KEY);
    if (raw !== '' && raw !== undefined && raw !== null) {
      const record = typeof raw === 'string' ? JSON.parse(raw) : null;
      if (!record || record.version !== 1 || !validLocation(record.location) || typeof record.muted !== 'boolean') {
        throw new Error('Invalid P0 record');
      }
      saved = record;
    }
  } catch (_) {
    protectedRead = true;
    warning = '测试存档无法读取，原记录已保留';
  }
  return {
    saved,
    get locked() { return protectedRead; },
    get warning() { return warning; },
    write(location, muted) {
      if (protectedRead) return false;
      try {
        const profile = progress?.profile();
        if (profile && !profile.ok) throw Error('Invalid progress');
        if (profile?.active) {
          if (!progress.setMany({ last_pos: location, mute: muted })) throw Error('Unable to write active profile');
        } else host.setStorageSync(KEY, JSON.stringify({ version: 1, location, muted }));
        warning = '';
        return true;
      } catch (_) {
        warning = '本次位置未保存，可继续游玩';
        return false;
      }
    }
  };
}

module.exports = { openStore, KEY };
