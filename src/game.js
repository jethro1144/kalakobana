// The rules of one game, without a screen and without a network. The host's page (or the only player's) holds it; everybody else gets view().
//   lobby -> spin (the alphabet runs) -> land (the letter stands) -> write -> count (last words arrive) -> check (points, votes) -> spin ... -> end
import { CATS, norm, tidy } from './words.js';
export const LIMIT = { people: 10, name: 16, spin: 9000, land: 1700, count: 900, rush: 10000, step: 110 };
export const TIMES = [60, 90, 120], ROUNDS = [3, 5, 7, 10], LEVELS = [['calm', 'მშვიდი', .42], ['fair', 'ჩვეულებრივი', .62], ['keen', 'მაგარი', .84]];
export const BOTS = ['ბაჩანა', 'ლილე', 'ოჩანა'];
export const INKS = 8; // colours of the players
export const cleanName = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, LIMIT.name);
export const cleanCfg = (c = {}) => { const cats = CATS.map((x) => x.id).filter((x) => Array.isArray(c.cats) ? c.cats.includes(x) : true); return { cats: cats.length >= 3 ? cats : CATS.map((x) => x.id), rounds: ROUNDS.includes(c.rounds) ? c.rounds : 5, time: TIMES.includes(c.time) ? c.time : 90 }; };

export class Game {
  constructor(words, { cfg, solo = false, now = Date.now, rnd = Math.random, on = () => {}, saved, mine = [] } = {}) {
    this.W = words; this.now = now; this.rnd = rnd; this.on = on; this.mine = new Set(mine);
    this.S = saved || { phase: 'lobby', solo, cfg: cleanCfg(cfg), people: [], round: 0, letter: '', used: [], seq: [], turn: 0, until: 0, since: 0, stop: '', ans: {}, plan: {}, rows: [], ready: [], last: [] };
  }
  get humans() { return this.S.people.filter((p) => !p.bot && p.on); }
  who(id) { return this.S.people.find((p) => p.id === id); }
  left(ms) { this.S.since = this.now(); this.S.until = ms ? this.S.since + ms : 0; }
  shuffle(L) { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---- people
  join(id, name, extra = {}) {
    const old = this.who(id); if (old) { old.on = true; if (this.S.phase === 'lobby') old.name = this.unlike(cleanName(name) || old.name, id); this.on('people'); return old; }
    if (this.S.people.length >= LIMIT.people) return null; const taken = new Set(this.S.people.map((p) => p.ink)); let ink = 0; while (taken.has(ink) && ink < INKS - 1) ink++;
    const p = { id, name: this.unlike(cleanName(name) || 'მოთამაშე', id), ink, on: true, ...extra }; this.S.people.push(p); this.on('people'); return p;
  }
  // two people with one name get a number
  unlike(name, id) { const has = (n) => this.S.people.some((p) => p.id !== id && p.name === n); if (!has(name)) return name; for (let i = 2; ; i++) { const n = `${name.slice(0, LIMIT.name - 3)} ${i}`; if (!has(n)) return n; } }
  leave(id, forever = false) {
    const p = this.who(id); if (!p) return; p.on = false; if (forever || this.S.phase === 'lobby') this.S.people = this.S.people.filter((x) => x !== p);
    this.S.ready = this.S.ready.filter((x) => x !== id); if (this.S.phase === 'spin' && this.caller() === id) this.left(1200); this.on('people'); if (this.S.phase === 'check') this.go();
  }
  bots(n, level = 'fair') { this.S.people = this.S.people.filter((p) => !p.bot); for (let i = 0; i < n; i++) this.join('bot' + i, BOTS[i], { bot: level }); }

  // ---- the course of the game
  set(cfg) { if (this.S.phase === 'lobby') { this.S.cfg = cleanCfg({ ...this.S.cfg, ...cfg }); this.on('cfg'); } }
  start() { if (this.S.phase !== 'lobby' && this.S.phase !== 'end') return; Object.assign(this.S, { round: 0, used: [], rows: [], turn: 0 }); this.S.people = this.S.people.filter((p) => p.on || p.bot); this.spin(); }
  again() { if (this.S.phase !== 'end') return; Object.assign(this.S, { phase: 'lobby', round: 0, used: [], rows: [], until: 0, ready: [], letter: '' }); this.S.people = this.S.people.filter((p) => p.on || p.bot); this.on('phase'); }
  // who stops the alphabet this time: one after another, only people who are here
  caller() { const L = this.S.people.filter((p) => p.on || p.bot); return L.length ? L[this.S.turn % L.length].id : ''; }
  spin() {
    const S = this.S; let L = this.W.letters(S.cfg.cats).filter((c) => !S.used.includes(c)); if (!L.length) L = this.W.letters(S.cfg.cats);
    Object.assign(S, { phase: 'spin', round: S.round + 1, letter: '', seq: this.shuffle(L), stop: '', ans: {}, plan: {}, ready: [] }); this.left(this.who(this.caller())?.bot ? 1500 + this.rnd() * 1500 : LIMIT.spin); this.on('phase');
  }
  // the letter that stands on the screen at this moment is the letter of the round
  call(id, letter) {
    const S = this.S; if (S.phase !== 'spin' || id !== this.caller()) return; S.letter = S.seq.includes(letter) ? letter : S.seq[Math.floor((this.now() - S.since) / LIMIT.step) % S.seq.length]; S.used.push(S.letter); S.phase = 'land'; this.left(LIMIT.land); this.on('phase');
  }
  write() {
    const S = this.S; S.phase = 'write'; for (const p of S.people) { S.ans[p.id] = {}; if (p.bot) S.plan[p.id] = this.think(p.bot); } this.left(S.cfg.time * 1000); this.on('phase');
  }
  // what a made-up rival is going to write and when
  think(level) {
    const S = this.S, skill = LEVELS.find((l) => l[0] === level)?.[2] ?? .6, span = S.cfg.time * 1000, out = []; let t = 2500 + this.rnd() * 2500;
    for (const c of this.shuffle(S.cfg.cats)) { const n = this.W.count(c, S.letter), sure = n ? skill * Math.min(1, .55 + n / 25) : 0; t += (span / S.cfg.cats.length) * (1.25 - skill * .7) * (.5 + this.rnd()); if (t < span && this.rnd() < sure) out.push([c, this.W.any(c, S.letter, this.rnd), t]); } return out;
  }
  answer(id, round, a) {
    const S = this.S; if ((S.phase !== 'write' && S.phase !== 'count') || round !== S.round || !this.who(id) || !a || typeof a !== 'object') return; const mine = S.ans[id] ||= {}, was = this.filled(id); for (const c of S.cfg.cats) if (typeof a[c] === 'string') mine[c] = tidy(a[c]); if (this.filled(id) !== was) this.on('filled');
  }
  filled(id) { return this.S.cfg.cats.filter((c) => { const n = norm(this.S.ans[id]?.[c]); return n.length > 1 && n[0] === this.S.letter; }).length; }
  // the first one who has everything may ring the bell; the rest have ten more seconds
  ring(id) { const S = this.S; if (S.phase !== 'write' || S.stop || this.filled(id) < S.cfg.cats.length) return false; S.stop = id; S.until = Math.min(S.until, this.now() + LIMIT.rush); if (S.people.filter((p) => p.on || p.bot).length < 2) S.until = this.now(); this.on('phase'); return true; }
  tick() {
    const S = this.S, t = this.now(); if (S.phase === 'write') { let news = false; for (const [id, L] of Object.entries(S.plan)) for (const x of L) if (x[2] >= 0 && t - S.since >= x[2]) { S.ans[id][x[0]] = x[1]; x[2] = -1; news = true; } if (news) { this.on('filled'); for (const id of Object.keys(S.plan)) if (this.filled(id) === S.cfg.cats.length) this.ring(id); } }
    if (!S.until || t < S.until) return; if (S.phase === 'spin') this.call(this.caller()); else if (S.phase === 'land') this.write(); else if (S.phase === 'write') { S.phase = 'count'; this.left(LIMIT.count); this.on('phase'); } else if (S.phase === 'count') this.check();
  }

  // ---- points
  check() {
    const S = this.S, row = { letter: S.letter, stop: S.stop, a: {} };
    for (const p of S.people) { const o = row.a[p.id] = {}; for (const c of S.cfg.cats) { const t = (S.ans[p.id]?.[c] || '').trim(), x = this.W.look(c, S.letter, t); if (x.s === 'ask' && S.solo && this.mine.has(c + ':' + norm(t))) x.s = 'ok'; o[c] = { t, ...x, p: 0 }; if (x.s === 'ask') o[c].v = {}; } }
    S.rows.push(row); this.sum(row); S.phase = 'check'; S.ready = []; S.until = 0; this.on('phase');
  }
  // who may say something about an unknown word: the others; when there is nobody else, the writer
  judges(id) { const L = this.humans.map((p) => p.id), others = L.filter((x) => x !== id); return others.length ? others : L; }
  static counts(x) { if (x.s === 'ok' || x.s === 'fix') return true; if (x.s !== 'ask') return false; const v = Object.values(x.v || {}); return v.filter(Boolean).length > v.length / 2; }
  sum(row) { for (const c of this.S.cfg.cats) { const n = new Map(), key = (x) => norm(x.w || x.t); for (const o of Object.values(row.a)) if (o[c] && Game.counts(o[c])) n.set(key(o[c]), (n.get(key(o[c])) || 0) + 1); for (const o of Object.values(row.a)) if (o[c]) o[c].p = Game.counts(o[c]) ? (n.get(key(o[c])) > 1 ? 5 : 10) : 0; } }
  vote(by, id, cat, yes) { const S = this.S, row = S.rows.at(-1), x = row?.a[id]?.[cat]; if (S.phase !== 'check' || x?.s !== 'ask' || !this.judges(id).includes(by)) return; x.v[by] = !!yes; this.sum(row); if (S.solo) { const k = cat + ':' + norm(x.t); yes ? this.mine.add(k) : this.mine.delete(k); } this.on('vote'); }
  ready(id, on = true) { const S = this.S; if (S.phase !== 'check' || !this.who(id)) return; S.ready = S.ready.filter((x) => x !== id); if (on) S.ready.push(id); this.on('ready'); this.go(); }
  go(force = false) { const S = this.S; if (S.phase !== 'check' || !this.humans.length) return; if (force || this.humans.every((p) => S.ready.includes(p.id))) { S.turn++; if (S.round >= S.cfg.rounds) { S.phase = 'end'; S.until = 0; this.on('phase'); } else this.spin(); } }

  // ---- what one player is allowed to see. Past rounds travel separately (rows), so that a message stays small.
  view(id) {
    const S = this.S, n = this.now(), p = (o, k) => (o[k.id] = this.filled(k.id), o);
    return { phase: S.phase, solo: S.solo, cfg: S.cfg, me: id, people: S.people.map(({ id, name, ink, on, bot, host }) => ({ id, name, ink, on, bot: !!bot, host: !!host })), round: S.round, letter: S.letter, seq: S.phase === 'spin' ? S.seq : [], caller: S.phase === 'spin' ? this.caller() : '', stop: S.stop, ago: n - S.since, left: S.until ? Math.max(0, S.until - n) : 0, filled: S.people.reduce(p, {}), ready: S.ready, rows: S.rows.length, mine: S.ans[id] || {} };
  }
}

// ---- sums for the screens
export const total = (rows, id) => rows.reduce((s, r) => s + Object.values(r.a[id] || {}).reduce((x, y) => x + y.p, 0), 0);
export const rowSum = (row, id) => Object.values(row?.a[id] || {}).reduce((x, y) => x + y.p, 0);
export const places = (people, rows) => { const L = people.map((p) => ({ ...p, sum: total(rows, p.id) })).sort((a, b) => b.sum - a.sum); L.forEach((p, i) => { p.place = i && L[i - 1].sum === p.sum ? L[i - 1].place : i + 1; }); return L; };
// the school mark: ten for nearly everything, one for nothing
export const mark = (sum, cats, rounds) => Math.max(1, Math.min(10, Math.round(sum / (cats * rounds * 10) * 10.5)));
