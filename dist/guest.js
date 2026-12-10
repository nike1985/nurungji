(() => {
  'use strict';

  function pick(ko, en, ja) {
    const lang = document.documentElement?.lang?.split('-')[0];
    return lang === 'en' ? en : lang === 'ja' ? ja : ko;
  }
  const el = name => document.getElementById('guest-' + name);
  const card = el('card'), canvas = el('cat'), stage = el('stage'), actions = el('actions');
  const title = el('title'), line = el('line'), notice = el('notice'), welcome = el('welcome');
  const start = el('start'), share = el('share'), exit = el('exit');
  const ctx = canvas.getContext('2d');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const firstTitle = title.textContent, firstLine = line.textContent, firstShare = share.textContent;
  const steps = [
    [
      pick('두 발을 바닥에', 'Feet on the floor', '両足を床につけて'),
      pick('누룽지가 배를 부풀려요. 의자에 편히 앉아 숨을 한 번 천천히 내쉬어 봐요.',
        'Watch Nurungji’s belly rise. Sit comfortably and breathe out slowly.',
        'ヌルンジのおなかがふくらみます。椅子に楽に座って、ゆっくり息を吐いてみましょう。'),
      'idle',
    ],
    [
      pick('어깨를 살짝 으쓱', 'A little shoulder shrug', '肩を軽く上げて'),
      pick('누룽지의 앞발처럼. 어깨를 편한 만큼 올렸다가 힘을 툭 빼요.',
        'As Nurungji lifts a paw, raise your shoulders as far as feels comfortable, then let them relax.',
        'ヌルンジが前足を上げたら、無理のないところまで肩を上げて、すとんと下ろしましょう。'),
      'shoulders',
    ],
    [
      pick('앞발 쭈우욱!', 'Stretch those paws!', '前足をぐーん！'),
      pick('누룽지와 두 팔을 편한 높이까지만 뻗었다가 무릎 위로 내려요.',
        'Stretch out your arms with Nurungji. Keep them at a comfortable height, then rest them in your lap.',
        'ヌルンジと一緒に両腕を楽な高さまで伸ばしてから、膝の上に戻しましょう。'),
      'stretch',
    ],
  ];
  let state = 'idle', active = false, kind = '', pose = 'loaf', poseStart = 0;
  let version = 0, frame = 0, lastPaint = -Infinity, delay = null, challenge = null, paw = null;
  const listeners = [], sessionListeners = [], phaseListeners = [];
  let mounted = false;

  function listen(bucket, target, name, fn, options) {
    target.addEventListener(name, fn, options);
    bucket.push(() => target.removeEventListener(name, fn, options));
  }
  function removeAll(bucket) {
    while (bucket.length) bucket.pop()();
  }
  function stopFrame() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function stopDelay() {
    if (delay) clearTimeout(delay.id);
    delay = null;
  }
  function resumeDelay() {
    if (!delay || delay.id !== null || document.hidden) return;
    const item = delay;
    item.started = performance.now();
    const id = setTimeout(() => {
      if (delay !== item || item.id !== id) return;
      delay = null;
      item.run();
    }, item.remaining);
    item.id = id;
  }
  function after(ms, run) {
    stopDelay();
    delay = { remaining: ms, started: 0, id: null, run };
    resumeDelay();
  }
  function stopPhase() {
    version++;
    stopFrame();
    stopDelay();
    removeAll(phaseListeners);
    if (challenge) {
      const dispose = challenge;
      challenge = null;
      dispose();
    }
    paw = null;
    stage.replaceChildren();
    actions.replaceChildren();
  }

  function pawPrint(x, y, size, alpha, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.fillStyle = 'rgba(255,226,177,' + alpha + ')';
    for (const [cx, cy, rx, ry] of [[0, 2, 7, 5], [-7, -5, 2.7, 3.7], [0, -8, 2.8, 4], [7, -5, 2.7, 3.7]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  function paint(now) {
    if (!ctx || !window.drawNurungji) return;
    const rect = canvas.getBoundingClientRect(), w = rect.width, h = rect.height;
    if (!w || !h) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const seconds = active && !motion.matches ? Math.max(0, (now - poseStart) / 1000) : 0.65;
    window.drawNurungji(ctx, w * .53, h * .59, Math.min(w * .81, h * 1.02), pose, seconds);
    if (paw) {
      const age = Math.max(0, (now - paw.tapped) / 1000);
      const x = paw.x * w, y = paw.y * h;
      const swing = motion.matches ? 0 : Math.sin(seconds * 5) * 3;
      const bump = motion.matches ? 0 : Math.max(0, 1 - age * 2) * 9;
      pawPrint(x - 26, y + 16, .68, .27, -.36);
      pawPrint(x - 13, y + 8, .85, .55, .23);
      pawPrint(x, y + swing - bump, 1.15, .94, -.16);
    }
  }
  function nextFrame() {
    const mine = version;
    const id = requestAnimationFrame(now => {
      if (mine === version && frame === id) animate(now);
    });
    frame = id;
  }
  function animate(now) {
    frame = 0;
    if (!mounted || !active || document.hidden || motion.matches) return;
    if (now - lastPaint >= 40) { paint(now); lastPaint = now; }
    nextFrame();
  }
  function refresh() {
    stopFrame();
    if (!mounted || document.hidden) return;
    paint(performance.now());
    if (active && !motion.matches) nextFrame();
  }
  function visibility() {
    if (document.hidden && delay && delay.id !== null) {
      clearTimeout(delay.id);
      delay.remaining = Math.max(0, delay.remaining - (performance.now() - delay.started));
      delay.id = null;
    } else resumeDelay();
    refresh();
  }
  function show(next, heading, text, mood) {
    stopPhase();
    state = next;
    card.dataset.state = next;
    title.textContent = heading;
    line.textContent = text;
    notice.replaceChildren();
    pose = mood;
    poseStart = performance.now();
    welcome.hidden = active;
    exit.hidden = !active;
    refresh();
  }
  function button(text, run) {
    const mine = version;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    actions.append(b);
    listen(phaseListeners, b, 'click', () => { if (active && mine === version) run(); });
  }

  function finish(completed) {
    if (!active) return;
    active = false;
    removeAll(sessionListeners);
    kind = '';
    show(completed ? 'farewell' : 'ended',
      completed ? pick('누룽지, 잘 놀다 가요!', 'Thanks for playing with me!', '遊んでくれてありがとう！')
        : pick('누룽지가 집으로 돌아갔어요', 'Nurungji has gone home', 'ヌルンジはおうちに帰りました'),
      completed ? pick('기지개도 켜고 물도 마셨네. 다음 친구에게 내 낮잠 편지도 전해 줄래?',
        'We had a stretch and a drink. Could you pass my nap letter on to a friend?',
        '一緒に伸びをして、お水も飲んだね。お昼寝の手紙、次のお友だちにも届けてくれる？')
        : pick('오늘 놀이는 여기까지. 다시 맡아줄 때 새 한 판을 시작해요.',
          'That’s it for today. Start a new round the next time you look after Nurungji.',
          '今日の遊びはここまで。またヌルンジを預かるときに、新しい遊びが始まります。'),
      completed ? 'happy' : 'loaf');
    share.textContent = completed
      ? pick('다음 친구에게 맡기기', 'Ask a friend to cat-sit', '次の友だちに預ける') : firstShare;
  }
  function water() {
    show('water', pick('마지막으로 물 한 모금', 'One last sip of water', '最後に、お水をひと口'),
      pick('누룽지는 물그릇 앞으로 갔어요. 당신도 물을 한 모금 마시고 알려 주세요.',
        'Nurungji is at the water bowl. Have a sip yourself, then let the cat know.',
        'ヌルンジは水入れの前にいます。あなたもお水をひと口飲んだら、教えてください。'), 'happy');
    button(pick('물 마셨어요', 'I had a sip', 'お水を飲んだよ'), () => finish(true));
  }
  function stretch(index) {
    const [name, direction, mood] = steps[index];
    show('stretch', name, (index + 1) + '/3 · ' + direction, mood);
    const advance = () => index + 1 === steps.length ? water() : stretch(index + 1);
    button(index + 1 === steps.length
      ? pick('물 마시러 가기', 'Time for water', 'お水を飲みに行く')
      : pick('다음 동작', 'Next stretch', '次の動きへ'), advance);
    after(5500, advance);
  }
  function mischief() {
    show('mischief', pick('앗, 앞발이다!', 'Here comes a paw!', 'あっ、前足が！'),
      pick('누룽지가 카드 안에서 발자국을 콕콕 찍어요. 잠깐 놀고 방금 그 놀이에 다시 도전해요.',
        'Nurungji is leaving paw prints all over the card. Play for a moment, then try the same game again.',
        'ヌルンジがカードにぺたぺた足あとをつけています。ちょっとじゃれたら、さっきの遊びにもう一度挑戦しましょう。'), 'paw');
    paw = { x: .67, y: .66, tapped: -Infinity };
    function point(event) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      paw.x = Math.max(.08, Math.min(.95, (event.clientX - rect.left) / rect.width));
      paw.y = Math.max(.13, Math.min(.87, (event.clientY - rect.top) / rect.height));
      if (motion.matches) paint(performance.now());
    }
    function tap() {
      paw.tapped = performance.now();
      line.textContent = pick('하이파이브 받았다냥! 아까 그 놀이, 한 번 더 해 보자.',
        'High five, meow! Let’s give that game another go.', 'ハイタッチだにゃ！ さっきの遊び、もう一度やってみよう。');
      paint(paw.tapped);
    }
    listen(phaseListeners, card, 'pointermove', point, { passive: true });
    listen(phaseListeners, card, 'pointerdown', event => { point(event); tap(); }, { passive: true });
    button(pick('앞발과 하이파이브', 'High-five the paw', '前足とハイタッチ'), tap);
    button(pick('다시 도전', 'Try again', 'もう一度挑戦'), play);
    refresh();
    after(3100, play);
  }
  function play() {
    show('challenge', kind === 'quiz' ? pick('누룽지의 수수께끼', 'Nurungji’s riddle', 'ヌルンジのなぞなぞ')
      : pick('반딧불이가 반짝!', 'A firefly!', 'ホタルがぴかり！'),
      kind === 'quiz' ? pick('누룽지가 앞발로 단서를 가려 놓았어요. 정답을 골라 주세요.',
        'Nurungji hid a clue under a paw. Read it and choose your answer.',
        'ヌルンジが前足の下にヒントを隠しました。読んで答えを選んでください。')
        : pick('누룽지가 반딧불이를 발견했어요. 같이 한 마리 잡아 봐요.',
          'Nurungji spotted a firefly. See if you can catch it together.',
          'ヌルンジがホタルを見つけました。一緒に一匹捕まえてみましょう。'), 'alert');
    const mine = version;
    if (!window.GuestChallenges || typeof window.GuestChallenges.start !== 'function') {
      finish(false);
      notice.textContent = pick('놀이를 불러오지 못했어요. 페이지를 새로 열어 주세요.',
        'The game couldn’t load. Please reopen the page.', '遊びを読み込めませんでした。ページを開き直してください。');
      return;
    }
    const dispose = window.GuestChallenges.start(stage, {
      kind, drawCat: window.drawNurungji,
      onResult(won) {
        if (!active || mine !== version) return;
        if (won) stretch(0); else mischief();
      },
    });
    if (typeof dispose === 'function') {
      if (mine === version) challenge = dispose; else dispose();
    }
  }
  function begin() {
    if (active) return;
    active = true;
    listen(sessionListeners, document, 'keydown', e => { if (e.key === 'Escape') finish(false); });
    listen(sessionListeners, document, 'visibilitychange', visibility);
    share.textContent = firstShare;
    kind = Math.random() < .5 ? 'quiz' : 'hunt';
    show('sleep', pick('새근새근, 낮잠 중', 'Shh, nap in progress', 'すやすや、お昼寝中'),
      pick('누룽지가 앞발을 쏙 접고 식빵을 구워요. 수염이 들썩이면 곧 깰 거예요.',
        'Nurungji has tucked both paws into a cozy cat loaf. Watch for a whisker twitch as the cat wakes up.',
        '前足をしまって、ヌルンジは香箱座り。ひげがぴくっとしたら、そろそろ目を覚まします。'), 'loaf');
    button(pick('깨워 보기', 'Wake the cat', '起こしてみる'), play);
    after(6200, play);
  }

  function shareUrl() {
    const shareBase = document.querySelector('meta[name="share-url"]')?.content
      || document.querySelector('link[rel="canonical"]')?.href || window.location.href;
    const url = new URL(shareBase);
    url.search = '';
    url.hash = '';
    return url.href;
  }
  async function sharePage() {
    const url = shareUrl(), mine = version;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error();
      await navigator.clipboard.writeText(url);
      if (mounted && mine === version) notice.textContent = pick('초대 링크를 복사했어요. 친구에게 보내 주세요.',
        'Invitation link copied. Send it to a friend.', '招待リンクをコピーしました。友だちに送ってください。');
    } catch {
      if (!mounted || mine !== version) return;
      const label = document.createElement('label'), input = document.createElement('input');
      label.textContent = pick('이 초대 링크를 복사해 주세요. ', 'Copy this invitation link. ', 'この招待リンクをコピーしてください。');
      input.readOnly = true;
      input.value = url;
      label.append(input);
      notice.replaceChildren(label);
      input.focus();
      input.select();
    }
  }
  function mount() {
    if (mounted) return;
    mounted = true;
    listen(listeners, start, 'click', begin);
    listen(listeners, share, 'click', sharePage);
    listen(listeners, exit, 'click', () => finish(false));
    listen(listeners, window, 'resize', refresh);
    listen(listeners, motion, 'change', refresh);
    show('idle', firstTitle, firstLine, 'loaf');
    share.textContent = firstShare;
  }
  function unmount() {
    mounted = false;
    active = false;
    kind = '';
    stopPhase();
    removeAll(sessionListeners);
    removeAll(listeners);
  }
  // A restored back-forward-cache page is a fresh invitation.
  window.addEventListener('pagehide', unmount);
  window.addEventListener('pageshow', event => { if (event.persisted) mount(); });
  mount();
})();
