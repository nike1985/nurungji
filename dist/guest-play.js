/* One local challenge per guest panel; the host owns consent, retries and exit. */
(() => {
  'use strict';
  const styles = `
  .gp-challenge{width:100%;min-width:0;color:#fff3dc;background:#263733;border:1px solid #59685b;border-radius:16px;overflow:hidden;text-align:left;isolation:isolate;font:500 15px/1.5 "Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif}
  .gp-challenge *{box-sizing:border-box}
  .gp-challenge .gp-body{padding:14px 17px 17px}
  .gp-challenge .gp-heading,.gp-challenge .gp-question{margin:0;color:#fff1d6;font-family:inherit;font-weight:750;font-size:clamp(17px,2.8vw,21px);line-height:1.42}
  .gp-challenge .gp-status{margin:5px 0 0;color:#c3d5be;line-height:1.52;min-height:1.5em}
  .gp-challenge[data-phase=catch] .gp-status{color:#ffe394;font-weight:700}
  .gp-challenge .gp-board{display:block;position:relative;overflow:hidden;height:clamp(178px,31vw,252px);background:radial-gradient(ellipse at 19% 76%,#567a70 0,transparent 48%),linear-gradient(150deg,#253449,#263b47 66%,#455d57);border-bottom:1px solid #748775}
  .gp-challenge .gp-board:focus-visible,.gp-challenge button:focus-visible{outline:3px solid #ffe3a2;outline-offset:-4px}
  .gp-challenge .gp-moon{position:absolute;top:12%;left:13%;width:33px;height:33px;border-radius:50%;box-shadow:-6px 5px 0 #f4d39a;transform:rotate(-16deg);pointer-events:none}
  .gp-challenge .gp-night{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 33% 17%,#e3e7c5 0 1px,transparent 2px),radial-gradient(circle at 47% 32%,#f7d59d 0 1.5px,transparent 2.5px),radial-gradient(circle at 71% 19%,#c5d7be 0 1px,transparent 2px),radial-gradient(circle at 85% 40%,#e7c48b 0 1px,transparent 2px),radial-gradient(circle at 10% 53%,#cbdcc3 0 1px,transparent 2px)}
  .gp-challenge .gp-sill{position:absolute;inset:78% 0 0;pointer-events:none;border-top:3px solid #d3a77e;background:repeating-linear-gradient(178deg,transparent 0 17px,#9e735c66 18px 19px,transparent 20px 25px),linear-gradient(#a77e60,#74594c)}
  .gp-challenge .gp-cat{position:absolute;transform:translate(-50%,-50%);width:clamp(91px,27%,155px);height:auto;aspect-ratio:320/252;pointer-events:none}
  .gp-challenge .gp-target{position:absolute;display:grid;place-items:center;width:51px;height:51px;min-width:0;min-height:0;padding:0;border:2px solid transparent;border-radius:50%;background:transparent;box-shadow:none;transform:translate(-50%,-50%);cursor:pointer;touch-action:manipulation;color:inherit}
  .gp-challenge[data-phase=catch] .gp-target{border-color:#ffdc85;background:#715d2b99;box-shadow:0 0 0 4px #ebc66c44,0 0 18px #f0c86c75}
  .gp-challenge .gp-fly{position:relative;display:block;width:14px;height:24px;border-radius:50% 50% 55% 55%;transform:rotate(-19deg);border:1.6px solid #4f4833;background:linear-gradient(#43493a 0 42%,#e8c550 45%,#fff1a0 95%);box-shadow:0 3px 8px #f5d46d7a}
  .gp-challenge .gp-fly:before,.gp-challenge .gp-fly:after{content:"";position:absolute;top:0;width:13px;height:9px;border:1px solid #658d7c;background:#d2eee1;border-radius:75% 75% 35% 70%;transform-origin:right bottom}
  .gp-challenge .gp-fly:before{right:8px;transform:rotate(var(--wing,18deg))}
  .gp-challenge .gp-fly:after{left:8px;transform:scaleX(-1) rotate(var(--wing,18deg));transform-origin:30% 50%}
  .gp-challenge .gp-trail{position:absolute;pointer-events:none;display:block;width:18px;height:16px;transform:translate(9px,9px) rotate(-17deg);opacity:.7;background:radial-gradient(ellipse at 50% 69%,#ffd8a5 0 22%,transparent 26%),radial-gradient(ellipse at 19% 39%,#ffd8a5 0 10%,transparent 14%),radial-gradient(ellipse at 49% 24%,#ffd8a5 0 11%,transparent 15%),radial-gradient(ellipse at 78% 40%,#ffd8a5 0 10%,transparent 14%)}
  .gp-challenge .gp-trail[hidden]{display:none}
  .gp-challenge .gp-paper{display:flex;align-items:center;gap:14px;padding:11px 18px 11px 9px;background:repeating-linear-gradient(0deg,#a17d5720 0 1px,transparent 1px 25px),#f4e5c7;border-bottom:3px solid #cfb486;color:#493b32}
  .gp-challenge .gp-portrait{flex:0 0 auto;width:clamp(65px,17vw,100px);height:auto}
  .gp-challenge .gp-paper b{font-size:12px;letter-spacing:.06em;color:#686544}
  .gp-challenge .gp-clue{margin:4px 0 0;font-weight:650;font-size:clamp(16px,2.9vw,21px);line-height:1.55;overflow-wrap:anywhere}
  .gp-challenge .gp-answers{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
  .gp-challenge button.gp-answer{flex:1 1 78px;min-width:0;min-height:44px;padding:8px 9px;border:1px solid #768d78;border-radius:9px;background:#3b5148;color:#fff3dc;cursor:pointer;font-family:inherit;font-size:15px;font-weight:650;line-height:1.35;touch-action:manipulation}
  .gp-challenge .gp-answer:hover,.gp-challenge .gp-answer:focus-visible{background:#506b58}
  .gp-challenge .gp-answer[aria-pressed=true]{background:#e8d39b;color:#382d24}
  @media(max-width:365px){.gp-challenge .gp-body{padding:11px 12px 13px}.gp-challenge .gp-paper{gap:5px;padding-right:12px}.gp-challenge .gp-answer{flex-basis:68px}}
  `;

  function pick(ko, en, ja) {
    const lang = document.documentElement?.lang?.split('-')[0];
    return lang === 'en' ? en : lang === 'ja' ? ja : ko;
  }

  // Each translation holds the clue, question, correct answer, and two other choices.
  const questions = [
    [
      ['“딸랑”은 한 번, “야옹”은 두 번. 이게 오늘의 초인종 암호야.', '두 번 해야 하는 소리는?', '야옹', '딸랑', '골골'],
      ['One ding and two meows. That’s today’s secret doorbell code.', 'Which sound do you make twice?', 'Meow', 'Ding', 'Purr'],
      ['「チリン」が1回、「ニャー」が2回。これが今日の玄関の合図だよ。', '2回鳴らす音はどれ？', 'ニャー', 'チリン', 'ゴロゴロ']
    ],
    [
      ['별무늬 잔에는 우유를, 달무늬 잔에는 물을 따랐어.', '누룽지가 우유를 마실 잔은?', '별무늬 잔', '달무늬 잔', '줄무늬 잔'],
      ['I poured milk into the cup with stars and water into the cup with moons.', 'Which cup holds Nurungji’s milk?', 'The one with stars', 'The one with moons', 'The one with stripes'],
      ['星柄のカップには牛乳を、月柄のカップには水を注いだよ。', 'ヌルンジが牛乳を飲むのはどのカップ？', '星柄のカップ', '月柄のカップ', 'しま柄のカップ']
    ],
    [
      ['창가에 주먹밥 두 개를 뒀는데, 내 앞발이 하나 더 올려놨지.', '창가의 주먹밥은 모두 몇 개?', '세 개', '두 개', '네 개'],
      ['There were two rice balls on the windowsill. I nudged one more up there with my paw.', 'How many rice balls are on the windowsill now?', 'Three', 'Two', 'Four'],
      ['窓辺におにぎりが2個。そこに前足でもう1個のせたよ。', '窓辺のおにぎりは全部で何個？', '3個', '2個', '4個']
    ],
    [
      ['왼쪽부터 김, 달걀, 파 순서로 놓았어. 내 앞발은 가운데를 콕!', '누룽지가 짚은 재료는?', '달걀', '김', '파'],
      ['I lined them up from left to right. Seaweed, an egg, then a green onion. I tapped the middle one with my paw!', 'Which ingredient did Nurungji tap?', 'Egg', 'Seaweed', 'Green onion'],
      ['左から海苔、卵、ねぎの順に並べたよ。前足で真ん中をちょん！', 'ヌルンジが前足で触った食材はどれ？', '卵', '海苔', 'ねぎ']
    ],
    [
      ['내 꼬리 박자는 “톡, 탁, 톡”. 딱 세 번만 치는 거야.', '두 번째 박자는 어떤 소리?', '탁', '톡', '쿵'],
      ['My tail goes tap, thwack, tap. Just three beats.', 'What sound did the second beat make?', 'Thwack', 'Tap', 'Thud'],
      ['しっぽで「トン、パン、トン」。ちょうど3回たたくよ。', '2回目はどんな音？', 'パン', 'トン', 'ドン']
    ],
    [
      ['간식통은 파란 끈으로 묶었어. 빨간 끈은 내 장난감이야.', '간식통을 열려면 어떤 끈을 풀까?', '파란 끈', '빨간 끈', '노란 끈'],
      ['I tied the treat tin shut with blue string. The red string is my toy.', 'Which string opens the treat tin?', 'Blue string', 'Red string', 'Yellow string'],
      ['おやつの缶は青いひもで結んだよ。赤いひもはぼくのおもちゃ。', 'おやつの缶を開けるには、どのひもをほどく？', '青いひも', '赤いひも', '黄色いひも']
    ]
  ];

  const active = new WeakMap();
  function start(root, options = {}) {
    if (!root || typeof root.appendChild !== 'function') throw new TypeError(pick(
      '도전 화면을 넣을 영역이 필요해요.', 'A container is required for the challenge.', 'チャレンジを表示する要素が必要です。'));
    const previous = active.get(root);
    if (previous) previous();
    const doc = root.ownerDocument || document;
    const win = doc.defaultView || window;
    const kind = ['hunt','quiz'].includes(options.kind) ? options.kind : Math.random() < .5 ? 'hunt' : 'quiz';
    const drawCat = options.drawCat || win.drawNurungji;
    const mount = doc.createElement('section');
    mount.className = 'gp-challenge';
    mount.dataset.kind = kind;
    const style = doc.createElement('style');
    style.textContent = styles;
    mount.appendChild(style);
    root.appendChild(mount);
    const removers = [];
    let closed = false, resolved = false;

    function element(tag, className, parent, text) {
      const node = doc.createElement(tag);
      node.className = className;
      if (text) node.textContent = text;
      parent.appendChild(node);
      return node;
    }
    function on(node, name, handler) {
      node.addEventListener(name, handler);
      removers.push(() => node.removeEventListener(name, handler));
    }
    function clean() {
      while (removers.length) removers.pop()();
    }
    function dispose() {
      if (closed) return;
      closed = true; clean();
      if (mount.parentNode) mount.parentNode.removeChild(mount);
      if (active.get(root) === dispose) active.delete(root);
    }
    active.set(root, dispose);
    function finish(won) {
      if (closed || resolved) return;
      resolved = true;
      mount.dataset.phase = won ? 'won' : 'lost';
      clean();
      if (typeof options.onResult === 'function') options.onResult(won);
    }
    function portrait(parent, className) {
      const canvas = element('canvas',className,parent);
      canvas.width = 320; canvas.height = 252;
      canvas.setAttribute('aria-hidden','true');
      const ctx = typeof drawCat === 'function' && canvas.getContext('2d');
      if (!ctx) canvas.hidden = true;
      return {canvas, paint(mood,t) {
        if (!ctx) return;
        ctx.clearRect(0,0,320,252); drawCat(ctx,160,124,292,mood,t);
      }};
    }

    if (kind === 'quiz') {
      mount.dataset.phase = 'question';
      const question = questions[Math.floor(Math.random() * questions.length)];
      const [clue, ask, answer, ...others] = pick(...question);
      const sheet = element('div','gp-paper',mount);
      portrait(sheet,'gp-portrait').paint('happy',.35);
      const note = element('div','gp-note',sheet);
      element('b','',note,pick('누룽지의 쪽지','A note from Nurungji','ヌルンジのメモ'));
      element('p','gp-clue',note,clue);
      const body = element('div','gp-body',mount);
      element('h3','gp-question',body,ask);
      const answers = element('div','gp-answers',body);
      answers.setAttribute('role','group'); answers.setAttribute('aria-label',pick('답 고르기','Choose an answer','答えを選ぶ'));
      const choices = [answer,...others];
      for (let i=choices.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [choices[i],choices[j]]=[choices[j],choices[i]];
      }
      for (const choice of choices) {
        const button = element('button','gp-answer',answers,choice);
        button.type = 'button';
        on(button,'click',() => {
          if (doc.hidden) return;
          button.setAttribute('aria-pressed','true');
          finish(choice === answer);
        });
      }
      return dispose;
    }

    const board = element('div','gp-board',mount);
    board.tabIndex = 0; board.setAttribute('role','group');
    board.setAttribute('aria-label',pick('반딧불이 사냥판. 금빛 고리가 뜨면 스페이스나 엔터를 누르세요.',
      'Firefly hunt. Press Space or Enter when the golden ring appears.', 'ホタルをつかまえよう。金色の輪が出たらスペースキーかエンターキーを押してください。'));
    for (const name of ['gp-night','gp-moon','gp-sill']) {
      element('i',name,board).setAttribute('aria-hidden','true');
    }
    const cat = portrait(board,'gp-cat');
    const target = element('button','gp-target',board);
    target.type = 'button'; target.setAttribute('aria-label',pick('반딧불이 잡기','Catch the firefly','ホタルをつかまえる'));
    element('i','gp-fly',target).setAttribute('aria-hidden','true');
    const trail = element('i','gp-trail',board);
    trail.setAttribute('aria-hidden','true'); trail.hidden = true;
    const body = element('div','gp-body',mount);
    element('h3','gp-heading',body,pick('누룽지와 반딧불이 사냥','Catch a firefly with Nurungji','ヌルンジとホタルをつかまえよう'));
    const status = element('p','gp-status',body);
    status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
    const reduced = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const now = () => win.performance.now();
    let visibleSince = doc.hidden ? null : now(), used = 0, raf = null, lastCat = -1;
    let boardWidth = Math.max(1,board.clientWidth || 480);
    const observer = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(() => {
      boardWidth = Math.max(1,board.clientWidth || 480);
    }) : null;
    if (observer) { observer.observe(board); removers.push(()=>observer.disconnect()); }
    else on(win,'resize',()=>{boardWidth=Math.max(1,board.clientWidth||480);});
    const elapsed = () => used + (visibleSince === null ? 0 : Math.max(0,now()-visibleSince));
    const phaseOf = ms => ms < 2400 ? 'chase' : ms < 3200 ? 'corner' : ms < 5800 ? 'catch' : 'expired';
    function cancelFrame() {
      if (raf !== null) win.cancelAnimationFrame(raf);
      raf = null;
    }
    removers.push(cancelFrame);
    function setStatus(phase) {
      if (mount.dataset.phase === phase) return;
      mount.dataset.phase = phase;
      if (phase === 'chase') {
        status.textContent = pick('금빛 고리가 뜨면 반딧불이를 톡! 키보드는 사냥판에서 Space 또는 Enter.',
          'Tap the firefly when the golden ring appears! On the game board, you can also press Space or Enter.',
          '金色の輪が出たらホタルをタップ！ ゲーム画面ではスペースキーかエンターキーでも遊べます。');
      } else if (phase === 'corner') {
        status.textContent = pick('누룽지가 구석으로 몰고 있어요. 아직, 조금만 더…',
          'Nurungji is backing the firefly into a corner. Wait just a little longer…', 'ヌルンジがホタルを隅に追い込んでいます。あと少し…');
      } else {
        status.textContent = pick('지금! 금빛 반딧불이를 눌러요. Space 또는 Enter도 좋아요.',
          'Now! Tap the glowing firefly or press Space or Enter.', '今！ 金色のホタルをタップするか、スペースキーかエンターキーを押してね。');
      }
    }
    function scene(ms,phase) {
      const u = Math.min(ms/3200,1), step=u*u*(3-2*u);
      const curve = reduced ? 0 : Math.sin(u*Math.PI*2.5)*(1-u);
      const x = .76-.52*step+.066*curve, y = .39+.13*step+.13*curve;
      const shoulder = Math.min(155,Math.max(91,boardWidth*.27))*.43/boardWidth;
      const catX = reduced ? .49+(.24+shoulder-.49)*step
        : (.49+(.24+shoulder-.49)*step+.08*Math.sin(Math.PI*u));
      target.style.left=(100*x)+'%'; target.style.top=(100*y)+'%';
      target.style.setProperty('--wing',(reduced?10:12+Math.sin(ms*.019)*17)+'deg');
      cat.canvas.style.left=(100*catX)+'%'; cat.canvas.style.top='66%';
      const frame = Math.floor(ms/(reduced?400:80));
      if (frame !== lastCat) { lastCat=frame; cat.paint(phase==='catch'?'paw':phase==='corner'?'alert':'idle',reduced?.38:ms/1000); }
    }
    function tick() {
      raf = null;
      if (closed || resolved || doc.hidden) return;
      const ms=elapsed(), phase=phaseOf(ms);
      if (phase==='expired') { finish(false); return; }
      setStatus(phase); scene(ms,phase);
      raf=win.requestAnimationFrame(tick);
    }
    function catchFly() {
      if (closed || resolved || doc.hidden) return;
      const phase = phaseOf(elapsed());
      if (phase==='catch') finish(true);
      else if (phase==='expired') finish(false);
      else status.textContent=pick('아직이에요. 금빛 고리가 켜질 때 눌러 주세요.',
        'Almost! Wait for the golden ring, then try again.', 'もう少し！ 金色の輪が出たら、もう一度押してね。');
    }
    on(target,'click',catchFly);
    on(board,'keydown',e => {
      if (e.altKey || e.ctrlKey || e.metaKey || !['Enter',' ','Spacebar'].includes(e.key)) return;
      e.preventDefault();
      if (!e.repeat) catchFly();
    });
    if (!reduced) {
      on(board,'pointermove',e => {
        if (e.pointerType==='touch') return;
        const bounds=board.getBoundingClientRect();
        trail.style.left=(e.clientX-bounds.left)+'px'; trail.style.top=(e.clientY-bounds.top)+'px';
        trail.hidden=false;
      });
      on(board,'pointerleave',()=>{trail.hidden=true;});
    }
    on(doc,'visibilitychange',() => {
      if (doc.hidden) {
        if (visibleSince!==null) { used+=Math.max(0,now()-visibleSince); visibleSince=null; }
        cancelFrame(); trail.hidden=true;
      } else if (visibleSince===null) {
        visibleSince=now(); tick();
      }
    });
    setStatus('chase'); scene(0,'chase');
    if (!doc.hidden) raf=win.requestAnimationFrame(tick);
    return dispose;
  }
  window.GuestChallenges = {start};
})();
