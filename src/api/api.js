import * as db from './data';
import {
    ROLE_KEY, clearAccessToken, getAccessToken, hasSession, refreshAccessToken, request, setAccessToken, setLoginUser,
} from './http';

// 회원 API
export const signUp = (form) =>
    request('/api/v1/auth/signup', { method: 'POST', body: form });

// 가입 이메일 인증번호 — 보내기 · 확인 (둘 다 성공하면 본문 없음)
export const sendEmailCode = (email) =>
    request('/api/v1/auth/email/code', { method: 'POST', body: { email } });
export const verifyEmailCode = (email, code) =>
    request('/api/v1/auth/email/verify', { method: 'POST', body: { email, code } });

export const signUpCompany = (form) => {
    const fd = new FormData();

    Object.entries(form).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            fd.append(key, value);
        }
    });

    return request('/api/v1/auth/signup/company', { method: 'POST', body: fd });
};

/** 사업자등록증 읽기 (AI) → { companyName, businessRegNo, representativeName, openDate } (못 읽은 값은 null) */
export const readRegCert = (file) => {
    const fd = new FormData();
    fd.append('regCertFile', file);
    return request('/api/v1/auth/signup/company/ocr', { method: 'POST', body: fd });
};

/** 사업자 진위확인 (국세청) → { result: VALID | INVALID | UNAVAILABLE } */
export const verifyBusiness = ({ businessRegNo, representativeName, openDate }) =>
    request('/api/v1/auth/signup/company/verify', {
        method: 'POST',
        body: { businessRegNo, representativeName, openDate },
    });

export const login = async ({ email, password }) => {
    const data = await request('/api/v1/auth/login', {
        method: 'POST',
        body: { email, password },
    });

    setAccessToken(data.accessToken);
    setLoginUser(data.user);
    return data;
};

export const getMe = () => request('/api/v1/users/me');

/** 로그아웃 — 서버의 Refresh Token을 폐기하고(쿠키 만료) 프론트에 저장한 토큰 · 회원 정보 · 역할을 지운다 */
export const logout = async () => {
    try {
        await request('/api/v1/auth/logout', { method: 'POST' });
    } catch {
        // 서버에서 실패해도(이미 만료 등) 프론트 정보는 지운다
    } finally {
        clearAccessToken();
        localStorage.removeItem(ROLE_KEY);
    }
};

// 소셜 로그인 — 시작 주소(백엔드가 구글 · 깃허브로 보냄)와, 끝난 뒤 백엔드가 돌려보내는 화면 주소
export const GOOGLE_LOGIN_URL = '/api/v1/auth/oauth2/authorize/google';
export const GITHUB_LOGIN_URL = '/api/v1/auth/oauth2/authorize/github';
export const SOCIAL_CALLBACK_PATH = '/social/callback';

/**
 * 로그인 복원 — 새로고침 · 새 탭에서 Access Token이 없으면 Refresh Token 쿠키로 재발급받고 내 정보를 다시 받는다.
 * 로그인한 적이 없으면 아무것도 하지 않는다. 복원하면 true
 * 소셜 로그인에서 막 돌아왔으면 로그인한 적이 없어도 쿠키가 있으므로 항상 시도한다.
 */
export const restoreSession = async () => {
    const fromSocialLogin = window.location.pathname === SOCIAL_CALLBACK_PATH;
    if (!fromSocialLogin && (getAccessToken() || !hasSession())) {
        return Boolean(getAccessToken());
    }
    try {
        await refreshAccessToken();
        const me = await getMe();
        setLoginUser({ userId: me.userId, name: me.name, role: me.role, companyId: me.company?.companyId ?? null, company: me.company });
        localStorage.setItem(ROLE_KEY, me.role);
        return true;
    } catch {
        // Refresh Token 없음 · 만료 · 서버 재시작 → 로그인 정보 정리 (로그인 화면으로는 보내지 않는다)
        clearAccessToken();
        localStorage.removeItem(ROLE_KEY);
        return false;
    }
};

// 내 자료 API
export const getDocuments = () => request('/api/v1/documents');

export const getDocument = (documentId) =>
    request(`/api/v1/documents/${documentId}`);

export const createPdfDocument = ({ title, docType, file }) => {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('docType', docType);
    formData.append('file', file);

    return request('/api/v1/documents', {
        method: 'POST',
        body: formData,
    });
};

export const createGithubDocument = ({ title, repoUrl }) =>
    request('/api/v1/documents/github', {
        method: 'POST',
        body: { title, repoUrl },
    });

// 기존 이력서·포트폴리오에 새 PDF 버전 추가
export const addPdfVersion = (documentId, file) => {
    const formData = new FormData();
    formData.append('file', file);

    return request(`/api/v1/documents/${documentId}/versions`, {
        method: 'POST',
        body: formData,
    });
};

// 선택한 공고에 제출된 지원자 목록 조회
export const getPostingApplications = (postingId1) =>
    request(`/api/a1/postings/${postingId1}/applications`);

// 지원서 상세 및 제출 당시 분석 결과와 요건별 근거 조회
export const getApplicationDetail = (applicationId) =>
    request(`/api/a1/applications/${applicationId}`);

// 기업 담당자의 지원서 검토 상태 변경
export const setApplicationStatus = (applicationId, status) =>
    request(`/api/a1/applications/${applicationId}/status`, {
        method: 'POST',
        body: { status },
    });
    
// 매칭 결과로 공고에 지원
export const submitApplication = (postingId, analysisId) =>
    request(`/api/a1/postings/${postingId}/applications`, {
        method: 'POST',
        body: { analysisId },
    });

// 로그인한 지원자 본인의 지원 내역 조회
export const getMyApplications = () => request('/api/a1/my/applications');

// 샘플 데이터 API
const wait = (value, ms = 150) =>
    new Promise(resolve => setTimeout(() => resolve(structuredClone(value)), ms));

export const getPosting = (id) =>
    wait(db.postings.find(posting => posting.postingId === id));

export const getPostings = () => wait(db.postings);

export const getRequirements = (postingId) =>
    wait(db.requirements.filter(requirement => requirement.postingId === postingId));

export const getAnalysis = (id) =>
    wait(db.analyses.find(analysis => analysis.analysisId === id));

export const latestAnalysis = (postingId) =>
    wait([...db.analyses].reverse().find(
        analysis => analysis.postingId === postingId && analysis.status === 'DONE',
    ));

export const getRecommendation = () =>
    wait(db.analyses
        .filter(analysis => analysis.recommendationId === 3)
        .sort((a, b) => (b.matchRate ?? -1) - (a.matchRate ?? -1))
        .map(analysis => ({
            ...analysis,
            posting: db.postings.find(posting => posting.postingId === analysis.postingId),
        })));

export const getAnswers = () => wait(db.answers);
export const getSuggestions = () => wait(db.suggestions);

export const setSuggestion = (id, status) => {
    const suggestion = db.suggestions.find(item => item.suggestionId === id);
    if (suggestion) {
        suggestion.status = status;
    }
    return wait(suggestion);
};

export const setAllSuggestions = (answerId, status) => {
    db.suggestions
        .filter(item => item.answerId === answerId && item.reasonType !== 'MISSING')
        .forEach(item => {
            item.status = status;
        });
    return wait(true);
};

// 쿼리 문자열 만들기 — 빈 값은 뺀다
const query = (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
            q.append(k, v);
        }
    });
    const s = q.toString();
    return s ? `?${s}` : '';
};

/**
 * 관리자: 기업 가입 신청 목록 (관리자 토큰 필요)
 * { status: PENDING(기본)|APPROVED|REJECTED|ALL, keyword, page, size }
 * → { content: [{ companyId, name, businessRegNo, industry, applicant, approvalStatus, createdAt, reviewNote, reviewedAt }], page, size, totalElements, totalPages }
 */
export const getCompanies = (params) => request(`/api/v1/admin/companies${query(params)}`);

/** 관리자: 기업 승인 · 반려 — 반려는 사유 필수 → { companyId, approvalStatus, reviewNote, reviewedAt } */
export const reviewCompany = (companyId, approvalStatus, reviewNote) =>
    request(`/api/v1/admin/companies/${companyId}/approval`, {
        method: 'PATCH',
        body: { approvalStatus, reviewNote: reviewNote || null },
    });

/**
 * 관리자: 사업자등록증 원본 (관리자 토큰 필요) → Blob (PDF · JPG · PNG)
 * 실패하면 ApiError (404: 회사 없음 · 파일 없음)
 */
export const getCompanyRegCert = (companyId) =>
    request(`/api/v1/admin/companies/${companyId}/reg-cert`, { responseType: 'blob' });

/**
 * 관리자: 신고 목록 (관리자 토큰 필요)
 * { status: RECEIVED|IN_PROGRESS|DONE, targetType: POSTING|ANALYSIS, page, size } — 없으면 전체, 최신순
 */
export const getReports = (params) => request(`/api/v1/admin/reports${query(params)}`);

/**
 * 관리자: 신고 처리 — { status: IN_PROGRESS|DONE, handleNote(DONE이면 필수), hideTarget(공고 신고만) }
 * → { reportId, status, handleNote, handledAt, targetHidden }
 */
export const handleReport = (reportId, { status, handleNote, hideTarget }) =>
    request(`/api/v1/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: { status, handleNote: handleNote || null, hideTarget: Boolean(hideTarget) },
    });

/**
 * 관리자: 이탈 위험 회원 목록 — { date(yyyy-MM-dd, 없으면 가장 최근 채점일), limit(기본 50) }
 * → { scoredOn, users: [{ userId, name, score(0~1, 순서용), riskRank(0~1, 1이 가장 위험), reasons[], pushedAt, held(일부러 안 보냄) }] }
 */
export const getChurnRisks = (params) => request(`/api/v1/admin/churn/risks${query(params)}`);

/** 관리자: 이탈 채점 지금 실행 → { scoredOn, modelVersion, scored, risky, pushed, alreadyPushed, held, noToken, sent } */
export const runChurnScore = () => request('/api/v1/admin/churn/score', { method: 'POST' });

/** 관리자: 이탈 모델 목록 (새것부터) → [{ version, status: PENDING|ACTIVE|RETIRED|REJECTED|SUPERSEDED, ownShare(0~1), metrics: { auc, now_auc, why }|null, createdAt, decidedAt }] */
export const getChurnModels = () => request('/api/v1/admin/churn/models');

/** 관리자: 이탈 모델 쓰기(승인 · 되돌리기) 'activate' 또는 쓰지 않기 'reject' → 바뀐 목록 */
export const decideChurnModel = (version, action) => request(`/api/v1/admin/churn/models/${version}/${action}`, { method: 'POST' });

/** 관리자: 대시보드 전체 지원 수 → { total } */
export const getApplicationSummary = () => request('/api/v1/admin/applications/summary');

/** 관리자: 푸시 화면 안내 → { usersWithToken } */
export const getPushSummary = () => request('/api/v1/admin/push/summary');

/**
 * 관리자: 푸시 보내기 — { target: ALL|CHURN_RISK|USERS, userIds[], emails[], title(50자), body(200자) }
 * → { targetUsers, pushedUsers, noToken, sent, removedTokens, unknownEmails[] }
 */
export const sendAdminPush = (payload) =>
    request('/api/v1/admin/push/send', { method: 'POST', body: payload });

/**
 * 신고 접수 (로그인한 회원) — { targetType: POSTING|ANALYSIS, targetId, reason(100자), memo(1000자, 선택) }
 * → { reportId, status, createdAt }. 오류: 404 대상 없음 · 403 남의 분석 결과 · 409 처리 전 신고가 이미 있음
 */
export const createReport = ({ targetType, targetId, reason, memo }) =>
    request('/api/v1/reports', {
        method: 'POST',
        body: { targetType, targetId, reason, memo: memo || null },
    });

// 화면 표시용 라벨
export const KIND = {
    REQUIRED: '필수',
    PREFERRED: '우대',
    DUTY: '담당 업무',
    TALENT: '인재상',
};

export const VERDICT = {
    CONFIRMED: ['충족', 'b-green'],
    NEEDS_IMPROVEMENT: ['보완 필요', 'b-yellow'],
    NOT_FOUND: ['누락', 'b-red'],
};

export const kindClass = (kind) =>
    (kind === 'REQUIRED' ? 'b-blue' : kind === 'TALENT' ? 'b-purple' : 'b-gray');

// 매칭률 색 단계 — 모든 화면이 이 기준을 함께 쓴다 (색은 styles.css의 --rate-*)
// 100 금색 · 80~99 초록 · 60~79 파랑 · 40~59 주황 · 40 미만 빨강
const rateLevel = (rate) => {
    const value = Math.round(Number(rate));
    return value >= 100 ? 'top' : value >= 80 ? 'good' : value >= 60 ? 'fair' : value >= 40 ? 'weak' : 'low';
};

export const rateClass = (rate) => (rate == null ? 'muted' : `rate-${rateLevel(rate)}`);

export const rateColor = (rate) => (rate == null ? 'var(--ink-3)' : `var(--rate-${rateLevel(rate)})`);

export const reqOf = (id) =>
    db.requirements.find(requirement => requirement.requirementId === id);

export const postingOf = (id) =>
    db.postings.find(posting => posting.postingId === id);