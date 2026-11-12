/*
  브랜딩고 CAPABILITIES 데이터
  ─────────────────────────────────────────────
  레퍼런스를 추가하려면 아래 works 배열에 한 줄(객체 하나)만 추가하세요.
    cat   : 'identity' | 'creative' | 'pr' | 'awards'
    sub   : creative 일 때만 'IMAGE' | 'FILM' | 'WEB'
    title : 프로젝트명
    desc  : 한 줄 설명
    tags  : 태그 배열
    thumb : 썸네일 경로 (예: 'img/works/abc.jpg'). 비워두면 회색 자리표시가 나옵니다.
  카드는 '브랜딩고가 만든 결과물' 섹션에 자동으로 들어가고, 위쪽 분류 버튼으로 걸러 볼 수 있습니다.
  썸네일 권장 비율 4:3 (예: 1200x900).
*/
window.BRANDINGO = {
  categories: [
    {
      id: 'identity', no: '01', name: 'BRAND IDENTITY', verb: '브랜드를 정의합니다',
      desc: '브랜드가 누구인지 정합니다.\n모든 표현의 기준이 되는 이름과 얼굴을 만듭니다.',
      services: ['네이밍', 'BI / CI', '슬로건', '컬러 · 서체', '브랜드 가이드'],
      tone: 1, shape: 'square'
    },
    {
      id: 'creative', no: '02', name: 'BRAND CREATIVE', verb: '브랜드를 보여줍니다',
      desc: '정해진 정체성을 이미지, 영상, 웹으로 옮깁니다.\nAI로 빠르게, 하나의 톤으로.',
      services: ['AI 이미지', 'AI 영상', '웹 · 랜딩'],
      subs: ['IMAGE', 'FILM', 'WEB'],
      tone: 2, shape: 'arch'
    },
    {
      id: 'pr', no: '03', name: 'PR & MEDIA', verb: '브랜드를 알립니다',
      desc: '기사와 방송으로 브랜드를 세상에 처음 소개합니다.',
      services: ['보도자료', '기사 송출', '방송 · 매체 노출', '인터뷰'],
      tone: 3, shape: 'circle'
    },
    {
      id: 'awards', no: '04', name: 'BRAND AWARDS', verb: '브랜드를 증명합니다',
      desc: '수상과 인증으로 선택받을 근거를 만듭니다.',
      services: ['브랜드 어워즈', '인증', '수상 활용 콘텐츠'],
      tone: 4, shape: 'diamond'
    }
  ],

  works: [
    { cat: 'identity', title: '레퍼런스 01', desc: '네이밍부터 로고까지 새로 만든 프로젝트', tags: ['Naming', 'BI'], thumb: '' },
    { cat: 'identity', title: '레퍼런스 02', desc: '오래된 CI를 현재에 맞게 리뉴얼', tags: ['CI', 'Renewal'], thumb: '' },
    { cat: 'identity', title: '레퍼런스 03', desc: '브랜드 가이드북 제작', tags: ['Guideline'], thumb: '' },

    { cat: 'creative', sub: 'IMAGE', title: '레퍼런스 04', desc: 'AI 제품 촬영과 상세페이지', tags: ['AI Image', 'Detail Page'], thumb: '' },
    { cat: 'creative', sub: 'FILM',  title: '레퍼런스 05', desc: '15초 AI 광고 영상', tags: ['AI Film', 'CF'], thumb: '' },
    { cat: 'creative', sub: 'WEB',   title: '레퍼런스 06', desc: '브랜드 랜딩 페이지', tags: ['Web', 'Landing'], thumb: '' },
    { cat: 'creative', sub: 'IMAGE', title: '레퍼런스 07', desc: 'SNS 콘텐츠 시리즈', tags: ['AI Image', 'SNS'], thumb: '' },
    { cat: 'creative', sub: 'FILM',  title: '레퍼런스 08', desc: '숏폼 모션 광고', tags: ['AI Film', 'Shortform'], thumb: '' },

    { cat: 'pr', title: '레퍼런스 09', desc: '신제품 출시 보도자료 송출', tags: ['Press Release'], thumb: '' },
    { cat: 'pr', title: '레퍼런스 10', desc: '방송 매체 노출', tags: ['Broadcast'], thumb: '' },
    { cat: 'pr', title: '레퍼런스 11', desc: '대표 인터뷰 기사', tags: ['Interview'], thumb: '' },

    { cat: 'awards', title: '레퍼런스 12', desc: '브랜드 어워즈 수상', tags: ['Award'], thumb: '' },
    { cat: 'awards', title: '레퍼런스 13', desc: '수상 배지와 홍보물 제작', tags: ['Award', 'Badge'], thumb: '' },
    { cat: 'awards', title: '레퍼런스 14', desc: '인증 획득 지원', tags: ['Certification'], thumb: '' }
  ]
};
