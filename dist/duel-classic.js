window.playClassicDuel = function () {
  'use strict';

  const el = name => document.getElementById('duel-' + name);
  const field = el('field'), target = el('target'), canvas = el('cat');
  const start = el('start'), stop = el('stop'), share = el('share'), link = el('link');
  const headline = el('headline'), copy = el('copy'), status = el('status');
  const progress = el('progress'), results = el('results'), record = el('record');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const language = (document.documentElement.lang || 'ko').split('-')[0];
  function tr(ko, en, ja) {
    return language === 'en' ? en : language === 'ja' ? ja : ko;
  }
  const flyCount = 5, catchMs = 1000, restMs = 600;
  const instructions = tr('금빛 고리가 뜨면 반딧불이를 터치하거나 Space / Enter를 눌러요. 한 마리에 기회는 한 번! 다른 탭으로 옮기면 이번 판은 중단돼요.', 'Tap the firefly or press Space / Enter when its golden ring appears. One try per firefly. Switching tabs ends the round.', '金色の輪が出たら、ホタルをタップするかスペース／Enterを押してね。チャンスは1匹につき1回。別のタブに移ると中断します。');
  let opponent, seed, course, scoreLink, active = false, timer = null, frame = null;
  let version = 0, phase, index, hits, total, cueAt, trialAt, lastPaint = 0;

  function readRecord(hash) {
    const m = /^#duel=1\.(0|[1-9]\d{0,9})\.([0-5])\.(0|[1-9]\d{0,3})$/.exec(hash);
    if (!m || m[0] !== hash) return null;
    const seed = Number(m[1]), hits = Number(m[2]), total = Number(m[3]);
    return seed <= 0xffffffff && total <= hits * catchMs ? { seed, hits, total } : null;
  }

  function makeCourse(initial) {
    let state = initial;
    function random() {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ state >>> 15, 1 | state);
      x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
      return ((x ^ x >>> 14) >>> 0) / 0x100000000;
    }
    return Array.from({ length: flyCount }, () => ({
      wait: 1500 + Math.floor(random() * 900),
      x: 15 + Math.floor(random() * 71), y: 21 + Math.floor(random() * 41),
    }));
  }

  function summary(entry) {
    return tr(
      `${entry.hits} / ${flyCount}마리 · 반응 합계 ${entry.total} ms`,
      `${entry.hits} / ${flyCount} caught · total reaction time ${entry.total} ms`,
      `${entry.hits} / ${flyCount}匹 · 合計反応時間 ${entry.total} ms`
    );
  }

  function setPhase(value) {
    phase = value;
    field.dataset.state = value;
    target.dataset.ready = String(value === 'catch');
    target.hidden = value !== 'wait' && value !== 'catch';
  }

  function paint(now) {
    if (!window.drawNurungji) return;
    const { width: w, height: h } = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!w || !h || !ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const fly = active ? course[index] : null;
    const size = Math.min(w * .42, h * .78);
    let x = w * .42, y = h * .62;
    if (fly) {
      const approach = motion.matches ? 1 : Math.min(1, (now - trialAt) / fly.wait);
      const corner = w * fly.x / 100 + (fly.x < 50 ? 1 : -1) * size * .31;
      x += (corner - x) * approach;
      if (!motion.matches && approach < 1) y -= Math.abs(Math.sin(approach * Math.PI * 4)) * h * .035;
    }
    const pose = phase === 'result' ? 'happy' : phase === 'catch' ? 'paw' : fly ? 'alert' : 'idle';
    window.drawNurungji(ctx, x, y, size, pose, active && !motion.matches ? (now - trialAt) / 1000 : .6);
  }

  function animate() {
    if (!active || motion.matches || frame !== null) return;
    const mine = version;
    frame = requestAnimationFrame(now => {
      if (mine !== version) return;
      frame = null;
      if (now - lastPaint >= 45) { paint(now); lastPaint = now; }
      animate();
    });
  }

  function after(ms, action) {
    const mine = version;
    timer = setTimeout(() => {
      if (mine !== version || !active) return;
      timer = null;
      action();
    }, ms);
  }

  function endRound() {
    version++;
    active = false;
    clearTimeout(timer);
    if (frame !== null) cancelAnimationFrame(frame);
    timer = frame = null;
    stop.hidden = true;
    start.hidden = false;
    start.textContent = tr('같은 판 다시 도전', 'Replay this course', '同じコースでもう一度');
  }

  function playControlsFocused() {
    return stop === document.activeElement || field.contains(document.activeElement);
  }

  function finish() {
    const restoreFocus = playControlsFocused();
    endRound();
    setPhase('result');
    const mine = { hits, total };
    const margin = opponent ? hits - opponent.hits || opponent.total - total : 0;
    let verdict;
    if (!opponent) verdict = tr('첫 기록을 만들었어요!', 'Your first score!', '最初の記録ができたよ！');
    else if (margin > 0) verdict = tr('내가 이겼어요!', 'You won!', 'あなたの勝ち！');
    else if (margin < 0) verdict = tr('친구가 이겼어요!', 'Your friend won!', '友だちの勝ち！');
    else verdict = tr('무승부!', 'A tie!', '引き分け！');
    headline.textContent = verdict;
    copy.textContent = tr('먼저 잡은 마릿수를 겨루고, 같으면 반응 시간 합계가 짧은 쪽이 이겨요.', 'Most catches wins. If you caught the same number, the shorter total reaction time wins.', '捕まえた数が多い方の勝ち。同じ数なら、合計反応時間が短い方の勝ちだよ。');
    const lines = [verdict, tr('내 기록 · ', 'Your score · ', 'あなたの記録 · ') + summary(mine)];
    if (opponent) lines.push(tr('친구 기록 · ', 'Friend’s score · ', '友だちの記録 · ') + summary(opponent));
    results.textContent = lines.join('\n');
    results.hidden = false;
    const shareBase = document.querySelector('meta[name="share-url"]')?.content
      || document.querySelector('link[rel="canonical"]').href;
    const url = new URL(shareBase);
    url.search = '';
    url.hash = `duel=1.${seed}.${hits}.${total}`;
    scoreLink = url.href;
    share.hidden = false;
    status.textContent = tr('친구에게 기록을 보내면 같은 다섯 마리에 도전할 수 있어요.', 'Send your score so a friend can try the same five fireflies.', '記録を送ると、友だちも同じ5匹に挑戦できるよ。');
    paint(performance.now());
    if (restoreFocus) start.focus({ preventScroll: true });
  }

  function nextTrial() {
    if (++index === flyCount) { finish(); return; }
    const fly = course[index];
    trialAt = performance.now();
    setPhase('wait');
    progress.textContent = `${index + 1} / ${flyCount} · ${tr('잡은 수', 'Caught', '捕獲数')} ${hits}`;
    status.textContent = tr('살금살금… 누룽지가 몰고 있어요. 고리를 기다려요.', 'Nurungji is creeping closer… Wait for the ring.', 'そろりそろり…ヌルンジが追い込んでいるよ。輪が出るまで待ってね。');
    target.style.left = fly.x + '%';
    target.style.top = fly.y + '%';
    paint(trialAt);
    after(fly.wait, () => {
      if (phase === 'wait') {
        setPhase('catch');
        status.textContent = tr('지금! 금빛 고리를 잡아요.', 'Now! Catch the golden ring.', '今だ！ 金色の輪を狙って。');
        cueAt = performance.now();
        if (motion.matches) paint(cueAt);
      }
      after(catchMs, () => {
        if (phase === 'catch') {
          setPhase('between');
          status.textContent = tr('휘리릭, 반딧불이가 날아갔어요!', 'Whoosh! That firefly got away.', 'ひらり、ホタルが逃げちゃった！');
        }
        after(restMs, nextTrial);
      });
    });
  }

  function attempt() {
    if (!active || document.hidden || (phase !== 'wait' && phase !== 'catch')) return;
    if (phase === 'wait') status.textContent = tr('앗, 너무 빨랐어요. 반딧불이가 눈치챘어요!', 'Too soon! The firefly spotted you.', 'あっ、早すぎた！ ホタルに気づかれちゃった。');
    else {
      const elapsed = Math.max(0, performance.now() - cueAt);
      if (elapsed > catchMs) status.textContent = tr('아깝다! 고리가 먼저 사라졌어요.', 'So close! The ring just disappeared.', '惜しい！ 輪が先に消えちゃった。');
      else {
        const ms = Math.round(elapsed);
        hits++; total += ms;
        progress.textContent = `${index + 1} / ${flyCount} · ${tr('잡은 수', 'Caught', '捕獲数')} ${hits}`;
        status.textContent = `${tr('잡았다! 누룽지와 하이파이브', 'Caught it! High five, Nurungji', '捕まえた！ ヌルンジとハイタッチ')} · ${ms} ms`;
      }
    }
    setPhase('between');
    field.focus({ preventScroll: true });
  }

  function begin() {
    if (active || document.hidden) return;
    version++;
    active = true;
    index = -1; hits = 0; total = 0; scoreLink = '';
    results.hidden = share.hidden = link.hidden = start.hidden = true;
    stop.hidden = false;
    headline.textContent = tr('누룽지와 반딧불이 사냥', 'Firefly hunt with Nurungji', 'ヌルンジとホタル探し');
    copy.textContent = instructions;
    nextTrial();
    field.focus({ preventScroll: true });
    animate();
  }

  function cancel(message) {
    if (!active) return;
    const restoreFocus = playControlsFocused();
    endRound();
    setPhase('cancelled');
    headline.textContent = tr('반딧불이가 잠시 쉬어요', 'The fireflies are taking a break', 'ホタルはひと休み');
    status.textContent = message;
    progress.textContent = '';
    paint(performance.now());
    if (restoreFocus && !document.hidden) start.focus({ preventScroll: true });
  }

  function load() {
    endRound();
    setPhase('idle');
    opponent = readRecord(location.hash);
    seed = opponent ? opponent.seed : crypto.getRandomValues(new Uint32Array(1))[0];
    course = makeCourse(seed);
    scoreLink = '';
    record.textContent = opponent ? tr('친구 기록 · ', 'Friend’s score · ', '友だちの記録 · ') + summary(opponent) : tr('첫 도전자 차례', 'Set the first score', '最初の挑戦者の番');
    headline.textContent = opponent ? tr('친구 기록을 이길 수 있을까?', 'Can you beat your friend?', '友だちの記録を超えられるかな？') : tr('누가 더 빨리 잡을까?', 'Who can catch them faster?', 'どちらが早く捕まえるかな？');
    copy.textContent = instructions;
    status.textContent = location.hash && !opponent ? tr('기록 링크를 읽을 수 없어 새 코스로 시작해요.', 'This score link could not be read. You can play a new course.', '記録リンクを読み取れませんでした。新しいコースで遊べます。') : tr('준비되면 한 판 시작하세요.', 'Start a round when you’re ready.', '準備ができたらスタート！');
    progress.textContent = tr(`반딧불이 ${flyCount}마리`, `${flyCount} fireflies`, `ホタル ${flyCount}匹`);
    results.hidden = share.hidden = link.hidden = true;
    start.textContent = tr('대결 시작', 'Start the duel', '対決スタート');
    paint(performance.now());
  }

  start.addEventListener('click', begin);
  stop.addEventListener('click', () => cancel(tr('이번 판을 그만뒀어요. 같은 코스로 다시 시작할 수 있어요.', 'Round stopped. You can restart the same course.', '中断しました。同じコースでやり直せます。')));
  target.addEventListener('pointerdown', e => {
    if (e.button === 0 && e.isPrimary !== false) attempt();
  });
  // A keyboard or assistive-technology click has no preceding pointer press.
  target.addEventListener('click', e => { if (!e.detail) attempt(); });
  field.addEventListener('keydown', e => {
    if (!active || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey ||
        ![' ', 'Spacebar', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    if (!e.repeat) attempt();
  });
  document.addEventListener('keydown', e => {
    if (active && e.key === 'Escape') { e.preventDefault(); cancel(tr('이번 판을 그만뒀어요.', 'You stopped this round.', 'この対決を終了しました。')); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel(tr('다른 탭으로 옮겨 이번 판이 중단됐어요. 같은 코스로 다시 시작할 수 있어요.', 'Switching tabs ended the round. You can restart the same course.', '別のタブに移ったため中断しました。同じコースで再挑戦できます。'));
  });
  window.addEventListener('pagehide', () => cancel(tr('이번 판을 중단했어요.', 'Round interrupted.', '対決を中断しました。')));
  window.addEventListener('hashchange', load);
  window.addEventListener('resize', () => paint(performance.now()));
  share.addEventListener('click', async () => {
    if (!scoreLink) return;
    const url = scoreLink, mine = version;
    try {
      await navigator.clipboard.writeText(url);
      if (mine === version) status.textContent = tr('내 기록 링크를 복사했어요. 친구에게 보내 주세요.', 'Your score link was copied. Send it to a friend!', '記録リンクをコピーしたよ。友だちに送ってね。');
    } catch {
      if (mine !== version) return;
      link.value = url; link.hidden = false; link.focus(); link.select();
      status.textContent = tr('아래 링크를 복사해서 친구에게 보내 주세요.', 'Copy the link below and send it to a friend.', '下のリンクをコピーして友だちに送ってね。');
    }
  });
  const sound = el('sound');
  if (sound) sound.hidden = true;
  field.dataset.rules = 'classic';
  field.setAttribute('aria-label', instructions);
  load();
};
