/* About 페이지 전용 스크립트. main.js 는 메인 화면 요소가 있어야 돌아가서 따로 둔다. */

/* 문의 받을 주소가 정해지면 여기에 넣으세요. (main.js 의 CONTACT_URL 과 같은 값)
   비워두면 '문의하기' 버튼은 마무리 섹션으로 이동합니다. */
const CONTACT_URL = '';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const swipe = matchMedia('(max-width: 760px), (prefers-reduced-motion: reduce)');

document.documentElement.classList.add('js');

if (CONTACT_URL) $$('.js-contact').forEach((a) => { a.href = CONTACT_URL; });

/* 등장 */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.12 });
$$('.rise').forEach((el) => io.observe(el));

/* 01. 점 지형 */
const hero = $('#hero');
const canvas = $('#terrain');
const ctx = canvas.getContext('2d');
const labels = $$('#peaks li');
/* x: 화면 너비 비율, h: 화면 높이 대비 봉우리 높이 */
const PEAKS = [{ x: 0.14, h: 0.14 }, { x: 0.38, h: 0.19 }, { x: 0.62, h: 0.17 }, { x: 0.86, h: 0.23 }];
const DEPTH = 0.45;   // 봉우리가 서는 깊이 (0 = 먼 쪽, 1 = 가까운 쪽)
const ROWS = 46;
let W = 0;
let H = 0;
let grow = PEAKS.map(() => 0);
let active = -1;
let seen = true;

const baseY = (t) => H * (0.64 + 0.4 * Math.pow(t, 1.35));

function size() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw(time = 0) {
  ctx.clearRect(0, 0, W, H);
  const s = time / 2600;
  const gap = Math.max(7, W / 170);
  const spread = Math.max(70, W * 0.13);
  for (let r = 0; r < ROWS; r++) {
    const t = r / (ROWS - 1);
    const y0 = baseY(t);
    const alpha = 0.2 + 0.5 * t;
    for (let x = (r % 2) * gap / 2; x <= W; x += gap) {
      let y = y0 - (Math.sin(x / 140 + s + r * 0.21) + Math.sin(x / 61 - s * 0.7 + r * 0.13) * 0.5) * (5 + 12 * t);
      let lift = 0;
      let blue = false;
      for (let i = 0; i < PEAKS.length; i++) {
        if (!grow[i]) continue;
        const d = Math.hypot((x - PEAKS[i].x * W) / spread, (t - DEPTH) / 0.3);
        if (d >= 1) continue;
        const up = Math.pow(1 - d, 1.7) * PEAKS[i].h * H * grow[i];
        if (up > lift) { lift = up; blue = i === active; }
      }
      y -= lift;
      ctx.fillStyle = blue && lift > 4
        ? `rgba(91,149,255,${Math.min(1, alpha + 0.35)})`
        : `rgba(255,255,255,${Math.min(0.9, alpha + lift / H)})`;
      ctx.fillRect(x, y, 1.8, 1.8);
    }
  }
}

function setHero(p) {
  grow = PEAKS.map((_, i) => ease(clamp((p - 0.05 - i * 0.2) / 0.18)));
  active = still ? -1 : grow.reduce((last, g, i) => (g > 0.05 ? i : last), -1);
  labels.forEach((li, i) => {
    const top = baseY(DEPTH) - PEAKS[i].h * H * grow[i];
    const half = li.offsetWidth / 2 + 6;
    li.style.left = `${Math.min(W - half, Math.max(half, PEAKS[i].x * W))}px`;
    li.style.top = `${top}px`;
    li.style.opacity = grow[i];
    li.classList.toggle('on', i === active);
  });
}

new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(hero);
if (!still) {
  const loop = (time) => {
    if (seen) draw(time);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* 03. 카드: 세로로 내린 만큼 옆으로 민다 */
const cards = $('#cards');
const track = $('#track');
let travel = 0;

function sizeCards() {
  if (swipe.matches) {
    travel = 0;
    cards.style.height = '';
    track.style.transform = '';
    return;
  }
  travel = Math.max(0, track.offsetWidth - cards.clientWidth);
  cards.style.height = `${innerHeight + travel}px`;
}

/* 04. 하나의 톤 · 06. 진행 순서 */
const show = $('#show');
const slides = $$('.a-slide');
const descs = $$('.a-show__desc li');
const steps = $$('#line li');

const gnb = $('#gnb');
const themed = $$('[data-theme]');
const progress = (r, vh) => clamp(-r.top / (r.height - vh));

function frame() {
  const vh = innerHeight;

  // 상단 바 색: 지금 바 아래에 있는 섹션 기준
  const under = themed.find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= 36 && r.bottom > 36;
  })?.dataset.theme;
  gnb.classList.toggle('is-light', under === 'light');
  gnb.classList.toggle('is-dark', under === 'dark' && scrollY > 40);

  if (still) {
    setHero(1);
    draw();
    return;
  }

  const h = hero.getBoundingClientRect();
  if (h.bottom > 0) setHero(progress(h, vh));

  if (travel) track.style.transform = `translateX(${-travel * progress(cards.getBoundingClientRect(), vh)}px)`;

  const n = Math.min(slides.length - 1, Math.floor(progress(show.getBoundingClientRect(), vh) * slides.length));
  slides.forEach((el, i) => el.classList.toggle('on', i === n));
  descs.forEach((el, i) => el.classList.toggle('on', i === n));

  // 화면 중간선을 지난 마지막 단계를 켠다
  const now = steps.reduce((last, li, i) => (li.getBoundingClientRect().top < vh * 0.6 ? i : last), 0);
  steps.forEach((li, i) => li.classList.toggle('on', i === now));
}

let queued = false;
const request = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; frame(); });
};
const layout = () => { size(); sizeCards(); frame(); };
addEventListener('scroll', request, { passive: true });
addEventListener('resize', layout);
layout();
document.fonts.ready.then(layout);
addEventListener('load', layout);
