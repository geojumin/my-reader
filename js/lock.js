// 앱 암호: 켤 때 묻는 화면과 설정
import { $, el, btn, glyphLock, sheet, ask, seg, toast, setting, keep } from './ui.js';
import * as db from './db.js';
const view = $('#lock'), MIN = 6; let on = false, left = 0, skip = 0;
const field = (id, label, digits) => { const i = el('input', { type: 'password', id, autocomplete: 'off', maxLength: 100, inputMode: digits ? 'numeric' : 'text' }); return [el('label', { htmlFor: id, textContent: label }), i]; };
const span = ms => ms > 90e3 ? Math.ceil(ms / 60e3) + '분' : Math.ceil(ms / 1e3) + '초';
const why = e => e.wrong ? (e.wait ? `암호가 다릅니다. ${span(e.wait)} 뒤에 다시 넣어 주세요.` : `암호가 다릅니다. ${e.left}번 더 틀리면 잠시 기다려야 합니다.`) : e.wait ? `${span(e.wait)} 뒤에 다시 넣어 주세요.` : '처리하지 못했습니다. 다시 해 주세요.';
export const active = () => on;
// 앱을 켤 때: 암호를 맞출 때까지 서재를 읽지도 그리지도 않는다
export async function gate() {
  const L = await db.lock(); if (!L) return; on = true; view.hidden = false; $('#shelf').hidden = true;
  await new Promise(done => {
    const [label, i] = field('lk', '암호', L.digits), say = el('p', { role: 'status' }), go = btn('열기', () => f.requestSubmit(), 'btn main'), f = el('form', {}, label, i, go, say); let busy = false;
    f.onsubmit = async e => { e.preventDefault(); if (busy || !i.value) return; busy = go.disabled = true; say.textContent = '확인하고 있습니다.'; try { await db.unlock(i.value, (n, all) => { if (all > 1 && n % 5 === 0) say.textContent = `여는 중입니다. ${n} / ${all}권`; }); i.value = ''; on = !!await db.lock(); view.hidden = true; view.replaceChildren(); $('#shelf').hidden = false; done(); } catch (x) { i.value = ''; say.textContent = why(x); i.focus(); } busy = go.disabled = false; };
    const lost = btn('암호를 잊었어요', async () => { if (!await ask('암호를 잊으셨나요?', ['책과 메모가 암호로 잠겨 있어 암호 없이는 누구도 풀 수 없습니다.', '앱 안의 책과 표시를 모두 지우면 처음부터 다시 쓸 수 있습니다. 백업 파일이 있으면 표시와 읽던 자리는 되돌릴 수 있습니다.'], '모두 지우기로', true)) return; if (!await ask('정말 모두 지울까요?', ['지운 책과 표시는 되돌릴 수 없습니다. 휴대폰 파일 앱에 있는 원본 PDF는 그대로입니다.'], '모두 지우기', true)) return; try { await db.erase(); setting.backupAt = 0; keep(); location.reload(); } catch { say.textContent = '지우지 못했습니다. 앱을 완전히 닫았다가 다시 열어 주세요.'; } }, 'lost');
    view.replaceChildren(glyphLock(), el('h1', { textContent: '내 서재' }), f, lost); i.focus(); db.waitLeft().then(w => { if (w) say.textContent = why({ wait: w }); });
  });
}
export const lockNow = () => { document.body.classList.add('covered'); location.reload(); };
// 파일을 고르러 간 동안은 잠그지 않는다
export const pause = () => { skip = Date.now() + 5 * 60e3; }; export const resume = () => { skip = 0; };
document.addEventListener('visibilitychange', () => {
  if (!on || !view.hidden) return; if (document.visibilityState === 'hidden') { left = Date.now(); document.body.classList.add('covered'); return; }
  const gone = Date.now() - left, max = { now: 0, m5: 5 * 60e3, open: Infinity }[setting.lockAfter] ?? 5 * 60e3; if (left && gone >= max && Date.now() > skip) return lockNow(); document.body.classList.remove('covered');
});
function pair(d, first, title, work) { // 새 암호를 두 번 받는다
  let digits = true; const [l1, a] = field('pw-1', '새 암호 (6자 이상)', true), [l2, b] = field('pw-2', '한 번 더', true), say = el('p', { role: 'status' }), go = btn(title, async () => {
    if (a.value.length < MIN) return void (say.textContent = '6자 이상으로 정해 주세요.'); if (/^(.)\1+$/.test(a.value) || '01234567890'.includes(a.value) || '09876543210'.includes(a.value)) return void (say.textContent = '123456이나 같은 글자만 이어 쓴 암호는 쓸 수 없습니다.'); if (a.value !== b.value) return void (say.textContent = '두 암호가 다릅니다.');
    go.disabled = true; d.oncancel = e => e.preventDefault(); say.textContent = '잠그고 있습니다. 앱을 닫지 마세요.'; try { await work(a.value, digits, (i, n) => { say.textContent = `잠그고 있습니다. ${i} / ${n}권. 앱을 닫지 마세요.`; }); a.value = b.value = ''; d.shut(true); } catch (x) { say.textContent = why(x); go.disabled = false; d.oncancel = null; }
  }, 'btn main');
  return [seg([[true, '숫자'], [false, '글자']], true, v => { digits = v; a.inputMode = b.inputMode = v ? 'numeric' : 'text'; a.focus(); }), ...first, l1, a, l2, b, say, el('div', { className: 'acts' }, go)];
}
export function turnOn(backup) {
  const d = sheet('앱 암호 정하기', d => [el('p', { className: 'warn', textContent: '암호를 잊으면 책과 메모를 누구도 되살릴 수 없습니다. 먼저 표시를 백업해 두세요.' }), el('div', { className: 'acts' }, btn('표시 백업 먼저 하기', () => { d.shut(); backup(); }, 'btn')), el('p', { textContent: '숫자는 6자리 이상이면 됩니다. 글자를 섞어 길게 정하면 더 안전합니다.' }), ...pair(d, [], '암호 켜기', db.turnOn)]);
  d.done.then(ok => { if (ok) { on = true; toast('앱 암호를 켰습니다. 다음에 열 때부터 묻습니다.'); } });
}
export function manage() {
  sheet('앱 암호', d => [el('h3', { textContent: '앱을 벗어났을 때' }), seg([['now', '바로 잠금'], ['m5', '5분 뒤'], ['open', '새로 켤 때만']], setting.lockAfter, v => { setting.lockAfter = v; keep(); }), el('p', { textContent: "'바로 잠금'이면 AI 앱에 다녀올 때도 암호를 다시 묻습니다." }),
    el('div', { className: 'acts' }, btn('지금 잠그기', lockNow, 'btn main'), btn('암호 바꾸기', () => { d.shut(); const [l, o] = field('pw-0', '지금 암호', false), n = sheet('암호 바꾸기', n => pair(n, [l, o], '바꾸기', (p, k) => db.change(o.value, p, k))); n.done.then(ok => ok && toast('암호를 바꿨습니다.')); }, 'btn')),
    el('div', { className: 'acts' }, btn('암호 끄기', () => { d.shut(); sheet('암호 끄기', x => { const [l, o] = field('pw-x', '지금 암호', false), say = el('p', { role: 'status' }), go = btn('암호 끄기', async () => { go.disabled = true; x.oncancel = e => e.preventDefault(); say.textContent = '풀고 있습니다. 앱을 닫지 마세요.'; try { await db.turnOff(o.value, (i, n) => { say.textContent = `풀고 있습니다. ${i} / ${n}권. 앱을 닫지 마세요.`; }); on = false; x.shut(); toast('앱 암호를 껐습니다.'); } catch (e) { say.textContent = why(e); go.disabled = false; x.oncancel = null; } o.value = ''; }, 'btn bad'); return [el('p', { textContent: '책과 메모의 잠금을 풀어 저장합니다. 앱을 여는 사람은 누구나 볼 수 있게 됩니다.' }), l, o, say, el('div', { className: 'acts' }, go)]; }); }, 'btn'))]);
}
