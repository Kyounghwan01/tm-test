/*
 * 발표용 브리지 — 프로토타입 원본은 수정하지 않고, 발표 빌드의 복사본에만 덧붙인다.
 * 부모(발표 화면) → 프레임: scroll · tap · waitFor · has · visible
 * 프레임 → 부모: ready(페이지 로드) · nav(TM몰 여성보험으로 가는 클릭을 가로채 전환 연출을 요청)
 * 외부 전송 없음. 같은 창의 부모에게만 응답한다.
 */
(function () {
  if (window.parent === window) return;

  // 발표 화면이 프레임을 다시 띄울 때 진행 중이던 페이지 전환이 취소되며 나는 경고는 무시
  window.addEventListener('unhandledrejection', function (e) {
    if (/Transition was aborted|ViewTransition/i.test(String(e.reason && (e.reason.message || e.reason)))) e.preventDefault();
  });

  var style = document.createElement('style');
  // 누르는 위치 표시(무채색 원). 강조용 테두리·선은 쓰지 않는다.
  style.textContent =
    '.__pb-tap{position:absolute;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:rgba(0,0,0,.16);pointer-events:none;z-index:2147483647;animation:__pbtap .5s ease-out forwards}' +
    '@keyframes __pbtap{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}' +
    'html.__pb-lock,html.__pb-lock body{scroll-behavior:auto!important}' +
    // 12/01 휴대폰 화면 안 오른쪽 스크롤 막대 숨김(실제 휴대폰처럼) — 그 폭만큼 화면이 넓어진다. 휠·드래그 스크롤은 그대로. PC 화면(1024 이상)은 막대 유지
    'html.__pb-nosb,html.__pb-nosb *{scrollbar-width:none!important}' +
    'html.__pb-nosb::-webkit-scrollbar,html.__pb-nosb ::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}';
  (document.head || document.documentElement).appendChild(style);
  var nosb = function () { document.documentElement.classList.toggle('__pb-nosb', window.innerWidth < 1024); };
  nosb();
  window.addEventListener('resize', nosb);

  var q = function (s) { return s ? document.querySelector(s) : null; };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  // 모션 줄이기: 장표 주소 ?motion=reduce일 때만(present-motion.js가 html.is-reduced-motion 부여). PC 설정은 present-motion.js가 무시
  var reduce = function () { return document.documentElement.classList.contains('is-reduced-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var post = function (m) { m.__pb = 1; window.parent.postMessage(m, '*'); };

  function docTop(el) { return el.getBoundingClientRect().top + window.scrollY; }
  /** 화면 위쪽에 고정된 막대(헤더·카테고리 탭)의 아래 끝 — 섹션을 이 바로 아래에 맞춘다 */
  function topBarsBottom() {
    var bottom = 0, vw = window.innerWidth;
    var els = document.querySelectorAll('header, nav, [class*="header"], [class*="sticky"], [class*="tabs"]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      var r = el.getBoundingClientRect();
      if (r.top > 1 || r.bottom <= 0 || r.width < vw * 0.5 || r.height > window.innerHeight * 0.4) continue;
      bottom = Math.max(bottom, r.bottom);
    }
    return Math.round(bottom);
  }
  // 발표자가 직접 스크롤하면(휠·터치·스크롤바) 진행 중인 자동 스크롤을 멈춘다
  var userScroll = 0;
  ['wheel', 'touchstart', 'mousedown'].forEach(function (t) { window.addEventListener(t, function () { userScroll++; }, { passive: true }); });
  var gen = 0;   // 새 스크롤 명령이 오면 진행 중이던 자동 스크롤은 멈춘다
  /** y가 'max'면 매 프레임 문서 끝을 다시 잰다(이미지가 늦게 들어와 길이가 바뀌어도 끝까지 내려가도록).
   *  y가 함수면 매 프레임 목표를 다시 계산한다(스크롤하는 동안 헤더·탭 바가 고정되며 문서 위치가 바뀌는 페이지용).
   *  ms가 'auto'면 거리에 맞춰 0.7~1.4초 */
  function smoothScroll(y, ms) {
    var html = document.documentElement;
    var raw = function () { return typeof y === 'function' ? y() : y; };
    var target = function () { var max = html.scrollHeight - window.innerHeight; var v = raw(); return Math.max(0, Math.min(Math.round(v === 'max' ? max : v), max)); };
    if (ms === 'auto') ms = Math.round(Math.min(1400, Math.max(700, 500 + Math.abs(target() - window.scrollY) * 0.18)));
    var from = window.scrollY, t0 = performance.now(), my = ++gen, mark = userScroll;
    html.classList.add('__pb-lock');
    if (!ms || reduce() || Math.abs(target() - from) < 2) { window.scrollTo(0, target()); html.classList.remove('__pb-lock'); return Promise.resolve(); }
    return new Promise(function (res) {
      (function step(now) {
        if (userScroll !== mark || gen !== my) { html.classList.remove('__pb-lock'); return res(); }
        var p = Math.min(1, (now - t0) / ms), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        window.scrollTo(0, from + (target() - from) * e);
        if (p < 1) requestAnimationFrame(step); else { html.classList.remove('__pb-lock'); res(); }
      })(t0);
    });
  }
  /*
   * 섹션 맞춤 스크롤: 1차로 현재 헤더 높이만큼 띄워 내린 뒤, 헤더가 접히는 페이지(TM)는 접힌 높이를 다시 재서
   * 아래쪽으로만 보정한다(위로 10px 이상 되돌리면 TM 헤더가 다시 펼쳐지므로).
   */
  function scrollUnderHeader(el, ms) {
    return smoothScroll(docTop(el) - topBarsBottom(), ms)
      .then(function () { return wait(320); })
      .then(function () {
        var delta = Math.round(el.getBoundingClientRect().top - topBarsBottom());
        return Math.abs(delta) >= 1 ? smoothScroll(window.scrollY + delta, Math.min(400, Math.abs(delta) * 6)) : null;
      })
      .then(function () { reveal(); });
  }
  function reveal() { if (window.__prReveal) window.__prReveal(); }

  function waitFor(sel, ms) {
    var t0 = Date.now();
    return new Promise(function (res) {
      (function poll() { var el = q(sel); if (el && el.getBoundingClientRect().height > 0) return res(true); if (Date.now() - t0 > (ms || 6000)) return res(false); setTimeout(poll, 80); })();
    });
  }
  /** 고정 막대 높이 합(최종 상태 기준) — AS-IS처럼 스크롤 도중 헤더·상품 탭 바가 고정되는 페이지에서 쓴다 */
  function barsHeight(list) {
    var h = 0;
    (list || []).forEach(function (s) { var el = q(s); if (el) h += el.getBoundingClientRect().height; });
    return h;
  }
  var H = {
    // 12/03 발표: 정해 둔 위치까지 한 번에 부드럽게(머리글 접힘 등으로 목표가 흔들리지 않게 시작 때 한 번만 잼)
    glide: function (m) {
      var el = null;
      if (m.text) { var ls = document.querySelectorAll(m.tag || '*'); for (var z = 0; z < ls.length; z++) if (ls[z].textContent.indexOf(m.text) >= 0) { el = ls[z]; break; } if (el && m.up) el = el.closest(m.up) || el; }
      else el = document.querySelector(m.sel);
      if (!el) return Promise.resolve(false);
      var html = document.documentElement, cs = getComputedStyle(el), p0 = el.style.position, t0s = el.style.top;
      if (cs.position === 'sticky' || cs.position === 'fixed') { el.style.position = 'relative'; el.style.top = '0'; }
      var top = el.getBoundingClientRect().top + window.scrollY;
      el.style.position = p0; el.style.top = t0s;
      var hd = m.under ? document.querySelector(m.under) : null;
      var hh = m.headerH != null ? m.headerH : (hd ? hd.getBoundingClientRect().height : 0);
      var to = Math.max(0, Math.round(top - hh - (m.gap || 0))), from = window.scrollY, ms = m.ms || 1200;
      var my = ++gen, sb = html.style.scrollBehavior; html.style.scrollBehavior = 'auto';
      var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
      return new Promise(function (res) {
        var s = performance.now();
        (function step(n) {
          if (my !== gen) { html.style.scrollBehavior = sb; return res(true); }
          var k = Math.min(1, (n - s) / ms);
          window.scrollTo(0, from + (to - from) * ease(k));
          if (k < 1) requestAnimationFrame(step); else { html.style.scrollBehavior = sb; if (window.__prReveal) window.__prReveal(); res(true); }
        })(s);
      });
    },
    // 12/03 발표: 같은 내용 타이틀에 주황 네모 선 한 바퀴(off면 지움)
    ring: function (m) {
      var old = document.querySelectorAll('.__deck-ring'); for (var i = 0; i < old.length; i++) old[i].remove();
      if (m.off) return true;
      var list = document.querySelectorAll(m.tag), el = null;
      for (var j = 0; j < list.length; j++) if (list[j].textContent.indexOf(m.text) >= 0) { el = list[j]; break; }
      if (!el) return false;
      var up = m.up ? el.closest(m.up) : null, r;
      if (up) { r = up.getBoundingClientRect(); var tf = m.topFrom ? up.querySelector(m.topFrom) : null; if (tf) { var tt = tf.getBoundingClientRect().top; r = { left: r.left, right: r.right, top: tt, height: r.bottom - tt, width: r.width }; } } else { var rg = document.createRange(); rg.selectNodeContents(el); r = rg.getBoundingClientRect(); }
      var p = up ? 8 : 12, vw = window.innerWidth;
      var L = Math.max(6, r.left - p), R = Math.min(vw - 6, r.right + p);
      var x = Math.round(L + window.scrollX), y = Math.round(r.top + window.scrollY - p), W = Math.round(R - L), Hh = Math.round(r.height + 2 * p);
      var b = document.createElement('div'); b.className = '__deck-ring';
      b.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + W + 'px;height:' + Hh + 'px;pointer-events:none;z-index:50;margin:0;padding:0';
      b.innerHTML = '<svg width="' + W + '" height="' + Hh + '" style="overflow:visible;display:block"><rect x=".75" y=".75" width="' + (W - 1.5) + '" height="' + (Hh - 1.5) + '" pathLength="100" fill="none" stroke="#FF6200" stroke-width="1.5" stroke-linecap="square" stroke-dasharray="100" stroke-dashoffset="100" style="transition:stroke-dashoffset 1.2s cubic-bezier(.45,0,.2,1)"/></svg>';
      document.documentElement.appendChild(b);
      var rc = b.querySelector('rect'); rc.getBoundingClientRect();
      requestAnimationFrame(function () { requestAnimationFrame(function () { rc.style.strokeDashoffset = '0'; }); });
      // 발표자가 화면을 스크롤하면 강조선은 사라짐
      var sy = window.scrollY, gone = function () { if (Math.abs(window.scrollY - sy) < 8) return; window.removeEventListener('scroll', gone); b.style.transition = 'opacity .25s ease'; b.style.opacity = '0'; setTimeout(function () { b.remove(); }, 260); };
      setTimeout(function () { sy = window.scrollY; window.addEventListener('scroll', gone, { passive: true }); }, 200);
      return true;
    },
    scroll: function (m) {
      // 막대 고정 순간(12/02, 개선 방안 AS-IS 2번): 막대(stick)의 원래 자리 윗선이 헤더(under) 바로 아래에 닿아 고정되기 시작하는 위치로 바로 이동.
      // 헤더·막대가 고정되면 문서 위치가 바뀌므로 사본 스크립트를 바로 적용시키며(scroll 이벤트) 자리가 멈출 때까지 다시 잰다
      if (m.stick) {
        var bar = q(m.stick), hd = q(m.under);
        if (bar && hd) {
          var html = document.documentElement;
          var natTop = function () {
            var p = bar.style.position, t = bar.style.top;
            bar.style.position = 'relative'; bar.style.top = '0';
            var y = bar.getBoundingClientRect().top + window.scrollY;
            bar.style.position = p; bar.style.top = t;
            return y;
          };
          ++gen; html.classList.add('__pb-lock');
          for (var k = 0; k < 4; k++) {
            var y = Math.ceil(natTop() - hd.getBoundingClientRect().height) + 1;
            if (Math.abs(y - window.scrollY) < 1) break;
            window.scrollTo(0, y);
            window.dispatchEvent(new Event('scroll'));
          }
          html.classList.remove('__pb-lock');
          return Promise.resolve(true).then(reveal);
        }
      }
      var el = q(m.sel);
      var ms = m.auto ? 'auto' : (m.ms || 0);
      if (el && m.underHeader) return scrollUnderHeader(el, ms);
      if (el && m.bars) {
        // 목표 = 요소 윗선이 (고정 막대들 아래 + gap)에 오는 위치. 매 프레임 다시 재고, 끝나면 1px 단위로 맞춘다
        var tgt = function () { return docTop(el) - barsHeight(m.bars) - (m.gap || 0); };
        return smoothScroll(tgt, ms).then(function () { return wait(120); }).then(function () {
          var d = Math.round(docTop(el) - barsHeight(m.bars) - (m.gap || 0) - window.scrollY);
          if (Math.abs(d) >= 1) window.scrollTo(0, window.scrollY + d);
        }).then(reveal);
      }
      var y = m.y;
      if (el) y = docTop(el) - (m.offset || 0);
      return smoothScroll(y === 'max' ? 'max' : (y || 0), ms).then(reveal);
    },
    /** 요소가 지금 화면 안에 보이는지 */
    visible: function (m) {
      var el = q(m.sel); if (!el) return Promise.resolve(false);
      var r = el.getBoundingClientRect();
      return Promise.resolve(r.height > 0 && r.bottom > 40 && r.top < window.innerHeight - 40);
    },
    tap: function (m) {
      var el = q(m.sel); if (!el) return Promise.resolve(false);
      var r = el.getBoundingClientRect();
      var dot = document.createElement('div'); dot.className = '__pb-tap';
      dot.style.top = (r.top + window.scrollY + r.height / 2) + 'px'; dot.style.left = (r.left + window.scrollX + r.width / 2) + 'px';
      document.body.appendChild(dot);
      return wait(300).then(function () { el.click(); setTimeout(function () { dot.remove(); }, 400); return true; });
    },
    waitFor: function (m) { return waitFor(m.sel, m.ms); },
    has: function (m) { return Promise.resolve(!!q(m.sel)); },
    /** TM몰 진입 인트로(TM-028): 숨은 채 미리 불러 두는 동안 끝나 버리므로, 전환 화면 동안 되감고(reset) TM이 나타나는 순간 재생(play) */
    intro: function (m) {
      var r = document.documentElement;
      if (!r.classList.contains('intro-on')) return Promise.resolve(true);
      r.classList.remove('intro-play');
      if (m.play) { void r.offsetWidth; r.classList.add('intro-play'); }
      return Promise.resolve(true);
    },
  };
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.__pb !== 1 || !H[m.cmd] || e.source !== window.parent) return;
    Promise.resolve(H[m.cmd](m)).then(function (v) { post({ id: m.id, ok: v !== false }); });
  });

  /*
   * TM몰 여성보험(4/4)으로 가는 이동을 가로채 부모에게 알린다 → 부모가 '전화 가입 이동' 전환 연출(최소 3초) 후 4/4로 넘긴다.
   * ① '보험료 계산하기' 팝업: '한화 시그니처 여성 건강보험4.0'(전화 가입, 상품번호 16)만 반응해 바로 이동, 나머지 상품은 아무 반응 없음
   * ② tm-women 링크(AI 추천 '여성보험' 카드, 퀵메뉴 '여성' → 가입 방법 → 전화 상담 링크, 상품 목록의 16번 카드)
   * ③ 가입 방법 팝업의 '전화 상담으로 가입하기' 버튼 중 여성 상품
   * ④ 그 밖의 외부(http) 링크는 실사이트로 열리지 않게 막는다
   * ⑤ 아티클 카드(a[data-guide]) → 새 탭(보험가이드) 열기 요청
   * ⑥ TM몰 여성보험 로고 → 다이렉트 홈으로(발표 화면이 처리)
   */
  var WOMEN = /여성보험$|시그니처여성건강보험/;
  var toTM = function (via) { post({ type: 'nav', to: 'tm-women', from: location.pathname, via: via }); };
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var calc = t.closest('#modalCalc .product-card, #calcList .product-card');
    if (calc) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (calc.getAttribute('data-product-no') === '16') toTM('calc');
      return;
    }
    // ⑤ 아티클 카드(보험가이드) → 발표 화면이 휴대폰 안에 새 탭을 띄운다(실제 새 창·실사이트로 열리지 않음)
    var guide = t.closest('a[data-guide]');
    if (guide) { e.preventDefault(); e.stopImmediatePropagation(); post({ type: 'nav', to: 'guide', slug: guide.getAttribute('data-guide'), url: guide.getAttribute('data-url') || '' }); return; }
    // ⑥ TM몰 여성보험 로고(다이렉트 홈으로) → 발표 화면이 TO-BE를 홈 맨 위로 되돌린다
    var homeLink = t.closest('a[href^="../index.html"]');
    if (homeLink && /\/tm-women\//.test(location.pathname)) { e.preventDefault(); post({ type: 'nav', to: 'home' }); return; }
    var a = t.closest('a[href*="tm-women"]');
    if (a) { e.preventDefault(); toTM('link'); return; }
    var b = t.closest('button.join-item[data-action="join-phone"]');
    if (b && WOMEN.test(String(b.dataset.product || '').replace(/\s+/g, ''))) { e.preventDefault(); e.stopImmediatePropagation(); toTM('join-phone'); return; }
    // ⑦ TM 모바일 상담 시간 안 '전화' 버튼: 실제 휴대폰에선 바로 전화(tel:)지만, 발표 PC에선 전화 앱 선택 창이 뜨므로 막고 안내만
    var phone = t.closest('[data-channel="phone"]');
    if (phone && /\/tm-women\//.test(location.pathname) && window.innerWidth < 1024 && document.documentElement.getAttribute('data-hours') === 'in') {
      e.preventDefault(); e.stopImmediatePropagation();
      document.dispatchEvent(new CustomEvent('dm:action', { detail: { action: 'join-phone', channel: 'phone', hours: 'in', number: '02-368-7653', target: 'tel' } }));
      var toast = document.getElementById('pilotToast');
      if (toast) {
        toast.textContent = '휴대폰에서는 바로 전화 연결돼요 (02-368-7653)';
        toast.classList.add('toast--visible');
        clearTimeout(toast.__pbT); toast.__pbT = setTimeout(function () { toast.classList.remove('toast--visible'); }, 3600);
      }
      return;
    }
    var ext = t.closest('a[href^="http"], a[target="_blank"]');
    if (ext) e.preventDefault();
  }, true);

  // 발표자가 프로토타입 안을 클릭한 뒤에도 ←/→로 장표를 넘길 수 있게 키를 부모에게 넘긴다(입력 중일 때는 제외)
  document.addEventListener('keydown', function (e) {
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable) || e.metaKey || e.ctrlKey || e.altKey) return;
    // 보험가이드 새 탭 화면에서 Esc → 발표 화면이 새 탭을 닫는다
    if (e.key === 'Escape' && document.body && document.body.hasAttribute('data-guide')) { post({ type: 'key', key: 'Escape' }); return; }
    if (['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp'].indexOf(e.key) < 0) return;
    e.preventDefault();
    post({ type: 'key', key: e.key });
  });

  // 문서 구조가 준비되면 바로 알린다(외부 이미지가 많은 AS-IS 저장본은 모든 이미지를 기다리면 수 초 늦어짐)
  function ready() { post({ type: 'ready', path: location.pathname }); }
  if (document.readyState !== 'loading') ready(); else document.addEventListener('DOMContentLoaded', ready);
})();
