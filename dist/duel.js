(() => {
  'use strict';

  const el = name => document.getElementById('duel-' + name);
  const field = el('field'), target = el('target'), gate = el('gate'), impact = el('impact');
  const timeBar = el('time'), canvas = el('cat'), headline = el('headline'), copy = el('copy');
  const status = el('status'), progress = el('progress'), results = el('results'), record = el('record');
  const start = el('start'), stop = el('stop'), share = el('share'), link = el('link');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lang = (document.documentElement.lang || 'ko').split('-')[0];
  const tr = (ko, en, ja) => lang === 'en' ? en : lang === 'ja' ? ja : ko;
  const count = 5;
  const aimHelp = tr('반딧불이와 고리가 겹칠 때 누르세요. 첫 금빛 고리는 안전하게 55점까지, 그냥 보내면 좁은 주황 고리는 100점까지! 터치 또는 Space·Enter.',
    'Tap the fly or ring as they cross, or press Space / Enter. Bank up to 55 at the first gold ring, or pass it untouched for a shot at 100 at the narrow orange ring.',
    'ホタルと輪が重なったらタップ、またはスペース・Enter。最初の金色の輪なら最大55点。手を出さずに見送ると、狭いオレンジの輪で最大100点！');
  const inPlayHelp = tr('금빛은 최대 55점, 그냥 보내면 주황은 100점. 고리 중심에서 터치·Space!',
    'Bank gold for up to 55, or pass for 100 at orange. Tap or press Space at the crossing.',
    '金は最大55点。見送ればオレンジで最大100点。輪の中心でタップ・スペース！');
  const reducedHint = tr('고리가 가득 찰 때가 최고점이에요.', 'Aim for a full ring for the highest score.', '輪の目盛りがいっぱいになる瞬間が最高点。');
  const quitNote = tr('탭을 옮기면 이번 판은 중단돼요.', 'Switching tabs ends the round.', 'タブを切り替えると、この対決は中断します。');
  const labels = {
    first: tr('금빛 고리 · 안전하게 55점', 'Gold ring · bank up to 55', '金の輪 · 手堅く最大55点'),
    risk: tr('승부수! 주황 고리 · 최대 100점', 'Risk shot! Orange ring · up to 100', '勝負！ オレンジの輪 · 最大100点'),
    rescue: tr('만회 기회! 주황 고리 · 최대 70점', 'Last chance! Orange ring · up to 70', '挽回のチャンス！ オレンジの輪 · 最大70点'),
    bonus: tr('잡았다! 빛꼬리를 한 번 더 · 최대 +15', 'Catch banked! Tag the light trail · up to +15', '捕まえた！ 光の尾でもう一度 · 最大＋15点'),
  };

  function decode(hash) {
    const m = /^#duel=([12])\.(0|[1-9]\d{0,9})\.([0-5])\.(0|[1-9]\d{0,3})$/.exec(hash);
    if (!m || m[0] !== hash) return null;
    const version = Number(m[1]), seed = Number(m[2]), hits = Number(m[3]), score = Number(m[4]);
    const max = version === 1 ? hits * 1000 : 100 * hits + 5 * hits * (hits - 1);
    if (seed > 0xffffffff || score > max || (version === 2 && score < hits)) return null;
    return { version, seed, hits, score };
  }

  const classic = decode(location.hash)?.version === 1;
  window.addEventListener('hashchange', () => {
    if ((decode(location.hash)?.version === 1) !== classic) location.reload();
    else if (!classic) load();
  });
  if (classic) { window.playClassicDuel(); return; }
  field.dataset.rules = 'chase';

  function makeCourse(seed) {
    let state = seed, startMs = 0;
    function random() {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ state >>> 15, 1 | state);
      x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
      return ((x ^ x >>> 14) >>> 0) / 0x100000000;
    }
    return Array.from({ length: count }, (_, i) => {
      const duration = 3500 - 75 * i + Math.floor(220 * random());
      const fly = { start: startMs, duration, flight: duration - 420,
        early: 725 + Math.floor(random() * 180), late: duration - 820 - Math.floor(random() * 260),
        wide: 285 - 17 * i, narrow: 194 - 13 * i, reverse: random() < .5,
        y0: .22 + .42 * random(), y1: .22 + .42 * random(), bend: (random() < .5 ? -1 : 1) * (.13 + .04 * random()),
        waves: 1 + (i >= 2 ? 1 : 0), };
      startMs += duration;
      return fly;
    });
  }

  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const css = (name, value) => field.style.setProperty(name, String(value));
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0;
  let invite, course, seed, roundAt, active = false, epoch = 0, frame = 0, index = -1;
  let swats, banked, finished, hits, points, combo, shotAt, effectUntil, messageUntil, scoreLink = '';
  let state = 'idle', mode = 'first', lastPaint = -Infinity;

  function measure() {
    const box = field.getBoundingClientRect();
    width = box.width; height = box.height;
    if (!ctx || !width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function position(fly, when) {
    const p = clamp(when / fly.flight, 0, 1);
    let x = .72 * p + .28 * p * p;
    if (fly.reverse) x = 1 - x;
    const y = fly.y0 + (fly.y1 - fly.y0) * p + fly.bend * Math.sin(p * fly.waves * Math.PI * 2);
    // Leave room for the full 48 px hit area, including on narrow phones.
    const mx = Math.min(.24, Math.max(.075, 27 / (width || 320)));
    const my = Math.min(.25, Math.max(.095, 27 / (height || 240)));
    return { x: mx + (1 - 2 * mx) * x, y: my + (1 - 2 * my) * clamp(y, 0, 1) };
  }

  function place(element, p) {
    element.style.left = (p.x * 100).toFixed(3) + '%';
    element.style.top = (p.y * 100).toFixed(3) + '%';
  }
  function fromStart(fly, now) { return now - roundAt - fly.start; }
  function currentMode(fly, elapsed) {
    if (!banked && elapsed <= fly.early + fly.wide) return 'first';
    return banked ? 'bonus' : swats === 2 ? 'risk' : 'rescue';
  }
  function windowFor(fly, m) {
    return m === 'first' ? [fly.early, fly.wide] : [fly.late, fly.narrow];
  }
  function setState(value) {
    state = field.dataset.state = value;
    target.dataset.ready = String(value === 'open');
  }
  function setMode(value) { mode = field.dataset.window = value; }

  function paint(fly, elapsed) {
    if (!ctx || !width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const w = width, h = height;
    if (fly) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const p = position(fly, fly.flight * i / 40);
        if (!i) ctx.moveTo(p.x * w, p.y * h); else ctx.lineTo(p.x * w, p.y * h);
      }
      ctx.setLineDash([2,5]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,239,181,.6)'; ctx.stroke();
      // Show the more valuable second crossing before the player commits to the first.
      if (mode === 'first' && !finished) {
        const p = position(fly, fly.late);
        ctx.setLineDash([4,5]); ctx.strokeStyle = '#ffa45f'; ctx.beginPath(); ctx.arc(w*p.x,h*p.y,21,0,Math.PI*2); ctx.stroke();
        ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe1b1';
        ctx.fillText('100', w*p.x, h*p.y+4);
      }
      ctx.restore();
    }
    if (window.drawNurungji) {
      const anchor = fly ? position(fly, motion.matches ? fly.early : Math.max(0, elapsed - 270)) : {x:.42};
      const size = Math.min(w * .29, h * .57);
      const x = clamp(w*anchor.x, size*.45, w-size*.45);
      const pose = state === 'result' || banked ? 'happy' : state === 'open' ? 'paw' : fly ? 'alert' : 'loaf';
      window.drawNurungji(ctx, x, h*.78, size, pose, fly && !motion.matches ? elapsed/1000 : .75);
    }
  }

  function hud() {
    text(progress, `${index+1}/${count} · ${tr('앞발', 'Swats', '前足')} ${swats} · ${tr('연속', 'Chain', '連続')} ${combo} · ${points}${tr('점',' pts','点')}`);
  }
  function announce(msg, now, hold = 0) { text(status,msg); messageUntil = now + hold; }
  function feedback(kind, p, now) {
    field.dataset.feedback = kind; effectUntil = now+490;
    impact.hidden = false; css('--swat-x', p.x*100+'%'); css('--swat-y', p.y*100+'%');
  }
  function loseFly(fly, now) {
    if (finished) return;
    finished = true;
    if (banked) {
      announce(tr('확보한 점수가 그대로 들어왔어요.', 'Your banked catch is safe.', '確保した点はそのまま！'), now, 650);
      return;
    }
    combo = 0;
    hud(); feedback('escape',position(fly,fly.flight),now);
    announce(tr('놓쳤다! 다음 불빛에서 연속 기록을 다시 시작해요.', 'It slipped away! Start a new chain on the next fly.', '逃げちゃった！ 次のホタルで連続記録に再挑戦。'),now,750);
    window.nurungjiDuelSound?.('escape');
  }
  function newFly(i, now) {
    index = i; swats = 2; banked = false; finished = false; shotAt = -Infinity;
    effectUntil = messageUntil = 0; field.dataset.feedback = ''; impact.hidden = true;
    setMode('first'); setState('chase'); hud();
  }

  function update(now) {
    if (!active) return;
    while (index < 0 || fromStart(course[index],now) >= course[index].duration) {
      if (index >= 0 && !finished) loseFly(course[index], now);
      if (index+1 === count) { finish(); return; }
      newFly(index+1,now);
    }
    const fly = course[index], elapsed = fromStart(fly,now);
    if (!finished && elapsed > fly.late + fly.narrow) loseFly(fly,now);
    const m = currentMode(fly, elapsed), [ideal, half] = windowFor(fly,m);
    const open = Math.abs(elapsed-ideal) <= half;
    setMode(m); setState(finished ? 'between' : open ? 'open' : 'chase');
    if (now >= effectUntil) { field.dataset.feedback=''; impact.hidden=true; }
    target.hidden = gate.hidden = finished; timeBar.hidden = false;
    const nextGate = position(fly,ideal);
    place(gate,nextGate);
    // Reduced motion retains discrete route checkpoints and both exact crossing times.
    const shownAt = motion.matches ? (open ? ideal : Math.floor(elapsed/450)*450) : elapsed;
    place(target,position(fly,shownAt));
    const approach = ideal - (m === 'first' ? 0 : fly.early + fly.wide);
    const charge = open ? 1 - .4 * Math.abs(ideal - elapsed) / half
      : .6 * clamp(1 - (ideal - half - elapsed) / Math.max(1, approach - half), 0, 1);
    const peak = open && Math.abs(ideal - elapsed) <= half * .24;
    field.dataset.peak = String(peak && !finished);
    css('--gate-charge', charge.toFixed(3));
    css('--fly-time',clamp(1 - elapsed/(fly.late+fly.narrow),0,1).toFixed(3));
    if (!finished && now >= messageUntil) {
      const cue = motion.matches && peak ? tr('정중앙! ', 'Dead center! ', 'ど真ん中！ ')
        : open ? tr('지금! ', 'Now! ', '今！ ') : '';
      text(status, cue + labels[m]);
    }
    if (now-lastPaint >= (motion.matches ? 100 : 40)) { paint(fly,shownAt); lastPaint=now; }
  }

  function requestFrame() {
    const ticket=epoch;
    frame = requestAnimationFrame(now => {
      if (epoch !== ticket || !active) return;
      frame = 0; update(now);
      if (active) requestFrame();
    });
  }

  function swat(pointer) {
    if (!active || document.hidden) return;
    const now = performance.now();
    update(now);
    if (!active || finished || !swats || now-shotAt < 170) return;
    const fly=course[index], elapsed=fromStart(fly,now), [ideal,half]=windowFor(fly,mode);
    const crossing=position(fly,ideal), moving=position(fly,elapsed);
    const aim=pointer || crossing;
    const distance=p => Math.hypot((aim.x-p.x)*width,(aim.y-p.y)*height);
    const nearest=Math.min(distance(crossing),distance(moving));
    const timing=Math.abs(elapsed-ideal);
    const shotMode=mode;
    shotAt=now; swats--;
    if (timing <= half && (!pointer || nearest <= 29)) {
      const cap={first:55,risk:100,rescue:70,bonus:15}[shotMode];
      const precision=1-timing/half;
      const value=Math.max(1,Math.round(cap*(.30+.70*precision)));
      const chain=banked ? 0 : combo*10;
      points += value+chain;
      if (!banked) { banked=true; hits++; combo++; }
      finished=shotMode!=='first' || swats===0;
      feedback('caught',aim,now);
      const name = {first:tr('확보!', 'Banked!', '確保！'),risk:tr('승부수 적중!', 'Risk paid off!', '大勝負、成功！'),rescue:tr('만회 성공!', 'Saved it!', '挽回成功！'),bonus:tr('빛꼬리까지!', 'Trail bonus!', '光の尾もキャッチ！')}[shotMode];
      const bonus=chain ? ` · ${tr('연속','chain','連続')} +${chain}` : '';
      announce(`${name} +${value}${bonus}`,now,730);
      window.nurungjiDuelSound?.(precision >= .84 ? 'perfect' : 'catch');
    } else {
      feedback('miss',aim,now);
      const hint=timing<=half ? tr('조금 옆이에요!', 'Just off target!', '少し横だった！') :
        elapsed<ideal ? tr('앞발이 빨랐어요!', 'Too early!', '早かった！') : tr('한발 늦었어요!', 'Just late!', 'あと一歩！');
      const outcome = swats ? tr(' 한 번 더!', ' One swat left!', ' あと1回！')
        : banked ? tr(' 잡은 기록은 지켰어요.', ' You kept the catch.', ' 捕獲は確定！')
        : tr(' 반딧불이가 달아났어요.', ' That fly escaped.', ' ホタルが逃げちゃった。');
      announce(hint + outcome, now, 660);
      window.nurungjiDuelSound?.('miss');
      if (!swats) {
        if (!banked) { combo=0; }
        finished=true;
      }
    }
    hud(); update(now);
  }

  function end() {
    epoch++; active=false;
    cancelAnimationFrame(frame); frame=0;
    target.hidden=gate.hidden=impact.hidden=timeBar.hidden=stop.hidden=true;
    start.hidden=false;
    field.dataset.feedback='';
    field.dataset.peak='false';
    start.textContent=tr('같은 코스 다시 뛰기','Replay this chase','同じコースに再挑戦');
  }
  function summary(entry) {
    return `${entry.hits}/${count}${tr('마리',' caught','匹')} · ${entry.score}${tr('점',' pts','点')}`;
  }
  const scoreLabel=tr('내 기록 · ','Your score · ','あなたの記録 · ');
  const friendLabel=tr('친구 기록 · ','Friend’s score · ','友だちの記録 · ');
  function finish() {
    const restore=field.contains(document.activeElement) || document.activeElement===stop;
    end(); setState('result');
    const diff=invite ? hits-invite.hits || points-invite.score : 0;
    const verdict=!invite ? tr('오늘의 사냥 기록!', 'Chase complete!', '今日の狩りの記録！') : diff>0 ? tr('내가 이겼어요!', 'You won!', 'あなたの勝ち！') : diff<0 ? tr('친구가 이겼어요!', 'Your friend won!', '友だちの勝ち！') : tr('무승부!', 'A tie!', '引き分け！');
    headline.textContent=verdict;
    results.textContent=[verdict,scoreLabel+summary({hits,score:points}),...(invite ? [friendLabel+summary(invite)] : [])].join('\n');
    results.hidden=share.hidden=false;
    const url=new URL(document.querySelector('meta[name="share-url"]')?.content || document.querySelector('link[rel="canonical"]').href);
    url.search=''; url.hash=`duel=2.${seed}.${hits}.${points}`; scoreLink=url.href;
    copy.textContent=tr('잡은 수가 같으면 점수가 높은 쪽이 이겨요. 둘 다 같으면 무승부!', 'Most catches wins, then the higher score. Match both for a tie!', '捕まえた数が同じなら点数で勝負。両方同じなら引き分け！');
    text(status,tr('친구에게 같은 추격 코스를 보내 보세요.', 'Send this chase to a friend.', '同じ追跡コースを友だちに送ろう。'));
    paint(null,0);
    if (restore) start.focus({preventScroll:true});
  }
  function begin() {
    if (active || document.hidden) return;
    epoch++; active=true; hits=points=combo=0; index=-1; scoreLink=''; roundAt=performance.now();
    results.hidden=share.hidden=link.hidden=start.hidden=true; stop.hidden=false;
    headline.textContent=tr('누룽지가 몰아준다!', 'Nurungji is herding them!', 'ヌルンジが追い込むよ！');
    copy.textContent=inPlayHelp + (motion.matches ? ' ' + reducedHint : '');
    measure(); update(roundAt); requestFrame(); field.focus({preventScroll:true});
  }
  function cancel(msg) {
    if (!active) return;
    const restore=field.contains(document.activeElement) || document.activeElement===stop;
    end(); setState('cancelled'); banked=false; paint(null,0);
    progress.textContent=''; status.textContent=msg;
    if (restore && !document.hidden) start.focus({preventScroll:true});
  }
  function load() {
    end(); setState('idle'); banked=false; scoreLink='';
    invite=decode(location.hash);
    seed=invite ? invite.seed : crypto.getRandomValues(new Uint32Array(1))[0];
    course=makeCourse(seed); setMode('first');
    record.textContent=invite ? friendLabel+summary(invite) : tr('첫 도전자 차례','Set the first score','最初の挑戦者の番');
    headline.textContent=tr('반딧불이 추격전','Firefly Chase','ホタル追跡戦');
    copy.textContent=aimHelp + (motion.matches ? ' ' + reducedHint : '');
    status.textContent=location.hash && !invite ? tr('기록을 읽을 수 없어 새 코스로 시작해요.', 'Invalid score link. A fresh course is ready.', '記録を読み取れないので、新しいコースで遊べます。') : quitNote;
    progress.textContent=tr('5마리 · 두 번의 앞발', '5 fireflies · 2 swats each', 'ホタル5匹 · 各2回');
    results.hidden=share.hidden=link.hidden=true; start.textContent=tr('추격 시작','Start chase','追跡スタート');
    measure(); paint(null,0);
  }
  start.addEventListener('click',begin);
  const quit=()=>cancel(tr('추격을 멈췄어요. 같은 판으로 다시 시작할 수 있어요.', 'Chase stopped. Replay the same course any time.', '追跡を中断しました。同じコースで再挑戦できます。'));
  stop.addEventListener('click',quit);
  field.addEventListener('pointerdown', e => {
    if (!active || e.button!==0 || e.isPrimary===false) return;
    const box=field.getBoundingClientRect();
    if (!box.width || !box.height) return;
    e.preventDefault();
    field.focus({preventScroll:true});
    swat({x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height});
  });
  target.addEventListener('click',e => { if (e.detail===0) swat(null); });
  field.addEventListener('keydown',e => {
    if (!active || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || ![' ','Spacebar','Enter'].includes(e.key)) return;
    e.preventDefault(); if (!e.repeat) swat(null);
  });
  document.addEventListener('keydown',e=>{if (active && e.key==='Escape') {e.preventDefault(); quit();}});
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) cancel(quitNote); });
  window.addEventListener('pagehide',quit);
  window.addEventListener('resize',()=>{ measure(); if (active) update(performance.now()); else paint(null,0); });
  share.addEventListener('click',async()=>{
    if (!scoreLink) return;
    const ticket=epoch;
    try {
      await navigator.clipboard.writeText(scoreLink);
      if (ticket===epoch) status.textContent=tr('기록 링크를 복사했어요!', 'Score link copied!', '記録リンクをコピーしました！');
    } catch {
      if (ticket!==epoch) return;
      link.value=scoreLink; link.hidden=false; link.focus(); link.select();
      status.textContent=tr('이 링크를 복사해 친구에게 보내 주세요.', 'Copy this link to challenge a friend.', 'このリンクをコピーして友だちに送ってね。');
    }
  });
  load();
})();
