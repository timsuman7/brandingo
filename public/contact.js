/* Contact 페이지: 문의 폼
   ─────────────────────────────────────────────
   접수받을 곳을 아래 둘 중 하나에 넣으세요. 둘 다 비어 있으면 문의는 전송되지 않고,
   방문자에게 '작성한 내용 복사' 안내만 나옵니다.
   FORM_ENDPOINT : 폼 데이터를 JSON 으로 받는 주소 (Formspree 등)
   CONTACT_EMAIL : 메일 주소. 방문자의 메일 앱이 내용이 채워진 채로 열립니다. */
const FORM_ENDPOINT = '';
const CONTACT_EMAIL = '';

(() => {
  const form = document.getElementById('form');
  const result = document.getElementById('result');
  const send = form.querySelector('button[type="submit"]');
  const copy = document.getElementById('copy');

  // contact.html#s=branding,design 으로 들어오면 그 서비스를 미리 선택
  const picked = new URLSearchParams(location.hash.slice(1)).get('s');
  if (picked) {
    const keys = picked.split(',');
    form.querySelectorAll('input[name="service"]').forEach((box) => { box.checked = keys.includes(box.dataset.key); });
  }

  const summary = (data) => [
    ['이름', data.get('name')],
    ['상호 · 브랜드명', data.get('brand')],
    ['연락처', data.get('phone')],
    ['이메일', data.get('email')],
    ['사업 유형', data.get('type')],
    ['필요한 서비스', data.getAll('service').join(', ')],
    ['희망 일정', data.get('schedule')],
    ['문의 내용', data.get('message')],
  ].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');

  function show(title, text, body) {
    const pre = result.querySelector('pre');
    result.querySelector('b').textContent = title;
    result.querySelector('p').textContent = text;
    pre.textContent = body || '';
    pre.hidden = copy.hidden = !body;
    copy.textContent = '작성한 내용 복사';
    result.hidden = false;
    result.scrollIntoView({ block: 'nearest' });
  }

  copy.addEventListener('click', async () => {
    const pre = result.querySelector('pre');
    try {
      await navigator.clipboard.writeText(pre.textContent);
      copy.textContent = '복사했습니다';
    } catch {
      getSelection().selectAllChildren(pre);
      copy.textContent = '선택된 내용을 복사해 주세요';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const body = summary(data);

    if (FORM_ENDPOINT) {
      send.disabled = true;
      try {
        const res = await fetch(FORM_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ ...Object.fromEntries(data), service: data.getAll('service').join(', ') }),
        });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        show('문의가 접수되었습니다.', '남겨주신 연락처로 회신드리겠습니다.');
      } catch {
        show('전송하지 못했습니다.', '잠시 후 다시 시도하시거나, 아래 내용을 복사해 전달해 주세요.', body);
      } finally {
        send.disabled = false;
      }
    } else if (CONTACT_EMAIL) {
      const subject = `[프로젝트 문의] ${data.get('brand') || data.get('name')}`;
      location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      show('메일 앱에서 보내기를 눌러주세요.', `메일 앱이 열리지 않으면 아래 내용을 복사해 ${CONTACT_EMAIL} 로 보내주세요.`, body);
    } else {
      show('온라인 접수 준비 중입니다.', '아직 문의가 전송되지 않았습니다. 아래 내용을 복사해 두셨다가 담당자에게 전달해 주세요.', body);
    }
  });
})();
