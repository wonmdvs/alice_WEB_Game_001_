'use strict';
const DiveAudio = (() => {
  let ctx, enabled = true;
  function unlock() {
    if (!enabled) return;
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch { /* The game remains playable on devices without audio. */ }
  }
  function tone(from, to, at, duration, level, type = 'sine') {
    if (!enabled || ctx?.state !== 'running') return;
    const start = ctx.currentTime + at, end = start + duration;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, end);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start); osc.stop(end + .02);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }
  return {
    unlock, enable(value) { enabled = value; if (value) unlock(); else ctx?.suspend().catch(() => {}); },
    bubble() { tone(380, 830, 0, .1, .07); tone(610, 1230, .09, .12, .045); },
    pearl() { tone(700, 790, 0, .13, .055); tone(1030, 1100, .09, .19, .045); },
    warning() { tone(250, 190, 0, .22, .055, 'triangle'); },
    lost() { tone(305, 75, 0, .48, .09, 'triangle'); tone(140, 45, .14, .5, .035); }
  };
})();
