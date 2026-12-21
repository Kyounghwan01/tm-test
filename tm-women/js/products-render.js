/* =====================================================================
   TM 상품 전환 — main.js 보다 먼저 실행 (DOM 교체 후 main.js 가 그대로 바인딩)
   - ?product=<id> 가 TM_PRODUCTS 에 있으면 히어로·이벤트·POINT·특장점·FAQ·심의번호를 교체
   - 여성보험(기본)은 index.html 원본을 건드리지 않음
   - 상세 팝업(보장안내·가입예시·유의사항·약관)은 상품별 미제작 → '준비 중' 안내 (TM-021)
   - 외부 전송 없음
   ===================================================================== */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const spans = (lines) => lines.map((l) => `<span>${esc(l)}</span>`).join('');
  const br = (t) => esc(t).replace(/\n/g, '<br>');
  const DATA = window.TM_PRODUCTS || {};
  const TABS = window.TM_TABS || [];
  const id = new URLSearchParams(location.search).get('product');
  const p = id && DATA[id];

  /* 헤더 카테고리 탭: 만든 상품만 링크, 나머지는 '준비 중' 표시 */
  $$('.product-tabs a').forEach((a, i) => {
    const [, key] = TABS[i] || [];
    if (!key) return;
    a.dataset.product = key;
    if (key === 'women') a.href = 'index.html';
    else if (DATA[key]) a.href = '?product=' + key;
    else { a.setAttribute('aria-disabled', 'true'); a.title = '준비 중'; a.addEventListener('click', (e) => e.preventDefault()); }
    const on = p ? key === id : key === 'women';
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (!p) return;

  const img = (f) => 'assets/products/' + f;
  document.documentElement.classList.add('tm-generic');
  document.documentElement.dataset.product = id; /* 상품별 시안 차이(카드 간격·섹션 순서 등)를 CSS에서 구분 */
  document.documentElement.classList.remove('tm-women'); /* TM-033 여성보험 전용 간격 보정 해제 */
  document.title = p.name;
  $('meta[name="description"]')?.setAttribute('content', p.name + ' 상품 소개 파일럿');

  /* 히어로 */
  $('.hero-eyebrow').textContent = p.name;
  $('#hero-title').innerHTML = p.hero.title.map(esc).join('<br>');
  const src = $('.hero-source');
  if (p.hero.source) src.textContent = p.hero.source;
  else { src.remove(); document.documentElement.classList.add('tm-nosource'); }
  const pic = $('.hero-visual');
  pic.innerHTML = `<source media="(min-width: 1024px)" srcset="${img(p.hero.image.replace(/hero\.png$/, 'hero-pc.png'))}"><img src="${img(p.hero.image)}" alt="">`; /* 2026-12-10 MO·PC 2x 일러스트 분리 */
  if (p.event) {
    $('.hero-promotion .promotion-copy').innerHTML = `<span>${esc(p.event.lines[0])}</span><strong>${esc(p.event.lines[1])} <span class="arrow arrow--right" aria-hidden="true"></span></strong>`;
  } else {
    $('.hero-promotion').remove();
    document.documentElement.classList.add('tm-noevent');
  }

  /* POINT */
  $('#points-title').textContent = p.tab + '보험 주요 보장';
  $('.points-inner').innerHTML = p.points.map((pt, i) => `
    <article class="point point--${i + 1}">
      <div class="point-summary">
        <div class="point-copy">
          <p class="point-label">POINT ${i + 1}</p>
          <h3>${spans(pt.title)}</h3>
          ${pt.desc ? `<p class="point-description">${br(pt.desc)}</p>` : ''}
        </div>
        <img loading="lazy" decoding="async" class="point-visual" src="${img(pt.image)}" alt="${esc(pt.alt)}">
      </div>
      ${(pt.items || pt.chips) ? `<div class="point-coverage">
        <button class="point-detail" type="button" aria-expanded="false" aria-controls="point-coverage-${i}" data-label="${esc(pt.toggle || '보장 자세히 보기')}"${pt.toggle ? ` data-open-label="${esc(pt.toggle)}"` : ''}><span class="btn-label">${esc(pt.toggle || '보장 자세히 보기')}</span> <span class="arrow arrow--down" aria-hidden="true"></span></button>
        <div class="point-detail-body" id="point-coverage-${i}" hidden>
          ${pt.items ? `<ul class="point-detail-list${pt.bullet ? ' point-detail-list--' + esc(pt.bullet) : ''}">${pt.lead ? `<li class="point-detail-lead">${br(pt.lead)}</li>` : ''}${pt.items.map((t) => `<li>${br(t)}</li>`).join('')}</ul>` : ''}
          ${pt.chips ? `<ul class="point-chips">${pt.chips.map((t) => `<li${t.includes('\n') ? ' class="is-multiline"' : ''}>${br(t)}</li>`).join('')}</ul>` : ''}
          ${pt.note ? [].concat(pt.note).map((t) => `<p class="point-note">${br(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`).join('') : ''}
        </div>
      </div>` : ''}
    </article>`).join('');

  /* 상품 특장점 — 없는 상품은 섹션 제거, 펼칠 목록이 없는 카드는 토글 없음 */
  if (!p.features.length) $('.feature-section')?.remove();
  else $('.feature-list').innerHTML = p.features.map((f, i) => `
      <article class="feature-card">
        <img loading="lazy" decoding="async" src="${img(f.icon)}" alt="${esc(f.alt)}">
        <div class="feature-copy">
          <h3>${spans(f.title)}</h3>
          ${f.sub ? `<p>${spans(f.sub)}</p>` : ''}
        </div>
        ${f.items ? `<div class="feature-coverage">
          <ul class="feature-detail-list" id="feature-coverage-${i}" hidden>${f.lead ? `<li class="feature-note">${br(f.lead)}</li>` : ''}${f.items.map((t) => `<li>${br(t)}</li>`).join('')}${f.note ? `<li class="feature-note">${br(f.note)}</li>` : ''}</ul>
          <button class="feature-detail" type="button" aria-expanded="false" aria-controls="feature-coverage-${i}"><span class="btn-label">보장 자세히 보기</span> <span class="arrow arrow--down" aria-hidden="true"></span></button>
        </div>` : ''}
      </article>`).join('');

  /* 상담 섹션 상담원 일러스트 — 시안이 남자상담원(Figma 256:5683)인 상품만 교체, 없으면 원본(여자상담원) */
  if (p.advisor) { const agent = $('#consult .consult-agent'); if (agent) agent.src = img(p.advisor); }

  /* FAQ — 없는 상품은 섹션 제거 */
  if (!p.faq.length) $('.faq-section')?.remove();
  else $('.faq-list').innerHTML = p.faq.map((q, i) => `
      <article class="faq-item">
        <button type="button" aria-expanded="false" aria-controls="faq-answer-${i}"><span class="question-mark">Q</span><span>${esc(q.q)}</span><span class="arrow arrow--down" aria-hidden="true"></span></button>
        <div class="faq-answer" id="faq-answer-${i}" hidden>${q.a.map(esc).join('<br>')}</div>
      </article>`).join('');

  /* 심의번호 · 상품명 노출 지점 */
  $('.approval-section p').textContent = p.approval;
  /* 꼭 확인해 보세요 3번째 링크: 암·간병인·운전자 시안(438:70089·70092·70357, PC 동일)은 '보험 가입 시 꼭 알아두실 사항' */
  const noticeLink = $('.check-list [data-detail="notice"] span');
  /* 한아름·어린이·3N5·0540 시안(438:68656·69026·69758·70531, PC 동일)도 같은 문구 → 상품 템플릿 전체 적용 */
  if (noticeLink) noticeLink.textContent = '보험 가입 시 꼭 알아두실 사항';
  const calcName = $('.calc-product');
  if (calcName) calcName.textContent = '상품명: ' + p.name;
  const callTitle = $('.call-card-title');
  if (callTitle) callTitle.textContent = p.tab + '보험 전화상담';

  /* 이벤트 시트 */
  if (p.event) {
  $('#eventFamilyTitle').innerHTML = p.event.sheetTitle.map(esc).join('<br>');
  $('.event-sheet-body').innerHTML = p.event.sheet.map((s) => `<section><h3>${esc(s.h)}</h3>${(s.p || []).map((t) => `<p>${esc(t)}</p>`).join('')}${s.box ? `<ul class="event-box">${s.box.map((t) => `<li>${br(t)}</li>`).join('')}</ul>` : ''}</section>`).join('');
  }

  /* 상세 팝업 — js/product-details.js(Figma 2218:* 원문)가 있으면 그 내용으로 교체, 없으면 준비 중 안내 */
  const det = (window.TM_DETAILS || {})[id];
  const nl = (t) => esc(t).replace(/\n/g, '<br>');
  const marks = (list, cls = 'coverage-marks') => list.length ? `<ul class="${cls}">${list.map(([m, t]) => `<li><span aria-hidden="true">${esc(m || '·')}</span>${nl(t)}</li>`).join('')}</ul>` : '';
  /* ※ 안내 문구: 연속된 note는 한 목록으로 — ※ 뒤 들여쓰기, 문장 사이 4px(cds-space/100) (2026-12-09 Figma note-list/note-item 통일) */
  const noteList = (items) => `<ul class="note-list">${items.map(([m, t]) => `<li><span aria-hidden="true">${esc(m || '※')}</span><span>${nl(t)}</span></li>`).join('')}</ul>`;
  const groupNotes = (B) => B.reduce((acc, b) => {
    const last = acc[acc.length - 1];
    if (b.t === 'note') { if (last && last.t === 'notes') last.items.push([b.mark, b.text]); else acc.push({ t: 'notes', items: [[b.mark, b.text]] }); } else acc.push(b);
    return acc;
  }, []);
  const renderBlocks = (B) => groupNotes(B).map((b) => {
    switch (b.t) {
      case 'notes': return noteList(b.items);
      case 'kv': return `<dl class="detail-table">${b.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${nl(v)}</dd></div>`).join('')}</dl>`;
      case 'note': return `<p class="detail-note">${esc(b.mark || '※')} ${nl(b.text)}</p>`;
      case 'basis': return `<p class="detail-standard">${nl(b.text)}</p>`;
      case 'prem': return `<div class="premium-example"><table><tbody>${b.rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>`;
      case 'h': return `<h3 class="detail-subhead">${esc(b.text)}</h3>`;
      case 'sec': return `<h3 class="tm-dx-sec">${esc(b.text)}</h3>`; /* 탭 안의 두 번째 큰 제목(20/30) — Figma 438:104941 */
      case 'h4': return `<h4 class="detail-minorhead">${esc(b.text)}</h4>`;
      case 'p': return `<p class="detail-note">${nl(b.text)}</p>`;
      case 'table': {
        const n = Math.max(...b.rows.map((r) => r.length), b.head ? b.head.length : 0);
        return `<div class="detailed-example-table-wrap"><table class="detailed-example-table">${b.head ? `<thead><tr>${b.head.map((h) => `<th>${nl(h.replace(/ \((만원|원)\)$/, '\n($1)'))}</th>`).join('')}</tr></thead>` : ''}<tbody>${b.rows.map((r) => r.length === 1
          ? `<tr><th colspan="${n}">${esc(r[0])}</th></tr>`
          : `<tr><th>${esc(r[0])}</th>${r.slice(1).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      }
      case 'total': return `<dl class="detail-total">${b.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}원</dd></div>`).join('')}</dl>`;
      /* TM-029 Figma 2218:144946 — 이율은 표 머리 묶음(해약환급금·환급률 위)으로, 월납보험료는 표 위 한 줄 */
      case 'refund': return `<p class="detail-standard">${esc(b.basis)}</p>${b.prem ? `<p class="refund-meta">${esc(b.prem)}</p>` : ''}
        <div class="refund-table-wrap"><table class="refund-table"><colgroup><col class="c-term"><col class="c-paid"><col class="c-refund"><col class="c-rate"></colgroup><thead>${b.rate
          ? `<tr><th rowspan="2">경과기간</th><th rowspan="2">납입보험료(원)</th><th colspan="2">${esc(b.rate)}</th></tr><tr><th>해약환급금(원)</th><th>환급률</th></tr>`
          : '<tr><th>경과기간</th><th>납입보험료(원)</th><th>해약환급금(원)</th><th>환급률</th></tr>'}</thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      case 'callout': return `<div class="detail-callout"><strong>안내해 드려요</strong>${noteList(b.items.map((t) => (Array.isArray(t) ? t : ['※', t])))}</div>`;
      /* 세부 가입 예시 — Figma 438:103134·438:125798·438:109559: 성별 탭 + 나이 선택으로 상태별 표 전환 */
      case 'detail': return `<div class="tm-dx">${b.title ? `<h3>${esc(b.title)}</h3>` : ''}${b.notes && b.notes.length ? noteList(b.notes.map((t) => ['※', t])) : ''}
        <div class="tm-dx-filter"><div class="tm-dx-seg" role="group" aria-label="성별">${b.genders.map((g) => `<button type="button" data-g="${esc(g)}" aria-pressed="${g === b.g}">${esc(g)}</button>`).join('')}</div>
        <div class="tm-dx-age"><select aria-label="가입 나이">${b.ages.map((a) => `<option value="${esc(a)}"${a === b.a ? ' selected' : ''}>${esc(a)}세</option>`).join('')}</select></div></div>
        ${Object.keys(b.states).map((k) => { const s = b.states[k]; return `<div class="tm-dx-state" data-key="${esc(k)}"${k === b.g + '|' + b.a ? '' : ' hidden'}><p class="tm-dx-basis">${esc(s.basis)}</p>
          <table class="tm-dx-table tm-dx-table--${s.head.length}" style="--vw:${Number(b.vw) || 68}px"><thead><tr>${s.head.map((h) => `<th>${nl(h.replace(/\s*\((만원|원)\)$/, '\n($1)'))}</th>`).join('')}</tr></thead><tbody>${s.rows.map((r) => `<tr${r[0] ? ' class="is-nested"' : ''}><th>${esc(r[1])}</th>${r.slice(2).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
          <dl class="tm-dx-total">${s.total.map(([k2, sub, v]) => `<div><dt>${esc(k2)}</dt><dd><span>${esc(sub)}</span><strong>${esc(v)}</strong></dd></div>`).join('')}</dl></div>`; }).join('')}</div>`;
      default: return '';
    }
  }).join('');

  if (det) {
    /* 보장내용 */
    const c = det.coverage;
    $('.coverage-detail').innerHTML = c.items.map((it) => `
  <article>
    <button type="button" aria-expanded="false"><span>${esc(it.t)}</span><span class="arrow arrow--down" aria-hidden="true"></span></button>
    <div class="coverage-answer" hidden>${(() => {
      let h = ''; let ms = [];
      const flush = () => { h += marks(ms); ms = []; };
      it.body.forEach((b) => {
        if (b[0] === 'm') { ms.push([b[1], b[2]]); return; }
        flush();
        h += b[0] === 'h' ? `<p class="coverage-sub">${nl(b[1])}</p>` : `<p class="coverage-desc">${nl(b[1])}</p>`;
      });
      flush();
      return h;
    })()}</div>
  </article>`).join('')
      + (c.foot.length ? marks(c.foot, 'coverage-marks coverage-foot') : '')
      + (c.limit.length ? `<div class="coverage-limit"><h3>지급제한사항</h3><ul>${c.limit.map(([m, t]) => `<li><span aria-hidden="true">${esc(m)}</span><span>${nl(t)}</span></li>`).join('')}</ul></div>` : '') + (c.special ? `<div class="coverage-special"><h3>${esc(c.special.title)}</h3><h4>${esc(c.special.sub)}</h4>${c.special.paras.map((t) => `<p>${nl(t)}</p>`).join('')}<p class="coverage-special-flow-title">${nl(c.special.flowTitle)}</p><ol class="coverage-special-flow">${c.special.steps.map(([who, what]) => `<li><strong>${esc(what)}</strong><span>${esc(who)}</span></li>`).join('')}</ol></div>` : '');

    /* 가입예시 — 탭(기본 정보·보험료 예시·해약 환급금)은 그대로, 없는 구간은 탭째 숨김 */
    const ex = det.example;
    const fill = (secId, title, B) => {
      const sec = document.getElementById(secId);
      const tab = $(`.example-detail .detail-tabs [data-target="${secId}"]`);
      if (!B || !B.length) { sec.hidden = true; sec.innerHTML = ''; if (tab) tab.remove(); return; }
      sec.innerHTML = (B[0].t === 'detail' ? '' : `<h3>${title}</h3>`) + renderBlocks(B);
    };
    /* 세부 가입 예시: 성별 탭·나이 선택 → 해당 상태 표만 보임 */
    const bindDx = () => $$('.tm-dx').forEach((dx) => {
      const sel = $('select', dx);
      const show = () => {
        const g = $('.tm-dx-seg [aria-pressed="true"]', dx).dataset.g;
        $$('.tm-dx-state', dx).forEach((st) => { st.hidden = st.dataset.key !== g + '|' + sel.value; });
      };
      $$('.tm-dx-seg button', dx).forEach((btn) => btn.addEventListener('click', () => {
        $$('.tm-dx-seg button', dx).forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
        show();
      }));
      sel.addEventListener('change', show);
    });
    fill('ex-basic', '기본정보', ex.basic);
    fill('ex-premium', '보험료 예시', ex.premium);
    fill('ex-refund', '해약환급금 예시', ex.refund);
    bindDx();
    /* main.js 가 찾는 나이 선택(여성보험 전용)은 숨은 자리표시로 남김 */
    if (!document.getElementById('detailAge')) $('.example-detail').insertAdjacentHTML('beforeend', '<select id="detailAge" hidden aria-hidden="true"><option value="40">40</option></select><span id="detailAgeLabel" hidden></span>');

    /* 꼭 알아두실 사항 — 주요내용 탭만 상품별, 상담신고센터 탭은 공통 */
    const n = det.notice;
    const depEl = $('.support-deposit'); /* 예금자보호제도: index.html 에서는 주요내용 탭 끝(여성·한아름·어린이 Figma 438:78570·438:91230·438:98591). 아래 innerHTML 교체 전에 떼어 둠 */
    $('#notice-main').innerHTML = `<div class="notice-intro">${noteList(n.intro.map((t) => ['※', t.replace(/^※\s*/, '')]))}</div>`
      + n.arts.map((a) => `<article><h3>${esc(a.h)}</h3>${a.p.map((t) => `<p>${esc(t)}</p>`).join('')}</article>`).join('');
    /* 상담신고센터 탭의 상품별 차이(데이터에 있을 때만) — Figma 438:139115·438:149682 금융감독원 '연락처 (국번없이)1332', 438:149737 암 예금자보호 문구 */
    if (depEl) (['hanareum', 'kids'].includes(id) ? $('#notice-main') : $('#notice-support')).append(depEl); /* 그 밖의 상품은 종전대로 상담신고센터 탭 끝 */
    if (n.fssTel) { const td = $$('.support-group:first-child .support-table td').find((x) => x.textContent.trim() === '1332'); if (td) { td.textContent = n.fssTel[1]; td.previousElementSibling.textContent = n.fssTel[0]; } }
    if (n.deposit) { const dp = $('.support-deposit p'); if (dp) dp.textContent = n.deposit; }

    /* 약관 — 상품명만 */
    const termsName = $('.terms-list [data-doc="보험약관"] small');
    if (termsName) termsName.textContent = p.name + ' 약관';
  } else {
    $$('[data-detail-modal]').forEach((m) => {
      const scroll = $('.detail-modal-scroll', m);
      if (!scroll) return;
      Array.from(scroll.children).forEach((c) => { c.hidden = true; });
      $$('.detail-tabs', m).forEach((t) => { t.hidden = true; });
      const box = document.createElement('div');
      box.className = 'detail-pending';
      box.setAttribute('role', 'status');
      box.innerHTML = `<strong>상세 내용을 준비하고 있어요</strong><p>${esc(p.name)}의 상세 안내는 다음 단계에서 반영됩니다.</p>`;
      scroll.prepend(box);
    });
  }
})();
