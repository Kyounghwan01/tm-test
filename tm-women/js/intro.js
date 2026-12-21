/* =====================================================================
   진입 인트로 모션 (TM-028) — css/intro.css
   - index.html: A안 고정. intro-test.html(<script data-test>): ?intro=a|b|c 비교 칩·탭 유지
   - products-render.js 다음, reveal.js·img-fade.js 앞에서 실행
   - 히어로 일러스트를 다 받은 뒤(최대 0.8초 대기) 재생 → 빈 그림이 애니메이션되지 않게
   - 뒤로가기(bfcache) 복원 때는 다시 재생 안 함, 동작 줄이기·?motion=reduce 면 head 스크립트가 아예 켜지 않음
   ===================================================================== */
(function () {
  'use strict';
  const root = document.documentElement;
  const q = new URLSearchParams(location.search);
  const TEST = !!(document.currentScript && document.currentScript.hasAttribute('data-test'));
  const variant = TEST && ['a', 'b', 'c'].includes(q.get('intro')) ? q.get('intro') : 'a';

  if (TEST) testUi();
  function testUi() {
  /* 탭 이동해도 시험 페이지·같은 안 유지 */
  const keep = (extra) => { const p = new URLSearchParams(extra); if (variant !== 'a') p.set('intro', variant); const s = p.toString(); return 'intro-test.html' + (s ? '?' + s : ''); };
  document.querySelectorAll('.product-tabs a[data-product]').forEach((a) => {
    if (a.getAttribute('aria-disabled') === 'true') return;
    const key = a.dataset.product;
    a.href = keep(key === 'women' ? '' : 'product=' + key);
  });

  /* 비교 칩 A·B·C·다시 보기 */
  const sw = document.createElement('nav');
  sw.className = 'intro-switch'; sw.setAttribute('aria-label', '인트로 모션 비교(시험)');
  const base = new URLSearchParams(location.search); base.delete('intro');
  ['a', 'b', 'c'].forEach((v) => {
    const p = new URLSearchParams(base); if (v !== 'a') p.set('intro', v);
    const a = document.createElement('a');
    a.href = 'intro-test.html' + (p.toString() ? '?' + p : ''); a.textContent = v.toUpperCase();
    if (v === variant) a.setAttribute('aria-current', 'true');
    sw.append(a);
  });
  const again = document.createElement('button');
  again.type = 'button'; again.textContent = '↻'; again.setAttribute('aria-label', '다시 보기');
  again.addEventListener('click', () => replay());
  sw.append(again);
  document.body.append(sw);
  }

  if (!root.classList.contains('intro-on')) return;   // 동작 줄이기
  root.classList.add('intro-' + variant);

  /* 제목을 줄 단위로 나눔 (<br> 기준), C안은 안쪽 span을 밀어 올림 */
  const wrapLines = () => {
    const h1 = document.getElementById('hero-title');
    if (!h1 || h1.dataset.introSplit) return;
    h1.dataset.introSplit = '1';
    const parts = h1.innerHTML.split(/<br\s*\/?>/i);
    h1.innerHTML = parts.map((html, i) => `<span class="intro-line" style="--i:${i}"><span>${html}</span></span>`).join('');
    const eb = document.querySelector('.hero-eyebrow');
    if (eb && !eb.firstElementChild) eb.innerHTML = `<span>${eb.innerHTML}</span>`;
  };
  wrapLines();

  /* reveal.js가 히어로를 다시 숨기지 않게, img-fade.js가 히어로 그림을 따로 페이드하지 않게 */
  document.querySelectorAll('.hero-copy, .hero-visual, .hero-promotion').forEach((el) => { el.dataset.reveal = 'intro'; el.classList.add('is-in'); });
  const img = document.querySelector('.hero-visual img');
  if (img) { img.dataset.fadeWatched = '1'; img.loading = 'eager'; }

  const play = () => { if (root.classList.contains('intro-play')) return; requestAnimationFrame(() => root.classList.add('intro-play')); };
  const ready = img && img.complete && img.naturalWidth > 0;
  if (!img || ready) play();
  else {
    const go = () => { clearTimeout(t); (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(play); };
    const t = setTimeout(play, 800);
    img.addEventListener('load', go, { once: true });
    img.addEventListener('error', play, { once: true });
  }

  function replay() {
    root.classList.remove('intro-play');
    void root.offsetWidth;   // 애니메이션 다시 시작
    root.classList.add('intro-play');
    scrollTo({ top: 0 });
  }
  addEventListener('pageshow', (e) => { if (e.persisted) root.classList.add('intro-play'); });
})();
