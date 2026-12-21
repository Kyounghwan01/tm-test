/*
 * 발표용 모션 고정 — 휴대폰 화면(프로토타입 복사본)의 <head> 맨 앞에서 실행한다. 원본은 그대로.
 * 회사 PC는 윈도우 '애니메이션 효과'가 꺼져 있는 경우가 많고, 그러면 브라우저가 prefers-reduced-motion: reduce를 알려
 * 부드러운 스크롤·배경 모션·등장 효과가 전부 꺼진다. 발표 장표는 PC 설정과 상관없이 같은 모습이어야 하므로
 * 이 복사본 안에서만 그 신호를 '줄이지 않음'으로 읽게 한다. (CSS 미디어 쿼리는 빌드 때 같은 뜻으로 바꿔 둔다)
 * 줄여서 봐야 할 때: 장표 주소에 ?motion=reduce → 각 화면 주소에도 붙어 오고, 이때는 아무것도 바꾸지 않는다.
 */
(function () {
  if (/(?:^|[?&])motion=reduce(?:&|$)/.test(location.search)) { document.documentElement.classList.add('is-reduced-motion'); return; }
  var mm = window.matchMedia;
  if (!mm) return;
  var REDUCE = /\(\s*prefers-reduced-motion\s*(?::\s*reduce\s*)?\)/gi;
  var NOPREF = /\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/gi;
  window.matchMedia = function (q) {
    var s = String(q);
    if (/prefers-reduced-motion/i.test(s)) s = s.replace(NOPREF, '(min-width: 0px)').replace(REDUCE, '(max-width: 0px)');
    return mm.call(window, s);
  };
})();
