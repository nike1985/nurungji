(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const modes = ['stealth', 'rhythm'];
  const labels = {stealth: 'こっそりゲーム', rhythm: 'リズムゲーム'};
  const original = {
    v: 1, prompt: '夜ふけのこっそりラーメン', seed: 270529,
    stealth: {title: 'こっそりぐつぐつ', subject: 'ラーメン', accent: '#A6D6AD', flavor: '…にゃ？ 今、何か聞こえたような。'},
    rhythm: {title: '鍋ぶたビート', subject: '鍋ぶた', accent: '#E3A69F', flavor: 'トン、トン。しっぽに合わせてみて。'}
  };
  const originalScoreId = encode({
    v: 1, prompt: '고양이 몰래 라면 끓이기', seed: 270529,
    stealth: {title: '보글보글 눈치전', subject: '라면', accent: '#A6D6AD', flavor: '…냐? 방금 무슨 소리였지?'},
    rhythm: {title: '냄비 뚜껑 비트', subject: '냄비 뚜껑', accent: '#E3A69F', flavor: '톡, 톡. 내 꼬리 박자에 맞춰 봐.'}
  });
  const defaultTitle = byId('jamtitle').cloneNode(true);
  let pack, progress, storageKey, cleanup, generation = 0;
  let audio, soundEnabled = false, toastTimer, petTimer, pets = 0;
  const memory = new Map();
  function read(key) {
    if (memory.has(key)) return memory.get(key);
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); memory.delete(key); }
    catch { memory.set(key, value); }
  }
  const isText = (s, max) => typeof s === 'string' && s.trim() === s && s.length > 0 && s.length <= max && !/[\u0000-\u001f\u007f]/.test(s);
  function valid(p) {
    return p && p.v === 1 && isText(p.prompt, 120) && Number.isInteger(p.seed) && p.seed >= 0 && p.seed <= 0xffffffff && modes.every(k => {
      const g = p[k];
      return g && isText(g.title, 30) && isText(g.subject, 24) && isText(g.flavor, 80) && typeof g.accent === 'string' && /^#[0-9a-f]{6}$/i.test(g.accent);
    });
  }
  function encode(p) {
    const bytes = new TextEncoder().encode(JSON.stringify(p));
    return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/,'');
  }
  function decode(hash) {
    if (!hash) return original;
    if (!/^#jam=[a-zA-Z0-9_-]{1,5400}$/.test(hash)) throw Error('invalid link');
    const raw = atob(hash.slice(5).replaceAll('-', '+').replaceAll('_', '/'));
    const parsed = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    if (!valid(parsed)) throw Error('invalid jam');
    const game = ({title, subject, accent, flavor}) => ({title, subject, accent, flavor});
    const clean = {v: 1, prompt: parsed.prompt, seed: parsed.seed, stealth: game(parsed.stealth), rhythm: game(parsed.rhythm)};
    if (parsed.authors && modes.every(m => isText(parsed.authors[m], 100))) {
      clean.authors = {stealth: parsed.authors.stealth, rhythm: parsed.authors.rhythm};
    }
    return clean;
  }
  function notify(text) {
    clearTimeout(toastTimer); byId('toast').textContent = text;
    toastTimer = setTimeout(() => { byId('toast').textContent = ''; }, 3500);
  }
  function stop() {
    ++generation;
    if (cleanup) { cleanup(); cleanup = null; }
    byId('stage').replaceChildren(); byId('end').hidden = true;
  }
  function lobby(focus) {
    stop(); byId('arena').hidden = true; byId('lobby').hidden = false;
    if (focus) byId(focus).focus();
  }
  function paintVotes() {
    const both = modes.every(m => Number.isInteger(progress[m]));
    for (const [i,m] of modes.entries()) {
      const btn = byId(i ? 'vote-b' : 'vote-a'); btn.disabled = !both;
      btn.setAttribute('aria-pressed', String(progress.vote === m));
    }
    const reveal = byId('reveal');
    reveal.replaceChildren(); reveal.hidden = !progress.vote;
    if (progress.vote) {
      const authors = pack.authors || (pack === original ? {stealth:'Codex · こっそりゲーム制作セッション',rhythm:'Codex · リズムゲーム制作セッション'} : {stealth:'作者の記載なし',rhythm:'作者の記載なし'});
      for (const m of modes) {
        const row = document.createElement('p');
        row.textContent = pack[m].title + ' (' + labels[m] + ') — ' + authors[m];
        reveal.append(row);
      }
    }
    byId('vote-note').textContent = progress.vote ? `選んだゲームは「${pack[progress.vote].title}」。この端末に保存しました。` : both ? '両方遊びました。お気に入りを選んでね。' : '両方遊び終えると投票できます。';
  }
  function loadJam() {
    let bad = false;
    try { pack = decode(location.hash); } catch { pack = original; bad = true; }
    storageKey = 'nurungji-v1-' + (pack === original ? originalScoreId : encode(pack));
    let saved; try { saved = JSON.parse(read(storageKey)); } catch {}
    progress = {};
    for (const m of modes) if (Number.isInteger(saved?.[m]) && saved[m] >= 0 && saved[m] <= 100) progress[m] = saved[m];
    if (modes.includes(saved?.vote) && modes.every(m => m in progress)) progress.vote = saved.vote;
    lobby();
    const title = byId('jamtitle');
    if (pack === original) title.replaceChildren(...Array.from(defaultTitle.cloneNode(true).childNodes));
    else title.textContent = pack.prompt;
    title.classList.toggle('custom-title', pack !== original); title.title = pack.prompt;
    document.title = pack.prompt + ' · 一行ゲームジャム';
    byId('title-a').textContent = pack.stealth.title; byId('title-b').textContent = pack.rhythm.title;
    paintVotes();
    if (bad) notify('リンクを読み込めなかったので、最初のお題を開きました。');
  }
  function audioReady() {
    if (!soundEnabled) return;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (!audio && AC) audio = new AC();
      if (audio?.state === 'suspended') audio.resume().catch(() => {});
    } catch {}
  }
  function tone(freq, seconds) {
    if (!soundEnabled || audio?.state !== 'running') return;
    const oscillator = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
    oscillator.frequency.value = freq; oscillator.type = 'sine'; gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.07, now + .012); gain.gain.exponentialRampToValueAtTime(.0001, now + Math.max(.04, seconds));
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(now + Math.max(.045, seconds) + .01);
  }
  function syncSound() { byId('sound').textContent = soundEnabled ? '音声オン' : '音声オフ'; byId('sound').setAttribute('aria-pressed', String(soundEnabled)); }
  soundEnabled = read('nurungji-sound') === 'on'; syncSound();
  byId('sound').addEventListener('click', () => { soundEnabled = !soundEnabled; write('nurungji-sound', soundEnabled ? 'on' : 'off'); syncSound(); audioReady(); tone(392,.11); });
  function action(text, onClick) { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', onClick); return b; }
  function start(m) {
    stop(); audioReady(); const gen = generation;
    byId('lobby').hidden = true; byId('arena').hidden = false;
    byId('active-title').textContent = pack[m].title; byId('gametype').textContent = labels[m];
    window.scrollTo(0,0);
    let finished = false;
    cleanup = window.NurungjiGames[m](byId('stage'), {settings: pack[m], drawCat: window.drawNurungji, seed: pack.seed, sound: tone,
      finish({score, won, detail}) {
        if (generation !== gen || finished) return; finished = true;
        progress[m] = Math.max(progress[m] ?? 0, score); write(storageKey,JSON.stringify(progress)); paintVotes();
        const box = byId('end'), h = document.createElement('h2'), p = document.createElement('p'), buttons = document.createElement('div');
        h.textContent = (won ? '一杯できた！' : m === 'rhythm' ? 'ふたのリズムを逃した！' : '今夜の作戦はここまで！') + ` ${score}点`;
        p.textContent = detail + ' · 自己ベスト ' + progress[m] + '点'; buttons.className = 'buttons result-buttons';
        buttons.append(action('もう一度', () => start(m)), action('もう片方で遊ぶ', () => start(modes.find(other => other !== m))));
        buttons.append(action('スコアカードを保存', async () => {
          try { await window.saveNurungjiCard({title: pack[m].title, score, won, mode:m}); }
          catch { notify('画像を保存できませんでした。もう一度試してね。'); }
        }));
        if (modes.every(mode => mode in progress)) buttons.append(action('お気に入りを選ぶ', () => lobby('vote-a')));
        box.replaceChildren(h,p,buttons); box.hidden = false; h.tabIndex = -1; h.focus({preventScroll:true}); box.scrollIntoView({block:'nearest'});
      }
    });
    byId('stage').querySelector('.ns-hold, .rh-tap')?.focus({preventScroll:true});
  }
  byId('back').addEventListener('click', () => lobby('quick'));
  byId('quick').addEventListener('click', () => start('stealth'));
  for (const card of document.querySelectorAll('[data-game]')) card.addEventListener('click', () => start(card.dataset.game));
  for (const [i,m] of modes.entries()) byId(i ? 'vote-b' : 'vote-a').addEventListener('click', () => {
    if (!modes.every(mode => mode in progress)) return;
    progress.vote = m; write(storageKey, JSON.stringify(progress)); paintVotes();
  });
  const purrs = ['…しっぽだけだよ。ひげはダメ。', 'ゴロゴロ。で、そのふた、どうするの？', 'もう一回。あと一回だけ。', '寝たふりだから。そのまま、そのまま。'];
  byId('pet').addEventListener('click', () => {
    audioReady(); tone(126,.23); const bubble = byId('speech'); bubble.textContent = purrs[pets++ % purrs.length]; bubble.hidden = false;
    const poster = bubble.parentElement; poster.classList.remove('purring'); void poster.offsetWidth; poster.classList.add('purring');
    clearTimeout(petTimer); petTimer = setTimeout(() => { bubble.hidden = true; poster.classList.remove('purring'); }, 3600);
  });
  byId('make').addEventListener('click', () => {
    if (!byId('arena').hidden) lobby();
    byId('prompt').value = pack.prompt; byId('aname').value = pack.stealth.title; byId('aline').value = pack.stealth.flavor;
    byId('bname').value = pack.rhythm.title; byId('bline').value = pack.rhythm.flavor; byId('maker').showModal();
  });
  byId('custom').addEventListener('submit', e => {
    e.preventDefault(); const val = id => byId(id).value.trim();
    const next = {v:1, authors:{stealth:'手作りのこっそりゲーム',rhythm:'手作りのリズムゲーム'}, seed: crypto.getRandomValues(new Uint32Array(1))[0], prompt:val('prompt'),
      stealth:{...pack.stealth,title:val('aname'),flavor:val('aline')}, rhythm:{...pack.rhythm,title:val('bname'),flavor:val('bline')}};
    if (!valid(next)) { for (const field of e.target.querySelectorAll('input')) if (!field.value.trim()) { field.focus(); break; } notify('すべての欄に入力してください。'); return; }
    byId('maker').close(); location.hash = 'jam=' + encode(next); notify('お題ができました。リンクを送って友だちを誘ってね。');
  });
  byId('share').addEventListener('click', async () => {
    const link = new URL(location.href); link.search = ''; link.hash = pack === original ? '' : 'jam=' + encode(pack);
    if (navigator.share) { try { await navigator.share({title:pack.prompt,text:'ヌルンジが起きる前にひと勝負しない？',url:link.href}); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(link.href); notify('このゲームのリンクをコピーしました。'); }
    catch { byId('link-value').value = link.href; byId('link-dialog').showModal(); byId('link-value').select(); }
  });
  window.addEventListener('hashchange', loadJam); loadJam();
})();
