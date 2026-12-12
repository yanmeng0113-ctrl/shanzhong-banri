'use strict';

const assert = require('node:assert/strict');

function section(source, start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
  assert(first >= 0 && last > first, 'Cannot locate fixed section ' + start);
  return source.slice(first, last);
}

function buildDaily({ getFixed, put, exported }) {
  const dailyFile = 'v2/texts/daily_lines.json';
  const lines = JSON.parse(getFixed(dailyFile));
  assert(lines.lines.length && lines.lines.every(line => Number.isInteger(line.ch) && line.text));
  put('fixed/daily-paper-data.js', exported(lines), dailyFile);
  const slips = getFixed('v2/js/slips.js').toString('utf8');
  const dao = getFixed('v2/js/dao.js').toString('utf8');
  const display = section(dao, "  Slips.ready('qian');", ' renderTab(){');
  const xiuFetch = "fetch('texts/xiu28.json').then(r=>r.json()).then(d=>D.xiu=d).catch(()=>{});";
  assert(dao.includes(xiuFetch));
  const dailyLoader = section(dao, ' loadDaily(){', ' qianIdx(date){');
  const prepared = dao.replace(xiuFetch, '').replace(dailyLoader, ' loadDaily(){return Promise.resolve(true);},\n');
  const rules = prepared.replace(display, [
    "  Sfx.qin(196,{vol:.16});",
    "  Tasks.hit('qian',{quiet:true});",
    "  return {record:rec};},",
    ''
  ].join('\n'));
  put('fixed/daily-rules.js', [
    "'use strict';",
    "const daily = require('./daily-paper-data.js');",
    'module.exports = function createDailyRules(Store, Tasks, Journal, play, Hut) {',
    'const window = {Tasks, Journal, Hut};',
    'const Game = {ui:{toast(){}}};',
    'const Sfx = {chime:()=>play("chime"),qin:()=>play("daily-qin")};',
    rules,
    'const Dao = window.Dao;',
    'Dao.daily = daily;',
    section(slips, 'const RANKS=', 'const versions='),
    'let answer;',
    'const Slips = {',
    section(slips, ' today(){', ' escape(s){'),
    section(slips, ' validRecord(v){', ' close(id){'),
    section(slips, ' rankOf(date,nick){', ' fillStamp(el,rank){'),
    section(slips, ' draw(){', ' show(rec,again){'),
    ' message(id,error){const failure={error};answer=failure;return failure;},',
    " waitForLines(){answer={error:'签文未能载入，请重试。'};return answer;},",
    ' show(record,again){answer={record,again};}',
    '};',
    'return {Dao, Slips,',
    '  makePaper(kind){',
    "    if (kind === 'qian') return Dao.showQian();",
    '    answer = null;',
    '    Slips.draw();',
    '    return {...answer,note:NOTE};',
    '  }',
    '};',
    '};'
  ].join('\n'));
}

module.exports = buildDaily;
