import * as db from './data';
import { request, setAccessToken, setLoginUser } from './http';

// 회원 API
export const signUp = (form) =>
    request('/api/v1/auth/signup', { method: 'POST', body: form });

export const signUpCompany = (form) => {
    const fd = new FormData();

    Object.entries(form).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            fd.append(key, value);
        }
    });

    return request('/api/v1/auth/signup/company', { method: 'POST', body: fd });
};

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

export const getSpace = () => wait(db.spaceNodes);

export const updateNode = (nodeId, content) => {
    const node = db.spaceNodes.find(item => item.nodeId === nodeId);
    if (node) {
        node.content = content;
        node.isEdited = true;
    }
    return wait(node);
};

export const addNode = (parentId, title, content) => {
    const parent = db.spaceNodes.find(node => node.nodeId === parentId);
    const node = {
        nodeId: Math.max(...db.spaceNodes.map(item => item.nodeId)) + 1,
        parentId,
        nodeType: parent.nodeType === 'CATEGORY' ? 'ITEM' : 'FIELD',
        category: parent.category,
        fieldType: 'CUSTOM',
        title,
        content,
        isEdited: true,
    };
    db.spaceNodes.push(node);
    return wait(node);
};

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

export const getApplications = () => wait(db.applications);

export const submitApplication = () => {
    const application = db.applications.find(item => item.applicationId === 55);
    application.status = 'SUBMITTED';
    return wait(application);
};

export const setApplicationStatus = (id, status) => {
    const application = db.applications.find(item => item.applicationId === id);
    if (application) {
        application.status = status;
    }
    return wait(application);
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
 * 관리자: 신고 목록 (관리자 토큰 필요)
 * { status: RECEIVED|IN_PROGRESS|DONE, targetType: POSTING|ANALYSIS, page, size } — 없으면 전체, 최신순
 */
export const getReports = (params) => request(`/api/v1/admin/reports${query(params)}`);

export const handleReport = (id) => {
    const report = db.reports.find(item => item.reportId === id);
    if (report) {
        report.status = 'DONE';
    }
    return wait(report);
};

export const getQueue = () => wait(db.queue);

export const retryAnalysis = (id) => {
    const job = db.queue.find(item => item.analysisId === id);
    if (job) {
        job.status = 'QUEUED';
        job.attempt = 0;
        job.error = '';
        job.step = 'QUEUE';
    }
    return wait(job);
};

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

export const rateClass = (rate) =>
    (rate == null ? 'muted' : rate >= 75 ? 'ok' : rate >= 65 ? 'hi' : 'mid-c');

export const reqOf = (id) =>
    db.requirements.find(requirement => requirement.requirementId === id);

export const postingOf = (id) =>
    db.postings.find(posting => posting.postingId === id);