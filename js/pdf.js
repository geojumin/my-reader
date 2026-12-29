// PDF 열기. PDF 안의 자바스크립트를 돌리는 부품(pdf.sandbox)은 앱에 넣지 않았다
import { el, btn, sheet } from './ui.js';
const url = p => new URL('../vendor/pdfjs/' + p, import.meta.url).href;
let L; const lib = async () => { if (!L) { L = await import('../vendor/pdfjs/pdf.js'); L.GlobalWorkerOptions.workerSrc = url('pdf.worker.js'); } return L; };
export const TextLayer = async o => new (await lib()).TextLayer(o);
export const LIMIT = { bytes: 500 * 2 ** 20, pages: 20000, canvas: 9e6 };
const askPassword = wrong => sheet(wrong ? '암호가 맞지 않습니다' : '암호가 걸린 책입니다', d => { const i = el('input', { type: 'password', id: 'pdf-pw', autocomplete: 'off' }); const go = () => d.shut(i.value); i.onkeydown = e => { if (e.key === 'Enter') go(); }; return [el('p', { textContent: '암호는 저장하지 않으므로 열 때마다 묻습니다.' }), el('label', { htmlFor: 'pdf-pw', textContent: '책 암호' }), i, el('div', { className: 'acts' }, btn('취소', () => d.shut(), 'btn'), btn('열기', go, 'btn main'))]; }).done;
export async function openPdf(blob) {
  const { getDocument, PDFDataRangeTransport, PasswordResponses } = await lib(), CH = 262144;
  // 큰 책도 통째로 메모리에 올리지 않고 필요한 부분만 읽는다
  const range = new PDFDataRangeTransport(blob.size, new Uint8Array(await blob.slice(0, CH).arrayBuffer()));
  let task, cancelled = false; range.requestDataRange = async (a, z) => { try { range.onDataRange(a, new Uint8Array(await blob.slice(a, z).arrayBuffer())); } catch { task?.destroy(); } };
  task = getDocument({ range, rangeChunkSize: CH, disableStream: true, disableAutoFetch: true, enableXfa: false, stopAtErrors: false, maxImageSize: 1e8, canvasMaxAreaInBytes: LIMIT.canvas * 4, isOffscreenCanvasSupported: false, cMapUrl: url('cmaps/'), standardFontDataUrl: url('standard_fonts/'), wasmUrl: url('wasm/'), iccUrl: url('iccs/'), verbosity: 0 });
  task.onPassword = async (put, why) => { const p = await askPassword(why === PasswordResponses.INCORRECT_PASSWORD); if (p === undefined) { cancelled = true; task.destroy(); } else put(p); };
  try { const doc = await task.promise; if (doc.numPages > LIMIT.pages) throw Error('쪽이 너무 많은 파일입니다'); return doc; } catch (e) { task.destroy().catch(() => { }); throw cancelled ? Object.assign(Error('취소'), { cancelled }) : e; }
}
export const close = doc => doc?.loadingTask.destroy().catch(() => { });
export async function cover(doc) {
  const p = await doc.getPage(1), v = p.getViewport({ scale: 1 }), s = Math.min(420 / v.width, 900 / v.height), vp = p.getViewport({ scale: s }), c = el('canvas', { width: Math.max(1, Math.round(vp.width)), height: Math.max(1, Math.round(vp.height)) });
  await p.render({ canvas: c, viewport: vp }).promise; return new Promise(r => c.toBlob(r, 'image/jpeg', .82));
}
// 같은 파일인지 알아보는 지문. 백업한 표시를 다른 기기의 같은 책에 붙일 때 쓴다
export async function fingerprint(blob) {
  const M = 2 ** 20, big = blob.size > 32 * M, part = big ? new Blob([String(blob.size), blob.slice(0, 4 * M), blob.slice(blob.size / 2 | 0, (blob.size / 2 | 0) + 4 * M), blob.slice(-4 * M)]) : blob;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await part.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function looksPdf(blob) { return new TextDecoder('latin1').decode(await blob.slice(0, 1024).arrayBuffer()).includes('%PDF-'); }
// 책 속 링크는 웹 주소만, 전체 주소를 보여 주고 허락받은 뒤에 연다
export function safeLink(raw) { try { const u = new URL(raw); return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.href.length < 2000 ? u : null; } catch { return null; } }
