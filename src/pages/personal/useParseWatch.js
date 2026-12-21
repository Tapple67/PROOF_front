import { useEffect, useRef } from 'react';

// 추출 대기 중인 자료가 있으면 3초마다 다시 불러오고, 3분 동안 변화가 없으면 멈춘다.
// pendingIds는 대기 중인 버전 ID를 이은 글자다. 새 자료를 올려 값이 바뀌면 처음부터 다시 센다.
const CHECK_INTERVAL = 3000;
const MAX_CHECKS = 60;

export function useParseWatch(pendingIds, reload) {
    const latest = useRef(reload);

    useEffect(() => { latest.current = reload; });

    useEffect(() => {
        if (!pendingIds) return;
        let checks = 0;
        const timer = setInterval(() => {
            checks += 1;
            if (checks >= MAX_CHECKS) clearInterval(timer);
            latest.current();
        }, CHECK_INTERVAL);
        return () => clearInterval(timer);
    }, [pendingIds]);
}
