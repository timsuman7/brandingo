라이브 사이트 -> 피그마 편집용 레이어 변환 (2026-12-07)

1. python tags.py      : 애니메이션 모드에서 06 섹션 캡슐 태그 최종 위치를 tags.json으로 저장
2. python run.py       : reduced-motion(애니메이션 끝 상태)으로 1440 렌더 -> out/data.json + out/img/*.png
3. python build.py 25000 : out/c00_skeleton.js, out/c01.js, c02.js (use_figma로 실행할 코드)
4. 이미지는 upload_assets(nodeIds)로 placeholder 사각형에 채움

규칙: 오토레이아웃 없음. 섹션 = 일반 프레임, 안은 사각형/텍스트/이미지 따로 x,y 배치.
폰트: 피그마에 Pretendard 없음 -> Noto Sans KR로 대체(글자 폭이 조금 넓음).

v5 페이지 (2026-12-08, 가로 1920)
1. 로컬 서버 http://localhost:5178 켜기 (python -m http.server 5178)
2. python run5.py        : 상태별 추출 -> out5/data_<상태>.json, out5/img
   main(실제 화면) / name0(이름 시작) / why0(흩어진 메시지) / work_all(작업물 15개) / gnb_light, gnb_dark(상단바)
3. python build5.py 30000 : out5/c00_skeleton.js, c01.js ... (블록별 프레임: 카드, 메시지, 버튼 등)
4. skeleton 실행 결과 id로 __IDS__ 채운 뒤 c01, c02 실행, upload_assets로 이미지 채우기
5. 마지막에 각 프레임 안에서 하위 프레임을 맨 위로 올려 배경에 가리지 않게 정리
