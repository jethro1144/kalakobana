// How the browsers reach each other: straight (WebRTC). The public PeerJS service only introduces them by the number of the room.
//   on: ready(), join(id), leave(id), text(id, object), fail(reason). For a guest the host is always id 0.
import { Peer } from 'peerjs';
const NET = { debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } }, PRE = 'kalakobana-1-';
export const newCode = () => String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000);
export const cleanCode = (s) => String(s || '').replace(/\D/g, '').slice(0, 5);
export class Link {
  constructor(code, on = {}) { this.code = code; this.on = on; this.C = new Map(); this.n = 0; }
  host() {
    this.isHost = true; const p = this.peer = new Peer(PRE + this.code, NET); this.keep(p); p.on('open', () => { if (!this.off && !this.up) { this.up = true; this.on.ready?.(); } }); p.on('connection', (c) => this.take(c, ++this.n));
    p.on('error', (e) => { if (this.off || this.up) return; this.on.fail?.(e.type === 'unavailable-id' ? 'taken' : e.type === 'browser-incompatible' ? 'browser' : 'service'); });
  }
  // the introduction service may drop an idle page: come back, so that friends can still find the room
  keep(p) { p.on('disconnected', () => { if (!this.off && !p.destroyed) setTimeout(() => { if (!this.off && !p.destroyed && p.disconnected) p.reconnect(); }, 1200); }); }
  join(wait = 14000) {
    this.isHost = false; const p = this.peer = new Peer(NET); let done = false, found = false; const fail = (w) => { if (done || this.off) return; done = true; clearTimeout(T); p.destroy(); this.on.fail?.(w); }, T = setTimeout(() => fail(found ? 'network' : 'service'), wait);
    p.on('open', () => { if (done) return; found = true; this.take(p.connect(PRE + this.code, { reliable: true, serialization: 'raw' }), 0, () => { done = true; clearTimeout(T); this.on.ready?.(); }); }); p.on('error', (e) => { if (e.type === 'peer-unavailable') fail('room'); else if (e.type === 'browser-incompatible') fail('browser'); else if (!found) fail('service'); });
  }
  take(c, id, open) {
    const gone = () => { if (this.C.get(id) === c) { this.C.delete(id); if (!this.off) this.on.leave?.(id); } };
    c.on('open', () => { if (this.off) return c.close(); this.C.set(id, c); open?.(); if (id) this.on.join?.(id); c.on('data', (d) => { if (typeof d !== 'string' || d.length > 200000) return; let o; try { o = JSON.parse(d); } catch { return; } if (o && typeof o === 'object') this.on.text?.(id, o); }); });
    c.on('close', gone); c.on('error', () => {}); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') gone(); });
  }
  text(id, o) { const c = this.C.get(id); if (c?.open) c.send(JSON.stringify(o)); }
  drop(id) { const c = this.C.get(id); this.C.delete(id); if (c) setTimeout(() => c.close(), 300); }
  close() { this.off = true; for (const c of this.C.values()) c.close(); this.peer?.destroy(); this.C.clear(); }
}
