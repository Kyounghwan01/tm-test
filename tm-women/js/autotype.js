/* =====================================================================
   상담 신청 폼 자동 입력 데모 (HOME-023 / TM-026)
   - 고객 정보 입력창이 열리면 이름 → 생년월일 → 휴대폰번호를 사람이 치듯 입력
   - 속도: 분당 450타(한 타 약 133ms, ±35% 흔들림), 칸 이동 시 0.25~0.4초 멈춤 → 세 칸 전체 약 4.8초
   - 한글은 자모 조합 과정까지 보임 (ㄱ → 기 → 김)
   - 실제 입력 이벤트를 보내서 기존 서식·검증(1993.09.06 / 010-1234-5678)이 그대로 동작
   - 사용자가 폼을 직접 누르거나 키를 치면 즉시 멈춤, 이미 값이 있으면 시작 안 함
   - ?autotype=off 로 끔. 외부 전송 없음
   ===================================================================== */
(function () {
  'use strict';
  if (new URLSearchParams(location.search).get('autotype') === 'off') return;
  const modal = document.getElementById('consultModal') || document.getElementById('modalConsultForm');
  const fields = ['cfName', 'cfBirth', 'cfPhone'].map((id) => document.getElementById(id));
  if (!modal || fields.some((f) => !f)) return;

  const DEMO = ['김한화', '19930906', '01012345678'];
  const STROKE = 60000 / 450;                                   // 450타/분 (전체 약 4.8초)
  const jitter = () => STROKE * (0.65 + Math.random() * 0.7);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

  // 한 타씩 화면에 보일 값 목록 (한글은 초성 → 초성+중성 → 완성)
  function strokes(word, isText) {
    const out = []; let done = '';
    for (const ch of word) {
      const c = ch.charCodeAt(0) - 0xac00;
      if (!isText || c < 0 || c > 11171) { done += ch; out.push(done); continue; }
      const cho = Math.floor(c / 588), jung = Math.floor((c % 588) / 28), jong = c % 28;
      out.push(done + CHO[cho]);
      out.push(done + String.fromCharCode(0xac00 + cho * 588 + jung * 28));
      if (jong) out.push(done + ch);
      done += ch;
    }
    return out;
  }
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const put = (input, v) => { setter.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); };
  const isOpen = () => !modal.hidden && getComputedStyle(modal).display !== 'none' && (modal.id !== 'modalConsultForm' || modal.classList.contains('is-open'));

  let run = null;
  async function start() {
    if (run || fields.some((f) => f.value.trim() !== '')) return;
    const token = { stop: false }; run = token;
    await sleep(450);                                            // 열림 모션 뒤 시작
    for (let i = 0; i < fields.length && !token.stop; i++) {
      const input = fields[i];
      if (!isOpen()) { token.stop = true; break; }
      if (document.activeElement !== input) input.focus({ preventScroll: false });
      await sleep(i ? 250 + Math.random() * 150 : 150);         // 칸 옮기고 잠깐 생각
      for (const v of strokes(DEMO[i], i === 0)) {
        if (token.stop || !isOpen()) { token.stop = true; break; }
        await sleep(jitter());
        if (token.stop) break;
        put(input, v);
      }
    }
    if (run === token) run = null;
  }
  const stop = (e) => { if (run && e.isTrusted) run.stop = true; };
  modal.addEventListener('pointerdown', stop, true);
  modal.addEventListener('keydown', stop, true);

  let was = isOpen();
  new MutationObserver(() => {
    const now = isOpen();
    if (now && !was) start();
    if (!now && run) run.stop = true;
    was = now;
  }).observe(modal, { attributes: true, attributeFilter: ['hidden', 'class', 'data-mode'] });
  if (was) start();                                              // ?consult=form 으로 바로 열린 경우
})();
