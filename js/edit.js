// 분류 편집: 새로 만들기, 이름 바꾸기, 숨기기, 지우기, 여러 권 골라 옮기기
import { $, el, btn, sheet, ask, seg, toast } from './ui.js';
import * as db from './db.js';
import * as Book from './book.js';
const NOTE = 'folders', NONE = '분류 없음'; let saved = [], books = [], again = () => { }, look = () => { }, tab = 'books', from = '*all', word = '', chosen = new Set();
export const clean = t => String(t ?? '').normalize('NFC').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().replace(/^\*+/, '').trim().slice(0, 40);
export const valid = L => { const seen = new Set(), out = []; for (const f of Array.isArray(L) ? L.slice(0, 500) : []) { const name = typeof f?.name === 'string' ? clean(f.name) : ''; if (name && !seen.has(name)) { seen.add(name); out.push({ name, hidden: f.hidden === true }); } } return out; };
export async function load(all) { books = all; saved = valid(await db.note(NOTE).catch(() => [])); }
// 만들어 둔 분류와 책에 적힌 분류를 합친 목록
export function list() { const M = new Map(saved.map(f => [f.name, { ...f, n: 0 }])); for (const b of books) if (b.folder) { if (!M.has(b.folder)) M.set(b.folder, { name: b.folder, hidden: false, n: 0 }); M.get(b.folder).n++; } return [...M.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })); }
export const hidden = () => new Set(saved.filter(f => f.hidden).map(f => f.name));
const store = () => db.setNote(NOTE, saved);
export function ensure(name) { if (name && !saved.some(f => f.name === name)) { saved.push({ name, hidden: false }); return store(); } }
const sign = (f, z = 26) => { const k = f ? Book.motifOf(f) : 'book', g = Book.glyph(k, z), s = el('i', { className: 'sign' }, g); s.dataset.c = f ? Book.tone(k) : 'k'; return s; };
// 분류 하나를 고르는 창. 고른 순간 곧바로 이어서 일해야 하므로(파일 고르기 창) 약속 대신 함수를 부른다
export function choose(title, hint, pick, now) {
  return sheet(title, d => {
    const i = el('input', { type: 'text', id: 'nf', maxLength: 40, placeholder: '새 분류 이름', autocomplete: 'off' }), say = el('p', { role: 'status' }), go = name => { d.shut(); pick(name); }, one = (name, n, hid) => { const x = el('button', { type: 'button', className: 'row pick', onclick: () => go(name) }, sign(name), el('span', { textContent: name || NONE }), el('small', { textContent: (hid ? '숨김 · ' : '') + n + '권' })); if (name === now) x.setAttribute('aria-current', 'true'); return x; };
    const make = () => { const v = clean(i.value); if (!v) return void (say.textContent = '분류 이름을 적어 주세요.'); ensure(v); go(v); }; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); make(); } };
    return [hint && el('p', { textContent: hint }), ...list().map(f => one(f.name, f.n, f.hidden)), one('', books.filter(b => !b.folder).length), el('label', { htmlFor: 'nf', textContent: '새 분류' }), el('div', { className: 'pairs' }, i, btn('만들어 넣기', make, 'btn main')), say];
  });
}
export function wire(h) { again = h.refresh; look = h.look; }
export function begin(f) { tab = 'books'; from = f; word = ''; chosen.clear(); }
export const draw = () => {
  chosen = new Set([...chosen].filter(id => books.some(b => b.id === id))); const box = el('div', { className: 'edit' }, seg([['books', '책'], ['folders', '분류']], tab, v => { tab = v; paint(); })), body = el('div'); box.append(body);
  const paint = () => { body.replaceChildren(...(tab === 'books' ? pickBooks(paint) : folders())); }; paint(); return box;
};
function pickBooks(paint) {
  const F = list(), sel = el('select', { id: 'e-f' }, ...[['*all', `모든 책 ${books.length}권`], ['*none', `${NONE} ${books.filter(b => !b.folder).length}권`], ...F.map(f => [f.name, `${f.name} ${f.n}권${f.hidden ? ' (숨김)' : ''}`])].map(([v, t]) => el('option', { value: v, textContent: t }))); if (![...sel.options].some(o => o.value === from)) from = '*all'; sel.value = from; sel.onchange = () => { from = sel.value; paint(); };
  const q = el('input', { type: 'search', id: 'e-q', placeholder: '제목으로 찾기', value: word, maxLength: 100, autocomplete: 'off' }), rows = el('div'), bar = el('div', { className: 'ebar' }), every = btn('', () => { const L = shown(), full = L.every(b => chosen.has(b.id)); L.forEach(b => full ? chosen.delete(b.id) : chosen.add(b.id)); fill(); }, 'every');
  const key = t => t.replace(/\s/g, '').toLowerCase(), shown = () => books.filter(b => (from === '*all' || b.folder === (from === '*none' ? '' : from)) && key(b.title).includes(key(word))).sort((a, b) => a.title.localeCompare(b.title, 'ko', { numeric: true }));
  const count = () => { const L = shown(), n = chosen.size; every.hidden = !L.length; every.textContent = L.length && L.every(b => chosen.has(b.id)) ? '모두 풀기' : `보이는 ${L.length}권 모두 고르기`; bar.hidden = !n; bar.replaceChildren(el('b', { textContent: n + '권 고름' }), btn('풀기', () => { chosen.clear(); fill(); }, 'btn'), btn('삭제', wipe, 'btn bad'), btn('분류에 넣기', move, 'btn main')); };
  const fill = () => { const L = shown(); rows.replaceChildren(...L.map(b => { const c = el('input', { type: 'checkbox', checked: chosen.has(b.id) }); c.onchange = () => { c.checked ? chosen.add(b.id) : chosen.delete(b.id); count(); }; return el('label', { className: 'row ck' }, c, sign(b.folder, 22), el('span', {}, b.title, el('em', { textContent: b.folder || NONE }))); })); if (!L.length) rows.append(el('p', { className: 'none', textContent: books.length ? '여기에는 책이 없습니다.' : '아직 책이 없습니다.' })); count(); };
  q.oninput = () => { word = q.value; fill(); };
  const move = () => choose(`${chosen.size}권을 어디에 넣을까요?`, '책은 한 분류에만 들어갑니다. 지금 있던 분류에서는 빠집니다.', async f => { const ids = [...chosen], n = ids.length; try { await db.patchMany(ids, { folder: f }); chosen.clear(); await again(); toast(`${n}권을 '${f || NONE}'에 넣었습니다.`); } catch { toast('옮기지 못했습니다. 다시 해 주세요.'); } });
  // 책 삭제: 고른 책의 PDF와 표시를 앱에서 지운다. 분류 지우기와는 별개다
  const wipe = async () => {
    const L = books.filter(b => chosen.has(b.id)).sort((a, b) => a.title.localeCompare(b.title, 'ko', { numeric: true })), n = L.length, ids = new Set(L.map(b => b.id)), m = (await db.marks()).filter(x => ids.has(x.book)).length;
    if (!await ask(`책 ${n}권을 삭제할까요?`, [el('div', { className: 'names' }, ...L.map(b => el('p', { textContent: b.title }))), `앱 안의 PDF${m ? `와 북마크·형광펜·메모 ${m}개가` : '가'} 지워지고 되돌릴 수 없습니다. 휴대폰 파일 앱에 있는 원본은 그대로입니다.`], `${n}권 삭제`, true)) return;
    let k = 0; try { for (const b of L) { await db.dropBook(b.id); Book.forget(b.id); chosen.delete(b.id); k++; } toast(`${n}권을 삭제했습니다.`); } catch { toast(`${k}권만 삭제했습니다. 나머지는 다시 해 주세요.`); } await again();
  };
  fill(); return [el('div', { className: 'find' }, el('label', { className: 'sr', htmlFor: 'e-f', textContent: '볼 분류' }), sel), el('label', { className: 'sr', htmlFor: 'e-q', textContent: '제목으로 찾기' }), q, every, rows, bar];
}
function folders() {
  const i = el('input', { type: 'text', id: 'e-n', maxLength: 40, placeholder: '새 분류 이름', autocomplete: 'off' }), say = el('p', { role: 'status' }), add = async () => { const v = clean(i.value); if (!v) return void (say.textContent = '분류 이름을 적어 주세요.'); if (list().some(f => f.name === v)) return void (say.textContent = '이미 있는 분류입니다.'); await ensure(v); await again(); toast(`'${v}' 분류를 만들었습니다.`); }; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  const F = list(); return [el('label', { className: 'sr', htmlFor: 'e-n', textContent: '새 분류 이름' }), el('div', { className: 'pairs' }, i, btn('만들기', add, 'btn main')), say, ...F.map(f => el('button', { type: 'button', className: 'row pick' + (f.hidden ? ' off' : ''), onclick: () => one(f) }, sign(f.name), el('span', { textContent: f.name }), el('small', { textContent: (f.hidden ? '숨김 · ' : '') + f.n + '권' }))), !F.length && el('p', { className: 'none', textContent: '아직 분류가 없습니다. 위에서 만들어 주세요.' })].filter(Boolean);
}
function one(f) {
  const mine = () => books.filter(b => b.folder === f.name).map(b => b.id);
  sheet(f.name, d => {
    const i = el('input', { type: 'text', id: 'e-r', value: f.name, maxLength: 40 }), say = el('p', { role: 'status' });
    return [el('label', { htmlFor: 'e-r', textContent: '이름' }), el('div', { className: 'pairs' }, i, btn('바꾸기', async () => { const v = clean(i.value); if (!v || v === f.name) return void (say.textContent = '새 이름을 적어 주세요.'); if (list().some(x => x.name === v)) return void (say.textContent = '이미 있는 분류입니다.'); await ensure(v); const x = saved.find(x => x.name === v); x.hidden = f.hidden; await db.patchMany(mine(), { folder: v }); saved = saved.filter(x => x.name !== f.name); await store(); d.shut(); await again(); toast('이름을 바꿨습니다.'); }, 'btn')), say,
      el('p', { textContent: f.hidden ? '지금은 서재, 찾기, 최근 읽은 책에 나오지 않습니다.' : '숨기면 서재, 찾기, 최근 읽은 책에 나오지 않습니다. 책은 그대로 있습니다.' }),
      el('div', { className: 'acts' }, btn(f.hidden ? '다시 보이기' : '숨기기', async () => { await ensure(f.name); saved.find(x => x.name === f.name).hidden = !f.hidden; await store(); d.shut(); await again(); toast(f.hidden ? '서재에 다시 보입니다.' : '서재에서 숨겼습니다. 편집에서 다시 보이게 할 수 있습니다.'); }, 'btn main'), f.hidden && btn('잠깐 보기', () => { d.shut(); look(f.name); }, 'btn')),
      el('div', { className: 'acts' }, btn('분류 지우기', async () => { d.shut(); if (!await ask(`'${f.name}' 분류를 지울까요?`, [f.n ? `책은 지워지지 않습니다. 들어 있던 ${f.n}권은 '${NONE}'으로 옮겨집니다.` : '비어 있는 분류입니다.', ...(f.hidden && f.n ? ['숨겨 둔 분류라서, 지우면 이 책들이 서재에 다시 보입니다.'] : [])], '분류 지우기', true)) return; await db.patchMany(mine(), { folder: '' }); saved = saved.filter(x => x.name !== f.name); await store(); await again(); toast('분류를 지웠습니다.'); }, 'btn bad'))];
  });
}
