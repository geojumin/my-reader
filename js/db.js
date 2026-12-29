// 이 기기 안의 저장소. 서버로 보내는 코드는 없다
let D;
const open = () => D ??= new Promise((ok, no) => {
  const r = indexedDB.open('my-shelf', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('books', { keyPath: 'id' }); d.createObjectStore('files'); d.createObjectStore('marks', { keyPath: 'id' }).createIndex('book', 'book'); };
  r.onsuccess = () => { r.result.onclose = () => { D = null; }; r.result.onversionchange = () => { r.result.close(); D = null; }; ok(r.result); }; r.onerror = () => { D = null; no(r.error); };
});
async function tx(names, mode, work) { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(names, mode), q = work(...names.map(n => t.objectStore(n))); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('저장 실패')); }); }
export const books = () => tx(['books'], 'readonly', b => b.getAll());
export const book = id => tx(['books'], 'readonly', b => b.get(id));
export const putBook = b => tx(['books'], 'readwrite', s => s.put(b));
export const addBook = (b, blob) => tx(['books', 'files'], 'readwrite', (s, f) => { f.put(blob, b.id); return s.put(b); });
export const file = id => tx(['files'], 'readonly', f => f.get(id));
export const marks = id => tx(['marks'], 'readonly', m => id ? m.index('book').getAll(id) : m.getAll());
export const putMark = m => tx(['marks'], 'readwrite', s => s.put(m));
export const dropMark = id => tx(['marks'], 'readwrite', s => s.delete(id));
export const dropBook = id => tx(['books', 'files', 'marks'], 'readwrite', (b, f, m) => { b.delete(id); f.delete(id); const c = m.index('book').openKeyCursor(IDBKeyRange.only(id)); c.onsuccess = () => { if (c.result) { m.delete(c.result.primaryKey); c.result.continue(); } }; });
// 읽던 쪽만 고쳐 쓴다. 같은 때에 제목을 바꿔도 서로 덮어쓰지 않는다
export const patchBook = (id, change) => tx(['books'], 'readwrite', s => { const g = s.get(id); g.onsuccess = () => { if (g.result) s.put({ ...g.result, ...change }); }; });
export const merge = (B, M) => tx(['books', 'marks'], 'readwrite', (b, m) => { B.forEach(x => b.put(x)); M.forEach(x => m.put(x)); });
