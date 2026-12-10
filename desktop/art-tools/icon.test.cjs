'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

test('all seven Windows icon sizes have BGRA pixels and a padded transparency mask', () => {
  const icon = fs.readFileSync(path.resolve(__dirname, '../Art/kitten.ico'));
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  assert.equal(icon.readUInt16LE(0), 0);
  assert.equal(icon.readUInt16LE(2), 1);
  assert.equal(icon.readUInt16LE(4), sizes.length);
  let offset = 6 + sizes.length * 16;
  for (const [index, size] of sizes.entries()) {
    const entry = 6 + index * 16;
    const stride = Math.ceil(size / 32) * 4;
    const mask = offset + 40 + size * size * 4;
    const end = mask + size * stride;
    assert.equal(icon[entry], size % 256);
    assert.equal(icon[entry + 1], size % 256);
    assert.equal(icon[entry + 2], 0);
    assert.equal(icon.readUInt16LE(entry + 4), 1);
    assert.equal(icon.readUInt16LE(entry + 6), 32);
    assert.equal(icon.readUInt32LE(entry + 8), end - offset);
    assert.equal(icon.readUInt32LE(entry + 12), offset);
    assert.equal(icon.readUInt32LE(offset), 40, 'Each entry must start with a DIB header');
    assert.equal(icon.readInt32LE(offset + 4), size);
    assert.equal(icon.readInt32LE(offset + 8), size * 2);
    assert.equal(icon.readUInt16LE(offset + 12), 1);
    assert.equal(icon.readUInt16LE(offset + 14), 32);
    assert.equal(icon.readUInt32LE(offset + 16), 0);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const alpha = icon[offset + 40 + (y * size + x) * 4 + 3];
        const and = icon[mask + y * stride + (x >> 3)] & (0x80 >> (x % 8));
        assert.equal(Boolean(and), alpha === 0);
      }
    }
    offset = end;
  }
  assert.equal(icon.length, offset);
});
