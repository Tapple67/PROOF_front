---
version: 1
slug: "src-pages-personal-posting-jsx"
primary_target: "src/pages/personal/Posting.jsx"
related_targets: ["src/styles.css","src/components/ui.jsx"]
---

# Surface brief: PROOF 전체 화면 (개인 · 기업 · 관리자 · 로그인)

- Scope: 앱 전체 리디자인. 기준 화면은 공고 상세 · 근거 확인.
- Mode: operate
- Audience: 신입 · 주니어 구직자(주), 기업 채용 담당자, 관리자.
- Job: 공고 요건별 판정과 근거를 확인하고, 첨삭 · 지원으로 이어 간다.
- Constraints: 테마 3색(남색 · 파랑 · 바탕) 고정, 기존 라우트 · API · 동작 유지, 2026-12-27 시연.
- Craft bar (user): 원티드, 노션 / 리니어.
- Failure named by user: 흔한 채용 사이트처럼 보이는 것. (그래도 사용자가 standard 카드를 선택함.)

## Direction contract

THESIS: 이 분야의 표준 화면(흰 카드 · 요건 목록 · 점수 요약)을 원티드와 리니어 수준의 정밀도로 만든다. 장식 대신 간격, 글자 단계, 상태 표시의 일관성으로 신뢰를 준다. 거부하는 기본값: 둥근 알약 덩어리를 띄운 헤더, 그라데이션 배너, 화면마다 다른 버튼과 둥글기.

OWN-WORLD: 바탕 #f7f9fb 위 흰 카드(1px 선 #e2e8ef, 모서리 12 · 큰 패널 16), 그림자 없음(떠 있는 메뉴만). 남색은 제목 · 선택 상태, 파랑은 한 영역에 하나인 주 버튼과 링크, 초록 · 노랑 · 빨강은 판정만. 글꼴은 Pretendard 하나, 14px 본문, 제목은 -0.02em.

STORY: 구직자는 공고 상세에서 매칭률과 요건별 판정을 먼저 읽고, 펼쳐서 내 자료 원문 근거를 확인한 뒤, 같은 화면에서 첨삭 또는 지원으로 넘어간다.

FIRST VIEWPORT: 64px 흰 상단바(로고 · 공고/마이페이지 탭과 밑줄 · 계정), 왼쪽 220px 사이드 메뉴(선택은 옅은 회색 바탕 + 남색 글자), 본문 맨 위 공고 헤더 카드(회사 · 제목 24px · 조건 칩 · 오른쪽 북마크/지원 버튼), 그 아래 매칭률 요약과 요건 목록.

FORM: canon (the category standard, chosen by the user from the direction round). seed:4ecdd22e72e37698

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
