// 표시와 읽던 자리 백업. 암호로 잠근 파일만 만든다(PBKDF2-SHA256 600,000회 → AES-256-GCM)
import * as db from './db.js';
import { valid } from './edit.js';
const TAG = 'my-shelf-backup', ITER = 600000, te = new TextEncoder();
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const un64 = s => { if (typeof s !== 'string') throw Error(); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
async function key(pw, salt, iter) { const k = await crypto.subtle.importKey('raw', te.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
export async function make(pw) {
  const books = (await db.books()).map(({ id, title, pages, folder, last, seen, added, done }) => ({ id, title, pages, folder, last, seen, added, done })), marks = await db.marks(), folders = valid(await db.note('folders'));
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(TAG + 1) }, await key(pw, salt, ITER), te.encode(JSON.stringify({ books, marks, folders })));
  return { blob: new Blob([JSON.stringify({ format: TAG, v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(ct)) })], { type: 'application/json' }), books: books.length, marks: marks.length };
}
// ---------- 되돌리기: 받은 값을 그대로 쓰지 않고, 아는 항목만 형식과 범위를 확인해 새로 만든다 ----------
const HEX = /^[0-9a-f]{64}$/, MID = /^[a-z0-9-]{4,60}$/i, now = () => Date.now() + 864e5;
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', time = x => int(x, 0, now()) ? x : 0;
export function cleanBook(b) { if (!b || !HEX.test(b.id) || !int(b.pages, 1, 20000)) return null; return { id: b.id, title: str(b.title, 200) || '제목 없음', pages: b.pages, folder: str(b.folder, 40), last: int(b.last, 1, b.pages) ? b.last : 1, seen: time(b.seen), added: time(b.added), done: b.done === true }; }
export function cleanMark(m) {
  if (!m || typeof m.id !== 'string' || !MID.test(m.id) || !HEX.test(m.book) || !int(m.p, 1, 20000) || !['hl', 'area', 'pin', 'bm'].includes(m.k)) return null;
  const f = x => typeof x === 'number' && x >= -.01 && x <= 1.01, r = Array.isArray(m.r) ? m.r.slice(0, 400).filter(q => Array.isArray(q) && q.length === 4 && q.every(f)).map(q => q.map(Number)) : []; if (m.k !== 'bm' && !r.length) return null;
  return { id: m.id, book: m.book, p: m.p, k: m.k, c: int(m.c, 0, 3) ? m.c : 0, r, q: str(m.q, 3000), note: str(m.note, 20000), at: time(m.at) };
}
export async function restore(file, pw) {
  if (file.size > 60 * 2 ** 20) throw Error('백업 파일이 너무 큽니다.'); let o, pay;
  try { o = JSON.parse(await file.text()); if (o.format !== TAG || o.v !== 1 || !int(o.iter, 100000, 2000000)) throw 0; } catch { throw Error('이 앱의 백업 파일이 아닙니다.'); }
  try { pay = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(o.iv), additionalData: te.encode(TAG + 1) }, await key(pw, un64(o.salt), o.iter), un64(o.data)))); } catch { throw Error('암호가 다르거나 파일이 바뀌었습니다. 아무것도 되돌리지 않았습니다.'); }
  if (!Array.isArray(pay?.books) || !Array.isArray(pay?.marks)) throw Error('백업 내용이 올바르지 않습니다.');
  const mine = new Map((await db.books()).map(b => [b.id, b])), had = new Map((await db.marks()).map(m => [m.id, m])), B = [], M = [];
  for (const x of pay.books.slice(0, 5000)) { const b = cleanBook(x); if (!b) continue; const cur = mine.get(b.id); if (!cur) { b.ghost = true; mine.set(b.id, b); B.push(b); } else if (b.seen > cur.seen) B.push({ ...cur, last: b.last, seen: b.seen, done: b.done }); }
  for (const x of pay.marks.slice(0, 200000)) { const m = cleanMark(x); if (m && mine.has(m.book) && m.p <= mine.get(m.book).pages && m.at >= (had.get(m.id)?.at ?? -1)) M.push(m); }
  await db.merge(B, M); const F = valid(await db.note('folders')); await db.setNote('folders', valid([...F, ...valid(pay.folders)])); return { books: B.length, marks: M.length };
}
