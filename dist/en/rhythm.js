(function () {
  'use strict';

  const games = window.NurungjiGames = window.NurungjiGames || {};
  const count = 16;
  const goal = 10;
  const goodWindow = 0.235;
  const perfectWindow = 0.10;
  const patterns = [
    [0, 1, 2, 4, 5, 7, 8, 9, 11, 12, 14, 16, 17, 18, 20, 22],
    [0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 14, 15, 17, 18, 20, 22],
  ];

  function pill(ctx, x, y, width, height, radius, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function oval(ctx, x, y, rx, ry, color) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function lid(ctx, x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius / 20, radius / 20);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-19, 4);
    ctx.quadraticCurveTo(-14, -5, -3, -7);
    ctx.lineTo(3, -7);
    ctx.quadraticCurveTo(15, -4, 19, 4);
    ctx.closePath();
    ctx.fill();
    pill(ctx, -21, 3, 42, 3, 1.5, color);
    pill(ctx, -4, -10, 8, 4, 2, color);
    ctx.strokeStyle = '#372b26';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-16, 3);
    ctx.lineTo(16, 3);
    ctx.stroke();
    ctx.restore();
  }

  function drawKitchen(ctx, w, h, t, tapPulse, api, mood, accent) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#222433');
    gradient.addColorStop(1, '#41343a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    // The tiled wall and little moonlit window frame the stove.
    ctx.strokeStyle = '#ffffff0a';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 27) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      for (let x = (y / 27) % 2 * 27; x < w; x += 54) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 27);
      }
      ctx.stroke();
    }
    const wx = w * .56, wy = h * .08, ww = w * .35, wh = h * .68;
    pill(ctx, wx - 4, wy - 4, ww + 8, wh + 8, 7, '#51424a');
    const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, '#171e3b');
    sky.addColorStop(1, '#4d4867');
    pill(ctx, wx, wy, ww, wh, 4, sky);
    const moonX = wx + ww * .72, moonY = wy + wh * .28;
    ctx.fillStyle = '#ffe2a1';
    ctx.beginPath();
    ctx.arc(moonX, moonY, h * .064, 0, Math.PI * 2);
    ctx.fill();
    for (const [sx, sy] of [[.12, .20], [.29, .34], [.45, .12], [.86, .45]]) {
      oval(ctx, wx + sx * ww, wy + sy * wh, 1.2, 1.2, '#f6e5ca');
    }
    ctx.fillStyle = '#3a3246';
    ctx.fillRect(wx + ww * .48, wy, 3, wh);
    pill(ctx, wx - 9, wy + wh - 2, ww + 18, 5, 2, '#78605b');

    const counter = h * .85;
    ctx.fillStyle = '#594541';
    ctx.fillRect(0, counter, w, h - counter);
    ctx.fillStyle = '#99765e';
    ctx.fillRect(0, counter, w, 3);
    ctx.strokeStyle = '#795c50';
    for (let i = 0; i < 4; i++) {
      const y = counter + (i + 1) * (h - counter) / 5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + 1); ctx.stroke();
    }

    const potX = w * .32;
    const u = Math.min(w / 510, h / 184, 1.35);
    ctx.save();
    ctx.translate(potX, counter);
    ctx.scale(u, u);
    oval(ctx, 0, 10, 77, 9, '#292632');
    pill(ctx, -70, -3, 140, 13, 5, '#252835');
    const fire = 1 + Math.sin(t * 8) * .05;
    oval(ctx, 0, -4, 46 * fire, 7, '#e87949');
    oval(ctx, 0, -4, 36 * fire, 4, '#ffca6f');
    const pot = ctx.createLinearGradient(-50, 0, 50, 0);
    pot.addColorStop(0, '#9b453c'); pot.addColorStop(.52, '#de7956'); pot.addColorStop(1, '#a74a3f');
    pill(ctx, -67, -34, 27, 10, 4, '#e38a63');
    pill(ctx, 40, -34, 27, 10, 4, '#e38a63');
    pill(ctx, -51, -45, 102, 41, [4, 4, 14, 14], pot);
    oval(ctx, 0, -44, 51, 9, '#f2bc80');
    oval(ctx, 0, -44, 45, 6, '#a94730');
    for (let i = 0; i < 6; i++) {
      const px = -30 + i * 12, py = -45 + (i % 3) * 1.2;
      ctx.strokeStyle = i % 3 === 1 ? '#87bb70' : '#f1c56e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 4, py);
      ctx.quadraticCurveTo(px, py - 2, px + 4, py);
      ctx.stroke();
    }
    const restY = -78 + Math.sin(t * 3.8) * 2;
    const lidY = restY + tapPulse * 28;
    ctx.globalAlpha = .45 * (1 - tapPulse);
    ctx.strokeStyle = '#fff0d9';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 17, sway = Math.sin(t * 3 + i) * 3;
      ctx.beginPath(); ctx.moveTo(x, -54);
      ctx.bezierCurveTo(x - 7, -61, x + 8 + sway, -67, x + sway, -72);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    lid(ctx, 0, lidY, 50, '#f3bd89');
    if (tapPulse > .2) {
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      ctx.globalAlpha = tapPulse;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side * 56, -53); ctx.lineTo(side * 65, -58); ctx.stroke();
      }
    }
    ctx.restore();

    const catX = w * .72, catW = Math.min(w * .28, h * .86);
    if (typeof api.drawCat === 'function') {
      ctx.save();
      api.drawCat(ctx, catX, counter - catW * .32, catW, mood, t);
      ctx.restore();
    } else {
      // Standalone mounting can omit the shared character renderer.
      ctx.save(); ctx.translate(catX, counter - catW * .25); ctx.scale(catW / 90, catW / 90);
      ctx.fillStyle = '#e2a46c';
      ctx.beginPath(); ctx.moveTo(-37, -7); ctx.lineTo(-34, -39); ctx.lineTo(-11, -23);
      ctx.lineTo(16, -23); ctx.lineTo(36, -39); ctx.lineTo(37, -4); ctx.fill();
      oval(ctx, 0, -2, 39, 29, '#e2a46c');
      for (const x of [-15, 15]) {
        oval(ctx, x, -4, 5, mood === 'alert' ? 3.8 : 1.4, '#3c2e31');
      }
      oval(ctx, 0, 2, 3, 2, '#965b50'); ctx.restore();
    }
  }

  games.rhythm = function mount(root, api) {
    const settings = api.settings || {};
    const accent = /^#[\da-f]{3,8}$/i.test(settings.accent || '') ? settings.accent : '#ffce80';
    const seed = Number(api.seed) >>> 0;
    const beat = 0.78 + ((seed >>> 4) % 5) * .01;
    const pattern = patterns[seed % patterns.length];
    const notes = pattern.map(n => ({ time: beat * (n + 1), result: null }));
    const element = document.createElement('section');
    element.className = 'ng-rhythm';
    element.setAttribute('aria-label', settings.title || 'Pot-Lid Beat rhythm game');
    element.style.setProperty('--lid-accent', accent);
    element.innerHTML = `
      <style>
        .ng-rhythm{box-sizing:border-box;min-width:0;width:100%;color:#fff0d9;background:#211f28;border:1px solid #51434a;border-radius:14px;overflow:hidden;font-family:inherit;text-align:left}
        .ng-rhythm *{box-sizing:border-box}
        .ng-rhythm .rh-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px 5px}
        .ng-rhythm h3{color:#fff2db;font:inherit;font-size:clamp(17px,2.4vw,22px);font-weight:800;line-height:1.25;margin:0;overflow-wrap:anywhere}
        .ng-rhythm .rh-count{color:#f5cd9a;white-space:nowrap;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}
        .ng-rhythm .rh-help{color:#eadbc9;font-size:13px;line-height:1.55;margin:0;padding:1px 16px 10px}
        .ng-rhythm .rh-stage{position:relative;isolation:isolate;overflow:hidden;background:#262532}
        .ng-rhythm canvas{width:100%;height:clamp(210px,32vw,298px);display:block;touch-action:manipulation;cursor:pointer}
        .ng-rhythm .rh-curtain{position:absolute;z-index:1;inset:0 0 auto;height:67%;display:grid;place-content:center;justify-items:center;gap:3px;background:#1815217d;pointer-events:none;text-align:center;padding:8px}
        .ng-rhythm .rh-curtain[hidden],.ng-rhythm button[hidden]{display:none}
        .ng-rhythm .rh-curtain strong{color:#fff3db;font-size:clamp(24px,5.5vw,44px);line-height:1.1;text-shadow:0 2px 10px #1d1525}
        .ng-rhythm .rh-curtain span{color:#fff4df;font-size:13px;text-shadow:0 1px 6px #201524}
        .ng-rhythm .rh-panel{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px 14px;padding:10px 14px 12px}
        .ng-rhythm .rh-feedback{margin:0;min-width:0;grid-column:1;font-size:14px;color:#fff3df;line-height:1.4}
        .ng-rhythm .rh-meter{grid-column:1;height:5px;overflow:hidden;background:#54434a;border-radius:5px}
        .ng-rhythm .rh-meter i{display:block;height:100%;width:0%;background:var(--lid-accent);border-radius:inherit}
        .ng-rhythm .rh-buttons{grid-column:2;grid-row:1/3;display:flex;gap:6px;align-items:center}
        .ng-rhythm .rh-buttons button{appearance:none;color:#281c22;background:var(--lid-accent);border:none;border-radius:8px;cursor:pointer;touch-action:manipulation;font:inherit;font-size:14px;font-weight:800;min-height:44px;min-width:44px;padding:8px 14px}
        .ng-rhythm .rh-buttons button:disabled{opacity:.7;cursor:default}
        .ng-rhythm .rh-buttons .rh-pause{background:transparent;color:#f6e5cf;border:1px solid #726069;padding:8px}
        .ng-rhythm button:focus-visible{outline:3px solid white;outline-offset:2px}
        @media(max-width:480px){.ng-rhythm .rh-panel{grid-template-columns:1fr;gap:7px}.ng-rhythm .rh-buttons{grid-column:1;grid-row:3}.ng-rhythm .rh-tap{flex:1}.ng-rhythm .rh-head{padding:10px 12px 4px}.ng-rhythm .rh-help{padding:0 12px 8px}.ng-rhythm .rh-panel{padding:9px 12px}}
      </style>
      <div class="rh-head"><h3></h3><span class="rh-count"></span></div>
      <p class="rh-help"></p>
      <div class="rh-stage">
        <canvas aria-label="Nurungji dozes by the pot. Small lids travel from right to left toward the hit line."></canvas>
        <div class="rh-curtain"><strong></strong><span></span></div>
      </div>
      <div class="rh-panel">
        <p class="rh-feedback" role="status" aria-live="polite"></p>
        <div class="rh-meter" aria-hidden="true"><i></i></div>
        <div class="rh-buttons"><button type="button" class="rh-pause" hidden>Pause</button><button type="button" class="rh-tap"></button></div>
      </div>`;
    root.append(element);
    const find = selector => element.querySelector(selector);
    find('.rh-help').textContent = 'Tap or press Space when a lid crosses the line on the left. Hit 10 of 16 to finish your ramen!';
    const tally = find('.rh-count'), feedback = find('.rh-feedback'), meter = find('.rh-meter i');
    const curtain = find('.rh-curtain'), heading = find('.rh-curtain strong'), subheading = find('.rh-curtain span');
    const canvas = find('canvas'), ctx = canvas.getContext('2d');
    const action = find('.rh-tap'), pauseButton = find('.rh-pause');
    const scope = new AbortController();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 640, height = 250, dpr = 1;
    let mode = 'ready', time = -3 * beat, next = 0, hits = 0, perfect = 0, extras = 0;
    let lastStrike = -100, lastBad = -100, lastFrame = performance.now(), resumeDelay = 0;
    let frame = 0, disposed = false;

    function resize() {
      const box = canvas.getBoundingClientRect();
      width = Math.max(1, box.width); height = Math.max(1, box.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    window.addEventListener('resize', resize, { signal: scope.signal });
    resize();

    function overlay(big, small) {
      curtain.hidden = !big;
      if (heading.textContent !== big) heading.textContent = big;
      if (subheading.textContent !== small) subheading.textContent = small;
    }
    function updateScore() {
      find('h3').textContent = 'Beats left: ' + (count - next);
      tally.textContent = 'Hits: ' + hits + ' · Perfect: ' + perfect;
      meter.style.width = Math.min(100, hits / goal * 100) + '%';
    }
    function tell(message) { feedback.textContent = message; }
    function chime(freq, duration) {
      if (typeof api.sound === 'function') api.sound(freq, duration);
    }
    function finish() {
      if (disposed || mode === 'done') return;
      mode = 'done';
      const won = hits >= goal;
      const score = Math.max(0, Math.round((perfect * 100 + (hits - perfect) * 72 - Math.max(0, extras - 2) * 12) / count));
      const detail = 'Hits: ' + hits + '/' + count + ' · Perfect: ' + perfect;
      overlay(won ? 'Ramen’s ready!' : 'Give it another go!', detail);
      tell(detail);
      action.disabled = true;
      action.textContent = 'Song over';
      pauseButton.hidden = true;
      if (typeof api.finish === 'function') api.finish({score, won, detail});
    }

    function advance(now) {
      // Slow frames give the player the same chance to see a note cross the line.
      const elapsed = Math.min(.18, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      if (mode !== 'playing') return;
      if (resumeDelay > 0) {
        resumeDelay = Math.max(0, resumeDelay - elapsed);
        return;
      }
      time += elapsed;
      while (next < count && time - notes[next].time > goodWindow) {
        notes[next].result = 'miss';
        next++;
        updateScore();
        lastBad = time;
        tell('Missed that beat. Watch the next lid.');
      }
      if (next === count && time > notes[count - 1].time + .55) finish();
    }

    function start() {
      mode = 'playing'; lastFrame = performance.now();
      action.textContent = 'Tap the lid'; pauseButton.hidden = false;
      tell('Ready! Tap when the lid hits the line.');
    }
    function pause() {
      if (mode !== 'playing') return;
      mode = 'paused';
      overlay('Paused', 'Resume to pick up on the same beat.');
      action.textContent = 'Resume'; pauseButton.hidden = true;
      tell('Paused');
    }
    function resume() {
      if (document.hidden) return;
      mode = 'playing'; resumeDelay = .95; lastFrame = performance.now();
      action.textContent = 'Tap the lid'; pauseButton.hidden = false;
      tell('Get ready to resume!');
    }
    function input() {
      if (disposed || mode === 'done' || document.hidden) return;
      if (mode === 'ready') { start(); return; }
      if (mode === 'paused') { resume(); return; }
      advance(performance.now());
      if (mode !== 'playing' || time < 0 || resumeDelay > 0 || next >= count) return;
      const error = Math.abs(notes[next].time - time);
      lastStrike = time;
      if (error > goodWindow) {
        extras++;
        tell('Too soon. Wait for the line on the left.');
        return;
      }
      const onBeat = error <= perfectWindow;
      notes[next].result = onBeat ? 'perfect' : 'good';
      hits++; next++;
      if (onBeat) perfect++;
      tell(onBeat ? 'Perfect! Right on the beat.' : 'Hit! The broth is bubbling.');
      updateScore();
      chime(onBeat ? 660 : 510, .07);
    }

    function paintLane(top) {
      const h = height - top, x = Math.min(100, width * .19), y = top + h * .49;
      const speed = (width - x - 10) / (beat * 3.75);
      ctx.fillStyle = '#151721'; ctx.fillRect(0, top, width, h);
      ctx.fillStyle = '#807079'; ctx.fillRect(0, top, width, 1);
      ctx.strokeStyle = '#45414c'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(7, y); ctx.lineTo(width - 7, y); ctx.stroke();
      const displayTime = mode === 'ready' ? -.14 : time;
      const firstBeat = Math.floor(displayTime / beat);
      for (let n = firstBeat; n < firstBeat + 6; n++) {
        const bx = x + (n * beat - displayTime) * speed;
        ctx.fillStyle = '#635762'; ctx.fillRect(bx, y + 10, 1, 4);
      }
      ctx.save();
      ctx.globalAlpha = .18;
      pill(ctx, x - speed * goodWindow, top + 5, 2 * speed * goodWindow, h - 22, 6, accent);
      ctx.restore();
      ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, top + 8); ctx.lineTo(x, top + h - 18); ctx.stroke();
      ctx.fillStyle = accent; ctx.textAlign = 'center'; ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('Tap here', x, top + h - 4);
      notes.forEach((note, i) => {
        if (note.result) return;
        const nx = x + (note.time - displayTime) * speed;
        if (nx < -22 || nx > width + 22) return;
        const inZone = Math.abs(note.time - displayTime) <= goodWindow;
        if (inZone) {
          ctx.strokeStyle = accent; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(nx, y, 20, 0, Math.PI * 2); ctx.stroke();
        }
        lid(ctx, nx, y, i === next ? 15 : 12, i === next ? accent : '#f8e5c7');
      });
      const age = time - lastStrike;
      if (!reducedMotion.matches && age >= 0 && age < .28) {
        ctx.save(); ctx.globalAlpha = 1 - age / .28; ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 15 + age * 59, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
    }

    function draw(now) {
      if (disposed) return;
      advance(now);
      if (disposed) return;
      if (ctx && width > 2 && height > 2) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const top = height * .67;
        const sceneryTime = mode === 'ready' ? (reducedMotion.matches ? 0 : now / 1000) : time;
        const pulse = Math.max(0, 1 - (time - lastStrike) / .22);
        const mood = time - lastBad < .5 ? 'alert' : hits >= goal ? 'happy' : 'sleepy';
        drawKitchen(ctx, width, top, reducedMotion.matches ? 0 : sceneryTime, pulse, api, mood, accent);
        paintLane(top);
      }
      if (mode === 'playing') {
        if (resumeDelay > 0) overlay('Ready', 'The lids are about to move.');
        else if (time < 0) overlay(String(Math.ceil(-time / beat)), 'Get ready for the lids');
        else overlay('', '');
      }
      if (!disposed && mode !== 'done') frame = requestAnimationFrame(draw);
    }

    function addPointerInput(target) {
      let handledPointer = false;
      target.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary) return;
        handledPointer = true;
        input();
      }, { signal: scope.signal });
      target.addEventListener('pointercancel', () => { handledPointer = false; }, { signal: scope.signal });
      target.addEventListener('click', e => {
        // Assistive technologies can activate buttons without any pointer events.
        if (e.detail === 0 || !handledPointer) input();
        handledPointer = false;
      }, { signal: scope.signal });
    }
    addPointerInput(canvas);
    addPointerInput(action);
    pauseButton.addEventListener('click', pause, {signal: scope.signal});
    window.addEventListener('keydown', e => {
      if (disposed || (e.code !== 'Space' && e.key !== ' ') || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target;
      if (target === pauseButton || (target !== document.body && target !== document.documentElement && !element.contains(target))) return;
      e.preventDefault();
      if (!e.repeat) input();
    }, {signal: scope.signal});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
      lastFrame = performance.now();
    }, {signal: scope.signal});

    updateScore();
    overlay('Tap to the beat', 'Watch the glowing lid.');
    tell(settings.flavor || 'You can play with the sound off.');
    action.textContent = 'Start the beat';
    frame = requestAnimationFrame(draw);
    return function cleanup() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      scope.abort();
      if (observer) observer.disconnect();
      element.remove();
    };
  };
})();
