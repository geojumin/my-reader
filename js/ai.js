// AI에 묻기: 고른 글이나 그림을 휴대폰의 공유 창으로 넘긴다. 이 앱이 직접 인터넷으로 보내는 것은 없다
import * as db from './db.js';
import { $, el, btn, sheet, seg, toast, setting, keep } from './ui.js';
const KEY = 'ask', DAY = 864e5;
let kept = null; // 물어본 자리. 앱 암호를 켜면 이것도 잠겨 저장된다
export const load = async () => { try { localStorage.removeItem(KEY); } catch { } kept = await db.note(KEY).catch(() => null); };
export const pending = () => kept && Date.now() - kept.at < DAY ? kept : null;
export const settle = () => { kept = null; db.setNote(KEY, null).catch(() => { }); };
const hold = x => { kept = x; db.setNote(KEY, x).catch(() => { }); };
const PRESET = [['쉽게 설명', '이 부분을 쉽게 설명해 줘.'], ['관련 자료 찾기', '이 내용과 관련된 자료를 웹에서 찾아 출처 링크와 함께 정리해 줘.'], ['번역', '이 부분을 한국어로 자연스럽게 번역해 줘.'], ['지도·그래프 해석', '이 그림이 지도나 그래프라면 무엇을 나타내는지, 어떻게 읽는지 차근차근 해석해 줘.', 1]];
// 그림으로 고른 영역을 화면보다 선명하게 오려 낸다
export async function crop(doc, p, r) {
  const pg = await doc.getPage(p), v = pg.getViewport({ scale: 1 }), w = Math.max(4, r[2] * v.width), h = Math.max(4, r[3] * v.height), s = Math.min(4, 1800 / Math.max(w, h)), c = el('canvas', { width: Math.round(w * s), height: Math.round(h * s) });
  await pg.render({ canvas: c, viewport: pg.getViewport({ scale: s, offsetX: -r[0] * v.width * s, offsetY: -r[1] * v.height * s }) }).promise; const make = (t, q) => new Promise(o => c.toBlob(o, t, q)); let b = await make('image/png'); if (b.size > 4e6) b = await make('image/jpeg', .9); c.width = c.height = 0; return b;
}
// src: { p, text } 또는 { p, img(Blob) }, 그리고 답을 붙일 자리(marks나 id)
export function ask(book, src, attach) {
  let url; const d = sheet('AI에 묻기', d => {
    const seen = src.img ? el('img', { className: 'shot', src: url = URL.createObjectURL(src.img), alt: '보낼 영역' }) : el('blockquote', { textContent: src.text });
    const t = el('textarea', { id: 'ai-q', rows: 3, maxLength: 2000, placeholder: '이 부분에 대해 무엇이 궁금하세요?' }), say = el('p', { role: 'status' }), chips = el('div', { className: 'picks' }), L = PRESET.filter(x => !x[2] || src.img), go = btn('AI 앱으로 보내기', () => send(), 'btn main');
    const live = () => { go.disabled = !t.value.trim(); }; t.oninput = live;
    chips.append(...L.map(([n, q]) => btn(n, () => { const v = t.value.trim(); t.value = !v || PRESET.some(x => x[1] === v) ? q : v + '\n' + q; live(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); })));
    const from = () => setting.cite ? `출처: ${book.title}, ${src.p}쪽` : '', words = () => [t.value.trim(), src.text ? `책에서 고른 부분:\n"${src.text}"` : '', from()].filter(Boolean).join('\n\n');
    const copy = async () => { try { await navigator.clipboard.writeText(words()); return true; } catch { return false; } };
    const mark = () => hold({ book: book.id, title: book.title, p: src.p, marks: src.marks, id: src.id, q: t.value.trim(), at: Date.now() });
    const send = async () => {
      const f = src.img && new File([src.img], `책_${src.p}쪽.${src.img.type === 'image/png' ? 'png' : 'jpg'}`, { type: src.img.type }), pack = f ? { files: [f], text: words() } : { text: words() }; copy(); mark();
      if (!navigator.share || f && !navigator.canShare?.({ files: [f] })) { say.textContent = src.img ? '이 휴대폰에서는 그림을 바로 넘길 수 없습니다. 아래에서 그림과 질문을 차례로 복사해 AI 앱에 붙여 넣어 주세요.' : '질문을 복사했습니다. AI 앱을 열어 붙여 넣어 주세요.'; more.open = true; return; }
      try { await navigator.share(pack); d.shut(); toast('답을 복사해 돌아오면 메모로 붙일 수 있습니다.', ['답 붙이기', () => answer(pending(), attach)], 15000); } catch (e) { if (e.name === 'AbortError') { settle(); say.textContent = '보내지 않았습니다.'; } else { say.textContent = '공유 창을 열지 못했습니다. 아래의 복사 단추를 써 주세요.'; more.open = true; } }
    };
    const more = el('details', {}, el('summary', { textContent: '복사해서 붙여 넣기' }), el('div', { className: 'acts' }, src.img && btn('그림 복사', async () => { try { await navigator.clipboard.write([new ClipboardItem({ [src.img.type]: src.img })]); mark(); say.textContent = '그림을 복사했습니다.'; } catch { say.textContent = '이 휴대폰에서는 그림 복사가 막혀 있습니다. 화면을 캡처해 주세요.'; } }, 'btn'), btn('질문 복사', async () => { const ok = await copy(); mark(); say.textContent = ok ? '질문을 복사했습니다.' : '복사하지 못했습니다.'; }, 'btn')));
    live(); return [seen, el('label', { className: 'sr', htmlFor: 'ai-q', textContent: '질문' }), t, chips, el('h3', { textContent: '책 제목과 쪽 번호' }), seg([[false, '빼고 보내기'], [true, '함께 보내기']], setting.cite, v => { setting.cite = v; keep(); }), el('p', { className: 'warn', textContent: '위에 보이는 부분과 질문이 고르신 AI 회사로 나갑니다. 학생 이름이나 성적처럼 개인정보가 보이면 보내지 마세요.' }), el('div', { className: 'acts' }, btn('취소', () => d.shut(), 'btn'), go), say, more];
  }); d.done.then(() => url && URL.revokeObjectURL(url)); return d;
}
export function answer(x, attach) {
  if (!x) return toast('붙일 자리를 찾지 못했습니다. 다시 물어봐 주세요.');
  sheet('답을 메모로 붙이기', d => {
    const t = el('textarea', { id: 'ai-a', rows: 8, maxLength: 15000, placeholder: 'AI 앱에서 복사한 답을 붙여 넣으세요' }), say = el('p', { role: 'status' });
    return [el('p', { textContent: `${x.p}쪽에 한 질문: ${x.q || '(없음)'}` }), el('label', { className: 'sr', htmlFor: 'ai-a', textContent: 'AI의 답' }), t, say, el('div', { className: 'acts' }, btn('붙여 넣기', async () => { try { t.value = (await navigator.clipboard.readText()).slice(0, 15000); say.textContent = ''; } catch { say.textContent = '입력칸을 길게 눌러 붙여 넣어 주세요.'; t.focus(); } }, 'btn'), btn('메모로 저장', async () => { if (!t.value.trim()) return void (say.textContent = '아직 답이 비어 있습니다.'); await attach(x, `질문: ${x.q}\n\nAI 답(확인 필요):\n${t.value.trim()}`); settle(); d.shut(); toast('메모로 붙였습니다.'); }, 'btn main')), el('div', { className: 'acts' }, btn('붙이지 않기', () => { settle(); d.shut(); }, 'btn'))];
  });
}
