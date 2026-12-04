// Small synthesized sounds (no audio files): a board-game buzzer for a wrong spot, a monitor beep for a right one.
let ctx = null;
let muted = (() => { try { return localStorage.getItem('sound') === 'off'; } catch { return false; } })();
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.setItem('sound', v ? 'off' : 'on'); } catch { /* ignore */ } }
function ac() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
  if (muted) return;
  const a = ac(); const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.value = freq; o.connect(g); g.connect(a.destination);
  const t = a.currentTime + when;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
}
export const beep = () => tone(988, 0.12, 'sine', 0.14);
export const buzz = () => { tone(110, 0.38, 'sawtooth', 0.09); tone(117, 0.38, 'square', 0.05); };
export const fanfare = () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, i * 0.11)); };
