// 읽기 화면: 펼치기, 책장 넘김, 확대, 표시. geolab 전공서의 넘김 방식을 휴대폰에 맞춰 옮겼다
import { $, $$, el, btn, icon, toast, sheet, ask, seg, clamp, setting, keep } from './ui.js';
import * as db from './db.js';
import { openPdf, close, TextLayer, safeLink, LIMIT } from './pdf.js';
import * as AI from './ai.js';
import * as Stage from './stage.js';
let refresh = () => { }; export const wire = f => { refresh = f; };
const R = $('#reader'), stage = $('#stage'), spread = $('#spread'), store = $('#store'), selbar = $('#selbar'), mode = $('#mode'), NAME = ['노랑', '연두', '분홍', '하늘'];
let b, doc, marks = [], at = 1, W = 0, H = 0, ratio = .707, zoom = 1, cache = new Map(), flying = null, turn = 0, tool = 'read', flash = '', texts = [], lock;
const strip = s => s.replace(/\s/g, ''), two = () => setting.view === '2' || setting.view === 'auto' && stage.clientWidth > stage.clientHeight * 1.1, step = () => two() ? 2 : 1;
const pair = p => two() ? [p - p % 2, p - p % 2 + 1] : [p], shown = () => pair(at).filter(p => p >= 1 && p <= b.pages), px = n => n + 'px';

// ---------- 쪽 만들기 ----------
function pageEl(n) {
  const k = n + '@' + W; if (cache.has(k)) { const e = cache.get(k); cache.delete(k); cache.set(k, e); return e; }
  const e = el('div', { className: 'pg' }); e.style.width = px(W); e.style.height = px(H); e.dataset.p = n; if (n < 1 || n > b.pages) e.classList.add('void'); else e.ready = render(e, n).catch(x => { if (x?.name !== 'RenderingCancelledException') console.warn('쪽 그리기', n, x?.message); });
  cache.set(k, e); if (cache.size > 8) for (const [q, x] of cache) { if (!x.isConnected || x.parentNode === store) { x.job?.cancel(); x.remove(); $$('canvas', x).forEach(c => { c.width = c.height = 0; }); cache.delete(q); if (cache.size <= 8) break; } }
  store.append(e); return e;
}
async function render(e, n) {
  const d = doc, w0 = W, h0 = H, pg = await d.getPage(n); if (d !== doc) return; const v = pg.getViewport({ scale: 1 }), s = Math.min(w0 / v.width, h0 / v.height), w = v.width * s, h = v.height * s;
  const q = Math.min(Math.max(1.5, Math.min(3, devicePixelRatio || 1)), Math.sqrt(LIMIT.canvas / (w * h))), vp = pg.getViewport({ scale: s * q }), c = el('canvas', { width: Math.max(1, Math.floor(vp.width)), height: Math.max(1, Math.floor(vp.height)) });
  const ink = el('div', { className: 'ink' }), film = el('div', { className: 'film' }, c, ink), tl = el('div', { className: 'textLayer' }), pins = el('div', { className: 'pins' }), sh = el('div', { className: 'sheet' }, film, tl, pins);
  for (const [k, x] of Object.entries({ width: w, height: h, left: (w0 - w) / 2, top: (h0 - h) / 2 })) sh.style[k] = px(x); tl.style.setProperty('--total-scale-factor', s); e.append(sh); e.sheet = sh;
  e.job = pg.render({ canvas: c, viewport: vp }); const text = pg.getTextContent().then(async t => { await (await TextLayer({ textContentSource: t, container: tl, viewport: pg.getViewport({ scale: s }) })).render(); });
  await Promise.all([e.job.promise, text.catch(() => { })]); e.job = null; e.text = strip(tl.textContent); draw(e);
  const A = await pg.getAnnotations().catch(() => []); e.links = A.filter(a => a.subtype === 'Link' && (a.dest || a.url)).slice(0, 500).map(a => { const T = v.transform, [x1, y1, x2, y2] = [0, 2].flatMap(i => [T[0] * a.rect[i] + T[2] * a.rect[i + 1] + T[4], T[1] * a.rect[i] + T[3] * a.rect[i + 1] + T[5]]); return { dest: a.dest, url: a.url, r: [Math.min(x1, x2) / v.width, Math.min(y1, y2) / v.height, Math.abs(x2 - x1) / v.width, Math.abs(y2 - y1) / v.height] }; });
}
function rects(e, from, len) { // 공백을 뺀 글자 자리 → 쪽 크기에 대한 비율 상자
  const box = e.sheet.getBoundingClientRect(), out = [], to = from + len, w = document.createTreeWalker($('.textLayer', e), NodeFilter.SHOW_TEXT); let k = 0, nd;
  while (nd = w.nextNode()) { const s = nd.data, a = k; k += strip(s).length; if (k <= from) continue; if (a >= to) break; let i0 = -1, i1 = 0, q = a; for (let i = 0; i < s.length; i++) if (/\S/.test(s[i])) { if (q >= from && q < to) { if (i0 < 0) i0 = i; i1 = i + 1; } q++; } if (i0 < 0) continue; const r = document.createRange(); r.setStart(nd, i0); r.setEnd(nd, i1); for (const c of r.getClientRects()) if (c.width > .5) out.push([(c.left - box.left) / box.width, (c.top - box.top) / box.height, c.width / box.width, c.height / box.height]); }
  const J = []; for (const c of out) { const p = J.at(-1); if (p && Math.abs(p[1] + p[3] / 2 - c[1] - c[3] / 2) < c[3] * .5 && c[0] - p[0] - p[2] < .03 && c[0] >= p[0] - .01) { const y = Math.min(p[1], c[1]); p[3] = Math.max(p[1] + p[3], c[1] + c[3]) - y; p[1] = y; p[2] = Math.max(p[2], c[0] + c[2] - p[0]); } else J.push([...c]); } return J.map(r => r.map(x => +clamp(x, 0, 1).toFixed(5)));
}
const place = (i, r) => { i.style.left = r[0] * 100 + '%'; i.style.top = r[1] * 100 + '%'; i.style.width = r[2] * 100 + '%'; i.style.height = r[3] * 100 + '%'; return i; };
function draw(e) {
  if (!e.sheet || e.text == null) return; const n = +e.dataset.p, ink = $('.ink', e), pins = $('.pins', e), M = marks.filter(m => m.p === n); ink.replaceChildren(); pins.replaceChildren();
  for (const m of M) { if (m.k === 'hl' || m.k === 'area') m.r.forEach(r => ink.append(place(el('i', { className: 'c' + m.c }), r))); if (m.k === 'pin' || m.note && m.k !== 'bm') { const p = el('span', { className: 'pin' }), r = m.r[0]; p.style.left = (m.k === 'pin' ? r[0] : Math.min(.96, r[0] + r[2])) * 100 + '%'; p.style.top = r[1] * 100 + '%'; pins.append(p); } if (m.k === 'bm') pins.append(el('span', { className: 'rib' })); }
  if (flash && e.isConnected) { const t = e.text.toLowerCase(); for (let i = t.indexOf(flash), k = 0; i >= 0 && k < 60; i = t.indexOf(flash, i + flash.length), k++) rects(e, i, flash.length).forEach(r => ink.append(place(el('i', { className: 'flash' }), r))); }
}
const redraw = () => { for (const e of cache.values()) draw(e); head(); };

// ---------- 펼치기와 넘기기 ----------
const clear = () => $$('.slot,.leaf', spread).forEach(x => { $$('.pg', x).forEach(y => store.append(y)); x.remove(); });
const slot = (c, e) => { const s = el('div', { className: 'slot ' + c + (e.classList.contains('void') ? ' none' : '') }, e); if (c === 'r') s.style.left = px(W); return s; };
function lay(p) { at = clamp(p, 1, b.pages); const P = pair(at).map(pageEl); clear(); spread.append(...P.map((e, i) => slot(i ? 'r' : 'l', e))); head(); save(); if (flash) P.forEach(draw); setTimeout(() => { if (doc && !flying) for (const q of [at + step(), at - step()]) if (q >= (two() ? 0 : 1) && q <= b.pages) pair(q).forEach(pageEl); }, 80); }
function save() { const last = shown()[0]; Object.assign(b, { last, seen: Date.now() }); db.patchBook(b.id, { last, seen: b.seen }).catch(() => toast('읽던 자리를 저장하지 못했습니다. 저장 공간을 확인해 주세요.')); }
function head() { const P = shown(); $('#r-no').textContent = `${P.join('-')} / ${b.pages}쪽`; $('#range').value = P[0]; const on = marks.some(m => m.k === 'bm' && P.includes(m.p)); $('#b-mark').replaceChildren(icon('rib', on)); $('#b-mark').setAttribute('aria-pressed', String(on)); $('#b-prev').disabled = !can(-1); $('#b-next').disabled = !can(1); }
const can = d => d > 0 ? pair(at).at(-1) < b.pages : pair(at)[0] > (two() ? 0 : 1);
function begin(dir) {
  if (flying || !can(dir)) return null; const dbl = two(), A = pair(at), B = pair(clamp(A[0] + dir * step(), dbl ? 0 : 1, b.pages)), lo = dir > 0 ? A : B, hi = dir > 0 ? B : A; unselect(); clear();
  const leaf = el('div', { className: 'leaf' }), sh = el('div', { className: 'shade' }), f = el('div', { className: 'face' }, pageEl(dbl ? lo[1] : lo[0]), sh), back = el('div', { className: 'pg' }); back.style.width = px(W); back.style.height = px(H); const g = el('div', { className: 'face rev' }, dbl ? pageEl(hi[0]) : back); leaf.append(f, g); leaf.style.width = px(W); leaf.style.height = px(H); leaf.style.left = px(dbl ? W : 0);
  spread.append(...(dbl ? [slot('l', pageEl(lo[0])), slot('r', pageEl(hi[1]))] : [slot('l', pageEl(hi[0]))]), leaf);
  const put = t => { flying.t = t; const a = (dir > 0 ? t : 1 - t) * (dbl ? 180 : 115); leaf.style.transform = `rotateY(${-a}deg)`; leaf.style.opacity = dbl ? 1 : clamp((115 - a) / 30, 0, 1); sh.style.opacity = Math.sin(Math.min(180, a) * Math.PI / 180) * .45; };
  flying = { t: 0, put, to: Math.max(1, B[0]), from: Math.max(1, A[0]), dir }; put(0); return flying;
}
function settle(done) { const F = flying, my = turn; if (!F) return; const t0 = performance.now(), a = F.t, z = done ? 1 : 0, D = 100 + 380 * Math.abs(z - a), f = t => { if (my !== turn) return; const u = clamp((t - t0) / D, 0, 1); F.put(a + (z - a) * (1 - (1 - u) ** 2)); if (u < 1) return requestAnimationFrame(f); flying = null; lay(done ? F.to : F.from); if (done) arrive(F.dir); }; requestAnimationFrame(f); }
function arrive(dir) { stage.scrollTo(0, 0); if (dir > 0 && !can(1) && !b.done) { b.done = true; db.patchBook(b.id, { done: true }); toast('끝까지 읽었습니다.'); } }
function next(dir) { if (!doc || flying) return; flash = ''; if (!can(dir)) { if (dir > 0) toast('마지막 쪽입니다.'); return; } if (setting.flip && !matchMedia('(prefers-reduced-motion:reduce)').matches) { begin(dir); settle(true); } else { lay(Math.max(1, pair(at)[0] + dir * step())); arrive(dir); } }
function jump(p) { if (flying) return; lay(p); stage.scrollTo(0, 0); }
function relay() { // 화면 크기나 보기 방식이 바뀌면 같은 쪽에서 다시 편다
  if (!doc || !stage.clientWidth) return; if (flying) { flying = null; turn++; } const n = two() ? 2 : 1, w = Math.floor(Math.min(stage.clientWidth / n, stage.clientHeight * ratio) * zoom), h = Math.round(w / ratio);
  if (w !== W || h !== H) { W = w; H = h; for (const x of cache.values()) { x.job?.cancel(); x.remove(); } cache.clear(); } spread.style.width = px(W * n); spread.style.height = px(H); spread.classList.toggle('two', n > 1); stage.classList.toggle('wide', W * n > stage.clientWidth + 1 || H > stage.clientHeight + 1); lay(at);
}
function zoomTo(z, x, y) { // 가리킨 곳을 중심으로
  const O = spread.getBoundingClientRect(), fx = (x - O.left) / O.width, fy = (y - O.top) / O.height, old = new Map($$('.slot .pg', spread).map(e => [e.dataset.p, $('canvas', e)])); zoom = z < 1.08 ? 1 : clamp(z, 1, 4); spread.style.transform = ''; relay();
  for (const e of $$('.slot .pg', spread)) { const c = old.get(e.dataset.p); if (!c || !e.ready) continue; const g = el('div', { className: 'film' }, c); g.style.position = 'absolute'; e.prepend(g); e.ready.finally(() => g.remove()); }
  const P = spread.getBoundingClientRect(); stage.scrollLeft += P.left + fx * P.width - x; stage.scrollTop += P.top + fy * P.height - y;
}

// ---------- 표시 ----------
const uid = () => crypto.randomUUID();
async function put(m) { const x = { id: uid(), book: b.id, c: 0, r: [], q: '', note: '', ...m, at: Date.now() }, i = marks.findIndex(y => y.id === x.id); i < 0 ? marks.push(x) : marks[i] = x; redraw(); try { await db.putMark(x); } catch { toast('표시를 저장하지 못했습니다. 저장 공간을 확인해 주세요.'); } return x; }
const drop = m => { marks = marks.filter(x => x.id !== m.id); redraw(); return db.dropMark(m.id); };
function bookmark() { const P = shown(), on = marks.filter(m => m.k === 'bm' && P.includes(m.p)); on.length ? on.forEach(drop) : put({ k: 'bm', p: P[0] }); }
function selected() {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return []; const r = s.getRangeAt(0), out = [];
  for (const e of $$('.slot .pg', spread)) { const t = $('.textLayer', e); if (!t || e.text == null || !r.intersectsNode(t)) continue; const a = document.createRange(), z = document.createRange(); a.setStart(t, 0); z.setStart(t, 0); t.contains(r.startContainer) ? a.setEnd(r.startContainer, r.startOffset) : a.collapse(true); t.contains(r.endContainer) ? z.setEnd(r.endContainer, r.endOffset) : z.setEnd(t, t.childNodes.length); const i = strip(a.toString()).length, j = strip(z.toString()).length; if (j > i) out.push({ e, p: +e.dataset.p, i, n: j - i, q: s.toString().replace(/\s+/g, ' ').trim().slice(0, 3000) }); } return out;
}
let area = null; // 끌어서 고른 영역. 색을 고르거나 AI에 묻기 전까지 테두리만 보인다
const unselect = () => { getSelection().removeAllRanges(); area?.box.remove(); area = null; selbar.hidden = true; };
function choose(p, r, box) {
  unselect(); area = { box }; const m = c => ({ k: 'area', p, c, r: [r] }), paint = c => { setting.color = c; keep(); unselect(); return put(m(c)); };
  selbar.replaceChildren(dots(-1, paint), btn('메모', () => paint(setting.color).then(edit)), btn('AI에 묻기', () => { unselect(); askArea({ p, marks: [m(setting.color)] }, r); }), btn('취소', unselect)); selbar.hidden = false;
}
async function askArea(src, r) { const d = doc, x = b; toast('고른 영역을 오려 내는 중입니다.'); try { const img = await AI.crop(d, src.p, r); if (d !== doc) return; $('#toast').hidden = true; AI.ask(x, { ...src, img }, attach); } catch (e) { console.warn('영역 오리기', e?.message); toast('영역을 그림으로 만들지 못했습니다.'); } }
// 받은 답을 물어본 자리에 메모로 붙인다. 이미 메모가 있으면 아래에 잇는다
async function attach(x, note) {
  const old = x.id && marks.find(m => m.id === x.id); if (b?.id !== x.book || !doc) return; if (old) return put({ ...old, note: [old.note, note].filter(Boolean).join('\n\n').slice(0, 20000) }); const L = x.marks || []; for (const [i, m] of L.entries()) await put({ ...m, note: i ? '' : note }); jump(x.p);
}
const dots = (now, pick) => el('div', { className: 'dots', role: 'group', 'aria-label': '형광펜 색' }, ...NAME.map((t, i) => { const x = btn('', () => pick(i), 'dot c' + i); x.setAttribute('aria-label', t); x.setAttribute('aria-pressed', String(i === now)); return x; }));
let selWait; document.addEventListener('selectionchange', () => { clearTimeout(selWait); selWait = setTimeout(() => { if (R.hidden || area || document.querySelector('dialog[open]')) return; const S = selected(); if (!S.length) { selbar.hidden = true; return; } const take = c => S.map(s => ({ k: 'hl', p: s.p, c, r: rects(s.e, s.i, s.n), q: s.q })).filter(m => m.r.length), paint = async c => { setting.color = c; keep(); const A = take(c); unselect(); let m; for (const x of A) m = await put(x); return m; }; bare(true); selbar.replaceChildren(dots(-1, paint), btn('메모', async () => { const m = await paint(setting.color); if (m) edit(m); }), btn('복사', async () => { try { await navigator.clipboard.writeText(getSelection().toString()); toast('복사했습니다.'); } catch { toast('복사하지 못했습니다.'); } unselect(); }), btn('AI에 묻기', () => { const M = take(setting.color); unselect(); if (M.length) AI.ask(b, { p: M[0].p, text: M[0].q, marks: M }, attach); })); selbar.hidden = false; }, 250); });
function edit(m) {
  const t = el('textarea', { value: m.note, rows: 5, id: 'note', maxLength: 20000, placeholder: '메모를 적어 주세요' }); let c = m.c, gone = false, wait; const now = () => put({ ...marks.find(x => x.id === m.id) || m, c, note: t.value }); t.oninput = () => { clearTimeout(wait); wait = setTimeout(now, 500); };
  const d = sheet(`${m.p}쪽 ${m.k === 'pin' ? '메모' : '표시'}`, d => { const box = el('div'), show = () => box.replaceChildren(dots(c, i => { c = i; show(); now(); })); if (m.k !== 'pin') show(); const q = m.k !== 'pin' && btn('이 부분을 AI에 묻기', () => { d.shut(); const now = marks.find(x => x.id === m.id) || m; m.k === 'area' ? askArea({ p: m.p, id: m.id, marks: [now] }, m.r[0]) : AI.ask(b, { p: m.p, id: m.id, text: m.q, marks: [now] }, attach); }, 'btn'); return [m.q && el('p', { textContent: m.q.slice(0, 200) }), box, el('label', { htmlFor: 'note', textContent: '메모', className: 'sr' }), t, q && el('div', { className: 'acts' }, q), el('div', { className: 'acts' }, btn('지우기', () => { gone = true; clearTimeout(wait); d.shut(); drop(m); }, 'btn'), btn('저장', () => d.shut(), 'btn main'))]; });
  d.done.then(() => { clearTimeout(wait); if (gone) return; if (m.k === 'pin' && !t.value.trim()) return drop(m); if (t.value !== marks.find(x => x.id === m.id)?.note) now(); });
}
function pick(k) { tool = k; R.dataset.tool = k; unselect(); mode.hidden = k === 'read'; if (k !== 'read') { bare(true); mode.replaceChildren(k === 'memo' ? '메모를 붙일 곳을 누르세요' : '표시하거나 AI에 물을 곳을 끌어 주세요', btn('취소', () => pick('read'))); } }

// ---------- 손동작 ----------
const bare = on => R.classList.toggle('bare', on ?? !R.classList.contains('bare'));
const spot = (e, x, y) => { const O = e?.sheet?.getBoundingClientRect(); return O && { x: (x - O.left) / O.width, y: (y - O.top) / O.height }; }, pageAt = (x, y) => $$('.slot .pg', spread).find(e => { const r = e.getBoundingClientRect(); return x >= r.left && x < r.right && y >= r.top && y < r.bottom && !e.classList.contains('void'); });
const inside = (r, q, m = 0) => q.x >= r[0] - m && q.x <= r[0] + r[2] + m && q.y >= r[1] - m && q.y <= r[1] + r[3] + m;
let drag = null, pinch = null, tapAt = 0, tapWait, pinched = 0;
stage.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || !doc) return; drag = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, had: !getSelection().isCollapsed || !!area, sel: '' + getSelection() };
  if (tool === 'area') { const g = pageAt(e.clientX, e.clientY), q = spot(g, e.clientX, e.clientY); if (!q) return; const a = el('div', { className: 'pull' }); g.sheet.append(a); stage.setPointerCapture(e.pointerId); Object.assign(drag, { a, g, q }); }
});
stage.addEventListener('pointermove', e => {
  if (!drag || !e.isPrimary || pinch) return; const x = e.clientX - drag.x, y = e.clientY - drag.y;
  if (drag.a) { const q = spot(drag.g, e.clientX, e.clientY), X = clamp(q.x, 0, 1), Y = clamp(q.y, 0, 1), sx = clamp(drag.q.x, 0, 1), sy = clamp(drag.q.y, 0, 1); drag.r = [Math.min(X, sx), Math.min(Y, sy), Math.abs(X - sx), Math.abs(Y - sy)]; place(drag.a, drag.r); return; }
  if (drag.leaf) { flying?.put(clamp(-x * drag.leaf / (W * (two() ? 1.4 : .9)), 0, 1)); return; }
  if (tool === 'read' && setting.flip && !flying && e.pointerType !== 'mouse' && !stage.classList.contains('wide') && Math.abs(x) > 12 && Math.abs(x) > 1.4 * Math.abs(y) && getSelection().isCollapsed && performance.now() - drag.t < 450) { const d = x < 0 ? 1 : -1; if (begin(d)) { drag.leaf = d; bare(true); stage.setPointerCapture(drag.id); } else if (d > 0) { drag = null; toast('마지막 쪽입니다.'); } }
});
const up = e => {
  const d = drag; if (!d || !e.isPrimary) return; drag = null; const x = e.clientX - d.x, y = e.clientY - d.y, dt = performance.now() - d.t;
  if (d.a) { if (e.type === 'pointerup' && d.r?.[2] > .015 && d.r[3] > .006) { pick('read'); choose(+d.g.dataset.p, d.r.map(v => +v.toFixed(5)), d.a); } else d.a.remove(); return; }
  if (d.leaf) return settle(e.type === 'pointerup' && (flying?.t > .3 || Math.sign(-x) === d.leaf && Math.abs(x) > 30 && dt < 350)); if (e.type !== 'pointerup' || pinch || performance.now() - pinched < 350) return;
  if (tool === 'read' && !setting.flip && !stage.classList.contains('wide') && e.pointerType !== 'mouse' && Math.abs(x) > 50 && Math.abs(y) < 60 && dt < 600 && getSelection().isCollapsed) return next(x < 0 ? 1 : -1); if (Math.hypot(x, y) > 12 || dt > 400) return; tap(e.clientX, e.clientY, d.had);
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
function tap(x, y, had) {
  const g = pageAt(x, y), q = spot(g, x, y); if (had) { unselect(); return; }
  if (tool === 'memo') { if (!q || !inside([0, 0, 1, 1], q)) return; pick('read'); return void put({ k: 'pin', p: +g.dataset.p, r: [[+q.x.toFixed(5), +q.y.toFixed(5), 0, 0]] }).then(edit); } if (tool !== 'read' || flying) return;
  if (q) { const n = +g.dataset.p, m = marks.filter(m => m.p === n && m.k !== 'bm').reverse().find(m => m.r.some(r => inside(m.k === 'pin' ? [r[0] - .03, r[1] - .02, .06, .04] : r, q, .004))); if (m) return edit(m); const l = g.links?.find(l => inside(l.r, q, .004)); if (l) return follow(l); }
  const S = stage.getBoundingClientRect(), k = (x - S.left) / S.width; if (k < .24) return next(-1); if (k > .76) return next(1); const t = performance.now(); if (t - tapAt < 300) { tapAt = 0; clearTimeout(tapWait); return zoomTo(zoom > 1 ? 1 : 2.2, x, y); } tapAt = t; tapWait = setTimeout(() => bare(), 300);
}
async function pageOf(dest) { try { const d = typeof dest === 'string' ? await doc.getDestination(dest) : dest; if (!Array.isArray(d)) return 0; return (typeof d[0] === 'number' ? d[0] : await doc.getPageIndex(d[0])) + 1; } catch { return 0; } }
async function follow(l) {
  if (l.dest) { const p = await pageOf(l.dest); return p ? jump(p) : toast('이 링크의 쪽을 찾지 못했습니다.'); } const u = safeLink(l.url); if (!u) return toast('안전하지 않은 형식의 링크라 열지 않습니다.');
  if (await ask('앱 밖의 사이트를 열까요?', [`${u.hostname} 으로 이동합니다. 모르는 주소라면 열지 마세요.`, el('p', { className: 'url', textContent: u.href })], '열기')) window.open(u.href, '_blank', 'noopener,noreferrer');
}
const mid = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.max(20, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)) });
stage.addEventListener('touchstart', e => { if (e.touches.length !== 2 || !doc) return; e.preventDefault(); drag?.a?.remove(); drag = null; if (flying) return settle(false); unselect(); const m = mid(e.touches), O = spread.getBoundingClientRect(); pinch = { ...m, k: 1, mx: m.x, my: m.y, ox: m.x - O.left, oy: m.y - O.top }; }, { passive: false });
stage.addEventListener('touchmove', e => { if (!pinch || e.touches.length < 2) return; if (e.cancelable) e.preventDefault(); const m = mid(e.touches), p = pinch; p.k = clamp(zoom * m.d / p.d, .8, 4) / zoom; p.mx = m.x; p.my = m.y; spread.style.transform = `translate(${m.x - p.x + p.ox * (1 - p.k)}px,${m.y - p.y + p.oy * (1 - p.k)}px) scale(${p.k})`; }, { passive: false });
const unpinch = e => { if (!pinch || e.touches.length > 1) return; const p = pinch; pinch = null; pinched = performance.now(); zoomTo(zoom * p.k, p.mx, p.my); }; stage.addEventListener('touchend', unpinch); stage.addEventListener('touchcancel', unpinch);
addEventListener('keydown', e => { if (R.hidden || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (d) next(d); if (e.key === 'Escape') pick('read'); });

// ---------- 창 ----------
const row = (p, kids, cls, f) => { const x = el('button', { type: 'button', className: 'row ' + cls, onclick: f }, el('span', {}, ...kids)); if (p) x.append(el('small', { textContent: p + '쪽' })); return x; };
function side() {
  const my = doc; sheet('목차와 표시', d => {
    const box = el('div'); let tab = 0; const go = p => { flash = ''; d.shut(); jump(p); };
    const toc = async () => { box.replaceChildren(el('p', { textContent: '목차를 읽고 있습니다.' })); const L = [], walk = (a, l) => { for (const o of a || []) { if (L.length > 1500) return; if (o.dest) L.push([o.title, Math.min(3, l), o.dest]); if (l < 12) walk(o.items, l + 1); } }; walk(await my.getOutline().catch(() => null), 0); const P = await Promise.all(L.map(x => pageOf(x[2]))); if (tab !== 0) return; box.replaceChildren(...L.map((x, i) => row(P[i], [x[0].slice(0, 300)], 'lv' + x[1], () => P[i] ? go(P[i]) : toast('이 항목의 쪽을 찾지 못했습니다.')))); if (!L.length) box.append(el('p', { textContent: '이 PDF에는 목차 정보가 없습니다.' })); };
    const mine = () => { const M = [...marks].sort((x, y) => x.p - y.p || (x.r[0]?.[1] || 0) - (y.r[0]?.[1] || 0)); box.replaceChildren(...M.map(m => row(m.p, [m.k === 'bm' ? '북마크' : m.k === 'hl' ? el('mark', { className: 'c' + m.c, textContent: m.q.slice(0, 120) }) : m.k === 'area' ? el('mark', { className: 'c' + m.c, textContent: '영역 표시' }) : '메모', m.note && el('em', { textContent: m.note.slice(0, 300) })], '', () => go(m.p)))); if (!M.length) box.append(el('p', { textContent: '아직 표시가 없습니다. 글을 길게 눌러 고르면 형광펜과 메모가 나옵니다.' })); };
    toc(); return [seg([[0, '목차'], [1, `내 표시 ${marks.length}`]], 0, k => { tab = k; k ? mine() : toc(); }), box];
  });
}
function find() {
  const my = doc; let run = 0; const d = sheet('책에서 찾기', d => {
    const i = el('input', { type: 'search', id: 'f-q', placeholder: '찾을 말', maxLength: 80, autocomplete: 'off', value: flash }), say = el('p', { role: 'status' }), box = el('div'); let wait;
    const go = async () => { const me = ++run, q = strip(i.value).toLowerCase(); box.replaceChildren(); say.textContent = ''; if (!q) return; let n = 0, any = false; for (let p = 1; p <= b.pages; p++) { if (me !== run || my !== doc) return; if (texts[p] == null) { try { texts[p] = (await (await my.getPage(p)).getTextContent()).items.map(t => (t.str || '') + (t.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' '); } catch { texts[p] = ''; } } const T = texts[p]; if (T) any = true; const map = []; let s = ''; for (let k = 0; k < T.length; k++) if (T[k] !== ' ') { const lc = T[k].toLowerCase(); s += lc.length === 1 ? lc : T[k]; map.push(k); } if (me !== run) return;
        for (let k = s.indexOf(q); k >= 0 && n < 200; k = s.indexOf(q, k + q.length)) { n++; const a = map[k], z = map[k + q.length - 1] + 1; box.append(row(p, [T.slice(Math.max(0, a - 18), a), el('mark', { textContent: T.slice(a, z) }), T.slice(z, z + 34)], '', () => { flash = q; d.shut(); jump(p); })); } say.textContent = `${n}곳 (${p} / ${b.pages}쪽 확인)`; if (n >= 200) break; }
      say.textContent = n >= 200 ? '200곳까지만 보여 드립니다.' : n ? `${n}곳에서 찾았습니다.` : any ? '찾는 말이 없습니다.' : '글자 정보가 없는 스캔본이라 찾을 수 없습니다.'; };
    i.oninput = () => { clearTimeout(wait); wait = setTimeout(go, 300); }; if (flash) go(); return [el('label', { className: 'sr', htmlFor: 'f-q', textContent: '찾을 말' }), i, say, box];
  }); d.done.then(() => run++);
}
function look() { sheet('보기', d => { const S = (t, k, L) => [el('h3', { textContent: t }), seg(L, setting[k], v => { setting[k] = v; keep(); if (k === 'view') { zoom = 1; relay(); } if (k === 'theme') R.dataset.theme = v; if (k === 'awake') wake(); })]; return [...S('펼침', 'view', [['auto', '자동'], ['1', '한 쪽'], ['2', '두 쪽']]), el('p', { textContent: '자동은 휴대폰을 가로로 돌리면 두 쪽이 됩니다.' }), ...S('바탕', 'theme', [['light', '밝게'], ['sepia', '세피아'], ['night', '야간']]), ...S('책장 넘김 효과', 'flip', [[true, '켬'], [false, '끔']]), ...S('읽는 동안 화면 켜 두기', 'awake', [[true, '켬'], [false, '끔']])]; }); }
function goTo() { sheet('쪽으로 이동', d => { const i = el('input', { type: 'number', id: 'g-n', min: 1, max: b.pages, inputMode: 'numeric', placeholder: `1부터 ${b.pages}까지` }), go = () => { const n = parseInt(i.value); if (n >= 1) { d.shut(); flash = ''; jump(Math.min(n, b.pages)); } }; i.onkeydown = e => { if (e.key === 'Enter') go(); }; return [el('label', { htmlFor: 'g-n', textContent: '쪽 번호' }), i, el('div', { className: 'acts' }, btn('이동', go, 'btn main'))]; }); }
async function wake() { try { if (setting.awake && !R.hidden && document.visibilityState === 'visible') { if (!lock || lock.released) { const got = await navigator.wakeLock?.request('screen'); if (R.hidden || !setting.awake) got?.release(); else lock = got; } } else { const x = lock; lock = null; await x?.release(); } } catch { } }
document.addEventListener('visibilitychange', () => { wake(); if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]')) remind(); });
// AI 앱에 다녀오면 답을 붙일지 다시 묻는다
function remind() { const w = AI.pending(); if (doc && w?.book === b.id) toast('AI에 물어본 답을 붙일까요?', ['답 붙이기', () => AI.answer(w, attach)], 15000); }

// ---------- 열고 닫기 ----------
export async function read(id, page) {
  if (!R.hidden) return false; const my = ++turn; R.hidden = false; $('#shelf').inert = true; R.dataset.theme = setting.theme; R.classList.remove('bare'); $('#busy').textContent = '책을 펴고 있습니다'; $('#r-title').textContent = ''; history[history.state?.out ? 'replaceState' : 'pushState']({ reading: 1 }, '');
  let d; try {
    const [x, f, m] = await Promise.all([db.book(id), db.file(id), db.marks(id)]); if (!f) throw Error('없음'); if (my !== turn) return false; b = x; $('#r-title').textContent = b.title; $('#range').max = b.pages; d = await openPdf(f); if (my !== turn) return close(d), false; const v = (await d.getPage(1)).getViewport({ scale: 1 }); if (my !== turn) return close(d), false;
    doc = d; b.pages = d.numPages; marks = m; ratio = clamp(v.width / v.height, .3, 3); at = clamp(page || b.last || 1, 1, b.pages); W = 0; zoom = 1; texts = []; flash = ''; $('#busy').textContent = ''; pick('read'); relay(); wake(); bare(true); if (!setting.hinted) { setting.hinted = true; keep(); toast('화면 양옆을 누르거나 쓸면 넘어가고, 가운데를 누르면 도구가 나옵니다.', null, 6000); } remind(); return true;
  } catch (e) { close(d); if (my !== turn) return false; shut(); if (history.state?.reading) history.back(); if (!e.cancelled) toast('책을 열지 못했습니다. PDF를 다시 추가해 주세요.'); return false; }
}
const leave = () => { if (history.state?.reading) history.back(); else shut(); };
function shut() { if (R.hidden) return; turn++; flying = null; unselect(); clear(); for (const x of cache.values()) { x.job?.cancel(); x.remove(); } cache.clear(); close(doc); doc = null; texts = []; R.hidden = true; $('#shelf').inert = false; wake(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); return refresh(); }
// 지금 펴 놓은 쪽의 자리와 모습. stage.js가 책을 펴고 덮을 때 쓴다
export async function pose(wait = true) { if (!doc || zoom > 1 || flying) return null; const S = $$('.slot', spread); if (!S.length) return null; const E = S.map(x => x.firstElementChild); if (wait) await Promise.race([Promise.all(E.map(e => e.ready)), new Promise(r => setTimeout(r, 4000))]); const r = S.at(-1).getBoundingClientRect(); return r.width ? { left: S.length > 1 ? E[0] : null, right: E.at(-1), x: r.left, y: r.top, w: r.width, h: r.height } : null; }
addEventListener('popstate', async () => { if (R.hidden) return; if (!doc || Stage.busy()) return void shut(); const x = b, P = await pose(false); if (!R.hidden) Stage.fold(x, P, shut); });
new ResizeObserver(() => { if (doc && !pinch && !document.activeElement?.matches('textarea,input:not([type=range])')) relay(); }).observe(stage);
for (const [id, i, f] of [['b-back', 'back', leave], ['b-prev', 'back', () => next(-1)], ['b-next', 'next', () => next(1)], ['t-toc', 'toc', side], ['t-find', 'find', find], ['t-memo', 'memo', () => pick('memo')], ['t-area', 'area', () => pick('area')], ['t-view', 'view', look]]) { const x = $('#' + id); x.prepend(icon(i)); x.onclick = f; }
$('#b-mark').onclick = bookmark; $('#r-no').onclick = goTo; $('#range').oninput = e => { $('#r-no').textContent = `${e.target.value} / ${b.pages}쪽`; }; $('#range').onchange = e => { flash = ''; jump(+e.target.value); };
