---
name: PROOF · 프루프
description: 내 경험을 근거로 공고를 준비하는 취업 지원 플랫폼
colors:
  navy: "#0f3a5c"
  blue: "#0873b0"
  bg: "#f7f9fb"
  navy-deep: "#0f1e2e"
  navy-soft: "#2c5577"
  navy-line: "#4d7393"
  blue-weak: "#e3f1fb"
  blue-line: "#b9dcf3"
  blue-soft: "#f4f9fd"
  bg-2: "#eef2f6"
  card: "#ffffff"
  ink: "#1b2a38"
  ink-2: "#5f6c79"
  ink-3: "#9aa6b2"
  line: "#e2e8ef"
  line-2: "#d5dde6"
  green: "#137a48"
  green-weak: "#e3f6ec"
  yellow: "#8a5a00"
  yellow-weak: "#fdf1d3"
  red: "#b4234a"
  red-weak: "#fde7ed"
  purple: "#6a3fb5"
  purple-weak: "#efe9fa"
typography:
  display:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  nav:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.5
  score:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "48px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
rounded:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "40px"
components:
  button:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "9px 16px"
  button-hover:
    backgroundColor: "{colors.bg}"
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.card}"
    rounded: "{rounded.sm}"
    padding: "9px 16px"
  button-primary-hover:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.card}"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "11px 14px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "24px"
  panel:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "24px 28px"
  badge:
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "3px 8px"
  chip:
    backgroundColor: "{colors.bg-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.xs}"
    padding: "3px 10px"
  filter-tab-active:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.card}"
    rounded: "{rounded.pill}"
    padding: "7px 14px"
  top-tab-active:
    textColor: "{colors.navy}"
    typography: "{typography.nav}"
  side-nav-active:
    backgroundColor: "{colors.card}"
    textColor: "{colors.navy}"
    rounded: "{rounded.sm}"
    padding: "9px 12px"
---

# Design System: PROOF · 프루프

## Overview

**Creative North Star: "든든한 코치 (The Steady Coach)"**

PROOF는 취업 준비를 옆에서 붙잡아 주는 코치처럼 보여야 한다. 모습은 이 분야의 표준(흰 카드 · 요건 목록 · 점수 요약)을 그대로 쓰되, 원티드와 리니어 수준의 정밀도로 만든다. 장식 대신 간격, 글자 단계, 상태 표시의 일관성으로 신뢰를 만든다. 매칭률과 근거는 숫자를 과장하지 않고 원문 근거와 함께 보여 준다.

모양은 단정하다. 흰 상단바에 글자 탭과 남색 밑줄, 왼쪽에 조용한 세부 메뉴, 바탕(#f7f9fb) 위에 1px 선을 두른 흰 카드. 그림자는 떠 있는 요소에만 쓴다.

**Key Characteristics:**
- 테마색은 남색 · 파랑 · 바탕 세 가지뿐이다.
- 평평한 화면: 1px `line` 테두리와 바탕 농도로 층을 나눈다.
- 글꼴은 Pretendard 하나. 제목은 -0.02em으로 조인다.
- 모서리는 6 · 8 · 12 · 16 · 999px 다섯 단계뿐이다.
- 판정(충족 · 부분 · 미충족)은 상태색과 글자로 함께 말한다.
- 움직임은 상태 변화에만, 0.15~0.32s.

## Colors

테마색은 세 가지로 고정한다. 그 밖의 색은 이 세 색의 농도, 글자 · 선 회색, 상태색뿐이다. 모든 색은 `src/styles.css`의 `:root` 변수로만 쓴다.

### Primary
- **코치 남색 (Coach Navy)** (#0f3a5c, `--navy`): 브랜드, 제목 글자, 선택된 상단 탭의 글자와 밑줄, 선택된 필터 탭 바탕, 홈의 큰 안내 카드, 주요 버튼 마우스 올림.
- **깊은 남색** (#0f1e2e, `--navy-deep`): 알림(toast) 바탕.
- **남색 농도** (`--navy-soft` #2c5577, `--navy-line` #4d7393): 남색 바탕 위의 비활성 버튼과 테두리.

### Secondary
- **안내 파랑 (Guide Blue)** (#0873b0, `--blue`): 주요 버튼, 링크, 포커스 테두리 · 링, 선택된 메뉴 아이콘, 관심 공고 표시.
- **파랑 농도** (`--blue-weak` #e3f1fb, `--blue-line` #b9dcf3, `--blue-soft` #f4f9fd): 관리자 메뉴 선택 바탕, 안내 상자, 글자 선택 바탕.

### Neutral
- **바탕 (Base)** (#f7f9fb, `--bg`): 화면 바탕(로그인 포함), 흰 버튼 마우스 올림.
- **한 단계 진한 바탕** (#eef2f6, `--bg-2`): 메뉴 마우스 올림, 칩, 스켈레톤.
- **카드 흰색** (#ffffff, `--card`): 카드, 상단바, 선택된 왼쪽 메뉴 항목.
- **글자** (`--ink` #1b2a38 본문, `--ink-2` #5f6c79 보조 설명 · 비선택 메뉴, `--ink-3` #9aa6b2 흐린 안내 · 메뉴 묶음 이름).
- **선** (`--line` #e2e8ef 기본 테두리 · 구분선, `--line-2` #d5dde6 버튼 · 입력칸 테두리).

### Status
- **충족** (`--green` #137a48 / `--green-weak`), **부분 · 주의** (`--yellow` #8a5a00 / `--yellow-weak`), **미충족 · 오류** (`--red` #b4234a / `--red-weak`), **기타 분류** (`--purple` #6a3fb5 / `--purple-weak`).

### Named Rules
**The Three Colors Rule.** 테마색은 남색 · 파랑 · 바탕 세 가지뿐이다. 새 색상이 필요하면 먼저 이 세 색의 농도로 풀고, 그래도 안 되면 `:root`에 변수를 추가한 뒤에 쓴다. CSS · JSX에 색 값(#...)을 직접 적지 않는다.

**The Status Speaks Rule.** 초록 · 노랑 · 빨강은 판정과 상태(충족 · 부분 · 미충족, 성공 · 경고 · 오류)에만 쓴다. 꾸밈에 쓰지 않는다.

**The One Blue Action Rule.** 한 화면 영역에서 파랑으로 채운 주요 버튼은 하나만 둔다. 목록의 줄마다 반복되는 버튼은 흰 버튼이다(예: 기업 채용 홈의 '지원자 보기').

## Typography

**글꼴:** Pretendard Variable (jsDelivr CDN, `index.html`에서 불러옴). 없으면 -apple-system → Apple SD Gothic Neo → Noto Sans KR → Malgun Gothic 순서. 제목 · 본문 · 숫자를 한 글꼴로 쓰고 굵기(400 · 500 · 600 · 700)로만 위계를 만든다. 숫자(매칭률 · 날짜 · 표)는 `tabular-nums`로 자릿수 폭을 맞춘다.

### Hierarchy
- **Display** (700, 28px, 1.3): 홈 제목, 홈 큰 안내 카드 제목.
- **Headline** (700, 24px, 1.3): 화면 제목(`.page-head h1`, 공고 상세 제목), 남색.
- **Title** (700, 17px, 1.4): 카드 제목(`.card h3`), 남색.
- **Nav** (600, 15px): 상단 탭.
- **Body** (400, 14px, 1.5): 기본 본문, 버튼(600), 왼쪽 메뉴(500).
- **Body small** (400, 13px): 칩, 필터 탭, 보조 설명.
- **Label** (600, 12px): 배지, 표 머리글(500), 메뉴 묶음 이름.
- **Score** (700, 48px, -0.03em): 매칭률 숫자.

**The Weight Not Color Rule.** 제목의 위계는 크기와 굵기로 만든다. 제목을 파랑으로 칠하지 않는다(제목은 남색 또는 `ink`).

## Layout

- **개인 · 기업 화면:** 높이 64px 흰 상단바(아래 1px 선, 스크롤해도 위에 붙어 있음): 왼쪽 로고, 바로 옆 글자 탭, 오른쪽 계정. 개인 화면은 그 아래 208px 왼쪽 메뉴 + 본문 2단, 최대 폭 1440px, 좌우 여백 `clamp(16px, 4vw, 40px)`. 기업 화면은 왼쪽 메뉴 없이 1200px 본문.
- **관리자 화면:** 236px 흰 사이드바(오른쪽 1px 선) + 64px 상단 경로 줄 + 본문(최대 1360px). 아직 최소 폭 1100px.
- **간격:** 4 · 8 · 12 · 16 · 24 · 32 · 40px. 카드 안쪽 24px, 카드 사이 16px, 화면 제목 아래 24px, 본문 위 32px.
- **반응형 기준:** 1050px 이하에서 왼쪽 메뉴가 상단바 아래 흰 띠의 가로 알약 메뉴로 바뀐다. 860px 이하에서 공고 상세 헤더 버튼이 아래 줄로 내려간다. 680px 이하에서 계정 이름이 숨고 탭 간격이 줄어든다. 480px 이하에서 공고 상세의 회사 아이콘을 숨긴다.

## Elevation & Depth

평평한 화면이다. 층은 테두리(1px `--line`)와 바탕 농도(`--bg` → `--card`)로 나눈다.

**Shadow Vocabulary**
- `--pop` (`0 12px 32px rgba(15, 30, 46, .12), 0 2px 6px rgba(15, 30, 46, .06)`): 알림(toast).
- `0 8px 24px rgba(15, 58, 92, .12)`: 펼침 메뉴 · 떠 있는 패널.
- `0 20px 60px rgba(15, 30, 46, .25)`: 대화 상자(모달).
- `--ring` (`0 0 0 3px rgba(8, 115, 176, .16)`): 입력칸 포커스 링.

**The Flat Until Floating Rule.** 카드와 목록에는 그림자를 넣지 않는다. 그림자는 다른 요소 위에 겹쳐 뜨는 것(모달, 펼침 메뉴, 알림, 챗봇 창)에만 쓴다.

## Shapes

- **6px:** 배지, 칩.
- **8px (`--radius-sm`):** 버튼, 입력칸, 왼쪽 메뉴 항목.
- **12px (`--radius`):** 카드, 목록 카드.
- **16px (`--radius-lg`):** 큰 패널(공고 상세 헤더 · 결과 요약, 로그인 카드, 홈 카드).
- **999px:** 필터 탭, 좁은 화면의 가로 메뉴, 아바타.
- 테두리는 1px 실선이 기본이다. 한쪽에만 굵은 선을 두르지 않는다.

## Components

### Buttons
흰 바탕 + `line-2` 테두리 + `ink` 글자(600, 14px, 8px 모서리, 9px 16px). 마우스를 올리면 `bg` 바탕 + 진한 테두리, 누르면 `bg-2`. **주요 버튼**은 파랑 채움, 마우스를 올리면 남색. **위험 버튼**은 빨강 글자, 마우스를 올리면 `red-weak` 바탕. 비활성은 투명도 0.5. 로그인 화면 버튼은 높이 48px.

### Inputs
흰 바탕, 1px `line-2` 테두리, 8px 모서리, 11px 14px. 마우스를 올리면 테두리가 진해지고, 포커스는 파랑 테두리 + `--ring`. 오류 문구는 입력칸 아래 18px 여백 안에 11px 빨강으로 겹쳐 보여 아래 칸을 밀지 않는다.

### Cards
흰 바탕, 1px `line` 테두리, 12px 모서리, 24px 안쪽 여백. 제목 줄(`.card-head`)은 아래 구분선으로 본문과 나눈다. 큰 패널은 16px 모서리.

### Badges & Chips
배지는 상태색 `*-weak` 바탕 + 같은 계열 글자(12px 600, 6px 모서리). 칩은 `bg-2` 바탕 + `ink-2` 글자(13px 500, 6px 모서리). 공고 조건은 칩, 마감일 · 지원자 수는 흰 바탕에 선만 두른 칩.

### Tabs
- **상단 탭:** 15px 600 `ink-2` 글자, 선택되면 남색 글자 + 아래 2px 남색 밑줄.
- **필터 탭(`.tab`):** 흰 알약 + `line-2` 테두리, 선택되면 남색 채움 + 흰 글자.

### Navigation
- **모드 전환 (Signature):** 상단바의 "공고 · 마이페이지" 같은 폭 글자 탭 두 개. 남색 밑줄이 0.32s `cubic-bezier(0.22, 1, 0.36, 1)`로 옆으로 미끄러지고, 그 모드의 첫 화면으로 이동한다.
- **왼쪽 메뉴:** 상자 없이 바탕 위에 놓인 목록. 항목은 14px 500 `ink-2`, 마우스를 올리면 `bg-2`, 선택되면 흰 바탕 + 1px 선 + 남색 700 글자 + 파랑 아이콘. 모드가 바뀌면 그 방향에서 16px 밀려 들어온다(0.3s). 1050px 이하에서는 가로로 스크롤되는 알약 메뉴(선택 = 남색 채움).
- **관리자 사이드바:** 흰 바탕, 선택 항목은 `blue-weak` 바탕 + 남색 글자.
- 움직임은 `prefers-reduced-motion`에서 끈다.

## Do's and Don'ts

### Do:
- **Do** 색은 항상 `var(--navy)`, `var(--blue)`, `var(--bg)`와 그 농도 · 회색 · 상태색 변수로 쓴다.
- **Do** 판정 결과는 초록(충족) · 노랑(부분) · 빨강(미충족)으로, 글자와 함께 보여 준다.
- **Do** 한 영역의 주요 행동 하나만 파랑 채움 버튼(`.btn.primary`)으로 만든다.
- **Do** 모서리는 `--radius-sm` · `--radius` · `--radius-lg`와 6px · 999px만 쓴다.
- **Do** 새 움직임에는 `prefers-reduced-motion` 대체를 함께 넣는다.

### Don't:
- **Don't** CSS나 JSX에 `#0873b0` 같은 색 값을 직접 적지 않는다(구글 · GitHub 로고 고유색만 예외).
- **Don't** 남색 · 파랑 · 바탕 밖의 새 테마색이나 그라데이션 배경을 추가하지 않는다.
- **Don't** 카드와 목록에 그림자를 넣지 않는다.
- **Don't** 카드 한쪽에만 굵은 선(왼쪽 띠)을 두르지 않는다.
- **Don't** 상태색(초록 · 노랑 · 빨강)을 꾸밈용으로 쓰지 않는다.
- **Don't** 제목을 파랑으로 칠하지 않는다.
