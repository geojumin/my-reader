// 이 기기 안의 저장소. 서버로 보내는 코드는 없다
// 앱 암호를 켜면 책, 표지, 제목, 표시가 모두 AES-256-GCM으로 잠겨 저장된다. 열쇠(key)는 메모리에만 있고 앱을 잠그면 사라진다
let D, key = null; const te = new TextEncoder(), td = new TextDecoder(), CH = 262144;
const open = () => D ??= new Promise((ok, no) => {
  const r = indexedDB.open('my-shelf', 2);
  r.onupgradeneeded = e => { const d = r.result; if (e.oldVersion < 1) { d.createObjectStore('books', { keyPath: 'id' }); d.createObjectStore('files'); d.createObjectStore('marks', { keyPath: 'id' }).createIndex('book', 'book'); } if (e.oldVersion < 2) d.createObjectStore('meta'); };
  r.onsuccess = () => { r.result.onclose = () => { D = null; }; r.result.onversionchange = () => { r.result.close(); D = null; }; ok(r.result); }; r.onerror = () => { D = null; no(r.error); };
});
async function tx(names, mode, work) { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(names, mode), q = work(...names.map(n => t.objectStore(n))); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('저장 실패')); }); }
// 읽고 고쳐 쓰는 일은 차례로 한다
let line = Promise.resolve(); const turn = f => { const p = line.then(f); line = p.catch(() => { }); return p; };

// ---------- 잠그고 풀기 ----------
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
async function seal(bytes, tag) { const iv = rnd(12); return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(tag) }, key, bytes)) }; }
async function unseal(e, tag) { if (!key) throw Error('잠겨 있습니다'); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: e.iv, additionalData: te.encode(tag) }, key, e.ct)); }
const json = x => te.encode(JSON.stringify(x));
async function encBook(b) { if (!key) return b; const { cover, ...x } = b, j = json(x), c = cover ? new Uint8Array(await cover.arrayBuffer()) : new Uint8Array(), u = new Uint8Array(4 + j.length + c.length); new DataView(u.buffer).setUint32(0, j.length); u.set(j, 4); u.set(c, 4 + j.length); return { id: b.id, e: await seal(u, 'book:' + b.id) }; }
async function decBook(r) { if (!r?.e) return r; const u = await unseal(r.e, 'book:' + r.id), n = new DataView(u.buffer).getUint32(0), c = u.slice(4 + n); return { ...JSON.parse(td.decode(u.subarray(4, 4 + n))), id: r.id, cover: c.length ? new Blob([c], { type: 'image/jpeg' }) : null }; }
const encMark = async m => key ? { id: m.id, book: m.book, e: await seal(json(m), 'mark:' + m.id + m.book) } : m, decMark = async r => r?.e ? { ...JSON.parse(td.decode(await unseal(r.e, 'mark:' + r.id + r.book))), id: r.id, book: r.book } : r;
// 파일은 256KB씩 따로 잠근다. 큰 책도 통째로 풀지 않고 보는 부분만 푼다
const ivAt = (head, i) => { const v = new Uint8Array(12); v.set(head); new DataView(v.buffer).setUint32(8, i); return v; }, fileTag = (id, i, size) => te.encode(`file:${id}:${i}:${size}`);
async function encFile(blob, id) { if (!key) return blob; const head = rnd(8), parts = [], k = key; for (let i = 0; i * CH < blob.size; i++) parts.push(new Blob([await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivAt(head, i), additionalData: fileTag(id, i, blob.size) }, k, await blob.slice(i * CH, (i + 1) * CH).arrayBuffer())])); return { e: 1, head, size: blob.size, blob: new Blob(parts) }; }
function decFile(f, id) {
  if (!f?.e) return f; const k = key, S = CH + 16, one = async i => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivAt(f.head, i), additionalData: fileTag(id, i, f.size) }, k, await f.blob.slice(i * S, (i + 1) * S).arrayBuffer()));
  return { size: f.size, slice: (a = 0, z = f.size) => ({ async arrayBuffer() { z = Math.min(z, f.size); const out = new Uint8Array(Math.max(0, z - a)); for (let i = Math.floor(a / CH); i * CH < z; i++) { const c = await one(i), s = i * CH, x = Math.max(a, s), y = Math.min(z, s + c.length); out.set(c.subarray(x - s, y - s), x - a); } return out.buffer; } }) };
}

// ---------- 책과 표시 ----------
export const books = async () => Promise.all((await tx(['books'], 'readonly', b => b.getAll())).map(decBook));
export const book = async id => decBook(await tx(['books'], 'readonly', b => b.get(id)));
export const addBook = async (b, blob) => { const r = await encBook(b), f = await encFile(blob, b.id); return tx(['books', 'files'], 'readwrite', (s, x) => { x.put(f, b.id); return s.put(r); }); };
export const file = async id => decFile(await tx(['files'], 'readonly', f => f.get(id)), id);
export const marks = async id => Promise.all((await tx(['marks'], 'readonly', m => id ? m.index('book').getAll(id) : m.getAll())).map(decMark));
export const putMark = m => turn(async () => { const r = await encMark(m); return tx(['marks'], 'readwrite', s => s.put(r)); });
export const dropMark = id => turn(() => tx(['marks'], 'readwrite', s => s.delete(id)));
export const dropBook = id => turn(() => tx(['books', 'files', 'marks'], 'readwrite', (b, f, m) => { b.delete(id); f.delete(id); const c = m.index('book').openKeyCursor(IDBKeyRange.only(id)); c.onsuccess = () => { if (c.result) { m.delete(c.result.primaryKey); c.result.continue(); } }; }));
export const patchBook = (id, change) => turn(async () => { const b = await book(id); if (!b) return; const r = await encBook({ ...b, ...change }); return tx(['books'], 'readwrite', s => s.put(r)); });
export const patchMany = (ids, change) => turn(async () => { const R = []; for (const id of ids) { const b = await book(id); if (b) R.push(await encBook({ ...b, ...change })); } return tx(['books'], 'readwrite', s => { R.forEach(r => s.put(r)); }); });
export const merge = (B, M) => turn(async () => { const b = await Promise.all(B.map(encBook)), m = await Promise.all(M.map(encMark)); return tx(['books', 'marks'], 'readwrite', (x, y) => { b.forEach(r => x.put(r)); m.forEach(r => y.put(r)); }); });
const getMeta = k => tx(['meta'], 'readonly', m => m.get(k)), setMeta = (k, v) => tx(['meta'], 'readwrite', m => v == null ? m.delete(k) : m.put(v, k));
export const note = async k => { const r = await getMeta('n:' + k).catch(() => null); return r?.e ? JSON.parse(td.decode(await unseal(r.e, 'n:' + k))) : r?.v ?? null; };
export const setNote = (k, v) => turn(async () => setMeta('n:' + k, v == null ? null : key ? { e: await seal(json(v), 'n:' + k) } : { v }));

// ---------- 앱 암호 ----------
const ITER = 600000;
async function kek(pw, salt, iter) { const k = await crypto.subtle.importKey('raw', te.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
const wrapTag = te.encode('my-shelf-lock-1'), use = async raw => { key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); };
async function wrap(raw, pw, digits) { const salt = rnd(16), iv = rnd(12); return { v: 1, digits, iter: ITER, salt, iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: wrapTag }, await kek(pw, salt, ITER), raw)), state: 'on' }; }
export const lock = () => getMeta('lock');
export const waitLeft = async () => { const t = await getMeta('tries'); return t ? Math.max(0, t.until - Date.now()) : 0; };
async function rawKey(pw) { // 여러 번 틀리면 점점 오래 기다린다
  const L = await lock(), t = await getMeta('tries') || { n: 0, until: 0 }; if (t.until > Date.now()) throw Object.assign(Error('기다림'), { wait: t.until - Date.now() });
  try { const raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: L.iv, additionalData: wrapTag }, await kek(pw, L.salt, L.iter), L.ct)); if (t.n) await setMeta('tries', null); return raw; }
  catch { const n = t.n + 1, w = n < 5 ? 0 : Math.min(3600e3, 30e3 * 2 ** (n - 5)); await setMeta('tries', { n, until: Date.now() + w }); throw Object.assign(Error('틀림'), { wrong: true, wait: w, left: Math.max(0, 5 - n) }); }
}
// 잠그거나 푸는 도중에 앱이 꺼져도 잃는 책이 없게, 한 권씩 끝내고 남은 것은 다음에 이어서 한다
async function convert(on, say) {
  const ids = await tx(['books'], 'readonly', b => b.getAllKeys()); let i = 0;
  for (const id of ids) { say?.(++i, ids.length); await turn(async () => { const [r, f] = await Promise.all([tx(['books'], 'readonly', s => s.get(id)), tx(['files'], 'readonly', s => s.get(id))]); if (!r) return; const doB = !!r.e !== on, doF = f && !!f.e !== on; if (!doB && !doF) return; const b = doB ? await decBook(r) : null; let nb = r, nf = f;
      if (on) { if (doB) nb = await encBook(b); if (doF) nf = await encFile(f, id); } else { if (doB) nb = b; if (doF) { const x = decFile(f, id), P = []; for (let a = 0; a < x.size; a += CH * 8) P.push(new Blob([await x.slice(a, a + CH * 8).arrayBuffer()])); nf = new Blob(P, { type: 'application/pdf' }); } }
      await tx(['books', 'files'], 'readwrite', (s, y) => { s.put(nb); if (nf) y.put(nf, id); }); }); }
  await turn(async () => { const R = (await tx(['marks'], 'readonly', m => m.getAll())).filter(r => !!r.e !== on), N = await Promise.all(R.map(on ? encMark : decMark)); await tx(['marks'], 'readwrite', s => { N.forEach(x => s.put(x)); }); });
  for (const k of ['ask', 'folders']) { const n = await note(k); if (n) await (on ? setNote(k, n) : setMeta('n:' + k, { v: n })); }
}
export async function turnOn(pw, digits, say) { const raw = rnd(32); await setMeta('lock', await wrap(raw, pw, digits)); await use(raw); raw.fill(0); await convert(true, say); }
export async function unlock(pw, say) { const L = await lock(), raw = await rawKey(pw); await use(raw); raw.fill(0); if (L.state === 'off') { await convert(false, say); await setMeta('lock', null); key = null; } else await convert(true, (i, n) => n > 0 && say?.(i, n)); }
export async function change(old, pw, digits) { const raw = await rawKey(old); await setMeta('lock', await wrap(raw, pw, digits)); raw.fill(0); }
export async function turnOff(pw, say) { (await rawKey(pw)).fill(0); await setMeta('lock', { ...await lock(), state: 'off' }); await convert(false, say); await setMeta('lock', null); key = null; }
export const erase = async () => { key = null; (await open()).close(); D = null; await new Promise((ok, no) => { const r = indexedDB.deleteDatabase('my-shelf'); r.onsuccess = ok; r.onerror = () => no(r.error); r.onblocked = () => no(Error('다른 창에서 열려 있습니다')); }); };
