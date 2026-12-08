/* About 페이지 전용 스크립트. main.js 는 메인 화면 요소가 있어야 돌아가서 따로 둔다. */

/* 문의 받을 주소가 정해지면 여기에 넣으세요. (main.js 의 CONTACT_URL 과 같은 값)
   비워두면 '프로젝트 문의' 버튼은 마무리 섹션으로 이동합니다. */
const CONTACT_URL = '';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const mix = (a, b, t) => a + (b - a) * t;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.documentElement.classList.add('js');

if (CONTACT_URL) $$('.js-contact').forEach((a) => { a.href = CONTACT_URL; });

/* 푸터 영어는 메인과 같은 서체로 (style.css 의 x-en) */
$$('.foot small').forEach((el) => {
  el.innerHTML = el.textContent.replace(/[A-Za-z]+(?: [A-Za-z]+)*/g, '<x-en>$&</x-en>');
});

/* 등장 */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.12 });
$$('.rise').forEach((el) => io.observe(el));

/* 가로 롤링: 목록을 화면보다 넓게 채운 뒤 한 번 더 복제해 끊김 없이 돌린다.
   화면 밖에서는 멈춘다. */
const pause = new IntersectionObserver((entries) => {
  entries.forEach((e) => e.target.classList.toggle('is-paused', !e.isIntersecting));
});
if (!still) {
  $$('[data-marquee]').forEach((box) => {
    const list = box.firstElementChild;
    const items = [...list.children];
    const width = items.reduce((sum, li) => sum + li.offsetWidth, 0) || 1;
    const times = Math.max(1, Math.ceil(Math.max(screen.width, innerWidth) / width));
    // 절반(times 벌)만큼 흐르면 처음과 똑같아지도록 times * 2 벌을 만든다
    for (let i = 1; i < times * 2; i++) {
      items.forEach((li) => {
        const c = li.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        list.append(c);
      });
    }
    box.classList.add('is-rolling');
    pause.observe(box);
  });
}

/* 06. 제작 과정: 가운데에 온 단계에 맞춰 왼쪽 화면을 바꾼다 */
const view = $('#screen');
const steps = $$('#steps li');
const stepIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const i = steps.indexOf(e.target);
    view.dataset.step = i;
    steps.forEach((s, n) => s.classList.toggle('on', n === i));
  });
}, { rootMargin: '-55% 0px -40% 0px' });
steps.forEach((s) => stepIO.observe(s));

/* 03. branding + go = brandingo */
const nameSec = $('#aName');
const wA = $('.nw--a');
const wB = $('.nw--b');
const plus = $('.nw--plus');
const g1 = $('.g1');
const art = $('#nameArt');
const trail = $('#nameTrail');
let dx = 0;

function setName(p) {
  const t = ease(clamp((p - 0.18) / 0.45));
  wA.style.transform = `translateX(${-dx / 2 * t}px)`;
  wB.style.transform = `translateX(${dx / 2 * t}px)`;
  plus.style.opacity = 1 - clamp(t * 2.2);
  g1.style.opacity = 1 - clamp((t - 0.75) * 4);
  trail.style.transform = `scaleX(${clamp(p / 0.82)})`;
  art.style.opacity = 0.25 + 0.75 * t;
  art.style.transform = `translate(${mix(-9, 0, p)}vw, ${mix(14, 0, p)}vh)`;
  nameSec.classList.toggle('is-done', t > 0.98);
}

/* 05. 흩어진 업체 → 브랜딩고. 좌표는 무대 크기 대비 비율 [x, y, 회전] */
const join = $('#join');
const stage = $('#stage');
const svg = $('#lines');
const core = $('#core');
const vendors = $$('.a-join__vendors li');
const SPOT = [[-0.35, -0.27, -7], [0.33, -0.31, 6], [-0.38, 0.17, 5], [0.37, 0.13, -6], [0.02, 0.36, 3]];
const NS = 'http://www.w3.org/2000/svg';
const line = (cls) => {
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('class', cls);
  if (cls === 'link') path.setAttribute('pathLength', '1'); // 선 긋기 효과용 (점선에는 붙이지 않는다)
  svg.append(path);
  return path;
};
const loose = vendors.map(() => line('loose'));
const links = vendors.map(() => line('link'));
let sw = 0;
let sh = 0;
let half = [];

function setJoin(p) {
  const draw = ease(clamp((p - 0.16) / 0.3));  // 선이 가운데로 이어지고
  const pull = ease(clamp((p - 0.5) / 0.26));  // 업체들이 가운데로 모인다
  const cx = sw / 2;
  const cy = sh / 2;
  const pos = vendors.map((_, i) => {
    const [x, y] = SPOT[i];
    // 좁은 화면에서 글자가 밖으로 나가지 않게 제한
    const limit = Math.max(0, sw / 2 - half[i]);
    const px = Math.max(-limit, Math.min(limit, x * sw));
    return [cx + px * (1 - pull), cy + y * sh * (1 - pull)];
  });
  vendors.forEach((v, i) => {
    const [x, y] = pos[i];
    v.style.transform = `translate(-50%, -50%) translate(${x - cx}px, ${y - cy}px) rotate(${SPOT[i][2] * (1 - draw)}deg) scale(${1 - 0.6 * pull})`;
    v.style.opacity = 1 - clamp((pull - 0.55) / 0.35);

    const [nx, ny] = pos[(i + 2) % pos.length];
    loose[i].setAttribute('d', `M${x} ${y} Q${cx + (i % 2 ? 140 : -140)} ${cy + (i % 3 - 1) * 120} ${nx} ${ny}`);
    loose[i].style.opacity = 1 - draw;

    links[i].setAttribute('d', `M${x} ${y} C${x} ${mix(y, cy, 0.7)} ${mix(x, cx, 0.4)} ${cy} ${cx} ${cy}`);
    links[i].style.strokeDasharray = '1 1';
    links[i].style.strokeDashoffset = 1 - draw;
    links[i].style.opacity = draw ? 1 - clamp((pull - 0.7) / 0.3) : 0;
  });
  const o = ease(clamp((p - 0.42) / 0.32));
  core.style.opacity = o;
  core.style.transform = `translate(-50%, -50%) scale(${0.3 + 0.7 * o})`;
  join.classList.toggle('is-one', p > 0.62);
}

/* 02 · 07: 화면에 들어온 만큼 선과 글자를 채운다 */
const path = $('#path');
const values = $$('#values li');

function measure() {
  wA.style.transform = wB.style.transform = '';
  dx = g1.getBoundingClientRect().left - $('.g2').getBoundingClientRect().left;
  sw = stage.clientWidth;
  sh = stage.clientHeight;
  half = vendors.map((v) => v.offsetWidth / 2);
  svg.setAttribute('viewBox', `0 0 ${sw} ${sh}`);
}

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
  gnb.classList.toggle('is-blue', under === 'blue');
  gnb.classList.toggle('is-dark', under === 'dark' && scrollY > 40);

  if (still) {
    setName(1);
    // 움직임을 줄인 설정: 업체와 브랜딩고가 선으로 연결된 상태로 고정
    setJoin(0.46);
    core.style.opacity = 1;
    core.style.transform = 'translate(-50%, -50%) scale(.55)';
    path.style.setProperty('--p', 1);
    values.forEach((li) => li.style.setProperty('--p', 1));
    return;
  }

  const n = nameSec.getBoundingClientRect();
  if (n.top < vh && n.bottom > 0) setName(progress(n, vh));

  const j = join.getBoundingClientRect();
  if (j.top < vh && j.bottom > 0) setJoin(progress(j, vh));

  const pr = path.getBoundingClientRect();
  path.style.setProperty('--p', clamp((vh * 0.85 - pr.top) / (vh * 0.6)));

  values.forEach((li) => {
    const r = li.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) li.style.setProperty('--p', clamp((vh * 0.92 - r.top) / (vh * 0.42)));
  });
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
