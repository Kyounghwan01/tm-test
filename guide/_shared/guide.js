/* 보험가이드 오프라인 화면: 스크롤하면 헤더 축소(실사이트와 같음), 플로팅 TOP 버튼 → 맨 위로. 외부 전송 없음 */
(function () {
  var root = document.documentElement;
  var sync = function () { root.classList.toggle('is-scrolled', window.scrollY > 1); };
  window.addEventListener('scroll', sync, { passive: true });
  sync();
  var top = document.querySelector('.g-floating__top');
  if (top) top.addEventListener('click', function () {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });
})();
