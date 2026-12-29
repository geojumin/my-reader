// 책의 움직임: 쌓은 자리에서 들려 나오기, 앞표지 보이기, 표지를 열어 본문 펴기, 거꾸로 되돌아가 꽂기
import { $, el, btn, setting } from './ui.js';
import { parts, motif, tone, glyph, cover, endpaper, side, skin, spot, LEN, THICK } from './book.js';
import * as R from './reader.js';
const root = $('#stage3d'), veil = $('#veil'), about = $('#about'); let V = null, busyNow = false, hooks = {};
export const wire = h => { hooks = h; }, busy = () => busyNow || !!V;
export const moving = () => setting.move && !matchMedia('(prefers-reduced-motion:reduce)').matches;
const T = p => `translate3d(${p.x - V.W / 2}px,${p.y - V.H / 2}px,${p.z}px) ` + (p.iso ? `matrix3d(${[.8, -.4, -.693, 0, .8, .4, .693, 0, 0, -1, .577, 0].map(n => n * p.s).join()},0,0,0,1)` : `rotateX(${p.rx || 0}deg) rotateY(${p.ry}deg) scale3d(${p.s},${p.s},${p.s})`);
function run(e, kf, ms, easing = 'cubic-bezier(.5,.05,.2,1)') { const z = kf.at(-1), D = moving() ? ms : 1; for (const k in z) if (k !== 'offset' && k !== 'easing') e.style[k] = z[k]; const a = e.animate(kf, { duration: D, easing }); return Promise.race([a.finished.catch(() => { }), new Promise(r => setTimeout(r, D + 300))]); }
function build(b, node) {
  const small = innerWidth < 800, H = Math.round(Math.min(innerHeight * (small ? .42 : .7), 620)), W = Math.round(H * .7071), d = Math.round(H * THICK / LEN), front = el('div', { className: 'front' }, cover(b, 'button'), el('div', { className: 'inside' }, endpaper(b))), sp = side(b), vol = el('div', { className: 'vol' }, el('div', { className: 'back' }), sp, el('div', { className: 'edge r' }), el('div', { className: 'edge t' }), el('div', { className: 'edge b' }), el('div', { className: 'leafs' }), front);
  $('.cover-b', front).setAttribute('aria-label', '책 펴기'); if (b.done) sp.append(el('i', { className: 'seal' })); vol.style.width = W + 'px'; vol.style.height = H + 'px'; vol.style.setProperty('--d', d + 'px'); vol.style.setProperty('--bg', skin(b).bg); root.replaceChildren(vol); root.dataset.theme = setting.theme; root.hidden = false; return V = { b, W, H, d, vol, front, small, face: !!node?.classList.contains('cover-b') };
}
function atSlot(node) { if (!V.face) { const p = spot(node); return { x: p.x, y: p.y, z: 0, iso: true, s: p.k * LEN / V.H }; } const r = node.getBoundingClientRect(), s = r.height / V.H; return { x: r.left + r.width / 2, y: r.top + r.height / 2, z: -V.d / 2 * s, ry: 0, s }; }
const rest = () => V.small ? { x: innerWidth / 2, y: innerHeight * .31, z: 0, rx: 15, ry: -22, s: 1 } : { x: innerWidth / 2 - Math.min(230, innerWidth * .17), y: innerHeight / 2, z: 0, rx: 16, ry: -26, s: 1 };
const middle = () => ({ x: innerWidth / 2, y: innerHeight / 2, z: 0, ry: 0, s: V.small ? 1.1 : 1 }), spread = P => { const s = P.w / V.W; return { x: P.x + P.w / 2, y: P.y + P.h / 2, z: -V.d / 2 * s, ry: 0, s }; };
function page(e, b) { const c = e && $('canvas', e); if (!c?.width) return e && !e.classList.contains('void') ? el('div') : endpaper(b); const n = el('canvas', { width: c.width, height: c.height }), ink = $('.ink', e); n.getContext('2d').drawImage(c, 0, 0); return el('div', { className: 'copy' }, el('div', { className: 'film' }, n, ink?.cloneNode(true))); }
const fill = P => { $('.inside', V.front).replaceChildren(P.left ? page(P.left, V.b) : endpaper(V.b)); $('.leafs', V.vol).replaceChildren(page(P.right, V.b)); };
export function end(node) { V?.vol.remove(); V = null; root.hidden = true; about.hidden = true; veil.getAnimations().forEach(a => a.cancel()); veil.style.opacity = 0; $('#shelf').inert = !$('#reader').hidden; document.querySelectorAll('.out').forEach(x => x.classList.remove('out')); busyNow = false; hooks.settle?.(node); }
const near = a => V.face ? { ...a, z: a.z + 130, y: a.y - 4 } : { ...a, x: a.x - 26, y: a.y + 4, s: a.s * 1.08 };
const seen = n => { const r = n.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight - 40) n.scrollIntoView({ block: 'center' }); };
async function lift(b, node) {
  if (hooks.pop(node) && moving()) await new Promise(r => setTimeout(r, 300)); build(b, node); $('#shelf').inert = true; const a = atSlot(node), r = rest(); node.classList.add('out'); V.vol.style.transform = T(a);
  run(veil, [{ opacity: 0 }, { opacity: 0, offset: .2 }, { opacity: 1 }], 900); await run(V.vol, [{ transform: T(a), easing: 'cubic-bezier(.3,.8,.4,1)' }, { transform: T(near(a)), offset: .26, easing: 'cubic-bezier(.5,.05,.2,1)' }, { transform: T(r) }], 980, 'linear');
}
export async function pull(b, node) { if (busy()) return; busyNow = true; await lift(b, node); history.pushState({ out: 1 }, ''); card(b); busyNow = false; }
export async function straight(b, node) { if (busy()) return; if (!node) return R.read(b.id); seen(node); busyNow = true; await lift(b, node); await unfold(); }
function card(b) {
  const p = hooks.part(b), t = parts(b), k = el('p', { className: 'k' }, glyph(motif(b), 30), [hooks.series(b), t.unit].filter(Boolean).join(' ')), last = b.seen && !b.done && b.last > 1 ? b.last : 1, bar = el('span', { className: 'gauge' }, el('i')); bar.firstChild.style.width = p + '%'; about.dataset.c = tone(motif(b));
  about.replaceChildren(k, el('h2', { textContent: t.title }), el('p', { textContent: b.ghost ? '백업에서 되돌린 책입니다. PDF를 추가하면 표시와 읽던 자리가 이어집니다.' : b.seen ? `${b.pages}쪽 가운데 ${b.last}쪽까지 폈습니다. 최근 열람: ${hooks.ago(b.seen)}` : `${b.pages}쪽. 아직 펴지 않은 책입니다.` }), bar,
    el('div', { className: 'acts' }, b.ghost ? btn('PDF 추가', () => $('#add').click(), 'btn main') : btn(last > 1 ? `${last}쪽부터 이어 읽기` : '펼쳐 읽기', () => open(last), 'btn main'), last > 1 && btn('처음부터', () => open(1), 'btn'), !b.ghost && btn(b.done ? '완독 표시 지우기' : '완독으로 표시', async () => { await hooks.finish(b, !b.done); b.done = !b.done; const s = $('.side', V?.vol || document); s && ($('.seal', s)?.remove(), b.done && s.append(el('i', { className: 'seal' }))); if (V) card(b); }, 'btn'), btn('제목·분류·삭제', () => { drop(); hooks.menu(b); }, 'btn'), btn('책장에 꽂기', putBack, 'btn')));
  const was = about.hidden; about.hidden = false; if (was) { if (moving()) about.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); $('.main', about).focus({ preventScroll: true }); } $('.cover-b', V.front).onclick = () => b.ghost || open(last);
}
export function drop() { if (!V) return; if (history.state?.out) history.replaceState(null, ''); end(document.querySelector('.out')); }
function open(p) { if (busyNow || !V) return; busyNow = true; return unfold(p); }
async function unfold(p) { // 표지가 열리면서 본문이 화면 가득 커진다
  about.hidden = true; const b = V.b, m = middle(), front = 'translateZ(calc(var(--d) / 2)) '; veil.style.opacity = 1; await run(V.vol, [{ transform: T(rest()) }, { transform: T(m) }], 420);
  const ok = await R.read(b.id, p), P = ok && moving() && await R.pose(); if (!P || !V) return end(document.querySelector('.out')); fill(P); const z = spread(P);
  run(V.front, [{ transform: front + 'rotateY(0deg)' }, { transform: front + 'rotateY(-180deg)' }], 900, 'cubic-bezier(.45,.05,.3,1)'); await run(V.vol, [{ transform: T(m) }, { transform: T(z) }], 960, 'cubic-bezier(.45,.05,.2,1)'); if (!V) return; run(veil, [{ opacity: 1 }, { opacity: 0 }], 200); await run(V.vol, [{ opacity: 1 }, { opacity: 0 }], 180); end(document.querySelector('.out'));
}
export async function fold(b, P, show) { // 책이 덮이고 제자리에 꽂힌다
  if (busy() || !P || !moving()) return show(); busyNow = true; build(b, null); fill(P); const z = spread(P), m = middle(), front = 'translateZ(calc(var(--d) / 2)) '; V.vol.style.transform = T(z); V.front.style.transform = front + 'rotateY(-180deg)'; veil.style.opacity = 1; await show(); $('#shelf').inert = true;
  let n = hooks.slot(b.id); if (!n) return end(); seen(n); run(V.front, [{ transform: front + 'rotateY(-180deg)' }, { transform: front + 'rotateY(0deg)' }], 700, 'cubic-bezier(.45,.05,.3,1)'); await run(V.vol, [{ transform: T(z) }, { transform: T(m) }], 740); if (!V) return; n = hooks.slot(b.id); n ? await home(n, m) : end();
}
async function home(node, from) { V.face = node.classList.contains('cover-b'); hooks.pop(node, true); node.classList.add('out'); const a = atSlot(node); run(veil, [{ opacity: 1 }, { opacity: 0 }], 560); await run(V.vol, [{ transform: T(from), easing: 'cubic-bezier(.6,0,.3,1)' }, { transform: T(near(a)), offset: .76, easing: 'cubic-bezier(.4,.2,.5,1)' }, { transform: T(a) }], 860, 'linear'); if (V) end(node); }
async function back() { if (busyNow || !V) return; busyNow = true; about.hidden = true; const n = hooks.slot(V.b.id); if (!n) return end(); await home(n, rest()); }
export const putBack = () => { if (busyNow || !V) return; if (history.state?.out) history.back(); else back(); };
addEventListener('popstate', () => { if ($('#reader').hidden) back(); }); veil.onclick = putBack; addEventListener('keydown', e => { if (e.key === 'Escape' && V && !document.querySelector('dialog[open]')) putBack(); });
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide && V && !busyNow) drop(); wide = innerWidth; });
