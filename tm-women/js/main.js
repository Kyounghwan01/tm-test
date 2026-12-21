/* =====================================================================
   한화 시그니처 여성 건강보험 4.0 — TM 상품 페이지 동작 (빌드 없음, 바닐라 JS)
   React 파일럿(App.tsx)과 같은 동작:
   - 스크롤 상태: TOP 160px · 방향 누적 10px · IDLE 150ms · END 하단 1화면
   - POINT 2 보장 펼침(단일) · 상품 특장점 보장 펼침(동시 가능)
   - FAQ 한 번에 하나 · ?faq=1|2|3
   - 상세 팝업 ?detail=coverage|example|notice|terms · 닫기/Esc/딤/뒤로가기
   - 상담 버튼: CTA·상담원·전화 → 상담신청 ?consult=form|terms|done, 채팅 → 파일럿 토스트
     모두 document 'dm:action' 이벤트만 발생 (외부 전송 없음)
   ===================================================================== */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 최초 진입은 항상 페이지 맨 위 (2026-11-26 요청) ----------
     주소에 #consult 등 해시가 있거나 브라우저가 이전 스크롤 위치를 기억해도 맨 위에서 시작.
     뒤로가기·앞으로가기로 돌아온 경우만 브라우저 복원을 그대로 둠 */
  (function firstEntryTop() {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'back_forward') return;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    const toTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    toTop();
    window.addEventListener('load', toTop, { once: true });
  })();

  /* ---------- 연동 지점: [data-action] → dm:action ---------- */
  const emit = (action, detail = {}) => document.dispatchEvent(new CustomEvent('dm:action', { detail: { action, ...detail } }));

  /* ---------- 이미지 로드 재시도: 미리보기 창에서 동시 요청이 몰리면 일부가 실패해 엑박이 남는 문제 대응.
     실패하면 0.6초·1.5초 뒤 같은 파일을 다시 요청(최대 2회). <picture>는 source도 같이 갱신 ---------- */
  function retryImage(img) {
    const n = +(img.dataset.retry || 0);
    if (n >= 2) return;
    img.dataset.retry = n + 1;
    setTimeout(() => {
      const bump = (u) => u.replace(/[?#].*$/, '') + '?r=' + (n + 1);
      const pic = img.parentElement && img.parentElement.tagName === 'PICTURE' ? img.parentElement : null;
      if (pic) $$('source', pic).forEach((s) => { s.srcset = bump(s.getAttribute('srcset')); });
      img.src = bump(img.getAttribute('src'));
    }, n === 0 ? 600 : 1500);
  }
  document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') retryImage(e.target); }, true);
  $$('img').forEach((img) => { if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) retryImage(img); });

  /* ---------- 상담 시간: 평일 09:00~18:00 Asia/Seoul (공휴일 데이터 없음) · ?hours=in|out 고정 ---------- */
  function inHours() {
    const q = new URLSearchParams(location.search).get('hours');
    if (q === 'in' || q === 'out') return q === 'in';
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    const mins = +parts.hour * 60 + +parts.minute;
    return !['Sat', 'Sun'].includes(parts.weekday) && mins >= 540 && mins < 1080;
  }
  const applyHours = () => { document.documentElement.dataset.hours = inHours() ? 'in' : 'out'; };
  applyHours();
  setInterval(applyHours, 60000);

  /* ---------- 스크롤 상태 (헤더 · 상담 알약) ---------- */
  const header = $('.site-header');
  const cta = $('.fixed-cta');
  function setChrome(headerVisible, consultVisible) {
    header.classList.toggle('is-visible', headerVisible);
    header.classList.toggle('is-collapsed', !headerVisible);
    if (consultVisible !== undefined) cta.classList.toggle('is-consultation-visible', consultVisible);
  }
  (function scrollChrome() {
    let prevY = Math.max(0, window.scrollY), acc = 0, dir = 0, idle = 0;
    function update() {
      const y = window.scrollY;
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      clearTimeout(idle);
      idle = setTimeout(() => { acc = 0; }, 150);
      if (y < 0 || y > maxY + 1) return;
      if (y <= 160) { prevY = y; acc = 0; setChrome(true, true); return; }
      if (maxY - y <= window.innerHeight) { prevY = y; acc = 0; cta.classList.add('is-consultation-visible'); return; }
      const delta = y - prevY, next = Math.sign(delta);
      if (next && next !== dir) { acc = 0; dir = next; }
      acc += delta;
      if (acc >= 10) { setChrome(false, false); acc = 0; }
      else if (acc <= -10) { setChrome(true, true); acc = 0; }
      prevY = y;
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  })();

  /* ---------- POINT 보장 펼침: 하나만 ---------- */
  $$('.point-detail').forEach((btn) => {
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      $$('.point-detail').forEach((b) => setPoint(b, false));
      setPoint(btn, open);
    });
  });
  function setPoint(btn, open) {
    btn.setAttribute('aria-expanded', String(open));
    $('.btn-label', btn).textContent = open ? (btn.dataset.openLabel || '보장 접기') : btn.dataset.label; /* 질문형 토글(…란?)은 펼쳐도 문구 유지 — Figma 438:70326·70443 */
    document.getElementById(btn.getAttribute('aria-controls')).hidden = !open;
    btn.closest('.point').classList.toggle('point--expanded', open);
  }

  /* ---------- 상품 특장점 보장 펼침: 각각 독립 ---------- */
  $$('.feature-detail').forEach((btn) => {
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      $('.btn-label', btn).textContent = open ? '보장 닫기' : '보장 자세히 보기';
      document.getElementById(btn.getAttribute('aria-controls')).hidden = !open;
      btn.closest('.feature-card').classList.toggle('feature-card--expanded', open);
    });
  });

  /* ---------- 파일럿 안내 토스트 ---------- */
  const toast = $('#pilotToast');
  let toastTimer = 0;
  function showToast(text) {
    toast.textContent = text;
    toast.classList.add('toast--visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('toast--visible'), 3600);
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'open-consult') { e.preventDefault(); routeConsult(el); return; }
    if (el.dataset.action === 'open-calculate') { e.preventDefault(); emit('open-calculate', { channel: 'cta' }); openConsult(el, 'calc'); return; }
    emit(el.dataset.action, { channel: el.dataset.channel || null });
    if (el.dataset.pilot) showToast(`${el.dataset.pilot} 연결은 실제 상담 시스템 연동 전인 파일럿입니다.`);
  });

  /* ---------- 상담신청: ?consult=form|terms|done ----------
     MO 1748:75168 / PC 1502:10914. 입력 → 약관 동의 → 신청 → 완료 팝업.
     값은 화면 안에서만 쓰고 dm:action 'consult-submit'의 detail로만 넘김(저장·전송 없음). */
  /* 버튼별 상담(MO 1748:79299 · PC 1910:45259)
     CTA·상담원 → 상담신청 / 전화 → 시간 내: PC 번호 안내 팝업·MO 바로 전화, 시간 외: 상담신청(시간 외 문구)
     채팅 → 시간 내: 사이트 채팅, 시간 외: 카카오톡 — 둘 다 연동 전이라 안내 토스트 */
  const isPC = () => window.matchMedia('(min-width: 1024px)').matches;
  function routeConsult(el) {
    const ch = el.dataset.channel || null;
    const hours = inHours() ? 'in' : 'out';
    if (ch === 'cta' || ch === 'advisor') { emit('open-consult', { channel: ch, hours, target: 'form' }); openConsult(el, 'form'); return true; }
    if (ch === 'phone') {
      if (hours === 'out') { emit('open-consult', { channel: ch, hours, target: 'form-off' }); openConsult(el, 'off'); return true; }
      emit('join-phone', { channel: ch, hours, number: '02-368-7653', target: isPC() ? 'number-popup' : 'tel' });
      if (isPC()) { cOpener = el; setConsultUrl('call', true); showConsult('call'); return true; }
      location.href = 'tel:0223687653';
      return true;
    }
    if (ch === 'chat') {
      const target = hours === 'in' ? 'site-chat' : 'kakao';
      emit('open-consult', { channel: ch, hours, target });
      showToast(target === 'kakao' ? '카카오톡 채팅 이동은 실제 채널 연동 전인 파일럿입니다.' : '사이트 채팅 연결은 실제 상담 시스템 연동 전인 파일럿입니다.');
      return true;
    }
    emit('open-consult', { channel: ch, hours });
    return false;
  }
  const cModal = $('#consultModal');
  const cForm = $('#consultForm');
  const cBody = $('.consult-body', cModal);
  const cTerms = $('#consultTerms');
  const cDone = $('#consultDone');
  const cSubmit = $('.consult-dock .consult-submit', cModal);
  const cAgree = $('#consultAgree');
  const f = { name: $('#cfName'), birth: $('#cfBirth'), phone: $('#cfPhone') };
  const cCall = $('#callPopup');
  const cResult = $('#calcResult');
  let cOpener = null, cPrevOverflow = '', termsPushed = false, afterTerms = null, formState = 'form';

  const digits = (v) => v.replace(/\D/g, '');
  const fmtBirth = (d) => [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join('.');
  const fmtPhone = (d) => (d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`);
  const valid = {
    name: () => /^[가-힣a-zA-Z ]{2,20}$/.test(f.name.value.trim()),
    birth: () => {
      const d = digits(f.birth.value);
      if (d.length !== 8) return false;
      const y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
      const dt = new Date(y, m - 1, day);
      return y >= 1900 && dt <= new Date() && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === day;
    },
    phone: () => /^01[016789]\d{7,8}$/.test(digits(f.phone.value)),
    gender: () => !!$('input[name="gender"]:checked', cForm),
    agree: () => cAgree.getAttribute('aria-pressed') === 'true',
  };
  const ORDER = ['name', 'birth', 'phone', 'gender', 'agree'];
  const itemEl = (k) => (f[k] ? f[k].closest('.tf') : $(`[data-field="${k}"]`, cModal));
  const focusEl = (k) => (f[k] || (k === 'gender' ? $('input[name="gender"]', cForm) : cAgree));
  const refresh = () => { cSubmit.disabled = !ORDER.every((k) => valid[k]()); };
  function showError(k, on) {
    const box = itemEl(k);
    box.classList.toggle('is-error', on);
    $('.tf-error', box).hidden = !on;
    f[k].setAttribute('aria-invalid', String(on));
  }

  /* 자동 스크롤(Figma 438:21719 입력 자동 스크롤 가이드)
     기준선 = 입력 영역 맨 위에서 24px. 항목 입력을 마치고 다음 미입력 항목으로 넘어갈 때만,
     그 항목이 입력 영역 밖으로 가려져 있고 아래 방향일 때만 이동. 본문 끝을 넘지 않음.
     하지 않음: 위로 자동 이동, 입력 중 이동, 직접 스크롤한 위치 되돌리기, 약관 복귀 시 이동.
     ponytail: 모션은 네이티브 smooth 사용. 가이드의 300ms ease-out을 정확히 맞춰야 하면 rAF 트윈으로 교체 */
  const SCROLL_GAP = 24;
  const focusQuiet = (el) => el.focus({ preventScroll: true });
  function advance() {
    const next = ORDER.find((k) => !valid[k]());
    if (!next) { focusQuiet(cSubmit); scrollToItem(cAgree); return; }
    if (next !== 'agree') focusQuiet(focusEl(next));
    scrollToItem(itemEl(next));
  }
  function scrollToItem(el) {
    /* 입력·포커스 이벤트가 끝난 다음 프레임에 이동(같은 틱에서 부드러운 스크롤이 취소되는 문제 방지) */
    requestAnimationFrame(() => {
      const body = cBody.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (r.top >= body.top && r.bottom <= body.bottom) return;
      const max = Math.max(0, cBody.scrollHeight - cBody.clientHeight);
      const target = Math.min(Math.round(r.top - body.top + cBody.scrollTop - SCROLL_GAP), max);
      if (target > cBody.scrollTop + 1) cBody.scrollTo({ top: target, behavior: reduce() ? 'auto' : 'smooth' });
    });
  }

  f.birth.addEventListener('input', () => {
    const d = digits(f.birth.value).slice(0, 8);
    f.birth.value = fmtBirth(d);
    if (d.length === 8 && valid.birth()) { showError('birth', false); refresh(); advance(); return; }
    refresh();
  });
  f.phone.addEventListener('input', () => {
    const d = digits(f.phone.value).slice(0, 11);
    f.phone.value = fmtPhone(d);
    if (d.length === 11 && valid.phone()) { showError('phone', false); refresh(); advance(); return; }
    refresh();
  });
  f.name.addEventListener('input', () => { showError('name', false); refresh(); });
  f.name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (valid.name()) { showError('name', false); advance(); } else showError('name', true); } });
  ['name', 'birth', 'phone'].forEach((k) => {
    f[k].addEventListener('blur', () => { if (!cModal.hidden) showError(k, !valid[k]()); }); /* Figma 438:27800 플로우: 포커스 아웃 시 항상 검증(빈 값 포함) */
    f[k].addEventListener('focus', () => showError(k, false));
    /* 지우기 버튼(Figma 438:27810 typing·Fail의 Icon/cancel): 값 비우고 그 필드에 포커스 유지 */
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'tf-clear';
    clear.tabIndex = -1;
    clear.setAttribute('aria-label', '입력 내용 지우기');
    clear.addEventListener('mousedown', (e) => e.preventDefault());
    clear.addEventListener('click', () => { f[k].value = ''; refresh(); focusQuiet(f[k]); });
    itemEl(k).append(clear);
  });
  $$('input[name="gender"]', cForm).forEach((r) => r.addEventListener('change', () => { refresh(); advance(); }));

  /* 동의: 미동의 상태에서 누르면 약관 → 확인(MO)/다음(PC) 시 체크. 동의된 상태에서 누르면 해제 */
  const setAgree = (on) => { cAgree.setAttribute('aria-pressed', String(on)); refresh(); };
  cAgree.addEventListener('click', () => {
    if (valid.agree()) { setAgree(false); return; }
    setConsultUrl('terms', true);
    termsPushed = true;
    showConsult('terms');
  });
  /* 약관에서 나오기: 열 때 쌓은 기록을 되돌려 뒤로가기 한 번에 팝업이 닫히게 함 */
  function leaveTerms(then) {
    if (termsPushed) { termsPushed = false; afterTerms = then; history.back(); return; }
    setConsultUrl(formState);
    showConsult(formState);
    then();
  }
  const backToAgree = () => focusQuiet(cAgree);
  $('#consultTermsOk').addEventListener('click', () => {
    setAgree(true);
    leaveTerms(() => {
      backToAgree();
      const next = ORDER.find((k) => !valid[k]());
      if (next && next !== 'agree') focusQuiet(focusEl(next));
    });
  });
  $$('[data-terms-close]', cModal).forEach((b) => b.addEventListener('click', () => leaveTerms(backToAgree)));

  cForm.addEventListener('submit', (e) => {
    e.preventDefault();
    refresh();
    if (cSubmit.disabled) return;
    const isCalc = formState === 'calc';
    if (isCalc) $('[data-calc-name]', cResult).textContent = f.name.value.trim();
    emit('consult-submit', {
      purpose: isCalc ? 'calculate' : (formState === 'off' ? 'consult-off-hours' : 'consult'),
      name: f.name.value.trim(),
      birth: digits(f.birth.value),
      phone: digits(f.phone.value),
      gender: $('input[name="gender"]:checked', cForm).value,
      agree: true,
    });
    cForm.reset();
    setAgree(false);
    ['name', 'birth', 'phone'].forEach((k) => showError(k, false));
    setConsultUrl(isCalc ? 'result' : 'done');
    showConsult(isCalc ? 'result' : 'done');
  });

  function setConsultUrl(state, push) {
    const url = new URL(location.href);
    if (state) url.searchParams.set('consult', state); else url.searchParams.delete('consult');
    history[push ? 'pushState' : 'replaceState']({}, '', url);
  }
  const consultFromUrl = () => {
    const v = new URLSearchParams(location.search).get('consult');
    return ['form', 'off', 'calc', 'terms', 'done', 'call', 'result'].includes(v) ? v : null;
  };
  function showConsult(state) {
    const formOpen = ['form', 'off', 'calc', 'terms'].includes(state);
    if (state && cModal.hidden && cDone.hidden && cCall.hidden && cResult.hidden) {
      cPrevOverflow = document.body.style.overflow;
    }
    if (['form', 'off', 'calc'].includes(state)) formState = state;
    cModal.dataset.mode = formState === 'form' ? 'apply' : formState;
    cModal.hidden = !formOpen;
    cCall.hidden = state !== 'call';
    cResult.hidden = state !== 'result';
    if (state === 'result') {
      $('.calc-result-scroll', cResult).scrollTop = 0;
      setChrome(true); /* PC: 결과 화면 위에 사이트 헤더를 펼친 상태로 유지 */
      const x = $('.consult-bar-x', cResult); /* PC는 X가 없어 '확인'에 포커스 */
      (x.offsetParent ? x : $('.consult-submit', cResult)).focus({ preventScroll: true });
    }
    if (state === 'call') $('.consult-x', cCall).focus();
    cTerms.hidden = state !== 'terms';
    cDone.hidden = state !== 'done';
    document.body.style.overflow = state ? 'hidden' : cPrevOverflow;
    if (state === 'terms') { $('.consult-terms-body', cTerms).scrollTop = 0; $('.consult-x', cTerms).focus(); }
    if (state === 'done') $('[data-done-close]', cDone).focus();
    if (!state && cOpener) { cOpener.focus({ preventScroll: true }); cOpener = null; }
    refresh();
  }
  function openConsult(opener, state = 'form') {
    cOpener = opener;
    setConsultUrl(state, true);
    showConsult(state);
    cBody.scrollTop = 0;
    ['name', 'birth', 'phone'].forEach((k) => showError(k, false)); /* 닫을 때 blur로 생긴 오류 표시 초기화 */
    focusQuiet(f.name);
  }
  const closeConsult = () => { setConsultUrl(null); showConsult(null); };
  $$('[data-consult-close]', cModal).forEach((b) => b.addEventListener('click', closeConsult));
  $('[data-done-close]', cDone).addEventListener('click', closeConsult);
  $('[data-call-close]', cCall).addEventListener('click', closeConsult);
  $$('[data-result-close]', cResult).forEach((b) => b.addEventListener('click', closeConsult));
  cCall.addEventListener('mousedown', (e) => { if (e.target === cCall) closeConsult(); });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const st = consultFromUrl();
    if (st === 'terms') leaveTerms(backToAgree);
    else if (st) closeConsult();
  });
  window.addEventListener('popstate', () => {
    const st = consultFromUrl();
    if (st !== 'terms') termsPushed = false;
    showConsult(st);
    if (afterTerms && ['form', 'off', 'calc'].includes(st)) { const fn = afterTerms; afterTerms = null; fn(); }
  });
  showConsult(consultFromUrl());

  /* ---------- 이벤트 배너 상세: ?event=family · 닫기/Esc/딤/뒤로가기 ---------- */
  const EVENTS = { family: $('#eventFamily') };
  let evOpener = null, evPrevOverflow = '';
  const eventFromUrl = () => { const v = new URLSearchParams(location.search).get('event'); return EVENTS[v] ? v : null; };
  function showEvent(key) {
    Object.entries(EVENTS).forEach(([k, el]) => { el.hidden = k !== key; });
    if (key) {
      evPrevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      $('.event-sheet-body', EVENTS[key]).scrollTop = 0;
      $('[data-event-close]', EVENTS[key]).focus();
    } else {
      document.body.style.overflow = evPrevOverflow;
      if (evOpener) { evOpener.focus({ preventScroll: true }); evOpener = null; }
    }
  }
  function setEventUrl(key, push) {
    const url = new URL(location.href);
    if (key) url.searchParams.set('event', key); else url.searchParams.delete('event');
    history[push ? 'pushState' : 'replaceState']({}, '', url);
  }
  const closeEvent = () => { setEventUrl(null); showEvent(null); };
  $$('[data-event-open]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    evOpener = a;
    emit('open-detail', { target: 'event-' + a.dataset.eventOpen });
    setEventUrl(a.dataset.eventOpen, true);
    showEvent(a.dataset.eventOpen);
  }));
  Object.values(EVENTS).forEach((el) => {
    $$('[data-event-close]', el).forEach((b) => b.addEventListener('click', closeEvent));
    el.addEventListener('mousedown', (e) => { if (e.target === el) closeEvent(); });
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && eventFromUrl()) closeEvent(); });
  window.addEventListener('popstate', () => showEvent(eventFromUrl()));
  showEvent(eventFromUrl());

  /* ---------- PC 상담원: 한 번 펼치면 새로고침 전까지 고정 ---------- */
  const advisor = $('.floating-advisor');
  if (advisor) {
    const settle = () => advisor.classList.add('is-settled');
    $('.advisor-bubble-label', advisor)?.addEventListener('animationend', settle, { once: true });
    advisor.addEventListener('pointerenter', settle, { once: true });
    advisor.addEventListener('focusin', settle, { once: true });
  }

  /* ---------- FAQ: 하나만 열림 · ?faq=n ---------- */
  const faqItems = $$('.faq-item');
  function setFaq(index) {
    faqItems.forEach((item, i) => {
      const open = i === index;
      item.classList.toggle('faq-item--open', open);
      $('button', item).setAttribute('aria-expanded', String(open));
      $('.faq-answer', item).hidden = !open;
    });
  }
  const faqFromUrl = () => {
    const v = Number(new URLSearchParams(location.search).get('faq'));
    return v >= 1 && v <= faqItems.length ? v - 1 : null;
  };
  faqItems.forEach((item, i) => {
    $('button', item).addEventListener('click', () => {
      const next = item.classList.contains('faq-item--open') ? null : i;
      const url = new URL(location.href);
      if (next === null) url.searchParams.delete('faq'); else url.searchParams.set('faq', String(next + 1));
      history.replaceState({}, '', url);
      setFaq(next);
    });
  });
  setFaq(faqFromUrl());

  /* ---------- 상세 팝업 ---------- */
  const DETAILS = ['coverage', 'example', 'notice', 'terms'];
  let openModal = null, prevOverflow = '', lastFocus = null;
  function showDetail(key) {
    if (openModal) { openModal.hidden = true; openModal = null; }
    const m = key && document.getElementById('detail-' + key);
    if (!m) { document.body.style.overflow = prevOverflow; if (lastFocus) lastFocus.focus(); return; }
    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    m.hidden = false;
    $('.detail-modal-scroll', m).scrollTop = 0;
    openModal = m;
    $('.detail-modal-header button', m).focus();
  }
  const detailFromUrl = () => {
    const v = new URLSearchParams(location.search).get('detail');
    return DETAILS.includes(v) ? v : null;
  };
  function openDetail(key, opener) {
    lastFocus = opener || null;
    const url = new URL(location.href);
    url.searchParams.set('detail', key);
    history.pushState({}, '', url);
    showDetail(key);
  }
  function closeDetail() {
    const url = new URL(location.href);
    url.searchParams.delete('detail');
    history.replaceState({}, '', url);
    showDetail(null);
  }
  $$('[data-detail]').forEach((b) => b.addEventListener('click', () => openDetail(b.dataset.detail, b)));
  $$('[data-detail-modal]').forEach((m) => {
    m.addEventListener('mousedown', (e) => { if (e.target === m) closeDetail(); });
    $$('[data-close]', m).forEach((b) => b.addEventListener('click', closeDetail));
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openModal) closeDetail(); });
  window.addEventListener('popstate', () => { showDetail(detailFromUrl()); setFaq(faqFromUrl()); });
  showDetail(detailFromUrl());

  /* 보장내용: 하나만 열림 */
  $$('.coverage-detail article').forEach((art, i, all) => {
    $('button', art).addEventListener('click', () => {
      const open = !art.classList.contains('is-open');
      all.forEach((a) => { a.classList.remove('is-open'); $('button', a).setAttribute('aria-expanded', 'false'); $('.coverage-answer', a).hidden = true; });
      if (open) { art.classList.add('is-open'); $('button', art).setAttribute('aria-expanded', 'true'); $('.coverage-answer', art).hidden = false; }
    });
  });

  /* 가입예시: 탭 = 같은 스크롤 안 앵커 이동, 스크롤하면 탭 따라 바뀜 */
  const exTabs = $$('.example-detail .detail-tabs button');
  const exScroll = $('#detail-example .detail-modal-scroll');
  const setExTab = (id) => exTabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.target === id)));
  exTabs.forEach((t) => t.addEventListener('click', () => {
    setExTab(t.dataset.target);
    document.getElementById(t.dataset.target).scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' });
  }));
  exScroll.addEventListener('scroll', () => {
    const top = exScroll.getBoundingClientRect().top;
    const cur = exTabs.map((t) => document.getElementById(t.dataset.target)).filter((s) => s.getBoundingClientRect().top - top <= 90).pop();
    if (cur) setExTab(cur.id);
  }, { passive: true });

  /* 세부 가입 예시: 나이 선택 30 · 40 · 50 */
  $('#detailAge').addEventListener('change', (e) => {
    const age = e.target.value;
    $('#detailAgeLabel').textContent = age;
    $$('.example-detail [data-40]').forEach((td) => { td.textContent = td.dataset[age]; });
  });

  /* 유의사항: 두 탭 */
  const noticeTabs = $$('.notice-detail .detail-tabs button');
  noticeTabs.forEach((t) => t.addEventListener('click', () => {
    noticeTabs.forEach((x) => {
      const on = x === t;
      x.setAttribute('aria-selected', String(on));
      document.getElementById(x.dataset.panel).hidden = !on;
    });
  }));

  /* 약관: 다운로드 안내만 */
  $$('.terms-list button').forEach((b) => b.addEventListener('click', () => {
    $('.terms-status').textContent = `${b.dataset.doc} 다운로드는 실제 문서 시스템 연동 전입니다.`;
  }));

  /* PC 딤 클릭 닫기 (TM-023) — 1024px 이상에서 팝업 바깥 어두운 영역을 누르면 각 팝업의 닫기 버튼과 같게 동작.
     보험료 결과(calcResult)는 PC에서도 전체 화면이라 딤이 없음. 패널 안에서 끌다가 바깥에서 놓은 경우는 무시 */
  const DIM_CLOSE = [
    ['.consult-terms', '[data-terms-close]'], ['.call-popup', '[data-call-close]'],
    ['.event-sheet', '[data-event-close]'], ['.center-popup', '[data-done-close]'],
    ['.detail-modal', '[data-close]'], ['.consult-modal', '[data-consult-close]'],
  ];
  const isPCdim = window.matchMedia('(min-width: 1024px)');
  let downOn = null;
  document.addEventListener('mousedown', (e) => { downOn = e.target; });
  document.addEventListener('click', (e) => {
    if (!isPCdim.matches || e.target !== downOn) return;
    const hit = DIM_CLOSE.find(([root]) => e.target.matches(root));
    if (hit) e.target.querySelector(hit[1])?.click();
  });
})();
