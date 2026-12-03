/**
 * 백엔드 호출 도우미. 서버 응답 { success, data, error }를 풀어서
 * 성공이면 data를 돌려주고, 실패면 ApiError를 던진다.
 */
export class ApiError extends Error {
    constructor(status, error) {
        super(error?.message || '요청을 처리하지 못했어요.');
        this.status = status;              // HTTP 상태 (예: 409)
        this.code = error?.code;           // 오류 코드 (예: EMAIL_DUPLICATED)
        this.details = error?.details || []; // [{ field, reason }]
    }
}

// ---------------------------------------------------------------- Access Token 보관
// 메모리 + sessionStorage (새로고침해도 유지, 탭을 닫으면 사라짐)
const TOKEN_KEY = 'proof.accessToken';
let accessToken = sessionStorage.getItem(TOKEN_KEY);

export const getAccessToken = () => accessToken;
export const setAccessToken = (token) => {
    accessToken = token;
    sessionStorage.setItem(TOKEN_KEY, token);
};
export const clearAccessToken = () => {
    accessToken = null;
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
};

// ---------------------------------------------------------------- 로그인한 회원 정보
// 로그인 응답의 user { userId, name, role, companyId, company }. 토큰과 같이 지워진다
const USER_KEY = 'proof.loginUser';
export const getLoginUser = () => {
    try {
        return JSON.parse(sessionStorage.getItem(USER_KEY));
    } catch {
        return null;
    }
};
export const setLoginUser = (user) => sessionStorage.setItem(USER_KEY, JSON.stringify(user));

export async function request(path, { method = 'GET', body, headers = {} } = {}) {
    const token = getAccessToken();
    // FormData(파일 업로드)는 그대로 보내고 Content-Type을 넣지 않는다 — 브라우저가 multipart boundary를 붙인다
    const isForm = body instanceof FormData;
    const hasJson = body !== undefined && !isForm;
    let res;
    try {
        res = await fetch(path, {
            method,
            headers: {
                ...(hasJson && { 'Content-Type': 'application/json' }),
                ...(token && { Authorization: `Bearer ${token}` }),
                ...headers,
            },
            body: hasJson ? JSON.stringify(body) : body,
        });
    } catch {
        throw new ApiError(0, { code: 'NETWORK_ERROR', message: '서버에 연결할 수 없어요. 백엔드가 켜져 있는지 확인해 주세요.' });
    }
    const json = await res.json().catch(() => null);
    // 토큰을 보냈는데 401(만료 · 위조)이면 토큰을 지우고 로그인 화면으로 (재발급은 아직 없음)
    if (res.status === 401 && token) {
        clearAccessToken();
        if (window.location.pathname !== '/login') {
            window.location.assign('/login');
        }
    }
    if (!res.ok || !json?.success) {
        throw new ApiError(res.status, json?.error);
    }
    return json.data;
}
