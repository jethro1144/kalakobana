import { readFileSync } from 'fs'; import { CATS, Words } from '../src/words.js';
export const raw = Object.fromEntries(CATS.map(({ id }) => [id, readFileSync(new URL(`../src/words/${id}.txt`, import.meta.url), 'utf8')])); export const words = new Words(raw);
export const dice = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
