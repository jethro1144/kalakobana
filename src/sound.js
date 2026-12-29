// Small sounds made on the spot: the tick of the last seconds, the school bell, the red pen.
let A = null; export const snd = { mute: false };
const ctx = () => { if (snd.mute) return null; try { A ||= new (window.AudioContext || window.webkitAudioContext)(); if (A.state === 'suspended') A.resume(); return A; } catch { return null; } };
export const unlock = () => ctx();
function tone(f, at, len, vol, type = 'sine') { const c = ctx(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02); }
export const tick = () => tone(1250, 0, .05, .09, 'triangle');
export const pop = () => { tone(520, 0, .09, .1, 'triangle'); tone(780, .07, .12, .1, 'triangle'); };
// an electric school bell: a small hammer on metal
export const bell = () => { for (let i = 0; i < 11; i++) for (const [f, v] of [[1870, .05], [2790, .035], [4310, .02]]) tone(f, i * .062, .16, v); };
export function pen() { const c = ctx(); if (!c) return; const n = c.sampleRate * .42, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) * (.6 + .4 * Math.sin(i / 260)); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 3300; f.Q.value = .8; g.gain.value = .12; s.buffer = b; s.connect(f).connect(g).connect(c.destination); s.start(); }
