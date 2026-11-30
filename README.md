# 프루프(Proof) 프론트엔드 프로토타입

피그마 '11.27 12시 57분경' 페이지의 웹 화면(개인 P01~P15, 기업 C01~C05, 관리자 A01~A03·A05·A06, 시연 역할 선택 00)을 React로 구현한 프로토타입입니다.
앱 화면(M01~M03)은 Flutter 담당이라 넣지 않았습니다. 창업 지원사업(P16, A04)은 하지 않기로 해서 뺐습니다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 빌드
```

첫 화면(00)에서 역할을 고르면 해당 화면으로 들어갑니다. 상단의 '역할 전환'으로 다시 고를 수 있습니다.

## 구조

| 경로 | 내용 |
|---|---|
| `src/api/data.js` | 목 데이터 (김서윤 · 모노랩스 시연 데이터). 필드명은 API 명세서(camelCase)와 같음 |
| `src/api/api.js` | API 호출 함수. 주석에 API 명세서 ID(POST-02, ANL-04 …). 백엔드 연결 시 이 파일만 fetch로 교체 |
| `src/components/ui.jsx` | 레이아웃(개인·기업·관리자), 배지, 매칭률, 토스트, `useLoad` |
| `src/components/Evidence.jsx` | 요건별 판정·근거 목록 (P12 · C05 공용) |
| `src/pages/Auth.jsx` | 00 역할 선택, P01 로그인 |
| `src/pages/personal/*` | P02 홈, P03 자료, P04~P06 경험 공간, P07~P09 추천, P10·P12·P13 공고·근거, P11 첨삭, P14·P15 지원 |
| `src/pages/company/Company.jsx` | C01 가입, C02 홈, C03 공고 등록, C04 지원자, C05 제출본 |
| `src/pages/admin/Admin.jsx` | A01 대시보드, A02 기업 승인, A03 신고, A05 지원 내역, A06 분석 큐 |

## 주소

| 화면 | 주소 |
|---|---|
| 00 역할 선택 · P01 로그인 · C01 기업 가입 | `/` · `/login` · `/c/signup` |
| P02 ~ P15 | `/p`, `/p/documents`, `/p/space/importing`, `/p/space`, `/p/space/51`, `/p/recommend/progress`, `/p/recommend`, `/p/postings/7`, `/p/cover-letter`, `/p/analyses/100`, `/p/compare`, `/p/apply/7`, `/p/applications` |
| C02 ~ C05 | `/c`, `/c/postings/new`, `/c/applicants`, `/c/applications/55` |
| A01 ~ A06 | `/a`, `/a/companies`, `/a/reports`, `/a/applications`, `/a/queue` |

## 동작하는 시연 흐름

- 자료 등록 → 경험 공간으로 옮기기(진행 화면) → 마인드맵 → 노드 편집·저장
- 공고 추천 받기(찾는 중 → 퍼센트 계산 중) → 추천 결과 → 공고 세부 → 요건별 근거
- 자소서 첨삭: 모두 반영 / 하나씩 반영·되돌리기 / 원문으로 → 첨삭 반영하고 재분석 → 수정 전후 비교 → 지원하기 → 지원 내역
- 기업: 지원자 목록 정렬 → 제출본·근거 → 면접 제안
- 관리자: 기업 승인·반려, 신고 처리, 실패한 분석 재시도

목 데이터는 새로고침하면 처음 상태로 돌아갑니다. SSE·작업 큐는 타이머로 흉내 냈습니다.
