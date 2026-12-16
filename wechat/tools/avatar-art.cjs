'use strict';

const assert = require('node:assert/strict');
const { inflateSync, deflateSync } = require('node:zlib');
const { crc32 } = require('./optimize-png.cjs');
const signature = Buffer.from('89504e470d0a1a0a', 'hex');

function paeth(a, b, c) {
  const p = a + b - c, u = Math.abs(p - a), v = Math.abs(p - b), w = Math.abs(p - c);
  return u <= v && u <= w ? a : v <= w ? b : c;
}

// The checked-in actor atlases are non-interlaced 8-bit indexed/RGB PNGs;
// also accept RGBA so rebuilt assets can be read back without dependencies.
function decodeActorPng(png) {
  assert(png.subarray(0, 8).equals(signature));
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  const bpp = { 2: 3, 3: 1, 6: 4 }[png[25]];
  assert(width > 0 && height > 0 && width * height < 1e6 && bpp &&
    png[24] === 8 && !png[26] && !png[27] && !png[28], 'Unsupported actor PNG format');
  const parts = [];
  let palette, alpha, done = false;
  for (let i = 8; i + 12 <= png.length;) {
    const n = png.readUInt32BE(i), end = i + 12 + n, type = png.toString('ascii', i + 4, i + 8);
    assert(end <= png.length && crc32(png.subarray(i + 4, end - 4)) === png.readUInt32BE(end - 4),
      'Actor PNG chunk CRC ' + type);
    const payload = png.subarray(i + 8, end - 4);
    if (type === 'PLTE') palette = payload;
    if (type === 'tRNS') alpha = payload;
    if (type === 'IDAT') parts.push(payload);
    if (type === 'IEND') { assert(n === 0 && end === png.length); done = true; }
    i = end;
  }
  assert(done && parts.length > 0 && (bpp !== 1 || palette), 'Incomplete actor PNG');
  assert(bpp === 1 || !alpha, 'Expected indexed alpha or explicit RGBA');
  const row = width * bpp;
  const scan = inflateSync(Buffer.concat(parts), { maxOutputLength: (row + 1) * height });
  assert.equal(scan.length, (row + 1) * height);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, k = 0; y < height; y++) {
    const start = y * (row + 1) + 1;
    const filter = scan[start - 1];
    assert(filter <= 4, 'Unknown PNG row filter');
    for (let x = 0; x < row; x++) {
      const q = start + x, a = x >= bpp ? scan[q - bpp] : 0;
      const b = y ? scan[q - row - 1] : 0, c = y && x >= bpp ? scan[q - row - bpp - 1] : 0;
      const add = filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 :
        filter === 4 ? paeth(a, b, c) : 0;
      scan[q] = (scan[q] + add) & 255;
    }
    for (let x = 0; x < row; x += bpp, k += 4) {
      const n = scan[start + x];
      if (bpp === 1) {
        const p = n * 3;
        assert(p + 2 < palette.length, 'Actor palette index out of range');
        data.set([palette[p], palette[p + 1], palette[p + 2], alpha?.[n] ?? 255], k);
      } else data.set([n, scan[start + x + 1], scan[start + x + 2], bpp === 4 ? scan[start + x + 3] : 255], k);
    }
  }
  return { width, height, data };
}

function encodeActorPng({ width, height, data }) {
  const colors = new Map(), palette = [], alpha = [];
  const indexed = Buffer.alloc((width + 1) * height);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    const a = data[i + 3];
    const key = a ? (data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | a : 0;
    let n = colors.get(key);
    if (n === undefined) {
      n = colors.size;
      colors.set(key, n);
      palette.push(key >>> 24, (key >>> 16) & 255, (key >>> 8) & 255);
      alpha.push(a);
    }
    indexed[y * (width + 1) + x + 1] = n;
  }
  const usePalette = colors.size <= 256;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = usePalette ? 3 : 6;
  const chunk = (type, bytes) => {
    const out = Buffer.alloc(bytes.length + 12);
    out.writeUInt32BE(bytes.length);
    out.write(type, 4);
    bytes.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
    return out;
  };
  const chunks = [signature, chunk('IHDR', header)];
  let rows = indexed;
  if (usePalette) {
    chunks.push(chunk('PLTE', Buffer.from(palette)));
    if (alpha.some(a => a !== 255)) chunks.push(chunk('tRNS', Buffer.from(alpha)));
  } else {
    const stride = width * 4;
    rows = Buffer.alloc((stride + 1) * height);
    for (let y = 0; y < height; y++)
      rows.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  chunks.push(chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(chunks);
}

function bakeAvatars({ getFixed, put, art, layouts, looks, poseVisitor, bitFor }) {
  let frames = 0;
  for (const kind of Object.keys(art)) {
    const [original, maskFile] = art[kind];
    const { width: fw, height: fh, columns, rows } = layouts[kind];
    const maskSource = decodeActorPng(getFixed('v2/' + maskFile));
    const { width, height } = maskSource;
    assert.deepEqual([width, height], [fw * columns, fh * rows], kind + ' mask geometry');
    const combined = new Uint8ClampedArray(maskSource.data.length);
    for (let i = 3; i < combined.length; i += 4) combined[i] = 255;
    for (const id of ['original', ...looks.map(item => item.id)]) {
      const file = id === 'original' ? original : 'assets/looks/' + id + '_' + kind + '.png';
      const source = decodeActorPng(getFixed('v2/' + file));
      assert.deepEqual([source.width, source.height], [width, height], file + ' frame geometry');
      const before = source.data.slice(), mask = maskSource.data.slice(), bit = bitFor(id);
      poseVisitor(source, mask, id, kind);
      for (let frame = 0; frame < columns * rows; frame++) {
        const x0 = frame % columns * fw, y0 = Math.floor(frame / columns) * fh;
        let changed = 0;
        for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
          const i = (width * (y0 + y) + x0 + x) * 4, alpha = source.data[i + 3];
          const robe = mask[i] & bit, skin = mask[i + 1] & bit;
          assert(!(robe && skin) && (alpha !== 0 || !(robe || skin)), file + ' mask spill');
          if (y >= fh * .71) assert.equal(alpha, before[i + 3], file + ' anchor changed');
          if (alpha !== before[i + 3] || (alpha && (
            source.data[i] !== before[i] || source.data[i + 1] !== before[i + 1] ||
            source.data[i + 2] !== before[i + 2]))) changed++;
          combined[i] |= robe;
          combined[i + 1] |= skin;
        }
        assert(changed > 0, file + ' RC3 pose not applied at frame ' + frame);
        frames++;
      }
      put(file, encodeActorPng(source), 'v2/' + file);
    }
    put(maskFile, encodeActorPng({ width, height, data: combined }), 'v2/' + maskFile);
  }
  return frames;
}

module.exports = { bakeAvatars, decodeActorPng, encodeActorPng };
