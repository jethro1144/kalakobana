// The word lists and everything that is asked of them: is it a word, is it nearly a word, give me one.
export const AB = 'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ';
export const CATS = [['city', 'ქალაქი'], ['country', 'ქვეყანა'], ['name', 'სახელი'], ['surname', 'გვარი'], ['animal', 'ცხოველი'], ['plant', 'მცენარე'], ['river', 'მდინარე'], ['food', 'საკვები'], ['film', 'ფილმი']].map(([id, name]) => ({ id, name }));
export const catName = (id) => CATS.find((c) => c.id === id)?.name || '';

// the Georgian QWERTY layout, for people whose keyboard is switched to English
const KEYS = { a: 'ა', b: 'ბ', g: 'გ', d: 'დ', e: 'ე', v: 'ვ', z: 'ზ', T: 'თ', i: 'ი', k: 'კ', l: 'ლ', m: 'მ', n: 'ნ', o: 'ო', p: 'პ', J: 'ჟ', r: 'რ', s: 'ს', t: 'ტ', u: 'უ', f: 'ფ', q: 'ქ', R: 'ღ', y: 'ყ', S: 'შ', C: 'ჩ', c: 'ც', Z: 'ძ', w: 'წ', W: 'ჭ', x: 'ხ', j: 'ჯ', h: 'ჰ' };
export const geo = (s) => String(s ?? '').replace(/[\u1c90-\u1cbf]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x1c90 + 0x10d0)).replace(/[A-Za-z]/g, (c) => KEYS[c] || KEYS[c.toLowerCase()] || '');
export const norm = (s) => geo(s).replace(/[^ა-ჰ0-9]/g, '');
export const tidy = (s) => geo(s).replace(/[^ა-ჰ0-9 \-.,!?]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, 40);

// how many letters have to be changed, added, dropped or swapped; stops counting above `most`
export function apart(a, b, most = 2) {
  if (Math.abs(a.length - b.length) > most) return most + 1; let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const r = [i]; let low = i; for (let j = 1; j <= b.length; j++) { let v = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); r[j] = v; if (v < low) low = v; } if (low > most) return most + 1; p2 = p; p = r; }
  return p[b.length];
}

export class Words {
  // raw: { city: 'word, word\nword', ... }
  constructor(raw) {
    this.D = {}; this.size = 0; for (const { id } of CATS) { const L = this.D[id] = {}; for (const c of AB) L[c] = new Map(); for (const w of String(raw[id] || '').split(/[,\n]/)) { const t = w.trim(), n = norm(t); if (n && L[n[0]] && !L[n[0]].has(n)) { L[n[0]].set(n, t); this.size++; } } }
  }
  list(cat, letter) { return [...(this.D[cat]?.[letter]?.values() || [])]; }
  count(cat, letter) { return this.D[cat]?.[letter]?.size || 0; }
  // letters with which nearly every chosen category has something to write
  letters(cats) { return [...AB].filter((c) => cats.filter((k) => this.count(k, c) >= 2).length >= cats.length * .75); }
  // s: ok = a known word, fix = known with a misprint, ask = not known, bad = wrong letter, no = empty
  look(cat, letter, text) {
    const n = norm(text); if (!n) return { s: 'no' }; if (n[0] !== letter || n.length < 2) return { s: 'bad' }; const L = this.D[cat][letter]; if (L.has(n)) return { s: 'ok', w: L.get(n) };
    if (cat === 'surname' && /^.{2,}(შვილი|ძე)$/.test(n)) return { s: 'ok', w: tidy(text).trim() };
    const people = cat === 'name' || cat === 'surname', most = n.length >= 9 && !people ? 2 : n.length >= (people ? 6 : 5) ? 1 : 0; let best = null, d = most + 1; if (most) for (const [k, w] of L) { const x = apart(n, k, most); if (x < d) { d = x; best = w; } }
    return best ? { s: 'fix', w: best } : { s: 'ask' };
  }
  any(cat, letter, rnd = Math.random) { const L = this.list(cat, letter); return L.length ? L[Math.floor(rnd() * L.length)] : ''; }
}
