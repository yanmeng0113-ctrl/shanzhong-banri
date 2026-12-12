'use strict';

// Uniform overlap-add convolution. Each output channel uses the unmodified
// impulse from the web scene and the same normalization as ConvolverNode.
function fft(length) {
  const reverse = new Uint32Array(length);
  const cosine = new Float64Array(length / 2);
  const sine = new Float64Array(length / 2);
  for (let i = 1; i < length; i++) {
    reverse[i] = (reverse[i >> 1] >> 1) | ((i & 1) ? length / 2 : 0);
  }
  for (let i = 0; i < cosine.length; i++) {
    const angle = -2 * Math.PI * i / length;
    cosine[i] = Math.cos(angle);
    sine[i] = Math.sin(angle);
  }
  return function transform(real, imaginary, inverse = false) {
    for (let i = 0; i < length; i++) {
      const j = reverse[i];
      if (j <= i) continue;
      const r = real[i], q = imaginary[i];
      real[i] = real[j];
      imaginary[i] = imaginary[j];
      real[j] = r;
      imaginary[j] = q;
    }
    for (let group = 2; group <= length; group *= 2) {
      const half = group / 2, stride = length / group;
      for (let base = 0; base < length; base += group) {
        for (let i = 0; i < half; i++) {
          const a = base + i, b = a + half;
          const co = cosine[i * stride], si = sine[i * stride] * (inverse ? -1 : 1);
          const r = real[b] * co - imaginary[b] * si;
          const q = real[b] * si + imaginary[b] * co;
          real[b] = real[a] - r;
          imaginary[b] = imaginary[a] - q;
          real[a] += r;
          imaginary[a] += q;
        }
      }
    }
    if (inverse) for (let i = 0; i < length; i++) real[i] /= length;
  };
}

function partitionedConvolution(impulses, block) {
  const length = 2 * block;
  const transform = fft(length);
  const partitions = Math.ceil(Math.max(...impulses.map(channel => channel.length)) / block);
  const real = new Float64Array(length), imag = new Float64Array(length);
  const bins = block + 1;
  const newSpectrum = () => ({ real: new Float32Array(bins), imag: new Float32Array(bins) });
  const history = Array.from({ length: partitions }, newSpectrum);
  const filters = impulses.map(channel => Array.from({ length: partitions }, (_, i) => {
    real.fill(0);
    imag.fill(0);
    real.set(channel.subarray(i * block, (i + 1) * block));
    transform(real, imag);
    return { real: Float32Array.from(real.subarray(0, bins)), imag: Float32Array.from(imag.subarray(0, bins)) };
  }));
  const tail = impulses.map(() => new Float64Array(block));
  let position = 0;
  return (samples, output) => {
    real.fill(0);
    imag.fill(0);
    real.set(samples);
    transform(real, imag);
    history[position].real.set(real.subarray(0, bins));
    history[position].imag.set(imag.subarray(0, bins));
    for (let c = 0; c < filters.length; c++) {
      real.fill(0);
      imag.fill(0);
      for (let p = 0; p < partitions; p++) {
        const x = history[(position - p + partitions) % partitions];
        const h = filters[c][p];
        for (let k = 0; k < bins; k++) {
          real[k] += x.real[k] * h.real[k] - x.imag[k] * h.imag[k];
          imag[k] += x.real[k] * h.imag[k] + x.imag[k] * h.real[k];
        }
      }
      for (let k = 1; k < block; k++) {
        real[length - k] = real[k];
        imag[length - k] = -imag[k];
      }
      transform(real, imag, true);
      for (let i = 0; i < block; i++) {
        output[c][i] = real[i] + tail[c][i];
        tail[c][i] = real[block + i];
      }
    }
    position = (position + 1) % partitions;
  };
}

function createReverb(ac, impulse) {
  if (typeof ac.createConvolver === 'function') {
    const node = ac.createConvolver();
    node.buffer = impulse;
    return node;
  }
  if (typeof ac.createScriptProcessor !== 'function') throw Error('卷积混响接口不可用');
  const channels = [impulse.getChannelData(0), impulse.getChannelData(1)];
  const power = Math.sqrt(channels.reduce((sum, ch) => sum + ch.reduce((p, v) => p + v * v, 0), 0) /
    (channels[0].length * channels.length));
  const gain = .00125 / Math.max(.000125, power) * 44100 / ac.sampleRate;
  const block = 2048;
  const process = partitionedConvolution(channels.map(ch => ch.map(x => x * gain)), block);
  const node = ac.createScriptProcessor(block, 1, 2);
  node.onaudioprocess = event => {
    const { inputBuffer, outputBuffer } = event;
    process(inputBuffer.getChannelData(0), [outputBuffer.getChannelData(0), outputBuffer.getChannelData(1)]);
  };
  return node;
}

module.exports = { createReverb, partitionedConvolution };
