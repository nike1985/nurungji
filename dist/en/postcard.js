/* Offline PNG score postcard. Shares the game's original cat illustration. */
(() => {
  'use strict';
  const KR = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR","Noto Sans KR",sans-serif';
  const font = (size, weight = 600) => `${weight} ${size}px ${KR}`;
  const gold = '#edbc75', mint = '#a6d9bf', cream = '#fff0cd';

  function roundBox(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function spark(c, x, y, r, color) {
    c.beginPath(); c.moveTo(x, y - r);
    c.quadraticCurveTo(x + r * .1, y - r * .08, x + r * .75, y);
    c.quadraticCurveTo(x + r * .08, y + r * .08, x, y + r);
    c.quadraticCurveTo(x - r * .1, y + r * .08, x - r * .75, y);
    c.quadraticCurveTo(x - r * .08, y - r * .08, x, y - r);
    c.fillStyle = color; c.fill();
  }
  function titleLines(c, value) {
    const str = String(value || '').trim().replace(/\s+/gu, ' ') || 'Nurungji’s Midnight Snack';
    c.font = font(69, 800);
    if (c.measureText(str).width <= 916) return [str];
    c.font = font(57, 800);
    const glyphs = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter('en').segment(str), s => s.segment) : Array.from(str);
    const lines = [];
    let offset = 0;
    while (lines.length < 2 && offset < glyphs.length) {
      let end = offset, lastSpace = -1;
      while (end < glyphs.length && c.measureText(glyphs.slice(offset, end + 1).join('')).width <= 916) {
        if (glyphs[end] === ' ') lastSpace = end;
        end++;
      }
      if (lines.length === 0 && end < glyphs.length && lastSpace > offset + 3) end = lastSpace;
      end = Math.max(end, offset + 1);
      let line = glyphs.slice(offset, end).join('').trim();
      if (lines.length === 1 && end < glyphs.length) {
        while (end > offset && c.measureText(line + '…').width > 916) {
          line = glyphs.slice(offset, --end).join('').trimEnd();
        }
        line += '…';
      }
      lines.push(line); offset = end;
      while (glyphs[offset] === ' ') offset++;
    }
    return lines;
  }
  function draw(c, {title, score, won, mode}) {
    const rhythm = mode === 'rhythm', success = won === true;
    const type = rhythm ? 'Rhythm' : 'Stealth';
    const quip = rhythm
      ? (success ? 'Encore! My tail’s still dancing.' : 'Was that last beat your stomach?')
      : (success ? 'I played asleep. I get the first bite.' : 'Sneaking snacks? Drop the chopsticks.');
    const value = Number.isFinite(Number(score)) ? Math.round(Number(score)) : 0;
    const bg = c.createLinearGradient(0, 0, 1080, 1080);
    bg.addColorStop(0,'#121832'); bg.addColorStop(.58,'#23364e'); bg.addColorStop(1,'#335b61');
    c.fillStyle = bg; c.fillRect(0,0,1080,1080);

    const glow = c.createRadialGradient(278,496,15,278,496,489);
    glow.addColorStop(0,'rgba(115,173,148,.29)'); glow.addColorStop(1,'rgba(115,173,148,0)');
    c.fillStyle=glow; c.fillRect(0,0,1080,900);
    c.save(); roundBox(c,39,39,1002,1002,34); c.clip();
    const stars = [[76,335,6],[119,411,3],[95,519,11],[95,673,5],[244,331,8],
      [261,472,5],[310,382,3],[203,582,4],[227,639,10],[153,719,4],[323,547,2],
      [818,388,8],[893,429,16],[938,387,4],[984,481,7],[877,556,6],[827,625,4],
      [979,663,12],[906,697,6],[811,714,4],[107,251,3],[961,245,4],[308,278,3]];
    stars.forEach(([x,y,r], i)=>spark(c,x,y,r,i%3===0?gold:'#c2ddcd'));
    c.fillStyle='#f1c77e';
    c.beginPath(); c.moveTo(217,353);
    c.bezierCurveTo(170,371,178,428,221,439);
    c.bezierCurveTo(154,454,125,363,194,351);
    c.quadraticCurveTo(205,349,217,353); c.fill();
    // Silhouettes of the tiled rooftops outside the midnight kitchen.
    for(let i=0;i<13;i++) {
      const x=i*95-75, y=752-Math.sin(i*1.8)*22;
      c.fillStyle=i%2?'#26364b':'#293e4e'; c.fillRect(x,y,99,75);
      c.beginPath(); c.moveTo(x-13,y+3); c.quadraticCurveTo(x+12,y+2,x+48,y-29);
      c.quadraticCurveTo(x+85,y+1,x+111,y+3); c.lineTo(x+103,y+9); c.lineTo(x-6,y+9); c.closePath(); c.fill();
      if(i%3!==0){c.fillStyle='#c09963';c.fillRect(x+24,y+20,6,11);c.fillRect(x+32,y+20,6,11);}
    }
    const counter=c.createLinearGradient(0,784,0,861);
    counter.addColorStop(0,'#ce9570'); counter.addColorStop(.12,'#b47a5d'); counter.addColorStop(1,'#87584c');
    c.fillStyle=counter; c.fillRect(0,794,1080,70);
    c.strokeStyle='#d4ab7f'; c.lineWidth=2;
    for(const y of [803,829,850]){c.beginPath();c.moveTo(0,y);c.bezierCurveTo(235,y-9,420,y+6,725,y-2);c.quadraticCurveTo(858,y-8,1080,y);c.stroke();}
    window.drawNurungji(c,518,586,608,success?'happy':rhythm?'alert':'caught',1.2);

    c.fillStyle='#f6e2b6'; c.fillRect(39,852,1002,190);
    c.fillStyle='#e6c590'; c.fillRect(38,852,1004,7);
    c.restore();
    c.strokeStyle='#d3aa70'; c.lineWidth=2.6; roundBox(c,22,22,1036,1036,44); c.stroke();
    c.strokeStyle='rgba(172,210,183,.7)'; c.lineWidth=1.3; roundBox(c,37,37,1006,1006,36); c.stroke();

    c.textBaseline='middle'; c.textAlign='left';
    spark(c,82,83,13,mint); c.font=font(25,600); c.fillStyle=mint; c.fillText('One-Line Game Jam',105,81,250);
    c.textAlign='right'; c.fillStyle=gold; c.font=font(25,600); c.fillText(type,993,81);
    c.textAlign='center'; c.fillStyle=cream;
    const lines=titleLines(c,title);
    c.font=font(lines.length===1?69:57,800);
    lines.forEach((line,i)=>c.fillText(line,540,lines.length===1?161:141+i*63,916));

    // A short reply from the cat, with a tail pointing toward the folded ear.
    c.font=font(37,700);
    const bw=Math.min(900,Math.ceil(c.measureText(quip).width)+100),bx=(1080-bw)/2+28;
    const by=lines.length===1?260:271, bh=88;
    c.fillStyle='rgba(9,19,34,.35)'; roundBox(c,bx+2,by+7,bw,bh,36);c.fill();
    c.fillStyle='#ffedd2';
    c.beginPath();c.moveTo(bx+bw*.62,by+bh-3);c.quadraticCurveTo(bx+bw*.60,by+bh+15,bx+bw*.55,by+bh+32);
    c.quadraticCurveTo(bx+bw*.57,by+bh+11,bx+bw*.565,by+bh-3);c.fill();
    roundBox(c,bx,by,bw,bh,36);c.fill();
    c.fillStyle='#49372e';c.fillText(quip,bx+bw/2,by+bh/2-1,bw-68);

    c.textAlign='left';c.fillStyle='#296052'; c.font=font(28,600); c.fillText('Nurungji’s midnight score card',91,907);
    c.fillStyle='#2c372e'; c.font=font(47,800);
    c.fillText(success?'Ramen’s ready!':rhythm?'The lid-beat challenge':'Caught in the kitchen!',89,974,546);
    const displayed = value.toLocaleString('en');
    const unit='pts';
    c.fillStyle='#244f46'; c.textAlign='right'; c.font=font(42,700); c.fillText(unit,990,970);
    const numberRight=990-c.measureText(unit).width-14;
    c.font=font(101,800); c.fillText(displayed,numberRight,952,294);
    return {type,value};
  }

  window.saveNurungjiCard = async function saveNurungjiCard(result = {}) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1080;
    const context=canvas.getContext('2d');
    if(!context) throw new Error('This browser couldn’t draw the score card.');
    const {type,value}=draw(context,result);
    const blob = await new Promise((resolve,reject)=>canvas.toBlob(
      image=>image?resolve(image):reject(new Error('Couldn’t create the PNG score card.')), 'image/png'));
    const name='Nurungji-'+type.replace(/ /g,'')+'-'+value+'pts.png';
    const file=typeof File==='function'?new File([blob],name,{type:'image/png'}):blob;
    const url=URL.createObjectURL(file), link=document.createElement('a');
    link.href=url;link.download=name;link.hidden=true;document.body.appendChild(link);
    try { link.click(); } finally { link.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000); }
    return file;
  };
})();
