// Render the messenger preview with the same kitten that appears in the invitation.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {Canvas, Path2D, createCanvas} = require('@napi-rs/canvas');
const dist = path.resolve(__dirname, '../../dist');
const render = {window:{}, Path2D, OffscreenCanvas:Canvas};
vm.runInNewContext(fs.readFileSync(path.join(dist,'cat.js'),'utf8'), render);
const canvas = createCanvas(1200,630), c = canvas.getContext('2d');
c.fillStyle = '#f8f1df'; c.fillRect(0,0,1200,630);
c.save();
c.beginPath(); c.roundRect(589,30,581,570,30); c.clip();
const night = c.createLinearGradient(0,30,0,440);
night.addColorStop(0,'#27364d'); night.addColorStop(1,'#778889');
c.fillStyle=night; c.fillRect(589,30,581,570);
c.fillStyle='#ffe4a2'; c.beginPath(); c.arc(1040,130,47,0,Math.PI*2); c.fill();
for(const [x,y,r] of [[650,109,2],[854,95,3],[710,160,2],[926,133,2],[1103,191,2],[788,198,2],[1013,82,2]]){
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
}
c.fillStyle='#b59273'; c.fillRect(589,478,581,160);
c.fillStyle='#efcf9f'; c.fillRect(589,478,581,6);
render.window.drawNurungji(c,885,361,473,'blink',.71);
c.restore();
c.textBaseline='middle';
const text=(s,x,y,size,tone,weight)=>{c.font=weight+' '+size+'px "Noto Sans CJK KR",sans-serif';c.fillStyle=tone;c.fillText(s,x,y,535);};
text('누룽지의 낮잠 편지',49,98,29,'#366c58','700');
text('누룽지 잠깐',46,254,78,'#343c33','800');
text('맡아줄래?',46,352,83,'#2c604c','800');
text('얘, 자는 척하는 것 같아.',50,504,34,'#716957','500');
fs.writeFileSync(path.join(dist,'art/guest-card.jpg'),canvas.toBuffer('image/jpeg',87));
