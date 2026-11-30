/**
 * 목(mock) 데이터 — 피그마 시연 데이터(김서윤 · 모노랩스 신입 백엔드) 기준.
 * 필드명은 API 명세서(camelCase)와 같게 맞췄습니다. 백엔드가 준비되면 api.ts만 실제 fetch로 바꾸면 됩니다.
 */
// ---------------------------------------------------------------- 공고
export const postings = [
    { postingId: 7, orgName: '모노랩스', title: '신입 백엔드 개발자', location: '서울 성수', careerLevel: '신입', employmentType: '정규직', closeAt: '2026-12-04', dDay: 9, collectSource: 'MANUAL', companyId: 3, status: 'OPEN',
        keywords: ['Spring Boot', 'JPA', 'Docker'], color: '#0f3a5f',
        description: '제조 설비 데이터를 수집·가공하는 백엔드를 함께 만들 개발자를 찾습니다. Spring Boot 기반 REST API 개발 경험, JPA와 RDBMS 설계 이해, 운영 중 발생한 문제를 해결한 경험이 있는 분. 테스트 코드 작성 습관이 있는 분을 찾습니다. Docker, AWS, 정보처리기사 우대합니다.' },
    { postingId: 9, orgName: '오르빗테크', title: '주니어 서버 개발자', location: '경기 판교', careerLevel: '신입·경력 2년 이하', employmentType: '정규직', closeAt: '2026-12-09', dDay: 14, collectSource: 'WORK24', status: 'OPEN',
        keywords: ['Java', 'AWS', 'Redis'], color: '#6a3fb5', description: 'Java 기반 서버 개발, AWS 운영, Redis 캐시 경험자 우대.' },
    { postingId: 31, orgName: '웨이브웍스', title: '플랫폼 개발자', location: '서울 강남', careerLevel: '신입', employmentType: '정규직', closeAt: '2026-12-13', dDay: 18, collectSource: 'WORK24', status: 'OPEN',
        keywords: ['Kotlin', 'Kafka'], color: '#1479c9', description: '플랫폼 백엔드 개발.' },
    { postingId: 33, orgName: '넥스트팩토리', title: 'MES 백엔드 개발자', location: '경기 화성', careerLevel: '신입', employmentType: '정규직', closeAt: '2026-12-20', dDay: 25, collectSource: 'WORK24', status: 'OPEN',
        keywords: ['MES', 'Java'], color: '#1f8a4c', description: '스마트팩토리 MES 백엔드.' },
];
export const requirements = [
    { requirementId: 201, postingId: 7, kind: 'REQUIRED', content: 'Spring Boot로 REST API 개발', keyword: 'Spring Boot', sourceText: 'Spring Boot 기반 REST API 개발 경험' },
    { requirementId: 202, postingId: 7, kind: 'REQUIRED', content: 'JPA · RDBMS 스키마 설계', keyword: 'JPA' },
    { requirementId: 203, postingId: 7, kind: 'REQUIRED', content: '운영 중 발생한 문제를 해결한 경험', keyword: '문제 해결' },
    { requirementId: 204, postingId: 7, kind: 'REQUIRED', content: '테스트 코드 작성', keyword: '테스트 코드' },
    { requirementId: 205, postingId: 7, kind: 'PREFERRED', content: 'Docker 기반 배포', keyword: 'Docker' },
    { requirementId: 206, postingId: 7, kind: 'PREFERRED', content: '정보처리기사', keyword: '정보처리기사' },
    { requirementId: 207, postingId: 7, kind: 'PREFERRED', content: 'AWS 클라우드 운영 경험', keyword: 'AWS' },
    { requirementId: 208, postingId: 7, kind: 'DUTY', content: '설비 데이터 수집 API 개발' },
    { requirementId: 209, postingId: 7, kind: 'DUTY', content: '조회 성능 개선' },
    { requirementId: 210, postingId: 7, kind: 'DUTY', content: 'API 문서화와 협업' },
    { requirementId: 211, postingId: 7, kind: 'TALENT', content: '데이터로 말하기' },
    { requirementId: 212, postingId: 7, kind: 'TALENT', content: '주도성' },
    { requirementId: 213, postingId: 7, kind: 'TALENT', content: '협업' },
];
const base70 = [
    { requirementId: 201, verdict: 'CONFIRMED', evidences: [{ sourceType: 'CHUNK', role: 'SUPPORT', label: '포트폴리오_v3.pdf', location: 'p.4', quote: '측정값 등록 REST API를 Spring Boot로 설계하고 공정별 조회 API를 구현했다.' }] },
    { requirementId: 202, verdict: 'CONFIRMED', evidences: [{ sourceType: 'CHUNK', role: 'SUPPORT', label: 'GitHub', location: 'q-flow/src/main/java/.../Measurement.java', quote: 'Measurement와 Equipment 연관관계, 공정·시간 복합 인덱스 설계' }] },
    { requirementId: 203, verdict: 'NEEDS_IMPROVEMENT', feedback: '원인 · 해결 · 결과를 수치로 적어 주세요', feedbackExample: '하루 약 3% 중복 저장 → 멱등 키 도입 후 0건', interviewQuestion: '중복 저장 원인을 어떻게 찾았나요?',
        evidences: [{ sourceType: 'SPACE', role: 'CURRENT', label: 'GitHub · q-flow', location: 'PR #41', quote: '센서 중복 저장 문제를 고쳤다' }] },
    { requirementId: 204, verdict: 'NOT_FOUND', feedback: '선택한 자료에서 찾지 못했어요', interviewQuestion: '테스트 코드를 작성해 본 경험이 있나요?', evidences: [] },
    { requirementId: 205, verdict: 'CONFIRMED', evidences: [{ sourceType: 'CHUNK', role: 'SUPPORT', label: 'GitHub', location: 'q-flow/docker-compose.yml', quote: 'app · mysql · redis 컨테이너 구성' }] },
    { requirementId: 206, verdict: 'CONFIRMED', evidences: [{ sourceType: 'CHUNK', role: 'SUPPORT', label: '정보처리기사_자격증.jpg', location: 'OCR', quote: '정보처리기사 · 2026.06.17 합격' }] },
    { requirementId: 207, verdict: 'NOT_FOUND', feedback: '선택한 자료에서 찾지 못했어요', interviewQuestion: '배포 환경은 어떻게 구성했나요? (AWS)', evidences: [] },
    { requirementId: 208, verdict: 'CONFIRMED', evidences: [{ sourceType: 'CHUNK', role: 'SUPPORT', label: '포트폴리오_v3.pdf', location: 'p.5', quote: '공정 설비 12종의 측정값을 1분 단위로 수집하는 API' }] },
    { requirementId: 209, verdict: 'CONFIRMED', evidences: [{ sourceType: 'CHUNK', role: 'SUPPORT', label: '포트폴리오_v3.pdf', location: 'p.6', quote: '공정별 조회 1.2초 → 0.3초 (인덱스 재설계)' }] },
    { requirementId: 210, verdict: 'CONFIRMED', evidences: [{ sourceType: 'CHUNK', role: 'SUPPORT', label: 'GitHub', location: 'q-flow/README.md', quote: 'Swagger 문서와 PR 리뷰 23건' }] },
];
const base80 = base70.map(r => r.requirementId === 203
    ? { requirementId: 203, verdict: 'CONFIRMED', evidences: [{ sourceType: 'SPACE', role: 'SUPPORT', label: 'GitHub · q-flow', location: 'PR #41', quote: '센서 재전송으로 생긴 중복 저장을 멱등 키로 막고 재전송 테스트 시나리오를 추가했다.' }] }
    : r);
export const analyses = [
    { analysisId: 100, postingId: 7, status: 'DONE', matchRate: 70, matchedCount: 7, evaluatedCount: 10, versions: ['GitHub q-flow', '이력서 v2', '포트폴리오 v3', '자격증'], results: base70, requestedAt: '2026-11-25 14:18', recommendationId: 3 },
    { analysisId: 101, postingId: 7, status: 'DONE', matchRate: 80, matchedCount: 8, evaluatedCount: 10, versions: ['이력서 v3', '포트폴리오 v3', 'GitHub q-flow@a1b2c3d', '자소서 v2'], results: base80, requestedAt: '2026-11-27 14:10' },
    { analysisId: 103, postingId: 9, status: 'DONE', matchRate: 60, matchedCount: 3, evaluatedCount: 5, versions: ['경험 공간'], results: [], requestedAt: '2026-11-25 14:19', recommendationId: 3 },
    { analysisId: 104, postingId: 31, status: 'DONE', matchRate: 50, matchedCount: 2, evaluatedCount: 4, versions: ['경험 공간'], results: [], requestedAt: '2026-11-25 14:20', recommendationId: 3 },
    { analysisId: 105, postingId: 33, status: 'QUEUED', matchRate: null, matchedCount: 0, evaluatedCount: 0, versions: ['경험 공간'], results: [], requestedAt: '2026-11-25 14:20', recommendationId: 3 },
];
// ---------------------------------------------------------------- 자료
export const documents = [
    { documentId: 11, docType: 'GITHUB', title: 'q-flow', meta: '제조 설비 데이터 수집 API · Java · 커밋 214 · PR 41', status: '연결됨' },
    { documentId: 14, docType: 'GITHUB', title: 'shop-api', meta: '쇼핑몰 주문 API · Java · 커밋 88', status: '연결됨' },
    { documentId: 10, docType: 'RESUME', title: '김서윤_이력서_v3.pdf', meta: '2페이지 · 텍스트 PDF · 11.25 업로드 (v2 → v3)', status: '텍스트 추출 완료' },
    { documentId: 13, docType: 'PORTFOLIO', title: '포트폴리오_v3.pdf', meta: '8페이지 · 스캔본 · 11.22 업로드', status: 'OCR 완료' },
    { documentId: 15, docType: 'CERTIFICATE', title: '정보처리기사_자격증.jpg', meta: '이미지 증빙 · 11.22 업로드', status: 'OCR 완료' },
];
// ---------------------------------------------------------------- 경험 공간
export const spaceNodes = [
    { nodeId: 1, parentId: null, nodeType: 'CATEGORY', category: 'RESUME', title: '이력서', content: '김서윤_이력서_v3.pdf' },
    { nodeId: 2, parentId: 1, nodeType: 'ITEM', category: 'RESUME', title: '인적사항', content: '연락처 · 희망 직무' },
    { nodeId: 3, parentId: 1, nodeType: 'ITEM', category: 'RESUME', title: '학력 · 자격증', content: '컴퓨터공학 · 정보처리기사' },
    { nodeId: 4, parentId: 1, nodeType: 'ITEM', category: 'RESUME', title: '자기소개서', content: '3문항 · 1,820자' },
    { nodeId: 5, parentId: 1, nodeType: 'ITEM', category: 'RESUME', title: '경력 · 활동', content: 'SW 동아리 · 학회 운영' },
    { nodeId: 6, parentId: 1, nodeType: 'ITEM', category: 'RESUME', title: '수상', content: '교내 해커톤 우수상' },
    { nodeId: 20, parentId: null, nodeType: 'CATEGORY', category: 'PORTFOLIO', title: '포트폴리오', content: '포트폴리오_v3.pdf' },
    { nodeId: 21, parentId: 20, nodeType: 'ITEM', category: 'PORTFOLIO', title: 'Q-Flow', content: '설비 데이터 수집 · p.2~6' },
    { nodeId: 22, parentId: 20, nodeType: 'ITEM', category: 'PORTFOLIO', title: '모니터링 MVP', content: '공정 대시보드 · p.7~8' },
    { nodeId: 50, parentId: null, nodeType: 'CATEGORY', category: 'GITHUB', title: 'GitHub', content: '저장소 2개 연결됨' },
    { nodeId: 51, parentId: 50, nodeType: 'ITEM', category: 'GITHUB', title: 'q-flow', content: 'Java · Spring Boot · 커밋 214 · PR 41' },
    { nodeId: 52, parentId: 50, nodeType: 'ITEM', category: 'GITHUB', title: 'shop-api', content: 'Java · Spring Boot · 커밋 88' },
    { nodeId: 60, parentId: 51, nodeType: 'FIELD', category: 'GITHUB', fieldType: 'DESCRIPTION', title: '설명', content: '제조 설비 12종의 측정값을 1분 단위로 수집하는 API 서버', source: 'README' },
    { nodeId: 61, parentId: 51, nodeType: 'FIELD', category: 'GITHUB', fieldType: 'SKILLS', title: '사용 스킬', content: 'Java, Spring Boot, JPA, MySQL, Redis, Docker', source: 'build.gradle · docker-compose.yml' },
    { nodeId: 62, parentId: 51, nodeType: 'FIELD', category: 'GITHUB', fieldType: 'ROLE', title: '내 역할', content: '수집 API 설계 · 구현 (3인 팀 중 백엔드)', source: 'README' },
    { nodeId: 63, parentId: 51, nodeType: 'FIELD', category: 'GITHUB', fieldType: 'PROBLEM_SOLVING', title: '문제 해결', content: '센서 재전송으로 생긴 중복 저장 문제를 고쳤다', source: 'PR #41' },
    { nodeId: 64, parentId: 51, nodeType: 'FIELD', category: 'GITHUB', fieldType: 'RESULT', title: '성과', content: '공정별 조회 1.2초 → 0.3초', source: 'PR #52' },
];
// ---------------------------------------------------------------- 자기소개서
export const answers = [
    { answerId: 40, questionNo: 1, question: '지원 동기와 문제 해결 경험', charLimit: 1000, parts: [
            { text: '저는 제조 현장의 데이터를 다루는 백엔드 개발자가 되고 싶어 모노랩스에 지원했습니다.' },
            { text: '어려운 문제도 끝까지 해결하는 끈기로 팀에 기여했습니다.', suggestionId: 801 },
            { text: 'Q-Flow에서 센서 재전송으로 하루 약 3%의 데이터가 중복 저장되는 문제를 맡아, 멱등 키를 도입하고 재전송 테스트를 추가해 중복을 0건으로 줄였습니다.', suggestionId: 802 },
            { text: '또한 공정별 조회 속도가 느리다는 현장 의견을 듣고' },
            { text: '복합 인덱스를 다시 설계해 1.2초에서 0.3초로 줄였습니다.', suggestionId: 803 },
            { text: '모노랩스에서도 설비 데이터를 끝까지 파고들어 현장의 문제를 데이터로 해결하는 개발자가 되겠습니다.' },
        ] },
    { answerId: 41, questionNo: 2, question: '협업 경험', charLimit: 800, parts: [
            { text: '3인 팀에서 백엔드를 맡아 Swagger로 API 문서를 먼저 공유하고, PR 리뷰 23건을 주고받으며 기능을 맞췄습니다.' },
        ] },
    { answerId: 42, questionNo: 3, question: '입사 후 포부', charLimit: 600, parts: [
            { text: '설비 데이터 수집 API의 안정성을 높이고, 테스트 코드로 신뢰할 수 있는 서비스를 만들겠습니다.' },
        ] },
];
export const suggestions = [
    { suggestionId: 801, answerId: 40, changeType: 'DELETE', beforeText: '어려운 문제도 끝까지 해결하는 끈기로 팀에 기여했습니다.', reasonType: 'IMPROVE', reason: "필수 요건 '운영 중 문제 해결' 설명이 부족했어요", evidencePath: '경험 공간 › GitHub › q-flow › 문제 해결 · PR #41', status: 'PENDING' },
    { suggestionId: 802, answerId: 40, changeType: 'ADD', afterText: 'Q-Flow에서 센서 재전송으로…', reasonType: 'TALENT', reason: "인재상 '데이터로 말하기'에 맞게 수치를 넣었어요", evidencePath: '경험 공간 › 포트폴리오 › Q-Flow · p.6', status: 'PENDING' },
    { suggestionId: 803, answerId: 40, changeType: 'ADD', afterText: '복합 인덱스를 다시 설계해…', reasonType: 'IMPROVE', reason: "담당 업무 '조회 성능 개선'을 수치로 보여줬어요", evidencePath: '경험 공간 › GitHub › q-flow › 성과', status: 'PENDING' },
    { suggestionId: 804, answerId: 40, changeType: 'ADD', reasonType: 'MISSING', reason: "'테스트 코드' 요건은 자료에서 찾지 못했어요", evidencePath: '없는 경험은 쓰지 않아요. 관련 자료가 있으면 경험 공간에 추가해 주세요.', status: 'PENDING' },
];
// ---------------------------------------------------------------- 지원
export const applications = [
    { applicationId: 55, postingId: 7, userName: '김서윤', analysisId: 101, status: 'REVIEWING', submittedAt: '2026-11-25 18:20', matchRate: 80, matched: 8, evaluated: 10, notFound: ['테스트 코드 작성', 'AWS 클라우드 운영 경험'] },
    { applicationId: 56, postingId: 7, userName: '이민재', analysisId: 2320, status: 'SUBMITTED', submittedAt: '2026-11-26 09:41', matchRate: 70, matched: 7, evaluated: 10, notFound: ['JPA · RDBMS 스키마 설계', 'Docker 기반 배포'] },
    { applicationId: 57, postingId: 7, userName: '박도윤', analysisId: 2331, status: 'INTERVIEW', submittedAt: '2026-11-24 20:03', matchRate: 90, matched: 9, evaluated: 10, notFound: ['정보처리기사'] },
    { applicationId: 58, postingId: 7, userName: '최하은', analysisId: 2340, status: 'SUBMITTED', submittedAt: '2026-11-27 11:15', matchRate: 50, matched: 5, evaluated: 10, notFound: ['테스트 코드 작성', '운영 중 발생한 문제를 해결한 경험', 'AWS 클라우드 운영 경험'] },
];
// ---------------------------------------------------------------- 관리자
export const companies = [
    { companyId: 3, name: '모노랩스', businessRegNo: '214-88-12345', industry: '제조 IT', applicant: '정하린 · 인사 담당', approvalStatus: 'APPROVED', createdAt: '2026-11-20' },
    { companyId: 4, name: '오르빗테크', businessRegNo: '120-87-55210', industry: 'SaaS', applicant: '한지후 · 인사 담당', approvalStatus: 'PENDING', createdAt: '2026-11-26' },
    { companyId: 5, name: '웨이브웍스', businessRegNo: '617-81-00932', industry: '플랫폼', applicant: '서지안 · 실무 담당자', approvalStatus: 'PENDING', createdAt: '2026-11-26' },
    { companyId: 6, name: '넥스트팩토리', businessRegNo: '135-86-44120', industry: '스마트팩토리', applicant: '윤태오 · 인사 담당', approvalStatus: 'PENDING', createdAt: '2026-11-27' },
];
export const reports = [
    { reportId: 9, targetType: 'POSTING', target: '웨이브웍스 · 플랫폼 개발자', reason: '허위 공고 의심', memo: '연락처가 개인 번호예요', reporter: '이민재', status: 'RECEIVED', createdAt: '2026-11-26 21:04' },
    { reportId: 10, targetType: 'ANALYSIS', target: '분석 #2402 · 오르빗테크', reason: '잘못된 판정', memo: 'Redis 경험이 있는데 누락으로 나와요', reporter: '최하은', status: 'IN_PROGRESS', createdAt: '2026-11-27 08:30' },
];
export const queue = [
    { analysisId: 2402, user: '이민재', posting: '오르빗테크 · 주니어 서버', status: 'FAILED', step: 'RETRIEVE', attempt: 3, error: 'FastAPI timeout (30s)', requestedAt: '09:12' },
    { analysisId: 2410, user: '최하은', posting: '모노랩스 · 신입 백엔드', status: 'RUNNING', step: 'FEEDBACK', attempt: 1, error: '', requestedAt: '14:02' },
    { analysisId: 2411, user: '박도윤', posting: '웨이브웍스 · 플랫폼', status: 'RETRYING', step: 'RETRIEVE', attempt: 2, error: 'LLM rate limit', requestedAt: '14:03' },
    { analysisId: 2412, user: '김서윤', posting: '넥스트팩토리 · MES 백엔드', status: 'QUEUED', step: 'QUEUE', attempt: 0, error: '', requestedAt: '14:05' },
    { analysisId: 2413, user: '정우진', posting: '모노랩스 · 신입 백엔드', status: 'QUEUED', step: 'QUEUE', attempt: 0, error: '', requestedAt: '14:05' },
];
