/*
  브랜딩고 v4 모션 — toktokhan.dev 메인 페이지 스크립트(React 훅)를 순수 JS로 옮긴 것.
  수치(속도·지연·이징·임계값)는 원본 그대로입니다. 바꾸지 마세요.
*/
(function () {
  'use strict';
  var D = window.BGO || {};
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ── 0. 새로고침 시 맨 위에서 시작 (원본 동일) ── */
  history.scrollRestoration = 'manual';
  var root = document.documentElement;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  requestAnimationFrame(function () { requestAnimationFrame(function () { root.style.scrollBehavior = ''; }); });

  /* ── 문의 링크 ── */
  if (D.CONTACT_URL) {
    document.querySelectorAll('[data-contact]').forEach(function (a) { a.href = D.CONTACT_URL; a.target = '_blank'; a.rel = 'noopener'; });
  }

  /* ── 데이터 → 마크업 (원본 컴포넌트와 같은 구조·인라인 스타일) ── */
  // 작업물 롤링: 줄마다 3장 × 5번 반복
  var pwGrid = document.getElementById('pwGrid');
  (D.wall || []).forEach(function (col) {
    var c = document.createElement('div');
    c.className = 'pw-col';
    c.style.transform = 'translate3d(0, 0px, 0)';
    for (var k = 0; k < 5; k++) col.tiles.forEach(function (t) {
      var tile = document.createElement('div');
      tile.className = 'pw-tile';
      tile.style.height = t.h + 'px';
      tile.style.aspectRatio = '268 / ' + t.h;
      tile.innerHTML = '<img src="' + t.src + '" alt="" style="position:absolute;height:100%;width:100%;inset:0;object-fit:cover">';
      c.appendChild(tile);
    });
    pwGrid.appendChild(c);
  });

  // 결과물 카드
  var wg = document.getElementById('wgGrid');
  (D.works || []).forEach(function (w, i) {
    var a = document.createElement('a');
    a.className = 'wg-card';
    a.dataset.idx = i;
    a.href = '#work';
    a.style.cssText = 'background:' + w.bg + ';border-radius:var(--r-lg);overflow:hidden;position:relative;cursor:pointer;text-decoration:none;display:block';
    a.innerHTML =
      '<img class="wg-thumb" src="' + w.thumb + '" alt="" style="position:absolute;height:100%;width:100%;inset:0;object-fit:cover">' +
      '<div class="wg-overlay" style="position:absolute;inset:0;background:linear-gradient(to top, rgba(0,0,0,.72) 0%, rgba(0,0,0,.18) 50%, transparent 100%);border-radius:var(--r-lg)"></div>' +
      '<div class="wg-info" style="position:absolute;bottom:0;left:0;right:0;padding:24px 24px 22px">' +
        '<div style="font:700 15px/1 var(--font-sans);letter-spacing:.02em;color:var(--fg-on-dark-1)">' + w.title + '</div>' +
        '<div style="font:500 12px/1 var(--font-sans);color:rgba(255,255,255,.65);margin-top:6px">' + w.cat + '</div>' +
      '</div>';
    wg.appendChild(a);
  });

  // 키워드 롤링 (사용자 요청으로 원본에서 변경): 끊기지 않게 한 묶음이 화면 너비보다 길어질 때까지 목록을 반복하고,
  // 그 묶음을 2번 붙여 translateX -50% 무한 반복. 단어 사이 간격 72px로 고르게, 속도는 원본(초당 약 17.6 / 14.8px) 유지
  var MQ_SPEED = { clientsTop: 17.6, clientsBottom: 14.8 };
  function cellHTML(it) {
    return it.img
      ? '<img src="' + it.img + '" alt="' + (it.text || '') + '" style="max-width:120px;max-height:52px;width:auto;height:auto;display:block">'
      : '<span class="bgo-marquee-word">' + it.text + '</span>';
  }
  function buildMarquee() {
    document.querySelectorAll('.mq-track').forEach(function (track) {
      var list = D[track.dataset.list] || [];
      if (!list.length) return;
      track.innerHTML = '';
      var set = document.createElement('div');
      set.style.cssText = 'display:flex;flex-shrink:0;align-items:center';
      track.appendChild(set);
      var need = window.innerWidth + 200, guard = 0;
      do {
        list.forEach(function (it) {
          var cell = document.createElement('div');
          cell.style.cssText = 'flex-shrink:0;display:flex;align-items:center;justify-content:center;height:52px;padding:0 36px';
          cell.innerHTML = cellHTML(it);
          set.appendChild(cell);
        });
      } while (set.offsetWidth < need && ++guard < 10);
      track.appendChild(set.cloneNode(true));
      track.style.animationDuration = (set.offsetWidth / (MQ_SPEED[track.dataset.list] || 16)) + 's';
    });
  }
  buildMarquee();
  var mqW = window.innerWidth, mqT;
  window.addEventListener('resize', function () {
    clearTimeout(mqT);
    mqT = setTimeout(function () { if (Math.abs(window.innerWidth - mqW) > 40) { mqW = window.innerWidth; buildMarquee(); } }, 200);
  });
  if (document.fonts) document.fonts.ready.then(buildMarquee);

  // 가로 슬라이드 카드 (사용자 요청으로 원본에서 변경): 끝없이 넘길 수 있게 카드 묶음을 3번 붙이고(가운데가 원본),
  // 양 끝 묶음에 가까워지면 같은 위치의 가운데 묶음으로 몰래 옮김
  var insTrack = document.getElementById('insTrack');
  var INS = D.insights || [];
  function insCard(it, i, clone) {
    var a = document.createElement('a');
    a.className = 'ins-card-new' + (clone ? ' ins-revealed ins-clone' : '');
    a.dataset.idx = i;
    a.href = '#insights';
    a.draggable = false;
    if (clone) a.setAttribute('aria-hidden', 'true'), a.tabIndex = -1;
    a.style.cssText = 'flex-shrink:0;width:320px;border-radius:var(--r-xl);background:var(--grey-100);border:1px solid var(--grey-100);overflow:hidden;display:flex;flex-direction:column;text-decoration:none;color:inherit;cursor:pointer;scroll-snap-align:start';
    a.innerHTML =
      '<div style="padding:24px 24px 28px;display:flex;flex-direction:column;gap:14px;flex:1">' +
        '<span style="display:inline-block;align-self:flex-start;font:600 12px/1 var(--font-sans);letter-spacing:.04em;padding:6px 8px;border-radius:var(--r-sm);white-space:nowrap;background:var(--bg);color:var(--grey-800)">' + it.tag + '</span>' +
        '<h3 style="font:var(--h4);letter-spacing:-.02em;color:var(--fg-1);margin:0;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden">' + it.title + '</h3>' +
      '</div>' +
      '<div style="width:100%;aspect-ratio:16/9.27;overflow:hidden;flex-shrink:0;background:var(--grey-200);position:relative">' +
        '<img class="ins-card-img" src="' + it.img + '" alt="" draggable="false" style="position:absolute;height:100%;width:100%;inset:0;object-fit:cover;object-position:center top">' +
      '</div>';
    return a;
  }
  [true, false, true].forEach(function (clone) {
    INS.forEach(function (it, i) { insTrack.appendChild(insCard(it, i, clone)); });
  });

  /* ── 1. 섹션 리빌: 10% 보이면 아래에서 24px 올라오며 0.7초 페이드 ── */
  var revealIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
  }, { threshold: .1 });
  document.querySelectorAll('[data-screen-label]').forEach(function (el) {
    if (el.hasAttribute('data-no-reveal')) return;
    el.classList.add('reveal');
    revealIO.observe(el);
  });

  /* ── 공통: 카드 순차 등장 (rootMargin 아래쪽 -60px / -40px) ── */
  function stagger(sel, cls, stepMs, bottomMargin) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var t = e.target;
        if (stepMs) setTimeout(function () { t.classList.add(cls); }, stepMs * parseInt(t.dataset.idx || '0', 10));
        else t.classList.add(cls);
        io.unobserve(t);
      });
    }, { threshold: 0, rootMargin: '0px 0px ' + bottomMargin + 'px 0px' });
    document.querySelectorAll(sel).forEach(function (el) { io.observe(el); });
  }
  stagger('.svc-card', 'svc-revealed', 0, -60);      // 지연은 카드 transition-delay(0/.12/.24s)
  stagger('.wg-card', 'is-visible', 80, -60);
  stagger('.ins-card-new', 'ins-revealed', 70, -40);

  /* ── 2. 작업물 롤링 (사용자 요청으로 원본에서 변경):
          줄마다 위·아래 번갈아 계속 흘러가는 무한 루프(초당 FLOW px) + 원본 스크롤 패럴랙스(speed px / 1.5화면)를 더함 ── */
  var W = [150, 200, 250, 0, 0], H = [0, -20, -40, 0, 0];
  var FLOW = [26, 20, 30, 22, 28];            // 초당 이동 px
  var DIR = [1, -1, 1, -1, 1];                // 1 = 위로, -1 = 아래로 (번갈아 교차)
  var pwCols = pwGrid ? pwGrid.children : [];
  var phase = [0, 0, 0, 0, 0], setH = [], lastT = 0, wallOn = true;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function measure() {
    for (var r = 0; r < pwCols.length; r++) {
      var k = pwCols[r].children;
      setH[r] = k[3].offsetTop - k[0].offsetTop;   // 타일 3장 한 묶음 높이(간격 포함)
    }
  }
  function wall() {
    var mobile = window.innerWidth <= 767;
    var p = clamp(window.scrollY / (1.5 * window.innerHeight), 0, 1);
    for (var r = 0; r < pwCols.length; r++) {
      var speed = mobile ? W[r] : D.wall[r].speed;
      var y = (mobile ? H[r] : 0) - speed * Math.max(0, p);
      var m = setH[r] ? ((phase[r] % setH[r]) + setH[r]) % setH[r] : 0;
      pwCols[r].style.transform = 'translate3d(0, ' + (y - setH[r] - m) + 'px, 0)';
    }
  }
  function wallLoop(now) {
    var dt = lastT ? Math.min(.05, (now - lastT) / 1000) : 0;
    lastT = now;
    if (wallOn && !still) for (var r = 0; r < pwCols.length; r++) phase[r] += DIR[r] * FLOW[r] * dt;
    if (wallOn) wall();
    requestAnimationFrame(wallLoop);
  }
  if (pwGrid) {
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    new IntersectionObserver(function (es) { wallOn = es[0].isIntersecting; }).observe(pwGrid.parentNode);
    requestAnimationFrame(wallLoop);
  }

  /* ── 3. 선택 이유: 화면 가운데(50%)에 가장 가까운 줄이 활성
          + 마지막 고정 줄 위치로 body 배경 rgb(10)→rgb(255) smoothstep ── */
  var rows = Array.prototype.slice.call(document.querySelectorAll('#wtRows .wt-row'));
  var active = -1;
  function setActive(i) {
    if (i === active) return;
    active = i;
    rows.forEach(function (row, k) {
      var on = k === i;
      var img = row.querySelector('.wt-card-img'), txt = row.querySelector('.wt-text');
      img.style.transform = on ? 'scale(1)' : 'scale(0.9)';
      img.style.opacity = on ? 1 : .55;
      img.style.filter = on ? 'none' : 'saturate(.75)';
      txt.style.opacity = on ? 1 : 0;
      txt.style.transform = on ? 'translateY(0)' : 'translateY(12px)';
    });
  }
  function why() {
    if (!rows.length) return;
    var mid = .5 * window.innerHeight, best = 0, dist = Infinity;
    rows.forEach(function (row, k) {
      var r = row.getBoundingClientRect();
      var d = Math.abs(r.top + r.height / 2 - mid);
      if (d < dist) { dist = d; best = k; }
    });
    setActive(best);
    var last = rows[rows.length - 1].getBoundingClientRect();
    var t = clamp((120 - last.top) / (BG_RANGE * window.innerHeight), 0, 1);
    var e = t * t * (3 - 2 * t);
    var s = Math.round(10 + 245 * e);
    bgT = t;
    document.body.style.background = 'rgb(' + s + ',' + s + ',' + s + ')';
    lastTxt.forEach(function (el) { el.style.opacity = 1 - e; });   // 흰 글씨는 배경이 밝아지는 만큼 사라짐
  }

  /* 배경 전환 (사용자 요청으로 원본에서 변경): 마지막 줄 고정이 풀리는 순간(top 120)부터 0.2화면 동안 검정→흰색.
     성과 수치 제목은 배경 전환이 시작될 때 화면 아래로 들어오도록 섹션 위 여백을 화면 높이에 맞춰 계산 */
  var BG_RANGE = .2;
  var lastTxt = rows.length ? Array.prototype.slice.call(rows[rows.length - 1].querySelectorAll('.wt-text > *')) : [];
  function fitKpiGap() {
    var sec = kpiSec && kpiSec.querySelector('section'), wt = document.getElementById('wtRows');
    if (!sec || !wt || !rows.length) return;
    var vh = window.innerHeight, y = window.scrollY;
    var cur = parseFloat(sec.style.paddingTop) || 100;
    var unpinTop = wt.getBoundingClientRect().bottom + y - rows[rows.length - 1].offsetHeight;  // 고정이 풀린 뒤 마지막 줄 위치
    var h2 = kpiSec.querySelector('h2').getBoundingClientRect().top + y;
    var d0 = h2 - unpinTop - (cur - 100);
    var extra = Math.max(0, vh - 120 - d0);   // 배경 전환이 시작될 때 제목이 화면 아래 끝에서 등장
    sec.style.paddingTop = (100 + extra) + 'px';
  }

  /* ── 4. 성과 수치 (사용자 요청으로 원본에서 변경):
          배경 전환이 시작되고 제목이 화면 92% 위로 들어오면 시작.
          제목 → 숫자 4개를 0.22초 간격으로 0.9초 페이드업, 숫자는 등장과 함께 1.2초 카운트업 ── */
  function countUp(el, dur) {
    var to = parseFloat(el.dataset.value), suf = el.dataset.suffix || '', pre = el.dataset.prefix || '';
    var t0 = performance.now();
    (function tick(now) {
      var n = Math.min(1, (now - t0) / dur);
      var v = n < 1 ? to * (1 - Math.pow(1 - n, 3)) : to;
      el.textContent = pre + (suf === '×' ? v.toFixed(1) : Math.round(v)) + suf;
      if (n < 1) requestAnimationFrame(tick);
    })(t0);
  }
  var kpiSec = document.getElementById('kpiSec'), kpiDone = !kpiSec, bgT = 0;
  var kpiSteps = kpiSec ? kpiSec.querySelectorAll('.kpi-step') : [];
  function kpi() {
    if (kpiDone) return;
    var r = kpiSec.getBoundingClientRect(), vh = window.innerHeight;
    var h = kpiSec.querySelector('h2').getBoundingClientRect();
    if (!((bgT > 0 && h.top < .92 * vh) || r.top < 0)) return;
    kpiDone = true;
    Array.prototype.forEach.call(kpiSteps, function (el, i) {
      setTimeout(function () {
        el.classList.add('on');
        var c = el.querySelector('.count');
        if (c) setTimeout(function () { countUp(c, 1200); }, 150);
      }, i * 220);
    });
  }

  /* ── 5. 브랜드 문장: 성과 수치 제목이 화면 위 14%에 올 때까지 clip-path 좌우 35vw → 0, easeInOutCubic
          (사용자 요청으로 원본에서 변경)
          문구는 진행 70%(1/1.4)에 다 나타나도록 opacity·12px 상승 ── */
  var tr = document.getElementById('teamReveal');
  var trClip = tr && tr.querySelector('.tr-clip'), trTitle = tr && tr.querySelector('.tr-title');
  function team() {
    if (!tr) return;
    var r = tr.getBoundingClientRect(), vh = window.innerHeight;
    // 성과 수치 제목이 화면 위 18% 지점에 닿을 때 다 열리도록 (화면 크기와 상관없이)
    var h2 = kpiSec ? kpiSec.querySelector('h2').getBoundingClientRect().top : r.top - vh;
    var endTop = (r.top - h2) + .18 * vh;
    var t = clamp((vh - r.top) / Math.max(.1 * vh, vh - endTop), 0, 1);
    var s = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    var inset = 'inset(50px ' + (35 * (1 - s)) + 'vw 30px)';
    trClip.style.clipPath = inset;
    trClip.style.webkitClipPath = inset;
    var o = Math.min(1, 1.4 * s);
    trTitle.style.opacity = o;
    trTitle.style.transform = 'translateY(' + (1 - o) * 12 + 'px)';
  }

  /* ── 6. GNB: 아래로 6px 넘게 스크롤하면 숨김, 위로 올리면 등장(80px 이하 항상 보임)
          40px 넘으면 배경, 화면 위 100px 지점이 라이트 섹션이면 흰 테마 ── */
  var nav = document.getElementById('gnb');
  var navLinks = nav.querySelector('.nav-links');
  var logoW = nav.querySelector('.logo-w'), logoB = nav.querySelector('.logo-b');
  var LIGHT = ['03 KPI', '03b Team Reveal', '04 Work', '05 Clients', '07 Insights', '08 FAQ', '09 Footer'];
  var lastY = window.scrollY, hidden = false, light = false, solid = false;
  function navUpdate() {
    var y = window.scrollY, d = y - lastY;
    if (y < 80) hidden = false; else if (d > 6) hidden = true; else if (d < -6) hidden = false;
    solid = y > 40;
    var el = document.elementFromPoint(window.innerWidth / 2, 100);
    var sec = el && el.closest('[data-screen-label]');
    if (sec) {
      var lab = sec.getAttribute('data-screen-label') || '';
      light = LIGHT.some(function (l) { return lab.indexOf(l) === 0; });
    }
    nav.style.transform = 'translateY(' + (hidden ? '-100%' : '0') + ')';
    nav.style.background = solid ? (light ? 'var(--bg)' : 'var(--bg-dark)') : 'transparent';
    nav.style.color = light ? 'var(--fg-1)' : 'var(--fg-on-dark-1)';
    navLinks.style.color = light ? 'rgba(10,10,10,.85)' : 'rgba(255,255,255,.85)';
    logoW.style.opacity = light ? 0 : 1;
    logoB.style.opacity = light ? 1 : 0;
    lastY = y;
  }

  /* ── 7. 하단 플로팅 바 → 마무리 섹션에서 인라인 바로 교체 ── */
  var bar = document.getElementById('floatBar');
  var dock = document.getElementById('inlineDock');
  var anchor = document.getElementById('sticky-inline-anchor');
  var whySec = document.querySelector('[data-screen-label="02b Why Toktok"]');
  function floatBar() {
    var vh = window.innerHeight;
    var reached = anchor.getBoundingClientRect().top <= vh - 28;
    var show = window.scrollY > 80 && !reached;
    bar.style.opacity = show ? 1 : 0;
    bar.style.pointerEvents = show ? 'auto' : 'none';
    bar.style.transform = 'translateX(-50%) translateY(' + (show ? 0 : 6) + 'px)';
    if (whySec) bar.dataset.theme = whySec.getBoundingClientRect().bottom > vh - 28 - 39 ? 'light' : 'dark';
    dock.style.opacity = reached ? 1 : 0;
    dock.style.pointerEvents = reached ? 'auto' : 'none';
  }

  /* ── 8. 가로 슬라이드 (사용자 요청으로 원본에서 변경): 끝없이 넘기기
          화살표는 항상 켜짐(카드 1장씩), 트랙패드 가로 스와이프·마우스 드래그·터치 모두 가능 ── */
  var arrows = document.querySelectorAll('.ins-arrow');
  function insStep() {
    var card = insTrack.querySelector('.ins-card-new');
    var gap = parseFloat(getComputedStyle(insTrack).columnGap) || 16;
    return card ? card.getBoundingClientRect().width + gap : 336;
  }
  function insSetW() { return insStep() * INS.length; }
  function jumpTo(x) {   // 스냅 끄고 순간이동 → 다시 켬
    insTrack.style.scrollSnapType = 'none';
    insTrack.scrollLeft = x;
    requestAnimationFrame(function () { if (!dragging) insTrack.style.scrollSnapType = ''; });
  }
  function recenter() {
    var w = insSetW(), x = insTrack.scrollLeft;
    if (x < w * .5) jumpTo(x + w);
    else if (x > w * 1.5) jumpTo(x - w);
  }
  function arrowState() {
    arrows.forEach(function (b) { b.disabled = false; b.style.color = 'var(--fg-1)'; b.style.cursor = 'pointer'; });
  }
  arrows.forEach(function (b) {
    b.addEventListener('click', function () {
      recenter();
      insTrack.scrollBy({ left: parseInt(b.dataset.dir, 10) * insStep(), behavior: 'smooth' });
    });
  });
  var insIdle;
  insTrack.addEventListener('scroll', function () {
    clearTimeout(insIdle);
    insIdle = setTimeout(function () { if (!dragging) recenter(); }, 140);
  }, { passive: true });
  // 트랙패드 가로 스와이프는 그대로 가로 스크롤 (브라우저 뒤로가기 제스처만 막음)
  insTrack.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); insTrack.scrollLeft += e.deltaX; }
  }, { passive: false });
  // 마우스로 잡고 끌기
  var dragging = false, moved = false, sx = 0, sl = 0;
  insTrack.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true; moved = false; sx = e.clientX; sl = insTrack.scrollLeft;
    insTrack.style.scrollSnapType = 'none';
    insTrack.style.cursor = 'grabbing';
  });
  window.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - sx;
    if (Math.abs(dx) > 4) moved = true;
    insTrack.scrollLeft = sl - dx;
  });
  window.addEventListener('pointerup', function () {
    if (!dragging) return;
    dragging = false;
    insTrack.style.cursor = '';
    var step = insStep(), x = insTrack.scrollLeft;
    insTrack.scrollTo({ left: Math.round(x / step) * step, behavior: 'smooth' });   // 가장 가까운 카드에 맞춤
    setTimeout(function () { insTrack.style.scrollSnapType = ''; recenter(); }, 450);
  });
  insTrack.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);
  // 시작 위치 = 가운데(원본) 묶음 첫 카드
  insTrack.style.scrollBehavior = 'auto';
  jumpTo(insSetW());
  window.addEventListener('load', function () { if (insTrack.scrollLeft < insStep()) jumpTo(insSetW()); });

  /* ── 맨 위로 ── */
  document.getElementById('toTop').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ── 스크롤 루프 (rAF 1회/프레임) ── */
  var ticking = false;
  function frame() { why(); kpi(); team(); navUpdate(); floatBar(); ticking = false; }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { fitKpiGap(); onScroll(); arrowState(); });
  window.addEventListener('load', function () { fitKpiGap(); onScroll(); });
  if (document.fonts) document.fonts.ready.then(function () { fitKpiGap(); onScroll(); });
  fitKpiGap();
  frame();
  arrowState();
})();
