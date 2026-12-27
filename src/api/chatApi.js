import { request } from './http';

// 이용 안내 챗봇 — Spring이 로그인 정보로 회원 종류(PERSONAL/COMPANY)를 채워 Python에 넘긴다
export const sendChat = ({ message, history, page }) =>
    request('/api/v1/chat', { method: 'POST', body: { message, history, page } });

// 챗봇이 물어본 작업을 사용자가 확인했을 때 실행한다 (관심 공고 저장 · 삭제)
export const runChatAction = ({ action, targetId }) =>
    request('/api/v1/chat/actions', { method: 'POST', body: { action, targetId } });
