/* Nurungji, the kitchen lookout. Original Canvas 2D artwork. */
(() => {
  'use strict';

  const ink = '#643c32';
  const paths = new Map();
  const path = d => {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d);
  };
  function paint(c, d, fill, edge, width = 2.4) {
    const p = path(d);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(p); }
  }
  function ellipse(c, x, y, rx, ry, fill, tilt = 0) {
    c.beginPath(); c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
  }
  function gradient(c, x, y, xx, yy, stops) {
    const g = c.createLinearGradient(x, y, xx, yy);
    stops.forEach(([offset, color]) => g.addColorStop(offset, color));
    return g;
  }
  function clipped(c, d, draw) {
    c.save(); c.clip(path(d)); draw(); c.restore();
  }
  function rng(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  // Tapered, dry-brush marks follow the direction of the coat. The seed keeps
  // them fixed to the fur as the face and ears move.
  function fur(c, box, count, seed, kind = 'face') {
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      const x = box[0] + r() * box[2], y = box[1] + r() * box[3];
      let dx, dy;
      if (kind === 'face') {
        dx = (x + 2) / 110 * (2.4 + r() * 4); dy = 1.6 + r() * 4;
      } else if (kind === 'tail') {
        dx = 1.2 + r() * 5; dy = -1 - r() * 3;
      } else {
        dx = (r() - 0.55) * 5 - 1.4; dy = 2.5 + r() * 3.5;
      }
      c.fillStyle = i % 3 ? 'rgba(255,239,199,.19)' : 'rgba(91,44,30,.13)';
      c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + dx * .6, y + dy * .42, x + dx, y + dy);
      c.quadraticCurveTo(x + dx * .43 - .8, y + dy * .58 + .2, x, y);
      c.fill();
    }
  }
  // Cache the painted layers only. Eye shapes and poses stay vector animated.
  function layer(bounds, draw) {
    let tile;
    return c => {
      if (!tile) {
        const ratio = 2, w = Math.ceil(bounds[2] * ratio), h = Math.ceil(bounds[3] * ratio);
        if (typeof OffscreenCanvas !== 'undefined') tile = new OffscreenCanvas(w, h);
        else if (typeof document !== 'undefined') {
          tile = document.createElement('canvas'); tile.width = w; tile.height = h;
        }
        if (tile) {
          const a = tile.getContext('2d');
          a.scale(ratio, ratio); a.translate(-bounds[0], -bounds[1]);
          a.lineCap = a.lineJoin = 'round'; draw(a);
        }
      }
      if (tile) c.drawImage(tile, ...bounds);
      else draw(c);
    };
  }

  const tailShape = 'M 53 101 C 77 62 96 40 131 44 C 166 47 190 73 190 97 C 191 117 180 131 152 136 C 137 139 123 136 113 129 C 96 125 79 130 64 122 Q 49 117 53 101 Z';
  const tail = layer([47, 40, 149, 102], c => {
    paint(c, tailShape, gradient(c, 90, 52, 139, 137, [[0,'#9d532e'],[.38,'#e8994b'],[.75,'#e8b376'],[1,'#a86645']]), ink, 3.4);
    clipped(c, tailShape, () => {
      paint(c, 'M 110 35 Q 140 57 147 83 L 144 78 Q 153 102 140 121 L 146 119 Q 128 139 117 142 L 91 142 Q 116 116 110 93 Q 111 76 81 62 Z', '#884929');
      paint(c, 'M 142 39 Q 171 69 170 93 L 167 88 Q 170 109 156 120 L 162 118 Q 155 128 149 132 Q 188 128 199 107 L 196 51 Z', '#683a2c');
      paint(c, 'M 188 81 Q 191 100 179 112 Q 169 122 159 122 L 162 119 Q 141 128 131 121 Q 122 142 150 144 L 192 134 Z', '#f6d5a0');
      fur(c,[52,39,145,104],380,133,'tail');
    });
  });

  const bodyShape = 'M -142 118 C -151 89 -146 53 -120 30 L -126 30 Q -106 8 -73 4 C -32 -9 45 -12 86 10 Q 118 17 133 43 L 127 42 Q 148 66 144 104 L 147 99 Q 147 139 118 142 Q 72 149 5 145 C -56 145 -107 150 -131 136 Q -141 131 -142 118 Z';
  const body = layer([-153,-14,307,169], c => {
    paint(c, bodyShape, gradient(c,-73,9,34,150,[[0,'#fff1c7'],[.55,'#f7d59b'],[.85,'#eebe83'],[1,'#c78d63']]),ink,3.5);
    clipped(c,bodyShape,()=>{
      paint(c,'M -162 26 Q -113 4 -81 12 Q -94 37 -107 48 L -102 46 Q -120 66 -143 78 L -136 77 L -156 97 Z', '#b7612e');
      paint(c,'M -155 63 Q -118 46 -91 47 Q -119 55 -139 84 L -134 79 Q -143 93 -158 99 Z','#df8542');
      paint(c,'M 63 1 Q 113 4 146 43 L 159 85 Q 124 62 109 65 L 114 69 Q 84 57 77 40 L 81 44 Q 71 25 63 1 Z','#633a2e');
      paint(c,'M 104 68 Q 122 62 148 77 L 150 108 Q 131 87 111 84 L 116 88 L 96 83 Z','#c8783b');
      fur(c,[-149,-12,302,161],650,292,'paw');
    });
    paint(c,'M -116 131 Q -101 141 -82 140 M 85 141 Q 106 142 119 134',null,'#b67c50',1.7);
  });

  const neck = layer([-132,31,289,112], c => {
    paint(c,'M 87 52 C 105 32 126 28 148 36 Q 144 57 120 65 Q 133 66 146 88 Q 122 90 103 71 L 97 66 Z',
      gradient(c,99,37,135,87,[[0,'#568f83'],[.6,'#27685f'],[1,'#1d4a49']]),'#33483e',2.8);
    paint(c,'M 105 59 Q 122 47 139 42 M 111 66 Q 128 71 138 82',null,'#8eac86',1.6);
    const d='M -121 42 Q -58 68 -7 68 Q 66 67 107 44 L 117 57 Q 98 74 67 82 Q 36 95 3 130 Q -4 136 -11 127 L -38 102 Q -72 86 -106 66 L -124 53 Z';
    paint(c,d,gradient(c,-43,49,5,130,[[0,'#4a8174'],[.4,'#3e927f'],[.78,'#246e65'],[1,'#1d4a47']]),'#364c41',2.8);
    clipped(c,d,()=>{
      paint(c,'M -114 49 Q -29 87 9 79 Q 54 79 101 57 Q 69 82 17 88 Q -5 90 -37 78 Q -89 68 -114 49 Z','#244f4b');
      paint(c,'M -93 63 Q -74 69 -47 83 M -1 116 Q 24 90 49 83 M 43 93 Q 68 77 83 74',null,'#689782',2.1);
      const r=rng(646);
      for(let i=0;i<88;i++) {
        const x=r()*243-126,y=r()*92+44;
        ellipse(c,x,y,1.7,.65,'rgba(203,195,126,.48)',-.5);
      }
    });
    paint(c,'M 102 53 Q 111 47 117 57 Q 120 67 110 72 Q 98 70 99 63 Z','#3d6c60','#355047',1.7);
  });
  function charm(c,swing) {
    c.save(); c.translate(-5,83); c.rotate(swing);
    paint(c,'M 0 5 C -1 -1 1 -5 3 -5 C 6 -5 5 0 3 4',null,'#754a29',3.6);
    paint(c,'M 0 4 Q -1 -2 3 -4',null,'#f2b552',2.1);
    paint(c,'M 2 3 C 7 1 10 6 8 14 C 7 20 1 28 -3 27 C -9 25 -8 17 -5 11 Q -2 4 2 3 Z','#ffe3ab','#8a663f',1.8);
    paint(c,'M 2 6 Q 5 4 5 8 Q 5 12 3 14 M -3 16 Q -5 21 -4 23',null,'#fff5d7',1.8);
    c.restore();
  }

  const armShape='M -44 5 C -36 -10 -14 -20 4 -17 C 25 -15 41 0 43 18 C 47 33 38 44 23 48 Q 6 53 -8 48 Q -22 51 -34 45 C -44 39 -50 26 -44 5 Z';
  const foot = layer([-52,-22,104,76], c=>{
    paint(c,armShape,gradient(c,-18,-20,15,51,[[0,'#ebb578'],[.27,'#f5cd94'],[.63,'#f9dcaa'],[1,'#dfab79']]),'#79513a',2.5);
    clipped(c,armShape,()=>{
      paint(c,'M -47 -7 Q -26 -15 -7 -13 Q -21 -8 -30 2 L -27 1 Q -39 11 -48 14 Z','#c7824b');
      paint(c,'M -47 9 Q -36 1 -22 0 Q -33 5 -39 14 L -45 18 Z','#e6a36a');
      fur(c,[-48,-20,93,76],165,178,'paw');
    });
    paint(c,'M 9 47 Q 12 38 9 33 M 25 46 Q 30 38 26 32',null,'#b98256',1.8);
    paint(c,'M 4 45 L 6 40 M 21 44 L 22 40',null,'#fae3bc',1.8);
  });

  const leftEar = layer([-105,-163,82,108], c=>{
    const d='M -102 -64 C -104 -92 -98 -135 -83 -155 Q -79 -162 -73 -155 C -56 -141 -40 -111 -27 -84 L -37 -69 Z';
    paint(c,d,gradient(c,-104,-130,-46,-82,[[0,'#eac498'],[.27,'#9d5b3d'],[.68,'#653a2b'],[1,'#4e352a']]),ink,3.4);
    paint(c,'M -95 -78 Q -98 -119 -82 -146 Q -79 -149 -75 -142 Q -58 -119 -46 -89 Q -79 -91 -95 -78 Z',gradient(c,-82,-144,-77,-80,[[0,'#d78070'],[.62,'#efa48c'],[1,'#eab492']]),null);
    paint(c,'M -97 -80 Q -92 -98 -81 -107 L -85 -95 Q -78 -105 -66 -107 L -76 -94 Q -63 -99 -57 -96 L -70 -80 Z','#f6c19c');
    paint(c,'M -98 -99 Q -94 -135 -81 -151 M -76 -152 L -61 -133',null,'#f7d5ac',1.8);
    clipped(c,d,()=>fur(c,[-104,-157,77,94],120,997,'paw'));
  });
  const rightEar = layer([51,-141,103,91], c=>{
    const d='M 55 -87 C 65 -113 83 -135 100 -132 Q 123 -128 144 -105 Q 151 -100 148 -92 L 132 -77 L 126 -53 Z';
    paint(c,d,gradient(c,66,-116,133,-69,[[0,'#65402f'],[.46,'#915137'],[1,'#553529']]),ink,3.4);
    paint(c,'M 72 -99 Q 84 -120 99 -123 Q 117 -111 135 -98 L 124 -68 Q 103 -87 72 -99 Z','#db9476');
    paint(c,'M 67 -96 Q 78 -106 89 -107 L 83 -102 Q 96 -109 104 -104 L 98 -101 Q 110 -103 120 -93 L 113 -89 Z','#f3bd96');
    paint(c,'M 92 -127 Q 103 -135 120 -122 Q 140 -109 149 -101 Q 152 -98 145 -95 Q 133 -94 124 -87 Q 117 -83 111 -89 Q 104 -96 101 -110 Q 97 -121 92 -127 Z',gradient(c,110,-128,124,-86,[[0,'#edaa60'],[.58,'#dea052'],[1,'#c57b3d']]),'#75442e',2.6);
    paint(c,'M 99 -126 Q 116 -128 133 -111 M 118 -88 Q 129 -95 142 -96',null,'#f3bd74',1.8);
    clipped(c,d,()=>fur(c,[51,-136,102,86],124,894,'paw'));
  });

  const faceShape='M -137 -28 Q -140 -40 -131 -54 L -137 -50 Q -126 -65 -107 -77 C -93 -89 -66 -103 -41 -105 L -45 -109 L -22 -106 L -14 -111 L -2 -108 Q 16 -115 38 -108 L 30 -111 Q 56 -111 79 -101 Q 103 -93 119 -75 Q 131 -65 138 -47 L 135 -51 Q 146 -42 147 -30 L 144 -33 Q 153 -17 148 3 L 151 0 Q 150 18 142 31 L 146 27 Q 139 48 117 59 Q 90 83 46 87 Q 3 94 -39 87 Q -83 83 -106 63 Q -135 49 -142 27 L -137 30 Q -149 14 -148 -4 L -144 1 Q -148 -17 -137 -28 Z';
  const face = layer([-153,-118,312,217], c=>{
    paint(c,faceShape,gradient(c,-41,-108,18,84,[[0,'#f8dda9'],[.32,'#ffedc8'],[.64,'#ffe7bc'],[.88,'#f6d39f'],[1,'#e3b180']]),ink,3.2);
    clipped(c,faceShape,()=>{
      paint(c,'M -164 -113 L -4 -118 Q -18 -105 -21 -85 L -19 -91 Q -25 -64 -17 -39 Q -14 -28 -9 -22 Q -15 -9 -37 -6 Q -52 -1 -65 7 L -61 2 Q -79 10 -95 23 L -91 17 L -111 27 L -103 19 Q -117 22 -132 19 L -124 15 L -145 19 L -151 6 Z',gradient(c,-86,-106,-47,18,[[0,'#efab70'],[.53,'#e89053'],[.88,'#e8a067'],[1,'#fac394']]),null);
      paint(c,'M -144 -65 Q -123 -67 -109 -66 Q -123 -60 -135 -48 L -126 -52 L -142 -37 Z M -147 -27 Q -129 -39 -111 -34 Q -122 -31 -134 -20 L -129 -22 L -146 -12 Z M -122 -3 Q -104 -15 -87 -13 L -97 -8 L -89 -9 L -113 2 Z','#c77736');
      paint(c,'M -69 -109 Q -66 -96 -74 -87 L -70 -89 L -81 -81 Q -73 -98 -80 -106 Z M -49 -109 Q -48 -94 -55 -86 L -50 -88 L -60 -77 Q -56 -95 -61 -105 Z','#c77b39');
      paint(c,'M 28 -120 L 88 -122 L 156 -89 L 157 29 Q 139 46 118 50 L 125 44 Q 106 48 84 40 L 90 42 Q 60 39 41 28 Q 17 18 9 5 Q -3 -10 -5 -36 Q -6 -66 8 -88 Q 16 -104 28 -120 Z',gradient(c,0,-94,115,51,[[0,'#815446'],[.32,'#694339'],[.76,'#765044'],[1,'#a36e53']]),null);
      paint(c,'M 148 -52 L 153 -26 Q 138 -41 118 -44 L 124 -44 Q 107 -50 93 -49 Q 120 -61 148 -52 Z M 153 -11 L 154 8 Q 133 -4 116 -5 L 121 -8 Q 107 -12 98 -10 Q 121 -20 153 -11 Z', '#603e36');
      paint(c,'M 7 -116 Q -13 -80 -11 -59 Q -14 -77 1 -108 Z M -104 44 Q -99 54 -81 62 L -88 61 Q -70 74 -54 75 Q -77 80 -107 61 Z','#f6ce9b');
      fur(c,[-151,-113,303,201],1200,211);
    });
    paint(c,'M -140 -47 L -131 -54 M -144 -16 Q -144 -27 -139 -34 M -141 18 Q -139 29 -131 36 M 37 79 Q 60 80 83 70',null,'#f9dbad',2);
  });

  const TAU = Math.PI * 2;
  const seconds = {idle:3.6, blink:1.45, happy:1.3, paw:1.55, stretch:3.1,
    shoulders:1.9, alert:2.75, sleepy:4.4, caught:1.05, loaf:5.6};

  function bump(phase, at, radius) {
    const distance = Math.abs(((phase - at + 1.5) % 1) - .5);
    const value = Math.max(0, 1 - distance / radius);
    return value * value * (3 - 2 * value);
  }

  // The oval irises are clipped by the lids, so the eyes actually close over
  // the same highlights instead of swapping to a separate pose.
  function eye(c, side, state) {
    const {mood, blink, gaze, wave} = state;
    const surprise = mood === 'caught', awake = mood === 'alert';
    const sleepy = mood === 'sleepy' || mood === 'shoulders';
    const smiling = mood === 'happy' || mood === 'stretch';
    const scale = 1 - blink;
    c.save(); c.translate(side * 57, -14);
    if (mood === 'loaf') {
      const opening = scale * (2.8 + wave * .65);
      c.beginPath(); c.moveTo(-28, -1);
      c.bezierCurveTo(-15, 8, 9, 11, 28, -2);
      c.bezierCurveTo(13, 11 + opening, -13, 10 + opening, -28, -1);
      c.fillStyle = side > 0 ? '#edc798' : '#b98252'; c.fill();
      c.beginPath(); c.moveTo(-28, -1);
      c.bezierCurveTo(-15, 8, 9, 11, 28, -2);
      c.strokeStyle = side > 0 ? '#e0b38d' : '#f6c69a'; c.lineWidth = 7; c.stroke();
      c.strokeStyle = '#53382f'; c.lineWidth = 4.7; c.stroke();
      c.restore(); return;
    }
    if (smiling || scale < .055) {
      c.beginPath(); c.moveTo(-29, 4);
      c.bezierCurveTo(-13, smiling ? -15 : 14, 11, smiling ? -15 : 13, 29, 2);
      c.strokeStyle = side > 0 ? '#edc196' : '#ffdfb5'; c.lineWidth = 7.8; c.stroke();
      c.strokeStyle = '#54372f'; c.lineWidth = 5.4; c.stroke();
      c.restore(); return;
    }
    const high = (sleepy ? 6 : surprise ? 35 : awake ? 35 : 25) * scale;
    const low = (sleepy ? 16 : surprise ? 35 : awake ? 33 : 31) * scale;
    const rx = sleepy ? 33 : 35, slant = sleepy ? side * 2.0 : -side * 1.5;
    const outline = new Path2D();
    outline.moveTo(-rx, slant);
    outline.bezierCurveTo(-rx,-high*.77,-rx*.52,-high,0,-high);
    outline.bezierCurveTo(rx*.57,-high,rx,-high*.7,rx,-slant);
    outline.bezierCurveTo(rx,low*.72,rx*.53,low,0,low);
    outline.bezierCurveTo(-rx*.55,low,-rx,low*.66,-rx,slant); outline.closePath();
    c.fillStyle=gradient(c,0,-high,0,low,[[0,'#e9ccac'],[.5,'#fff3d7'],[1,'#ffe4b8']]);
    c.fill(outline);
    c.save(); c.clip(outline);
    const ix=gaze-side*2.1, iy=sleepy?0:surprise?-.8:1.2;
    ellipse(c,ix,iy,29.7,31.5,'#503932');
    ellipse(c,ix,iy,27.7,29.8,gradient(c,0,-22,1,31,[
      [0,'#413837'],[.44,'#675044'],[.76,'#ba8859'],[1,'#ffd38a']
    ]));
    const pupil=surprise?21.6:awake?21:19.8;
    ellipse(c,ix,iy-1,pupil,pupil,'#352f31');
    c.beginPath(); c.ellipse(ix,iy+2,23,23,0,.15*Math.PI,.8*Math.PI);
    c.strokeStyle='#f5cc8b'; c.lineWidth=2.4; c.stroke();
    for(const [dx,dy,r] of [[-19,13,1.7],[14,19,1.6],[18,15,1]]) {
      ellipse(c,ix+dx,iy+dy,r,r,'#ffe0a0');
    }
    const glintY = sleepy ? -3 : -13 + wave*.6;
    ellipse(c,ix-8.2,iy+glintY,8.8,8.2,'#fffaf0',-.28);
    ellipse(c,ix+8.3,iy+5,3.7,4.1,'#ffe8bf',.3);
    c.restore();
    c.strokeStyle='#513830';c.lineWidth=sleepy?3.3:3;c.stroke(outline);
    c.beginPath();c.moveTo(-rx,slant);
    c.bezierCurveTo(-rx,-high*.77,-rx*.52,-high,0,-high);
    c.bezierCurveTo(rx*.57,-high,rx,-high*.7,rx,-slant);
    c.strokeStyle='#54382f';c.lineWidth=sleepy?5.1:4.4;c.stroke();
    c.restore();
  }

  const cheeks=layer([-118,8,235,52],c=>{
    for(const side of [-1,1]){
      c.save(); c.translate(side*91,29); c.scale(1,.51);
      const glow=c.createRadialGradient(0,0,1,0,0,26);
      glow.addColorStop(0,'rgba(250,151,145,.89)');glow.addColorStop(.6,'rgba(246,152,143,.61)');glow.addColorStop(1,'rgba(247,157,143,0)');
      ellipse(c,0,0,26,26,glow);
      c.restore();
      c.strokeStyle=side<0?'#de947c':'#e6a184';c.lineWidth=1.6;
      for(let i=0;i<3;i++){
        const x=side*91+i*5-6;
        c.beginPath();c.moveTo(x,28);c.lineTo(x-2.1,33);c.stroke();
      }
    }
    ellipse(c,-14,37,17,12,'rgba(255,241,206,.91)',-.14);
    ellipse(c,14,37,17,12,'rgba(255,241,206,.91)',.14);
  });
  function expression(c,state,icon=false) {
    const {mood, wave}=state;
    eye(c,-1,state); eye(c,1,state);
    c.save(); c.translate(0,mood==='caught'?-9:mood==='alert'?-6:0);
    paint(c,'M -80 -57 Q -69 -66 -57 -62 Q -53 -60 -53 -58 Q -65 -61 -78 -55 Z','#b07752');
    paint(c,'M 44 -61 Q 57 -71 72 -62 Q 75 -58 72 -59 Q 59 -64 47 -58 Z','#533932');
    c.restore();
    cheeks(c);
    paint(c,'M -10 25 Q -5 22 0 24 Q 6 22 11 25 Q 13 27 9 30 L 3 35 Q 0 38 -3 35 L -10 29 Q -13 27 -10 25 Z',
      gradient(c,0,23,1,35,[[0,'#faaa99'],[.62,'#df897e'],[1,'#c87568']]),'#a66955',1.4);
    paint(c,'M -7 26 Q -4 24 -2 25',null,'#ffddc4',1.7);
    paint(c,'M 0 36 L 0 40',null,'#845345',2.0);
    if(mood==='caught' || mood==='stretch') {
      const r=mood==='stretch'?8.6:6.0;
      ellipse(c,0,44+r*.4,r,r*1.12,'#704338');
      ellipse(c,0,48+r*.5,r*.62,r*.40,'#edaa94');
    } else {
      if(mood==='happy'||mood==='paw'){
        paint(c,'M 0 41 Q 8 48 13 40 Q 12 53 5 52 Q 1 51 0 46 Z','#edac9c','#9c6554',1.4);
      }
      paint(c,'M -15 40 Q -10 49 0 40 Q 8 48 15 40',null,'#885646',2.0);
    }
    if(!icon){
      for(const [x,y] of [[-47,32],[-54,36],[-44,38],[44,32],[52,36],[43,38]])ellipse(c,x,y,1.35,1.35,'#bf8d67');
      for(const side of [-1,1]) {
        c.save(); c.scale(side,1);
        for(const d of ['M 106 19 Q 145 7 169 13','M 111 27 Q 148 22 179 34','M 106 35 Q 145 39 161 52']){
          paint(c,d,null,'rgba(99,67,48,.50)',2.3);paint(c,d,null,'#fff0cc',1.4);
        }
        c.restore();
      }
    }
  }

  function head(c,state,icon=false) {
    const s=state, near=s.mood==='caught', nap=s.mood==='sleepy';
    c.save();c.translate(-77,-77);c.rotate(-.055+(near?-.15:nap?-.04:0)+.10*s.ear);
    c.scale(1,.83);c.translate(77,77);leftEar(c);c.restore();
    c.save();c.translate(95,-82);c.rotate((near?.14:0)-.07*s.ear);
    c.scale(1,.94);c.translate(-95,82);rightEar(c);c.restore();
    c.save();c.translate(0,-2);c.scale(1,1.055);face(c);expression(c,s,icon);c.restore();
  }

  // An outstretched foreleg is one curved, tapered shape, continuous with
  // its paw as the paw bats sideways or reaches up.
  function raisedArm(c,side,fromX,fromY,toX,toY) {
    const dx=toX-fromX,dy=toY-fromY,len=Math.hypot(dx,dy);
    c.save(); c.translate(fromX,fromY); c.rotate(Math.atan2(dx,-dy));
    const bend=side*24;
    c.beginPath(); c.moveTo(-26,5);
    c.bezierCurveTo(-31+bend,-len*.25,-15+bend,-len*.63,-16,-len+1);
    c.quadraticCurveTo(-4,-len-8,16,-len);
    c.bezierCurveTo(15+bend,-len*.64,32+bend,-len*.30,26,5);
    c.bezierCurveTo(20,26,-19,27,-26,5);c.closePath();
    c.fillStyle=gradient(c,-22,0,15,-len,[[0,'#deac7e'],[.5,'#f4c99b'],[1,'#ffe4b3']]);
    c.fill();c.strokeStyle='#875e48';c.lineWidth=2.8;c.stroke();
    c.fillStyle='#db9b6b';c.beginPath();
    c.moveTo(side*(20+12),-len*.44);c.quadraticCurveTo(side*19,-len*.51,side*2,-len*.47);
    c.quadraticCurveTo(side*18,-len*.57,side*28,-len*.52);c.closePath();c.fill();
    c.restore();
  }
  function pawPad(c,toX,toY,tilt) {
    c.save();c.translate(toX,toY);c.rotate(tilt);
    paint(c,'M -25 2 Q -33 -9 -26 -18 Q -21 -25 -14 -22 Q -10 -33 -2 -33 Q 7 -33 10 -26 Q 16 -31 22 -24 Q 29 -17 23 -7 Q 30 4 24 14 Q 17 27 0 28 Q -18 27 -25 14 Q -28 8 -25 2 Z',
      gradient(c,-5,-29,10,26,[[0,'#fff2cb'],[.72,'#f8d5a3'],[1,'#e3b387']]),'#835944',2.8);
    ellipse(c,-17,-12,5,7,'#d99085',-.49);
    ellipse(c,-2,-20,5.5,7.4,'#e6a092',-.07);
    ellipse(c,14,-15,5,7,'#df988d',.42);
    paint(c,'M -13 5 Q -8 0 -4 -3 Q 0 -7 5 -2 Q 8 1 13 5 Q 18 14 10 18 Q 6 20 1 16 Q -6 20 -12 17 Q -18 12 -13 5 Z','#e7a195');
    paint(c,'M -7 8 Q -4 5 -1 4',null,'#f7c0a9',1.7);
    c.restore();
  }

  function tuck(c,side,lift,wave) {
    c.save(); c.translate(side*(57+lift*.04),110-lift);
    c.scale(-side*.79,.70); c.rotate(.08+wave*.035);foot(c);c.restore();
  }
  function shoulder(c,side,roll) {
    c.save();c.translate(side*104,66-roll);c.scale(side,1);
    paint(c,'M -25 39 Q -23 12 -15 -6 Q -3 -30 15 -27 Q 37 -21 39 4 L 42 1 Q 43 20 32 33 Q 18 49 2 51 Z',
      gradient(c,10,-28,12,48,[[0,'#f6c495'],[.46,'#e8b183'],[1,'#efca9c']]),null);
    paint(c,'M 4 -23 Q 26 -29 35 -7 M 35 0 Q 39 8 36 18',null,'#92694f',2.5);c.restore();
  }
  function perk(c,ease) {
    c.save();c.translate(124,-95);c.rotate(.08*ease);c.globalAlpha*=.6+.38*ease;
    const d='M 8 -8 L 14 -21 M 17 -1 L 29 -9';
    paint(c,d,null,'#6c8466',4.6);paint(c,d,null,'#ffe3a3',2.4);c.restore();
  }
  function sleepMarks(c,ease) {
    c.save();c.translate(123,-83-ease*8);c.rotate(-.12);
    c.globalAlpha*=.66+ease*.25;
    const d='M 1 0 L 13 0 L 4 11 L 16 11 M 20 -10 L 28 -10 L 22 -3 L 30 -3';
    paint(c,d,null,'#55756c',4.3);paint(c,d,null,'#ffe5b6',2);c.restore();
  }
  function heart(c,ease) {
    c.save();c.translate(145,-79-ease*7);c.rotate(.22);
    c.scale(.85+ease*.16,.85+ease*.16);
    paint(c,'M 0 11 C -4 5 -16 -2 -13 -10 Q -9 -18 0 -11 Q 9 -19 14 -11 C 18 -2 5 8 0 11 Z','#eeaaa0','#aa7064',1.6);
    c.restore();
  }

  // Side-on and settled directly on the breastbone, with all four feet
  // hidden beneath one uninterrupted silhouette.
  const loafBack = layer([-171,-70,351,208], c => {
    const shape = 'M -159 85 C -157 37 -115 -8 -67 -32 C -34 -49 3 -64 46 -60 C 89 -61 134 -40 155 -4 C 175 25 177 62 164 90 C 153 115 129 124 88 129 Q 49 135 6 133 L -89 132 Q -132 134 -150 118 Q -163 106 -159 85 Z';
    paint(c, shape, gradient(c,-10,-62,23,134,[[0,'#f8d398'],[.29,'#ffdfac'],[.67,'#efc290'],[1,'#ce955f']]),ink,3.4);
    clipped(c, shape, () => {
      paint(c,'M -66 -69 L 83 -71 Q 82 -51 62 -31 L 68 -33 Q 49 -8 17 -1 L 22 -5 Q 3 -1 -5 10 Q -39 19 -67 4 L -63 7 Q -80 3 -96 -7 Z',
        gradient(c,-27,-65,19,8,[[0,'#e3a064'],[.57,'#d68648'],[1,'#c17640']]));
      paint(c,'M 56 -70 Q 81 -43 79 -18 L 83 -25 Q 84 -1 107 15 L 101 13 Q 119 26 141 24 L 136 26 Q 164 31 179 51 L 186 -59 Z',
        gradient(c,99,-57,146,40,[[0,'#875744'],[.55,'#795041'],[1,'#9f6e50']]));
      paint(c,'M 35 -62 Q 45 -45 39 -35 L 44 -40 Q 44 -28 34 -20 Q 42 -41 25 -60 Z M 7 -66 Q 24 -48 17 -34 L 20 -39 Q 16 -30 10 -26 Q 18 -43 -4 -61 Z','#bb713b');
      paint(c,'M 124 -36 Q 140 -15 142 0 L 137 -8 L 139 0 Q 131 -22 118 -35 Z M 145 -25 Q 158 -7 158 7 L 156 2 L 156 10 Q 151 -9 139 -23 Z','#644332');
      paint(c,'M -171 44 Q -118 18 -82 40 Q -70 55 -53 66 Q -25 80 2 77 L -6 82 L 14 79 Q -1 94 -15 98 L -8 97 Q -17 106 -30 111 L -24 109 Q -41 125 -62 129 Q -96 138 -149 131 Z',
        gradient(c,-115,52,-75,137,[[0,'#ffeac4'],[.64,'#f7d9aa'],[1,'#edc390']]));
      fur(c,[-162,-64,343,199],910,423,'paw');
    });
    paint(c,'M 5 -55 Q 45 -65 79 -52 M 88 -49 Q 101 -46 113 -38',null,'#f6d2a0',2);
    paint(c,'M -133 106 Q -126 114 -116 116 L -120 114 M -103 119 Q -92 124 -81 123 M -70 126 Q -56 125 -47 119',null,'#d9ab7b',1.8);
  });

  const loafTail = layer([28,36,150,97], c => {
    const shape = 'M 161 43 C 169 50 174 68 168 81 C 159 112 125 128 88 129 C 66 130 37 124 35 109 C 33 99 41 92 53 92 Q 66 91 81 98 Q 102 105 120 96 C 143 86 151 67 149 56 Q 147 43 154 40 Q 157 39 161 43 Z';
    paint(c,shape,gradient(c,114,51,113,132,[[0,'#a76640'],[.36,'#e09b5d'],[.74,'#e6ac70'],[1,'#c08756']]),'#80563c',2.9);
    clipped(c,shape,()=>{
      paint(c,'M 132 86 Q 153 92 163 112 L 155 123 Q 143 102 122 96 Z M 104 93 Q 124 104 129 126 L 115 134 Q 115 115 96 99 Z','#975d38');
      paint(c,'M 84 92 Q 91 101 85 108 L 87 105 Q 80 122 91 132 L 17 138 L 22 86 Z','#fce0ad');
      fur(c,[32,39,143,94],280,738,'tail');
    });
    paint(c,'M 40 103 Q 44 94 56 96',null,'#ffedc6',2);
  });

  function drawLoaf(c,x,y,size,phase) {
    const wave=Math.sin(phase*TAU), sway=Math.cos(phase*TAU);
    const state={mood:'loaf',wave,blink:bump(phase,.74,.15),gaze:0,
      ear:.28*bump(phase,.25,.14)};
    c.save();c.translate(x,y);c.scale(size/400,size/400);c.lineCap=c.lineJoin='round';
    c.save();c.translate(0,132);c.scale(1,.05);
    const shade=c.createRadialGradient(0,0,24,0,0,155);
    shade.addColorStop(0,'rgba(69,43,37,.18)');shade.addColorStop(1,'rgba(69,43,37,0)');
    ellipse(c,0,0,155,155,shade);c.restore();
    c.translate(0,132);c.scale(1-.0025*wave,1+.009*wave);c.translate(0,-132);
    loafBack(c);
    c.save();c.translate(154,55);c.rotate(sway*.009);c.translate(-154,-55);loafTail(c);c.restore();
    c.save();c.translate(-57,27+wave);c.rotate(-.06);c.scale(.70,.66);neck(c);c.restore();
    c.save();c.translate(-52,18+wave*1.65);c.rotate(-.078+.007*sway);
    c.scale(.76,.67);head(c,state);c.restore();
    c.save();c.translate(-57,31+wave);c.rotate(-.06);c.scale(.73,.66);charm(c,.04*sway);c.restore();
    c.restore();
  }

  function drawCycle(c,x,y,size,mood,phase) {
    if(!Number.isFinite(size)||size<=0)return;
    if(!Object.hasOwn(seconds,mood))mood='idle';
    phase=Number.isFinite(phase)?((phase%1)+1)%1:0;
    if(mood==='loaf'){drawLoaf(c,x,y,size,phase);return;}
    const angle=TAU*phase, wave=Math.sin(angle), sway=Math.cos(angle);
    const ease=(1-sway)/2, lift=mood==='stretch'?.54+.46*ease:0;
    const rolling=mood==='shoulders', nap=mood==='sleepy', happy=mood==='happy', bat=mood==='paw';
    const caught=mood==='caught', alert=mood==='alert';
    const blink=mood==='blink'?bump(phase,.375,.235):bump(phase,.74,nap?.14:.055);
    const leftRoll=rolling?(1+wave)*16:0, rightRoll=rolling?(1-wave)*16:0;
    const state={mood,blink,wave,ear:bump(phase,.25,.13)-bump(phase,.49,.13)*.6,
      gaze:bat?-6-2*ease:caught?-2+2.5*wave:alert?wave*3.5:-4+3.7*wave};
    c.save();c.translate(x,y);c.scale(size/400,size/400);c.lineCap=c.lineJoin='round';
    const breath=(nap?1.7:1)*wave;
    c.save();c.translate(1,142);c.scale(1,.072);
    const shade=c.createRadialGradient(0,0,24,0,0,145);
    shade.addColorStop(0,'rgba(69,43,37,.22)');shade.addColorStop(1,'rgba(69,43,37,0)');
    ellipse(c,0,0,145,145,shade);c.restore();
    c.translate(0,140);c.scale(1-.003*breath,1+.009*breath);c.translate(0,-140);
    c.save();c.translate(88,105);c.rotate((happy?.13:nap?.025:.065)*wave);
    c.scale(.91,.85);c.translate(-93,-105);tail(c);c.restore();
    c.save();c.translate(0,143);c.scale(.88-lift*.15,1+lift*.25+(rolling?ease*.09:0));
    c.translate(0,-143);body(c);c.restore();
    if(rolling){shoulder(c,-1,leftRoll*.78);shoulder(c,1,rightRoll*.78);}
    c.save();c.translate(0,-lift*23-(rolling?ease*13:0));c.scale(.93-lift*.1,1);
    neck(c);c.restore();
    if(!lift&&!bat)tuck(c,-1,leftRoll, wave);
    if(!lift)tuck(c,1,rightRoll,-wave);
    if(lift){
      // The seated hind toes stay on the ground during the full-body stretch.
      c.save();c.translate(-50,131);c.scale(.58,.35);foot(c);c.restore();
      c.save();c.translate(50,131);c.scale(-.58,.35);foot(c);c.restore();
    }
    const hands=bat?[[-1,-100,76,-123-ease*27,36-ease*51,-.34-.55*ease]]
      :lift?[[-1,-102,56,-140+ease*5,-62-54*ease,-.22+.13*ease],
             [1,102,56,140-ease*5,-64-54*ease,.22-.13*ease]]:[];
    for(const [side,bx,by,hx,hy] of hands)raisedArm(c,side,bx,by,hx,hy);
    const headY=nap?7+ease*3:lift?-4-lift*14:rolling?-ease*11:happy?-3-ease*6:alert?-6+wave:blink*3;
    c.save();c.translate(bat?ease*3:0,headY);
    c.rotate(rolling?wave*.095:bat?.065-ease*.09:happy?wave*.055:caught?wave*.033:nap?-.038+wave*.018:wave*.018);
    c.scale(1.015-lift*.17,1.005-lift*.14);head(c,state);c.restore();
    c.save();c.translate(0,-lift*24-(rolling?ease*11:0));charm(c,wave*(happy?.16:.09));c.restore();
    for(const hand of hands)pawPad(c,hand[3],hand[4],hand[5]);
    if(rolling) {
      // The two shoulder tufts rise in turn and disappear behind the cheek.
      for(const side of [-1,1]) {
        const roll=side<0?leftRoll:rightRoll;
        c.save();c.translate(side*(116+roll*.21),74-roll*.78);c.scale(side,1);
        c.globalAlpha*=roll/24*.8;
        paint(c,'M 18 13 Q 25 7 26 -2 M 24 16 Q 31 11 33 4',null,'#8aae9b',3);c.restore();
      }
    }
    if(nap)sleepMarks(c,ease);
    if(happy)heart(c,ease);
    if(alert)perk(c,ease);
    c.restore();
  }

  window.drawNurungjiCycle=drawCycle;
  window.drawNurungji=function drawNurungji(ctx,x,y,size,mood='sleepy',t=0) {
    drawCycle(ctx,x,y,size,mood,t/(seconds[mood]||seconds.idle));
  };
  window.drawNurungjiFace=function drawNurungjiFace(c,x,y,size) {
    if(!Number.isFinite(size)||size<=0)return;
    c.save();c.translate(x,y);c.scale(size/324,size/316);c.translate(-1,11);
    c.lineJoin=c.lineCap='round';
    c.save();c.scale(.94,1);neck(c);c.restore();
    head(c,{mood:'alert',blink:0,gaze:-1.5,wave:0,ear:0},true);charm(c,-.06);c.restore();
  };
})();
