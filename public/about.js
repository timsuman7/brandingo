/* About 페이지 전용 스크립트. main.js 는 메인 화면 요소가 있어야 돌아가서 따로 둔다. */

/* 문의 받을 주소가 정해지면 여기에 넣으세요. (main.js 의 CONTACT_URL 과 같은 값)
   비워두면 문의 버튼은 마무리 섹션으로 이동합니다. */
const CONTACT_URL = '';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v) => Math.min(1, Math.max(0, v));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.documentElement.classList.add('js');

if (CONTACT_URL) $$('.js-contact').forEach((a) => { a.href = CONTACT_URL; });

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

/* 영어는 메인과 같은 서체로 (style.css 의 x-en). 상단 바와 작업 카드는 제외 */
const EN = /([A-Za-z]+(?: [A-Za-z]+)*)/;
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
const texts = [];
while (walker.nextNode()) {
  const t = walker.currentNode;
  if (EN.test(t.data) && !t.parentElement.closest('script, x-en, .gnb, .refs')) texts.push(t);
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

/* 스크롤 연동 */
const gnb = $('#gnb');
const themed = $$('[data-theme]');
const reasons = $$('#reasons li');
const big = $('#big');
const bar = $('#bar');
const end = $('#contact');

function frame() {
  const vh = innerHeight;

  const under = themed.find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= 36 && r.bottom > 36;
  })?.dataset.theme;
  gnb.classList.toggle('is-light', under === 'light');
  gnb.classList.toggle('is-dark', under === 'dark' && scrollY > 40);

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
