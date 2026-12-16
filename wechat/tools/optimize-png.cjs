'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const { constants, deflateSync, inflateSync } = require('node:zlib');

const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const minSavings = 1024;
const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let remainder = byte;
  for (let bit = 0; bit < 8; bit++) {
    remainder = (remainder >>> 1) ^ ((remainder & 1) ? 0xedb88320 : 0);
  }
  return remainder;
});

function crc32(bytes) {
  let remainder = 0xffffffff;
  for (const byte of bytes) {
    remainder = (remainder >>> 8) ^ crcTable[(remainder ^ byte) & 0xff];
  }
  return (remainder ^ 0xffffffff) >>> 0;
}

function optimizePng(bytes) {
  assert(bytes.subarray(0, signature.length).equals(signature), 'Invalid PNG signature');
  let offset = signature.length;
  let idatStart;
  let idatEnd;
  const idatParts = [];
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const dataStart = offset + 8;
    const end = dataStart + length + 4;
    const type = bytes.toString('ascii', offset + 4, dataStart);
    assert(length <= 0x7fffffff && end <= bytes.length, 'Invalid PNG chunk length');
    assert.equal(crc32(bytes.subarray(offset + 4, end - 4)), bytes.readUInt32BE(end - 4),
      'Invalid PNG chunk CRC for ' + type);
    if (offset === signature.length) {
      assert(type === 'IHDR' && length === 13, 'Invalid PNG header');
    }
    if (type === 'IDAT') {
      assert(idatEnd === undefined || offset === idatEnd, 'PNG IDAT chunks must be consecutive');
      idatStart ??= offset;
      idatEnd = end;
      idatParts.push(bytes.subarray(dataStart, end - 4));
    }
    offset = end;
    if (type === 'IEND') {
      assert(length === 0 && end === bytes.length, 'Invalid PNG end chunk');
      const original = Buffer.concat(idatParts);
      assert(original.length > 0, 'Missing PNG image data');
      const filteredPixels = inflateSync(original);
      let best = original;
      for (const strategy of [constants.Z_DEFAULT_STRATEGY, constants.Z_FILTERED]) {
        const candidate = deflateSync(filteredPixels, { level: 9, strategy });
        if (candidate.length < best.length) best = candidate;
      }
      if (idatEnd - idatStart - best.length - 12 < minSavings) return bytes;

      // Preserve the filtered scanlines and copy every byte outside the IDAT run.
      assert(inflateSync(best).equals(filteredPixels), 'PNG image data changed');
      const replacement = Buffer.alloc(best.length + 12);
      replacement.writeUInt32BE(best.length);
      replacement.write('IDAT', 4);
      best.copy(replacement, 8);
      replacement.writeUInt32BE(crc32(replacement.subarray(4, -4)), replacement.length - 4);
      return Buffer.concat([bytes.subarray(0, idatStart), replacement, bytes.subarray(idatEnd)]);
    }
  }
  throw new Error('Missing PNG end chunk');
}

module.exports = { optimizePng, crc32 };

if (require.main === module) {
  const files = process.argv.slice(2);
  assert(files.length > 0, 'Usage: node tools/optimize-png.cjs <file.png> [...]');
  for (const file of files) {
    const source = fs.readFileSync(file);
    const result = optimizePng(source);
    if (result === source) continue;
    const temporary = file + '.' + randomUUID() + '.tmp';
    try {
      fs.writeFileSync(temporary, result, { flag: 'wx', mode: fs.statSync(file).mode });
      fs.renameSync(temporary, file);
    } finally {
      fs.rmSync(temporary, { force: true });
    }
    process.stdout.write(`${source.length - result.length}\t${file}\n`);
  }
}
