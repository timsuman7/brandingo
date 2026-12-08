/* 하단: 플로팅 바 → 마무리 자리에 내려앉기, 맨 위로 버튼 */
(() => {
  document.getElementById('toTop').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

  const bar = document.querySelector('.sticky-float-bar');
  if (!bar) return; // Contact 는 마무리 섹션 없이 푸터만
  const dock = document.getElementById('inlineDock');
  const anchor = document.getElementById('sticky-inline-anchor');
  const themed = [...document.querySelectorAll('main [data-theme]')];

  const paint = () => {
    const reached = anchor.getBoundingClientRect().top <= innerHeight - 28;
    const show = scrollY > 80 && !reached;
    bar.style.opacity = show ? 1 : 0;
    bar.style.pointerEvents = show ? 'auto' : 'none';
    bar.style.visibility = show ? 'visible' : 'hidden';
    bar.style.transform = `translateX(-50%) translateY(${show ? 0 : 6}px)`;
    // 어두운 섹션 위에서는 흰 바, 밝은 섹션 위에서는 검은 바
    const y = innerHeight - 67;
    const under = themed.find((s) => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
    bar.dataset.theme = under?.dataset.theme === 'dark' ? 'light' : 'dark';
    dock.style.opacity = reached ? 1 : 0;
    dock.style.pointerEvents = reached ? 'auto' : 'none';
  };
  addEventListener('scroll', paint, { passive: true });
  addEventListener('resize', paint);
  new ResizeObserver(paint).observe(document.body);
  paint();
})();
