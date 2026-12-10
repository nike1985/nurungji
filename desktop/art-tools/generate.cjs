// Rebuild from the repository root:
// npm ci --prefix desktop/art-tools && npm --prefix desktop/art-tools run generate
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { Canvas, Path2D, createCanvas } = require('@napi-rs/canvas');

const artwork = path.resolve(__dirname, '../../dist/cat.js');
const sandbox = { window: {}, Path2D, OffscreenCanvas: Canvas };
vm.runInNewContext(fs.readFileSync(artwork, 'utf8'), sandbox, { filename: artwork });
const { drawNurungjiCycle, drawNurungjiFace } = sandbox.window;

const cell = 160;
const moods = ['idle', 'blink', 'happy', 'paw', 'stretch', 'shoulders', 'alert', 'sleepy', 'loaf'];
const iconSizes = [16, 24, 32, 48, 64, 128, 256];
const output = path.resolve(__dirname, '../Art');

function renderTile(size, paint) {
  const sampleSize = Math.max(320, size * 2);
  const source = createCanvas(sampleSize, sampleSize);
  const brush = source.getContext('2d');
  brush.scale(sampleSize / cell, sampleSize / cell);
  paint(brush);

  const tile = createCanvas(size, size);
  const context = tile.getContext('2d');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, size, size);
  return tile;
}

function checkTile(tile, label) {
  const size = tile.width;
  const rgba = tile.getContext('2d').getImageData(0, 0, size, size).data;
  let visible = false;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (rgba[(y * size + x) * 4 + 3] === 0) continue;
      visible = true;
      if (x === 0 || y === 0 || x === size - 1 || y === size - 1) {
        throw new Error(`Artwork touches the edge of ${label} at (${x}, ${y})`);
      }
    }
  }
  if (!visible) throw new Error(`Empty artwork in ${label}`);
}

function spriteSheet() {
  const atlas = createCanvas(8 * cell, moods.length * cell);
  const context = atlas.getContext('2d');
  for (const [row, mood] of moods.entries()) {
    for (let column = 0; column < 8; column++) {
      const tile = renderTile(cell, brush => drawNurungjiCycle(brush, 80, 84, 164, mood, column / 8));
      checkTile(tile, `${mood} frame ${column + 1}`);
      context.drawImage(tile, column * cell, row * cell);
    }
  }
  return atlas.toBuffer('image/png');
}

// System.Drawing reads these as bottom-up BGRA DIBs with one-bit AND masks.
// Use the same representation at every size, including the 256px entry.
function dib(tile) {
  const size = tile.width;
  const rgba = tile.getContext('2d').getImageData(0, 0, size, size).data;
  const xorBytes = size * size * 4;
  const maskStride = Math.ceil(size / 32) * 4;
  const image = Buffer.alloc(40 + xorBytes + maskStride * size);
  image.writeUInt32LE(40, 0);
  image.writeInt32LE(size, 4);
  image.writeInt32LE(size * 2, 8);
  image.writeUInt16LE(1, 12);
  image.writeUInt16LE(32, 14);
  image.writeUInt32LE(xorBytes, 20);
  for (let y = 0; y < size; y++) {
    const bottomUp = size - 1 - y;
    for (let x = 0; x < size; x++) {
      const src = (y * size + x) * 4;
      const dst = 40 + (bottomUp * size + x) * 4;
      image[dst] = rgba[src + 2];
      image[dst + 1] = rgba[src + 1];
      image[dst + 2] = rgba[src];
      image[dst + 3] = rgba[src + 3];
      if (rgba[src + 3] === 0) {
        image[40 + xorBytes + bottomUp * maskStride + (x >> 3)] |= 0x80 >> (x % 8);
      }
    }
  }
  return image;
}

function windowsIcon() {
  const directory = Buffer.alloc(6 + 16 * iconSizes.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(iconSizes.length, 4);
  const chunks = [directory];
  let offset = directory.length;
  for (const [i, size] of iconSizes.entries()) {
    const tile = renderTile(size, brush => drawNurungjiFace(brush, 80, 80, 151));
    const data = dib(tile);
    const entry = 6 + i * 16;
    directory[entry] = directory[entry + 1] = size === 256 ? 0 : size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(data.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    chunks.push(data);
    offset += data.length;
  }
  return Buffer.concat(chunks);
}

const atlas = spriteSheet();
const icon = windowsIcon();
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'kitten.png'), atlas);
fs.writeFileSync(path.join(output, 'kitten.ico'), icon);
console.log(`Rendered ${moods.length * 8} sprite frames and ${iconSizes.length} Windows icon sizes.`);
