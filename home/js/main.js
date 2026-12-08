/* =========================================================
   BRANDINGO — main motion
   GSAP + ScrollTrigger + Lenis (CDN, 빌드 없음)
   ========================================================= */
(() => {
	'use strict';

	const $ = (s, c = document) => c.querySelector(s);
	const $$ = (s, c = document) => [...c.querySelectorAll(s)];
	const root = document.documentElement;
	const body = document.body;
	const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;

	if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
	window.scrollTo(0, 0);
	root.dataset.theme = 'light';

	/* ---------- 글자 분리 (단어 단위로 줄바꿈 유지) ---------- */
	$$('[data-split]').forEach((el) => {
		const text = el.textContent.trim();
		el.textContent = '';
		text.split(' ').forEach((word, wi, arr) => {
			const w = document.createElement('span');
			w.className = 'w';
			[...word].forEach((c) => {
				const ch = document.createElement('span');
				ch.className = 'ch';
				ch.textContent = c;
				w.appendChild(ch);
			});
			el.appendChild(w);
			if (wi < arr.length - 1) el.appendChild(document.createTextNode(' '));
		});
	});

	/* ---------- 모션 감소: 정적으로 보여주고 끝 ---------- */
	if (REDUCED || !window.gsap) {
		body.classList.remove('is-loading');
		const l = $('.loader'); if (l) l.remove();
		return;
	}

	gsap.registerPlugin(ScrollTrigger);
	ScrollTrigger.config({ ignoreMobileResize: true });

	/* ---------- Lenis ---------- */
	const lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
	lenis.on('scroll', ScrollTrigger.update);
	gsap.ticker.add((t) => lenis.raf(t * 1000));
	gsap.ticker.lagSmoothing(0);
	lenis.stop();

	/* ---------- 헤더 테마 / 숨김 ---------- */
	const gnb = $('.gnb');
	const setTheme = (t) => { if (root.dataset.theme !== t) root.dataset.theme = t; };
	lenis.on('scroll', ({ scroll, direction }) => {
		gnb.classList.toggle('is-hidden', direction === 1 && scroll > 240);
	});

	/* ---------- 커서 ---------- */
	if (FINE) {
		const cur = $('.cursor');
		const txt = $('.cursor__txt');
		const xTo = gsap.quickTo(cur, 'x', { duration: 0.5, ease: 'power3' });
		const yTo = gsap.quickTo(cur, 'y', { duration: 0.5, ease: 'power3' });
		addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); cur.classList.add('is-on'); }, { passive: true });
		document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
		document.addEventListener('pointerover', (e) => {
			const lab = e.target.closest('[data-cursor]');
			const link = e.target.closest('a, button, .svc__row');
			cur.classList.toggle('is-label', !!lab);
			cur.classList.toggle('is-link', !lab && !!link);
			if (lab) txt.textContent = lab.dataset.cursor;
		});
	}

	/* ---------- 유틸: 핀 컨테이너 기준 레이아웃 좌표 (transform 무시) ---------- */
	const pin = $('.scene__pin');
	const sig = $('.sig');
	const sigIn = $('.sig__in');
	const idot = $('.t-idot');
	function posIn(el, anc) {
		let x = 0, y = 0, n = el;
		while (n && n !== anc) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
		return { x, y, w: el.offsetWidth, h: el.offsetHeight };
	}
	const U = () => idot.offsetWidth;
	const C = (el) => { const p = posIn(el, pin); return { x: p.x + p.w / 2, y: p.y + p.h / 2, s: p.w }; };
	const TX = (el) => () => C(el).x - U() / 2;
	const TY = (el, off = 0) => () => C(el).y - U() / 2 + (typeof off === 'function' ? off() : off);
	const SC = (el) => () => C(el).s / U();
	function placeSig() {
		gsap.set(sig, { width: U(), height: U(), x: TX(idot)(), y: TY(idot)(), scale: 1 });
	}

	/* =========================================================
	   LOADER → HERO INTRO
	   ========================================================= */
	const loader = $('.loader');
	const ldot = $('.loader__dot');
	const lbar = $('.loader__bar');
	const lfill = $('.loader__fill');
	const lcount = $('.loader__count b');
	const loaderMarquee = gsap.to('.loader__track', { xPercent: -50, duration: 10, ease: 'none', repeat: -1 });
	const prog = { v: 0 };
	function renderProg() {
		lcount.textContent = Math.round(prog.v);
		gsap.set(lfill, { scaleX: prog.v / 100 });
		const r = lbar.getBoundingClientRect();
		gsap.set(ldot, { x: r.left + r.width * (prog.v / 100), y: r.top + 0.5 });
	}
	renderProg();
	gsap.to(prog, { v: 86, duration: 1.7, ease: 'power2.inOut', onUpdate: renderProg });

	const heroSrcs = [...$$('.big image').map((im) => im.getAttribute('href')), './assets/img/dot.webp'];
	const imgsReady = Promise.all(heroSrcs.map((src) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = src; })));
	const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
	const minTime = new Promise((r) => setTimeout(r, 1500));

	// 인트로 전 초기 상태 — 블록 조각들이 접혀 있다가 펼쳐지며 글자가 된다
	// [조각, 펼쳐지는 기준점(SVG 좌표), 방향]  기둥은 세로(y), 볼·꼬리는 가로(x), 속공간은 가운데서(s)
	const blocks = [
		['.m-b-stem', '82 600', 'y'], ['.m-b-bowl', '164 409', 'x'], ['.m-b-hole', '329 409', 's'],
		['.m-d-stem', '1012 0', 'y'], ['.m-d-bowl', '904 409', 'x'], ['.m-d-hole', '765 409', 's'],
		['.m-g-stem', '1586 600', 'y'], ['.m-g-bowl', '1504 191', 'x'], ['.m-g-bar', '1668 518', 'x'], ['.m-g-hole', '1339 191', 's'],
	];
	blocks.forEach(([sel, o, ax]) => gsap.set(sel, { svgOrigin: o, scaleX: ax === 'y' ? 1 : 0, scaleY: ax === 'x' ? 1 : 0 }));
	gsap.set('.lt__img', { scale: 1.22, transformOrigin: '50% 50%' });
	gsap.set(['.big__label .mask > span', '.big__tag .mask > span'], { yPercent: 110 });
	gsap.set('.big__tag-line', { scaleX: 0 });
	gsap.set('.big__pt', { scale: 0 });
	gsap.set('.hero__foot', { autoAlpha: 0, y: 16 });
	gsap.set('.quick', { autoAlpha: 0, x: 30 });
	gsap.set(sig, { autoAlpha: 0 });

	Promise.all([imgsReady, fontsReady, minTime]).then(() => {
		gsap.to(prog, { v: 100, duration: 0.55, ease: 'power2.out', onUpdate: renderProg, overwrite: true, onComplete: intro });
	});

	// 새로고침 때 브라우저가 이전 스크롤 위치를 되살려도 인트로는 항상 맨 위에서
	const toTop = () => { window.scrollTo(0, 0); lenis.scrollTo(0, { immediate: true, force: true }); };

	function intro() {
		toTop();
		placeSig();
		const u = U();
		const target = { x: TX(idot)() + u / 2, y: TY(idot)() + u / 2 }; // 뷰포트 좌표 (scroll 0, pin 은 0,0)
		const tl = gsap.timeline({ onComplete: afterIntro });

		tl.to('.loader__track', { yPercent: -115, duration: 0.85, ease: 'power4.in' }, 0)
			.add(() => loaderMarquee.kill(), 0.85)
			.to(['.loader__count', '.loader__copy'], { autoAlpha: 0, duration: 0.35 }, 0)
			.to(lbar, { scaleX: 0, transformOrigin: 'right center', duration: 0.7, ease: 'power3.inOut' }, 0.1)
			.set(loader, { backgroundColor: 'rgba(245,246,248,0)' }, 0.85)

			// 블록 펼치기: 기둥이 서고 → 볼·꼬리가 뻗고 → 속공간이 열린다
			.to('.m-b-stem', { scaleY: 1, duration: 0.9, ease: 'expo.inOut' }, 0.8)
			.to('.m-d-stem', { scaleY: 1, duration: 0.9, ease: 'expo.inOut' }, 0.9)
			.to('.m-g-stem', { scaleY: 1, duration: 0.9, ease: 'expo.inOut' }, 1.0)
			.to('.m-b-bowl', { scaleX: 1, duration: 1.1, ease: 'expo.out' }, 1.4)
			.to('.m-d-bowl', { scaleX: 1, duration: 1.1, ease: 'expo.out' }, 1.5)
			.to('.m-g-bowl', { scaleX: 1, duration: 1.1, ease: 'expo.out' }, 1.6)
			.to('.m-g-bar', { scaleX: 1, duration: 1.0, ease: 'expo.out' }, 1.75)
			.to(['.m-b-hole', '.m-d-hole', '.m-g-hole'], { scaleX: 1, scaleY: 1, duration: 0.9, ease: 'expo.out', stagger: 0.08 }, 1.95)
			.to('.lt__img', { scale: 1, duration: 2.4, ease: 'expo.out', stagger: 0.08 }, 0.8)

			// 로딩바의 점이 g 뒤의 마침표가 된다
			.to(ldot, { x: target.x, duration: 1.15, ease: 'power3.inOut' }, 0.55)
			.to(ldot, { y: target.y - Math.min(220, innerHeight * 0.22), duration: 0.62, ease: 'power2.out' }, 0.55)
			.to(ldot, { y: target.y, duration: 0.53, ease: 'power2.in' }, 1.17)
			.to(ldot, { scale: u / 14, duration: 1.15, ease: 'power3.inOut' }, 0.55)
			.set(sig, { autoAlpha: 1 }, 1.7)
			.set(loader, { display: 'none' }, 1.7)
			.fromTo('.sig__core', { scaleX: 1.18, scaleY: 0.8 }, { scaleX: 1, scaleY: 1, duration: 0.9, ease: 'elastic.out(1, 0.35)' }, 1.7)

			// 텍스트
			.to('.big__label .mask > span', { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 1.7)
			.to('.big__pt', { scale: 1, duration: 0.7, ease: 'back.out(3)' }, 2.05)
			.to('.big__tag-line', { scaleX: 1, duration: 1, ease: 'expo.out' }, 1.9)
			.to('.big__tag .mask > span', { yPercent: 0, duration: 1, ease: 'expo.out' }, 2.0)
			.to('.hero__foot', { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out' }, 1.9)
			.add(() => gnb.classList.add('is-ready'), 1.8)
			.to('.quick', { autoAlpha: 1, x: 0, duration: 1, ease: 'expo.out' }, 2.0);
	}

	function afterIntro() {
		body.classList.remove('is-loading');
		loader.remove();
		buildScene();
		buildWorks();
		buildValues();
		buildContact();
		toTop();
		ScrollTrigger.refresh();
		lenis.start();
	}

	/* =========================================================
	   01 → 02  HERO 에서 STATEMENT 로 (하나의 핀 장면)
	   ========================================================= */
	let sceneST = null;
	function buildScene() {
		const anchor = $('.st-anchor');
		const sds = $$('.step .sd');
		const steps = $$('.step');
		const vw = () => innerWidth, vh = () => innerHeight;
		const big = $('.big');
		const k = () => 1668 / big.offsetWidth; // 화면 px → SVG 단위

		const tl = gsap.timeline({
			defaults: { ease: 'none' },
			scrollTrigger: {
				trigger: '.scene',
				start: 'top top',
				end: () => '+=' + vh() * 4.4,
				pin: pin,
				scrub: 1,
				invalidateOnRefresh: true,
				onUpdate: (self) => setTheme(self.progress > 0.06 ? 'dark' : 'light'),
			},
		});
		sceneST = tl.scrollTrigger;

		// 히어로 해체 — 철자들이 흩어지고 어둠이 올라온다
		tl.to(['.big__label', '.big__pt', '.big__tag', '.hero__foot'], { autoAlpha: 0, y: -40, duration: 0.35 }, 0)
			.to('.lt-b', { x: () => -vw() * 0.34 * k(), y: () => -vh() * 0.1 * k(), rotation: -28, svgOrigin: '260 300', duration: 1, ease: 'power2.in' }, 0.04)
			.to('.lt-d', { y: () => vh() * 0.9 * k(), rotation: 6, svgOrigin: '834 300', duration: 1, ease: 'power2.in' }, 0.12)
			.to('.lt-g', { x: () => vw() * 0.34 * k(), y: () => -vh() * 0.16 * k(), rotation: 32, svgOrigin: '1408 300', duration: 1, ease: 'power2.in' }, 0.07)
			.to('.lt__img', { scale: 1.18, duration: 1 }, 0)
			.fromTo('.curtain', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.85, ease: 'power2.inOut' }, 0.3)

			// bdg 의 마침표 → 문장의 마침표
			.fromTo(sig,
				{ x: TX(idot), y: TY(idot), scale: 1 },
				{ x: TX(anchor), y: TY(anchor), scale: SC(anchor), duration: 1.15, ease: 'power3.inOut' }, 0.2)

			// 문장 등장 + 채움
			.from('.statement__eyebrow span', { yPercent: 120, duration: 0.4, ease: 'power3.out' }, 0.85)
			.from('.st-text', { yPercent: 110, duration: 0.55, ease: 'power3.out', stagger: 0.12 }, 0.8)
			.to('.st-text .ch', { color: '#ffffff', duration: 0.12, stagger: 0.065 }, 1.35)

			// 서브 카피 + 4단계
			.from('.statement__sub .mask > span', { yPercent: 110, duration: 0.5, ease: 'power3.out', stagger: 0.1 }, 2.55)
			.from('.steps', { y: 70, autoAlpha: 0, duration: 0.55, ease: 'power3.out' }, 2.7);

		// 점이 BRAND. CREATE. PROMOTE. GROW. 의 마침표로 차례로 이동
		let prev = anchor;
		sds.forEach((sd, i) => {
			const t0 = 3.25 + i * 0.62;
			const lift = () => -vh() * (i === 0 ? 0.16 : 0.1);
			tl.set(prev, { scale: 1 }, t0 + 0.02)
				.to(sig, { x: TX(sd), scale: SC(sd), duration: 0.5, ease: 'power1.inOut' }, t0)
				.to(sig, { y: TY(sd, lift), duration: 0.25, ease: 'power2.out' }, t0)
				.to(sig, { y: TY(sd), duration: 0.25, ease: 'power2.in' }, t0 + 0.25)
				.to(steps[i].querySelector('strong'), { color: '#ffffff', duration: 0.2 }, t0 + 0.38)
				.to(steps[i].querySelector('span'), { color: 'rgba(255,255,255,.78)', duration: 0.2 }, t0 + 0.38)
				.fromTo(sigIn, { scaleX: 1.25, scaleY: 0.78 }, { scaleX: 1, scaleY: 1, duration: 0.18, ease: 'power2.out', immediateRender: false }, t0 + 0.5);
			prev = sd;
		});
		tl.to({}, { duration: 0.5 });
	}

	/* =========================================================
	   03 WORKS
	   ========================================================= */
	function buildWorks() {
		setThemeOn('.works', 'light');

		gsap.from('.works__title .mask > span', {
			yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.12,
			scrollTrigger: { trigger: '.works__head', start: 'top 82%' },
		});
		// 2줄을 가르는 사선 — 점에서부터 그어진다
		gsap.fromTo('.works__stroke', { rotation: 46.8, scaleX: 0, transformOrigin: '0% 50%' }, {
			scaleX: 1, duration: 1.1, ease: 'expo.inOut', delay: 0.45,
			scrollTrigger: { trigger: '.works__head', start: 'top 82%' },
		});
		gsap.to('.works__desc mark', {
			backgroundSize: '100% 100%', color: '#ffffff', duration: 1, ease: 'power3.inOut', delay: 0.3,
			scrollTrigger: { trigger: '.works__desc', start: 'top 85%' },
		});

		// 대표작 3패널 — 아래에서 열리듯
		gsap.fromTo('.feature__item', { clipPath: 'inset(100% 0% 0% 0%)' }, {
			clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.out', stagger: 0.12,
			scrollTrigger: { trigger: '.feature', start: 'top 82%' },
		});
		gsap.from('.feature__item .card__a', {
			scale: 1.35, duration: 1.8, ease: 'expo.out', stagger: 0.12,
			scrollTrigger: { trigger: '.feature', start: 'top 82%' },
		});
		gsap.from('.feature__item .card__meta, .feature__item .feature__top', {
			y: 20, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.06, delay: 0.5,
			scrollTrigger: { trigger: '.feature', start: 'top 82%' },
		});

		gsap.from('.works__more > *', { y: 24, autoAlpha: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: '.works__more', start: 'top 92%' } });
	}

	/* =========================================================
	   04 VALUES / WHAT WE MAKE
	   ========================================================= */
	function buildValues() {
		setThemeOn('.values', 'dark');
		const title = '.values__title';
		gsap.from('.values__title .vl > span', {
			yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.12,
			scrollTrigger: { trigger: title, start: 'top 80%' },
		});
		gsap.from('.glyph', {
			rotationY: 100, scale: 0.4, autoAlpha: 0, duration: 1.6, ease: 'back.out(1.5)', stagger: 0.18, delay: 0.45,
			scrollTrigger: { trigger: title, start: 'top 80%' },
		});
		gsap.fromTo('.values__line', { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: title, start: 'top 78%' } });
		gsap.from('.values__desc', { y: 30, autoAlpha: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.values__desc', start: 'top 88%' } });
		gsap.fromTo('.float--1', { y: 70, rotation: -16 }, { y: -90, rotation: -8, ease: 'none', scrollTrigger: { trigger: '.values', start: 'top bottom', end: 'center top', scrub: true } });
		gsap.fromTo('.float--2', { y: 100, rotation: 14 }, { y: -110, rotation: -4, ease: 'none', scrollTrigger: { trigger: '.values', start: 'top bottom', end: 'center top', scrub: true } });
		gsap.fromTo('.values__beams', { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: '.values', start: 'top 70%', end: 'top 10%', scrub: true } });

		// 가치 4가지
		$$('.pillar').forEach((p, i) => {
			gsap.from(p, { y: 50, autoAlpha: 0, duration: 1.1, ease: 'power3.out', delay: i * 0.1, scrollTrigger: { trigger: '.pillars', start: 'top 86%' } });
		});

		// 서비스 리스트
		gsap.from('.services__head > *', { y: 30, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: '.services', start: 'top 85%' } });
		gsap.from('.svc__row', { y: 40, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: '.svc', start: 'top 86%' } });
	}

	/* =========================================================
	   05 CONTACT — 마지막 점이 화면을 채운다
	   ========================================================= */
	let contactST = null;
	function buildContact() {
		const tl = gsap.timeline({
			defaults: { ease: 'none' },
			scrollTrigger: {
				trigger: '.contact',
				start: 'top top',
				end: () => '+=' + innerHeight * 1.4,
				pin: '.contact__pin',
				scrub: 1,
				invalidateOnRefresh: true,
				onUpdate: (self) => setTheme(self.progress > 0.42 ? 'blue' : 'dark'),
				onLeaveBack: () => setTheme('dark'),
			},
		});
		contactST = tl.scrollTrigger;
		tl.fromTo('.contact__circle', { clipPath: 'circle(9px at 50% 50%)' }, { clipPath: () => `circle(${Math.hypot(innerWidth, innerHeight) / 2 + 20}px at 50% 50%)`, duration: 1, ease: 'power1.in' }, 0)
			.to('.contact__hint', { y: -24, autoAlpha: 0, duration: 0.22, ease: 'power2.in' }, 0.1)
			.from('.marquee', { yPercent: 60, autoAlpha: 0, duration: 0.45, ease: 'power3.out' }, 0.72)
			.from('.contact h2 .mask > span', { yPercent: 110, duration: 0.45, ease: 'power3.out', stagger: 0.08 }, 0.8)
			.from(['.contact__copy .eyebrow', '.contact__desc'], { y: 30, autoAlpha: 0, duration: 0.4, ease: 'power3.out', stagger: 0.06 }, 0.85)
			.from('.cta-ball', { scale: 0, rotation: -40, duration: 0.5, ease: 'back.out(1.6)' }, 0.9)
			.from('.contact__links li', { y: 24, autoAlpha: 0, duration: 0.4, ease: 'power3.out', stagger: 0.06 }, 0.95)
			.to({}, { duration: 0.35 });

		// 무한 마키 — 스크롤 속도에 반응
		const mq = gsap.to('.marquee__track', { xPercent: -50, duration: 22, ease: 'none', repeat: -1 });
		let idle;
		lenis.on('scroll', ({ velocity }) => {
			gsap.to(mq, { timeScale: 1 + Math.min(Math.abs(velocity) * 0.25, 5), duration: 0.25, overwrite: true });
			clearTimeout(idle);
			idle = setTimeout(() => gsap.to(mq, { timeScale: 1, duration: 0.8 }), 120);
		});

		// 마그네틱 CTA
		if (FINE) {
			$$('[data-magnetic]').forEach((el) => {
				const xTo = gsap.quickTo(el, 'x', { duration: 0.9, ease: 'elastic.out(1, 0.4)' });
				const yTo = gsap.quickTo(el, 'y', { duration: 0.9, ease: 'elastic.out(1, 0.4)' });
				const zone = el.parentElement;
				zone.addEventListener('pointermove', (e) => {
					const r = el.getBoundingClientRect();
					const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
					if (Math.hypot(dx, dy) < r.width) { xTo(dx * 0.35); yTo(dy * 0.35); } else { xTo(0); yTo(0); }
				});
				zone.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
			});
		}
		setThemeOn('.foot', 'dark');

		// Contact 에선 자체 CTA 가 있으니 우측 퀵버튼은 비켜준다
		ScrollTrigger.create({
			trigger: '.contact', start: 'top 70%',
			onEnter: () => gsap.to('.quick', { autoAlpha: 0, x: 30, duration: 0.5, ease: 'power3.out', overwrite: true }),
			onLeaveBack: () => gsap.to('.quick', { autoAlpha: 1, x: 0, duration: 0.6, ease: 'expo.out', overwrite: true }),
		});
	}

	/* ---------- 섹션별 헤더 테마 ---------- */
	function setThemeOn(sel, theme) {
		ScrollTrigger.create({
			trigger: sel, start: 'top 42px', end: 'bottom 42px',
			onEnter: () => setTheme(theme), onEnterBack: () => setTheme(theme),
		});
	}

	/* ---------- 메뉴 이동 ---------- */
	function goto(key) {
		const opt = { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) };
		if (key === 'top') return lenis.scrollTo(0, opt);
		if (key === 'about' && sceneST) return lenis.scrollTo(sceneST.start + (sceneST.end - sceneST.start) * 0.5, opt);
		if (key === 'contact' && contactST) return lenis.scrollTo(contactST.end - 2, opt);
		const el = document.getElementById(key);
		if (el) lenis.scrollTo(el, { ...opt, offset: key === 'service' ? 0 : 0 });
	}
	$$('[data-goto]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); goto(a.dataset.goto); }));
	$$('.card, .contact__links a, .foot__info a').forEach((a) => a.addEventListener('click', (e) => { if (a.getAttribute('href').startsWith('#')) e.preventDefault(); }));

	/* ---------- 리사이즈 ---------- */
	let rT;
	addEventListener('resize', () => {
		clearTimeout(rT);
		rT = setTimeout(() => { if (!body.classList.contains('is-loading') && sig) gsap.set(sig, { width: U(), height: U() }); ScrollTrigger.refresh(); }, 200);
	});
})();
