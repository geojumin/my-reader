import { $, toast } from './ui.js';
import { start } from './shelf.js';
import { gate } from './lock.js';
// 다른 사이트가 이 앱을 자기 화면 속에 몰래 끼워 넣으면 아무것도 보이지 않는다
if (top !== self) document.body.replaceChildren('이 앱은 다른 사이트 안에서 열 수 없습니다.');
else {
  if (history.state) history.replaceState(null, '');
  gate().then(start).catch(() => { $('#shelf').hidden = false; $('#empty').hidden = false; $('#empty h2').textContent = '저장소를 열지 못했습니다'; $('#empty p').textContent = '비공개(시크릿) 창이라면 일반 창이나 홈 화면 아이콘으로 열어 주세요.'; });
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => {
    const offer = w => navigator.serviceWorker.controller && toast('새 버전이 있습니다.', ['적용', () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('apply'); }], 0);
    if (r.waiting) offer(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => w.state === 'installed' && offer(w)); });
  }).catch(() => { });
}
