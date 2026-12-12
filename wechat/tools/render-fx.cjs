'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');

// Render the fixed web cues with their original frequencies, gains, timings and filters.
function renderEffects(source, cues) {
  const descriptions = cues.map(cue => typeof cue === 'string' ? { name: cue, method: cue } : cue);
  const voices = [];
  const port = {
    tone(frequency, length, options = {}) { voices.push({ frequency, length, ...options }); },
    noise(length, options = {}) { voices.push({ noise: true, length, ...options }); }
  };
  const names = [...new Set(descriptions.map(cue => cue.method))];
  const declarations = names.map(cue => {
    const line = source.split('\n').find(s => s.startsWith(' ' + cue + '('));
    assert(line && line.trimEnd().endsWith('},'), 'Cannot find web audio cue ' + cue);
    return line.trim();
  });
  const math = Object.create(Math);
  let entropy = 0x8a794ab5;
  math.random = () => {
    entropy ^= entropy << 13; entropy ^= entropy >>> 17; entropy ^= entropy << 5;
    return (entropy >>> 0) / 4294967296;
  };
  const methods = vm.runInNewContext('({' + declarations.join('\n') + '})', { A: port, master: {}, Math: math }, { timeout: 1000 });
  const result = new Map();
  for (const { name, method, args = [false], sampleRate = 16000 } of descriptions) {
    voices.length = 0;
    methods[method](...args);
    const length = Math.ceil(Math.max(...voices.map(v => (v.at || 0) + v.length + .05)) * sampleRate);
    const output = new Float64Array(length);
    for (const voice of voices) mix(output, voice, sampleRate);
    result.set(name, wave(output, sampleRate));
  }
  return result;
}

function mix(output, voice, rate) {
  const { frequency, at = 0, length, vol, to, attack = .005, noise = false } = voice;
  const offset = Math.round(at * rate);
  const count = Math.floor(length * rate);
  if (noise) {
    const omega = 2 * Math.PI * voice.f / rate;
    const cos = Math.cos(omega);
    const alpha = Math.sin(omega) / (2 * (voice.q || 1));
    const low = voice.type === 'lowpass';
    const high = voice.type === 'highpass';
    const b0 = low ? (1 - cos) / 2 : high ? (1 + cos) / 2 : alpha;
    const b1 = low ? 1 - cos : high ? -(1 + cos) : 0;
    const b2 = low || high ? b0 : -alpha;
    const a0 = 1 + alpha;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    let state = 0xb16b00b5;
    for (let i = 0; i < count; i++) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const x = ((state >>> 0) / 2147483648 - 1) * (1 - i / count);
      const filtered = (b0 * x + b1 * x1 + b2 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
      output[offset + i] += filtered * vol;
      x2 = x1; x1 = x; y2 = y1; y1 = filtered;
    }
    return;
  }
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const gain = t < attack ? vol * t / attack : vol * (.0001 / vol) ** ((t - attack) / (length - attack));
    const f = to ? frequency * (to / frequency) ** (t / length) : frequency;
    phase += f / rate;
    const sample = voice.type === 'triangle'
      ? 2 / Math.PI * Math.asin(Math.sin(2 * Math.PI * phase)) : Math.sin(2 * Math.PI * phase);
    output[offset + i] += sample * gain;
  }
}

function wave(samples, rate) {
  const output = Buffer.alloc(44 + 2 * samples.length);
  output.write('RIFF', 0); output.writeUInt32LE(output.length - 8, 4);
  output.write('WAVEfmt ', 8); output.writeUInt32LE(16, 16);
  output.writeUInt16LE(1, 20); output.writeUInt16LE(1, 22);
  output.writeUInt32LE(rate, 24); output.writeUInt32LE(rate * 2, 28);
  output.writeUInt16LE(2, 32); output.writeUInt16LE(16, 34);
  output.write('data', 36); output.writeUInt32LE(output.length - 44, 40);
  samples.forEach((sample, index) => {
    output.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), 44 + index * 2);
  });
  return output;
}

function renderZenBed(musicSource) {
  const line = musicSource.split('\n').find(row => row.startsWith(' zen:{'));
  assert(line, 'Missing Zen music settings');
  const settings = vm.runInNewContext('({' + line.trim() + '}).zen', {}, { timeout: 1000 });
  const rate = 8000;
  const duration = 20;
  const output = new Float64Array(duration * rate);
  const penta = [0, 2, 4, 7, 9];
  const noteFrequency = step => settings.base * 2 ** (Math.floor(step / 5) + penta[step % 5] / 12);
  const harmonics = [[.5, 1], [.5 * 1.003, .6], [.75, .5], [1, .25]];
  let state = 0x73d125a9, wind = 0, filtered = 0;
  const pi2 = Math.PI * 2;
  for (let i = 0; i < output.length; i++) {
    const time = i / rate;
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    wind = (wind + .02 * (((state >>> 0) / 2147483648) - 1)) / 1.02;
    filtered += .21 * (wind * 3 - filtered);
    const windGain = .035 + .04 * Math.sin(.07 * pi2 * time);
    const drone = harmonics.reduce((sum, [ratio, gain], index) => {
      const sine = Math.sin(pi2 * settings.base * ratio * time);
      return sum + gain * (index === 3 ? 2 / Math.PI * Math.asin(sine) : sine);
    }, 0);
    const breath = 1 + .45 * Math.sin(.04 * pi2 * time);
    output[i] = filtered * windGain + .8 * drone * settings.drone * breath;
  }
  for (const [step, when] of [[6, 1.5], [8, 12.5]]) {
    for (const [ratio, gain] of [[1, 1], [2.71, .35], [5.13, .12]]) {
      for (const detune of [1, 1.004]) {
        mix(output, { frequency: noteFrequency(step) * ratio * detune, length: 7, vol: .8 * settings.mel.vol * .85 * gain,
          attack: .05, at: when }, rate);
      }
    }
  }
  const fade = rate * .18;
  for (let i = 0; i < fade; i++) {
    output[i] *= i / fade;
    output[output.length - 1 - i] *= i / fade;
  }
  return wave(output, rate);
}

function renderDailyQin(audioSource) {
  const start = audioSource.indexOf(' qin(f,');
  const end = audioSource.indexOf(' stopAmbient()', start);
  assert(start >= 0 && end > start);
  const sampleRate = 16000;
  let samples;
  const node = () => ({ connect(other) { return other; }, start() {} });
  const ac = {
    sampleRate,
    currentTime: 0,
    createBuffer(channels, frames) {
      samples = new Float32Array(frames);
      return { getChannelData: () => samples };
    },
    createBufferSource: node,
    createBiquadFilter: () => ({ ...node(), frequency: {}, gain: {} }),
    createGain: () => ({ ...node(), gain: {} })
  };
  const math = Object.create(Math);
  let seed = 0x2f53bb4c;
  math.random = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  vm.runInNewContext('({' + audioSource.slice(start, end) + '}).qin(196,{vol:.16})',
    { ac, master: {}, muyuOnly: false, qinSources: new Set(), A: {}, Math: math }, { timeout: 1000 });
  assert(samples && samples.length === 41600);
  let damp = 0;
  const omega = 180 * 2 * Math.PI / sampleRate;
  const alpha = Math.sin(omega) / 2;
  const peak = Math.sqrt(10 ** (6 / 20));
  const cos = 2 * Math.cos(omega);
  const smooth = 1 - Math.exp(-2600 * 2 * Math.PI / sampleRate);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    damp += smooth * (samples[i] - damp);
    const body = ((1 + alpha * peak) * damp - cos * x1 + (1 - alpha * peak) * x2 +
      cos * y1 - (1 - alpha / peak) * y2) / (1 + alpha / peak);
    samples[i] = body * .16;
    x2 = x1; x1 = damp; y2 = y1; y1 = body;
  }
  return wave(samples, sampleRate);
}

module.exports = { renderEffects, renderZenBed, renderDailyQin };
