(() => {
  'use strict';
  const toggle = document.getElementById('duel-sound');
  if (!toggle) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) { toggle.hidden = true; return; }
  let context;
  let enabled = false;
  let revision = 0;

  // Each note is [start offset, duration, starting Hz, ending Hz].
  const cues = {
    catch:   [[0, .08, 610, 780], [.065, .12, 880, 1020]],
    perfect: [[0, .07, 660, 820], [.05, .08, 900, 1020], [.105, .15, 1230, 1380]],
    miss:    [[0, .09, 240, 145]],
    escape:  [[0, .14, 590, 320], [.09, .12, 370, 200]],
  };

  function play(cue) {
    if (!enabled || document.hidden || context?.state !== 'running' || !cues[cue]) return;
    const start = context.currentTime;
    for (const [delay, duration, from, to] of cues[cue]) {
      const tone = context.createOscillator();
      const envelope = context.createGain();
      const at = start + delay;
      tone.type = 'sine';
      tone.frequency.setValueAtTime(from, at);
      tone.frequency.exponentialRampToValueAtTime(to, at + duration);
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(.065, at + .009);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
      tone.connect(envelope);
      envelope.connect(context.destination);
      tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
      tone.start(at);
      tone.stop(at + duration);
    }
  }

  toggle.addEventListener('click', async () => {
    const current = ++revision;
    enabled = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    try {
      if (!enabled) { if (context) await context.suspend(); return; }
      context ||= new Audio();
      await context.resume();
      if (current === revision) play('catch');
    } catch {
      if (current === revision) {
        enabled = false;
        toggle.setAttribute('aria-pressed', 'false');
      }
    }
  });
  window.nurungjiDuelSound = play;
})();
