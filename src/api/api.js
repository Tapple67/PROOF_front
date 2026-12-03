/**
 * API 호출 계층. 지금은 목 데이터를 돌려주고, 함수 이름 옆 주석은 API 명세서 ID입니다.
 * 백엔드가 준비되면 각 함수 안을 fetch(`/api/v1/...`)로 바꾸면 화면 코드는 그대로 씁니다.
 */
import * as db from './data';
import { request, setAccessToken, setLoginUser } from './http';

// ---------------------------------------------------------------- 실제 백엔드 연결
/** 개인 회원가입 — { email, password, name } → { userId, email, name, role } */
export const signUp = (form) => request('/api/v1/auth/signup', { method: 'POST', body: form });

/**
 * 기업 회원가입 (사업자등록증 업로드) — multipart/form-data
 * { email, password, name, companyName, businessRegNo, industry?, regCertFile }
 * → { userId, email, name, companyId, companyName, approvalStatus: 'PENDING' }
 */
export const signUpCompany = (form) => {
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
            fd.append(k, v);
        }
    });
    return request('/api/v1/auth/signup/company', { method: 'POST', body: fd });
};

/**
 * 로그인 — { email, password } → { accessToken, expiresIn, user: { userId, name, role, companyId, company } }
 * 받은 Access Token을 저장해서 이후 요청에 Authorization: Bearer로 붙인다.
 */
export const login = async ({ email, password }) => {
    const data = await request('/api/v1/auth/login', { method: 'POST', body: { email, password } });
    setAccessToken(data.accessToken);
    setLoginUser(data.user);
    return data;
};

/** 내 정보 조회 (토큰 필요) — { userId, email, name, role, companyRole, company } */
export const getMe = () => request('/api/v1/users/me');

// ---------------------------------------------------------------- 목 데이터 (백엔드 준비 전)
const wait = (v, ms = 150) => new Promise(r => setTimeout(() => r(structuredClone(v)), ms));
export const getPosting = (id) => wait(db.postings.find(p => p.postingId === id)); // POST-02
export const getPostings = () => wait(db.postings); // POST-01
export const getRequirements = (postingId) => wait(db.requirements.filter(r => r.postingId === postingId));
export const getAnalysis = (id) => wait(db.analyses.find(a => a.analysisId === id)); // ANL-03·04
export const latestAnalysis = (postingId) => // ANL-06 첫 항목
 wait([...db.analyses].reverse().find(a => a.postingId === postingId && a.status === 'DONE'));
export const getRecommendation = () => // REC-03
 wait(db.analyses.filter(a => a.recommendationId === 3)
    .sort((a, b) => (b.matchRate ?? -1) - (a.matchRate ?? -1))
    .map(a => ({ ...a, posting: db.postings.find(p => p.postingId === a.postingId) })));
export const getDocuments = () => wait(db.documents); // DOC-01
export const getSpace = () => wait(db.spaceNodes); // SPACE-03
export const updateNode = (nodeId, content) => {
    const n = db.spaceNodes.find(x => x.nodeId === nodeId);
    if (n) {
        n.content = content;
        n.isEdited = true;
    }
    return wait(n);
};
export const addNode = (parentId, title, content) => {
    const p = db.spaceNodes.find(x => x.nodeId === parentId);
    const n = { nodeId: Math.max(...db.spaceNodes.map(x => x.nodeId)) + 1, parentId, nodeType: p.nodeType === 'CATEGORY' ? 'ITEM' : 'FIELD',
        category: p.category, fieldType: 'CUSTOM', title, content, isEdited: true };
    db.spaceNodes.push(n);
    return wait(n);
};
export const getAnswers = () => wait(db.answers); // CL-03
export const getSuggestions = () => wait(db.suggestions); // CL-06
export const setSuggestion = (id, status) => {
    const s = db.suggestions.find(x => x.suggestionId === id);
    if (s)
        s.status = status;
    return wait(s);
};
export const setAllSuggestions = (answerId, status) => {
    db.suggestions.filter(s => s.answerId === answerId && s.reasonType !== 'MISSING').forEach(s => (s.status = status));
    return wait(true);
};
export const getApplications = () => wait(db.applications); // APP-03 · CO-09 · ADM-13
export const submitApplication = () => {
    const a = db.applications.find(x => x.applicationId === 55);
    a.status = 'SUBMITTED';
    return wait(a);
};
export const setApplicationStatus = (id, status) => {
    const a = db.applications.find(x => x.applicationId === id);
    if (a)
        a.status = status;
    return wait(a);
};
export const getCompanies = () => wait(db.companies); // ADM-03
export const setApproval = (id, s) => {
    const c = db.companies.find(x => x.companyId === id);
    if (c)
        c.approvalStatus = s;
    return wait(c);
};
export const getReports = () => wait(db.reports); // ADM-06
export const handleReport = (id) => { const r = db.reports.find(x => x.reportId === id); if (r)
    r.status = 'DONE'; return wait(r); }; // ADM-07
export const getQueue = () => wait(db.queue); // ADM-14
export const retryAnalysis = (id) => {
    const q = db.queue.find(x => x.analysisId === id);
    if (q) {
        q.status = 'QUEUED';
        q.attempt = 0;
        q.error = '';
        q.step = 'QUEUE';
    }
    return wait(q);
};
// ---------------------------------------------------------------- 표시용 라벨
export const KIND = { REQUIRED: '필수', PREFERRED: '우대', DUTY: '담당 업무', TALENT: '인재상' };
export const VERDICT = {
    CONFIRMED: ['충족', 'b-green'], NEEDS_IMPROVEMENT: ['보완 필요', 'b-yellow'], NOT_FOUND: ['누락', 'b-red'],
};
export const kindClass = (k) => (k === 'REQUIRED' ? 'b-blue' : k === 'TALENT' ? 'b-purple' : 'b-gray');
export const rateClass = (r) => (r == null ? 'muted' : r >= 75 ? 'ok' : r >= 65 ? 'hi' : 'mid-c');
export const reqOf = (id) => db.requirements.find(r => r.requirementId === id);
export const postingOf = (id) => db.postings.find(p => p.postingId === id);
