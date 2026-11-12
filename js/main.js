(function () {
	'use strict';

	/* 에셋 끌어가기 차단 (파이어폭스용) */
	document.addEventListener('dragstart', function (event) {
		if (event.target.closest && event.target.closest('img, svg, video, picture, canvas')) {
			event.preventDefault();
		}
	});

	if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

	gsap.registerPlugin(ScrollTrigger);
	ScrollTrigger.config({ ignoreMobileResize: true });

	/* iOS 주소창이 접히면 pin-spacer 가 비치므로 섹션 배경색으로 채운다 */
	ScrollTrigger.addEventListener('refresh', function () {
		ScrollTrigger.getAll().forEach(function (st) {
			var spacer = st.pin && st.pin.parentNode;
			if (!spacer || !spacer.classList || !spacer.classList.contains('pin-spacer')) return;
			spacer.style.backgroundColor = window.getComputedStyle(st.pin).backgroundColor;
		});
	});

	var FIGMA_H = 1007;
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	/* 레이아웃 분기는 첫 로드 때 한 번만 정한다. 리사이즈로 CSS 임계를 넘으면 보던 섹션으로 복귀하며 다시 로드한다.
	   CSS 에 임계를 추가하면 여기에도 넣는다. */
	var LAYOUT_QUERIES = [
		'(max-width: 767px)',
		'(max-width: 1024px)',
		'(max-width: 1200px)',
		'(min-width: 768px) and (max-width: 1024px) and (orientation: portrait)'
	].map(function (q) { return window.matchMedia(q); });
	var layoutState = LAYOUT_QUERIES.map(function (mq) { return mq.matches; }).join();
	var RESTORE_KEY = 'brandingo:restore-section';

	function currentSectionId() {
		var id = '';
		Array.prototype.slice.call(document.querySelectorAll('main section[id]')).forEach(function (section) {
			if (section.getBoundingClientRect().top <= window.innerHeight * 0.3) id = section.id;
		});
		return id;
	}

	function reloadForLayout() {
		try {
			sessionStorage.setItem(RESTORE_KEY, currentSectionId());
			history.scrollRestoration = 'manual';
		} catch (e) {}
		window.location.reload();
	}

	var layoutReloading = false;
	function checkLayout() {
		if (layoutReloading) return;
		if (LAYOUT_QUERIES.map(function (mq) { return mq.matches; }).join() === layoutState) return;
		layoutReloading = true;
		reloadForLayout();
	}

	/* 리사이즈 중엔 CSS 트랜지션 끔 (.is-resizing) */
	var resizeTimer = 0;
	window.addEventListener('resize', function () {
		document.documentElement.classList.add('is-resizing');
		clearTimeout(resizeTimer);
		resizeTimer = setTimeout(function () {
			document.documentElement.classList.remove('is-resizing');
			checkLayout();
		}, 250);
	});
	window.addEventListener('orientationchange', function () {
		setTimeout(checkLayout, 300);
	});

	/* css/common.css --mpx 와 같은 식 */
	function mobileScale() {
		var w = window.innerWidth;
		if (w > 767) return 1;
		return gsap.utils.clamp(1, 1.3, 1 + (w - 375) * 0.3 / 392);
	}

	/* css/common.css --mpy — 모바일 세로 배율. 주소창 접힘에 흔들리지 않게 폭이 바뀔 때만 다시 잰다 */
	var mpyWidth = 0;
	function syncMpy() {
		var w = window.innerWidth;
		if (w === mpyWidth) return;
		mpyWidth = w;
		var s = mobileScale();
		if (w <= 767) s = Math.min(s, document.documentElement.clientHeight / 812);
		document.documentElement.style.setProperty('--mpy', s + 'px');
	}
	syncMpy();
	window.addEventListener('resize', syncMpy);

	/* ---------- Lenis (ScrollTrigger 동기화) ---------- */
	var lenis = null;
	var scrollLocked = false;
	var onLockedInput = null;
	var touchLastY = 0;
	var SCROLL_KEYS = { ArrowUp: -1, PageUp: -1, Home: -1, ArrowDown: 1, PageDown: 1, End: 1, ' ': 1, Spacebar: 1 };

	/* 잠금 중에도 입력 방향은 전달해, 반대 방향이면 전환을 되돌릴 수 있게 한다. */
	function blockWhileLocked(e) {
		if (e.type === 'touchstart') {
			touchLastY = e.touches[0].clientY;
			return;
		}
		if (!scrollLocked) return;

		var dir = 0;
		if (e.type === 'wheel') {
			dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0;
		} else if (e.type === 'touchmove') {
			var y = e.touches[0].clientY;
			dir = y < touchLastY ? 1 : y > touchLastY ? -1 : 0;
			touchLastY = y;
		} else if (e.type === 'keydown') {
			if (!SCROLL_KEYS[e.key]) return;
			dir = e.shiftKey && (e.key === ' ' || e.key === 'Spacebar') ? -1 : SCROLL_KEYS[e.key];
		}

		e.preventDefault();
		if (dir && onLockedInput) onLockedInput(dir);
	}
	window.addEventListener('wheel', blockWhileLocked, { passive: false });
	window.addEventListener('touchstart', blockWhileLocked, { passive: true });
	window.addEventListener('touchmove', blockWhileLocked, { passive: false });
	window.addEventListener('keydown', blockWhileLocked);

	if (!reduced && typeof Lenis !== 'undefined') {
		lenis = new Lenis({
			autoRaf: false,
			virtualScroll: function () {
				return !scrollLocked;
			},
			duration: 1.35,
			easing: function (t) {
				return Math.min(1, 1.001 - Math.pow(2, -10 * t));
			},
			smoothWheel: true,
			touchMultiplier: 1.35,
			wheelMultiplier: 0.82
		});

		lenis.on('scroll', ScrollTrigger.update);

		gsap.ticker.add(function (time) {
			lenis.raf(time * 1000);
		});
		gsap.ticker.lagSmoothing(0);
	}

	function scrollToY(y, opts) {
		opts = opts || {};
		if (lenis) {
			lenis.scrollTo(y, {
				immediate: !!opts.immediate,
				duration: opts.duration,
				lock: opts.lock
			});
			return;
		}
		window.scrollTo(0, y);
	}

	/* ---------- 헤더 라이트/다크 (경계 scrub 크로스페이드) ---------- */
	var header = document.getElementById('header');
	var logoDark = header ? header.querySelector('.logo__img--dark') : null;
	var logoLight = header ? header.querySelector('.logo__img--light') : null;
	var headerCta = header ? header.querySelector('.header__cta') : null;

	function blendHeader(progress) {
		var p = gsap.utils.clamp(0, 1, progress);
		if (!header) return;
		header.classList.toggle('header--light', p >= 0.5);
		if (logoDark && logoLight) {
			gsap.set(logoDark, { opacity: 1 - p });
			gsap.set(logoLight, { opacity: p });
		}
		if (headerCta) {
			var br = Math.round(255 * (1 - p));
			gsap.set(headerCta, {
				backgroundColor: 'rgba(' + br + ',' + br + ',' + br + ',' + (0.24 + 0.76 * p).toFixed(3) + ')',
				color: '#ffffff'
			});
		}
	}

	/* 캡슐 젤리 — 눌림·흔들림 스프링 */
	var JELLY = {
		stiffness: 420,
		damping: 9,
		wobbleStiffness: 260,
		wobbleDamping: 6.5,
		maxSquash: 0.3,
		maxStretch: 0.12,
		maxWobble: 13
	};

	/* 캡슐이 눌려도 글자 모양은 유지되게 span 으로 감싼다 */
	function capsuleText(element) {
		if (element.__capsuleText) return element.__capsuleText;
		var span = document.createElement('span');
		while (element.firstChild) span.appendChild(element.firstChild);
		element.appendChild(span);
		gsap.set(span, { display: 'inline-block' });
		element.__capsuleText = span;
		return span;
	}

	function createJelly(element) {
		return { text: capsuleText(element), s: 0, sv: 0, sideways: false, w: 0, wv: 0, prevSpin: 0 };
	}

	/* 부딪힘 — 속도만큼 눌리고, 비스듬히 받히면 흔들린다 */
	function jellyHit(jelly, speed, sideways, tangent) {
		if (speed < 0.5) return;
		var impulse = gsap.utils.clamp(0, 10, speed);
		if (Math.abs(jelly.s) < 0.04) jelly.sideways = sideways;
		jelly.sv -= impulse * 0.62;
		jelly.wv += gsap.utils.clamp(-1, 1, tangent || 0) * impulse * 34;
	}

	/* 매 프레임 — 낙하 중엔 늘어나고, 회전이 급히 바뀌면 흔들린다 */
	function jellyStep(jelly, body, dt) {
		var fall = jelly.sideways ? 0 : gsap.utils.clamp(0, JELLY.maxStretch, body.velocity.y * 0.012);
		jelly.sv += (-JELLY.stiffness * (jelly.s - fall) - JELLY.damping * jelly.sv) * dt;
		jelly.s = gsap.utils.clamp(-JELLY.maxSquash, JELLY.maxStretch * 1.6, jelly.s + jelly.sv * dt);

		var spinChange = body.angularVelocity - jelly.prevSpin;
		jelly.prevSpin = body.angularVelocity;
		if (Math.abs(spinChange) < 0.004) spinChange = 0;
		jelly.wv += (-JELLY.wobbleStiffness * jelly.w - JELLY.wobbleDamping * jelly.wv) * dt - spinChange * 3200;
		jelly.w = gsap.utils.clamp(-JELLY.maxWobble, JELLY.maxWobble, jelly.w + jelly.wv * dt);
	}

	/* 한 축이 줄면 다른 축이 부푼다 */
	function jellyPose(jelly) {
		var press = 1 + jelly.s;
		var bulge = 1 - jelly.s * 0.8;
		var sx = jelly.sideways ? press : bulge;
		var sy = jelly.sideways ? bulge : press;
		gsap.set(jelly.text, { scaleX: 1 / sx, scaleY: 1 / sy, skewX: -jelly.w });
		return { scaleX: sx, scaleY: sy, skewX: jelly.w };
	}

	/* ---------- 캡슐 낙하 (Matter.js) — container 안의 li 들을 위에서 떨어뜨려 쌓는다 ---------- */
	function createTagDrop(container, delayOffset, opts) {
		opts = opts || {};
		var stagger = opts.stagger || 115;
		var elements = Array.prototype.slice.call(container.querySelectorAll('li'));
		var width = container.clientWidth;
		var height = container.clientHeight;
		var containerTop = container.offsetTop;
		if (!elements.length || width <= 0 || height <= 0) return null;

		if (typeof Matter === 'undefined') {
			gsap.set(elements, { autoAlpha: 1, scale: 1 });
			return null;
		}

		var Engine = Matter.Engine;
		var Bodies = Matter.Bodies;
		var Body = Matter.Body;
		var Composite = Matter.Composite;
		var engine = Engine.create({
			positionIterations: 10,
			velocityIterations: 8,
			constraintIterations: 3
		});
		engine.gravity.y = opts.gravity || 1.18;

		var records = elements.map(function (element) {
			var bodyWidth = element.offsetWidth;
			var bodyHeight = element.offsetHeight;
			var x = bodyWidth / 2 + Math.random() * Math.max(1, width - bodyWidth);
			var y = -containerTop - bodyHeight / 2 - 20 - Math.random() * 42;
			var restAngle = (-7 + Math.random() * 14) * Math.PI / 180;
			var body = Bodies.rectangle(x, y, bodyWidth, bodyHeight, {
				restitution: 0.48,
				friction: 0.28,
				frictionStatic: 0.48,
				frictionAir: 0.012,
				density: 0.0014,
				chamfer: { radius: Math.min(20, bodyHeight / 2) }
			});

			Body.setVelocity(body, {
				x: -3.5 + Math.random() * 7,
				y: 0.8 + Math.random() * 2.4
			});
			Body.setAngularVelocity(body, -0.025 + Math.random() * 0.05);
			Body.setAngle(body, restAngle);

			return {
				element: element,
				width: bodyWidth,
				height: bodyHeight,
				body: body,
				restAngle: restAngle,
				jelly: createJelly(element),
				active: false
			};
		});

		/* 캡슐이 위에서 떨어지므로 좌우 벽을 충분히 높게 */
		var wallH = (containerTop + height) * 2 + 800;
		var walls = [
			Bodies.rectangle(width / 2, height + 25, width + 100, 50, { isStatic: true }),
			Bodies.rectangle(-25, height / 2, 50, wallH, { isStatic: true }),
			Bodies.rectangle(width + 25, height / 2, 50, wallH, { isStatic: true })
		];
		Composite.add(engine.world, walls);
		gsap.set(elements, { scale: 1, autoAlpha: 0 });

		var floor = walls[0];

		function recordOf(body) {
			for (var i = 0; i < records.length; i += 1) {
				if (records[i].body === body) return records[i];
			}
			return null;
		}

		Matter.Events.on(engine, 'collisionStart', function (event) {
			event.pairs.forEach(function (pair) {
				var a = recordOf(pair.bodyA);
				var b = recordOf(pair.bodyB);

				/* 바닥에 떨어질 때 — 기울어진 채 닿으면 먼저 닿은 쪽으로 흔들린다 */
				if (pair.bodyA === floor || pair.bodyB === floor) {
					var capsule = a || b;
					if (!capsule) return;
					var tilt = Math.atan2(Math.sin(capsule.body.angle), Math.cos(capsule.body.angle));
					jellyHit(capsule.jelly, capsule.body.velocity.y, false, tilt * 4 + capsule.body.velocity.x * 0.15);
					return;
				}

				/* 캡슐끼리 부딪힐 때 */
				if (!a || !b) return;
				var dvx = a.body.velocity.x - b.body.velocity.x;
				var dvy = a.body.velocity.y - b.body.velocity.y;
				var speed = Math.sqrt(dvx * dvx + dvy * dvy);
				if (speed < 0.8) return;
				var normal = pair.collision && pair.collision.normal;
				var sideways = normal ? Math.abs(normal.x) > Math.abs(normal.y) : Math.abs(dvx) > Math.abs(dvy);
				var tangent = normal ? (dvy * normal.x - dvx * normal.y) / speed : 0;
				jellyHit(a.jelly, speed * 0.5, sideways, tangent);
				jellyHit(b.jelly, speed * 0.5, sideways, -tangent);
			});
		});

		/* 연속 흔들기로 속도가 누적되지 않게 간격·최고 속도 제한 */
		var MAX_SPEED = 24;
		var KICK_GAP = 700;
		var lastKick = 0;
		var startedAt = performance.now();
		var previous = startedAt;
		var run = {
			frame: 0,
			engine: engine,
			timers: [],
			container: container,
			records: records,
			kick: null,
			stop: null
		};

		records.slice().sort(function () {
			return Math.random() - 0.5;
		}).forEach(function (record, index) {
			var timer = setTimeout(function () {
				record.active = true;
				Composite.add(engine.world, record.body);
				gsap.set(record.element, {
					x: record.body.position.x - record.width / 2,
					y: record.body.position.y - record.height / 2,
					rotation: record.body.angle * 180 / Math.PI,
					autoAlpha: 1
				});
			}, index * stagger + (delayOffset || 0));
			run.timers.push(timer);
		});

		function simulate(now) {
			var delta = Math.min(now - previous, 33.333);
			previous = now;

			/* 각도는 크게 벗어났을 때만 강하게 복원 */
			records.forEach(function (record) {
				if (!record.active) return;
				var angleError = Math.atan2(
					Math.sin(record.body.angle - record.restAngle),
					Math.cos(record.body.angle - record.restAngle)
				);
				var spring = Math.abs(angleError) > 0.6 ? 0.016 : 0.0018;
				Body.setAngularVelocity(
					record.body,
					record.body.angularVelocity * 0.978 - angleError * spring
				);
			});

			Engine.update(engine, delta);

			records.forEach(function (record) {
				if (!record.active) return;
				var v = record.body.velocity;
				var speed = Math.sqrt(v.x * v.x + v.y * v.y);
				if (speed > MAX_SPEED) {
					Body.setVelocity(record.body, { x: v.x / speed * MAX_SPEED, y: v.y / speed * MAX_SPEED });
				}
				var half = record.width / 2;
				var x = record.body.position.x;
				if (x < half || x > width - half) {
					Body.setPosition(record.body, { x: gsap.utils.clamp(half, width - half, x), y: record.body.position.y });
					Body.setVelocity(record.body, { x: -record.body.velocity.x * 0.4, y: record.body.velocity.y });
				}
				jellyStep(record.jelly, record.body, delta / 1000);
				gsap.set(record.element, Object.assign(jellyPose(record.jelly), {
					x: record.body.position.x - record.width / 2,
					y: record.body.position.y - record.height / 2,
					rotation: record.body.angle * 180 / Math.PI
				}));
			});

			var elapsed = now - startedAt;
			var jiggling = records.some(function (record) {
				var jelly = record.jelly;
				return Math.abs(jelly.s) + Math.abs(jelly.sv) * 0.02 > 0.004 || Math.abs(jelly.w) + Math.abs(jelly.wv) * 0.02 > 0.15;
			});
			if (elapsed < 8000 || (jiggling && elapsed < 11000)) {
				run.frame = requestAnimationFrame(simulate);
			} else {
				records.forEach(function (record) {
					var jelly = record.jelly;
					jelly.s = jelly.sv = jelly.w = jelly.wv = 0;
					gsap.to(record.element, { scaleX: 1, scaleY: 1, skewX: 0, duration: 0.25, ease: 'power2.out' });
					gsap.to(jelly.text, { scaleX: 1, scaleY: 1, skewX: 0, duration: 0.25, ease: 'power2.out' });
				});
			}
		}

		run.kick = function () {
			var now = performance.now();
			if (now - lastKick < KICK_GAP) return;
			lastKick = now;
			records.forEach(function (record) {
				if (!record.active) return;
				Body.setVelocity(record.body, {
					x: record.body.velocity.x + (-5.5 + Math.random() * 11),
					y: -4.8 - Math.random() * 3.7
				});
				Body.setAngularVelocity(
					record.body,
					record.body.angularVelocity + (-0.09 + Math.random() * 0.18)
				);
				gsap.killTweensOf([record.element, record.jelly.text], 'scaleX,scaleY,skewX');
				jellyHit(record.jelly, 5, false, -1 + Math.random() * 2);
			});
			startedAt = performance.now();
			previous = startedAt;
			cancelAnimationFrame(run.frame);
			run.frame = requestAnimationFrame(simulate);
		};

		run.stop = function () {
			cancelAnimationFrame(run.frame);
			run.timers.forEach(function (timer) { clearTimeout(timer); });
			Composite.clear(engine.world, false, true);
			Engine.clear(engine);
		};

		run.frame = requestAnimationFrame(simulate);
		return run;
	}

	/* 장식 영상 배속 — 원본보다 빠르게 돈다 */
	(function initVideoRates() {
		var RATES = [
			['.main__offer__rocket video, .main__compare__card-art--template', 2],
			['.main__compare__card-art--custom', 1.2]
		];
		RATES.forEach(function (item) {
			var rate = item[1];
			document.querySelectorAll(item[0]).forEach(function (video) {
				video.defaultPlaybackRate = rate;
				video.playbackRate = rate;
				video.addEventListener('loadedmetadata', function () { video.playbackRate = rate; });
			});
		});

		/* 블렌드·필터가 걸린 영상은 합성이 비싸다 — 화면 근처에 있을 때만 재생한다 */
		if (!('IntersectionObserver' in window)) return;
		var videos = Array.prototype.slice.call(document.querySelectorAll('video[autoplay]'));
		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				var video = entry.target;
				if (entry.isIntersecting) {
					var played = video.play();
					if (played && played.catch) played.catch(function () {});
				} else {
					video.pause();
				}
			});
		}, { rootMargin: '200px 0px' });
		videos.forEach(function (video) { io.observe(video); });
	})();

	/* =========================================================
	   HERO
	   ========================================================= */
	(function initHero() {
		var section = document.querySelector('#main__hero__section');
		if (!section) return;

		var copy = section.querySelector('.main__hero__copy__wr');
		var title = section.querySelector('.main__hero__title');
		var desc = section.querySelector('.main__hero__desc');
		var cta = section.querySelector('.main__hero__cta__wr');
		var mockup = section.querySelector('.main__hero__mockup__wr');
		var fade = section.querySelector('.main__hero__fade');

		if (!copy || !title || !desc || !cta || !mockup) return;

		/* 모바일(태블릿 포함) 키프레임은 중간 = 최종이라 PAN 이 없다. CSS 의 카피·CTA·목업 top 과 같은 값이어야 한다 */
		var mobile = window.matchMedia('(max-width: 1024px)').matches;
		var FRAME_H = mobile ? 812 : FIGMA_H;
		var COPY_TOP = mobile ? 320 : 302;
		var CTA_TOP = mobile ? 685 : 638;

		function fy(deltaY) {
			return (deltaY / FRAME_H) * section.clientHeight;
		}

		/* 모바일 카피는 세로 중앙에서 출발 */
		var COPY_YP = mobile ? -50 : 0;

		function copyStartTop() {
			var stageH = section.clientHeight;
			return mobile ? (stageH - copy.offsetHeight) / 2 : (COPY_TOP / FRAME_H) * stageH;
		}

		function copyYTo(figmaTop) {
			return fy(figmaTop) - copyStartTop();
		}

		function ctaYFromCopy(copyY) {
			var stageH = section.clientHeight;
			var copyTop = copyStartTop() + copyY;
			var blockH = title.offsetHeight + desc.offsetHeight
				+ parseFloat(window.getComputedStyle(desc).marginTop || 0);
			var ctaCssTop = (CTA_TOP / FRAME_H) * stageH;
			return copyTop + blockH + 42 * mobileScale() - ctaCssTop;
		}

		var MID_TOP = mobile ? 155 : 159;
		var MID_MOCK = mobile ? 323 - 812 : 458 - 788;
		var END_MOCK = mobile ? MID_MOCK : -100 - 788;
		var PAN = END_MOCK - MID_MOCK;
		var END_CTA = mobile ? 0 : 887 - 638;

		function midCopyY() {
			return copyYTo(MID_TOP);
		}

		/* PC 최종 목업은 화면 세로 가운데보다 살짝 위 */
		function endMockY() {
			if (mobile) return fy(END_MOCK);
			return (section.clientHeight - mockup.offsetHeight) / 2 - fy(23) - fy(788);
		}

		function endCopyY() {
			if (mobile) return copyYTo(MID_TOP + PAN);
			return midCopyY() + endMockY() - fy(MID_MOCK);
		}

		gsap.set(copy, { xPercent: -50, yPercent: COPY_YP, x: 0, y: 0, autoAlpha: 1 });
		gsap.set(cta, { xPercent: -50, x: 0 });

		if (reduced) {
			gsap.set(copy, { autoAlpha: mobile ? 1 : 0, y: mobile ? endCopyY() : 0 });
			gsap.set(cta, { autoAlpha: 1, y: fy(END_CTA) });
			gsap.set(mockup, { autoAlpha: 1, y: endMockY() });
			if (fade) gsap.set(fade, { y: 0 });
			return;
		}

		/* 타이틀 첫 줄은 한 덩어리, 둘째 줄은 글자 단위로 튀어 오른다 */
		title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
		var titleChars = [];
		Array.prototype.slice.call(title.querySelectorAll('.main__hero__title__line')).forEach(function (line, lineIndex) {
			var text = line.textContent;
			line.textContent = '';
			line.setAttribute('aria-hidden', 'true');
			if (lineIndex === 0) {
				var chunk = document.createElement('span');
				chunk.className = 'main__hero__title__char';
				chunk.textContent = text.trim();
				line.appendChild(chunk);
				titleChars.push(chunk);
				return;
			}
			Array.from(text).forEach(function (ch) {
				if (/\s/.test(ch)) {
					line.appendChild(document.createTextNode(' '));
					return;
				}
				var span = document.createElement('span');
				span.className = 'main__hero__title__char';
				span.textContent = ch;
				line.appendChild(span);
				titleChars.push(span);
			});
		});
		var descLines = Array.prototype.slice.call(desc.querySelectorAll('.main__hero__desc__line'));

		gsap.set(title, { autoAlpha: 1, y: 0 });
		gsap.set(desc, { autoAlpha: 1 });
		gsap.set(titleChars, { autoAlpha: 0, y: 60, scaleX: 0.7, scaleY: 1.3, transformOrigin: '50% 100%' });
		gsap.set(descLines, { autoAlpha: 0, y: 24, scale: 0.96, transformOrigin: '50% 100%' });
		gsap.set(cta, { autoAlpha: 1, xPercent: -50, x: 0, y: function () { return mobile ? 0 : ctaYFromCopy(0); } });

		/* PC: 버튼 위치는 스크롤이 끌고 등장은 팝. 모바일: 최종 자리에서 목업과 함께 나타난다 */
		var ctaBtn = cta.querySelector('.main__hero__cta') || cta;
		var CTA_POP_AT = 0.12;
		var ctaShown = false;
		gsap.set(ctaBtn, mobile ? { autoAlpha: 0 } : { autoAlpha: 0, scale: 0.4, transformOrigin: '50% 100%' });

		function popCta(show) {
			if (mobile || show === ctaShown) return;
			ctaShown = show;
			gsap.killTweensOf(ctaBtn);
			if (show) {
				gsap.set(ctaBtn, { scaleX: 0.5, scaleY: 0.3 });
				gsap.to(ctaBtn, { autoAlpha: 1, duration: 0.12 });
				gsap.to(ctaBtn, {
					keyframes: [
						{ scaleX: 1.14, scaleY: 0.78, duration: 0.14, ease: 'power2.out' },
						{ scaleX: 0.93, scaleY: 1.12, duration: 0.14, ease: 'sine.inOut' },
						{ scaleX: 1.03, scaleY: 0.97, duration: 0.12, ease: 'sine.inOut' },
						{ scaleX: 1, scaleY: 1, duration: 0.3, ease: 'back.out(2)' }
					]
				});
			} else {
				gsap.to(ctaBtn, { autoAlpha: 0, scale: 0.6, duration: 0.2, ease: 'back.in(2)' });
			}
		}
		gsap.set(mockup, { autoAlpha: 0, y: 0 });
		if (fade) gsap.set(fade, { y: function () { return fade.offsetHeight; } });

		gsap.timeline()
			.to(titleChars, {
				keyframes: [
					{ autoAlpha: 1, y: -8, scaleX: 0.92, scaleY: 1.12, duration: 0.22, ease: 'power2.out' },
					{ y: 0, scaleX: 1.08, scaleY: 0.9, duration: 0.1, ease: 'sine.inOut' },
					{ scaleX: 1, scaleY: 1, duration: 0.35, ease: 'back.out(3)' }
				],
				stagger: 0.045
			}, 0.15)
			.to(descLines, {
				autoAlpha: 1,
				y: 0,
				scale: 1,
				duration: 0.5,
				ease: 'back.out(2)'
			}, '>-0.3');

		/* 장면은 타임라인 하나. 스크롤은 진행만 지시한다. */
		var INTRO = 0.45;
		var atEnd = false;
		var drive = null;
		var pinSt = null;

		var scene = gsap.timeline({
			paused: true,
			onUpdate: function () { popCta(scene.progress() >= CTA_POP_AT); }
		});

		scene.fromTo(copy, {
			xPercent: -50, yPercent: COPY_YP, x: 0, y: 0, autoAlpha: 1
		}, {
			xPercent: -50, yPercent: COPY_YP, x: 0, y: midCopyY, autoAlpha: 1, duration: INTRO, ease: 'none'
		}, 0)
			.fromTo(mockup, {
				autoAlpha: 0, y: 0
			}, {
				autoAlpha: 1, y: function () { return fy(MID_MOCK); }, duration: INTRO, ease: 'none'
			}, 0)
			/* 카피·목업은 같은 이징으로 함께 이동 */
			.to(copy, {
				xPercent: -50, yPercent: COPY_YP, x: 0, y: endCopyY, duration: 0.55, ease: 'power3.inOut'
			}, INTRO)
			.to(copy, {
				autoAlpha: mobile ? 1 : 0, duration: 0.3, ease: 'power1.in'
			}, INTRO + 0.1)
			.to(mockup, {
				y: endMockY, duration: 0.55, ease: 'power3.inOut'
			}, INTRO);

		if (mobile) {
			scene.fromTo(ctaBtn, { autoAlpha: 0 }, { autoAlpha: 1, duration: INTRO, ease: 'none' }, 0);
		} else {
			scene.fromTo(cta, {
				xPercent: -50, x: 0, y: function () { return ctaYFromCopy(0); }
			}, {
				xPercent: -50, x: 0, y: function () { return ctaYFromCopy(midCopyY()); }, duration: INTRO, ease: 'none'
			}, 0)
				.to(cta, {
					xPercent: -50, x: 0, y: function () { return fy(END_CTA); }, duration: 0.55, ease: 'power3.inOut'
				}, INTRO);
		}

		if (fade) {
			scene.fromTo(fade, {
				y: function () { return fade.offsetHeight; }
			}, {
				y: 0, duration: 0.4, ease: 'power2.inOut'
			}, INTRO + 0.15);
		}

		/* 모바일·태블릿은 자동 재생·스크롤 잠금 없이 스크롤에 직접 묶는다 */
		if (mobile) {
			ScrollTrigger.create({
				trigger: section,
				start: 'top top',
				end: '+=120%',
				pin: true,
				invalidateOnRefresh: true,
				animation: scene,
				scrub: 0.4
			});
			return;
		}

		/* PC 장면은 refresh 때 위치 함수값을 다시 재서 현재 진행으로 그린다 */
		ScrollTrigger.addEventListener('refresh', function () {
			if (drive) return;
			var p = scene.progress();
			scene.invalidate();
			scene.progress(p < 1 ? p + 0.001 : p - 0.001, true).progress(p, true);
		});

		/* 되돌아갈 때는 임계 직전까지만 돌리고, 나머지는 다시 스크롤에 맡긴다. */
		var BACK = INTRO - 0.04;
		var DUR_FORWARD = 1.3;
		var DUR_BACK = 1.1;
		var driveForward = false;

		function pinYAt(p) {
			return pinSt.start + (pinSt.end - pinSt.start) * p;
		}

		/* 장면 진행과 스크롤을 한 트윈으로 묶고, 반대 입력이면 즉시 되돌린다 */
		function goTo(forward) {
			if (drive) drive.kill();
			scrollLocked = true;

			var target = forward ? 1 : BACK;
			var state = { p: scene.progress(), y: window.scrollY };
			var span = Math.abs(target - state.p) / (1 - BACK);

			driveForward = forward;
			drive = gsap.to(state, {
				p: target,
				y: pinSt ? pinYAt(target) : state.y,
				duration: Math.max(0.35, (forward ? DUR_FORWARD : DUR_BACK) * span),
				ease: 'none',
				onUpdate: function () {
					scene.progress(state.p);
					scrollToY(state.y, { immediate: true });
				},
				onComplete: function () {
					drive = null;
					atEnd = forward;
					scrollLocked = false;
				}
			});
		}

		onLockedInput = function (dir) {
			if (!drive) return;
			if (dir < 0 && driveForward) goTo(false);
			else if (dir > 0 && !driveForward) goTo(true);
		};

		pinSt = ScrollTrigger.create({
			trigger: section,
			start: 'top top',
			end: '+=120%',
			pin: true,
			invalidateOnRefresh: true,
			onUpdate: function (self) {
				if (drive) return;

				/* 핀 구간을 건너뛰었으면 장면만 끝(처음)에 맞춘다 */
				if (self.progress >= 1 || self.progress <= 0) {
					atEnd = self.progress >= 1;
					scene.progress(atEnd ? 1 : 0);
					return;
				}

				if (self.direction === 1) {
					if (atEnd) return;
					if (self.progress >= INTRO) {
						goTo(true);
						return;
					}
					scene.progress(self.progress);
					return;
				}

				if (atEnd || scene.progress() > INTRO) {
					goTo(false);
					return;
				}

				scene.progress(Math.max(0, Math.min(self.progress, INTRO)));
			}
		});
	})();

	/* =========================================================
	   TRUST — 누적 active / 진행바 / accent 확장
	   ========================================================= */
	(function initTrust() {
		var section = document.querySelector('#main__trust__section');
		if (!section) return;

		var accent = section.querySelector('.main__trust__accent');
		var accentReveal = section.querySelector('.main__trust__accent__reveal');
		var accentRevealTxt = section.querySelector('.main__trust__accent__reveal-txt');
		var stepsWr = section.querySelector('.main__trust__steps');
		var rail = section.querySelector('.main__trust__rail');
		var railFill = section.querySelector('.main__trust__rail__fill');
		var markers = Array.prototype.slice.call(section.querySelectorAll('.main__trust__marker'));
		var items = Array.prototype.slice.call(section.querySelectorAll('.main__trust__item'));

		if (!accent || !accentReveal || !rail || !railFill || !items.length || markers.length < 2) return;

		function syncAccentRevealWidth() {
			if (accentRevealTxt) {
				accentRevealTxt.style.width = accent.offsetWidth + 'px';
			}
		}

		/* 마커별 켜지는 지점 = 레일 위 마커 중심 비율 */
		var markerAt = markers.map(function (m, i) { return i / (markers.length - 1); });

		function layoutRail() {
			if (!stepsWr || !rail || markers.length < 2) return;
			var stepsRect = stepsWr.getBoundingClientRect();
			var centers = markers.map(function (m) {
				var r = m.getBoundingClientRect();
				return r.top + r.height / 2 - stepsRect.top;
			});
			var top = centers[0];
			var height = Math.max(0, centers[centers.length - 1] - top);
			rail.style.top = top + 'px';
			rail.style.height = height + 'px';
			if (height > 0) {
				markerAt = centers.map(function (c) { return (c - top) / height; });
			}
		}

		function syncTrustLayout() {
			syncAccentRevealWidth();
			layoutRail();
		}

		syncTrustLayout();
		window.addEventListener('resize', syncTrustLayout);

		gsap.set(accentReveal, { width: 0 });
		gsap.set(railFill, { height: '0%' });
		items.forEach(function (item) { item.classList.remove('is-active'); });

		if (reduced) {
			gsap.set(accentReveal, { width: '100%' });
			gsap.set(railFill, { height: '100%' });
			items.forEach(function (item) { item.classList.add('is-active'); });
			return;
		}

		/* active 순간 카드 눌림 + 마커 팝 */
		function popItem(item) {
			var card = item.querySelector('.main__trust__card');
			var core = item.querySelector('.main__trust__marker__core');
			var icon = item.querySelector('.main__trust__marker__icon');
			if (card) {
				gsap.killTweensOf(card);
				gsap.timeline()
					.to(card, {
						scaleX: 1.04,
						scaleY: 0.9,
						x: 6,
						transformOrigin: '0% 50%',
						duration: 0.11,
						ease: 'power2.out'
					})
					.to(card, {
						scaleX: 1,
						scaleY: 1,
						x: 0,
						duration: 0.7,
						ease: 'elastic.out(1.2, 0.38)'
					});
			}
			if (core) {
				gsap.killTweensOf(core);
				gsap.fromTo(core, { scale: 0.55 }, {
					scale: 1,
					duration: 0.65,
					ease: 'elastic.out(1.4, 0.35)'
				});
			}
			if (icon) {
				gsap.killTweensOf(icon);
				gsap.fromTo(icon, { scale: 0, rotation: -35, transformOrigin: '50% 50%' }, {
					scale: 1,
					rotation: 0,
					duration: 0.45,
					delay: 0.05,
					ease: 'back.out(3)'
				});
			}
		}

		function unpopItem(item) {
			var card = item.querySelector('.main__trust__card');
			if (!card) return;
			gsap.killTweensOf(card);
			gsap.fromTo(card, { scaleX: 0.98, scaleY: 0.96, transformOrigin: '0% 50%' }, {
				scaleX: 1,
				scaleY: 1,
				x: 0,
				duration: 0.4,
				ease: 'back.out(2)'
			});
		}

		var RAIL_START = 0.28;
		var RAIL_DUR = 0.6;

		/* scrub 으로 실제 그려지는 채움 진행도로 판정한다 */
		function syncSteps() {
			var fill = gsap.utils.clamp(0, 1, (tl.progress() - RAIL_START) / RAIL_DUR);
			items.forEach(function (item, index) {
				var threshold = gsap.utils.clamp(0.02, 0.98, markerAt[index]);
				var on = fill >= threshold;
				var was = item.classList.contains('is-active');
				item.classList.toggle('is-active', on);
				if (on && !was) {
					item.classList.remove('is-ring-pop');
					void item.offsetWidth;
					item.classList.add('is-ring-pop');
					popItem(item);
				}
				if (!on) {
					item.classList.remove('is-ring-pop');
					if (was) unpopItem(item);
				}
			});
		}

		var tl = gsap.timeline({
			onUpdate: syncSteps,
			scrollTrigger: {
				trigger: section,
				start: 'top top',
				end: '+=200%',
				pin: true,
				scrub: 1,
				invalidateOnRefresh: true,
				fastScrollEnd: true,
				onRefresh: syncTrustLayout
			}
		});

		tl.to(accentReveal, {
			width: function () { return accent.offsetWidth; },
			ease: 'none',
			duration: 0.22
		}, 0);

		tl.fromTo(railFill, {
			height: '0%'
		}, {
			height: '100%',
			ease: 'none',
			duration: RAIL_DUR
		}, RAIL_START);

		tl.to({}, { duration: 0.12 });
	})();

	(function initSns() {
		var section = document.querySelector('#main__sns__section');
		if (!section) return;

		var copy = section.querySelector('.main__sns__copy');
		var glow = section.querySelector('.main__sns__glow');
		var list = section.querySelector('.main__sns__list');
		var cards = Array.prototype.slice.call(section.querySelectorAll('.main__sns__card'));
		var web = section.querySelector('.main__sns__web');
		var panelEl = section.querySelector('.main__sns__panel');

		if (!glow || !list || !cards.length || !web) return;

		gsap.set(copy, { autoAlpha: 1 });
		gsap.set(glow, { scale: 0, opacity: 0, xPercent: -50, yPercent: -50, transformOrigin: '50% 50%' });
		gsap.set(cards, { scale: 0.72, autoAlpha: 0, y: 28, transformOrigin: '50% 50%' });
		var WEB_FROM_SCALE = 0.9;
		gsap.set(web, { y: 720, autoAlpha: 0, scale: WEB_FROM_SCALE, transformOrigin: '50% 50%' });

		if (reduced) {
			gsap.set(glow, { scale: 1, opacity: 1, xPercent: -50, yPercent: -50 });
			gsap.set(cards, { scale: 1, autoAlpha: 1, y: 0 });
			gsap.set(web, { y: 0, autoAlpha: 1, scale: 1 });
			return;
		}

		var intro = gsap.timeline({
			scrollTrigger: {
				trigger: section,
				start: 'top 45%',
				toggleActions: 'play none none reverse'
			}
		});
		intro.to(glow, {
			scale: 1,
			opacity: 1,
			duration: 0.5,
			ease: 'back.out(2)'
		}, 0)
			.to(cards, {
				scale: 1,
				autoAlpha: 1,
				y: 0,
				duration: 0.45,
				ease: 'back.out(2.4)',
				stagger: 0.12
			}, 0.18);

		/* 박스 연쇄 충돌은 미리 물리로 계산해 두고 스크롤 위치로 재생한다 (역스크롤 시 역재생) */
		var WEB_FROM_Y = 720;
		var WEB_START = 0.05;
		var WEB_DUR = 0.6;
		var SIM_STEP = 1000 / 60;
		var SIM_FRAMES = 150;
		var KICK_Y = -9;
		var KICK_X = [-1.6, 2.2, -1.2, 1.8];
		var KICK_R = [-0.05, 0.06, -0.04, 0.05];
		var CHAIN_MIN_SPEED = 3;
		var webTl = null;
		var baked = null;
		var applied = false;

		function webYAt(progress) {
			return WEB_FROM_Y * (1 - gsap.utils.clamp(0, 1, (progress - WEB_START) / WEB_DUR));
		}

		function webScaleAt(progress) {
			return WEB_FROM_SCALE + (1 - WEB_FROM_SCALE) * gsap.utils.clamp(0, 1, (progress - WEB_START) / WEB_DUR);
		}

		/* 화면에 보이는 파란 카드 윗변 — 중심 기준으로 축소돼 있으므로 그만큼 아래에 있다 */
		function webTopAt(progress) {
			return web.offsetTop + webYAt(progress) + web.offsetHeight * (1 - webScaleAt(progress)) / 2;
		}

		/* 파란 카드 윗변이 맨 아래 박스 아랫변에 실제로 닿는 진행도 */
		function firstHitProgress() {
			var last = cards[cards.length - 1];
			var cardBottom = list.offsetTop + last.offsetTop + last.offsetHeight;
			var lo = WEB_START;
			var hi = WEB_START + WEB_DUR;
			if (webTopAt(lo) <= cardBottom) return lo;
			if (webTopAt(hi) > cardBottom) return hi;
			for (var n = 0; n < 24; n += 1) {
				var mid = (lo + hi) / 2;
				if (webTopAt(mid) <= cardBottom) hi = mid;
				else lo = mid;
			}
			return hi;
		}

		function bake() {
			if (typeof Matter === 'undefined') return null;

			var Engine = Matter.Engine;
			var Bodies = Matter.Bodies;
			var Body = Matter.Body;
			var Composite = Matter.Composite;
			var engine = Engine.create({
				positionIterations: 12,
				velocityIterations: 10,
				constraintIterations: 4
			});
			engine.gravity.y = 0;

			var hitAt = firstHitProgress();
			var records = cards.map(function (card, index) {
				var w = card.offsetWidth;
				var h = card.offsetHeight;
				var cx = list.offsetLeft + card.offsetLeft + w / 2;
				var cy = list.offsetTop + card.offsetTop + h / 2;
				var body = Bodies.rectangle(cx, cy, w, h, {
					restitution: 0.7,
					friction: 0.12,
					frictionAir: 0.012,
					density: 0.0012,
					chamfer: { radius: 16 }
				});
				body.plugin.snsIndex = index;
				return { body: body, startX: cx, startY: cy, height: h, hit: false, hitFrame: -1, hitX: 0, hitY: 0 };
			});

			var webX = web.offsetLeft + web.offsetWidth / 2;
			var webHalfH = web.offsetHeight / 2;
			var webBody = Bodies.rectangle(webX, webTopAt(hitAt) + webHalfH, web.offsetWidth, web.offsetHeight, {
				isStatic: true,
				restitution: 0.3,
				chamfer: { radius: 23 }
			});

			Composite.add(engine.world, records.map(function (r) { return r.body; }).concat(webBody));

			function frameProgress(f) {
				return hitAt + (1 - hitAt) * f / SIM_FRAMES;
			}

			/* 처음 닿은 박스만 차고 나머지는 연쇄. 세게 부딪힌 순간은 충격 연출용으로 기록 */
			var chains = [];
			var chainLast = {};
			function onCollision(event) {
				event.pairs.forEach(function (pair) {
					var a = pair.bodyA;
					var b = pair.bodyB;
					var body = a === webBody ? b : (b === webBody ? a : null);

					if (!body) {
						if (a.plugin.snsIndex === undefined || b.plugin.snsIndex === undefined) return;
						var dvx = a.velocity.x - b.velocity.x;
						var dvy = a.velocity.y - b.velocity.y;
						var speed = Math.sqrt(dvx * dvx + dvy * dvy);
						if (speed < CHAIN_MIN_SPEED) return;
						var key = Math.min(a.plugin.snsIndex, b.plugin.snsIndex) + '-' + Math.max(a.plugin.snsIndex, b.plugin.snsIndex);
						if (chainLast[key] !== undefined && simFrame - chainLast[key] < 18) return;
						chainLast[key] = simFrame;
						var support = pair.collision && pair.collision.supports && pair.collision.supports[0];
						chains.push({
							progress: frameProgress(simFrame),
							x: support ? support.x : (a.position.x + b.position.x) / 2,
							y: support ? support.y : (a.position.y + b.position.y) / 2,
							strength: gsap.utils.clamp(0.4, 1, speed / 9),
							a: a.plugin.snsIndex,
							b: b.plugin.snsIndex,
							fired: false
						});
						return;
					}

					if (body.plugin.snsIndex === undefined) return;
					var record = records[body.plugin.snsIndex];
					if (record.hit) return;
					record.hit = true;
					record.hitFrame = simFrame;
					record.hitX = body.position.x;
					record.hitY = webTopAt(frameProgress(simFrame));
					var i = body.plugin.snsIndex;
					Body.setVelocity(body, { x: KICK_X[i % KICK_X.length], y: KICK_Y });
					Body.setAngularVelocity(body, KICK_R[i % KICK_R.length]);
				});
			}
			Matter.Events.on(engine, 'collisionStart', onCollision);

			var frames = [];
			var simFrame = 0;
			for (var f = 0; f <= SIM_FRAMES; f += 1) {
				simFrame = f;
				if (f > 0) {
					Body.setPosition(webBody, { x: webX, y: webTopAt(frameProgress(f)) + webHalfH }, true);
					Engine.update(engine, SIM_STEP);
				}
				frames.push(records.map(function (r) {
					return {
						x: r.body.position.x - r.startX,
						y: r.body.position.y - r.startY,
						r: r.body.angle * 180 / Math.PI,
						o: gsap.utils.clamp(0, 1, (r.body.position.y + r.height) / (r.height * 1.2))
					};
				}));
			}

			Matter.Events.off(engine, 'collisionStart', onCollision);
			Composite.clear(engine.world, false, true);
			Engine.clear(engine);
			var hits = records.map(function (r) {
				if (r.hitFrame < 0) return null;
				return { progress: frameProgress(r.hitFrame), x: r.hitX, y: r.hitY, fired: false };
			});
			return { hitAt: hitAt, frames: frames, hits: hits, chains: chains };
		}

		/* 밀칠 때는 박스 반응만, 무거운 충격은 최종 안착 때만. 이미 지나친 충돌은 건너뛴다 */
		var FX_LATE = 0.03;

		/* 충격파 링 + 불꽃 조각. spread 는 불꽃 부채꼴 각도 */
		var fxLayer = document.createElement('div');
		fxLayer.className = 'main__sns__fx';
		fxLayer.setAttribute('aria-hidden', 'true');
		(panelEl || list.parentNode).appendChild(fxLayer);

		function burst(x, y, power, spread) {
			var ring = document.createElement('span');
			ring.className = 'main__sns__fx-ring';
			fxLayer.appendChild(ring);
			gsap.fromTo(ring, { x: x, y: y, xPercent: -50, yPercent: -50, scale: 0.15, opacity: 0.9 }, {
				scale: 0.6 + 0.9 * power,
				opacity: 0,
				duration: 0.22 + 0.08 * power,
				ease: 'power4.out',
				onComplete: function () { ring.remove(); }
			});

			var count = Math.round(5 + 6 * power);
			for (var s = 0; s < count; s += 1) {
				var spark = document.createElement('span');
				spark.className = 'main__sns__fx-spark';
				fxLayer.appendChild(spark);
				var t = count > 1 ? s / (count - 1) : 0.5;
				var angle = (-90 + (t - 0.5) * spread + gsap.utils.random(-10, 10)) * Math.PI / 180;
				var dist = (34 + 56 * power) * gsap.utils.random(0.6, 1.15);
				var deg = angle * 180 / Math.PI;
				gsap.fromTo(spark, {
					x: x + Math.cos(angle) * 6,
					y: y + Math.sin(angle) * 6,
					rotation: deg,
					scaleX: gsap.utils.random(0.9, 1.6) * (0.7 + 0.5 * power),
					opacity: 1
				}, {
					x: x + Math.cos(angle) * dist,
					y: y + Math.sin(angle) * dist,
					scaleX: 0.1,
					opacity: 0,
					duration: gsap.utils.random(0.16, 0.24),
					ease: 'power4.out',
					onComplete: (function (el) { return function () { el.remove(); }; })(spark)
				});
			}
		}

		function clearFx() {
			Array.prototype.slice.call(fxLayer.children).forEach(function (el) {
				gsap.killTweensOf(el);
				el.remove();
			});
		}

		/* 첫 충돌 반동 */
		var recoilTl = null;
		function recoil() {
			if (landTl && landTl.isActive()) return;
			if (recoilTl) recoilTl.kill();
			recoilTl = gsap.timeline()
				.to(web, { '--land-sx': 1.02, '--land-sy': 0.97, '--land-y': '8px', duration: 0.07, ease: 'power2.out' })
				.to(web, { '--land-sx': 1, '--land-sy': 1, '--land-y': '0px', duration: 0.5, ease: 'elastic.out(1.1, 0.4)' });
		}

		function squash(card, sx, sy, dur) {
			gsap.fromTo(card, { scaleX: sx, scaleY: sy }, {
				scaleX: 1,
				scaleY: 1,
				duration: dur,
				ease: 'back.out(3)',
				overwrite: false
			});
		}

		function hitFx(c, hit) {
			var card = cards[c];
			squash(card, 1.08, 0.9, 0.35);
			if (hit) burst(hit.x, hit.y, 1, 150);
			recoil();
			gsap.fromTo(card, {
				boxShadow: '0 0 0 3px rgba(43, 95, 255, 0.65), 0 18px 44px rgba(43, 95, 255, 0.35)'
			}, {
				boxShadow: '0 0 0 0px rgba(43, 95, 255, 0), 0 0px 0px rgba(43, 95, 255, 0)',
				duration: 0.45,
				ease: 'power2.out',
				overwrite: 'auto'
			});
		}

		function chainFx(hit) {
			var p = hit.strength;
			squash(cards[hit.a], 1 + 0.04 * p, 1 - 0.05 * p, 0.3);
			squash(cards[hit.b], 1 + 0.04 * p, 1 - 0.05 * p, 0.3);
			burst(hit.x, hit.y, 0.35 * p, 360);
		}

		function checkHits(progress) {
			if (!baked || !baked.hits) return;
			baked.hits.forEach(function (hit, c) {
				if (!hit) return;
				if (!hit.fired && progress >= hit.progress) {
					hit.fired = true;
					if (landingReady && progress - hit.progress < FX_LATE) hitFx(c, hit);
				} else if (hit.fired && progress < hit.progress - 0.01) {
					hit.fired = false;
				}
			});
			baked.chains.forEach(function (hit) {
				if (!hit.fired && progress >= hit.progress) {
					hit.fired = true;
					if (landingReady && progress - hit.progress < FX_LATE) chainFx(hit);
				} else if (hit.fired && progress < hit.progress - 0.01) {
					hit.fired = false;
				}
			});
		}

		function renderCards(progress) {
			var hitAt = baked ? baked.hitAt : firstHitProgress();

			if (progress <= hitAt) {
				if (baked) {
					baked.hits.forEach(function (hit) { if (hit) hit.fired = false; });
					baked.chains.forEach(function (hit) { hit.fired = false; });
				}
				if (applied) {
					applied = false;
					gsap.set(cards, { x: 0, y: 0, rotation: 0, autoAlpha: 1, scaleX: 1, scaleY: 1 });
				}
				return;
			}

			if (!baked) baked = bake();
			if (!baked) return;
			if (!applied) {
				applied = true;
				intro.progress(1);
			}

			var t = (progress - baked.hitAt) / (1 - baked.hitAt) * SIM_FRAMES;
			var i0 = Math.min(SIM_FRAMES, Math.floor(t));
			var i1 = Math.min(SIM_FRAMES, i0 + 1);
			var k = t - i0;
			cards.forEach(function (card, c) {
				var a = baked.frames[i0][c];
				var b = baked.frames[i1][c];
				var o = a.o + (b.o - a.o) * k;
				gsap.set(card, {
					x: a.x + (b.x - a.x) * k,
					y: a.y + (b.y - a.y) * k,
					rotation: a.r + (b.r - a.r) * k,
					opacity: o,
					visibility: o > 0.01 ? 'visible' : 'hidden'
				});
			});
			checkHits(progress);
		}

		/* 파란 카드 안착 — 오버슈트 후 눌리며 자리 잡고, 우주인·글로우·패널이 함께 반응 */
		var WEB_ARRIVE = WEB_START + WEB_DUR;
		var astro = section.querySelector('.main__sns__web__astro-wr');
		var glowRing = document.createElement('span');
		glowRing.className = 'main__sns__glow-ring';
		glow.appendChild(glowRing);
		var landed = false;
		var landingReady = false;
		var landTl = null;

		gsap.set(web, { '--land-sx': 1, '--land-sy': 1, '--land-y': '0px' });

		function resetLanding() {
			if (landTl) landTl.kill();
			landTl = null;
			if (recoilTl) recoilTl.kill();
			recoilTl = null;
			gsap.set(glowRing, { scale: 1, opacity: 0 });
			Array.prototype.slice.call(glow.querySelectorAll('.main__sns__drop')).concat(
				Array.prototype.slice.call(web.querySelectorAll('.main__sns__web__ripple, .main__sns__web__shine'))
			).forEach(function (el) {
				gsap.killTweensOf(el);
				el.remove();
			});
			gsap.set(web, { '--land-sx': 1, '--land-sy': 1, '--land-y': '0px' });
			if (astro) gsap.set(astro, { y: 0, rotation: 0, scale: 1 });
			if (panelEl) gsap.set(panelEl, { x: 0, y: 0 });
		}

		function land() {
			resetLanding();
			landTl = gsap.timeline()
				.to(web, { '--land-sx': 0.97, '--land-sy': 1.05, '--land-y': '-18px', duration: 0.12, ease: 'power2.out' })
				.to(web, { '--land-sx': 1.045, '--land-sy': 0.93, '--land-y': '6px', duration: 0.09, ease: 'power3.in' })
				.to(web, { '--land-sx': 1, '--land-sy': 1, '--land-y': '0px', duration: 0.7, ease: 'elastic.out(1.1, 0.35)' });
			if (panelEl) {
				landTl.to(panelEl, {
					keyframes: [
						{ x: -6, duration: 0.05 },
						{ x: 5, duration: 0.06 },
						{ x: -3, duration: 0.06 },
						{ x: 1.5, duration: 0.06 },
						{ x: 0, duration: 0.08 }
					],
					ease: 'none'
				}, 0.21);
			}
			if (astro) {
				landTl.to(astro, { y: -26, rotation: -5, scale: 1.06, duration: 0.14, ease: 'power2.out' }, 0.24)
					.to(astro, { y: 0, rotation: 0, scale: 1, duration: 0.8, ease: 'elastic.out(1, 0.4)' }, 0.38);
			}
			/* 뒤 원 팝 + 링 + 방울. 모바일은 카드 자체 이펙트로 대체 */
			if (stackedQuery.matches) {
				landTl.call(webSplash, null, 0.21);
				return;
			}
			landTl.fromTo(glow, { scale: 1.13 }, { scale: 1, duration: 0.85, ease: 'elastic.out(1.3, 0.32)', immediateRender: false }, 0.21);
			landTl.fromTo(glowRing, { scale: 1, opacity: 0.9 }, { scale: 1.16, opacity: 0, duration: 0.3, ease: 'power3.out', immediateRender: false }, 0.21);
			landTl.call(splash, null, 0.21);
		}

		/* 모바일(세로 배치)은 카드 이펙트, 태블릿·PC 는 원 이펙트 */
		var stackedQuery = window.matchMedia('(max-width: 767px)');

		function webSplash() {
			var w = web.offsetWidth;

			[0, 0.12].forEach(function (delay, index) {
				var ripple = document.createElement('span');
				ripple.className = 'main__sns__web__ripple';
				web.appendChild(ripple);
				gsap.fromTo(ripple, { xPercent: -50, yPercent: -50, scale: 0.2, opacity: index ? 0.6 : 0.9 }, {
					scale: (w * 1.7) / 100,
					opacity: 0,
					duration: 0.95,
					delay: delay,
					ease: 'power2.out',
					onComplete: function () { ripple.remove(); }
				});
			});

			var shine = document.createElement('span');
			shine.className = 'main__sns__web__shine';
			web.appendChild(shine);
			gsap.fromTo(shine, { x: -w * 0.5, rotation: 12, opacity: 1 }, {
				x: w * 1.15,
				duration: 0.75,
				delay: 0.05,
				ease: 'power2.inOut',
				onComplete: function () { shine.remove(); }
			});
		}

		var SPLASH_DROPS = 16;

		function splash() {
			var radius = glow.offsetWidth / 2;
			for (var d = 0; d < SPLASH_DROPS; d += 1) {
				var drop = document.createElement('span');
				drop.className = 'main__sns__drop';
				glow.appendChild(drop);
				var angle = (d / SPLASH_DROPS) * Math.PI * 2 + gsap.utils.random(-0.18, 0.18);
				var size = gsap.utils.random(5, 16);
				var startR = radius * gsap.utils.random(0.92, 1.02);
				var travel = gsap.utils.random(26, 70) * (size > 11 ? 0.7 : 1);
				var cos = Math.cos(angle);
				var sin = Math.sin(angle);
				gsap.set(drop, {
					width: size,
					height: size,
					xPercent: -50,
					yPercent: -50,
					x: cos * startR,
					y: sin * startR,
					scale: 0.3,
					opacity: gsap.utils.random(0.35, 0.8)
				});
				gsap.timeline({ onComplete: (function (el) { return function () { el.remove(); }; })(drop) })
					.to(drop, { scale: 1, duration: 0.08, ease: 'power2.out' }, 0)
					.to(drop, {
						x: cos * (startR + travel),
						y: sin * (startR + travel) + gsap.utils.random(8, 22),
						duration: gsap.utils.random(0.38, 0.5),
						ease: 'power3.out'
					}, 0)
					.to(drop, { scale: 0, opacity: 0, duration: 0.24, ease: 'power2.in' }, 0.18);
			}
		}

		function checkLanding(progress) {
			if (!landingReady) {
				landed = progress >= WEB_ARRIVE;
				return;
			}
			if (!landed && progress >= WEB_ARRIVE - 0.002) {
				landed = true;
				land();
			} else if (landed && progress < WEB_ARRIVE - 0.06) {
				landed = false;
				resetLanding();
				clearFx();
			}
		}

		function buildWebTl() {
			var progress = webTl ? webTl.progress() : 0;
			landingReady = false;
			if (webTl) webTl.progress(0).kill();

			webTl = gsap.timeline({
				paused: true,
				onUpdate: function () {
					renderCards(this.progress());
					checkLanding(this.progress());
				}
			})
				.fromTo(web, {
					y: WEB_FROM_Y,
					scale: WEB_FROM_SCALE
				}, {
					y: 0,
					scale: 1,
					duration: WEB_DUR,
					ease: 'none',
					immediateRender: false
				}, WEB_START)
				.fromTo(web, {
					autoAlpha: 0
				}, {
					autoAlpha: 1,
					duration: 0.15,
					ease: 'power1.out',
					immediateRender: false
				}, WEB_START)
				.to({}, { duration: 0 }, 1);
			webTl.progress(progress);
			landed = progress >= WEB_ARRIVE;
			landingReady = true;
		}

		buildWebTl();

		/* 카드 3장이 다 뜬 뒤부터 스크롤한 만큼만 파란 카드가 진행된다 */
		var BASE_MAX = 0.5;
		var introDone = false;
		var scrollProgress = 0;
		var base = 0;

		function webProgress() {
			if (!introDone) return 0;
			if (scrollProgress < base) base = scrollProgress;
			return gsap.utils.clamp(0, 1, (scrollProgress - base) / (1 - base));
		}

		function syncWeb(duration) {
			gsap.to(webTl, {
				progress: webProgress(),
				duration: duration,
				ease: 'power2.out',
				overwrite: true
			});
		}

		/* 카드가 다 뜨기 전엔 스크롤 잠금 (위로 올리면 즉시 해제) */
		var snsLocked = false;
		var lockSafety = null;
		var prevLockedInput = onLockedInput;

		function unlockSns() {
			if (!snsLocked) return;
			snsLocked = false;
			scrollLocked = false;
			if (lockSafety) lockSafety.kill();
			lockSafety = null;
		}

		function lockSns(y) {
			if (snsLocked || introDone) return;
			snsLocked = true;
			scrollLocked = true;
			scrollToY(y, { immediate: true });
			lockSafety = gsap.delayedCall(3, unlockSns);
		}

		onLockedInput = function (dir) {
			if (snsLocked) {
				if (dir < 0) unlockSns();
				return;
			}
			if (prevLockedInput) prevLockedInput(dir);
		};

		intro.eventCallback('onComplete', function () {
			unlockSns();
			if (introDone) return;
			introDone = true;
			base = Math.min(scrollProgress, BASE_MAX);
		});
		intro.eventCallback('onReverseComplete', function () {
			introDone = false;
			base = 0;
			syncWeb(0.3);
		});

		ScrollTrigger.create({
			trigger: section,
			start: 'top top',
			end: '+=120%',
			pin: true,
			invalidateOnRefresh: true,
			onRefresh: function (self) {
				baked = null;
				buildWebTl();
				scrollProgress = self.progress;
				webTl.progress(webProgress());
			},
			onEnter: function (self) {
				lockSns(self.start);
			},
			onUpdate: function (self) {
				scrollProgress = self.progress;
				syncWeb(0.3);
			}
		});
	})();

	/* =========================================================
	   PAIN POINTS
	   ========================================================= */
	(function initPainPoints() {
		var section = document.querySelector('#main__pain__section');
		if (!section) return;

		var items = Array.prototype.slice.call(section.querySelectorAll('.main__pain__item'));
		var icons = items.map(function (item) { return item.querySelector('img'); });
		if (!items.length) return;

		/* 모바일은 뒤 문장을 줄이거나 흐리지 않는다 */
		var PC_GAP = { prev: -112, prevStep: 42, next: 105, nextStep: 66, nextScale: 0.75, farOpacity: 0, blur: true };
		var MO_GAP = { prev: -80, prevStep: 33, next: 66, nextStep: 66, nextScale: 1, farOpacity: 0.13, blur: false };
		var moQuery = window.matchMedia('(max-width: 767px)');

		function itemState(index, active) {
			var delta = index - active;
			var g = moQuery.matches ? MO_GAP : PC_GAP;
			var s = moQuery.matches ? mobileScale() : 1;

			if (delta < 0) {
				return {
					y: (g.prev - (Math.abs(delta) - 1) * g.prevStep) * s,
					scale: 0.78,
					opacity: 0,
					filter: g.blur ? 'blur(6px)' : 'blur(0px)'
				};
			}

			if (delta === 0) {
				return { y: 0, scale: 1, opacity: 1, filter: 'blur(0px)' };
			}

			return {
				y: (g.next + (delta - 1) * g.nextStep) * s,
				scale: g.nextScale,
				opacity: delta === 1 ? 0.24 : (delta === 2 ? 0.13 : g.farOpacity),
				filter: !g.blur ? 'blur(0px)' : (delta === 1 ? 'blur(1.5px)' : 'blur(3px)')
			};
		}

		function syncPainIcons() {
			items.forEach(function (item) {
				var text = item.querySelector('p');
				item.style.setProperty('--pain-text-half', (text.offsetWidth / 2) + 'px');
			});
		}

		syncPainIcons();
		window.addEventListener('resize', syncPainIcons);
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(syncPainIcons);
		}

		items.forEach(function (item, index) {
			var state = itemState(index, 0);
			gsap.set(item, {
				y: state.y,
				scale: state.scale,
				opacity: state.opacity,
				filter: state.filter,
				transformOrigin: '50% 50%'
			});
			gsap.set(icons[index], {
				opacity: index === 0 ? 1 : 0,
				scale: index === 0 ? 1 : 0.65
			});
		});

		if (reduced) {
			items.forEach(function (item, index) {
				gsap.set(item, {
					y: index * 88,
					scale: 0.78,
					opacity: 1,
					filter: 'blur(0px)'
				});
				gsap.set(icons[index], { opacity: 1, scale: 1 });
			});
			return;
		}

		/* 스크롤은 단계만 고르고, 단계 전환은 짧은 트윈으로 끊어 친다. */
		var current = 0;

		var texts = items.map(function (item) { return item.querySelector('p'); });

		/* 문장이 함께 흐르고 도착하는 문장만 오버슈트 */
		function goToStep(activeIndex) {
			if (activeIndex === current) return;
			current = activeIndex;

			items.forEach(function (item, index) {
				var state = itemState(index, activeIndex);
				var arriving = index === activeIndex;
				var gone = state.opacity === 0;
				gsap.to(item, {
					y: state.y,
					scale: state.scale,
					duration: arriving ? 0.6 : 0.5,
					ease: arriving ? 'back.out(1.2)' : 'power3.out',
					overwrite: 'auto'
				});
				gsap.to(item, {
					opacity: state.opacity,
					filter: state.filter,
					duration: gone ? 0.22 : 0.4,
					ease: gone ? 'power1.out' : 'power2.out',
					overwrite: 'auto'
				});
			});

			popActive(activeIndex, 0.12);
		}

		/* 도착한 문장 눌림 + 아이콘 팝 */
		function popActive(activeIndex, delay) {
			var text = texts[activeIndex];
			if (text) {
				gsap.killTweensOf(text);
				gsap.timeline({ delay: delay + 0.04 })
					.to(text, { scaleX: 1.04, scaleY: 0.9, transformOrigin: '50% 100%', duration: 0.08, ease: 'sine.out' })
					.to(text, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1.2, 0.4)' });
			}

			icons.forEach(function (icon, index) {
				if (!icon) return;
				gsap.killTweensOf(icon);
				if (index === activeIndex) {
					gsap.fromTo(icon, { scale: 0.3, rotation: -28 }, {
						scale: 1,
						rotation: 0,
						duration: 0.65,
						delay: delay,
						ease: 'elastic.out(1.3, 0.42)'
					});
					gsap.to(icon, { opacity: 1, duration: 0.15, delay: delay });
				} else {
					gsap.to(icon, { opacity: 0, scale: 0.7, rotation: 12, duration: 0.2, ease: 'power2.in' });
				}
			});
		}

		/* 섹션 진입 시 첫 문장 등장 */
		var introShown = false;

		function hideIntro() {
			gsap.killTweensOf(items);
			gsap.set(items, {
				y: function (index) { return itemState(index, 0).y + 70; },
				scale: function (index) { return itemState(index, 0).scale * 0.7; },
				opacity: 0
			});
			gsap.set(icons, { opacity: 0, scale: 0.3 });
		}

		function playIntro() {
			gsap.to(items, {
				y: function (index) { return itemState(index, 0).y; },
				scale: function (index) { return itemState(index, 0).scale; },
				duration: 0.6,
				ease: 'back.out(2)',
				stagger: 0.09,
				overwrite: 'auto'
			});
			gsap.to(items, {
				opacity: function (index) { return itemState(index, 0).opacity; },
				filter: function (index) { return itemState(index, 0).filter; },
				duration: 0.3,
				ease: 'power2.out',
				stagger: 0.09
			});
			popActive(0, 0.22);
		}

		hideIntro();

		ScrollTrigger.create({
			trigger: section,
			start: 'top 55%',
			onEnter: function () {
				if (introShown) return;
				introShown = true;
				if (current === 0) playIntro();
			},
			onLeaveBack: function () {
				introShown = false;
				if (current === 0) hideIntro();
			}
		});

		ScrollTrigger.create({
			trigger: section,
			start: 'top top',
			end: '+=240%',
			pin: true,
			invalidateOnRefresh: true,
			onUpdate: function (self) {
				goToStep(Math.min(items.length - 1, Math.floor(self.progress * items.length)));
			}
		});
	})();

	/* =========================================================
	   SOLUTION — 타이틀 하이라이트
	   ========================================================= */
	(function initSolutionHighlight() {
		var title = document.querySelector('.main__solution__title');
		if (!title || !title.querySelector('strong') || reduced) return;

		title.classList.add('is-hl-ready');

		var reveal = gsap.fromTo(title,
			{ '--hl-hide': '100%' },
			{ '--hl-hide': '0%', duration: 0.42, ease: 'power3.inOut', paused: true }
		);

		/* 켜짐/꺼짐 지점을 벌려 둬야 터치 스크롤 떨림에 on/off 가 반복되지 않는다 */
		ScrollTrigger.create({
			trigger: title,
			start: 'top 82%',
			invalidateOnRefresh: true,
			onEnter: function () { reveal.play(); }
		});

		ScrollTrigger.create({
			trigger: title,
			start: 'top bottom',
			invalidateOnRefresh: true,
			onLeaveBack: function () { reveal.reverse(); }
		});
	})();

	/* =========================================================
	   SOLUTION — floating visual cluster
	   ========================================================= */
	(function initSolutionVisuals() {
		var section = document.querySelector('#main__solution__section');
		if (!section) return;

		var visuals = [
			section.querySelector('.main__solution__visual--building'),
			section.querySelector('.main__solution__visual--setting'),
			section.querySelector('.main__solution__visual--main'),
			section.querySelector('.main__solution__visual--event'),
			section.querySelector('.main__solution__visual--astro')
		].filter(Boolean);

		if (!visuals.length) return;

		if (reduced) {
			gsap.set(visuals, { autoAlpha: 1, scale: 1, y: 0 });
			return;
		}

		gsap.set(visuals, {
			autoAlpha: 0,
			scale: 0.7,
			y: 18,
			transformOrigin: '50% 50%'
		});

		gsap.timeline({
			scrollTrigger: {
				trigger: section,
				start: 'top 68%',
				toggleActions: 'play none none none',
				once: true,
				invalidateOnRefresh: true
			}
		}).to(visuals, {
			autoAlpha: 1,
			scale: 1,
			y: 0,
			duration: 0.42,
			ease: 'back.out(1.8)',
			stagger: 0.065
		});

		gsap.timeline({
			scrollTrigger: {
				trigger: section,
				start: 'top bottom',
				end: 'bottom top',
				scrub: 1,
				invalidateOnRefresh: true
			}
		})
			.fromTo(visuals[0],
				{ yPercent: 7, xPercent: -2 },
				{ yPercent: -9, xPercent: 2, ease: 'none' }, 0)
			.fromTo(visuals[1],
				{ yPercent: 10, xPercent: 2 },
				{ yPercent: -13, xPercent: -2, ease: 'none' }, 0)
			.fromTo(visuals[2],
				{ yPercent: 7, xPercent: -1 },
				{ yPercent: -11, xPercent: 1, ease: 'none' }, 0)
			.fromTo(visuals[3],
				{ yPercent: 14, xPercent: 3 },
				{ yPercent: -17, xPercent: -2, ease: 'none' }, 0)
			.fromTo(visuals[4],
				{ yPercent: 17, xPercent: 2 },
				{ yPercent: -22, xPercent: -3, ease: 'none' }, 0);
	})();

	/* =========================================================
	   PRODUCTION COMPARISON
	   ========================================================= */
	(function initProductionComparison() {
		var section = document.querySelector('#main__compare__section');
		if (!section) return;

		var intro = section.querySelector('.main__compare__intro');
		var highlight = section.querySelector('.main__compare__highlight-bg');
		var result = section.querySelector('.main__compare__result');
		var resultTitle = section.querySelector('.main__compare__result-title');
		var cards = Array.prototype.slice.call(section.querySelectorAll('.main__compare__card'));
		var tagGroups = Array.prototype.slice.call(section.querySelectorAll('.main__compare__tags'));
		var tags = Array.prototype.slice.call(section.querySelectorAll('.main__compare__tags li'));

		if (!intro || !highlight || !result || !resultTitle || !cards.length) return;

		gsap.set(highlight, { scaleX: 0, transformOrigin: '0 50%' });
		gsap.set(intro, { autoAlpha: 1, y: 0, scale: 1 });
		gsap.set(result, { autoAlpha: 0 });
		gsap.set(resultTitle, { y: 50, autoAlpha: 0 });
		gsap.set(cards, { y: 90, scaleX: 1.12, scaleY: 0.6, autoAlpha: 0, transformOrigin: '50% 100%' });		gsap.set(tags, {
			scale: 0.72,
			autoAlpha: 0
		});

		/* 호버는 마우스 + 1025px 이상에서만, 캡슐 낙하 후 HOVER_DELAY 뒤부터 */
		var canCardHover = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1025px)').matches;
		var HOVER_DELAY = 1;
		var hoverDelay = null;
		var hoverOpeners = [];

		function setHoverReady(card, on) {
			card.classList.toggle('is-hover-ready', on);
			hoverOpeners.forEach(function (item) {
				if (item.card !== card) return;
				if (!on) {
					gsap.killTweensOf(item.flair);
					gsap.set(item.flair, { scale: 0 });
				} else if (card.matches(':hover')) {
					item.open(item.lastEvent);
				}
			});
		}

		cards.forEach(function (card) {
			var flair = card.querySelector('.main__compare__hover-flair');
			if (!flair) return;
			var xSet = gsap.quickSetter(flair, 'xPercent');
			var ySet = gsap.quickSetter(flair, 'yPercent');

			gsap.set(flair, { scale: 0, transformOrigin: '0 0' });

			function getXY(event) {
				var rect = card.getBoundingClientRect();
				var clientX = event && typeof event.clientX === 'number' ? event.clientX : rect.left + rect.width / 2;
				var clientY = event && typeof event.clientY === 'number' ? event.clientY : rect.top + rect.height / 2;
				return {
					x: gsap.utils.clamp(0, 100, ((clientX - rect.left) / rect.width) * 100),
					y: gsap.utils.clamp(0, 100, ((clientY - rect.top) / rect.height) * 100)
				};
			}

			var opener = { card: card, flair: flair, open: null, lastEvent: null };

			function openHover(event) {
				if (event && typeof event.clientX === 'number') opener.lastEvent = event;
				if (!card.classList.contains('is-hover-ready')) return;
				var point = getXY(event);
				xSet(point.x);
				ySet(point.y);
				gsap.killTweensOf(flair);
				gsap.to(flair, {
					scale: 1,
					duration: 0.58,
					ease: 'power3.out'
				});
			}

			function moveHover(event) {
				opener.lastEvent = event;
				if (!card.classList.contains('is-hover-ready')) return;
				var point = getXY(event);
				gsap.to(flair, {
					xPercent: point.x,
					yPercent: point.y,
					duration: 0.42,
					ease: 'power2.out',
					overwrite: 'auto'
				});
			}

			function closeAndJiggle(event) {
				if (!card.classList.contains('is-hover-ready')) return;
				var point = getXY(event);
				gsap.killTweensOf(flair);
				gsap.to(flair, {
					xPercent: point.x > 90 ? point.x + 20 : (point.x < 10 ? point.x - 20 : point.x),
					yPercent: point.y > 90 ? point.y + 20 : (point.y < 10 ? point.y - 20 : point.y),
					scale: 0,
					duration: 0.4,
					ease: 'power2.out'
				});
				jiggleCardTags(card);
			}

			opener.open = openHover;
			hoverOpeners.push(opener);

			if (!canCardHover) return;

			card.addEventListener('pointerenter', function (event) {
				if (event.pointerType === 'mouse') openHover(event);
			});
			card.addEventListener('pointermove', function (event) {
				if (event.pointerType === 'mouse') moveHover(event);
			});
			card.addEventListener('pointerleave', function (event) {
				if (event.pointerType === 'mouse') closeAndJiggle(event);
			});
			/* 키보드 포커스만. 새 탭 열림으로 창이 blur 될 땐 무시 */
			card.addEventListener('focus', function (event) {
				if (card.matches(':focus-visible')) openHover(event);
			});
			card.addEventListener('blur', function (event) {
				if (!document.hasFocus() || document.hidden) return;
				if (card.matches(':hover')) return;
				closeAndJiggle(event);
			});
		});

		if (reduced) {
			gsap.set(highlight, { scaleX: 1 });
			gsap.set(section.querySelectorAll('.main__compare__highlight-line'), { backgroundSize: '100% 93%' });
			gsap.set(intro, { autoAlpha: 0 });
			gsap.set(result, { autoAlpha: 1 });
			gsap.set(resultTitle, { y: 0, autoAlpha: 1 });
			gsap.set(cards, { y: 0, scale: 1, autoAlpha: 1 });
			gsap.set(tags, { x: 0, y: 0, scale: 1, autoAlpha: 1 });
			if (canCardHover) cards.forEach(function (card) { setHoverReady(card, true); });
			return;
		}

		var physicsRuns = [];
		var dropDelay = null;

		function stopTagPhysics() {
			physicsRuns.forEach(function (run) { run.stop(); });
			physicsRuns = [];
			cards.forEach(function (card) { setHoverReady(card, false); });
			if (dropDelay) {
				dropDelay.kill();
				dropDelay = null;
			}
			if (hoverDelay) {
				hoverDelay.kill();
				hoverDelay = null;
			}
		}

		function runTagPhysics(container, groupIndex) {
			var run = createTagDrop(container, groupIndex * 40, { stagger: 70, gravity: 1.5 });
			if (run) physicsRuns.push(run);
		}

		function startTagPhysics() {
			stopTagPhysics();
			tagGroups.forEach(function (group, index) {
				runTagPhysics(group, index);
			});
			if (!canCardHover) return;
			hoverDelay = gsap.delayedCall(HOVER_DELAY, function () {
				hoverDelay = null;
				cards.forEach(function (card) { setHoverReady(card, true); });
			});
		}

		function jiggleCardTags(card) {
			if (!canCardHover || document.hidden) return;
			var container = card.querySelector('.main__compare__tags');
			physicsRuns.forEach(function (run) {
				if (run.container === container && run.kick) run.kick();
			});
		}

		/* 모바일은 두 줄 하이라이트를 순서대로 채운다 */
		var highlightLines = Array.prototype.slice.call(section.querySelectorAll('.main__compare__highlight-line'));
		var splitHighlight = window.matchMedia('(max-width: 767px)').matches && highlightLines.length;
		var highlightTl = gsap.timeline({ paused: true });
		if (splitHighlight) {
			highlightTl.to(highlightLines, {
				backgroundSize: '100% 93%',
				duration: 0.36,
				ease: 'power3.inOut',
				stagger: 0.24
			});
		} else {
			highlightTl.to(highlight, {
				scaleX: 1,
				duration: 0.42,
				ease: 'power3.inOut'
			});
		}

		var revealTl = gsap.timeline({ paused: true })
			.to(intro, {
				y: -70,
				scale: 0.96,
				autoAlpha: 0,
				duration: 0.38,
				ease: 'power2.in'
			})
			.to(result, {
				autoAlpha: 1,
				duration: 0.1
			}, '>-0.08')
			.to(resultTitle, {
				y: 0,
				autoAlpha: 1,
				duration: 0.45,
				ease: 'back.out(1.8)'
			})
			/* 눌린 채 올라와 늘어났다 퍼지며 제자리 */
			.to(cards, {
				autoAlpha: 1,
				duration: 0.15
			}, '<0.05')
			.to(cards, {
				keyframes: [
					{ y: 0, scaleX: 0.95, scaleY: 1.08, duration: 0.22, ease: 'power2.out' },
					{ scaleX: 1.03, scaleY: 0.96, duration: 0.14, ease: 'sine.inOut' },
					{ scaleX: 1, scaleY: 1, duration: 0.3, ease: 'back.out(2)' }
				]
			}, '<');

		var highlightOn = false;
		var resultOn = false;

		function showHighlight() {
			if (highlightOn) return;
			highlightOn = true;
			highlightTl.timeScale(1).play();
		}

		function hideHighlight() {
			if (!highlightOn) return;
			highlightOn = false;
			highlightTl.timeScale(1.15).reverse();
		}

		function showResult() {
			if (resultOn) return;
			resultOn = true;
			revealTl.timeScale(1).play();
			dropDelay = gsap.delayedCall(0.8, startTagPhysics);
		}

		function hideResult() {
			if (!resultOn) return;
			resultOn = false;
			stopTagPhysics();
			gsap.to(tags, { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
			revealTl.timeScale(1.15).reverse();
		}

		ScrollTrigger.create({
			trigger: section,
			start: 'top top',
			end: '+=170%',
			pin: true,
			invalidateOnRefresh: true,
			onEnterBack: function () {
				highlightTl.progress(1).pause();
				revealTl.progress(1).pause();
				highlightOn = true;
				resultOn = true;
			},
			onLeave: function () {
				showHighlight();
				showResult();
			},
			onLeaveBack: function () {
				hideResult();
				hideHighlight();
			},
			onUpdate: function (self) {
				if (self.direction > 0) {
					if (self.progress >= 0.1) showHighlight();
					if (self.progress >= 0.3) showResult();
				} else {
					if (self.progress < 0.24) hideResult();
					if (self.progress < 0.05) hideHighlight();
				}
			}
		});
	})();

	/* =========================================================
	   PERSONA — 카드 스택 넘김
	   ========================================================= */
	(function initPersonaCards() {
		var section = document.querySelector('#main__persona__section');
		var deck = section ? section.querySelector('.main__persona__deck') : null;
		if (!section || !deck) return;

		var cards = Array.prototype.slice.call(deck.querySelectorAll('.main__persona__card'));
		if (cards.length < 2) return;

		/* 모바일은 CSS 가로 스와이프. 마우스는 네이티브 드래그 스크롤이 없어 직접 끈다 */
		if (window.matchMedia('(max-width: 767px)').matches) {
			bindMouseDrag(section.querySelector('.main__persona__stage'));
			return;
		}

		function bindMouseDrag(scroller) {
			if (!scroller) return;
			var FLICK = 50;
			var startX = 0;
			var startLeft = 0;
			var startIndex = 0;
			var dragging = false;
			var moved = false;
			var snapTimer = 0;

			function cardOffset(card) {
				var pad = parseFloat(window.getComputedStyle(scroller).scrollPaddingLeft) || 0;
				return card.getBoundingClientRect().left - scroller.getBoundingClientRect().left - pad;
			}

			function nearestIndex() {
				var best = 0;
				cards.forEach(function (card, i) {
					if (Math.abs(cardOffset(card)) < Math.abs(cardOffset(cards[best]))) best = i;
				});
				return best;
			}

			scroller.addEventListener('pointerdown', function (e) {
				if (e.pointerType !== 'mouse' || e.button !== 0) return;
				e.preventDefault();
				clearTimeout(snapTimer);
				dragging = true;
				moved = false;
				startX = e.clientX;
				startLeft = scroller.scrollLeft;
				startIndex = nearestIndex();
			});

			window.addEventListener('pointermove', function (e) {
				if (!dragging) return;
				var dx = e.clientX - startX;
				if (!moved && Math.abs(dx) < 4) return;
				if (!moved) {
					moved = true;
					scroller.style.scrollSnapType = 'none';
				}
				scroller.scrollLeft = startLeft - dx;
			});

			function release(e) {
				if (!dragging) return;
				dragging = false;
				if (!moved) return;
				var dx = e.clientX - startX;
				var index = Math.abs(dx) > FLICK
					? gsap.utils.clamp(0, cards.length - 1, startIndex + (dx < 0 ? 1 : -1))
					: nearestIndex();
				scroller.scrollTo({ left: scroller.scrollLeft + cardOffset(cards[index]), behavior: 'smooth' });
				/* 부드러운 이동이 끝난 뒤 스냅을 되돌려야 중간에 튀지 않는다 */
				snapTimer = setTimeout(function () { scroller.style.scrollSnapType = ''; }, 500);
			}
			window.addEventListener('pointerup', release);
			window.addEventListener('pointercancel', release);

			/* 끌고 난 직후의 클릭·이미지 드래그는 막는다 */
			scroller.addEventListener('click', function (e) {
				if (!moved) return;
				e.preventDefault();
				e.stopPropagation();
				moved = false;
			}, true);
			scroller.addEventListener('dragstart', function (e) { e.preventDefault(); });
		}

		var maxIndex = cards.length - 1;

		function stackAt(depth) {
			if (depth <= 0) {
				return { x: 0, y: 0, rotate: 0, scale: 1, autoAlpha: 1, zIndex: 50 };
			}

			var side = depth % 2 === 1 ? -1 : 1;
			var tier = Math.ceil(depth / 2);

			return {
				x: side * (12 + tier * 16),
				y: 6 + tier * 9,
				rotate: side * (1.5 + tier * 0.25),
				scale: Math.max(0.84, 1 - depth * 0.028),
				autoAlpha: 1,
				zIndex: 40 - depth
			};
		}

		function goneState() {
			return {
				x: -220,
				y: -28,
				rotate: -14,
				scale: 0.94,
				autoAlpha: 0,
				zIndex: 1
			};
		}

		/* 지나간 카드는 숨기고, 남은 실제 카드만 뒤에 스택 */
		function stateFor(index, active) {
			var depth = index - active;
			if (depth < 0) return goneState();
			return stackAt(depth);
		}

		function place(active) {
			cards.forEach(function (card, i) {
				gsap.set(card, Object.assign({ force3D: true }, stateFor(i, active)));
			});
		}

		place(0);

		if (reduced) return;

		/* 넘김 한 번 = 1, 카드가 앞에 선 뒤엔 DWELL 만큼 머문다 */
		var DWELL = .8;
		var STEP = 1 + DWELL;
		var SCROLL_PER_UNIT = 32;
		var tl = gsap.timeline({ paused: true, defaults: { force3D: true, immediateRender: false } });
		tl.addLabel('card0', DWELL / 2);

		/* 뒤 카드는 흰 면만, 앞으로 나올 때 제목 → 캐릭터 → 말풍선 순으로 등장 */
		var HIDDEN = {
			head: { autoAlpha: 0, y: 16 },
			character: { autoAlpha: 0, y: 22, scale: 0.94, transformOrigin: '50% 100%' },
			bubble: { autoAlpha: 0, y: 10, scale: 0.8, transformOrigin: '50% 100%' }
		};
		var SHOWN = {
			head: { autoAlpha: 1, y: 0 },
			character: { autoAlpha: 1, y: 0, scale: 1 },
			bubble: { autoAlpha: 1, y: 0, scale: 1 }
		};
		var REVEAL = {
			head: { at: 0.22, duration: 0.5, ease: 'power3.out' },
			character: { at: 0.3, duration: 0.6, ease: 'back.out(1.3)' },
			bubble: { at: 0.44, duration: 0.56, ease: 'back.out(1.8)' }
		};

		function revealParts(card) {
			return {
				head: card.querySelector('.main__persona__card-head'),
				character: card.querySelector('.main__persona__character'),
				bubble: card.querySelector('.main__persona__bubble')
			};
		}

		function reveal(card, at) {
			var parts = revealParts(card);
			Object.keys(parts).forEach(function (key) {
				if (!parts[key]) return;
				tl.fromTo(parts[key], HIDDEN[key], Object.assign({}, SHOWN[key], {
					duration: REVEAL[key].duration,
					ease: REVEAL[key].ease
				}), at + REVEAL[key].at);
			});
		}

		for (var step = 0; step < maxIndex; step += 1) {
			var at = DWELL + step * STEP;
			var leaving = cards[step];
			var entering = cards[step + 1];

			tl.fromTo(leaving,
				Object.assign({}, stateFor(step, step), { zIndex: 80 }),
				Object.assign(goneState(), { zIndex: 80, duration: 1, ease: 'none' }), at);

			/* 남은 카드는 한 칸씩 앞으로 */
			for (var i = step + 1; i < cards.length; i += 1) {
				tl.fromTo(cards[i], stateFor(i, step),
					Object.assign({}, stateFor(i, step + 1), { duration: 1, ease: 'back.out(1.7)' }), at);
			}

			reveal(entering, at);
			tl.addLabel('card' + (step + 1), at + 1 + DWELL / 2);
		}
		tl.to({}, { duration: DWELL }, maxIndex * STEP);

		cards.slice(1).forEach(function (card) {
			var parts = revealParts(card);
			Object.keys(parts).forEach(function (key) {
				if (parts[key]) gsap.set(parts[key], HIDDEN[key]);
			});
		});

		/* 머무는 구간을 벗어나면 바로 출발해 정해진 속도로 끝까지 넘긴다 */
		var EARLY = 0.04;
		var FLIP_DUR = 0.4;
		var current = 0;
		var flip = null;

		/* 머무는 구간은 건너뛰고 실제 넘김 구간만 재생 */
		function goTo(index) {
			if (flip) flip.kill();
			var now = tl.time();
			var forward = index * STEP > now;
			var resting = Math.floor(now / STEP + 1e-6);
			var inDwell = now - resting * STEP <= DWELL + 1e-6;
			var from = inDwell ? resting * STEP + (forward ? DWELL : 0) : now;
			var to = forward ? index * STEP : index * STEP + DWELL;
			tl.time(from);
			var cardsMoved = Math.max(1, Math.round(Math.abs(to - from) / STEP + 0.4));
			var duration = FLIP_DUR * (1 + (cardsMoved - 1) * 0.35);
			flip = tl.tweenTo(to, {
				duration: duration,
				ease: 'power3.out',
				overwrite: true
			});
		}

		var total = tl.duration();
		var snapPoints = cards.map(function (card, k) { return (k * STEP + DWELL / 2) / total; });

		/* 스크롤이 건너뛰었을 땐 애니 없이 맞춘다 */
		function syncInstant(progress) {
			var k = gsap.utils.clamp(0, maxIndex, Math.round((progress * total - DWELL / 2) / STEP));
			if (flip) flip.kill();
			flip = null;
			current = k;
			tl.time(k * STEP);
		}

		ScrollTrigger.create({
			trigger: section,
			start: 'top top',
			end: '+=' + Math.round(total * SCROLL_PER_UNIT) + '%',
			pin: true,
			invalidateOnRefresh: true,
			onRefresh: function (self) { syncInstant(self.progress); },
			onLeave: function () { if (current !== maxIndex) syncInstant(1); },
			onLeaveBack: function () { if (current !== 0) syncInstant(0); },
			onUpdate: function (self) {
				var pos = self.progress * total;
				var next = current;
				if (self.direction > 0) {
					while (next < maxIndex && pos > next * STEP + DWELL + EARLY) next += 1;
				} else {
					while (next > 0 && pos < next * STEP - EARLY) next -= 1;
				}
				if (next === current) return;
				current = next;
				goTo(current);
			},
			/* 멈추면 현재 카드 구간 가운데로 스냅 */
			snap: {
				snapTo: function () { return snapPoints[current]; },
				duration: { min: 0.2, max: 0.4 },
				delay: 0.05,
				ease: 'power2.inOut'
			}
		});
	})();

	/* =========================================================
	   STEP 카드 순차 등장
	   ========================================================= */
	(function initProcess() {
		var section = document.querySelector('#main__process__section');
		if (!section) return;

		var cards = Array.prototype.slice.call(section.querySelectorAll('.main__process__card'));
		var imgs = cards.map(function (card) { return card.querySelector('.main__process__img'); });
		var title = section.querySelector('.main__process__title');
		if (!cards.length || reduced) return;

		if (title) gsap.set(title, { autoAlpha: 0, y: 40 });
		gsap.set(cards, { autoAlpha: 0, y: 60, scale: 0.86, transformOrigin: '50% 100%' });
		gsap.set(imgs, {
			autoAlpha: 0,
			y: 50,
			scale: 0.45,
			rotation: function (i) { return i % 2 ? 8 : -8; },
			transformOrigin: '50% 80%'
		});

		var tl = gsap.timeline({ paused: true });

		if (title) {
			tl.to(title, {
				autoAlpha: 1,
				y: 0,
				duration: 0.4,
				ease: 'power3.out'
			}, 0);
		}

		/* 제목 → 카드 뿅 → 이미지 팟 */
		cards.forEach(function (card, i) {
			var at = 0.12 + i * 0.12;
			tl.to(card, {
				autoAlpha: 1,
				y: 0,
				scale: 1,
				duration: 0.45,
				ease: 'back.out(1.8)'
			}, at)
				.to(imgs[i], {
					autoAlpha: 1,
					duration: 0.15,
					ease: 'power1.out'
				}, at + 0.14)
				.to(imgs[i], {
					y: 0,
					scale: 1,
					rotation: 0,
					duration: 0.5,
					ease: 'back.out(2.6)'
				}, at + 0.14);
		});

		ScrollTrigger.create({
			trigger: section.querySelector('.main__process__list') || section,
			start: 'top 85%',
			onEnter: function () { tl.timeScale(1).play(); },
			onLeaveBack: function () { tl.timeScale(1.6).reverse(); }
		});
	})();

	/* =========================================================
	   OFFER — 가격 하이라이트 + 캡슐 낙하
	   ========================================================= */
	(function initOffer() {
		var section = document.querySelector('#main__offer__section');
		if (!section) return;

		var card = section.querySelector('.main__offer__card');
		var highlight = section.querySelector('.main__offer__highlight');
		var tagBox = section.querySelector('.main__offer__tags');
		var tags = tagBox ? Array.prototype.slice.call(tagBox.querySelectorAll('li')) : [];
		if (!card || !highlight || !tagBox) return;

		if (reduced) {
			tagBox.classList.add('is-static');
			return;
		}

		gsap.set(highlight, { scaleX: 0 });
		gsap.set(tags, { autoAlpha: 0 });
		gsap.set(card, { autoAlpha: 0 });

		var dropRun = null;
		var dropDelay = null;
		var highlightDelay = null;

		/* 가격 롤링 — ROLL_FROM/ROLL_TO 자릿수는 같아야 한다 */
		var priceNum = section.querySelector('.main__offer__price-num');
		/* 브랜딩고: 금액은 HTML data-roll-from / data-roll-to 에서 읽는다 */
		var ROLL_FROM = (priceNum && priceNum.getAttribute('data-roll-from')) || '80';
		var ROLL_TO = (priceNum && priceNum.getAttribute('data-roll-to')) || '56';
		var ROLL_LOOPS = [0, 1];
		var ROLL_DUR = [0.7, 0.95];
		var rollStrips = [];

		function buildRoll() {
			if (!priceNum || ROLL_FROM.length !== ROLL_TO.length) return;
			var style = getComputedStyle(priceNum);
			var fontSize = parseFloat(style.fontSize);
			var lineHeight = parseFloat(style.lineHeight) || fontSize * 1.2;
			/* 롤링 창은 하이라이트 높이만큼 */
			var windowHeight = Math.min(lineHeight, highlight.offsetHeight || lineHeight);
			var h = (windowHeight / fontSize) + 'em';
			var offset = ((lineHeight - windowHeight) / 2 / fontSize) + 'em';

			priceNum.setAttribute('aria-label', ROLL_TO + '만원');
			priceNum.textContent = '';

			ROLL_FROM.split('').forEach(function (char, i) {
				var from = Number(char);
				var to = Number(ROLL_TO.charAt(i));
				var steps = (from - to + 10) % 10 + 10 * (ROLL_LOOPS[i] || 0);
				var mask = document.createElement('span');
				var strip = document.createElement('span');
				mask.className = 'main__offer__roll';
				mask.style.height = h;
				mask.style.marginTop = offset;
				mask.setAttribute('aria-hidden', 'true');
				strip.className = 'main__offer__roll-strip';
				for (var s = 0; s <= steps; s += 1) {
					var digit = document.createElement('span');
					digit.style.height = h;
					digit.style.lineHeight = h;
					digit.textContent = (from - s + 100) % 10;
					strip.appendChild(digit);
				}
				mask.appendChild(strip);
				priceNum.appendChild(mask);
				rollStrips.push({ strip: strip, steps: steps, duration: ROLL_DUR[i] || 0.7 });
			});

			var unit = document.createElement('span');
			unit.setAttribute('aria-hidden', 'true');
			unit.textContent = '만원';
			priceNum.appendChild(unit);
		}
		buildRoll();

		var highlightTl = gsap.timeline({ paused: true })
			.to(highlight, {
				scaleX: 1,
				duration: 0.7,
				ease: 'power3.inOut'
			});
		rollStrips.forEach(function (roll) {
			highlightTl.to(roll.strip, {
				yPercent: -100 * roll.steps / (roll.steps + 1),
				duration: roll.duration,
				ease: 'power3.inOut'
			}, 0);
		});

		/* 모바일은 CSS scale 을 기준으로 팝 후 인라인 transform 제거 */
		function popCard() {
			gsap.killTweensOf(card);
			gsap.set(card, { clearProps: 'transform' });
			var base = Number(gsap.getProperty(card, 'scale')) || 1;
			var origin = base === 1 ? '50% 100%' : '50% 0%';
			/* 눌린 채 올라와 늘어났다 퍼지며 제자리 */
			gsap.set(card, {
				y: 90 * base,
				scaleX: base * 1.12,
				scaleY: base * 0.6,
				autoAlpha: 0,
				transformOrigin: origin
			});
			gsap.to(card, { autoAlpha: 1, duration: 0.15 });
			gsap.to(card, {
				keyframes: [
					{ y: 0, scaleX: base * 0.95, scaleY: base * 1.08, duration: 0.22, ease: 'power2.out' },
					{ scaleX: base * 1.03, scaleY: base * 0.96, duration: 0.14, ease: 'sine.inOut' },
					{ scaleX: base, scaleY: base, duration: 0.3, ease: 'back.out(2)' }
				],
				clearProps: 'transform'
			});
		}

		function show() {
			gsap.killTweensOf(tags);
			popCard();
			if (highlightDelay) highlightDelay.kill();
			highlightDelay = gsap.delayedCall(0.35, function () {
				highlightDelay = null;
				highlightTl.timeScale(1).play();
			});
			if (dropDelay) dropDelay.kill();
			dropDelay = gsap.delayedCall(0.75, function () {
				dropDelay = null;
				if (dropRun) dropRun.stop();
				dropRun = createTagDrop(tagBox, 0);
			});
		}

		function hide() {
			if (highlightDelay) {
				highlightDelay.kill();
				highlightDelay = null;
			}
			highlightTl.timeScale(1.4).reverse();
			gsap.killTweensOf(card);
			gsap.to(card, { autoAlpha: 0, duration: 0.25, clearProps: 'transform' });
			if (dropDelay) {
				dropDelay.kill();
				dropDelay = null;
			}
			if (dropRun) {
				dropRun.stop();
				dropRun = null;
			}
			gsap.to(tags, { autoAlpha: 0, duration: 0.25, overwrite: true });
		}

		ScrollTrigger.create({
			trigger: card,
			start: 'top 65%',
			onEnter: show,
			onLeaveBack: hide
		});
	})();

	/* =========================================================
	   FAQ — 순차 등장 + 하나만 열리는 아코디언
	   ========================================================= */
	(function initFaq() {
		var section = document.querySelector('#main__faq__section');
		if (!section) return;

		var title = section.querySelector('.main__faq__title');
		var items = Array.prototype.slice.call(section.querySelectorAll('.main__faq__item'));
		if (!items.length) return;

		/* 고무 탄성 — 열 때 늘어나고 닫힌 직후 떨린다 */
		function stretchRubber(item, duration) {
			gsap.killTweensOf(item, 'scaleX,scaleY');
			gsap.timeline()
				.to(item, {
					scaleY: 1.04,
					scaleX: 0.993,
					transformOrigin: '50% 0%',
					duration: duration * 0.75,
					ease: 'sine.inOut'
				})
				.to(item, {
					scaleY: 1,
					scaleX: 1,
					duration: 0.4,
					ease: 'back.out(2.2)'
				});
		}

		function twangRubber(item) {
			gsap.killTweensOf(item, 'scaleX,scaleY');
			gsap.to(item, {
				scaleY: 1,
				scaleX: 1,
				duration: 0.7,
				ease: 'elastic.out(1.4, 0.26)'
			});
		}

		function compressRubber(item, duration) {
			gsap.killTweensOf(item, 'scaleX,scaleY');
			gsap.to(item, {
				scaleY: 0.9,
				scaleX: 1.014,
				transformOrigin: '50% 0%',
				duration: duration,
				ease: 'power3.in'
			});
		}

		function setOpen(item, open) {
			var button = item.querySelector('.main__faq__question');
			var answer = item.querySelector('.main__faq__answer');
			if (!button || !answer) return;
			var text = answer.firstElementChild;

			button.setAttribute('aria-expanded', open ? 'true' : 'false');
			item.classList.toggle('is-open', open);
			gsap.killTweensOf([answer, text]);

			if (reduced) {
				answer.hidden = !open;
				gsap.set(answer, { height: open ? 'auto' : 0 });
				return;
			}

			if (open) {
				if (answer.hidden) {
					answer.hidden = false;
					gsap.set(answer, { height: 0 });
				}
				gsap.to(answer, { height: 'auto', duration: 0.3, ease: 'power2.inOut' });
				stretchRubber(item, 0.3);
				if (text) {
					gsap.fromTo(text, { autoAlpha: 0 }, {
						autoAlpha: 1,
						duration: 0.25,
						delay: 0.08,
						ease: 'power1.out'
					});
				}
			} else {
				compressRubber(item, 0.18);
				gsap.to(answer, {
					height: 0,
					duration: 0.18,
					ease: 'power3.in',
					onComplete: function () {
						answer.hidden = true;
						twangRubber(item);
					}
				});
			}
		}

		items.forEach(function (item) {
			var button = item.querySelector('.main__faq__question');
			if (!button) return;
			function toggle() {
				var willOpen = !item.classList.contains('is-open');
				items.forEach(function (other) {
					if (other !== item && other.classList.contains('is-open')) setOpen(other, false);
				});
				setOpen(item, willOpen);
			}
			button.addEventListener('click', toggle);

			/* 설명을 눌러도 여닫는다 (링크·텍스트 선택 제외) */
			var answer = item.querySelector('.main__faq__answer');
			if (answer) {
				answer.addEventListener('click', function (event) {
					if (event.target.closest('a, button')) return;
					var selection = window.getSelection && window.getSelection();
					if (selection && !selection.isCollapsed && answer.contains(selection.anchorNode)) return;
					toggle();
				});
			}
		});

		if (reduced) return;

		if (title) gsap.set(title, { autoAlpha: 0, y: 40 });
		gsap.set(items, { autoAlpha: 0, y: 40, scale: 0.96, transformOrigin: '50% 100%' });

		var tl = gsap.timeline({ paused: true });
		if (title) {
			tl.to(title, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out' }, 0);
		}
		tl.to(items, {
			autoAlpha: 1,
			y: 0,
			scale: 1,
			duration: 0.5,
			ease: 'back.out(1.6)',
			stagger: 0.07
		}, 0.12);

		ScrollTrigger.create({
			trigger: section.querySelector('.main__faq__list') || section,
			start: 'top 85%',
			onEnter: function () { tl.timeScale(1).play(); },
			onLeaveBack: function () { tl.timeScale(1.6).reverse(); }
		});
	})();

	/* =========================================================
	   FINAL CTA — 타이틀·버튼 등장 + 우주인 (마퀴는 CSS)
	   ========================================================= */
	/* 비행 꼬리 — data-curve 베지어 중심선을 따라 리본·분사 줄기를 그린다 */
	(function initFinalTrail() {
		var svg = document.querySelector('.main__final__trail');
		if (!svg) return;

		var STEPS = 48;
		var WAVE_AMP = 5;
		var WAVE_FREQ = 7;
		var WAVE_SPEED = 2.4;
		var WAVE_LAG = 0.35;
		var THRUST_FLICKER = 0.06;
		var JET_LANES = [-0.6, -0.3, 0, 0.3, 0.6];

		var curves = {};
		var ribbons = Array.prototype.slice.call(svg.querySelectorAll('.main__final__trail-ribbon')).map(function (path) {
			var key = path.getAttribute('data-curve') || '';
			var c = key.split(/\s+/).map(Number);
			if (c.length !== 8) return null;
			var width = parseFloat(path.getAttribute('data-width')) || 10;
			if (!curves[key]) curves[key] = { index: Object.keys(curves).length, samples: sampleCurve(c), width: 0 };
			curves[key].width = Math.max(curves[key].width, width);
			return {
				path: path,
				curve: curves[key],
				width: width,
				offset: parseFloat(path.getAttribute('data-offset')) || 0
			};
		}).filter(Boolean);

		function sampleCurve(c) {
			function point(t) {
				var u = 1 - t;
				return {
					x: u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6],
					y: u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7]
				};
			}
			var list = [];
			for (var i = 0; i <= STEPS; i += 1) {
				var t = i / STEPS;
				var p = point(t);
				var a = point(Math.max(0, t - 0.01));
				var b = point(Math.min(1, t + 0.01));
				var dx = b.x - a.x;
				var dy = b.y - a.y;
				var len = Math.sqrt(dx * dx + dy * dy) || 1;
				list.push({ x: p.x, y: p.y, nx: -dy / len, ny: dx / len, taper: 1 - Math.pow(t, 1.6) });
			}
			return list;
		}

		function wave(t, time, index) {
			return WAVE_AMP * Math.pow(t, 1.1) * Math.sin(t * WAVE_FREQ - time * WAVE_SPEED + index * WAVE_LAG);
		}

		/* 우주인이 움직이면 꼬리가 관성으로 끌렸다 돌아온다 */
		var drag = { x: 0, y: 0, vx: 0, vy: 0 };

		function bend(t) {
			return Math.pow(t, 1.4);
		}

		function drawRibbons(time) {
			ribbons.forEach(function (r) {
				var left = [];
				var right = [];
				var flicker = Math.sin(time * 23 + r.curve.index) * 0.6 + Math.sin(time * 37) * 0.4;
				r.curve.samples.forEach(function (s, i) {
					var t = i / STEPS;
					var shift = r.offset * s.taper + wave(t, time, r.curve.index);
					var half = (r.width / 2) * s.taper * (1 + THRUST_FLICKER * flicker * (1 - t) * (1 - t));
					var cx = s.x + s.nx * shift + drag.x * bend(t);
					var cy = s.y + s.ny * shift + drag.y * bend(t);
					left.push((cx + s.nx * half).toFixed(1) + ' ' + (cy + s.ny * half).toFixed(1));
					right.unshift((cx - s.nx * half).toFixed(1) + ' ' + (cy - s.ny * half).toFixed(1));
				});
				r.path.setAttribute('d', 'M' + left.join(' L') + ' L' + right.join(' L') + ' Z');
			});
		}

		drawRibbons(0);
		if (reduced || !ribbons.length) return;

		/* 분사 줄기 — 레인마다 길이·굵기·속도를 매번 새로 뽑는다 */
		var SVG_NS = 'http://www.w3.org/2000/svg';
		var JET_PLUME = 16;
		var THRUST_BOOST = 1.2;
		var jetLayer = svg.querySelector('.main__final__trail-jet');
		var jets = [];
		var thrust = 0;

		function resetJet(j) {
			j.dash = 0.1 + Math.random() * 0.1;
			j.speed = 0.8 + Math.random() * 0.7;
			j.el.setAttribute('stroke-width', (2.5 + Math.random() * 3.5).toFixed(1));
		}

		if (jetLayer) {
			Object.keys(curves).forEach(function (key) {
				JET_LANES.forEach(function (lane) {
					var el = document.createElementNS(SVG_NS, 'path');
					el.setAttribute('pathLength', '1');
					jetLayer.appendChild(el);
					var jet = { el: el, curve: curves[key], lane: lane, pos: Math.random() };
					resetJet(jet);
					jets.push(jet);
				});
			});
		}

		function drawJets(time, dt) {
			jets.forEach(function (j) {
				j.pos += dt * j.speed * (1 + THRUST_BOOST * thrust);
				if (j.pos >= 1) {
					j.pos -= 1;
					resetJet(j);
				}
				var points = j.curve.samples.map(function (s, i) {
					var t = i / STEPS;
					var shift = wave(t, time, j.curve.index) + j.lane * ((j.curve.width / 2) * s.taper + JET_PLUME * t);
					return (s.x + s.nx * shift + drag.x * bend(t)).toFixed(1) + ' ' + (s.y + s.ny * shift + drag.y * bend(t)).toFixed(1);
				});
				var progress = 1 - Math.pow(1 - j.pos, 1.8);
				var dash = j.dash * (0.6 + progress * 1.8);
				var opacity = Math.min(1, j.pos * 12) * Math.pow(1 - j.pos, 0.6) * (0.75 + 0.25 * thrust);
				j.el.setAttribute('d', 'M' + points.join(' L'));
				j.el.setAttribute('stroke-dasharray', dash.toFixed(3) + ' 2');
				j.el.setAttribute('stroke-dashoffset', (dash - progress * (1 + dash)).toFixed(3));
				j.el.setAttribute('stroke-opacity', opacity.toFixed(3));
			});
		}

		/* 분사구 불빛 박동 */
		var NOZZLE_AT = Math.round(STEPS * 0.12);
		var nozzleLayer = svg.querySelector('.main__final__trail-nozzle');
		var nozzles = [];
		if (nozzleLayer) {
			Object.keys(curves).forEach(function (key) {
				var el = document.createElementNS(SVG_NS, 'ellipse');
				nozzleLayer.appendChild(el);
				nozzles.push({ el: el, curve: curves[key] });
			});
		}

		function drawNozzles(time) {
			nozzles.forEach(function (n) {
				var s = n.curve.samples[NOZZLE_AT];
				var t = NOZZLE_AT / STEPS;
				var pulse = Math.sin(time * 9 + n.curve.index * 1.7) * 0.5 + Math.sin(time * 23) * 0.5;
				var size = (n.curve.width * 0.9) * (1 + 0.12 * pulse + 0.35 * thrust);
				var shift = wave(t, time, n.curve.index);
				n.el.setAttribute('cx', (s.x + s.nx * shift + drag.x * bend(t)).toFixed(1));
				n.el.setAttribute('cy', (s.y + s.ny * shift + drag.y * bend(t)).toFixed(1));
				n.el.setAttribute('rx', size.toFixed(1));
				n.el.setAttribute('ry', (size * 0.75).toFixed(1));
				n.el.setAttribute('opacity', (0.55 + 0.15 * pulse + 0.3 * thrust).toFixed(3));
			});
		}

		var DRAG_GAIN = 13;
		var DRAG_MAX = 80;
		var DRAG_STIFF = 0.1;
		var DRAG_DAMP = 0.9;
		var magnet = svg.closest('.main__final__magnet');
		var lastX = null;
		var lastY = null;

		function updateDrag() {
			if (!magnet) return;
			var x = gsap.getProperty(magnet, 'x');
			var y = gsap.getProperty(magnet, 'y');
			if (lastX === null) {
				lastX = x;
				lastY = y;
			}
			var scale = 1197 / (svg.getBoundingClientRect().width || 1197);
			var targetX = gsap.utils.clamp(-DRAG_MAX, DRAG_MAX, -(x - lastX) * DRAG_GAIN * scale);
			var targetY = gsap.utils.clamp(-DRAG_MAX, DRAG_MAX, -(y - lastY) * DRAG_GAIN * scale);
			lastX = x;
			lastY = y;
			drag.vx = (drag.vx + (targetX - drag.x) * DRAG_STIFF) * DRAG_DAMP;
			drag.vy = (drag.vy + (targetY - drag.y) * DRAG_STIFF) * DRAG_DAMP;
			drag.x += drag.vx;
			drag.y += drag.vy;
			var target = gsap.utils.clamp(0, 1, Math.sqrt(drag.x * drag.x + drag.y * drag.y) / 45);
			thrust += (target - thrust) * (target > thrust ? 0.25 : 0.04);
		}

		var running = false;
		var start = 0;
		var last = 0;

		function frame(now) {
			if (!running) return;
			var time = (now - start) / 1000;
			var dt = Math.min(0.05, (now - last) / 1000);
			last = now;
			updateDrag();
			drawRibbons(time);
			drawNozzles(time);
			drawJets(time, dt);
			requestAnimationFrame(frame);
		}

		new IntersectionObserver(function (entries) {
			var visible = entries[0].isIntersecting;
			if (visible && !running) {
				running = true;
				requestAnimationFrame(function (now) {
					if (!start) start = now;
					frame(now);
				});
			} else if (!visible) {
				running = false;
			}
		}).observe(svg);
	})();

	(function initFinal() {
		var section = document.querySelector('#main__final__section');
		if (!section || reduced) return;

		var lines = Array.prototype.slice.call(section.querySelectorAll('.main__final__title-line'));
		var btn = section.querySelector('.main__final__btn');
		var astronaut = section.querySelector('.main__final__astronaut');

		gsap.set(lines, { autoAlpha: 0, y: 50 });
		if (btn) gsap.set(btn, { autoAlpha: 0, scaleX: 0.5, scaleY: 0.3, transformOrigin: '50% 100%' });
		if (astronaut) gsap.set(astronaut, { autoAlpha: 0, x: -260, y: 180, scale: 0.7, rotation: -14 });
		var trail = section.querySelector('.main__final__trail');
		if (trail) gsap.set(trail, { autoAlpha: 0 });

		var tl = gsap.timeline({ paused: true });
		tl.to(lines, {
			autoAlpha: 1,
			y: 0,
			duration: 0.5,
			ease: 'back.out(1.8)',
			stagger: 0.08
		}, 0);
		if (astronaut) {
			tl.to(astronaut, {
				autoAlpha: 1,
				x: 0,
				y: 0,
				scale: 1,
				rotation: 0,
				duration: 1.1,
				ease: 'back.out(1.3)'
			}, 0.05);
		}
		/* 날아와 자리 잡을 즈음 꼬리가 스르륵 피어난다 */
		if (trail) tl.to(trail, { autoAlpha: 1, duration: 0.8, ease: 'power1.out' }, 0.55);
		if (btn) {
			tl.to(btn, { autoAlpha: 1, duration: 0.12 }, 0.35)
				.to(btn, {
					keyframes: [
						{ scaleX: 1.14, scaleY: 0.78, duration: 0.14, ease: 'power2.out' },
						{ scaleX: 0.93, scaleY: 1.12, duration: 0.14, ease: 'sine.inOut' },
						{ scaleX: 1.03, scaleY: 0.97, duration: 0.12, ease: 'sine.inOut' },
						{ scaleX: 1, scaleY: 1, duration: 0.3, ease: 'back.out(2)' }
					]
				}, 0.35);
		}

		ScrollTrigger.create({
			trigger: section,
			start: 'top 60%',
			onEnter: function () { tl.timeScale(1).play(); },
			onLeaveBack: function () { tl.timeScale(1.6).reverse(); }
		});

		var magnet = section.querySelector('.main__final__magnet');
		var visual = section.querySelector('.main__final__visual');
		var copy = section.querySelector('.main__final__copy');
		var clamp = gsap.utils.clamp;

		/* 스크롤 패럴렉스 — 태블릿 이하는 CSS scale 이 걸려 있어 PC 에서만 */
		gsap.matchMedia().add('(min-width: 1201px)', function () {
			var parallax = gsap.timeline({
				scrollTrigger: {
					trigger: section,
					start: 'top bottom',
					end: 'bottom bottom',
					scrub: 0.6,
					invalidateOnRefresh: true
				}
			});
			if (visual) parallax.fromTo(visual, { y: 140 }, { y: 0, ease: 'none' }, 0);
			return function () {
				if (visual) gsap.set(visual, { clearProps: 'y' });
			};
		});

		/* 커서 패럴렉스 — 우주인은 커서 쪽, 카피는 반대쪽으로 살짝 */
		if (!magnet || !visual || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

		var FOLLOW = 0.045;
		var MAX_X = 45;
		var MAX_Y = 28;
		var COPY_FOLLOW = -0.012;
		var COPY_MAX = 10;

		var magnetX = gsap.quickTo(magnet, 'x', { duration: 1.2, ease: 'power3.out' });
		var magnetY = gsap.quickTo(magnet, 'y', { duration: 1.2, ease: 'power3.out' });
		var magnetR = gsap.quickTo(magnet, 'rotation', { duration: 1.5, ease: 'power3.out' });
		var copyX = copy ? gsap.quickTo(copy, 'x', { duration: 1.2, ease: 'power3.out' }) : null;
		var copyY = copy ? gsap.quickTo(copy, 'y', { duration: 1.2, ease: 'power3.out' }) : null;

		section.addEventListener('pointermove', function (event) {
			var rect = visual.getBoundingClientRect();
			var dx = event.clientX - (rect.left + rect.width / 2);
			var dy = event.clientY - (rect.top + rect.height / 2);
			magnetX(clamp(-MAX_X, MAX_X, dx * FOLLOW));
			magnetY(clamp(-MAX_Y, MAX_Y, dy * FOLLOW));
			magnetR(clamp(-1.2, 1.2, dx * 0.0015));

			if (copyX) {
				var sectionRect = section.getBoundingClientRect();
				var cx = event.clientX - (sectionRect.left + sectionRect.width / 2);
				var cy = event.clientY - (sectionRect.top + sectionRect.height / 2);
				copyX(clamp(-COPY_MAX, COPY_MAX, cx * COPY_FOLLOW));
				copyY(clamp(-COPY_MAX, COPY_MAX, cy * COPY_FOLLOW));
			}
		});

		section.addEventListener('pointerleave', function () {
			magnetX(0);
			magnetY(0);
			magnetR(0);
			if (copyX) {
				copyX(0);
				copyY(0);
			}
		});
	})();

	/* =========================================================
	   HEADER TONE — data-header="black" 섹션 위에선 블랙 헤더, 경계에서 크로스페이드
	   콜백 순서에 기대지 않고 매 스크롤마다 실제 위치로 계산해, 빠른 스크롤·점프에도 어긋나지 않는다.
	   ========================================================= */
	(function initHeaderTone() {
		if (!header) return;

		/* 핀 섹션은 .pin-spacer 로 감싸져 직계 선택자를 쓰지 않는다 */
		var sections = Array.prototype.slice.call(document.querySelectorAll('main section.main__contents__wr'));
		if (!sections.length) return;

		function toneOf(el) {
			return el.getAttribute('data-header') === 'black' ? 1 : 0;
		}

		function updateTone() {
			var h = header.offsetHeight;
			var base = toneOf(sections[0]);
			var next = null;

			for (var i = 0; i < sections.length; i += 1) {
				var top = sections[i].getBoundingClientRect().top;
				if (top <= 0) {
					base = toneOf(sections[i]);
				} else {
					next = { tone: toneOf(sections[i]), top: top };
					break;
				}
			}

			var value = base;
			if (next && next.top < h) {
				value = base + (next.tone - base) * (1 - next.top / h);
			}
			blendHeader(value);
		}

		ScrollTrigger.create({
			start: 0,
			end: 'max',
			onUpdate: updateTone,
			onRefresh: updateTone
		});
		updateTone();
	})();

	/* =========================================================
	   CURSOR — PC 전용 원 + 꼬리 커서. data-header="black" 섹션 위에선 파랑
	   ========================================================= */
	(function initCursor() {
		if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

		var TRAIL = 10;
		var HEAD_SIZE = 12;
		var HEAD_FOLLOW = 0.5;
		var TAIL_FOLLOW = 0.5;
		var TAIL_WIDTH = 0.7;
		var TAIL_ALPHA = 0.35;
		var TAIL_SPEED = 140;
		var cursor = document.createElement('div');
		cursor.className = 'cursor';
		cursor.setAttribute('aria-hidden', 'true');

		var canvas = document.createElement('canvas');
		canvas.className = 'cursor__tail';
		var ctx = canvas.getContext('2d');
		cursor.appendChild(canvas);
		document.body.appendChild(cursor);
		document.documentElement.classList.add('has-cursor');

		function sizeCanvas() {
			var dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(window.innerWidth * dpr);
			canvas.height = Math.round(window.innerHeight * dpr);
			canvas.style.width = window.innerWidth + 'px';
			canvas.style.height = window.innerHeight + 'px';
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		}
		sizeCanvas();
		window.addEventListener('resize', sizeCanvas);

		/* 머리 + 꼬리를 한 도형으로 칠해 이음새가 비치지 않게 */
		var points = [];
		for (var i = 0; i <= TRAIL; i += 1) points.push({ x: -100, y: -100 });
		var light = false;
		var head = { x: -100, y: -100 };
		/* ring: 클릭 요소 위에서 링으로 커짐. press: 누르는 동안 줄어듦 */
		var RING_SIZE = 38;
		var ring = { v: 0 };
		var press = { v: 1 };
		/* idle: 2초 멈추면 파동으로 커서 위치를 알린다 */
		var IDLE_DELAY = 2000;
		var IDLE_RING = 22;
		var IDLE_WAVE_MAX = 46;
		var IDLE_WAVE_PERIOD = 1600;
		var idle = { v: 0, on: false, since: 0 };
		var lastMove = performance.now();

		function setIdle(on) {
			if (idle.on === on) return;
			idle.on = on;
			if (on) idle.since = performance.now();
			gsap.to(idle, on
				? { v: 1, duration: 0.6, ease: 'back.out(1.8)', overwrite: true }
				: { v: 0, duration: 0.2, ease: 'power2.out', overwrite: true });
		}

		function drawIdle(rgb) {
			if (idle.v < 0.01) return;
			var fade = Math.min(1, Math.max(0, idle.v)) * Math.max(0, 1 - ring.v);
			if (fade < 0.01) return;
			ctx.lineWidth = 1.2;
			ctx.beginPath();
			ctx.arc(head.x, head.y, Math.max(0.5, IDLE_RING * idle.v), 0, Math.PI * 2);
			ctx.strokeStyle = 'rgba(' + rgb + ', ' + (0.9 * fade).toFixed(3) + ')';
			ctx.stroke();

			var elapsed = performance.now() - idle.since;
			for (var n = 0; n < 2; n += 1) {
				var phase = ((elapsed / IDLE_WAVE_PERIOD) + n * 0.5) % 1;
				var waveR = IDLE_RING + (IDLE_WAVE_MAX - IDLE_RING) * phase;
				var waveA = (1 - phase) * (1 - phase) * 0.6 * fade;
				if (waveA < 0.01) continue;
				ctx.beginPath();
				ctx.arc(head.x, head.y, waveR, 0, Math.PI * 2);
				ctx.strokeStyle = 'rgba(' + rgb + ', ' + waveA.toFixed(3) + ')';
				ctx.stroke();
			}
		}

		/* 휠 클릭 자동 스크롤 — 브라우저 기본 자동 스크롤은 커서 모양을 바꿀 수 없어 막고 직접 굴린다(세로만).
		   켜진 동안 커서 원 위아래에 화살표가 따라붙고, 진행 방향 쪽이 진해진다. */
		var AUTO_DEAD = 14;
		var AUTO_GAIN = 0.04;
		var AUTO_MAX = 60;
		var AUTO_HOLD = 300;
		var auto = { on: false, x: 0, y: 0, dir: 0, downAt: 0, show: 0 };

		/* 원 쪽 밑변은 커서 원과 같은 중심의 호로 휘고, 꼭짓점은 바깥을 향하는 삼각형 */
		var ARROW_HALF = 6;
		var ARROW_HEIGHT = 7;

		function drawArrow(dir, gap, alpha, rgb) {
			var center = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
			var half = ARROW_HALF / gap;
			ctx.beginPath();
			ctx.moveTo(head.x, head.y + dir * (gap + ARROW_HEIGHT));
			ctx.arc(head.x, head.y, gap, center - half, center + half);
			ctx.closePath();
			ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
			ctx.fill();
		}

		function drawAuto(rgb, headRadius) {
			if (auto.show < 0.01) return;
			var a = Math.min(1, auto.show);
			var gap = Math.max(1, headRadius + 4 * a);
			drawArrow(-1, gap, (auto.dir < 0 ? 1 : auto.dir ? 0.3 : 0.8) * a, rgb);
			drawArrow(1, gap, (auto.dir > 0 ? 1 : auto.dir ? 0.3 : 0.8) * a, rgb);
		}

		function setAuto(on, x, y) {
			if (on) {
				auto.x = x;
				auto.y = y;
				auto.dir = 0;
				setText(false);
			}
			auto.on = on;
			gsap.to(auto, on
				? { show: 1, duration: 0.3, ease: 'back.out(2)', overwrite: true }
				: { show: 0, duration: 0.2, ease: 'power2.out', overwrite: true });
		}

		function stepAuto(ratio) {
			var dy = pointer.y - auto.y;
			var excess = Math.abs(dy) - AUTO_DEAD;
			auto.dir = excess > 0 ? (dy > 0 ? 1 : -1) : 0;
			if (!auto.dir) return;
			if (scrollLocked) {
				if (onLockedInput) onLockedInput(auto.dir);
				return;
			}
			var speed = Math.min(AUTO_MAX, Math.pow(excess, 1.3) * AUTO_GAIN) * ratio;
			var current = lenis ? lenis.scroll : window.scrollY;
			scrollToY(current + auto.dir * speed, { immediate: true });
		}

		/* 글자 위 — 원이 글자 높이만한 막대로 늘어난다. 누른 채 긁는 동안엔 막대가 더 길어지고
		   위아래에 I 모양 가로 캡이 돋아나며, 선택 영역은 브랜드 파랑으로 칠해진다(::selection). */
		var TEXT_BAR_W = 3;
		var TEXT_CAP = 9;
		var TEXT_SKIP = 'a, button, input, textarea, select, .cursor-target, .cursor-tick, .cursor-press, .cursor-magnet';
		var text = { v: 0, h: 20, drag: 0, on: false, dragging: false };

		function hitRect(rect, x, y) {
			return rect.width > 0 && x >= rect.left - 2 && x <= rect.right + 2 && y >= rect.top && y <= rect.bottom;
		}

		/* 포인터 바로 아래 글자의 줄 높이. 글자가 아니면 0 */
		function textHeightAt(x, y) {
			var node;
			var offset;
			if (document.caretRangeFromPoint) {
				var caret = document.caretRangeFromPoint(x, y);
				if (!caret) return 0;
				node = caret.startContainer;
				offset = caret.startOffset;
			} else if (document.caretPositionFromPoint) {
				var pos = document.caretPositionFromPoint(x, y);
				if (!pos) return 0;
				node = pos.offsetNode;
				offset = pos.offset;
			} else {
				return 0;
			}
			if (!node || node.nodeType !== 3 || !node.textContent.trim()) return 0;
			var el = node.parentElement;
			if (!el || el.closest(TEXT_SKIP) || window.getComputedStyle(el).userSelect === 'none') return 0;
			var length = node.textContent.length;
			var range = document.createRange();
			var start = Math.min(offset, length - 1);
			range.setStart(node, start);
			range.setEnd(node, start + 1);
			var rect = range.getBoundingClientRect();
			if (!hitRect(rect, x, y) && start > 0) {
				range.setStart(node, start - 1);
				range.setEnd(node, start);
				rect = range.getBoundingClientRect();
			}
			return hitRect(rect, x, y) ? rect.height : 0;
		}

		function setText(on, height) {
			if (height) {
				var h = Math.min(56, Math.max(14, height * 0.9));
				if (!text.on) text.h = h;
				else gsap.to(text, { h: h, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
			}
			if (text.on === on) return;
			text.on = on;
			gsap.to(text, on
				? { v: 1, duration: 0.4, ease: 'back.out(2.2)', overwrite: 'auto' }
				: { v: 0, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
		}

		function setTextDrag(on) {
			text.dragging = on;
			gsap.to(text, on
				? { drag: 1, duration: 0.35, ease: 'back.out(2.5)', overwrite: 'auto' }
				: { drag: 0, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
		}

		function updateText() {
			if (auto.on || ring.v > 0.5) {
				setText(false);
				return;
			}
			var height = textHeightAt(pointer.x, pointer.y);
			if (height) setText(true, height);
			else if (!text.dragging) setText(false);
		}

		function barPath(x, y, w, h) {
			var rr = w / 2;
			ctx.moveTo(x - rr, y - h / 2 + rr);
			ctx.arc(x, y - h / 2 + rr, rr, Math.PI, 0);
			ctx.lineTo(x + rr, y + h / 2 - rr);
			ctx.arc(x, y + h / 2 - rr, rr, 0, Math.PI);
			ctx.closePath();
		}

		function setRing(on) {
			gsap.to(ring, on
				? { v: 1, duration: 0.4, ease: 'back.out(2)', overwrite: true }
				: { v: 0, duration: 0.25, ease: 'power2.out', overwrite: true });
		}

		function drawCursor() {
			ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
			/* 캔버스는 difference 로 섞인다. 흰 배경 위에서 파랑(#2b5fff)으로 보이도록 보색을 칠하고,
			   같은 색 콘텐츠와 겹치는 부분은 반전돼 비쳐 보인다. */
			var rgb = light ? '212, 160, 0' : '255, 255, 255';
			var r = Math.min(Math.max(ring.v, 0), 1.2);
			var tv = Math.max(0, text.v);
			var radius = (HEAD_SIZE / 2) * Math.max(0, 1 - r) * Math.max(0.3, 1 - tv * 0.7);
			var headRadius = ((HEAD_SIZE + (RING_SIZE - HEAD_SIZE) * ring.v) / 2) * press.v;

			var spine = [{ x: head.x, y: head.y }];
			for (var s = 0; s < points.length; s += 1) {
				var last = spine[spine.length - 1];
				if (Math.abs(points[s].x - last.x) + Math.abs(points[s].y - last.y) > 1) spine.push(points[s]);
			}

			/* 꼬리는 빠르게 움직일 때만 은은하게 비친다 */
			var spread = 0;
			for (var q = 1; q < spine.length; q += 1) {
				spread += Math.abs(spine[q].x - spine[q - 1].x) + Math.abs(spine[q].y - spine[q - 1].y);
			}
			var tailAlpha = TAIL_ALPHA * Math.min(1, spread / TAIL_SPEED);

			var tailEnd = spine[spine.length - 1];
			if (spine.length > 2 && radius > 0.3 && tailAlpha > 0.01) {
				ctx.beginPath();
				var left = [];
				var right = [];
				for (var k = 0; k < spine.length; k += 1) {
					var prev = spine[Math.max(0, k - 1)];
					var next = spine[Math.min(spine.length - 1, k + 1)];
					var dx = next.x - prev.x;
					var dy = next.y - prev.y;
					var len = Math.sqrt(dx * dx + dy * dy) || 1;
					var w = radius * TAIL_WIDTH * (1 - k / (spine.length - 1));
					left.push({ x: spine[k].x - (dy / len) * w, y: spine[k].y + (dx / len) * w });
					right.push({ x: spine[k].x + (dy / len) * w, y: spine[k].y - (dx / len) * w });
				}
				var outline = left.concat(right.reverse());
				ctx.moveTo(outline[0].x, outline[0].y);
				for (var o = 1; o < outline.length - 1; o += 1) {
					ctx.quadraticCurveTo(outline[o].x, outline[o].y, (outline[o].x + outline[o + 1].x) / 2, (outline[o].y + outline[o + 1].y) / 2);
				}
				ctx.lineTo(outline[outline.length - 1].x, outline[outline.length - 1].y);
				ctx.closePath();

				var gradient = ctx.createLinearGradient(head.x, head.y, tailEnd.x, tailEnd.y);
				gradient.addColorStop(0, 'rgba(' + rgb + ', ' + tailAlpha.toFixed(3) + ')');
				gradient.addColorStop(1, 'rgba(' + rgb + ', 0)');
				ctx.fillStyle = gradient;
				ctx.fill();
			}

			/* 원은 불투명이라 꼬리와 겹쳐도 이음새가 비치지 않는다. 멈춰도 원은 남는다.
			   링으로 바뀔수록 속은 비워지고 테두리만 남는다. */
			var fillAlpha = Math.max(0, 1 - r);
			ctx.beginPath();
			if (tv > 0.01 && r < 0.01) {
				var barW = Math.max(2, HEAD_SIZE + (TEXT_BAR_W - HEAD_SIZE) * Math.min(1, tv));
				var barH = Math.max(barW, HEAD_SIZE + (text.h * (1 + 0.3 * text.drag) - HEAD_SIZE) * tv);
				barPath(head.x, head.y, barW, barH);
				if (text.drag > 0.01) {
					var capW = TEXT_CAP * text.drag;
					var capH = 2;
					ctx.rect(head.x - capW / 2, head.y - barH / 2, capW, capH);
					ctx.rect(head.x - capW / 2, head.y + barH / 2 - capH, capW, capH);
				}
			} else {
				ctx.arc(head.x, head.y, Math.max(0.5, headRadius), 0, Math.PI * 2);
			}
			if (fillAlpha > 0.01) {
				ctx.fillStyle = 'rgba(' + rgb + ', ' + fillAlpha.toFixed(3) + ')';
				ctx.fill();
			}
			if (r > 0.01) {
				ctx.lineWidth = 1.2;
				ctx.strokeStyle = 'rgba(' + rgb + ', ' + Math.min(1, r).toFixed(3) + ')';
				ctx.stroke();
			}
			drawIdle(rgb);
			drawAuto(rgb, headRadius);
		}

		gsap.ticker.add(function () {
			if (!pointer.active) return;
			var ratio = gsap.ticker.deltaRatio(60);
			if (auto.on) {
				lastMove = performance.now();
				stepAuto(ratio);
			}
			if (!idle.on && performance.now() - lastMove > IDLE_DELAY) setIdle(true);
			var headFollow = 1 - Math.pow(1 - HEAD_FOLLOW, ratio);
			head.x += (pointer.x - head.x) * headFollow;
			head.y += (pointer.y - head.y) * headFollow;
			for (var p = 0; p < points.length; p += 1) {
				var target = p === 0 ? head : points[p - 1];
				var follow = 1 - Math.pow(1 - TAIL_FOLLOW, ratio);
				points[p].x += (target.x - points[p].x) * follow;
				points[p].y += (target.y - points[p].y) * follow;
			}
			drawCursor();
		});

		var sections = Array.prototype.slice.call(document.querySelectorAll('main section.main__contents__wr'));
		var pointer = { x: -100, y: -100, active: false };
		var toneFrame = 0;

		function updateTone() {
			toneFrame = 0;
			light = false;
			for (var s = 0; s < sections.length; s += 1) {
				var rect = sections[s].getBoundingClientRect();
				if (rect.top <= pointer.y && rect.bottom > pointer.y) {
					light = sections[s].getAttribute('data-header') === 'black';
					break;
				}
			}
		}

		function requestTone() {
			if (!toneFrame) toneFrame = requestAnimationFrame(updateTone);
		}

		/* 글자 감지는 레이아웃을 읽어 비싸다 — 마우스가 움직일 때만, 초당 25번까지만 잰다.
		   스크롤 중엔 재지 않고 막대를 원으로 되돌렸다가 다음 움직임에 다시 잰다. */
		var textTimer = 0;

		function requestText() {
			if (textTimer) return;
			textTimer = setTimeout(function () {
				textTimer = 0;
				updateText();
			}, 40);
		}

		function releaseTextOnScroll() {
			if (text.on && !text.dragging) setText(false);
		}

		window.addEventListener('pointermove', function (event) {
			if (event.pointerType && event.pointerType !== 'mouse') return;
			pointer.x = event.clientX;
			pointer.y = event.clientY;
			lastMove = performance.now();
			setIdle(false);
			if (!pointer.active) {
				pointer.active = true;
				head.x = pointer.x;
				head.y = pointer.y;
				points.forEach(function (point) {
					point.x = pointer.x;
					point.y = pointer.y;
				});
				cursor.classList.add('is-visible');
			}
			requestTone();
			requestText();
		}, { passive: true });

		window.addEventListener('scroll', function () {
			requestTone();
			releaseTextOnScroll();
		}, { passive: true });

		document.addEventListener('mouseleave', function () {
			pointer.active = false;
			setIdle(false);
			cursor.classList.remove('is-visible');
		});

		/* 버튼 상호작용 — 커서는 속 빈 링으로 커지고, 버튼이 살짝 커서 쪽으로 끌려온다.
		   모든 버튼이 탭 걸리듯 튕기고(pop), 들어온 지점부터 채움 색이 확 차오르며(fill),
		   채워진 동안 원래 버튼 색이 테두리로 남는다. 채움 색은 기본이 커서 색, data-cursor-fill 로 지정 가능. */
		var PULL = 0.22;
		var PULL_MAX_X = 12;
		var PULL_MAX_Y = 8;

		function parseRgba(value) {
			var m = (value || '').match(/[\d.]+/g) || [];
			return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 };
		}

		function bindTarget(btn) {
			btn.classList.add('cursor-target');
			if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
			var fill = document.createElement('span');
			fill.className = 'cursor-target__fill';
			fill.setAttribute('aria-hidden', 'true');
			btn.insertBefore(fill, btn.firstChild);
			gsap.set(btn, { '--pop-sx': 1, '--pop-sy': 1, '--pull-x': 0, '--pull-y': 0 });
			/* data-cursor-fill 이 있으면 커서 색 대신 그 색으로 채운다(글자색은 data-cursor-text). */
			var customFill = btn.getAttribute('data-cursor-fill');
			var customText = btn.getAttribute('data-cursor-text') || '#fff';
			var filled = false;
			var popped = false;

			btn.addEventListener('mouseenter', function (event) {
				setRing(true);
				var rect = btn.getBoundingClientRect();
				var bg = parseRgba(getComputedStyle(btn).backgroundColor);
				var cur = light ? { r: 43, g: 95, b: 255 } : { r: 255, g: 255, b: 255 };
				var same = bg.a > 0.9 && Math.abs(bg.r - cur.r) + Math.abs(bg.g - cur.g) + Math.abs(bg.b - cur.b) < 30;
				filled = !!customFill || !same;
				popped = true;
				btn.__cursorRest = 1.06;

				/* 채워진 동안 버튼 원래 색을 테두리로 남겨 윤곽을 유지한다(data-cursor-ring 이 우선) */
				var ringColor = btn.getAttribute('data-cursor-ring') || (bg.a > 0.9 ? 'rgb(' + bg.r + ',' + bg.g + ',' + bg.b + ')' : '');
				btn.style.setProperty('--cursor-ring', ringColor || 'transparent');

				if (filled) {
					var x = event.clientX - rect.left;
					var y = event.clientY - rect.top;
					var size = 2 * Math.sqrt(Math.pow(Math.max(x, rect.width - x), 2) + Math.pow(Math.max(y, rect.height - y), 2));
					var text = customFill ? customText : (light ? '#fff' : (bg.a > 0.9 ? 'rgb(' + bg.r + ',' + bg.g + ',' + bg.b + ')' : '#000'));
					btn.style.setProperty('--cursor-fill-text', text);
					btn.classList.add('cursor-target--filled');
					gsap.killTweensOf(fill);
					gsap.set(fill, {
						left: x, top: y, width: size, height: size, xPercent: -50, yPercent: -50,
						backgroundColor: customFill || 'rgb(' + cur.r + ',' + cur.g + ',' + cur.b + ')', scale: 0
					});
					gsap.to(fill, { scale: 1, duration: 0.45, ease: 'power3.out' });
				}
				if (popped) {
					gsap.killTweensOf(btn, '--pop-sx,--pop-sy');
					gsap.to(btn, {
						keyframes: [
							{ '--pop-sx': 1.14, '--pop-sy': 0.8, duration: 0.09, ease: 'power2.out' },
							{ '--pop-sx': 0.95, '--pop-sy': 1.12, duration: 0.11, ease: 'sine.inOut' },
							{ '--pop-sx': 1.06, '--pop-sy': 1.06, duration: 0.55, ease: 'elastic.out(1.2, 0.35)' }
						]
					});
				}
			});

			btn.addEventListener('mousemove', function (event) {
				var rect = btn.getBoundingClientRect();
				gsap.to(btn, {
					'--pull-x': gsap.utils.clamp(-PULL_MAX_X, PULL_MAX_X, (event.clientX - rect.left - rect.width / 2) * PULL),
					'--pull-y': gsap.utils.clamp(-PULL_MAX_Y, PULL_MAX_Y, (event.clientY - rect.top - rect.height / 2) * PULL),
					duration: 0.35,
					ease: 'power3.out',
					overwrite: 'auto'
				});
			});

			btn.addEventListener('mouseleave', function (event) {
				setRing(false);
				btn.__cursorRest = 1;
				gsap.to(btn, { '--pull-x': 0, '--pull-y': 0, duration: 0.8, ease: 'elastic.out(1, 0.35)', overwrite: 'auto' });

				if (filled) {
					var rect = btn.getBoundingClientRect();
					btn.classList.remove('cursor-target--filled');
					gsap.killTweensOf(fill);
					gsap.to(fill, {
						left: event.clientX - rect.left,
						top: event.clientY - rect.top,
						scale: 0,
						duration: 0.4,
						ease: 'power3.inOut'
					});
				}
				if (popped || pressedEl === btn) {
					gsap.killTweensOf(btn, '--pop-sx,--pop-sy');
					gsap.to(btn, { '--pop-sx': 1, '--pop-sy': 1, duration: 0.6, ease: 'elastic.out(1.2, 0.4)' });
				}
			});
		}

		Array.prototype.slice.call(document.querySelectorAll(
			'.header__cta, .main__hero__cta, .main__solution__button, .main__offer__btn, .main__final__btn'
		)).forEach(bindTarget);

		/* 목록형 항목(FAQ 질문) — 커서 쪽으로 자석처럼 살짝 끌려온다.
		   항목 전체는 조금, 아이콘은 조금 더 따라와 깊이감을 주고, 벗어나면 부드럽게 제자리로 돌아간다. */
		var TICK_PULL_X = 0.03;
		var TICK_PULL_Y = 0.12;
		var TICK_MAX_X = 10;
		var TICK_MAX_Y = 5;
		var TICK_ICON = 0.4;

		function bindTick(item) {
			item.classList.add('cursor-tick');
			var head = item.querySelector('.main__faq__question') || item;
			var icon = item.querySelector('.main__faq__icon');
			gsap.set(item, { '--pull-x': 0, '--pull-y': 0 });

			item.addEventListener('mouseenter', function () {
				setRing(true);
			});

			item.addEventListener('mousemove', function (event) {
				var rect = head.getBoundingClientRect();
				var x = gsap.utils.clamp(-TICK_MAX_X, TICK_MAX_X, (event.clientX - rect.left - rect.width / 2) * TICK_PULL_X);
				var y = gsap.utils.clamp(-TICK_MAX_Y, TICK_MAX_Y, (event.clientY - rect.top - rect.height / 2) * TICK_PULL_Y);
				gsap.to(item, { '--pull-x': x, '--pull-y': y, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
				if (icon) {
					gsap.to(icon, { x: x * TICK_ICON, y: y * TICK_ICON, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
				}
			});

			item.addEventListener('mouseleave', function () {
				setRing(false);
				gsap.to(item, { '--pull-x': 0, '--pull-y': 0, duration: 0.9, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
				if (icon) {
					gsap.to(icon, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
				}
			});
		}

		Array.prototype.slice.call(document.querySelectorAll('.main__faq__item')).forEach(bindTick);

		/* 자체 호버 연출이 있는 큰 카드 — 커서 링과 누름 반응만 얹는다 */
		function bindPress(el) {
			el.classList.add('cursor-press');
			gsap.set(el, { '--pop-sx': 1, '--pop-sy': 1 });
			el.addEventListener('mouseenter', function () { setRing(true); });
			el.addEventListener('mouseleave', function () {
				setRing(false);
				if (pressedEl === el) {
					gsap.killTweensOf(el, '--pop-sx,--pop-sy');
					gsap.to(el, { '--pop-sx': 1, '--pop-sy': 1, duration: 0.6, ease: 'elastic.out(1.2, 0.4)' });
				}
			});
		}

		Array.prototype.slice.call(document.querySelectorAll('.main__compare__card')).forEach(bindPress);

		/* 헤더 로고 — 링 + 누름에, 들어올 때 톡 튕기고 커서 쪽으로 살짝 끌려온다 */
		var logo = document.querySelector('.logo__wr');
		if (logo) {
			bindPress(logo);
			logo.classList.add('cursor-magnet');
			gsap.set(logo, { '--pull-x': 0, '--pull-y': 0 });

			logo.addEventListener('mouseenter', function () {
				gsap.killTweensOf(logo, '--pop-sx,--pop-sy');
				gsap.to(logo, {
					keyframes: [
						{ '--pop-sx': 1.08, '--pop-sy': 0.9, duration: 0.09, ease: 'power2.out' },
						{ '--pop-sx': 0.97, '--pop-sy': 1.05, duration: 0.1, ease: 'sine.inOut' },
						{ '--pop-sx': 1, '--pop-sy': 1, duration: 0.5, ease: 'elastic.out(1.2, 0.4)' }
					]
				});
			});

			logo.addEventListener('mousemove', function (event) {
				var rect = logo.getBoundingClientRect();
				gsap.to(logo, {
					'--pull-x': gsap.utils.clamp(-8, 8, (event.clientX - rect.left - rect.width / 2) * 0.15),
					'--pull-y': gsap.utils.clamp(-5, 5, (event.clientY - rect.top - rect.height / 2) * 0.15),
					duration: 0.35,
					ease: 'power3.out',
					overwrite: 'auto'
				});
			});

			logo.addEventListener('mouseleave', function () {
				gsap.to(logo, { '--pull-x': 0, '--pull-y': 0, duration: 0.8, ease: 'elastic.out(1, 0.35)', overwrite: 'auto' });
			});
		}

		/* 클릭 없는 카드(프로세스) — 영역에 들어오면 카드가 커서 쪽으로 찰싹 붙어 따라오고,
		   안의 그림은 한 겹 더 따라와 깊이감을 준다. 나가면 고무줄처럼 제자리로. */
		var MAGNET_CARD = 0.08;
		var MAGNET_CARD_MAX = 16;
		var MAGNET_ART = 0.14;
		var MAGNET_ART_MAX = 28;

		function bindMagnet(card) {
			card.classList.add('cursor-magnet');
			gsap.set(card, { '--pull-x': 0, '--pull-y': 0 });
			/* 그림은 등장 트윈이 transform 을 쓰므로 개별 속성(translate/rotate) 변수로 움직인다.
			   바깥 .main__process__art 는 카드 모양 클립이라 건드리지 않는다. */
			var art = card.querySelector('.main__process__img');
			/* 에셋이 카드 가장자리에서 잘려 있으면(data-magnet-edge) 그쪽으로는 끌려 나오지 않게 막고 회전도 뺀다 */
			var edge = art ? art.getAttribute('data-magnet-edge') : null;
			var artMinX = edge === 'right' ? 0 : -MAGNET_ART_MAX;
			var artMaxX = edge === 'left' ? 0 : MAGNET_ART_MAX;
			var artMinY = edge === 'bottom' ? 0 : -MAGNET_ART_MAX;
			var artMaxY = edge === 'top' ? 0 : MAGNET_ART_MAX;
			var artTilt = edge ? 0 : 4;
			if (art) {
				art.classList.add('cursor-magnet__art');
				gsap.set(art, { '--art-x': 0, '--art-y': 0, '--art-r': 0 });
			}

			card.addEventListener('mousemove', function (event) {
				var rect = card.getBoundingClientRect();
				var dx = event.clientX - (rect.left + rect.width / 2);
				var dy = event.clientY - (rect.top + rect.height / 2);
				gsap.to(card, {
					'--pull-x': gsap.utils.clamp(-MAGNET_CARD_MAX, MAGNET_CARD_MAX, dx * MAGNET_CARD),
					'--pull-y': gsap.utils.clamp(-MAGNET_CARD_MAX, MAGNET_CARD_MAX, dy * MAGNET_CARD),
					duration: 0.35,
					ease: 'power3.out',
					overwrite: 'auto'
				});
				if (art) {
					gsap.to(art, {
						'--art-x': gsap.utils.clamp(artMinX, artMaxX, dx * MAGNET_ART),
						'--art-y': gsap.utils.clamp(artMinY, artMaxY, dy * MAGNET_ART),
						'--art-r': gsap.utils.clamp(-artTilt, artTilt, dx * 0.012),
						duration: 0.45,
						ease: 'power3.out',
						overwrite: 'auto'
					});
				}
			});

			card.addEventListener('mouseleave', function () {
				gsap.to(card, { '--pull-x': 0, '--pull-y': 0, duration: 0.9, ease: 'elastic.out(1, 0.35)', overwrite: 'auto' });
				/* 잘린 에셋은 탄성 반동으로 0을 넘어가면 잘린 면이 비치므로 넘치지 않게 돌아온다 */
				if (art) gsap.to(art, { '--art-x': 0, '--art-y': 0, '--art-r': 0, duration: edge ? 0.7 : 1, ease: edge ? 'power3.out' : 'elastic.out(1, 0.35)', overwrite: 'auto' });
			});
		}

		Array.prototype.slice.call(document.querySelectorAll('.main__process__card')).forEach(bindMagnet);

		/* 누름 반응 — 누르는 동안 커서와 요소가 꾹 눌리고, 떼면 탄성 있게 튀어 돌아온다. */
		var PRESS_CURSOR = 0.7;
		var PRESS_TARGET = 0.92;
		var PRESS_TICK = 0.98;
		var PRESS_CARD = 0.97;
		var pressedEl = null;

		window.addEventListener('pointerdown', function (event) {
			if (event.pointerType !== 'mouse' || event.button !== 0) return;
			lastMove = performance.now();
			setIdle(false);
			gsap.to(press, { v: PRESS_CURSOR, duration: 0.1, ease: 'power2.out', overwrite: true });
			if (text.on) setTextDrag(true);
			var el = event.target.closest ? event.target.closest('.cursor-target, .cursor-tick, .cursor-press') : null;
			if (!el) return;
			pressedEl = el;
			var depth = el.classList.contains('cursor-tick') ? PRESS_TICK
				: el.classList.contains('cursor-press') && el !== logo ? PRESS_CARD : PRESS_TARGET;
			gsap.killTweensOf(el, '--pop-sx,--pop-sy');
			gsap.to(el, { '--pop-sx': depth, '--pop-sy': depth, duration: 0.1, ease: 'power2.out' });
		});

		window.addEventListener('pointerup', function (event) {
			if (event.pointerType !== 'mouse') return;
			gsap.to(press, { v: 1, duration: 0.55, ease: 'elastic.out(1.2, 0.4)', overwrite: true });
			if (text.dragging) {
				setTextDrag(false);
				requestText();
			}
			if (!pressedEl) return;
			var el = pressedEl;
			pressedEl = null;
			var rest = el.__cursorRest || 1;
			gsap.killTweensOf(el, '--pop-sx,--pop-sy');
			gsap.to(el, { '--pop-sx': rest, '--pop-sy': rest, duration: 0.6, ease: 'elastic.out(1.3, 0.35)' });
		});

		/* 휠 클릭 자동 스크롤 — 짧게 누르면 켜진 채 유지(아무 버튼이나 누르면 끝), 누른 채 끌다 떼면 바로 끝.
		   링크 위 휠 클릭은 새 탭 열기라 건드리지 않는다. 켜진 동안 누른 클릭은 페이지에 전달하지 않는다. */
		function swallowClick(event) {
			event.preventDefault();
			event.stopPropagation();
			window.removeEventListener('click', swallowClick, true);
		}

		window.addEventListener('mousedown', function (event) {
			if (auto.on) {
				event.preventDefault();
				event.stopPropagation();
				setAuto(false);
				if (event.button === 0) window.addEventListener('click', swallowClick, true);
				return;
			}
			if (event.button !== 1) return;
			if (event.target.closest && event.target.closest('a[href], input, textarea, select')) return;
			event.preventDefault();
			auto.downAt = performance.now();
			setAuto(true, event.clientX, event.clientY);
		}, true);

		window.addEventListener('mouseup', function (event) {
			if (event.button !== 1 || !auto.on) return;
			if (performance.now() - auto.downAt > AUTO_HOLD && auto.dir) setAuto(false);
		});

		function stopAuto() {
			if (auto.on) setAuto(false);
		}
		window.addEventListener('keydown', function (event) {
			if (event.key === 'Escape') stopAuto();
		});
		window.addEventListener('wheel', stopAuto, { passive: true });
		window.addEventListener('blur', stopAuto);
		document.addEventListener('mouseleave', stopAuto);
	})();

	/* 레이아웃 임계를 넘어 새로 그렸다면, 핀 길이가 다시 잡힌 뒤 보던 섹션 머리로 돌아간다 */
	(function restoreLayoutSection() {
		var id = '';
		try {
			id = sessionStorage.getItem(RESTORE_KEY) || '';
			sessionStorage.removeItem(RESTORE_KEY);
		} catch (e) {}
		if (!id) return;

		/* Lenis 는 새로 그리기 전 문서 길이를 들고 있어 목적지가 잘릴 수 있다 — 길이를 다시 재고, 핀 길이가 늦게 잡히는 경우를 위해 한 번 더 맞춘다 */
		function goToSection() {
			var target = document.getElementById(id);
			if (!target) return;
			ScrollTrigger.refresh();
			if (lenis) lenis.resize();
			scrollToY(target.getBoundingClientRect().top + window.scrollY, { immediate: true });
		}

		window.addEventListener('load', function () {
			goToSection();
			setTimeout(function () {
				goToSection();
				try { history.scrollRestoration = 'auto'; } catch (e) {}
			}, 400);
		});
	})();
})();
