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

export async function request(
    path,
    { method = 'GET', body, headers = {}, responseType = 'json' } = {},
) {
    const token = getAccessToken();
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
        throw new ApiError(0, {
            code: 'NETWORK_ERROR',
            message: '서버에 연결할 수 없어요. 백엔드가 켜져 있는지 확인해 주세요.',
        });
    }

    if (res.status === 401 && token) {
        clearAccessToken();
        if (window.location.pathname !== '/login') {
            window.location.assign('/login');
        }
    }

    // 원본 조회에 성공하면 응답을 파일 데이터로 읽는다.
    if (res.ok && responseType === 'blob') {
        return res.blob();
    }

    const json = await res.json().catch(() => null);

    if (!res.ok || !json?.success) {
        throw new ApiError(res.status, json?.error);
    }

    return json.data;
}