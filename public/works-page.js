/* Works 페이지. 목록은 works.js 하나를 메인과 같이 쓴다. */
(() => {
  const CAT = { identity: 'BRAND IDENTITY', creative: 'BRAND CREATIVE', pr: 'PR & MEDIA', awards: 'BRAND AWARDS' };
  const SERVICE = { identity: 'branding', creative: 'design', pr: 'pr', awards: 'awards' };
  const works = window.BGO_WORKS || [];
  const refs = document.getElementById('refs');
  const view = document.getElementById('view');
  const buttons = [...document.querySelectorAll('#filters button')];
  let list = works;

  function render(cat) {
    list = works.filter((w) => cat === 'all' || w.cat === cat);
    refs.innerHTML = list.map((w, i) => `
      <li class="ref" style="animation-delay:${(i % 6) * 60}ms">
        <button type="button" data-i="${i}" aria-haspopup="dialog">
          <span class="ref__img"><img src="${w.thumb}" alt="${w.title} 컨셉 시안" loading="lazy" width="720" height="480"></span>
          <span class="ref__cat">${CAT[w.cat]}</span>
          <span class="w-title">${w.title}</span>
          <span class="w-desc">${w.desc}</span>
        </button>
      </li>`).join('');
    buttons.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === cat)));
  }

  buttons.forEach((b) => b.addEventListener('click', () => {
    render(b.dataset.cat);
    history.replaceState(null, '', b.dataset.cat === 'all' ? location.pathname : `#${b.dataset.cat}`);
  }));

  refs.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-i]');
    if (!button) return;
    const w = list[button.dataset.i];
    const img = view.querySelector('img');
    img.src = w.thumb;
    img.alt = `${w.title} 컨셉 시안`;
    view.querySelector('.ref__cat').textContent = CAT[w.cat];
    view.querySelector('h2').textContent = w.title;
    view.querySelector('p').textContent = w.desc;
    view.querySelector('.btn').href = `contact.html#s=${SERVICE[w.cat]}`;
    view.showModal();
  });
  view.querySelector('.w-view__close').addEventListener('click', () => view.close());
  // 바깥(어두운 부분)을 누르면 닫는다
  view.addEventListener('click', (e) => { if (e.target === view) view.close(); });

  // works.html#identity 처럼 들어오면 그 분류부터 보여준다
  const fromHash = () => render(CAT[location.hash.slice(1)] ? location.hash.slice(1) : 'all');
  addEventListener('hashchange', fromHash);
  fromHash();
})();
