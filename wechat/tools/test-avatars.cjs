'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { decodeActorPng } = require('./avatar-art.cjs');
const root = path.join(__dirname, '..');
const build = path.join(root, 'build');
const v2 = path.join(root, '../v2');
const { art, frames } = require(path.join(build, 'fixed/avatar-layout.js'));
const { choices, bitFor } = require(path.join(build, 'fixed/look-rules.js'));
const image = (dir, file) => decodeActorPng(fs.readFileSync(path.join(dir, file)));

test('same-source Web RC3 player atlases: 155 real source and bundled frames, independent masks, no foot drift', () => {
  let count = 0;
  for (const id of ['original', ...choices.map(item => item.id)]) {
    for (const [kind, dims] of Object.entries(frames)) {
      const file = id === 'original' ? art[kind][0] : 'assets/looks/' + id + '_' + kind + '.png';
      const before = image(v2, file);
      const after = image(build, file);
      const mask = image(build, art[kind][1]);
      const { width: fw, height: fh, columns, rows } = dims;
      const bit = bitFor(id);
      for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
        let neck = 0, touched = 0, visible = 0;
        const fy = kind === 'walk' ? 67 + [0, -3, 0, -3, 0, 1][col] :
          kind === 'sit' ? 63 : col === 3 ? 105 : 94;
        for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
          const i = ((row * fh + y) * after.width + col * fw + x) * 4;
          const color = after.data, md = mask.data, old = before.data;
          const robe = md[i] & bit, skin = md[i + 1] & bit;
          assert(!(robe && skin), file + ' role mask overlap');
          if (!color[i + 3]) assert(!(robe || skin), file + ' phantom dye');
          else {
            visible++;
            // The original sitting shadow has a few translucent edge pixels. They must stay unchanged.
            if (x === 0 || y === 0 || x === fw - 1 || y === fh - 1)
              assert.equal(color[i + 3], old[i + 3], file + ' new edge pixel');
          }
          if (y >= fh * .71) {
            assert.equal(color[i + 3], old[i + 3], file + ' foot anchor changed');
            if (color[i + 3])
              for (let c = 0; c < 3; c++) assert.equal(color[i + c], old[i + c], file + ' lower body redrawn');
          }
          const changed = color[i + 3] !== old[i + 3] ||
            (color[i + 3] && (color[i] !== old[i] || color[i + 1] !== old[i + 1] || color[i + 2] !== old[i + 2]));
          if (changed) touched++;
          if (skin && Math.abs(x - fw / 2) <= 8 && y >= fy - 5 && y <= fy + 2) neck++;
        }
        // The long-haired visitor's back-facing neck is deliberately underneath their hair.
        const coveredByHair = id === 'f_long' && (kind === 'walk' && row === 3 || kind === 'sit' && col === 1);
        assert(visible > 2000 && touched > 10 && (coveredByHair || neck >= 10),
          [file, row, col, visible, touched, neck].join('/'));
        count++;
      }
    }
  }
  assert.equal(count, 155);
});

test('official-tool placeholder and package manifest bind the same archived outputs to the Web pose sources', () => {
  const meta = require(path.join(root, 'build-manifest.json'));
  const config = require(path.join(build, 'project.config.json'));
  assert.equal(config.appid, 'touristappid');
  assert.equal(config.compileType, 'game');
  assert.equal(meta.avatars.frames, 155);
  assert.equal(meta.avatars.poseSource, 'v2/js/look.js');
  const sha = b => crypto.createHash('sha256').update(b).digest('hex');
  for (const { path: file, sha256, size } of meta.h5Inputs) {
    const b = fs.readFileSync(path.join(root, '..', file));
    assert.equal(b.length, size, file);
    assert.equal(sha(b), sha256, file);
  }
  for (const { path: file, sha256, bytes } of meta.files) {
    const b = fs.readFileSync(path.join(build, file));
    assert.equal(b.length, bytes, file);
    assert.equal(sha(b), sha256, file);
  }
  assert(meta.packages[0].bytes <= meta.packageBudget.mainRawBytes);
  assert(meta.total.bytes <= meta.packageBudget.totalRawBytes);
});
