import { request } from './http';

// 이용 안내 챗봇 — Spring이 로그인 정보로 회원 종류(PERSONAL/COMPANY)를 채워 Python에 넘긴다
export const sendChat = ({ message, history, page }) =>
    request('/api/v1/chat', { method: 'POST', body: { message, history, page } });
