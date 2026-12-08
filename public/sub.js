/* 서브 페이지(About · Service · Works · Contact) 공통. main.js 는 메인 화면 요소가 있어야 돌아가서 따로 둔다. */
(() => {
  const $$ = (s) => [...document.querySelectorAll(s)];

  document.documentElement.classList.add('js');

  /* 영어는 메인과 같은 서체로 (style.css 의 x-en). 상단 바, 작업 카드, 입력 폼, 팝업은 제외 */
  const EN = /([A-Za-z]+(?: [A-Za-z]+)*)/;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (EN.test(t.data) && !t.parentElement.closest('script, x-en, .gnb, .refs, form, dialog, .btm, .sticky-float-bar')) texts.push(t);
  }
  texts.forEach((t) => {
    const box = document.createElement('x-t');
    box.append(...t.data.split(EN).map((s, i) => {
      if (i % 2 === 0) return s;
      // 이 서체는 소문자 모양뿐이라 AI, SNS 같은 대문자 표기는 원래 서체로 둔다
      if (s !== 'BRANDINGO' && s === s.toUpperCase()) return s;
      const en = document.createElement('x-en');
      en.textContent = s;
      return en;
    }));
    t.replaceWith(box);
  });

  /* 등장 */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  $$('.rise').forEach((el) => io.observe(el));

  /* 상단 바 색: 지금 바 아래에 있는 섹션 기준 */
  const gnb = document.getElementById('gnb');
  const themed = $$('[data-theme]');
  const paint = () => {
    const under = themed.find((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= 36 && r.bottom > 36;
    })?.dataset.theme;
    gnb.classList.toggle('is-light', under === 'light');
    gnb.classList.toggle('is-dark', under === 'dark' && scrollY > 40);
  };
  addEventListener('scroll', paint, { passive: true });
  addEventListener('resize', paint);
  paint();
})();
