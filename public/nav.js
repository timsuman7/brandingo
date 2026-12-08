/* 모든 페이지 공통: 좁은 화면의 메뉴 버튼 */
(() => {
  const gnb = document.getElementById('gnb');
  const toggle = gnb.querySelector('.gnb__toggle');
  const set = (open) => {
    gnb.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  };
  toggle.addEventListener('click', () => set(!gnb.classList.contains('is-open')));
  gnb.querySelectorAll('.gnb__menu a').forEach((a) => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  matchMedia('(min-width: 901px)').addEventListener('change', () => set(false));
})();
