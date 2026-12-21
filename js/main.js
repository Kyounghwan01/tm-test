/* =====================================================================
   한화손해보험 다이렉트몰 홈 — 화면 동작
   - 메인 배너 (자동 5초 · 디졸브 · 일시정지/재생 · Mobile 스와이프 / PC 화살표)
   - AI 컨설팅 시뮬레이터 (Figma '시뮬레이터 섹션 모션 가이드' 01~08 코드 기준)
   - 상품 탭 필터
   - 최근 본 상품 (Mobile 재방문 배너 / PC 우측 패널 항목)
   - 우측 고정 패널 접기/펼치기
   - 모달: 상품 선택 · 상담하기(상담 시간 내/외) · 보험료 계산해보기 · 상담 신청 완료(PC 팝업 / Mobile 토스트)
   - 상담 신청 입력 필드 (포커스·유효성 검사 · 300ms ease-out)
   - 시뮬레이터 배경 모션 (Mobile 캔버스 크기 맞춤 · 화면 밖 일시정지)
   - 연결 지점: [data-action] 클릭 시 'dm:action' 이벤트 발생 (개발 연동용)
   ===================================================================== */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const isPC = () => window.matchMedia('(min-width: 1024px)').matches;
  /* 동작 줄이기: OS 설정 또는 ?motion=reduce (재현용 · HOME-017) */
  const forceReduce = new URLSearchParams(location.search).get('motion') === 'reduce';
  const reduce = () => forceReduce || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce()) document.documentElement.classList.add('is-reduced-motion');
  const behavior = () => (reduce() ? 'auto' : 'smooth');
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce() ? 0 : ms));
  const ICON = (name) => 'assets/icons/' + name + '.svg';

  /* ---------- 헤더 높이 동기화 (상단 고정 헤더 · 시뮬레이터 스크롤 기준) ---------- */
  const header = document.querySelector('.site-header');
  const syncHeader = () => document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  syncHeader();
  if ('ResizeObserver' in window) new ResizeObserver(syncHeader).observe(header);

  /* ---------- 연결 지점: 모달 호출 · 페이지 이동 ---------- */
  // 예) 상담 신청 모달, 보험료 계산 모달, 상품 선택 모달 등은 별도 화면 — 개발 연동 시 이 이벤트를 받아 처리
  const ACTIONS = {};   // 화면 안에서 처리하는 동작 (모달 열기 등) — 아래 '모달' 영역에서 등록
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const detail = Object.assign({}, el.dataset);
    if (ACTIONS[detail.action]) ACTIONS[detail.action](el, detail);
    document.dispatchEvent(new CustomEvent('dm:action', { detail }));
  });

  /* =====================================================================
     메인 배너
     ===================================================================== */
  (function banner() {
    const root = $('mainBanner');
    if (!root) return;
    const slides = Array.from(root.querySelectorAll('.main-banner__slide'));
    const count = root.querySelector('.main-banner__count');
    const toggle = root.querySelector('.main-banner__toggle');
    const toggleUse = toggle.querySelector('use');
    const INTERVAL = 5000;   // 자동: 5초마다 다음 배너
    const FADE = 200;        // 텍스트·이미지: 0.2초 사라짐 → 0.2초 나타남
    let index = 0, playing = true, timer = null, busy = false;

    const setCount = (i) => { count.textContent = (i + 1) + ' / ' + slides.length; };
    const schedule = () => {
      clearTimeout(timer);
      if (playing) timer = setTimeout(() => go(index + 1), INTERVAL);
    };

    async function go(next) {
      if (busy) return;
      next = (next + slides.length) % slides.length;
      if (next === index) return;
      busy = true;
      clearTimeout(timer);
      const cur = slides[index], nxt = slides[next];
      root.style.backgroundColor = nxt.dataset.bg;          // 배경색: 0.4초 동안 다음 색으로
      cur.classList.add('is-fading');
      count.classList.add('is-fading');
      await wait(FADE);
      cur.classList.remove('is-active', 'is-fading');
      nxt.classList.add('is-fading', 'is-active');
      setCount(next);                                         // 인디케이터 숫자: 사라졌다 나타나는 사이에 교체
      void nxt.offsetWidth;
      nxt.classList.remove('is-fading');
      count.classList.remove('is-fading');
      await wait(FADE);
      index = next;
      busy = false;
      schedule();                                             // 수동 전환 시에도 5초 카운트 다시 시작
    }

    toggle.addEventListener('click', () => {
      playing = !playing;
      toggleUse.setAttribute('href', playing ? '#i-stop' : '#i-play');
      toggle.setAttribute('aria-label', playing ? '자동 넘김 정지' : '자동 넘김 재생');
      schedule();
    });
    root.querySelector('.main-banner__nav--prev').addEventListener('click', () => go(index - 1));
    root.querySelector('.main-banner__nav--next').addEventListener('click', () => go(index + 1));

    // Mobile: 좌우 스와이프로 이전/다음
    let sx = 0, sy = 0, tracking = false, swiped = false;
    root.addEventListener('pointerdown', (e) => {
      if (isPC()) return;
      tracking = true; swiped = false; sx = e.clientX; sy = e.clientY;
    });
    root.addEventListener('pointerup', (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) { swiped = true; go(dx < 0 ? index + 1 : index - 1); }
    });
    root.addEventListener('pointercancel', () => { tracking = false; });
    root.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); swiped = false; } }, true);

    root.style.backgroundColor = slides[0].dataset.bg;
    setCount(0);
    schedule();
  })();

  /* =====================================================================
     상품 탭
     ===================================================================== */
  // TM 상품 페이지 연결 — 같은 사이트 안 tm-women/ 폴더, 일반 <a href> 이동(뒤로가기로 홈 복귀)
  // 도착 주소는 TM 페이지 랜딩 주소 표 기준 (HANDOFF.md)
  const TM_PAGE = 'tm-women/index.html';
  const TM_LINKS = {
    product: { 16: TM_PAGE },                        // 한화 시그니처 여성 건강보험4.0 (전화 가입) — 모든 상품 · 상품 선택 팝업 공통
  };

  // channel: CM = 인터넷 가입, TM = 전화 가입
  const PRODUCTS = {
    1:  ['한화손보 캐롯 자동차보험', '자사 오프라인 대비 22.3% 저렴!', 'CM', 'carOR'],
    2:  ['한화손보 캐롯 운전자보험', '운전자를 지켜 주는 필수보험!', 'CM', 'driver'],
    3:  ['한화손보 캐롯 퍼아워 자동차보험', '필요한 순간, 원하는 시간만큼!', 'CM', 'carClock'],
    4:  ['한화 다이렉트 자동차보험', '전문상담원의 정확한 담보설계 제공!', 'TM', 'carOR'],
    5:  ['한화 다이렉트 시그니처 여성 건강보험4.0', '임신/출산 부터 여성 관련 질환까지 폭넓은 보장', 'CM', 'woman'],
    6:  ['한화 다이렉트 시그니처 여성 건강보험4.0(임신출산)', '임신 및 출산 관련 신규보장 확대', 'CM', 'maternity'],
    7:  ['한화 다이렉트 내가고른 암보험', '암 질병에 대한 든든한 보험!', 'CM', 'cancer'],
    8:  ['한화 다이렉트 치아안심보험', '부담되는 치과치료비, 치아보험으로 대비!', 'CM', 'teeth'],
    9:  ['한화 다이렉트 실손의료보험(계약전환용)', '다이렉트로 실손 전환하기', 'CM', 'pill'],
    10: ['한화 다이렉트 119주택화재보험', '혹시 모를 화재 손해 대비!', 'CM', 'home'],
    11: ['한화 다이렉트 119주택화재보험(사이버안심)', '상처받은 마음에 보상을 더하다!', 'CM', 'home'],
    12: ['한화 다이렉트 홀인원보험', '원데이보다 저렴한 골프 보험!', 'CM', 'golf'],
    13: ['한화손보 캐롯 해외여행보험', '출국 당일에도 가입 가능한 해외여행보험', 'CM', 'luggage'],
    14: ['한화 다이렉트 자동차보험(법인용)', '주행거리에 따라 최대 29.7% 환급', 'TM', 'carGR'],
    15: ['한화 운전자상해보험', '운전자에게 힘이 되는 3대 비용 특약 대비', 'TM', 'driver'],
    16: ['한화 시그니처 여성 건강보험4.0', '여성을 위한 보장! 여성 맞춤 건강보험 찾는다면?', 'TM', 'woman'],
    17: ['한화 더건강한 한아름종합보험', '부담되는 수술비, 입원비 한번에 준비하세요!(특약)', 'TM', 'total-medi'],
    18: ['한화 더건강한 0540 종합보험', '05세~40세까지 가입가능한 청년 맞춤 종합보험', 'TM', 'building'],
    19: ['한화 100세 암치료보장보험', '암 치료비 부담에 준비하는 특약 찾으세요?', 'TM', 'cancer'],
    20: ['한화 3N5 더간편건강보험', '고령자도! 병력이 있어도 든든한! 유병자보험', 'TM', 'mask'],
    21: ['한화 더 경증 간편건강보험Ⅱ', '걱정되는 노후, 간병비가 부담스럽다면?', 'TM', 'giving'],
    22: ['한화 건강쑥쑥 어린이보험', '우리 아이 응급상황에 대한 대비 하셨나요?', 'TM', 'baby'],
    23: ['한화 성공하는Owner 재산종합보험', '다중이용업소 배상책임 보장!', 'TM', 'multi-use-facility'],
    24: ['한화 다이렉트 355간편건강보험 무배당', '내 상황에 맞춰 맞춤 보장 설계', 'TM', 'mask'],
  };
  // 카테고리별 상품 (Figma '카테고리별 팝업') — 상품 2개 이상인 카테고리만 상품 선택 팝업을 띄움
  // 항목: 상품 번호 또는 [번호, 팝업 전용 상품명, 팝업 전용 설명] (팝업 시안 문구가 상품 목록과 다른 경우)
  const CATEGORY = {
    '자동차보험': { icon: 'carOR', items: [1, 4, 3, 14] },
    '운전자보험': { icon: 'driver', items: [2, 15] },
    '여성보험':   { icon: 'woman', items: [5, 6, 16] },
    '유병자보험': { icon: 'mask', items: [24, [20, '한화 3N5 더간편건강보험 (세만기형)(무)2604', '병력이 있어도 간편심사로 가입!']] },
    '암보험':     { icon: 'cancer', items: [7, 19] },
    '종합보험':   { icon: 'total-medi', items: [9, [17, null, '부담되는 수술비, 입원비 한 번에 준비하세요!(특약)'], 18] },
  };
  // 탭별 노출 상품 · 순서 (Figma 탭별 시안 기준)
  const TABS = {
    recommend: [1, 2, 17, 20],
    car:       [1, 2, 3, 4, 14, 15],
    health:    [7, 8, 9, 16, 17, 18, 19, 21],
    senior:    [8, 20, 21],
    women:     [5, 6, 16, 18, 22],
    life:      [3, 10, 11, 12, 13, 23],
  };
  const CHANNEL = {
    CM: { label: '인터넷 가입', icon: 'lightning' },
    TM: { label: '전화 가입', icon: 'counsel' },
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 상품 카드 목록 + 탭 (모든 상품 · 보험료 계산해보기 공통 구조)
  function productTabs(tablist, list, panel, action, links) {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));

    function render(key) {
      list.innerHTML = TABS[key].map((no) => {
        const [name, desc, ch, icon] = PRODUCTS[no];
        const c = CHANNEL[ch];
        const href = links && links[no];
        const open = href
          ? '<a class="product-card" href="' + href + '" data-action="select-product" data-target="tm-women" data-product-no="' + no + '">'
          : '<button type="button" class="product-card" data-action="' + action + '" data-product-no="' + no + '">';
        return '<li>' + open +
          '<span class="product-card__info"><span class="product-card__text">' +
          '<span class="product-card__name">' + esc(name) + '</span>' +
          '<span class="product-card__desc">' + esc(desc) + '</span></span>' +
          '<span class="badge"><img src="' + ICON(c.icon) + '" alt="">' + c.label + '</span></span>' +
          '<img class="product-card__icon" src="' + ICON(icon) + '" alt="">' +
          (href ? '</a>' : '</button>') + '</li>';
      }).join('');
    }
    function select(tab, focus, instant) {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      panel.setAttribute('aria-labelledby', tab.id);
      render(tab.dataset.tab);
      if (focus) tab.focus();
      if (instant) tablist.scrollLeft = 0;
      else tab.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: behavior() });
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
        if (!(e.key in map)) return;
        e.preventDefault();
        select(tabs[(map[e.key] + tabs.length) % tabs.length], true);
      });
    });
    render('recommend');
    return { reset: () => select(tabs[0], false, true) };
  }
  if ($('productList')) productTabs($('productTabs'), $('productList'), $('productPanel'), 'select-product', TM_LINKS.product);

  /* =====================================================================
     AI 컨설팅 시뮬레이터 — 모션 가이드 01~08
     ===================================================================== */
  // 선택지별 넛지 메시지 · 추천 상품 (Figma '추천 상품' 정책 표)
  const SIM_RESULTS = {
    1: { nudge: '검진 전 불안한 마음,\n꼭 필요한 보장으로 미리 대비하세요', items: ['암보험', '종합보험', '유병자보험'] },
    2: { nudge: '부모님의 잦은 병원 방문,\n마음의 부담을 덜어보세요', items: ['간병인보험', '유병자보험', '치아보험'] },
    3: { nudge: '치열하게 살아온 나를 위해,\n맞춤 건강 케어를 시작해 보세요', items: ['여성보험', '종합보험', '암보험'] },
    4: { nudge: '새로운 시작의 설렘,\n가족의 일상과 보금자리를 안전하게 지켜보세요', items: ['종합보험', '주택화재보험', '어린이보험'] },
    5: { nudge: '오랜만에 찾은 일상의 여유,\n든든한 안전망으로 온전히 즐겨보세요', items: ['자동차보험', '운전자보험', '홀인원보험'] },
    6: { nudge: '문득 두려워지는 신체 변화,\n그로 인한 질환까지 세심하게 챙겨보세요', items: ['여성보험', '암보험', '유병자보험'] },
  };
  // 상품별 문구 (Figma '상품별 문구' 표 · 적용 예시 줄바꿈 기준)
  const SIM_PRODUCTS = {
    '암보험':       { desc: '암 진단·수술·치료\n집중 대비', icon: 'cancer' },
    '종합보험':     { desc: '다양한 질환을\n한 번에 든든하게 준비', icon: 'total-medi' },
    '여성보험':     { desc: '여성 특화 질환과\n출산 관련 보장 준비', icon: 'woman' },
    '유병자보험':   { desc: '지병이 있어도\n간편 심사로 가입 확인', icon: 'mask' },
    '치아보험':     { desc: '부담스러운\n임플란트 보장 준비', icon: 'teeth' },
    '주택화재보험': { desc: '우리 집 화재 및\n일상 배상책임 대비', icon: 'home' },
    '운전자보험':   { desc: '차가 아닌 운전자를 위한\n든든한 대비', icon: 'driver' },
    '간병인보험':   { desc: '부담되는 간병인 지원/\n고용 비용 대비', icon: 'giving' },
    '어린이보험':   { desc: '우리 아이를 위한\n다양한 질병 보장 준비', icon: 'baby' },
    '홀인원보험':   { desc: '홀인원, 라운딩 중\n발생할 수 있는 사고 대비', icon: 'golf' },
    '자동차보험':   { desc: '', icon: 'carOR' },   // ※ Figma 상품별 문구 표에 설명 문구 없음 — 확정 후 입력
  };

  (function simulator() {
    const section = $('sim'), stage = $('stage'), question = $('question');
    const optionsWrap = $('optionsWrap'), options = $('options');
    const dialog = $('dialog'), bubble = $('bubble'), answer = $('answer');
    if (!section) return;
    const indicator = answer.querySelector('.typing-indicator'), live = $('live');

    /* el 에 모션 클래스를 걸고 ms 뒤에 resolve */
    function play(el, name, ms, easing) {
      el.classList.remove('fx-in', 'fx-out', 'fx-rise', 'ease-in-out');
      void el.offsetWidth;
      el.classList.add('fx', name);
      if (easing) el.classList.add(easing);
      el.style.animationDuration = ms + 'ms';
      return wait(ms);
    }
    /* 스크롤 끝 대기: scrollend 지원 시 사용, 아니면 100ms 무변화 · 최대 1.5s */
    function waitScrollEnd() {
      return new Promise((res) => {
        let t = setTimeout(fin, 1500);
        function fin() { clearTimeout(t); removeEventListener('scrollend', fin); removeEventListener('scroll', tick); res(); }
        function tick() { clearTimeout(t); t = setTimeout(fin, 100); }
        'onscrollend' in window ? addEventListener('scrollend', fin) : addEventListener('scroll', tick, { passive: true });
      });
    }
    function buildResult(id) {
      const data = SIM_RESULTS[id];
      const el = $('tpl-result').content.firstElementChild.cloneNode(true);
      el.querySelector('.sim-result__nudge').textContent = data.nudge;
      el.querySelector('.sim-result__list').innerHTML = data.items.map((name) => {
        const p = SIM_PRODUCTS[name];
        const open = '<button type="button" class="sim-card" data-action="select-category" data-from="simulator" data-product-name="' + esc(name) + '">';
        return '<li>' + open +
          '<span class="sim-card__text"><span class="sim-card__name">' + esc(name) + '</span>' +
          (p.desc ? '<span class="sim-card__desc">' + esc(p.desc) + '</span>' : '') + '</span>' +
          '<img src="' + ICON(p.icon) + '" alt="">' + '</button>' + '</li>';
      }).join('');
      return el;
    }

    let busy = false;   // 진행 중 중복 입력 잠금
    let result = null;
    options.addEventListener('click', (e) => {
      const b = e.target.closest('.sim-option'); if (b) onSelect(b);
    });

    async function onSelect(btn) {         // 선택지 탭 시 실행 (01~05)
      if (busy) return;
      busy = true;

      // 01 ─ 질문 대기 → 선택지 눌림 : 탭한 선택지 눌림 (100ms ease-out)
      btn.classList.add('is-pressed');
      await wait(100);

      // 02 ─ 선택지 눌림 → 선택지 접힘 : 선택지가 첫 자리로 모이며 접힘 (400ms) · 섹션 높이 고정
      stage.style.minHeight = stage.offsetHeight + 'px';
      options.classList.add('gather');
      optionsWrap.classList.add('is-collapsed');
      await wait(400);

      // 03 ─ 선택지 접힘 → 내 답변 말풍선 : 말풍선 페이드인 (200ms) + 결과 자리 예약 + 유지 200ms
      options.classList.remove('gather');
      bubble.textContent = btn.textContent;
      result = buildResult(btn.dataset.id);
      result.classList.add('is-placeholder');            // 투명 대기 (흐름 밖)
      answer.appendChild(result);
      indicator.hidden = true;
      dialog.hidden = false;
      answer.style.setProperty('--result-h', result.offsetHeight + 'px');   // 결과 자리 = 결과 블록 높이
      stage.style.minHeight = '';
      await play(bubble, 'fx-in', 200);
      bubble.focus({ preventScroll: true });
      await wait(200);

      // 04 ─ P1b → P1c : 타이핑 인디케이터 페이드인 (600ms) + 연출 2,000ms
      indicator.hidden = false;
      play(indicator, 'fx-in', 600);
      await wait(600 + 2000);

      // 05 ─ P1c → P2 : 결과 블록 68px 상승 등장 (300ms) + 결과 하단까지 1회 스크롤
      indicator.classList.add('is-leaving');
      result.classList.remove('is-placeholder');
      result.scrollIntoView({ block: 'nearest', behavior: behavior() });
      play(indicator, 'fx-out', 300);
      play(result, 'fx-rise', 300);
      await wait(300);
      indicator.hidden = true;
      indicator.classList.remove('is-leaving');
      live.textContent = '추천 결과가 준비됐어요';
      result.querySelector('.sim-restart').addEventListener('click', onRestart);
      busy = false;
    }

    async function onRestart() {           // 다시 하기 탭 시 실행 (06~08)
      if (busy) return;
      busy = true;

      // 06 ─ P2 → P3a : 말풍선·결과 페이드아웃 (300ms) + 섹션 상단이 헤더 아래로 + 유지 300ms
      stage.style.minHeight = stage.offsetHeight + 'px';
      play(dialog, 'fx-out', 300, 'ease-in-out');
      const needScroll = section.getBoundingClientRect().top < header.offsetHeight - 1;
      const ended = needScroll ? waitScrollEnd() : Promise.resolve();
      if (needScroll) section.scrollIntoView({ block: 'start', behavior: behavior() });
      await Promise.all([ended, wait(300)]);

      dialog.hidden = true;
      dialog.classList.remove('fx', 'fx-out', 'ease-in-out');
      if (result) { result.remove(); result = null; }
      answer.style.removeProperty('--result-h');
      live.textContent = '';
      question.style.opacity = '0';
      optionsWrap.style.transition = 'none';
      optionsWrap.classList.remove('is-collapsed');
      void optionsWrap.offsetHeight;
      optionsWrap.style.transition = '';
      options.querySelectorAll('.sim-option').forEach((b) => b.classList.remove('is-pressed'));
      stage.style.minHeight = '';
      await wait(300);

      // 07 ─ P3a → P3b : 질문 카드 페이드인 + 선택지 쏟아짐 (500ms) + 유지 50ms
      question.style.opacity = '';
      options.classList.add('cascade');
      await play(question, 'fx-in', 500, 'ease-in-out');
      options.classList.remove('cascade');
      await wait(50);

      // 08 ─ P3b → P0 : 입력 잠금 해제 · 첫 선택지 포커스 (200ms)
      await wait(200);
      options.querySelector('.sim-option').focus({ preventScroll: true });
      busy = false;
    }
  })();

  /* =====================================================================
     최근 본 상품 (상품 상세 조회 이력이 있을 때만 노출)
     - 개발 연동: 상품 상세 진입 시 localStorage 'dm.recentProduct' 에 {name, href} 저장
     - 화면 확인용: 주소 뒤에 ?recent 를 붙이면 시안 예시 상품으로 노출
     ===================================================================== */
  (function recent() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem('dm.recentProduct') || 'null'); } catch (e) { data = null; }
    if (!data && /[?&]recent\b/.test(location.search)) data = { name: '캐롯 운전자보험(무배당)', href: '#' };
    if (!data) return;
    document.querySelectorAll('[data-recent-name]').forEach((el) => { el.textContent = data.name; });
    document.querySelectorAll('[data-recent-link]').forEach((el) => { el.setAttribute('href', data.href || '#'); });
    document.querySelectorAll('[data-recent-item]').forEach((el) => { el.hidden = false; });
    const banner = $('recentBanner');
    banner.hidden = false;
    banner.querySelector('.recent-banner__close').addEventListener('click', () => { banner.hidden = true; });   // 닫기: 배너 off
  })();

  /* =====================================================================
     우측 고정 패널 (PC) 접기/펼치기
     ===================================================================== */
  (function sidePanel() {
    const panel = $('sidePanel');
    if (!panel) return;
    const btn = panel.querySelector('.side-panel__toggle');
    btn.addEventListener('click', () => {
      const collapsed = panel.classList.toggle('is-collapsed');
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      btn.setAttribute('aria-label', collapsed ? '빠른 메뉴 펼치기' : '빠른 메뉴 접기');
    });
  })();
  /* =====================================================================
     모달 — 열기·닫기 (ESC · 닫기 버튼 · 딤 클릭[data-modal-close]) · 여러 개 겹쳐 열기 · 포커스 가두기
     ===================================================================== */
  const Modal = (function () {
    const stack = [];
    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const visible = (el) => el.offsetParent !== null || el.getClientRects().length > 0;

    function open(id, opener) {
      const m = $(id);
      if (!m || stack.some((s) => s.el === m)) return;
      stack.push({ el: m, opener: opener || document.activeElement });
      m.style.zIndex = 100 + stack.length;
      m.hidden = false;
      if (stack.length === 1) {
        const root = document.documentElement;
        root.style.setProperty('--sbw', Math.max(0, window.innerWidth - root.clientWidth) + 'px');   // 스크롤바 폭
        root.classList.add('is-modal-open');
      }
      void m.offsetWidth;                                  // 열림 모션 시작점 반영
      m.classList.add('is-open');
      m.querySelectorAll('.modal__panel, .modal__body, .calc-scroll').forEach((el) => { el.scrollTop = 0; });
      m.querySelector('.modal__panel').focus({ preventScroll: true });
    }
    function close(id) {
      const i = stack.findIndex((s) => s.el.id === id);
      if (i < 0) return;
      const { el, opener } = stack.splice(i, 1)[0];
      el.classList.remove('is-open');
      setTimeout(() => { if (!el.classList.contains('is-open')) el.hidden = true; }, reduce() ? 0 : 300);
      if (!stack.length) document.documentElement.classList.remove('is-modal-open');
      if (opener && opener.focus && document.contains(opener) && visible(opener)) opener.focus({ preventScroll: true });
    }
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-modal-close]');
      if (btn) close(btn.closest('.modal').id);
    });
    document.addEventListener('keydown', (e) => {
      const top = stack[stack.length - 1];
      if (!top) return;
      if (e.key === 'Escape' && top.el.id !== 'dialogDone') { e.preventDefault(); close(top.el.id); return; }
      if (e.key !== 'Tab') return;
      const items = Array.from(top.el.querySelectorAll(FOCUSABLE)).filter(visible);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !top.el.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return { open, close };
  })();

  /* ---------- 토스트 (3초 후 사라짐) ---------- */
  const toast = (function () {
    const el = $('toast');
    let timer;
    return (msg) => {
      el.querySelector('.toast__text').textContent = msg;
      el.classList.add('is-show');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('is-show'), 3000);
    };
  })();

  /* ---------- 서버 시각(KST) · 공휴일 — 개발 연동 시 DM_CONFIG 로 주입 ----------
     window.DM_CONFIG = { now: () => 서버 시각(ms), holidays: ['2026-12-25', ...] }
     미리보기용: 주소 끝에 ?consult=in (상담 시간 내) / ?consult=out (상담 시간 외) */
  const CONFIG = Object.assign({ now: null, holidays: [] }, window.DM_CONFIG);
  function kstParts() {
    const now = typeof CONFIG.now === 'function' ? new Date(CONFIG.now()) : new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
    }).formatToParts(now);
    const p = {};
    parts.forEach((x) => { p[x.type] = x.value; });
    return { ymd: p.year + p.month + p.day, date: p.year + '-' + p.month + '-' + p.day, min: (+p.hour % 24) * 60 + +p.minute, weekday: p.weekday };
  }
  // 상담 시간: 평일 AND 공휴일 아님 AND 09:00 ≤ 서버 시각(KST) < 18:00
  function isConsultHours() {
    const q = new URLSearchParams(location.search).get('consult');
    if (q === 'in') return true;
    if (q === 'out') return false;
    const k = kstParts();
    return !['Sat', 'Sun'].includes(k.weekday) && !CONFIG.holidays.includes(k.date) && k.min >= 9 * 60 && k.min < 18 * 60;
  }

  /* ---------- 상품 선택 (카테고리 · 시뮬레이터 추천 카드) ---------- */
  // 상품이 2개 이상인 카테고리만 팝업을 띄움. 그 외 카테고리는 dm:action(select-category) 이벤트만 나감
  function openSelect(name, opener) {
    const c = CATEGORY[name];
    if (!c || c.items.length < 2) return;
    $('modalSelectTitle').innerHTML = opener.dataset.from === 'simulator'
      ? '원하시는 ' + esc(name) + '을<br>선택해 주세요'
      : '<img src="' + ICON(c.icon) + '" alt="">' + esc(name);
    $('selectList').innerHTML = c.items.map((it) => {
      const [no, altName, altDesc] = [].concat(it);
      const [name0, desc0, ch] = PRODUCTS[no];
      const ch1 = CHANNEL[ch];
      const href = TM_LINKS.product[no];
      const open = href
        ? '<a class="product-card" href="' + href + '" data-action="select-product" data-target="tm-women" data-product-no="' + no + '">'
        : '<button type="button" class="product-card" data-action="select-product" data-product-no="' + no + '">';
      return '<li>' + open +
        '<span class="product-card__info"><span class="product-card__text">' +
        '<span class="product-card__name">' + esc(altName || name0) + '</span>' +
        '<span class="product-card__desc">' + esc(altDesc || desc0) + '</span></span>' +
        '<span class="badge"><img src="' + ICON(ch1.icon) + '" alt="">' + ch1.label + '</span></span>' +
        '<svg class="ico product-card__arrow" aria-hidden="true"><use href="#i-arrow-right"/></svg>' +
        (href ? '</a>' : '</button>') + '</li>';
    }).join('');
    Modal.open('modalSelect', opener);
  }
  ACTIONS['select-category'] = (el) => openSelect(el.dataset.productName, el);            // list-category (모든 상품 제외) · 시뮬레이터 추천 카드
  // list-category '모든 상품' → '모든 상품을 확인해 보세요' 섹션으로 이동 (섹션 윗선 = 고정 헤더 아랫선, scroll-margin-top: --header-h)
  ACTIONS['all-products'] = () => {
    const section = document.querySelector('.section-product');
    if (section) section.scrollIntoView({ block: 'start', behavior: behavior() });
  };
  // 상품 카드 선택(select-product)은 화면 안 동작 없음 — 가입 채널(인터넷/전화)은 카드 배지로 정해져 있고, 이동은 dm:action 수신 측에서 처리

  /* ---------- 상담하기 ---------- */
  ACTIONS['open-consult'] = (el) => Modal.open(isConsultHours() ? 'modalConsult' : 'modalConsultForm', el);

  /* ---------- 보험료 계산해보기 ---------- */
  const calcTabs = $('calcList') ? productTabs($('calcTabs'), $('calcList'), $('calcPanel'), 'select-product') : null;
  ACTIONS['open-calculate'] = (el) => { if (calcTabs) calcTabs.reset(); Modal.open('modalCalc', el); };

  /* =====================================================================
     상담 신청 (상담 시간 외) — 입력 필드 인터랙션 · 유효성 검사 · CTA 활성
     상태: 기본 → 필드 선택(입력 중) → 필드 이탈 시 검사 → 통과(입력 완료) / 실패(오류) → 필드 선택 시 입력 중
     ===================================================================== */
  (function consultForm() {
    const form = $('consultForm');
    if (!form) return;
    const cta = document.querySelector('[form="consultForm"]');
    const agree = form.querySelector('.agree');

    function validBirth(v) {
      if (!/^\d{8}$/.test(v)) return false;
      const y = +v.slice(0, 4), m = +v.slice(4, 6), d = +v.slice(6, 8);
      const dt = new Date(y, m - 1, d);
      const real = dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;   // 달력 정합성
      return real && y >= 1900 && v <= kstParts().ymd;                                         // 미래 날짜 불가
    }
    // 필드별 조건 및 오류 문구 (Figma '필드별 조건 및 오류 정책')
    const RULES = {
      name: {   // 한글/영문 2~20자 · 자·모음 단독 불가
        test: (v) => /^[가-힣a-zA-Z]{2,20}$/.test(v),
        msg: '한글/영문으로 2자 이상 입력해 주세요.',
      },
      birth: {  // 숫자 8자리 YYYYMMDD · 달력 정합성 · 미래 날짜 불가
        digits: true,
        test: validBirth,
        msg: '생년월일 8자리를 정확하게 입력해 주세요.',
        format: (v) => v.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3'),
      },
      phone: {  // 숫자 10~11자리 · 유효한 식별번호(010, 011 등)
        digits: true,
        test: (v) => /^01[016789]\d{7,8}$/.test(v),
        msg: '휴대폰번호를 정확하게 입력해 주세요.',
        format: (v) => v.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'),
      },
    };
    const fields = Array.from(form.querySelectorAll('.tf')).map((tf) => {
      const key = tf.dataset.field;
      const input = tf.querySelector('.tf__input');
      const rule = RULES[key];
      const f = { tf, input, rule, raw: '' };
      const setError = (on) => {
        tf.classList.toggle('is-error', on);
        tf.querySelector('.tf__error').textContent = on ? rule.msg : '';
        input.setAttribute('aria-invalid', on ? 'true' : 'false');
      };
      input.addEventListener('focus', () => {
        setError(false);
        tf.classList.add('is-focused');
        if (rule.format) input.value = f.raw;              // 입력 중에는 숫자만
      });
      input.addEventListener('input', () => {
        if (rule.digits) {
          const v = input.value.replace(/\D/g, '');
          if (v !== input.value) input.value = v;
        }
        f.raw = input.value.trim();
        update();
      });
      input.addEventListener('blur', () => {
        tf.classList.remove('is-focused');
        tf.classList.toggle('is-filled', f.raw !== '');
        if (f.raw === '') return setError(false);          // 빈 값: 기본 상태
        const pass = rule.test(f.raw);
        setError(!pass);
        if (pass && rule.format) input.value = rule.format(f.raw);   // 입력 완료 표기: 1993.09.06 / 010-1111-1111
      });
      const clear = tf.querySelector('.tf__clear');
      clear.addEventListener('mousedown', (e) => e.preventDefault());   // 포커스 유지
      clear.addEventListener('click', () => {
        input.value = '';
        f.raw = '';
        setError(false);
        input.focus();
        update();
      });
      f.reset = () => { input.value = ''; f.raw = ''; setError(false); tf.classList.remove('is-focused', 'is-filled'); };
      return f;
    });
    const checked = (name) => form.querySelector('input[name="' + name + '"]:checked');

    // CTA 활성: 이름 · 생년월일 정상 입력 AND 성별 선택 AND 휴대폰 번호 정상 입력 AND 상담받을 보험 선택 AND 개인(신용)정보 동의
    function update() {
      agree.classList.toggle('is-checked', !!checked('agree'));
      cta.disabled = !(fields.every((f) => f.rule.test(f.raw)) && checked('gender') && checked('insurance') && checked('agree'));
    }
    form.addEventListener('change', update);

    function reset() {
      form.reset();
      fields.forEach((f) => f.reset());
      update();
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (cta.disabled) return;
      const detail = { action: 'consult-submit', insurance: checked('insurance').value, gender: checked('gender').value };
      fields.forEach((f) => { detail[f.tf.dataset.field] = f.raw; });
      document.dispatchEvent(new CustomEvent('dm:action', { detail }));   // 개발 연동: 상담 신청 API
      if (isPC()) {
        Modal.open('dialogDone', cta);                     // PC: 완료 팝업
      } else {
        Modal.close('modalConsultForm');                   // Mobile: 시트 닫고 토스트
        toast('상담 신청이 완료됐어요.');
        reset();
      }
    });
    // PC 완료 팝업 확인: 해당 팝업 및 상담 신청 팝업 닫힘
    document.querySelector('[data-done-ok]').addEventListener('click', () => {
      Modal.close('dialogDone');
      Modal.close('modalConsultForm');
      reset();
    });
    update();
  })();

  /* =====================================================================
     시뮬레이터 배경 모션 — Mobile 캔버스(390×730)를 섹션 크기에 맞춤 · 화면 밖 일시정지
     ===================================================================== */
  (function simBgMotion() {
    const sec = $('sim');
    const mo = sec && sec.querySelector('.bg-motion__canvas--mo');
    if (!mo) return;
    const fit = () => {
      mo.style.setProperty('--bgm-sx', sec.offsetWidth / 390);
      mo.style.setProperty('--bgm-sy', sec.offsetHeight / 730);
    };
    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(sec);
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => sec.classList.toggle('is-paused', !e.isIntersecting)).observe(sec);
  })();
})();
