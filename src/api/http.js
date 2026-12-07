export class ApiError extends Error {
    constructor(status, error) {
        super(error?.message || '요청을 처리하지 못했어요.');
        this.status = status;
        this.code = error?.code;
        this.details = error?.details || [];
    }
}

const TOKEN_KEY = 'proof.accessToken';
const USER_KEY = 'proof.loginUser';
// 로그인한 적이 있다는 표시 — 새 탭 · 새로고침에서 Access Token이 없을 때 Refresh Token 쿠키로 복원을 시도할지 정한다
const SESSION_KEY = 'proof.session';
// 화면 역할 (components/ui.jsx의 getRole · setRole과 같은 키)
export const ROLE_KEY = 'proof.role';

const REFRESH_PATH = '/api/v1/auth/refresh';

let accessToken = sessionStorage.getItem(TOKEN_KEY);

export const getAccessToken = () => accessToken;

export const setAccessToken = (token) => {
    accessToken = token;
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(SESSION_KEY, '1');
};

export const clearAccessToken = () => {
    accessToken = null;
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    localStorage.removeItem(SESSION_KEY);
};

export const hasSession = () => localStorage.getItem(SESSION_KEY) === '1';

export const getLoginUser = () => {
    try {
        return JSON.parse(sessionStorage.getItem(USER_KEY));
    } catch {
        return null;
    }
};

export const setLoginUser = (user) => {
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
};

// 로그인이 끝났다(재발급 실패 · 위조 토큰): 토큰 · 회원 정보 · 역할을 지우고 로그인 화면으로
const sessionExpired = () => {
    clearAccessToken();
    localStorage.removeItem(ROLE_KEY);
    if (window.location.pathname !== '/login') {
        window.location.assign('/login');
    }
};

// ---------------------------------------------------------------- 토큰 재발급
// Refresh Token은 HttpOnly 쿠키라 JS가 읽지 못하고, 같은 출처 요청에 브라우저가 붙여 보낸다.
// 재발급할 때마다 쿠키가 새것으로 바뀌고 이전 것은 폐기되므로, 동시에 여러 번 부르면 안 된다 → 진행 중 Promise 공유
let refreshing = null;

export function refreshAccessToken() {
    if (!refreshing) {
        refreshing = (async () => {
            let res;
            try {
                res = await fetch(REFRESH_PATH, { method: 'POST', credentials: 'same-origin' });
            } catch {
                throw new ApiError(0, { code: 'NETWORK_ERROR', message: '서버에 연결할 수 없어요.' });
            }
            const json = await res.json().catch(() => null);
            if (!res.ok || !json?.success) {
                throw new ApiError(res.status, json?.error);
            }
            setAccessToken(json.data.accessToken);
            return json.data.accessToken;
        })().finally(() => {
            refreshing = null;
        });
    }
    return refreshing;
}

// ---------------------------------------------------------------- 공통 요청
export async function request(
    path,
    { method = 'GET', body, headers = {}, responseType = 'json', retried = false } = {},
) {
    const token = getAccessToken();
    const isForm = body instanceof FormData;
    const hasJson = body !== undefined && !isForm;
    let res;

    try {
        res = await fetch(path, {
            method,
            credentials: 'same-origin', // Vite 프록시로 같은 출처 — Refresh Token 쿠키가 함께 간다
            headers: {
                ...(hasJson && { 'Content-Type': 'application/json' }),
                ...(token && { Authorization: `Bearer ${token}` }),
                ...headers,
            },
            body: hasJson ? JSON.stringify(body) : body,
        });
    } catch {
        throw new ApiError(0, {
            code: 'NETWORK_ERROR',
            message: '서버에 연결할 수 없어요. 백엔드가 켜져 있는지 확인해 주세요.',
        });
    }

    // 본문 없는 성공 (예: 로그아웃 204)
    if (res.status === 204) {
        return null;
    }

    // 원본 조회에 성공하면 응답을 파일 데이터로 읽는다.
    if (res.ok && responseType === 'blob') {
        return res.blob();
    }

    const json = await res.json().catch(() => null);

    if (res.status === 401 && token) {
        // Access Token 만료 → 한 번만 재발급하고 원래 요청을 다시 보낸다
        if (json?.error?.code === 'TOKEN_EXPIRED' && !retried) {
            try {
                await refreshAccessToken();
            } catch (err) {
                sessionExpired();
                throw err;
            }
            return request(path, { method, body, headers, responseType, retried: true });
        }
        // 위조 · 재발급 후에도 401 → 로그인 화면으로
        sessionExpired();
    }

    if (!res.ok || !json?.success) {
        throw new ApiError(res.status, json?.error);
    }

    return json.data;
}
