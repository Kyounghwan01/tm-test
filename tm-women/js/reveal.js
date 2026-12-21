/* =====================================================================
   스크롤 등장 모션
   - TM-022(기본형): 페이드 + 24px 상승, 일러스트 0.96→1  → ?motion=classic 으로 비교
   - TM-035(섹션별 연출, 기본값): 섹션마다 등장 방식을 다르게 해 리듬을 줌
       POINT   : 글 묶음이 한 번에 올라오고 → 일러스트가 조용히 페이드(0.98→1) → 토글
       특장점   : 카드가 0.96에서 120ms 간격으로 차례로
       상담배너 : 상담원 사진만 살짝 튀어 오름
       FAQ·꼭 확인해보세요 : 기존처럼 단순하게
   - 화면에 들어올 때 한 번만 재생. 동작 줄이기 또는 ?motion=reduce 이면 아무것도 하지 않음
   - main.js 다음에 실행(상품 전환·펼침 바인딩 이후)
   ===================================================================== */
(function () {
  'use strict';
  const q = new URLSearchParams(location.search).get('motion');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || q === 'reduce';
  if (reduce || !('IntersectionObserver' in window)) return;
  const rich = q !== 'classic';
  const root = document.documentElement;
  if (rich) root.classList.add('motion-rich');

  const els = [];
  const skip = (el) => el.dataset.reveal || el.closest('[hidden], .calc-result, .consult-modal, [data-detail-modal]');
  const mark = (el, kind, step, trigger) => {
    if (!el || skip(el)) return;
    el.dataset.reveal = kind;
    el.style.setProperty('--reveal-step', String(step));
    if (trigger) el._revealTrigger = trigger;
    els.push(el);
  };

  if (rich) {
    document.querySelectorAll('.hero-copy, .hero-visual, .hero-promotion').forEach((el, i) => mark(el, 'text', Math.min(i, 4)));
    /* POINT: 한 카드 안의 요소를 카드 기준으로 함께 재생 */
    document.querySelectorAll('.point').forEach((pt) => {
      /* 2026-12-09 '조금 요란' 피드백 → 글 묶음은 한 번에, 일러스트는 조용히 페이드 */
      mark(pt.querySelector('.point-copy'), 'text', 0, pt);
      mark(pt.querySelector('.point-visual'), 'soft', 1, pt);
      mark(pt.querySelector('.point-coverage'), 'fade', 2, pt);
    });
    const fsec = document.querySelector('.feature-section');
    mark(fsec && fsec.querySelector('h2'), 'text', 0);
    document.querySelectorAll('.feature-card').forEach((c, i) => mark(c, 'card', Math.min(i, 4)));
    mark(document.querySelector('.consult-copy'), 'text', 0);
    mark(document.querySelector('.consult-agent'), 'pop', 2, document.querySelector('.consult-agent') && document.querySelector('.consult-agent').closest('section'));
    const simple = ['.faq-section h2', '.faq-item', '.benefit-card', '.check-section h2', '.check-section [data-detail]'];
    simple.forEach((sel) => document.querySelectorAll(sel).forEach((el) => {
      const sibs = Array.from(el.parentElement.children).filter((c) => c.matches(sel));
      mark(el, 'fade', Math.min(sibs.indexOf(el), 4));
    }));
  } else {
    const GROUPS = [
      ['.hero-copy, .hero-visual, .hero-promotion', 'text'],
      ['.point-copy', 'text'], ['.point-visual', 'art'],
      ['.feature-section h2', 'text'], ['.feature-card', 'text'],
      ['.consult-copy', 'text'], ['.consult-agent', 'art'],
      ['.faq-section h2', 'text'], ['.faq-item', 'text'],
      ['.benefit-card', 'text'],
      ['.check-section h2', 'text'], ['.check-section [data-detail]', 'text'],
    ];
    GROUPS.forEach(([sel, kind]) => {
      document.querySelectorAll(sel).forEach((el) => {
        const sibs = Array.from(el.parentElement.children).filter((c) => c.matches(sel));
        mark(el, kind, Math.min(sibs.indexOf(el), 4), kind === 'art' ? el.closest('section') : null);
      });
    });
  }
  root.classList.add('reveal-ready');

  /* 트리거: 지정한 묶음(POINT 카드·섹션) 또는 요소 자신.
     지연 로딩 일러스트가 아직 0px이어도 놓치지 않도록 이미지는 묶음 기준 (2026-11-27 상담원 사진 미노출 제보) */
  const show = (el) => el.classList.add('is-in');
  const triggerOf = (el) => el._revealTrigger || el;
  const byTrigger = new Map();
  els.forEach((el) => {
    const t = triggerOf(el);
    if (!byTrigger.has(t)) byTrigger.set(t, []);
    byTrigger.get(t).push(el);
    if (el.tagName === 'IMG') el.loading = 'eager';
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      (byTrigger.get(e.target) || []).forEach(show);
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });
  byTrigger.forEach((_, t) => io.observe(t));

  /* 안전장치: 이미 지나친 위치의 요소는 스크롤 점프·뒤로가기 복원 때도 바로 보이게 */
  const sweep = () => els.forEach((el) => { if (!el.classList.contains('is-in') && triggerOf(el).getBoundingClientRect().top < innerHeight) show(el); });
  addEventListener('load', () => setTimeout(sweep, 400), { once: true });
  addEventListener('scroll', () => { clearTimeout(sweep.t); sweep.t = setTimeout(sweep, 250); }, { passive: true });
})();
