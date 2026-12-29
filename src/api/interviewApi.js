import { getAccessToken, request } from './http';

const BASE = '/api/v1/mock-interviews';
const RETRY_MS = 2000;
// 서버는 20초마다 신호를 보낸다. 이 시간 동안 아무것도 오지 않으면 끊긴 연결로 본다.
const IDLE_MS = 45000;

// 더 바뀌지 않는 면접 상태
const ENDED = ['COMPLETED', 'CANCELED', 'FAILED'];

// 내 모의 면접 목록 (최근 것부터)
export const getInterviews = () => request(BASE);

// 지원 내역 하나로 면접을 시작한다. 진행 중인 면접이 있으면 그 면접을 돌려준다.
export const createInterview = (applicationId, questionCount) =>
    request(BASE, { method: 'POST', body: { applicationId, questionCount } });

export const getInterview = interviewId => request(`${BASE}/${interviewId}`);

// 빈 답변은 '모르겠어요'로 처리된다.
export const submitAnswer = (interviewId, turnId, answer) =>
    request(`${BASE}/${interviewId}/turns/${turnId}/answer`, { method: 'POST', body: { answer } });

// 지금 질문을 읽은 음성 파일(WAV)
export const getQuestionSpeech = (interviewId, turnId) =>
    request(`${BASE}/${interviewId}/turns/${turnId}/speech`, { responseType: 'blob' });

// 녹음한 답변을 글로 바꾼다. 제출은 submitAnswer로 따로 한다. 말소리가 없으면 빈 글이 온다.
export const transcribeAnswer = async (interviewId, turnId, audio) => {
    const body = new FormData();
    body.append('audio', audio, 'answer');
    const { text } = await request(`${BASE}/${interviewId}/turns/${turnId}/transcription`, { method: 'POST', body });
    return text;
};

// 남은 질문을 건너뛰고 지금까지 답한 내용으로 결과를 만든다.
export const finishInterview = interviewId => request(`${BASE}/${interviewId}/finish`, { method: 'POST' });

export const getInterviewResult = interviewId => request(`${BASE}/${interviewId}/result`);

// 끝난 면접 기록을 문답 · 점수 · 피드백과 함께 지운다.
export const deleteInterview = interviewId => request(`${BASE}/${interviewId}`, { method: 'DELETE' });

const wait = (ms, signal) => new Promise(resolve => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
});

// SSE 연결 하나를 끝까지 읽는다. EventSource는 Authorization 헤더를 보낼 수 없어 fetch로 읽는다.
async function readEvents(interviewId, onState, signal) {
    const res = await fetch(`${BASE}/${interviewId}/events`, {
        headers: { Accept: 'text/event-stream', Authorization: `Bearer ${getAccessToken()}` },
        signal,
    });
    if (!res.ok || !res.body) return;

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
        // 중간 프록시가 끊긴 연결을 알려 주지 않을 수 있어 직접 끊는다.
        const idle = setTimeout(() => reader.cancel(), IDLE_MS);
        const { value, done } = await reader.read().finally(() => clearTimeout(idle));
        if (done) return;
        buffer += value.replaceAll('\r', '');

        // 이벤트는 빈 줄로 나뉜다. 마지막 조각은 아직 다 오지 않았을 수 있어 남겨 둔다.
        const events = buffer.split('\n\n');
        buffer = events.pop();
        for (const event of events) {
            const data = event.split('\n')
                .filter(line => line.startsWith('data:'))
                .map(line => line.slice(5))
                .join('\n');
            if (data) onState(JSON.parse(data));
        }
    }
}

/**
 * 면접 상태를 계속 받는다. 연결이 끊기면 다시 연결하고, 면접이 끝나면 멈춘다.
 * 연결할 때마다 request로 먼저 조회해서, 만료된 토큰을 새로 받고 그 사이 바뀐 상태도 가져온다.
 *
 * @returns 그만 받을 때 부르는 함수
 */
export function watchInterview(interviewId, { onState, onError, onConnection }) {
    const controller = new AbortController();
    const { signal } = controller;

    (async () => {
        let ended = false;
        const receive = state => {
            if (signal.aborted) return;
            ended = ENDED.includes(state.status);
            onState(state);
        };

        while (!signal.aborted && !ended) {
            try {
                receive(await getInterview(interviewId));
                if (signal.aborted) return;
                onConnection(true);
                if (!ended) await readEvents(interviewId, receive, signal);
            } catch (failure) {
                if (signal.aborted) return;
                // 볼 수 없는 면접이면 다시 연결해도 소용없다. 그 밖의 오류는 잠시 뒤 다시 시도한다.
                if (failure.status >= 400 && failure.status < 500) {
                    onError(failure);
                    return;
                }
                onConnection(false);
            }
            if (!ended) await wait(RETRY_MS, signal);
        }
    })();

    return () => controller.abort();
}
