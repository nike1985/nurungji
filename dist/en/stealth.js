/* Game A: hold the burner while Nurungji sleeps. All state belongs to a mount. */
(() => {
  "use strict";
  window.NurungjiGames = window.NurungjiGames || {};

  window.NurungjiGames.stealth = function mount(root, api) {
    const settings = api.settings || {};
    const subject = String(settings.subject || "Ramen");
    const flavor = String(settings.flavor || "");
    const game = document.createElement("div");
    game.className = "ns-stove";
    const style = document.createElement("style");
    style.textContent = `
      .ns-stove{--ns-accent:#ffc07b;--ns-ink:#fff3db;color:var(--ns-ink);background:#151b2a;isolation:isolate;overflow:hidden;border:1px solid #4b4d51;border-radius:18px;font:500 15px/1.45 "Pretendard","Apple SD Gothic Neo",system-ui,sans-serif;text-align:left;width:100%;box-sizing:border-box}
      .ns-stove *{box-sizing:border-box}
      .ns-stove .ns-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 17px 12px;background:#202538}
      .ns-stove .ns-head h3{font-family:inherit;font-size:clamp(17px,3vw,24px);font-weight:800;line-height:1.2;color:var(--ns-ink);margin:0;overflow-wrap:anywhere}
      .ns-stove .ns-watch{flex:none;font-size:13px;color:#d7dbeb;white-space:nowrap;font-variant-numeric:tabular-nums}
      .ns-stove .ns-watch b{display:inline-block;color:#fff1d6;font-size:19px;padding-left:4px}
      .ns-stove .ns-scene{width:100%;aspect-ratio:2.75;min-height:155px;max-height:260px;display:block;background:#25374a}
      .ns-stove .ns-pad{padding:12px 17px 14px}
      .ns-stove .ns-status{display:flex;align-items:flex-start;gap:9px;font-size:clamp(15px,2.5vw,18px);font-weight:760;color:var(--ns-ink);line-height:1.4;min-height:1.45em}
      .ns-stove .ns-light{flex:none;margin-top:.35em;width:.61em;height:.61em;border-radius:50%;background:#b9dcce;box-shadow:0 0 0 3px #8dbfb415}
      .ns-stove [data-cue="warning"] .ns-light{border-radius:1px;background:#ffd06d;transform:rotate(45deg)}
      .ns-stove [data-cue="awake"] .ns-light{background:#ff9584;border:2px solid #ffe1d1}
      .ns-stove .ns-meter-label{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 0 4px;color:#c1c9d5;font-size:13px}
      .ns-stove .ns-meter-label span:first-child{overflow-wrap:anywhere}
      .ns-stove .ns-pct{color:#ffe4ba;font-weight:800;font-variant-numeric:tabular-nums}
      .ns-stove .ns-rail{height:9px;background:#30394b;border:1px solid #566075;border-radius:5px;overflow:hidden}
      .ns-stove .ns-fill{height:100%;transform-origin:left center;transform:scaleX(0);background:var(--ns-accent);border-right:2px solid #fff2ca}
      .ns-stove .ns-hold{display:block;width:100%;min-height:49px;margin:12px 0 0;border:1px solid #ffe5a7;border-bottom:3px solid #aa663b;border-radius:11px;background:#ffd08c;color:#392416;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;font-family:inherit;font-weight:800;font-size:17px;line-height:1.2}
      .ns-stove .ns-hold[aria-pressed="true"]{background:#ffa86d;border-bottom-color:#a75932;box-shadow:inset 0 2px 5px #b56f4429}
      .ns-stove .ns-hold:focus-visible{outline:3px solid #aee6fe;outline-offset:3px}
      .ns-stove .ns-hold:disabled{cursor:default;opacity:.7}
      .ns-stove .ns-tip{font-size:12px;color:#b3bdce;margin:6px 0 0;text-align:center}
      @media(max-width:420px){.ns-stove .ns-head{padding:10px 12px}.ns-stove .ns-pad{padding:10px 12px 12px}.ns-stove .ns-watch{font-size:11px}.ns-stove .ns-watch b{font-size:17px}.ns-stove .ns-hold{margin-top:9px}}
    `;
    game.append(style);
    const content = document.createElement("div");
    content.innerHTML = `
      <header class="ns-head"><h3></h3><div class="ns-watch" role="timer">Time left <b>25s</b></div></header>
      <canvas class="ns-scene" aria-hidden="true"></canvas>
      <div class="ns-pad">
        <div class="ns-status" data-cue="ready" role="status" aria-live="polite" aria-atomic="true"><i class="ns-light" aria-hidden="true"></i><span></span></div>
        <div class="ns-meter-label"><span></span><b class="ns-pct">0%</b></div>
        <div class="ns-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="ns-fill"></div></div>
        <button type="button" class="ns-hold" aria-pressed="false">Hold to turn up the heat</button>
        <p class="ns-tip">Hold the button or Space. Press Enter to toggle the heat.</p>
      </div>`;
    game.append(content);
    root.append(game);
    const element = selector => game.querySelector(selector);
    const canvas = element("canvas");
    const ctx = canvas.getContext("2d");
    const title = element("h3"), status = element(".ns-status");
    const watch = element(".ns-watch b"), rail = element(".ns-rail");
    const fill = element(".ns-fill"), pct = element(".ns-pct"), button = element("button");
    const targetName = subject + " · cooking progress";
    title.textContent = String(settings.title || "Simmer on the Sly");
    element(".ns-meter-label span").textContent = targetName + " · Goal: 100%";
    rail.setAttribute("aria-label", targetName);
    const accent = (settings.accent && CSS.supports("color", settings.accent)) ? settings.accent : "#ffc07b";
    game.style.setProperty("--ns-accent", accent);

    let rng = (Number(api.seed) >>> 0) || 0x6c125f19;
    const random = () => {
      rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5;
      return (rng >>> 0) / 4294967296;
    };
    const stars = Array.from({ length: 17 }, () => [random(), random(), 0.7 + random() * 1.4]);
    // Each warning has over one second of safe reaction time, before the awake phase.
    const turns = [];
    let end = 0;
    while (end < 26) {
      for (const [cue, length] of [["sleeping", 2.9 + random() * 0.95],
                                    ["warning", 1.15 + random() * 0.25],
                                    ["awake", 1.35 + random() * 0.55]]) {
        end += length;
        turns.push({ cue, end });
      }
    }
    // Even four maximum-length warning/awake intervals leave 11.8 safe
    // seconds. Reserve reaction time so every seed can be won in sleep alone.
    const duration = 25, cookSeconds = 11, grace = 0.21;
    let elapsed = 0, cooked = 0, seen = 0, turn = 0, phase = "ready";
    let heldPointer = null, heldKey = false, toggled = false;
    let frame = 0, last = null, disposed = false, finishTimer = 0, winner = false;
    let idleTime = 0, cw = 640, ch = 240, percentage = -1, remaining = -1;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const held = () => heldPointer !== null || heldKey || toggled;
    const sound = (freq, length) => { if (typeof api.sound === "function") api.sound(freq, length); };
    const cueCopy = {
      ready: "Hold while Nurungji naps. Release when those ears perk up.",
      sleeping: "Fast asleep… turn up the heat.",
      warning: "Ears up! Let go now.",
      awake: "Eyes open. Wait until the cat dozes off."
    };
    function cue(next, custom) {
      phase = next;
      status.dataset.cue = next;
      status.lastElementChild.textContent = custom || cueCopy[next];
      if (next === "warning") sound(510, 0.075);
      if (next === "sleeping" && elapsed > 0) sound(245, 0.055);
    }
    function updateHUD() {
      const value = Math.min(100, Math.floor(cooked * 100 / cookSeconds));
      if (percentage !== value) {
        percentage = value;
        pct.textContent = value + "%";
        fill.style.transform = "scaleX(" + value / 100 + ")";
        rail.setAttribute("aria-valuenow", String(value));
      }
      const seconds = Math.max(0, Math.ceil(duration - elapsed));
      if (seconds !== remaining) {
        remaining = seconds;
        watch.textContent = seconds + "s";
      }
      const pressed = String(held());
      if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed);
    }
    function finish(won, reason) {
      if (phase === "done" || disposed) return;
      winner = won;
      const detail = won ? (subject + " is ready! " + (duration - elapsed).toFixed(1) + " seconds to spare.")
                         : (reason + " Cooking progress: " + percentage + "%.");
      const score = won ? Math.min(100, 85 + Math.round((duration - elapsed) * 1.5))
                        : Math.min(79, Math.round(percentage * 0.79));
      heldPointer = null; heldKey = false; toggled = false;
      button.disabled = true;
      cue("done", detail);
      updateHUD();
      sound(won ? 710 : 155, 0.16);
      finishTimer = window.setTimeout(() => {
        if (!disposed) api.finish({ won, score, detail });
      }, 340);
    }
    function step(dt) {
      // Split at cue boundaries, so a dropped frame can't charge a full frame of penalty.
      while (dt > 0.000001 && phase !== "done") {
        const segment = Math.min(dt, turns[turn].end - elapsed, duration - elapsed);
        if (held() && phase === "awake") seen += segment;
        else seen = 0;
        if (held() && phase !== "awake") cooked = Math.min(cookSeconds, cooked + segment);
        elapsed += segment;
        dt -= segment;
        updateHUD();
        if (seen >= grace) { finish(false, "Nurungji spotted the flame."); return; }
        if (cooked >= cookSeconds) { finish(true); return; }
        if (elapsed >= duration) { finish(false, "Time ran out."); return; }
        if (elapsed >= turns[turn].end - 0.000001) {
          turn++;
          seen = 0;
          cue(turns[turn].cue);
        }
      }
    }

    function ellipse(x, y, rx, ry, color, stroke, line = 1.5) {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      if (color) { ctx.fillStyle = color; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
    }
    function lines(points, color, width) {
      ctx.beginPath(); ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
    function drawPot(x, y, size, t, hot) {
      ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
      ellipse(0, 25, 88, 12, "#32263b");
      ellipse(0, 19, 62, 10, "#1d2936", "#413d44", 2);
      ctx.lineCap = "round";
      for (let i = -4; i <= 4; i++) {
        const bx = i * 10;
        const height = hot ? 13 + Math.sin(t * 14 + i) * 2 : 3;
        ctx.beginPath(); ctx.moveTo(bx - 4, 16); ctx.quadraticCurveTo(bx - 1, 7, bx, 15 - height);
        ctx.quadraticCurveTo(bx + 7, 17, bx, 17); ctx.closePath(); ctx.fillStyle = hot ? "#ffd586" : "#709fb2"; ctx.fill();
      }
      // Enamel handles, pot body and a separate broth surface.
      for (const side of [-1, 1]) {
        ellipse(59 * side, -12, 14, 6, "#a04e3f", "#522e3a", 3);
        ellipse(65 * side, -13, 5, 2.2, "#302b36");
      }
      const enamel = ctx.createLinearGradient(-63, 0, 63, 0);
      enamel.addColorStop(0, "#a54b38"); enamel.addColorStop(0.29, "#e97a4a");
      enamel.addColorStop(0.76, "#ce5d41"); enamel.addColorStop(1, "#9a463d");
      ctx.beginPath(); ctx.moveTo(-61, -22); ctx.lineTo(-55, 1);
      ctx.bezierCurveTo(-49, 22, 48, 22, 55, 1); ctx.lineTo(61, -22);
      ctx.closePath(); ctx.fillStyle = enamel; ctx.fill(); ctx.strokeStyle = "#552e37"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-42, 2); ctx.quadraticCurveTo(-20, 11, 13, 9);
      ctx.strokeStyle = "#f29d68"; ctx.lineWidth = 2.4; ctx.stroke();
      ellipse(0, -22, 62, 17, "#f0a067", "#773d3a", 2);
      ellipse(0, -21, 56, 12.5, hot ? "#eb9246" : "#d68c4f");
      ctx.save(); ctx.beginPath(); ctx.ellipse(0,-21,55,12,0,0,2*Math.PI); ctx.clip();
      for (let i = 0; i < 5; i++) {
        const py = -26 + i * 3.6;
        ctx.beginPath(); ctx.moveTo(-47, py);
        for (let j = 1; j < 14; j++) ctx.lineTo(-47 + j * 6, py + Math.sin(j * 1.85 + i + (hot ? t * 3 : 0)) * 1.55);
        ctx.strokeStyle = "#ffdc86"; ctx.lineWidth = 1.65; ctx.stroke();
      }
      ellipse(22, -23, 15, 6.7, "#f9e9ba"); ellipse(24,-23,6.5,3.5,"#eab553");
      for (const [px, py] of [[-28,-24],[-14,-19],[8,-15],[-4,-28]]) {
        lines([px,py,px+4,py-1.4],"#79945d",2.5);
      }
      ctx.restore();
      const rocking = hot && !reducedMotion ? Math.sin(t * 6) * 3.7 : 0;
      lines([-16 + rocking, -22, 1 + rocking * 2, -65], "#6c4240", 3.5);
      lines([-12 + rocking, -22, 8 + rocking * 2, -66], "#ddb582", 2.7);
      ctx.strokeStyle = "#ffe3be"; ctx.lineWidth = 2.6;
      for (let i = 0; i < (hot ? 4 : 2); i++) {
        const drift = reducedMotion ? i / 4 : (t * (hot ? 0.52 : 0.28) + i * 0.26) % 1;
        const sx = -36 + i * 19, sy = -31 - drift * 32;
        ctx.globalAlpha = (1 - drift) * (hot ? 0.67 : 0.34);
        ctx.beginPath(); ctx.moveTo(sx,sy);
        ctx.bezierCurveTo(sx - 8, sy - 6, sx + 9, sy - 11, sx + 2, sy - 17); ctx.stroke();
      }
      ctx.restore();
    }
    function draw(t) {
      if (!ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const px = Math.max(1, Math.round(cw * dpr)), py = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== px || canvas.height !== py) { canvas.width = px; canvas.height = py; }
      const scale = Math.min(cw / 590, ch / 220);
      if (scale <= 0) return;
      const w = cw / scale, h = ch / scale;
      ctx.setTransform(px / w, 0, 0, py / h, 0, 0);
      const wall = ctx.createLinearGradient(0,0,w,h);
      wall.addColorStop(0,"#334659"); wall.addColorStop(0.52,"#2d3447"); wall.addColorStop(1,"#45404d");
      ctx.fillStyle = wall; ctx.fillRect(0,0,w,h);
      const wx = w * 0.09, wy = -4, ww = w * 0.38, wh = h * 0.59;
      ctx.fillStyle = "#182637"; ctx.fillRect(wx-4,wy,ww+8,wh+5);
      const sky=ctx.createLinearGradient(0,wy,0,wh); sky.addColorStop(0,"#263753"); sky.addColorStop(1,"#56677a");
      ctx.fillStyle=sky; ctx.fillRect(wx,wy,ww,wh);
      for (const [fx,fy,r] of stars) ellipse(wx+fx*ww,wy+10+fy*(wh-20),r,r,"#cae4e5");
      ellipse(wx+ww*0.69,wy+wh*0.33,11,11,"#f3dfaf");
      for (let i=0;i<9;i++) {
        const hh = 9 + ((i*17)%22);
        ctx.fillStyle = i%2 ? "#37495b" : "#344356";
        ctx.fillRect(wx+i*ww/9,wy+wh-hh,ww/9,hh);
      }
      ctx.fillStyle="#263044"; ctx.fillRect(wx+ww*0.46,wy,4,wh);
      ctx.fillRect(wx,wy+wh*0.54,ww,3); ctx.fillRect(wx-7,wy+wh,ww+14,5);
      const ground = h * 0.74;
      ctx.fillStyle="#4d4145"; ctx.fillRect(0,ground-4,w,h-ground+4);
      const wood=ctx.createLinearGradient(0,ground,0,h); wood.addColorStop(0,"#796059"); wood.addColorStop(1,"#5a4643");
      ctx.fillStyle=wood;ctx.fillRect(0,ground,w,h-ground);
      for (let i=0;i<3;i++) lines([0,ground+13+i*17,w,ground+10+i*17],"#644e4a",1.25);
      const cx=w*0.731, catW=Math.min(w*0.35,h*1.02), cy=ground-catW*0.28;
      const hot=held() && phase!=="done" && phase!=="ready";
      const glow=ctx.createRadialGradient(w*0.32,ground,2,w*0.32,ground,w*0.26);
      glow.addColorStop(0,hot?"#ffad5960":"#ffc16c27");glow.addColorStop(1,"#ffad5900");
      ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
      ellipse(cx,ground+7,catW*0.53,catW*0.063,"#443d45");
      const mood = phase==="warning"?"alert":phase==="awake"?"caught":phase==="done"?(winner?"happy":"caught"):"sleepy";
      const cat=api.drawCat || window.drawNurungji;
      if (typeof cat==="function") {ctx.save();cat(ctx,cx,cy,catW,mood,t);ctx.restore();}
      drawPot(w*0.30, ground+18, Math.min(w/510,h/166),t,hot);
      ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
      const mx=cx+catW*0.40,my=cy-catW*0.30;
      if(phase==="warning" || phase==="awake") {
        const ink=phase==="warning"?"#ffcb71":"#ffab97";
        lines([mx,my,mx+7,my-11],ink,3);
        lines([mx+8,my+5,mx+18,my-2],ink,3);
        lines([mx+11,my+13,mx+20,my+12],ink,3);
      } else if (mood==="sleepy") {
        for(let i=0;i<2;i++){
          const x=mx+i*10, y=my-i*13-(reducedMotion?0:Math.sin(t+i)*2);
          lines([x,y,x+7,y,x+1,y+7,x+8,y+7],"#baced7",2);
        }
      }
      ctx.restore();
    }

    const listeners = [];
    function on(target, name, fn, options) {
      target.addEventListener(name, fn, options);
      listeners.push(() => target.removeEventListener(name, fn, options));
    }
    function measure() {
      const box = canvas.getBoundingClientRect();
      cw = box.width; ch = box.height;
      draw(idleTime);
    }
    function tick(now) {
      frame = 0;
      if (disposed || document.hidden) return;
      const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.15);
      last = now;
      if (phase !== "ready" && phase !== "done") step(dt);
      if (!reducedMotion || held()) idleTime += dt;
      draw(idleTime);
      if (!disposed && phase !== "done") frame = requestAnimationFrame(tick);
    }
    function begin() {
      if (phase === "ready") {
        cue("sleeping"); last = null;
        sound(280,0.06);
      }
      updateHUD();
    }
    function release() {
      heldKey = false; heldPointer = null; toggled = false; seen = 0;
      updateHUD();
    }
    on(button,"pointerdown",e=>{
      if (phase==="done" || !e.isPrimary || e.button!==0) return;
      e.preventDefault();button.focus({preventScroll:true});
      heldPointer=e.pointerId;toggled=false;
      if (button.setPointerCapture) button.setPointerCapture(e.pointerId);
      begin();
    });
    const pointerUp=e=>{
      if (e.pointerId===heldPointer) {heldPointer=null; seen=0; updateHUD();}
    };
    on(button,"pointerup",pointerUp);
    on(button,"pointercancel",pointerUp);
    on(button,"lostpointercapture",pointerUp);
    on(button,"contextmenu",e=>e.preventDefault());
    on(button,"click",e=>{
      // Enter and assistive technology can operate the heat as an on/off switch.
      if (phase!=="done" && e.detail===0) {toggled=!toggled;begin();}
    });
    on(window,"keydown",e=>{
      if (phase==="done" || (e.code!=="Space" && e.key!==" ") || e.altKey || e.ctrlKey || e.metaKey) return;
      const other = e.target?.closest?.("input,textarea,select,a,button,[contenteditable=true]");
      if (other && other!==button) return;
      e.preventDefault();
      if (!e.repeat && !heldKey) {heldKey=true;toggled=false;begin();}
    });
    on(window,"keyup",e=>{
      if ((e.code==="Space" || e.key===" ") && heldKey) {e.preventDefault();heldKey=false;seen=0;updateHUD();}
    });
    on(window,"blur",release);
    on(document,"visibilitychange",()=>{
      if (document.hidden) {release();cancelAnimationFrame(frame);frame=0;last=null;}
      else if (!disposed && phase!=="done" && !frame) {last=null;frame=requestAnimationFrame(tick);}
    });
    const observer = typeof ResizeObserver==="function" ? new ResizeObserver(measure) : null;
    if (observer) observer.observe(canvas);
    else on(window,"resize",measure);
    cue("ready",flavor ? flavor + " · Hold while the cat sleeps. Release when the ears perk up." : cueCopy.ready);
    updateHUD();measure();
    frame=requestAnimationFrame(tick);
    return function cleanup() {
      disposed=true;
      cancelAnimationFrame(frame);clearTimeout(finishTimer);
      if (observer) observer.disconnect();
      for (const off of listeners) off();
      game.remove();
    };
  };
})();
