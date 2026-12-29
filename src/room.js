// One game as the screen sees it: v = what I may see, rows = finished rounds, do(action) = what I did. Host (also for playing alone) holds the rules; Guest only sends and receives.
import { Game } from './game.js'; import { Link } from './link.js';
export const VER = 1; const BEAT = 4000, QUIET = 14000;
const same = (o) => typeof o === 'object' && o;

export class Host {
  // save(state) is called after every change, so that a page opened again goes on where it was
  constructor(words, { me, name, code = '', cfg, bots = 0, level, saved, mine, on, save = () => {}, link = Link }) {
    this.me = me; this.code = code; this.on = on; this.save = save; this.K = new Map(); this.seen = new Map(); this.out = new Set(); this.net = code ? 'join' : 'ok';
    this.game = new Game(words, { cfg, solo: !code, saved, mine, on: (e) => this.news(e) }); if (saved) { const p = this.game.who(me); if (p) p.on = true; for (const x of saved.people) if (!x.bot && x.id !== me) x.on = false; } else { this.game.join(me, name, { host: true }); this.game.bots(bots, level); }
    this.rows = this.game.S.rows; this.fresh(); this.T = setInterval(() => this.game.tick(), 100); if (!code) return;
    this.B = setInterval(() => { const n = Date.now(); for (const [id, k] of this.K) { this.link.text(id, { t: 'hb' }); if (n - (this.seen.get(id) || n) > QUIET && this.game.who(k)?.on) this.game.leave(k); } }, BEAT); this.open(link);
  }
  open(link) { this.link = new link(this.code, { ready: () => { this.net = 'ok'; this.on('net'); }, fail: (w) => { this.net = 'fail'; this.why = w; this.on('net'); }, text: (id, o) => this.hear(id, o), leave: (id) => { const k = this.K.get(id); this.K.delete(id); if (k && ![...this.K.values()].includes(k)) this.game.leave(k); } }); this.link.host(); }
  fresh() { this.rows = this.game.S.rows; this.v = this.game.view(this.me); this.v.at = performance.now(); }
  hear(id, o) {
    this.seen.set(id, Date.now()); const k = this.K.get(id); if (o.t === 'hello') {
      const key = String(o.key || '').slice(0, 24); if (o.v !== VER) return this.no(id, 'old'); if (!key || key === this.me || this.out.has(key)) return this.no(id, 'out'); for (const [i, x] of this.K) if (x === key && i !== id) { this.K.delete(i); this.link.drop(i); }
      if (!this.game.who(key) && this.game.S.people.length >= 10) return this.no(id, 'full'); this.K.set(id, key); this.game.join(key, o.name); this.rows.forEach((row, i) => this.link.text(id, { t: 'row', i, row })); return;
    }
    if (!k) return; const p = this.game.who(k); if (p && !p.on) this.game.join(k, p.name); if (o.t !== 'hb') this.act(k, o);
  }
  no(id, why) { this.link.text(id, { t: 'no', why }); this.link.drop(id); }
  act(k, o) { const g = this.game; if (o.t === 'call') g.call(k, o.l); else if (o.t === 'ans' && same(o.a)) g.answer(k, o.r, o.a); else if (o.t === 'ring') g.ring(k); else if (o.t === 'vote') g.vote(k, String(o.id), String(o.c), o.y); else if (o.t === 'ready') g.ready(k, o.y !== false); else if (o.t === 'bye') g.leave(k, true); }
  do(o) { const g = this.game; if (o.t === 'set') g.set(o.cfg); else if (o.t === 'start') g.start(); else if (o.t === 'go') g.go(true); else if (o.t === 'again') g.again(); else if (o.t === 'kick') { this.out.add(o.id); for (const [i, k] of this.K) if (k === o.id) { this.K.delete(i); this.no(i, 'out'); } g.leave(o.id, true); } else this.act(this.me, o); }
  news(e) {
    if (!this.game) return; this.fresh(); const all = (o) => { for (const id of this.K.keys()) this.link.text(id, o); };
    if (e === 'filled') all({ t: 'f', f: this.v.filled }); else if (this.K.size) { if (e === 'vote' || (e === 'phase' && this.v.phase === 'check')) all({ t: 'row', i: this.rows.length - 1, row: this.rows.at(-1) }); for (const [id, k] of this.K) this.link.text(id, { t: 'st', v: this.game.view(k) }); }
    this.save({ me: this.me, code: this.code, at: Date.now(), S: this.game.S, mine: [...this.game.mine] }); this.on(e);
  }
  close() { clearInterval(this.T); clearInterval(this.B); for (const id of this.K?.keys() || []) this.link.text(id, { t: 'no', why: 'end' }); const l = this.link; this.link = null; if (l) setTimeout(() => l.close(), 250); this.K.clear(); }
}
// the time a page was closed does not count
export const wake = (o) => { const d = Date.now() - o.at; if (o.S.until) o.S.until += d; o.S.since += d; return o.S; };

export class Guest {
  constructor({ code, key, name, on, link = Link }) { this.me = key; this.code = code; this.name = name; this.on = on; this.rows = []; this.v = null; this.net = 'join'; this.L = link; this.tries = 0; this.go(); this.B = setInterval(() => { if (this.net !== 'ok') return; this.link.text(0, { t: 'hb' }); if (Date.now() - this.heard > QUIET) this.lost(); }, BEAT); }
  go() { this.link?.close(); const l = this.link = new this.L(this.code, { ready: () => l.text(0, { t: 'hello', v: VER, key: this.me, name: this.name }), fail: (w) => this.failed(w), leave: () => this.lost(), text: (_, o) => this.hear(o) }); l.join(); }
  failed(w) { if (this.off) return; if (this.v && this.tries < 12 && w !== 'browser') { this.tries++; this.W = setTimeout(() => this.off || this.go(), 2500); return; } this.net = 'fail'; this.why = this.v && w === 'room' ? 'end' : w; this.on('net'); }
  lost() { if (this.off || this.net === 'fail') return; if (this.net !== 'lost') { this.net = 'lost'; this.on('net'); } clearTimeout(this.W); this.W = setTimeout(() => this.off || this.go(), 800); }
  hear(o) {
    this.heard = Date.now(); if (o.t === 'no') { this.net = 'fail'; this.why = o.why; this.link.close(); return this.on('net'); } if (o.t === 'hb') return;
    if (o.t === 'row' && same(o.row) && o.i >= 0 && o.i < 50) { this.rows[o.i] = o.row; if (this.v?.phase === 'check') this.on('vote'); return; } if (o.t === 'f' && this.v && same(o.f)) { this.v.filled = o.f; return this.on('filled'); }
    if (o.t === 'st' && same(o.v)) { const was = this.v; this.v = o.v; this.v.at = performance.now(); this.rows.length = Math.min(this.rows.length, o.v.rows); this.tries = 0; const back = this.net !== 'ok'; this.net = 'ok'; this.on(!was || back || was.phase !== o.v.phase || was.round !== o.v.round || was.stop !== o.v.stop ? 'phase' : 'people'); }
  }
  do(o) { if (this.net === 'ok') this.link.text(0, o); }
  close() { this.off = true; clearInterval(this.B); clearTimeout(this.W); this.link.text(0, { t: 'bye' }); const l = this.link; setTimeout(() => l.close(), 250); }
}
