/* About 페이지 전용 스크립트. 공통 동작은 sub.js */
(() => {
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v) => Math.min(1, Math.max(0, v));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 히어로 모자이크: 6줄 x 4장 */
const IMGS = ['noa_image', 'id_guide', 'drink', 'noa_landing', 'coffee', 'award_trophy', 'skincare', 'noa_detail', 'pr_studio', 'id_bakery', 'app', 'noa_film', 'award_badge', 'pr_news', 'noa_logo'];
const mosaic = $('#mosaic');
mosaic.innerHTML = Array.from({ length: 6 }, (_, c) =>
  `<div>${Array.from({ length: 4 }, (_, r) => `<img src="img/ref_${IMGS[(c * 4 + r) % IMGS.length]}.jpg" alt="">`).join('')}</div>`).join('');

/* 흐르는 띠: 한 벌 더 붙여 끊김 없이 돌린다 */
if (!still) {
  $$('.a-row ul').forEach((ul) => {
    ul.innerHTML += ul.innerHTML + ul.innerHTML + ul.innerHTML;
  });
}

/* 브랜딩고 소개 카드: 끝없이 넘기기 (화살표 · 가로 스와이프 · 마우스 드래그)
   카드 묶음을 앞뒤로 하나씩 더 붙이고, 끝에 가까워지면 가운데 묶음의 같은 자리로 옮긴다 */
const track = $('#insTrack');
const cards = [...track.children];
const copy = () => cards.map((card) => {
  const c = card.cloneNode(true);
  c.setAttribute('aria-hidden', 'true');
  c.tabIndex = -1;
  return c;
});
track.prepend(...copy());
track.append(...copy());

const step = () => cards[0].getBoundingClientRect().width + 16;
let dragging = false;
let moved = false;
let startX = 0;
let startLeft = 0;
let idle;

function jump(x) {
  track.style.scrollSnapType = 'none';
  track.scrollLeft = x;
  requestAnimationFrame(() => { if (!dragging) track.style.scrollSnapType = ''; });
}
function recenter() {
  const w = step() * cards.length;
  if (track.scrollLeft < w * 0.5) jump(track.scrollLeft + w);
  else if (track.scrollLeft > w * 1.5) jump(track.scrollLeft - w);
}
$$('.a-ins button').forEach((b) => b.addEventListener('click', () => {
  recenter();
  track.scrollBy({ left: Number(b.dataset.dir) * step(), behavior: still ? 'auto' : 'smooth' });
}));
track.addEventListener('scroll', () => {
  clearTimeout(idle);
  idle = setTimeout(() => { if (!dragging) recenter(); }, 140);
}, { passive: true });
track.addEventListener('pointerdown', (e) => {
  moved = false;
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  dragging = true;
  startX = e.clientX;
  startLeft = track.scrollLeft;
  track.style.scrollSnapType = 'none';
});
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - startX;
  if (Math.abs(dx) > 4) moved = true;
  track.scrollLeft = startLeft - dx;
});
addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  track.scrollTo({ left: Math.round(track.scrollLeft / step()) * step(), behavior: still ? 'auto' : 'smooth' });
  setTimeout(() => { track.style.scrollSnapType = ''; recenter(); }, 450);
});
// 끌어서 넘긴 직후에는 카드 링크가 눌리지 않게
track.addEventListener('click', (e) => { if (moved) e.preventDefault(); }, true);
jump(step() * cards.length);
addEventListener('load', () => jump(step() * cards.length));

/* 스크롤 연동 */
const reasons = $$('#reasons li');
const big = $('#big');
const bar = $('#bar');
const end = $('#end');

function frame() {
  const vh = innerHeight;

  // 하단 바: 첫 화면을 지나면 나오고 마무리 섹션에서는 숨긴다
  bar.classList.toggle('show', scrollY > vh * 0.7 && end.getBoundingClientRect().top > vh * 0.6);

  // 화면 가운데에 가장 가까운 이유를 켠다
  const dist = reasons.map((li) => {
    const r = li.getBoundingClientRect();
    return Math.abs(r.top + r.height / 2 - vh / 2);
  });
  const near = dist.indexOf(Math.min(...dist));
  reasons.forEach((li, i) => li.classList.toggle('on', i === near));

  if (still) return;
  mosaic.style.setProperty('--s', clamp(scrollY / (vh * 1.6)));
  const b = big.getBoundingClientRect();
  big.style.setProperty('--p', clamp((vh * 0.2 - b.top) / (b.height - vh)));
}

let queued = false;
const request = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; frame(); });
};
addEventListener('scroll', request, { passive: true });
addEventListener('resize', request);
frame();
})();
