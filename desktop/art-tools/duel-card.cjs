// Render a language-independent sharing card with the in-game kitten and fireflies.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {Canvas, Path2D, createCanvas} = require('@napi-rs/canvas');
const dist = path.resolve(__dirname, '../../dist');
const game = {window: {}, Path2D, OffscreenCanvas: Canvas};
vm.runInNewContext(fs.readFileSync(path.join(dist, 'cat.js'), 'utf8'), game);
const canvas = createCanvas(1200, 630);
const ctx = canvas.getContext('2d');
const sky = ctx.createLinearGradient(0, 0, 1120, 680);
sky.addColorStop(0, '#172f41');
sky.addColorStop(.55, '#2a5058');
sky.addColorStop(1, '#946f61');
ctx.fillStyle = sky;
ctx.fillRect(0, 0, canvas.width, canvas.height);
function disk(x, y, radius, color) {
  ctx.beginPath();
  ctx.fillStyle = color;
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
function hill(tone, y1, y2, y3, y4) {
  ctx.beginPath();
  ctx.moveTo(0, y1);
  ctx.bezierCurveTo(360, y2, 820, y3, 1200, y4);
  ctx.lineTo(1200, 630);
  ctx.lineTo(0, 630);
  ctx.closePath();
  ctx.fillStyle = tone;
  ctx.fill();
}
disk(1045, 105, 42, '#eed7a7');
for (const [x,y,r] of [[130,94,2],[390,65,2],[530,141,2],[730,65,3],[150,245,2],[916,210,2],[1090,290,3],[1140,56,2],[87,303,1],[280,125,2]]) {
  disk(x,y,r,'#e1d3ac');
}
hill('#405e61', 380, 290, 506, 331);
hill('#345658', 488, 503, 300, 457);
hill('#213e44', 495, 402, 571, 497);
function firefly(x, y, size, focused) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size,size);
  const glow = ctx.createRadialGradient(0,0,0,0,0,88);
  glow.addColorStop(0,'rgba(255,215,93,.64)');
  glow.addColorStop(.34,'rgba(255,213,76,.21)');
  glow.addColorStop(1,'rgba(255,213,76,0)');
  disk(0,0,88,glow);
  if (focused) {
    ctx.strokeStyle = '#f7d67a';
    ctx.lineWidth = 3;
    ctx.setLineDash([5,10]);
    ctx.beginPath(); ctx.arc(0,0,47,0,2*Math.PI); ctx.stroke();
  }
  for (const flip of [-1,1]) {
    ctx.save(); ctx.scale(flip,1);
    ctx.fillStyle = '#c2e3d7';
    ctx.beginPath(); ctx.ellipse(8,-10,6,13,.85,0,2*Math.PI); ctx.fill();
    ctx.restore();
  }
  disk(0,2,9,'#ffe499'); disk(0,6,5,'#fff5ba');
  ctx.restore();
}
firefly(229,206,1.32,true);
firefly(389,322,.83,false);
firefly(480,227,.46,false);
firefly(101,386,.38,false);
firefly(1099,376,.64,false);
game.window.drawNurungji(ctx,785,388,480,'paw',.65);
fs.writeFileSync(path.join(dist,'art/duel-card.jpg'),canvas.toBuffer('image/jpeg',87));
