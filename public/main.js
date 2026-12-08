const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.documentElement.classList.add('js');

/* 영어 서체: 영어 부분만 <x-en> 으로 감싼다 (모양은 style.css).
   바깥 <x-t> 는 flex 안에서 한 문장이 여러 칸으로 쪼개지지 않게 묶는 용도 */
// 이 서체는 . , & 같은 기호가 빈칸으로 나오므로 글자와 띄어쓰기만 감싼다
const EN = /([A-Za-z]+(?: [A-Za-z]+)*)/;
function useEnFont(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) {
    const t = walker.currentNode;
    // 상단 바(About 처럼 대문자 필요), 서비스 카드, AI 박스, 작업물은 원래 서체 그대로
    if (EN.test(t.data) && !t.parentElement.closest('script, x-en, .gnb, .areas, .craft, .work')) texts.push(t);
  }
  texts.forEach((t) => {
    const box = document.createElement('x-t');
    box.append(...t.data.split(EN).map((s, i) => {
      if (i % 2 === 0) return s;
      const en = document.createElement('x-en');
      en.textContent = s;
      return en;
    }));
    t.replaceWith(box);
  });
}
useEnFont(document.body);

/* 등장 */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.15 });
$$('.rise').forEach((el) => io.observe(el));

/* 작업물 (목록은 works.js): 카드가 하나씩 올라오고, 마우스를 올린 카드가 펼쳐진다 */
const CAT = { identity: 'BRAND IDENTITY', creative: 'BRAND CREATIVE', pr: 'PR & MEDIA', awards: 'BRAND AWARDS' };
const MAX = 5; // 한 번에 보여줄 카드 수. 나머지는 Works 페이지에서
const refs = $('#refs');

function setCat(cat) {
  const list = (window.BGO_WORKS || []).filter((w) => cat === 'all' || w.cat === cat).slice(0, MAX);
  refs.innerHTML = `<ul class="acc" style="--n:${list.length}">${list.map((w, i) => `
    <li class="acc__item${i ? '' : ' is-on'}" style="--i:${i}" tabindex="0">
      <div class="acc__tab" aria-hidden="true"><b>${w.title}</b><span>0${i + 1}</span></div>
      <div class="acc__body">
        <div class="acc__text"><span>${CAT[w.cat]}</span><h3>${w.title}</h3><p>${w.desc}</p></div>
        <div class="acc__img"><img src="${w.thumb}" alt="${w.title} 컨셉 시안" loading="lazy" width="720" height="480"></div>
      </div>
    </li>`).join('')}</ul>`;

  const items = [...refs.querySelectorAll('.acc__item')];
  const openItem = (item) => items.forEach((li) => li.classList.toggle('is-on', li === item));
  items.forEach((li) => ['mouseenter', 'focus', 'click'].forEach((type) => li.addEventListener(type, () => openItem(li))));
  io.observe(refs.firstElementChild); // 화면에 보이면 .in 이 붙으면서 하나씩 올라온다
  $$('#filters button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === cat)));
}
$$('#filters button').forEach((b) => b.addEventListener('click', () => setCat(b.dataset.cat)));
// 서비스 카드의 '레퍼런스 보기'는 해당 분류로 걸러서 보여준다
$$('.area[data-go]').forEach((a) => a.addEventListener('click', () => setCat(a.dataset.go)));
setCat('all');

/* branding + go = brandingo */
const name = $('#about');
const wA = $('.nw--a');
const wB = $('.nw--b');
const plus = $('.nw--plus');
const g1 = $('.g1');
let dx = 0;

/* 차별성: 흩어진 다섯 업체의 말 → 브랜딩고 하나. [x, y, 회전] 위치는 대화 영역 크기 대비 비율 */
const why = $('#why');
const chat = $('#chat');
const msgs = $$('.msg');
const one = $('.one');
const SPOT = [[-0.33, -0.24, -6], [0.31, -0.3, 5], [0.01, 0.02, -2], [-0.3, 0.3, 4], [0.33, 0.24, -5]];
let cw = 0;
let ch = 0;

function measure() {
  wA.style.transform = wB.style.transform = '';
  dx = g1.getBoundingClientRect().left - $('.g2').getBoundingClientRect().left;
  cw = chat.clientWidth;
  ch = chat.clientHeight;
}

const gnb = $('#gnb');
const heroBg = $('#heroBg');
const themed = $$('[data-theme]');

function frame() {
  const vh = innerHeight;

  // 상단 바 색: 지금 바 아래에 있는 섹션 기준
  const under = themed.find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= 36 && r.bottom > 36;
  });
  gnb.classList.toggle('is-light', under?.dataset.theme === 'light');
  gnb.classList.toggle('is-dark', under?.dataset.theme === 'dark' && scrollY > 40);

  if (still) {
    setMerge(1);
    why.classList.add('is-one');
    return;
  }

  if (scrollY < vh) heroBg.style.transform = `translateY(${scrollY * 0.18}px) scale(${1 + scrollY / vh * 0.06})`;

  const r = name.getBoundingClientRect();
  setMerge(ease(clamp((clamp(-r.top / (r.height - vh)) - 0.12) / 0.5)));

  const w = why.getBoundingClientRect();
  if (w.top < vh && w.bottom > 0) setGather(clamp((vh * 0.4 - w.top) / (w.height - vh * 0.4)));
}

function setMerge(t) {
  wA.style.transform = `translateX(${-dx / 2 * t}px)`;
  wB.style.transform = `translateX(${dx / 2 * t}px)`;
  plus.style.opacity = 1 - clamp(t * 2.2);
  g1.style.opacity = 1 - clamp((t - 0.75) * 4);
  name.classList.toggle('is-done', t > 0.98);
}

function setGather(p) {
  const g = ease(clamp((p - 0.42) / 0.28));
  msgs.forEach((m, i) => {
    const [x, y, rot] = SPOT[i];
    const show = ease(clamp((p - i * 0.06) / 0.14));
    const k = 1 - g;
    const s = (0.88 + 0.12 * show) * (1 - 0.3 * g);
    m.style.transform = `translate(-50%, -50%) translate(${x * cw * k}px, ${(y * ch * k) + 30 * (1 - show)}px) rotate(${rot * k}deg) scale(${s})`;
    m.style.opacity = show * (1 - clamp((g - 0.7) / 0.2));
  });
  const o = ease(clamp((p - 0.6) / 0.12));
  one.style.opacity = o;
  one.style.transform = `translate(-50%, -50%) scale(${0.82 + 0.18 * o})`;
  why.classList.toggle('is-one', p > 0.6);
}

let queued = false;
const request = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; frame(); });
};
addEventListener('scroll', request, { passive: true });
addEventListener('resize', () => { measure(); request(); });
measure();
frame();
document.fonts.ready.then(() => { measure(); frame(); });
