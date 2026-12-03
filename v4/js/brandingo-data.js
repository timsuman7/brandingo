/*
  브랜딩고 v4 데이터 — 여기만 고치면 화면이 바뀝니다.
  ─────────────────────────────────────────────
  wall     : 히어로 아래 5줄 세로 롤링 썸네일 (줄마다 3장, 높이 h는 원본 수치 그대로)
  works    : '결과물' 3x2 카드 (메인은 6개). 실제 작업물이 생기면 thumb만 바꾸면 됩니다.
  ※ img/art/ 이미지는 tools/art.html → tools/render_art.py로 만든 자리표시(브랜딩고 로고·컬러·실제 페이지 화면)
  clients  : 2줄 가로 롤링. img를 넣으면 로고 이미지, 비우면 text가 글자로 나옵니다.
  insights : '더 깊이 알고 싶다면' 가로 슬라이드 카드
  CONTACT_URL : 문의 버튼 링크 (미정이면 '' → 버튼은 #contact-cta로 이동)
*/
window.BGO = {
  CONTACT_URL: '',

  wall: [
    { speed: 100, tiles: [{ h: 260, src: 'img/art/wall_01.jpg' }, { h: 340, src: 'img/art/wall_02.jpg' }, { h: 220, src: 'img/art/wall_03.jpg' }] },
    { speed: 200, tiles: [{ h: 380, src: 'img/art/wall_04.jpg' }, { h: 260, src: 'img/art/wall_05.jpg' }, { h: 300, src: 'img/art/wall_06.jpg' }] },
    { speed: 140, tiles: [{ h: 300, src: 'img/art/wall_07.jpg' }, { h: 260, src: 'img/art/wall_08.jpg' }, { h: 340, src: 'img/art/wall_09.jpg' }] },
    { speed: 240, tiles: [{ h: 360, src: 'img/art/wall_10.jpg' }, { h: 260, src: 'img/art/wall_11.jpg' }, { h: 280, src: 'img/art/wall_12.jpg' }] },
    { speed: 160, tiles: [{ h: 280, src: 'img/art/wall_13.jpg' }, { h: 320, src: 'img/art/wall_14.jpg' }, { h: 240, src: 'img/art/wall_15.jpg' }] }
  ],

  works: [
    { title: '레퍼런스 01', cat: 'BRAND IDENTITY', thumb: 'img/art/work_01.jpg', bg: 'linear-gradient(135deg, rgb(14, 30, 77), rgb(31, 111, 255))' },
    { title: '레퍼런스 02', cat: 'DETAIL PAGE', thumb: 'img/art/work_02.jpg', bg: 'linear-gradient(135deg, rgb(27, 35, 64), rgb(0, 183, 255))' },
    { title: '레퍼런스 03', cat: 'AI FILM',     thumb: 'img/art/work_03.jpg', bg: 'linear-gradient(135deg, rgb(20, 20, 24), rgb(60, 64, 80))' },
    { title: '레퍼런스 04', cat: 'LANDING',     thumb: 'img/art/work_04.jpg',         bg: 'linear-gradient(135deg, rgb(10, 10, 10), rgb(40, 40, 48))' },
    { title: '레퍼런스 05', cat: 'SNS CONTENT', thumb: 'img/art/work_05.jpg',    bg: 'linear-gradient(135deg, rgb(10, 10, 10), rgb(31, 60, 140))' },
    { title: '레퍼런스 06', cat: 'LOGO', thumb: 'img/art/work_06.jpg', bg: 'linear-gradient(135deg, rgb(14, 30, 77), rgb(76, 141, 255))' }
  ],

  clientsTop: [
    { text: '네이밍' }, { text: '로고' }, { text: '컬러' }, { text: '브랜드 가이드' },
    { text: 'AI 제품 이미지' }, { text: 'SNS 콘텐츠' }, { text: '배너' }, { text: '상세페이지 카피' }
  ],
  clientsBottom: [
    { text: '상세페이지' }, { text: '랜딩 페이지' }, { text: '반응형 웹' }, { text: 'AI 광고 영상' },
    { text: '숏폼' }, { text: '모션' }, { text: '언론홍보' }, { text: '브랜드 어워즈' }
  ],

  insights: [
    { tag: '자주 묻는 질문', title: '한 가지만 맡길 수도 있나요?\n네, 필요한 것만 골라 맡기실 수 있어요.', img: 'img/art/ins_01.jpg' },
    { tag: '자주 묻는 질문', title: 'AI로 만든 결과물, 품질은 괜찮나요?\n최종 결과물은 디자이너가 직접 다듬어요.', img: 'img/art/ins_02.jpg' },
    { tag: '이런 분께', title: '이름도 로고도 없이\n시작해야 하는 창업 대표님', img: 'img/art/ins_03.jpg' },
    { tag: '이런 분께', title: '오래된 로고와 홈페이지를\n한 번에 바꾸고 싶은 회사', img: 'img/art/ins_04.jpg' },
    { tag: '자주 묻는 질문', title: '언론홍보나 어워즈도 맡길 수 있나요?\n패키지와 별도로 연결해 드려요.', img: 'img/art/ins_05.jpg' },
    { tag: '이런 분께', title: '상세페이지와 영상이\n동시에 필요한 신제품 출시 팀', img: 'img/art/ins_06.jpg' },
    { tag: '자주 묻는 질문', title: '제작 기간은 얼마나 걸리나요?\n상담 후 일정표를 드려요.', img: 'img/art/ins_07.jpg' }
  ]
};
