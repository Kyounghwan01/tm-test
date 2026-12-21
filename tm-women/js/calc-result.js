/* =====================================================================
   보험료 결과(calcResult) — 담보별 보험료 목록 + 숫자 슬롯 모션 (TM-024)
   - 담보 목록: 상품의 '세부 가입 예시' 표에서 가져옴
       · 여성보험: 가입예시 팝업의 세부 표(4종 · 40세)
       · 다른 상품: js/product-details.js 의 첫 세부 표(첫 보험료 열)
       · 세부 표가 없는 상품(종합·0540·운전자): 보장내용 담보명 + 보험료 예시 첫 금액
   - 헤드라인·합계 금액은 같은 표의 합계로 맞춤(표와 숫자가 어긋나지 않게)
   - 슬롯: 결과 화면이 열릴 때마다 자리수별 릴이 돌다가 왼쪽부터 차례로 멈춤. 동작 줄이기면 바로 표시
   - main.js 보다 먼저 실행 (DOM만 바꿈, 외부 전송 없음)
   ===================================================================== */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const result = $('#calcResult');
  if (!result) return;

  const id = new URLSearchParams(location.search).get('product');
  const P = (window.TM_PRODUCTS || {})[id];
  const D = (window.TM_DETAILS || {})[id];

  /* ---------- 1. 담보 목록 만들기 ---------- */
  let rows = []; let total = null; let basis = null; let feeHead = '보험료';
  if (!P) {
    // 여성보험: 세부 가입 예시 표의 4종 열(40세)
    $$('.detailed-example-table tbody tr').forEach((tr) => {
      const name = tr.querySelector('th').textContent.replace(/^└\s*/, '').trim();
      const tds = tr.querySelectorAll('td');
      const fee = tds[1].dataset['40'] || tds[1].textContent.trim();
      if (fee === '-') return;
      rows.push({ name, amount: tds[0].textContent.trim(), fee, nested: tr.classList.contains('is-nested') });
    });
    const ex = $$('.premium-example')[0];
    total = ex ? ex.querySelectorAll('td')[1].textContent.replace('원', '').trim() : null;   // 40세
    basis = '가입기준 : 여자, 40세, 4종(납입면제형, 납입후50%해약환급금지급형), 1형(일반고지형), 90세만기, 20년납, 월납';
    feeHead = '보험료';
  } else if (D) {
    const B = D.example.premium || [];
    const ti = B.findIndex((b) => b.t === 'table' && b.head);
    if (ti >= 0) {
      const t = B[ti];
      feeHead = '보험료';
      t.rows.forEach((r) => {
        if (r.length < 3 || r[2] === '-' || !r[2]) return;
        rows.push({ name: r[0].replace(/^ㄴ\s*/, ''), amount: r[1], fee: r[2], nested: /^ㄴ/.test(r[0]) });
      });
      for (let i = ti - 1; i >= 0; i--) if (B[i].t === 'basis') { basis = B[i].text.replace(/^가입\s?기준\s*:\s*/, '가입기준 : '); break; }
      const tb = B.slice(ti + 1).find((b) => b.t === 'total');
      if (tb) total = tb.rows[0][1];
      const col = t.head[2] ? t.head[2].replace(/\s*\(원\)$/, '') : '';
      if (col && basis) basis += ', ' + col;
    } else {
      // 세부 표가 없는 상품: 보장 담보명 + 보험료 예시 첫 금액
      rows = (D.coverage.items || []).map((it) => ({ name: it.t, amount: '', fee: '' }));
      const pi = B.findIndex((b) => b.t === 'prem');
      if (pi >= 0) {
        const pr = B[pi].rows.find((r) => /40세/.test(r[0])) || B[pi].rows[0];
        total = pr[1].replace('원', '');
        for (let i = pi - 1; i >= 0; i--) if (B[i].t === 'basis') { basis = B[i].text; break; }
        basis = (basis || '가입기준') + ' · ' + pr[0];
      }
    }
  }

  if (rows.length) {
    const hasFee = rows.some((r) => r.fee);
    const table = $('.calc-table', result);
    table.classList.toggle('calc-table--fee', hasFee);
    table.querySelector('thead').innerHTML = hasFee
      ? `<tr><th scope="col">담보명</th><th scope="col">보험가입금액</th><th scope="col">${esc(feeHead)}</th></tr>`
      : '<tr><th scope="col">담보명</th><th scope="col">가입금액·보험료</th></tr>';
    table.querySelector('tbody').innerHTML = rows.map((r) => hasFee
      ? `<tr${r.nested ? ' class="is-nested"' : ''}><td>${r.nested ? '<span aria-hidden="true">└ </span>' : ''}${esc(r.name)}</td><td><strong>${esc(r.amount)}</strong>만원</td><td><span class="calc-fee" data-slot>${esc(r.fee)}</span>원</td></tr>`
      : `<tr><td>${esc(r.name)}</td><td class="calc-ask">상담 시 안내</td></tr>`).join('');
    const foot = table.querySelector('tfoot');
    if (total) foot.innerHTML = `<tr><th scope="row">보장보험료</th><td${hasFee ? ' colspan="2"' : ''}><span data-slot>${esc(total)}</span>원</td></tr>`;
    if (basis) $('.calc-basis', result).textContent = basis;
    if (total) $('.calc-summary em', result).innerHTML = `<span data-slot>${esc(total)}</span>원`;
  } else {
    // 표를 못 만든 경우에도 숫자 슬롯은 적용
    const em = $('.calc-summary em', result);
    em.innerHTML = em.textContent.replace(/([\d,]+)/, '<span data-slot>$1</span>');
    const ft = $('.calc-table tfoot td', result);
    ft.innerHTML = ft.textContent.replace(/([\d,]+)/, '<span data-slot>$1</span>');
  }

  /* ---------- 2. 슬롯머신 숫자 ---------- */
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || new URLSearchParams(location.search).get('motion') === 'reduce';
  const REEL = '0123456789'.split('');
  function build(el) {
    const value = el.dataset.value || el.textContent.trim();
    el.dataset.value = value;
    el.setAttribute('aria-label', value);
    const digits = value.split('');
    const nDigits = digits.filter((c) => /\d/.test(c)).length;
    let k = 0;
    el.innerHTML = digits.map((c) => {
      if (!/\d/.test(c)) return `<span class="slot-sep" aria-hidden="true">${esc(c)}</span>`;
      k += 1;
      const spins = 2 + k;                        // 왼쪽 자리부터 먼저 멈추도록 뒤 자리일수록 더 돎
      const strip = Array.from({ length: spins }, () => REEL.join('')).join('') + REEL.slice(0, Number(c) + 1).join('');
      return `<span class="slot-digit" aria-hidden="true"><span class="slot-reel" style="--steps:${strip.length - 1};--i:${k};--n:${nDigits}">${strip.split('').map((d) => `<span>${d}</span>`).join('')}</span></span>`;
    }).join('');
  }
  function play() {
    const slots = $$('[data-slot]', result);
    if (reduce()) { slots.forEach((el) => { if (el.dataset.value) el.textContent = el.dataset.value; }); return; }
    slots.forEach((el, idx) => {
      build(el);
      el.style.setProperty('--row', String(Math.min(idx, 12)));
      el.classList.remove('is-rolling');
      void el.offsetWidth;
      el.classList.add('is-rolling');
    });
  }
  // 결과 화면이 열릴 때마다 재생 (main.js 가 hidden 속성을 토글)
  new MutationObserver(() => { if (!result.hidden) play(); }).observe(result, { attributes: true, attributeFilter: ['hidden'] });
})();
