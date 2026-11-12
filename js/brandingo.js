/*
  브랜딩고 전용 — 결과물(레퍼런스) 섹션
  js/works.js 데이터로 분류 버튼과 카드를 그린다. main.js 보다 먼저 실행돼야
  ScrollTrigger 가 섹션 높이를 올바로 잰다.
  모션은 진행 방식 섹션과 같은 값: 제목 → 카드 뿅 → 이미지 팟
*/
(function () {
	'use strict';

	var data = window.BRANDINGO;
	var section = document.querySelector('#main__works__section');
	if (!data || !section) return;

	var filterEl = section.querySelector('.main__works__filter');
	var listEl = section.querySelector('#main__works__list');
	var title = section.querySelector('.main__works__title');
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var hasGsap = !!(window.gsap && window.ScrollTrigger);
	var catName = {};
	data.categories.forEach(function (c) { catName[c.id] = c.name; });

	function esc(s) {
		return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
		});
	}

	function cardHTML(w) {
		var thumb = w.thumb
			? '<img src="' + esc(w.thumb) + '" alt="' + esc(w.title) + '" loading="lazy">'
			: '<span class="main__works__thumb-ph">썸네일 4:3</span>';
		var cat = catName[w.cat] + (w.sub ? ' · ' + w.sub : '');
		return '<div class="main__works__thumb">' + thumb + '</div>' +
			'<span class="main__works__cat">' + esc(cat) + '</span>' +
			'<h3 class="main__works__card-title">' + esc(w.title) + '</h3>' +
			'<p class="main__works__card-desc">' + esc(w.desc) + '</p>';
	}

	var current = 'all';

	/* 메인은 data-limit 개수만 (최신 = works.js 위쪽부터), 전체 페이지는 제한 없음 */
	var limit = parseInt(section.getAttribute('data-limit'), 10) || 0;
	var moreEl = section.querySelector('.main__works__more-btn');
	var countEl = section.querySelector('.main__works__count');

	function render(cat) {
		current = cat;
		listEl.innerHTML = '';
		var list = data.works.filter(function (w) { return cat === 'all' || w.cat === cat; });
		(limit ? list.slice(0, limit) : list).forEach(function (w) {
			var card = document.createElement('article');
			card.className = 'main__works__card';
			card.innerHTML = cardHTML(w);
			listEl.appendChild(card);
		});
		if (moreEl) moreEl.setAttribute('href', 'works.html' + (cat === 'all' ? '' : '?cat=' + cat));
		if (countEl) countEl.textContent = list.length;
		if (!limit) {
			try { history.replaceState(null, '', cat === 'all' ? location.pathname : '?cat=' + cat); } catch (e) {}
		}
		Array.prototype.forEach.call(filterEl.children, function (li) {
			var b = li.firstChild;
			var on = b.getAttribute('data-cat') === cat;
			b.classList.toggle('is-active', on);
			b.setAttribute('aria-selected', String(on));
		});
	}

	[{ id: 'all', name: 'ALL' }].concat(data.categories).forEach(function (c) {
		var li = document.createElement('li');
		var b = document.createElement('button');
		b.type = 'button';
		b.setAttribute('role', 'tab');
		b.setAttribute('data-cat', c.id);
		b.textContent = c.name;
		b.addEventListener('click', function () {
			if (current === c.id) return;
			render(c.id);
			popCards(0);
			if (window.ScrollTrigger) window.ScrollTrigger.refresh();
		});
		li.appendChild(b);
		filterEl.appendChild(li);
	});

	var startCat = (location.search.match(/[?&]cat=([a-z]+)/) || [])[1];
	render(startCat && catName[startCat] ? startCat : 'all');

	/* 비교(CAPABILITIES) 카드를 누르면 해당 분류로 걸러서 보여준다 */
	document.querySelectorAll('[data-works-filter]').forEach(function (a) {
		a.addEventListener('click', function () {
			var cat = a.getAttribute('data-works-filter');
			if (catName[cat]) render(cat);
		});
	});

	function popCards(delay) {
		if (!hasGsap || reduced) return;
		var cards = Array.prototype.slice.call(listEl.querySelectorAll('.main__works__card'));
		var thumbs = cards.map(function (c) { return c.querySelector('.main__works__thumb'); });
		gsap.killTweensOf(cards.concat(thumbs));
		gsap.set(cards, { autoAlpha: 0, y: 60, scale: 0.86, transformOrigin: '50% 100%' });
		gsap.set(thumbs, { autoAlpha: 0, y: 50, scale: 0.45, rotation: function (i) { return i % 2 ? 8 : -8; }, transformOrigin: '50% 80%' });
		cards.forEach(function (card, i) {
			var at = (delay || 0) + 0.12 + Math.min(i, 8) * 0.12;
			gsap.to(card, { autoAlpha: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.8)', delay: at });
			gsap.to(thumbs[i], { autoAlpha: 1, duration: 0.15, ease: 'power1.out', delay: at + 0.14 });
			gsap.to(thumbs[i], { y: 0, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.6)', delay: at + 0.14 });
		});
	}

	if (!hasGsap || reduced) return;
	gsap.registerPlugin(ScrollTrigger);

	var played = false;
	var extras = Array.prototype.slice.call(section.querySelectorAll('.main__works__back, .main__works__lead, .main__works__more'));
	gsap.set(title, { autoAlpha: 0, y: 40 });
	gsap.set([filterEl].concat(extras), { autoAlpha: 0, y: 30 });
	gsap.set(listEl.children, { autoAlpha: 0 });

	ScrollTrigger.create({
		trigger: listEl,
		start: 'top 85%',
		onEnter: function () {
			if (played) return;
			played = true;
			gsap.to(title, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out' });
			gsap.to([filterEl].concat(extras), { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out', delay: 0.08, stagger: 0.04 });
			popCards(0.08);
		}
	});
})();
