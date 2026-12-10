(() => {
  const video = document.querySelector('#desktop-preview video');
  const play = document.querySelector('#desktop-preview .film-play');
  if (video && play) {
    // Native controls cover the cat in the poster's lower corner on small screens.
    const showPoster = () => { video.controls = false; play.hidden = false; };
    const showControls = () => { video.controls = true; play.hidden = true; };
    showPoster();
    play.addEventListener('click', () => {
      showControls();
      video.focus();
      video.play().catch(() => { showPoster(); play.focus(); });
    });
    video.addEventListener('play', showControls);
    video.addEventListener('ended', showPoster);
  }
  const canvas = document.getElementById('desktop-cat');
  const ctx = canvas.getContext('2d');
  const bubble = document.getElementById('cat-line');
  const buttons = Array.from(document.querySelectorAll('[data-pose]'));
  const lines = {
    ko: { paw: '꼬리는 안 돼. 앞발은 한 번만.', stretch: '앞발 쭈우욱. 너도 같이!', shoulders: '으쓱, 사르르. 어깨에 힘 빼자.' },
    en: { paw: 'One paw tap. Mind my tail!', stretch: 'Paws up! Your turn.', shoulders: 'Shrug, then let your shoulders go.' },
    ja: { paw: '前足でちょん。しっぽはだめよ。', stretch: '前足をぐーん。一緒にどう？', shoulders: '肩をきゅっと上げて、すとん。' },
  };
  const quotes = lines[document.documentElement.lang.split('-')[0]] || lines.ko;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pose = 'loaf', start = performance.now(), frame = 0, visible = true;
  function draw(now) {
    cancelAnimationFrame(frame);
    const bounds = canvas.getBoundingClientRect(), scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * scale), height = Math.round(bounds.height * scale);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,bounds.width,bounds.height);
    const seconds = reduced.matches ? .55 : (now-start)/1000;
    window.drawNurungji(ctx,bounds.width*.5,bounds.height*.59,Math.min(bounds.width*.84,bounds.height*.88),pose,seconds);
    if (!reduced.matches && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function refresh() { draw(performance.now()); }
  for (const button of buttons) button.addEventListener('click', () => {
    pose = button.dataset.pose; start = performance.now(); bubble.textContent = quotes[pose];
    for (const b of buttons) b.setAttribute('aria-pressed',String(b === button));
    refresh();
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }).observe(canvas);
  reduced.addEventListener('change',refresh); window.addEventListener('resize',refresh);
  document.addEventListener('visibilitychange',refresh); refresh();
})();
