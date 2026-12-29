// 화면 조각. 책 제목·메모처럼 밖에서 온 글은 모두 글자로만 넣는다(HTML로 해석하는 코드는 이 앱 어디에도 없다)
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.startsWith('aria-') || k === 'role' ? e.setAttribute(k, v) : (e[k] = v);
  e.append(...kids.filter(k => k != null && k !== false)); return e;
}
export const btn = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });
const PATH = {
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M10 14v6', back: 'M15 4l-8 8 8 8', next: 'M9 4l8 8-8 8', rib: 'M6 3h12v18l-6-5-6 5z', more: 'M12 5v.01M12 12v.01M12 19v.01',
  toc: 'M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11', find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5L21 21', memo: 'M4 4h16v12h-9l-5 4v-4H4z', area: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4', view: 'M3 5h8v14H3zM13 5h8v14h-8z',
};
export function icon(name, fill) {
  const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 24, height: 24, fill: fill ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': name === 'more' ? 4 : 2, 'stroke-linecap': 'square', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  p.setAttribute('d', PATH[name]); s.append(p); return s;
}
export const glyphLock = () => { const e = el('div', { className: 'shape' }); return e; };
let hush;
export function toast(text, action, ms = 3800) {
  const t = $('#toast'); t.replaceChildren(text); if (action) t.append(btn(action[0], () => { t.hidden = true; action[1](); })); t.hidden = false; clearTimeout(hush); if (ms) hush = setTimeout(() => { t.hidden = true; }, ms);
}
// 아래에서 올라오는 창. 닫으면 돌려준 약속이 풀린다
export function sheet(title, build) {
  const d = el('dialog', {}, el('h2', { textContent: title })), done = new Promise(r => d.addEventListener('close', () => { d.remove(); r(d.result); }));
  d.shut = v => { d.result = v; d.close(); }; let held = false; d.addEventListener('pointerdown', e => { held = e.target === d; }); d.addEventListener('click', e => { if (e.target === d && held && !d.oncancel) { const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) d.shut(); } });
  d.append(...build(d).filter(Boolean)); document.body.append(d); d.showModal(); d.done = done; return d;
}
// 글자판이 올라오면 창도 그만큼 올린다
const vv = window.visualViewport; vv?.addEventListener('resize', () => document.documentElement.style.setProperty('--kb', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px'));
export const ask = (title, lines, yes, bad) => sheet(title, d => [...lines.map(t => typeof t === 'string' ? el('p', { textContent: t }) : t), el('div', { className: 'acts' }, btn('취소', () => d.shut(false), 'btn'), btn(yes, () => d.shut(true), 'btn ' + (bad ? 'bad' : 'main')))]).done;
export function seg(list, now, pick) { const s = el('div', { className: 'seg', role: 'group' }); const draw = v => s.replaceChildren(...list.map(([k, t]) => { const b = btn(t, () => { draw(k); pick(k); }); b.setAttribute('aria-pressed', String(k === v)); return b; })); draw(now); return s; }
export const setting = { view: 'auto', flip: true, theme: 'light', awake: true, order: 'title', face: 'art', move: true, color: 0, backupAt: 0, cite: false, lockAfter: 'm5', hinted: false };
try { const o = JSON.parse(localStorage.getItem('set') || '{}'); for (const k in setting) if (typeof o[k] === typeof setting[k]) setting[k] = o[k]; } catch { }
export const keep = () => { try { localStorage.setItem('set', JSON.stringify(setting)); } catch { } };
