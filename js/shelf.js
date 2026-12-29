// 서재: 분류마다 한 무더기로 쌓은 책. 한 번 누르면 앞으로 나오고, 한 번 더 누르면 책을 꺼낸다
import { $, $$, el, btn, icon, seg, toast, sheet, ask, setting, keep } from './ui.js';
import * as db from './db.js';
import { openPdf, cover as shoot, fingerprint, looksPdf, close, LIMIT } from './pdf.js';
import * as backup from './backup.js';
import * as Book from './book.js';
import * as Stage from './stage.js';
import * as Reader from './reader.js';
import * as AI from './ai.js';
import * as Lock from './lock.js';
import * as Edit from './edit.js';
const wall = $('#wall'), q = $('#q'), tip = $('#tip'), hits = $('#hits'), NONE = '분류 없음', RN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'], HEAP = 16, clean = t => t.replace(/\s/g, '').toLowerCase();
let every = [], all = [], editing = false, peek = '', target = null, picked = '*all', heaps = new Map(), width = 0;
const part = b => b.done ? 100 : b.seen ? Math.min(100, Math.round(b.last / b.pages * 100)) : 0, size = n => n > 1e9 ? (n / 1e9).toFixed(1) + 'GB' : Math.round(n / 1e6) + 'MB', byId = id => every.find(b => b.id === id);
const ago = t => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d < 1 ? '오늘' : d < 2 ? '어제' : d < 30 ? d + '일 전' : new Date(t).toLocaleDateString('ko-KR'); };
const state = b => b.ghost ? ['PDF가 없습니다', '파일을 추가하면 이어집니다'] : [b.done ? '완독' : b.seen ? part(b) + '% 읽음' : b.pages + '쪽', b.seen ? '최근 열람: ' + ago(b.seen) : '아직 펴지 않은 책'];
const series = b => heaps.get(b.id) || b.folder || NONE, slot = id => $(`[data-u="${CSS.escape(id)}"]`, wall);
function tell(b, tap) { tip.replaceChildren(el('small', { textContent: [Book.parts(b).unit, series(b)].filter(Boolean).join(', ') }), el('b', { textContent: Book.parts(b).title }), el('span', { textContent: state(b).join(' · ') }), tap ? el('span', { className: 'tap', textContent: '한 번 더 누르면 책을 꺼냅니다' }) : ''); tip.dataset.c = Book.tone(Book.motif(b)); tip.hidden = false; }
const hush = () => { tip.hidden = true; };
const pop = (n, now) => { const v = n?.ownerSVGElement; if (!v || v.dataset.open === n.dataset.u) return false; Book.pull(v, n, byId(n.dataset.u), now); return true; };
const settle = n => { const v = n?.ownerSVGElement; if (v?.isConnected) Book.pull(v, null); };
const calm = but => $$('.iso>svg', wall).forEach(x => x !== but && x.dataset.open && Book.pull(x, null)), take = (b, n) => { hush(); Stage.pull(b, n); };
const name = (n, b) => n.setAttribute('aria-label', [b.title, ...state(b)].join(', '));
function heap(f, l, no, many) {
  const letters = new Set(l.map(b => Book.parts(b).k)), k = letters.size === 1 && [...letters][0] || Book.motifOf(f), t = (f || NONE) + (many ? ' ' + (RN[no] || no + 1) : ''); l.forEach(b => heaps.set(b.id, t)); const svg = Book.pile(k, l);
  for (const g of $$('g[data-u]', svg)) { const b = byId(g.dataset.u); name(g, b); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); take(b, g); } }; }
  for (const h of $$('.hz', svg)) { const b = byId(h.dataset.hit), g = $(`g[data-u="${CSS.escape(b.id)}"]`, svg); let was; h.onpointerdown = () => { was = svg.dataset.open === b.id; }; h.onpointerenter = e => { if (e.pointerType === 'touch' || Stage.busy()) return; pop(g); tell(b); }; h.onclick = e => { e.stopPropagation(); if (Stage.busy()) return; if (e.pointerType === 'touch' && !was) { calm(svg); pop(g); return tell(b, true); } take(b, g); }; }
  svg.onpointerleave = e => { if (e.pointerType === 'touch' || Stage.busy()) return; hush(); Book.pull(svg, null); };
  const d = el('div', { className: 'iso' }, svg, el('h2', {}, el('button', { type: 'button', onclick: () => { picked = f || '*none'; draw(); scrollTo(0, 0); }, 'aria-label': t + ' 표지 보기' }, Book.glyph(k, 34), el('b', {}, t, el('span', { textContent: l.length + '권' }))))); d.dataset.c = Book.tone(k); return d;
}
const tiles = l => el('div', { className: 'tiles' }, ...l.map(b => { const n = Book.cover(b, 'button'); n.dataset.u = b.id; name(n, b); if (b.ribbon) n.append(el('i', { className: 'ribbon' })); if (b.done) n.append(el('i', { className: 'seal' })); else if (part(b)) n.append(el('span', { className: 'read', textContent: part(b) + '%' })); n.onclick = () => take(b, n); return n; }));
function find() {
  const w = clean(q.value), F = w ? all.filter(b => clean(b.title + b.folder).includes(w)) : []; for (const n of $$('[data-u]', wall)) n.classList.toggle('dim', !!w && !F.some(b => b.id === n.dataset.u)); hits.hidden = !w; if (!w) return;
  hits.replaceChildren(el('p', { textContent: F.length ? `${F.length}권에서 찾았습니다` : '맞는 책이 없습니다. 다른 낱말로 찾아 주세요.' }), el('div', {}, ...F.slice(0, 20).map(b => btn(b.title, () => { const n = slot(b.id); if (!n) return; q.blur(); n.scrollIntoView({ block: 'center' }); take(b, n); }))));
}
function draw() {
  hush(); $('#shelf').classList.toggle('editing', editing); $('#title').textContent = editing ? '편집' : '내 서재'; $('#b-edit').textContent = editing ? '완료' : '편집'; $('#b-edit').hidden = !editing && !every.length && !Edit.list().length; if (editing) { $('#empty').hidden = true; wall.replaceChildren(Edit.draw()); return; }
  const gone = Edit.hidden(); if (picked !== peek) peek = ''; all = every.filter(b => !gone.has(b.folder) || b.folder === peek);
  const O = { title: (a, b) => a.title.localeCompare(b.title, 'ko', { numeric: true }), added: (a, b) => b.added - a.added, seen: (a, b) => (b.seen || b.added) - (a.seen || a.added) }, L = [...all].sort(O[setting.order] || O.title), F = Edit.list().filter(f => !f.hidden || f.name === peek).map(f => f.name), loose = L.some(b => !b.folder), recent = all.filter(b => b.seen && !b.ghost).sort(O.seen);
  const C = [['*all', '전체', 'k'], ['*recent', '최근 읽은 책', 'k'], all.some(b => b.done) && ['*done', '완독', 'y'], ...F.map(f => [f, f, Book.tone(Book.motifOf(f))]), loose && F.length && ['*none', NONE, 'k']].filter(Boolean); if (!C.some(c => c[0] === picked)) picked = '*all'; if (q.value) picked = '*all';
  $('#chips').hidden = !all.length && !F.length; $('.find').hidden = !all.length; $('#empty').hidden = !!all.length || !!F.length || every.length > 0; $('#chips').replaceChildren(...C.map(([k, t, c]) => { const x = btn(t, () => { picked = k; q.value = ''; draw(); }); x.dataset.c = c; x.setAttribute('aria-pressed', String(k === picked)); return x; }));
  const r = recent.find(b => !b.done), S = $('#strip'); S.hidden = !r; if (r) { const g = el('span', { className: 'gauge' }, el('i')); g.firstChild.style.width = part(r) + '%'; S.replaceChildren(el('span', { textContent: '이어 읽기' }), el('b', { textContent: r.title }), el('span', { textContent: `${r.last} / ${r.pages}쪽` }), g); S.onclick = () => { hush(); if (!slot(r.id)) { picked = '*all'; draw(); } Stage.straight(r, slot(r.id)); }; }
  heaps.clear(); if (!all.length && !F.length) wall.replaceChildren(...(every.length ? [el('p', { className: 'none', textContent: '지금 보이는 책이 없습니다. 숨긴 분류는 편집에서 다시 보이게 할 수 있습니다.' })] : [])); else {
    const W = wall.clientWidth, H = [...F, ...(loose ? [''] : [])].flatMap(f => { const l = L.filter(b => b.folder === f), n = Math.max(1, Math.ceil(l.length / HEAP)); return Array.from({ length: n }, (_, i) => heap(f, l.slice(i * HEAP, (i + 1) * HEAP), i, n > 1)); });
    if (picked === '*all') { const box = el('div', { className: 'isos' }, ...H); box.style.setProperty('--n', W > 1150 ? 4 : W > 820 ? 3 : W > 520 ? 2 : 1); wall.replaceChildren(box); }
    else { const l = picked === '*recent' ? recent : picked === '*done' ? L.filter(b => b.done) : L.filter(b => b.folder === (picked === '*none' ? '' : picked)), t = C.find(c => c[0] === picked), h = el('h2', { className: 'note' }, Book.glyph(picked[0] === '*' ? 'book' : Book.motifOf(picked), 38), t[1], el('span', { textContent: l.length + '권' })); h.dataset.c = t[2]; wall.replaceChildren(h, l.length ? tiles(l) : el('p', { className: 'none', textContent: picked[0] === '*' ? '아직 편 책이 없습니다. 책을 펴면 여기에 놓입니다.' : '아직 책이 없습니다. PDF 추가를 누르면 이 분류에 쌓을 수 있습니다.' })); }
  } find();
}
export async function refresh() {
  const [B, M] = await Promise.all([db.books(), db.marks()]), rib = new Set(M.filter(m => m.k === 'bm').map(m => m.book)); all = every = B.map(b => ({ ...b, ribbon: rib.has(b.id) })); await Edit.load(every); draw();
  const fresh = M.filter(m => m.at > setting.backupAt).length, N = $('#notice'); N.hidden = fresh < 20; if (fresh >= 20) N.replaceChildren(el('span', { textContent: `아직 백업하지 않은 표시가 ${fresh}개 있습니다.` }), btn('백업하기', doBackup));
}
// 전공서에서 내려받은 책이면 교과별로 나눠 쌓을지 묻는다
function offer(ids) { const T = every.filter(b => ids.includes(b.id) && !b.folder && Book.parts(b).k); if (T.length) toast(`전공서로 보이는 책 ${T.length}권이 있습니다.`, ['교과별로 쌓기', async () => { for (const b of T) await db.patchBook(b.id, { folder: Book.TRACK[Book.parts(b).k] }); refresh(); }], 12000); return T.length; }
async function add(files) {
  Stage.drop(); const fresh = [], folder = target ?? (picked[0] === '*' ? '' : picked); target = null;
  const A = $('#add'); A.disabled = true; let ok = 0; const bad = []; navigator.storage?.persist?.().catch(() => { });
  for (const [i, f] of files.entries()) {
    A.textContent = `${i + 1} / ${files.length} 꽂는 중`; let doc;
    try {
      if (f.size > LIMIT.bytes) throw Error('500MB보다 큽니다'); if (!await looksPdf(f)) throw Error('PDF가 아닙니다');
      const e = await navigator.storage?.estimate?.().catch(() => null); if (e?.quota && e.quota - e.usage < f.size * 1.1) throw Error('남은 저장 공간이 모자랍니다');
      const id = await fingerprint(f), old = await db.book(id); if (old && !old.ghost) throw Error('이미 있는 책입니다'); doc = await openPdf(f);
      const name = f.name.replace(/\.pdf$/i, '').normalize('NFC').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 200) || '제목 없음';
      const b = { title: name, folder, last: 1, seen: 0, done: false, ...old, id, pages: doc.numPages, added: Date.now(), bytes: f.size, cover: await shoot(doc).catch(() => null), ghost: false };
      await db.addBook(b, new Blob([f], { type: 'application/pdf' })); ok++; fresh.push(id);
    } catch (e) { if (!e.cancelled) bad.push([f.name, e.name === 'QuotaExceededError' ? '남은 저장 공간이 모자랍니다' : /[가-힣]/.test(e.message) ? e.message : '손상되었거나 읽을 수 없는 PDF입니다']); } finally { close(doc); }
  }
  A.disabled = false; A.textContent = 'PDF 추가'; $('#file').value = ''; await refresh(); if (bad.length) sheet(`${bad.length}개는 추가하지 못했습니다`, d => [...bad.slice(0, 50).map(([n, w]) => el('div', { className: 'row' }, el('span', { textContent: n }, el('em', { textContent: w })))), el('div', { className: 'acts' }, btn('확인', () => d.shut(), 'btn main'))]); else if (!offer(fresh) && ok) toast(`${ok}권을 쌓았습니다.`);
}
function menu(b) {
  sheet('책 관리', d => {
    const t = el('input', { type: 'text', id: 'm-t', value: b.title, maxLength: 200 }), f = el('input', { type: 'text', id: 'm-f', value: b.folder, maxLength: 40, placeholder: '예: 지형학' }), list = Edit.list().map(x => x.name).slice(0, 30), pick = el('div', { className: 'dots' }); pick.style.flexWrap = 'wrap'; pick.append(...list.map(x => btn(x, () => { f.value = x; }, 'btn'))); for (const x of pick.children) x.style.flex = 'none';
    return [el('label', { htmlFor: 'm-t', textContent: '제목' }), t, el('label', { htmlFor: 'm-f', textContent: '분류' }), f, list.length ? pick : null,
      el('div', { className: 'acts' }, btn(b.done ? '다시 읽는 중으로' : '다 읽음으로', async () => { await db.patchBook(b.id, { done: !b.done }); d.shut(); refresh(); }, 'btn'), btn('저장', async () => { await db.patchBook(b.id, { title: t.value.trim() || b.title, folder: Edit.clean(f.value) }); d.shut(); refresh(); }, 'btn main')),
      el('div', { className: 'acts' }, btn('서재에서 지우기', async () => { d.shut(); const n = (await db.marks(b.id)).length; if (!await ask('이 책을 지울까요?', [b.title, `앱 안의 PDF${n ? `와 표시 ${n}개가` : '가'} 지워지고 되돌릴 수 없습니다. 휴대폰 파일 앱에 있는 원본은 그대로입니다.`], '지우기', true)) return; await db.dropBook(b.id); Book.forget(b.id); refresh(); }, 'btn bad'))];
  });
}
const pwField = (id, text) => { const i = el('input', { type: 'password', id, autocomplete: 'off', maxLength: 200 }); return [el('label', { htmlFor: id, textContent: text }), i]; };
export function doBackup() {
  sheet('표시 백업', d => {
    const [l1, a] = pwField('bk-1', '백업 암호 (10자 이상)'), [l2, b] = pwField('bk-2', '한 번 더'), say = el('p', { role: 'status' }), acts = el('div', { className: 'acts' }), mk = btn('백업 파일 만들기', async () => {
      if (a.value.length < 10) return void (say.textContent = '10자 이상으로 정해 주세요. 낱말 서너 개를 이어 쓰면 기억하기 쉽습니다.'); if (a.value !== b.value) return void (say.textContent = '두 암호가 다릅니다.'); mk.disabled = true; say.textContent = '암호로 잠그고 있습니다.';
      try { const at = Date.now(), r = await backup.make(a.value), D = new Date(), name = `내서재_백업_${D.getFullYear()}${String(D.getMonth() + 1).padStart(2, '0')}${String(D.getDate()).padStart(2, '0')}.json`, f = new File([r.blob], name, { type: 'application/json' }); a.value = b.value = ''; say.textContent = `책 ${r.books}권의 읽던 자리와 표시 ${r.marks}개를 잠갔습니다.`;
        acts.replaceChildren(btn('파일로 내보내기', async () => { try { if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const u = URL.createObjectURL(f); el('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } setting.backupAt = at; keep(); d.shut(); toast('백업 파일을 내보냈습니다.'); refresh(); } catch (e) { if (e.name !== 'AbortError') say.textContent = '내보내지 못했습니다. 다시 눌러 주세요.'; } }, 'btn main')); } catch { say.textContent = '백업을 만들지 못했습니다.'; mk.disabled = false; }
    }, 'btn main'); acts.append(mk);
    return [el('p', { textContent: '북마크, 형광펜, 메모, 읽던 자리를 암호로 잠가 파일로 만듭니다. PDF는 들어가지 않습니다. 암호를 잊으면 누구도 열 수 없습니다.' }), l1, a, l2, b, say, acts];
  });
}
function doRestore() {
  const pick = el('input', { type: 'file', accept: '.json,application/json' }); pick.addEventListener('cancel', Lock.resume); Lock.pause(); pick.onchange = () => { Lock.resume(); const f = pick.files[0]; if (!f) return; sheet('백업 되돌리기', d => { const [l, a] = pwField('rs-1', '백업할 때 정한 암호'), say = el('p', { role: 'status' }), g = btn('되돌리기', async () => { g.disabled = true; say.textContent = '여는 중입니다.'; try { const r = await backup.restore(f, a.value); d.shut(); await refresh(); toast(`표시 ${r.marks}개를 되돌렸습니다.`); } catch (e) { say.textContent = /[가-힣]/.test(e.message) ? e.message : '되돌리지 못했습니다.'; g.disabled = false; } a.value = ''; }, 'btn main'); return [el('p', { textContent: '지금 있는 표시는 지우지 않고 합칩니다. 같은 표시는 나중에 고친 쪽을 남깁니다.' }), l, a, say, el('div', { className: 'acts' }, g)]; }); }; pick.click();
}
async function settings() {
  const e = await navigator.storage?.estimate?.().catch(() => null), safe = await navigator.storage?.persisted?.().catch(() => false), used = every.reduce((s, b) => s + (b.bytes || 0), 0), solo = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  sheet('설정과 백업', d => [
    el('div', { className: 'acts' }, btn('표시 백업', () => { d.shut(); doBackup(); }, 'btn main'), btn('되돌리기', () => { d.shut(); doRestore(); }, 'btn')),
    el('p', { textContent: setting.backupAt ? `마지막 백업: ${new Date(setting.backupAt).toLocaleDateString('ko-KR')}` : '아직 백업한 적이 없습니다.' }),
    el('h3', { textContent: '앱 암호' }), el('p', { textContent: Lock.active() ? '켜져 있습니다. 책과 메모가 암호로 잠겨 저장됩니다.' : '꺼져 있습니다. 켜면 앱을 열 때 암호를 묻고, 책과 메모를 잠가 저장합니다.' }), el('div', { className: 'acts' }, btn(Lock.active() ? '앱 암호 관리' : '앱 암호 켜기', () => { d.shut(); Lock.active() ? Lock.manage() : Lock.turnOn(doBackup); }, 'btn')),
    el('h3', { textContent: '표지 그림' }), seg([['art', '전공서처럼 그린 표지'], ['photo', 'PDF 첫 쪽']], setting.face, v => { setting.face = v; keep(); draw(); }), el('h3', { textContent: '쌓는 순서' }), seg([['title', '제목'], ['added', '추가한 순'], ['seen', '읽은 순']], setting.order, v => { setting.order = v; keep(); draw(); }), el('h3', { textContent: '책을 꺼내고 펴는 움직임' }), seg([[true, '켬'], [false, '끔']], setting.move, v => { setting.move = v; keep(); }),
    el('h3', { textContent: '저장 공간' }), el('p', { textContent: `책 ${every.length}권, ${size(used)}${e?.quota ? ` (이 앱이 쓸 수 있는 공간 약 ${size(e.quota)})` : ''}` }), el('p', { textContent: safe ? '휴대폰이 이 앱의 책을 마음대로 지우지 않도록 허락받았습니다.' : '휴대폰 공간이 아주 모자라면 책이 지워질 수 있습니다. 백업을 해 두세요.' }), !solo && el('p', { textContent: '지금은 브라우저에서 열려 있습니다. 홈 화면에 추가한 뒤 그 아이콘으로 열어 책을 꽂아 주세요. 브라우저의 서재와 따로 저장될 수 있습니다.' }),
    el('h3', { textContent: '보안' }), el('p', { textContent: '책과 표시는 이 기기에만 있습니다. 앱은 외부로 자료를 보낼 수 없게 잠겨 있고, AI에 묻기만 직접 누르셨을 때 휴대폰의 공유 창으로 넘깁니다. PDF 속 프로그램은 실행하지 않습니다. 잠금 화면 암호가 책을 지키는 첫 자물쇠이니 꼭 켜 두세요.' }),
    el('div', { className: 'acts' }, btn('닫기', () => d.shut(), 'btn'))]);
}
export async function start() {
  await AI.load();
  Stage.wire({ pop, settle, slot, part, ago, series, menu: b => menu(byId(b.id) || b), files: () => { target = null; Lock.pause(); $('#file').click(); }, finish: async (b, on) => { await db.patchBook(b.id, { done: on }); await refresh(); slot(b.id)?.classList.add('out'); } }); Reader.wire(refresh);
  $('#logo').append(Book.glyph('book', 30)); $('#b-set').append(icon('gear')); $('#b-set').onclick = () => { hush(); settings(); }; const files = f => { target = f; Lock.pause(); $('#file').click(); }; $('#file').addEventListener('cancel', () => { target = null; Lock.resume(); });
  $('#add').onclick = () => { hush(); Edit.choose('어느 분류에 쌓을까요?', '분류를 누르면 PDF를 고르는 창이 열립니다.', files, picked[0] === '*' ? undefined : picked); };
  const leave = () => { editing = false; draw(); scrollTo(0, 0); }; Edit.wire({ refresh, look: f => { editing = false; if (history.state?.edit) history.replaceState(null, ''); peek = picked = f; draw(); scrollTo(0, 0); } });
  $('#b-edit').onclick = () => { if (editing) return history.state?.edit ? history.back() : leave(); hush(); editing = true; q.value = ''; Edit.begin(picked[0] === '*' && picked !== '*none' ? '*all' : picked); history.pushState({ edit: 1 }, ''); draw(); scrollTo(0, 0); }; addEventListener('popstate', () => { if (editing && !history.state?.edit) leave(); }); $('#file').onchange = e => (Lock.resume(), e.target.files.length) && add([...e.target.files]); q.oninput = () => { if (picked !== '*all') { picked = '*all'; draw(); } else find(); };
  wall.addEventListener('click', e => { if (!e.target.closest('.hz,button')) { hush(); calm(); } }); addEventListener('scroll', () => { if (!tip.hidden && !Stage.busy()) hush(); }, { passive: true }); new ResizeObserver(() => { const w = wall.clientWidth; if (w && w !== width) { const first = !width; width = w; if (!first && !Stage.busy()) draw(); } }).observe(wall); return refresh().then(() => { const w = AI.pending(), x = w && byId(w.book); if (x && !x.ghost && !Edit.hidden().has(x.folder)) toast(`'${x.title.slice(0, 20)}'에서 AI에 물어본 답이 있나요?`, ['책 열기', () => { hush(); Reader.read(x.id, w.p); }], 12000); });
}
