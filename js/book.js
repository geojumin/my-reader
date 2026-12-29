// 책의 모양과 쌓은 책. geolab 전공서의 색, 도형, 각도를 그대로 옮겼다
// 원본과 달리 그림을 HTML 글자로 이어 붙이지 않고 요소로 하나씩 만든다. 제목에 무엇이 들어 있어도 글자로만 보인다
import { setting } from './ui.js';
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, at = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const k in at) if (at[k] != null) e.setAttribute(k, at[k]); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; }
export const K = '#111111', R = '#D8291C', Y = '#F2B705', B = '#1B4B9B', P = '#F6F5F1', HEX = { k: K, r: R, y: Y, b: B };
const TONE = { A: 'k', B: 'y', C: 'r', D: 'b', E: 'k', F: 'y', G: 'r', H: 'b', I: 'k', J: 'y', K: 'r', M: 'b' }, MOTIF = Object.keys(TONE);
export const TRACK = { A: '연구 방법론', B: '범용 분석', C: '지형학', D: '도시지리학', E: '교통지리학', F: '문화지리학', G: '정치지리학', H: '기후학', I: '경제지리학', J: '관광지리학', K: '인구지리학', M: '수학 개념서' };
const WORD = [['A', /방법|연구|논문|교육|수업/], ['C', /지형|지질|자연/], ['D', /도시|건축/], ['E', /교통/], ['F', /문화|역사|문학|소설|예술|철학/], ['G', /정치|법|사회|행정/], ['H', /기후|기상|날씨|환경/], ['I', /경제|경영|산업/], ['J', /관광|여행/], ['K', /인구|인물/], ['M', /수학|물리|화학|과학/], ['B', /분석|통계|GIS|데이터|컴퓨터/i]];
const sum = t => [...t].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);
export const motifOf = f => !f ? 'A' : WORD.find(w => w[1].test(f))?.[0] || MOTIF[sum(f) % 12];
// 전공서에서 내려받은 파일 이름(C17 화강암과…)이면 번호와 제목을 나눈다
export const parts = b => { const m = /^([A-KM])(\d{1,2})[ _.]+(.+)$/.exec(b.title); return m ? { k: m[1], unit: m[1] + m[2], title: m[3] } : { k: '', unit: '', title: b.title }; };
export const motif = b => parts(b).k || motifOf(b.folder), tone = k => TONE[k];
const seed = x => () => (x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0, ((x ^ x >>> 13) >>> 0) / 2 ** 32);
const dice = b => { const u = parts(b).unit; return seed(u ? u.charCodeAt(0) * 977 + +u.slice(1) * 7919 + 13 : parseInt(b.id.slice(0, 8), 16) | 1); };
const pl = (d, fill, more) => s('path', { d, fill, ...more }), rc = (x, y, w, h, f) => pl(`M${x} ${y}h${w}v${h}h${-w}z`, f), ci = (cx, cy, r, fill, more) => s('circle', { cx, cy, r, fill, ...more }), ln = (d, stroke, w, more) => pl(d, 'none', { stroke, 'stroke-width': w, ...more });
const cc = 'currentColor', G = {
  A: () => [ci(24, 24, 17, 'none', { stroke: cc, 'stroke-width': 7 }), ci(24, 24, 6)], B: () => [pl('M4 22h10v22H4zM19 4h10v40H19zM34 14h10v30H34z')], C: () => [pl('M2 44L18 10L34 44zM30 28L35 18L47 44H37.5z')], D: () => [pl('M4 26h17v18H4zM24 4h20v40H24z')],
  E: () => [ln('M8 38L24 14L40 32', cc, 5), ci(8, 38, 7), ci(24, 14, 7), ci(40, 32, 7)], F: () => [pl('M4 4h19a19 19 0 0 1-19 19zM44 25a19 19 0 0 0-19 19h19zM25 4h19v19a19 19 0 0 1-19-19zM4 44V25a19 19 0 0 0 19 19z')], G: () => [pl('M4 4h36L4 40zM44 10v34H10z')], H: () => [ci(24, 17, 13), pl('M4 34h40v4H4zM4 41h40v4H4z')],
  I: () => [pl('M24 3L42 13.5V34.5L24 45L6 34.5V13.5z')], J: () => [pl('M4 24a20 20 0 0 1 40 0zM4 29h40a20 16 0 0 1-40 0z')], K: () => [pl('M21 4h6v8h-6zM16 15h16v8H16zM10 26h28v8H10zM4 37h40v8H4z')], M: () => [pl('M8 4h8v6h6v8h-6v6H8v-6H2v-8h6zM27 10h18v8H27zM27 27h18v6H27zM27 38h18v6H27zM5 44L17 27h7L12 44z')], book: () => [pl('M6 4h9v40H6zM18 4h9v40h-9zM30 10h12v34H30z')],
};
export const glyph = (k, z = 42) => s('svg', { class: 'g', viewBox: '0 0 48 48', width: z, height: z, fill: cc, 'aria-hidden': 'true' }, G[k]());
// 분류마다 한 가지 도형으로 짜는 그림
function art(k, W, H, r, z) {
  const c = HEX[TONE[k]], pal = [c, c, K, ...[R, Y, B].filter(x => x !== c)], pick = () => pal[Math.floor(r() * pal.length)], o = [], add = (...x) => o.push(...x);
  const cells = f => { for (let j = 0; j < Math.ceil(H / z); j++) for (let i = 0; i < Math.ceil(W / z); i++) f(i * z, j * z, i, j); };
  if (k === 'A') cells((x, y) => { const X = x + z / 2, Q = y + z / 2; if (r() < .2) add(rc(x, y, z, z, pick()), ci(X, Q, z * .3, P)); else { add(ci(X, Q, z * .5, pick())); if (r() < .7) add(ci(X, Q, z * .3, P), ci(X, Q, z * .13, pick())); } });
  if (k === 'B') for (let x = 0; x < W; x += z * .5) { const t = x / W, h = H * (.15 + .8 * Math.exp(-(((t * 2.2 % 1.1 - .5) / .26) ** 2)) * (.7 + r() * .3)); add(rc(x, H - h, z * .36, h, r() < .5 ? c : pick())); }
  if (k === 'C') for (let q = 0; q < 2; q++) for (let x = -z * .5; x < W; x += z * (.75 + r() * .35)) { const h = H * (q ? .25 + r() * .3 : .55 + r() * .42), w = h * 1.05, f = q ? pick() : r() < .5 ? K : c; add(pl(`M${x} ${H}l${w / 2} ${-h}l${w / 2} ${h}z`, f), pl(`M${x + w / 2} ${H - h}l${w / 2} ${h}h${-w * .5}z`, f === K ? c : K)); }
  if (k === 'D') for (let x = 0; x < W;) { const w = z * (.4 + r() * .5); let y = H; while (y > H * .12) { const h = z * (.35 + r() * .7); if (y - h < 0) break; add(rc(x + 2, y - h, w - 4, h - 4, pick())); if (r() < .55) add(rc(x + w * .3, y - h * .75, w * .4, h * .4, P)); y -= h; if (r() < .22) break; } x += w; }
  if (k === 'E') for (let q = 0; q < 4; q++) { const f = [K, R, Y, B][q], lv = [.18, .4, .62, .84], dots = []; let y = lv[q], d = `M-10 ${y * H}`; for (let x = z * .4; x < W + z; x += z * .8) { const v = lv[Math.floor(r() * 4)]; d += `L${x} ${y * H}L${x + z * .4} ${v * H}`; y = v; dots.push(ci(x + z * .4, v * H, z * .15, f), ci(x + z * .4, v * H, z * .07, P)); } add(ln(d, f, z * .1, { 'stroke-linejoin': 'round' }), ...dots); }
  if (k === 'F') cells((x, y) => { const a = Math.floor(r() * 4), f = pick(), g = r() < .3; if (g) add(rc(x, y, z, z, pick())); add(pl([`M${x} ${y}h${z}a${z} ${z} 0 0 1 ${-z} ${z}z`, `M${x + z} ${y}v${z}a${z} ${z} 0 0 1 ${-z} ${-z}z`, `M${x + z} ${y + z}h${-z}a${z} ${z} 0 0 1 ${z} ${-z}z`, `M${x} ${y + z}v${-z}a${z} ${z} 0 0 1 ${z} ${z}z`][a], g ? P : f)); });
  if (k === 'G') cells((x, y) => { const a = r() < .5; add(pl(a ? `M${x} ${y}h${z}l${-z} ${z}z` : `M${x} ${y}h${z}v${z}z`, pick())); if (r() < .45) add(pl(a ? `M${x + z} ${y}v${z}h${-z}z` : `M${x} ${y}v${z}h${z}z`, pick())); });
  if (k === 'H') { for (let x = z * .8; x < W + z; x += z * 2.3) add(ci(x, H * .42, z * (.5 + r() * .22), r() < .6 ? R : Y)); for (let j = 0; j < 5; j++) { let d = `M-20 ${H * (.5 + j * .115)}`; for (let x = -20; x < W + z; x += z) d += `q${z / 4} ${-z * .2} ${z / 2} 0t${z / 2} 0`; add(ln(d, j % 2 ? K : c, H * .055)); } }
  if (k === 'I') { const q = z * .5, h = q * .866; for (let i = 0; i * q * 1.5 < W + q; i++) for (let j = -1; j * h * 2 < H + q; j++) { if (r() < .14) continue; const x = i * q * 1.5, y = j * h * 2 + (i % 2) * h + h, f = pick(), hx = v => 'M' + [0, 1, 2, 3, 4, 5].map(a => `${(x + v * Math.cos(a * Math.PI / 3)).toFixed(1)} ${(y + v * Math.sin(a * Math.PI / 3)).toFixed(1)}`).join('L') + 'z'; add(pl(hx(q * .95), f)); if (r() < .3) add(pl(hx(q * .5), P)); } }
  if (k === 'J') cells((x, y, i, j) => { const q = z / 2, up = (i + j) % 2; add(pl(up ? `M${x} ${y + q}a${q} ${q} 0 0 1 ${z} 0z` : `M${x} ${y + q}a${q} ${q} 0 0 0 ${z} 0z`, pick())); if (r() < .5) add(pl(up ? `M${x} ${y + q}h${z}v${q * .4}h${-z}z` : `M${x} ${y + q * .6}h${z}v${q * .4}h${-z}z`, pick())); });
  if (k === 'K') { const n = Math.max(1, Math.round(W / (z * 2))), w = W / n; for (let i = 0; i < n; i++) { const m = 8, t = n > 1 ? i / (n - 1) : r(); for (let j = 0; j < m; j++) { const y = j / (m - 1), v = w * .47 * ((1 - t) * (.15 + .85 * y) + t * (.35 + .6 * Math.sin(Math.PI * (.2 + y * .62)))), h = H / m; add(rc(w * (i + .5) - v, j * h + 2, v - 1.5, h - 4, j % 3 === 1 ? pick() : K), rc(w * (i + .5) + 1.5, j * h + 2, v - 1.5, h - 4, j % 3 === 2 ? pick() : c)); } } }
  if (k === 'M') cells((x, y) => { const t = Math.floor(r() * 6), f = pick(), g = r() < .45, i = g ? P : f, u = z / 8; if (g) add(rc(x, y, z, z, f)); add(...[() => [rc(x + 3 * u, y + u, 2 * u, 6 * u, i), rc(x + u, y + 3 * u, 6 * u, 2 * u, i)], () => [rc(x + u, y + 3 * u, 6 * u, 2 * u, i)], () => [rc(x + u, y + 1.8 * u, 6 * u, 1.6 * u, i), rc(x + u, y + 4.6 * u, 6 * u, 1.6 * u, i)], () => [rc(x + u, y + 3.2 * u, 6 * u, 1.6 * u, i), ci(x + 4 * u, y + 1.7 * u, u, i), ci(x + 4 * u, y + 6.3 * u, u, i)], () => [pl(`M${x + u} ${y + 2.4 * u}l${1.4 * u} ${-1.4 * u}l${1.6 * u} ${1.6 * u}l${1.6 * u} ${-1.6 * u}l${1.4 * u} ${1.4 * u}l${-1.6 * u} ${1.6 * u}l${1.6 * u} ${1.6 * u}l${-1.4 * u} ${1.4 * u}l${-1.6 * u} ${-1.6 * u}l${-1.6 * u} ${1.6 * u}l${-1.4 * u} ${-1.4 * u}l${1.6 * u} ${-1.6 * u}z`, i)], () => [pl(`M${x + u} ${y + 7 * u}C${x + 5 * u} ${y + 7 * u} ${x + 6 * u} ${y + 5 * u} ${x + 7 * u} ${y + u}V${y + 7 * u}z`, i)]][t]()); });
  return o;
}
// ---------- 제목 앉히기: 파일 이름은 길이가 제각각이라 칸에 맞춰 줄이거나 나눈다 ----------
const wide = t => [...t].reduce((n, c) => n + (/[ㄱ-힣一-鿿]/.test(c) ? .93 : c === ' ' ? .25 : /[A-Z0-9@%]/.test(c) ? .68 : .56), 0);
const cut = (t, w) => { if (wide(t) <= w) return t; let o = ''; for (const c of t) { if (wide(o + c) > w - .9) break; o += c; } return o.trimEnd() + '…'; };
function wrap(t, w) { const L = []; for (let x of t.replace(/_/g, ' ').split(/\s+/)) { const j = L.length ? L.at(-1) + ' ' + x : x; if (L.length && wide(j) <= w) { L[L.length - 1] = j; continue; } while (wide(x) > w) { let a = ''; for (const c of x) { if (wide(a + c) > w) break; a += c; } L.push(a); x = x.slice(a.length); } if (x) L.push(x); } return L; }
export const short = b => parts(b).title.split(/: | - /)[0];
export const skin = b => { const r = dice(b), q = r(), c = TONE[motif(b)], g = b.ghost ? ['#E4E2DA', '#6b6962'] : q < .6 ? ['#FFFFFF', K] : q < .82 ? [HEX[c], c === 'y' ? K : '#FFFFFF'] : [K, '#FFFFFF']; return { bg: g[0], fg: g[1], dx: (r() - .5) * 14, dy: (r() - .5) * 5 }; };
export const CW = 300, CH = 424; const urls = new Map();
export const photo = b => { if (!urls.has(b.id)) urls.set(b.id, URL.createObjectURL(b.cover)); return urls.get(b.id); }, forget = id => { if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } };
export function face(b) {
  const frame = pl('M2 2h296v420H2z', 'none', { stroke: K, 'stroke-width': 4 }); if (setting.face === 'photo' && b.cover) return [rc(0, 0, 300, 424, '#fff'), s('image', { href: photo(b), width: 300, height: 424, preserveAspectRatio: 'xMidYMid slice' }), frame];
  const k = motif(b), t = parts(b); let z = 30, L; for (z of [30, 26, 22, 19]) { L = wrap(t.title, 264 / z); if (L.length * z * 1.2 <= 112) break; } const m = Math.floor(116 / (z * 1.2)); if (L.length > m) { L = L.slice(0, m); L[m - 1] = cut(L[m - 1] + '…………', 264 / z).replace(/…+$/, '…'); }
  return [rc(0, 0, 300, 424, '#fff'), rc(0, 0, 300, 248, P), s('svg', { width: 300, height: 248, viewBox: '0 0 300 248' }, art(k, 300, 248, dice(b), 84)), ln('M0 248h300', K, 4), ...L.map((x, i) => s('text', { x: 18, y: 254 + z * 1.08 + i * z * 1.2, 'font-size': z, 'font-weight': 700, fill: K }, x)), rc(18, 388, 18, 18, HEX[TONE[k]]), s('text', { x: 282, y: 406, 'text-anchor': 'end', 'font-size': t.unit ? 28 : 20, 'font-weight': 600, class: 'no', fill: K }, t.unit || b.pages + 'p'), frame];
}
const div = (c, ...k) => { const e = document.createElement('div'); e.className = c; e.append(...k); return e; }, txt = (tag, t) => { const e = document.createElement(tag); e.textContent = t; return e; };
export function cover(b, tag = 'div') { const e = document.createElement(tag); if (tag === 'button') e.type = 'button'; e.className = 'cover-b'; e.append(s('svg', { viewBox: `0 0 ${CW} ${CH}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, face(b))); return e; }
export function endpaper(b) { const t = parts(b), p = txt('p', ''); p.append(txt('small', b.folder || '내 서재'), txt('b', t.title), txt('span', t.unit || b.pages + '쪽')); return div('endpaper', s('svg', { viewBox: `0 0 ${CW} ${CH}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, art(motif(b), CW, CH, dice(b), 100)), p); }
export function side(b) { const k = skin(b), t = parts(b), e = div('side'); if (t.unit) e.append(txt('b', t.unit)); e.append(cut(short(b), 15)); e.style.background = k.bg; e.style.color = k.fg; return e; }

// ---------- 쌓은 책 ----------
export const LEN = 250, DEEP = 177, THICK = 24;
const pj = (x, y, z) => [(x - y) * .8, (x + y) * .4 - z], f1 = n => n.toFixed(1), pts = l => l.map(q => pj(...q).map(f1).join(' ')).join('L'), line = c => c === K ? P : K;
const plane = (l, f, c, e = K) => pl(`M${pts(l)}z`, f, { class: c, stroke: e, 'stroke-width': 1.6, 'stroke-linejoin': 'round' });
const slab = (x0, y0, x1, y1, z0, z1, top) => [plane([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], K), plane([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], K), plane([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top)];
function leaves(x1, y0, y1, z, z1, bg) { // 옆면: 표지 판 사이로 종이 묶음이 보인다
  const xi = x1 - 5, a = y0 + 5, e = y1 - 7, lo = z + 3.2, hi = z1 - 3.2; let d = ''; for (let i = 1; i < 7; i++) { const h = lo + (hi - lo) * i / 7; d += 'M' + pts([[xi, a, h], [xi, e, h]]); }
  return [plane([[x1, y0, z], [x1, y1, z], [x1, y1, z1], [x1, y0, z1]], '#C9C5B8'), pl(`M${pts([[xi, a, lo], [xi, e, lo], [xi, e, hi], [xi, a, hi]])}z`, '#FFFDF6'), ln(d, '#A9A595', .7), plane([[x1, y1 - 7, z], [x1, y1, z], [x1, y1, z1], [x1, y1 - 7, z1]], bg, null, line(bg)), ...[[z, lo], [hi, z1]].map(([u, v]) => plane([[x1, y0, u], [x1, y1, u], [x1, y1, v], [x1, y0, v]], bg, null, line(bg))), ln(`M${pts([[x1, y0, z], [x1, y1, z], [x1, y1, z1], [x1, y0, z1]])}z`, K, 1.6, { 'stroke-linejoin': 'round' })];
}
const where = (b, i) => { const k = skin(b), z = i * THICK; return { x0: k.dx, x1: LEN + k.dx, y0: k.dy, y1: DEEP + k.dy, z, z1: z + THICK, bg: k.bg, fg: k.fg }; };
const topart = (b, w) => { const [x, y] = pj(w.x0, w.y1, w.z1), p = DEEP / CW, q = LEN / CH; return s('g', { class: 'topart', transform: `matrix(${[.8 * p, -.4 * p, .8 * q, .4 * q, x, y].map(n => n.toFixed(4)).join(' ')})` }, s('svg', { width: CW, height: CH, viewBox: `0 0 ${CW} ${CH}` }, face(b))); };
export function pile(k, l) { // l: 위에서 아래로
  const n = l.length, c = TONE[k], hit = [], svg = s('svg', {}, slab(-16, -16, LEN + 16, DEEP + 16, -16, 0, c === 'k' ? P : HEX[c]));
  [...l].reverse().forEach((b, i) => {
    const w = where(b, i), { x0, x1, y0, y1, z, z1 } = w, u = parts(b).unit, t = cut(short(b), (b.done ? 196 : 218) / 15 - (u ? wide(u) + .6 : 0)), [px, py] = pj(x0 + 12, y1, z + 7), v = i * THICK, h = v + THICK;
    hit.push(s('path', { class: 'hz', 'data-hit': b.id, d: `M${pts([[0, DEEP, v], [LEN, DEEP, v], [LEN, 0, v], [LEN, 0, h], ...(i === n - 1 ? [[0, 0, h], [0, DEEP, h]] : [[LEN, DEEP, h], [0, DEEP, h]])])}z` }));
    const g = s('g', { class: 'm', 'data-i': i, 'data-u': b.id, tabindex: 0, role: 'button' }, plane([[x0, y1, z], [x1, y1, z], [x1, y1, z1], [x0, y1, z1]], w.bg, 'face', line(w.bg)), leaves(x1, y0, y1, z, z1, w.bg), plane([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], '#fff'), s('g', { class: 'tp' }, i === n - 1 && topart(b, w)), s('text', { transform: `matrix(.894 .447 0 1 ${f1(px)} ${f1(py)})`, 'font-size': 15, fill: w.fg }, u && s('tspan', { 'font-weight': 700 }, u), s('tspan', { dx: u ? 9 : 0 }, t)));
    // 책갈피 끈은 종이 사이에서 늘어지고, 완독한 책은 책등 끝에 금색 도장이 찍힌다
    if (b.ribbon) { const y = y1 - 62, m = z1 - 5; g.append(pl(`M${pts([[x1 - 4, y, m], [x1 - 4, y + 13, m], [x1 + 1, y + 13, z - 13], [x1 + 1, y + 6.5, z - 7], [x1 + 1, y, z - 13]])}z`, R, { stroke: K, 'stroke-width': 1.2, 'stroke-linejoin': 'round' })); }
    if (b.done) { const [x, y] = pj(x1 - 14, y1, z + THICK / 2); g.append(s('circle', { r: 7.5, transform: `matrix(.894 .447 0 1 ${f1(x)} ${f1(y)})`, fill: Y, stroke: line(w.bg), 'stroke-width': 2 })); } svg.append(g);
  });
  svg.append(...hit); const top = -n * THICK - 14, W = (LEN + DEEP + 56) * .8; svg.setAttribute('viewBox', `${-(DEEP + 28) * .8} ${top} ${W} ${(LEN + DEEP + 32) * .4 + 22 - top}`); svg.style.maxWidth = W + 'px'; return svg;
}
// 한 무더기에서 한 권만 앞으로 낸다. 누르는 자리(.hz)는 움직이지 않는다
export function pull(svg, g, b, now) {
  const small = innerWidth < 620, at = g ? +g.dataset.i : 1e6; if (now) svg.classList.add('still'); for (const x of svg.querySelectorAll('g[data-i]')) x.style.transform = x === g ? small ? 'translate(-20px,10px)' : 'translate(-84px,42px)' : +x.dataset.i > at ? `translateY(${small ? -66 : -34}px)` : '';
  svg.dataset.open = g ? g.dataset.u : ''; if (g && !g.querySelector('.topart')) g.querySelector('.tp').append(topart(b, where(b, at))); if (now) { svg.getBoundingClientRect(); svg.classList.remove('still'); }
}
export function spot(g) { const v = g.ownerSVGElement, r = g.querySelector('.face').getBoundingClientRect(), k = v.getBoundingClientRect().width / v.viewBox.baseVal.width; return { x: r.left + r.width / 2 + DEEP * .4 * k, y: r.top + r.height / 2 - DEEP * .2 * k, k }; }
