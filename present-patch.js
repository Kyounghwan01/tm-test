/*
 * 6. 스크롤 연동 등장 — 발표 복사본 전용.
 * 기준: 프레임 안 문서의 뷰포트(= 휴대폰·PC 화면). IntersectionObserver root: document.
 * 세로 컨텐츠는 아래 → 위, 가로 스크롤 목록의 항목은 오른쪽 → 왼쪽. 가로 스크롤 컨테이너 자체는 움직이지 않아 스크롤 조작에 영향 없음.
 * 첫 진입 때 이미 보이는 컨텐츠는 처음부터 보이게 두고, 자동 스크롤 뒤에는 화면 안 컨텐츠를 즉시 보이게 보장한다.
 */
(function () {
  var TARGETS = {
    v: [
      // 다이렉트 홈
      '.quickmenu .category', '.quickmenu .shortcut', '.sim-title', '.sim-stage',
      '.section-product .section-title', '.product-list > li', '.section-etc .article > .section-title', '.utility__block',
      // TM몰 여성보험은 11/30 최신본부터 자체 스크롤 등장(js/reveal.js)이 있어 여기서는 다루지 않는다
      // 공통
      '.site-footer',
    ],
    h: ['#productTabs > *', '.article-list > li'],
  };
  if (!('IntersectionObserver' in window)) return;
  if (/\/tm-women\//.test(location.pathname)) return;   // TM: 자체 reveal.js 사용(중복 방지)
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pending = [];

  /* 화면(프레임 뷰포트)과 가로 스크롤 컨테이너 등 잘라내는 조상을 모두 고려해, 1px이라도 실제로 보이는지 */
  function inView(el) {
    var r = el.getBoundingClientRect();
    var top = Math.max(r.top, 0), left = Math.max(r.left, 0), bottom = Math.min(r.bottom, window.innerHeight), right = Math.min(r.right, window.innerWidth);
    for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      var cs = getComputedStyle(p);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      var pr = p.getBoundingClientRect();
      top = Math.max(top, pr.top); left = Math.max(left, pr.left); bottom = Math.min(bottom, pr.bottom); right = Math.min(right, pr.right);
    }
    return right - left > 0 && bottom - top > 0;
  }
  function done(el) {
    el.classList.add('pr-in');
    // 끝나면 클래스를 지워 원래 스타일(호버 전환 등)로 되돌린다
    setTimeout(function () { el.classList.remove('pr-v', 'pr-h', 'pr-in'); el.style.removeProperty('--pr-d'); }, 900);
  }
  var onSeen = function (entries, obs) {
    entries.forEach(function (en) { if (en.isIntersecting) { obs.unobserve(en.target); done(en.target); } });
  };
  // 세로: 12% 보이면 등장 / 가로 항목: 1px이라도 보이면 등장(화면 끝에 살짝 걸친 항목도 비지 않게)
  var io = new IntersectionObserver(onSeen, { root: document, threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  var ioH = new IntersectionObserver(onSeen, { root: document, threshold: 0 });

  function setup() {
    if (reduce) return;
    ['v', 'h'].forEach(function (kind) {
      TARGETS[kind].forEach(function (sel) {
        var list = document.querySelectorAll(sel);
        Array.prototype.forEach.call(list, function (el, i) {
          if (el.closest('.modal, [role="dialog"], template') || inView(el)) return;   // 이미 보이는 컨텐츠는 숨기지 않음
          el.classList.add(kind === 'v' ? 'pr-v' : 'pr-h');
          el.style.setProperty('--pr-d', Math.min(i, 4) * (kind === 'h' ? 70 : 50) + 'ms');
          pending.push(el);
          (kind === 'v' ? io : ioH).observe(el);
        });
      });
    });
  }
  // 자동 스크롤 직후·스크롤 멈춤 뒤 안전장치: 화면 안에 있는데 아직 숨어 있는 컨텐츠를 즉시 보이게
  window.__prReveal = function () {
    pending = pending.filter(function (el) {
      if (!el.classList.contains('pr-v') && !el.classList.contains('pr-h')) return false;
      if (inView(el)) { io.unobserve(el); ioH.unobserve(el); done(el); return false; }
      return true;
    });
  };
  var t = 0;
  window.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(window.__prReveal, 180); }, { passive: true });
  setup();
})();

/* 이미지가 한 번 못 불러와지면 한 번 더 시도하고, 그래도 안 되면 깨진 아이콘·대체 글자 대신 빈 자리로 둔다(크기 유지) */
(function () {
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function fail(img) {
    var src = img.getAttribute('src');
    if (!src || src === BLANK) return;
    if (!img.dataset.prRetry) { img.dataset.prRetry = '1'; setTimeout(function () { img.src = src; }, 300); return; }
    img.dataset.prBroken = src; img.removeAttribute('srcset'); img.src = BLANK;
  }
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') fail(e.target); }, true);
  Array.prototype.forEach.call(document.images, function (img) {
    if (!img.complete || img.naturalWidth || !img.getAttribute('src')) return;
    var t = new Image(); t.onerror = function () { fail(img); }; t.src = img.currentSrc || img.src;
  });
})();
