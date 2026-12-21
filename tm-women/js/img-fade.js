/* =====================================================================
   그림 부드럽게 등장 (HOME-022 / TM-025)
   - 로딩 표시 없이 화면은 바로 보이고, 그림만 다 받아지면 0.3초 동안 서서히 나타남
   - 0.15초 안에 안 뜬 그림(폭 80px 이상 래스터, .svg 아이콘 제외)은 그 자리를 연한 회색으로 잡아 둠
   - 바로 뜨는 그림(캐시 등)은 그대로 — 깜빡임 없음
   - 나중에 들어온 그림(상품 전환·팝업 내용)도 자동 적용, 실패해도 회색 정리
   - 동작 줄이기(prefers-reduced-motion) 또는 ?motion=reduce 면 페이드 없이 바로 표시
   ===================================================================== */
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || new URLSearchParams(location.search).get('motion') === 'reduce';
  const ready = (img) => img.complete && img.naturalWidth > 0;
  const skip = (img) => /\.svg(\?|#|$)/i.test(img.currentSrc || img.src || '') || !!img.closest('header');   // 아이콘·헤더 로고 제외
  function watch(img) {
    if (img.dataset.fadeWatched || skip(img)) return;
    img.dataset.fadeWatched = '1';
    if (ready(img)) return;
    let pending = false;
    const t = setTimeout(() => {
      if (ready(img) || img.getBoundingClientRect().width < 80) return;
      pending = true;
      img.classList.add('img-pending');
    }, 150);
    const end = () => {
      clearTimeout(t);
      img.classList.remove('img-pending');
      if (pending && !reduce && ready(img)) {
        img.classList.add('img-in');
        img.addEventListener('animationend', () => img.classList.remove('img-in'), { once: true });
      }
    };
    img.addEventListener('load', end, { once: true });
    img.addEventListener('error', end, { once: true });
  }
  const scan = (root) => (root.tagName === 'IMG' ? [root] : root.querySelectorAll('img')).forEach(watch);
  scan(document);
  new MutationObserver((list) => list.forEach((m) => {
    m.addedNodes.forEach((n) => { if (n.nodeType === 1) scan(n); });
    if (m.type === 'attributes' && m.target.tagName === 'IMG') { delete m.target.dataset.fadeWatched; watch(m.target); }
  })).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset'] });
})();
