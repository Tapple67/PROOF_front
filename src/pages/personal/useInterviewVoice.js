import { useCallback, useEffect, useRef, useState } from 'react';
import { getQuestionSpeech } from '../../api/interviewApi';

const MAX_SECONDS = 180;
// 목소리만 담으므로 낮은 음질로도 충분하다. 3분이면 1MB가 안 된다.
const AUDIO_BITS = 32000;
// Chrome · Edge · Firefox는 webm, Safari는 mp4로 녹음한다.
const AUDIO_TYPES = ['audio/webm', 'audio/mp4'];

/** 질문을 음성으로 듣는다. 한 번 받은 음성은 다시 들을 때 또 받지 않는다. */
export function useQuestionSpeech(interviewId, turnId, autoPlay) {
    const [status, setStatus] = useState('idle'); // idle · loading · playing
    const [error, setError] = useState('');
    const speech = useRef(null); // 받아 온 음성 (Promise)
    const player = useRef(null);
    const run = useRef(0); // 멈춘 뒤에 늦게 끝난 재생 요청을 무시한다

    const stop = useCallback(() => {
        run.current += 1;
        player.current?.pause();
        player.current = null;
        setStatus('idle');
    }, []);

    const play = useCallback(async () => {
        run.current += 1;
        const id = run.current;
        setStatus('loading');
        setError('');

        let url;
        try {
            speech.current ??= getQuestionSpeech(interviewId, turnId);
            const blob = await speech.current;
            if (id !== run.current) return;

            url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            player.current = audio;
            const ended = new Promise(resolve => {
                audio.onended = resolve;
                audio.onpause = resolve;
                audio.onerror = resolve;
            });
            await audio.play();
            if (id === run.current) setStatus('playing');
            await ended;
        } catch (failure) {
            // 새로고침 직후처럼 브라우저가 자동 재생을 막은 때는 오류가 아니다. 버튼을 누르면 들을 수 있다.
            if (failure.name !== 'NotAllowedError') {
                speech.current = null;
                if (id === run.current) setError('질문을 읽어 주지 못했어요. 글로 보고 답해 주세요.');
            }
        } finally {
            if (url) URL.revokeObjectURL(url);
            if (id === run.current) setStatus('idle');
        }
    }, [interviewId, turnId]);

    useEffect(() => {
        if (autoPlay) play();
        return stop;
    }, [autoPlay, play, stop]);

    return { status, error, play, stop };
}

function micError(failure) {
    if (failure.name === 'NotAllowedError') return '마이크 사용이 막혀 있어요. 브라우저 설정에서 마이크를 허용해 주세요.';
    if (failure.name === 'NotFoundError') return '마이크를 찾지 못했어요. 연결을 확인하거나 글로 답해 주세요.';
    return '녹음을 시작하지 못했어요. 글로 답해 주세요.';
}

/** 마이크로 녹음한다. 끝나면 onRecorded(녹음 파일)를 부르고, 화면을 나가면 버린다. */
export function useRecorder(onRecorded) {
    const [status, setStatus] = useState('idle'); // idle · starting · recording
    const [seconds, setSeconds] = useState(0);
    const [error, setError] = useState('');
    const recorder = useRef(null);
    const active = useRef(false); // 화면이 열려 있는지

    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
            if (recorder.current?.state === 'recording') recorder.current.stop();
        };
    }, []);

    async function start() {
        setError('');
        // http 주소로 접속하면(localhost 제외) 브라우저가 마이크 기능을 아예 주지 않는다.
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
            setError('이 브라우저에서는 마이크를 쓸 수 없어요. 글로 답해 주세요.');
            return;
        }

        setStatus('starting');
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const release = () => stream.getTracks().forEach(track => track.stop());
            if (!active.current) {
                release();
                return;
            }

            const parts = [];
            const current = new MediaRecorder(stream, {
                mimeType: AUDIO_TYPES.find(type => MediaRecorder.isTypeSupported(type)),
                audioBitsPerSecond: AUDIO_BITS,
            });
            const startedAt = Date.now();
            const timer = setInterval(() => {
                const passed = Math.floor((Date.now() - startedAt) / 1000);
                setSeconds(passed);
                if (passed >= MAX_SECONDS && current.state === 'recording') current.stop();
            }, 250);

            current.ondataavailable = event => parts.push(event.data);
            current.onstop = () => {
                clearInterval(timer);
                release();
                if (!active.current) return;
                setStatus('idle');
                onRecorded(new Blob(parts, { type: current.mimeType }));
            };
            recorder.current = current;
            setSeconds(0);
            current.start();
            setStatus('recording');
        } catch (failure) {
            stream?.getTracks().forEach(track => track.stop());
            setStatus('idle');
            setError(micError(failure));
        }
    }

    const stop = () => {
        if (recorder.current?.state === 'recording') recorder.current.stop();
    };

    return { status, seconds, error, start, stop };
}
