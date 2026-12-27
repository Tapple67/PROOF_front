import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { runChatAction, sendChat } from '../../api/chatApi';
import { getLoginUser } from '../../api/http';
import raccoonFace from '../../assets/raccoon_face.svg';
import raccoonFull from '../../assets/raccoon_full.svg';
import './chatbot.css';

// 답변의 메뉴 바로가기 → 실제 화면 경로
const MENU_PATH = {
    RECOMMEND: '/p/recommend',
    EXPERIENCE: '/p/space',
    COVER_LETTER: '/p/cover-letter',
    MY_DOCUMENTS: '/p/documents',
    APPLICATIONS: '/p/applications',
    POSTINGS: '/p/postings',
    BOOKMARKS: '/p/bookmarks',
    INTERVIEW: '/p/interviews',
    COMPANY_HOME: '/c',
    POSTING_NEW: '/c/postings/new',
    APPLICANTS: '/c/applicants',
};

// 지금 보는 화면 → 챗봇에 알려 줄 화면 이름 (App.jsx 라우트 기준)
const PAGE_NAME = [
    [/^\/p\/?$/, '홈'],
    [/^\/p\/documents/, '내 자료'],
    [/^\/p\/space/, '경험 공간'],
    [/^\/p\/recommend\/progress/, '공고 추천 - 추천 진행 중'],
    [/^\/p\/recommend\/result/, '공고 추천 - 추천 결과'],
    [/^\/p\/recommend/, '공고 추천 - 자료 고르기'],
    [/^\/p\/postings\/[^/]+/, '공고 상세'],
    [/^\/p\/postings/, '공고 목록'],
    [/^\/p\/bookmarks/, '관심 공고'],
    [/^\/p\/cover-letter/, '자소서 첨삭'],
    [/^\/p\/applications/, '지원 내역'],
    [/^\/p\/interviews/, '모의 면접'],
    [/^\/c\/?$/, '채용 홈'],
    [/^\/c\/postings\/new/, '공고 등록'],
    [/^\/c\/applicants/, '지원자'],
];

// 기업 화면은 고른 공고 번호가 주소 뒤(?postingId=)에 있어 그것만 붙인다
function pageLabel({ pathname, search }) {
    const found = PAGE_NAME.find(([pattern]) => pattern.test(pathname));
    const posting = pathname.startsWith('/c/') ? search.match(/[?&](postingId=\d+)/) : null;
    const path = posting ? `${pathname}?${posting[1]}` : pathname;
    return found ? `${found[1]} 화면 (${path})` : path;
}

const TEXT = {
    PERSONAL: {
        eyebrow: 'PROOF HELP',
        sub: '공고 찾기와 이용 방법을 도와드려요',
        greeting: name => `안녕하세요, ${name}님! 공고를 찾거나 지원 내역·관심 공고·면접 기록을 보여 드려요. 사용법도 물어보세요.`,
        teaser: '"마감 임박 공고 알려 줘"라고 말해 보세요!',
        suggestions: ['백엔드 신입 공고 찾아 줘', '마감 임박 공고 알려 줘', '면접 연습하고 싶어', '자소서 첨삭은 어떻게 해요?'],
        foot: 'PROOF 이용 안내와 공고 찾기·관심 공고 관리를 도와드려요',
    },
    COMPANY: {
        eyebrow: 'PROOF HELP · 기업',
        sub: '공고 등록과 지원자 확인을 도와드려요',
        greeting: name => `안녕하세요, ${name}님! 우리 회사 공고와 지원자를 보여 드려요. 사용법도 물어보세요.`,
        teaser: '"새 지원자 있어?"라고 말해 보세요!',
        suggestions: ['우리 회사 공고 보여 줘', '새 지원자 있어?', '공고는 어떻게 등록해요?', '매칭률은 어떻게 계산돼요?'],
        foot: 'PROOF 이용 안내와 우리 회사 공고·지원자 조회를 도와드려요',
    },
};

const MAX_HISTORY = 10;
const TEASER_DELAY = 2500;
const TEASER_SHOW = 8000; // 말풍선이 화면을 오래 가리지 않게 잠시 뒤 스스로 닫는다
const TEASER_SEEN_KEY = 'proof.chatbot.teaserSeen';
const SLOW_AFTER = 8000; // 이 시간이 지나도 답이 없으면 안내 문구를 바꾼다

// 대화창 위치·크기 (헤더를 끌어 옮기고, 왼쪽 위 모서리를 끌어 크기를 바꾼다)
const PANEL_MIN = { w: 320, h: 420 };
const EDGE = 8; // 화면 가장자리와 띄울 최소 간격
const PANEL_KEY = 'proof.chatbot.panel';
const FAB_KEY = 'proof.chatbot.fab'; // 도움말 버튼(+대화창) 위치
const BUDDY_KEY = 'proof.chatbot.buddy'; // 전신 너구리 위치 (도움말 버튼과 따로 움직인다)
const UNDO_MS = 5000;
const CLICK_SLOP = 5; // 이만큼(px) 안 움직이면 끌기가 아니라 클릭으로 본다
const NARROW = 520; // 이 폭 이하(모바일)에서는 화면에 꽉 차게 두고 옮기지 않는다

function loadPanel() {
    try {
        return { x: 0, y: 0, w: null, h: null, ...JSON.parse(localStorage.getItem(PANEL_KEY) || '{}') };
    } catch {
        return { x: 0, y: 0, w: null, h: null };
    }
}

function savePanel(panel) {
    try {
        localStorage.setItem(PANEL_KEY, JSON.stringify(panel));
    } catch {
        // 저장이 막혀 있어도 이번 화면에서는 그대로 쓴다
    }
}

function loadPos(key) {
    try {
        return { x: 0, y: 0, ...JSON.parse(localStorage.getItem(key) || '{}') };
    } catch {
        return { x: 0, y: 0 };
    }
}

function savePos(key, pos) {
    try {
        localStorage.setItem(key, JSON.stringify(pos));
    } catch {
        // 저장이 막혀 있어도 이번 화면에서는 그대로 쓴다
    }
}

const loadFab = () => loadPos(FAB_KEY);
const saveFab = fab => savePos(FAB_KEY, fab);

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), Math.max(min, max));
}

function displayName(role) {
    const user = getLoginUser();
    if (role === 'COMPANY') {
        return user?.company?.name ? `${user.company.name} 담당자` : '담당자';
    }
    return user?.name || '회원';
}

// **굵게** 와 줄바꿈만 처리한다 (답변에 다른 마크다운은 오지 않음)
function renderText(text) {
    return text.split('\n').map((line, i) => (
        <Fragment key={i}>
            {i > 0 && <br />}
            {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
                part.startsWith('**') && part.endsWith('**') && part.length > 4
                    ? <strong key={j}>{part.slice(2, -2)}</strong>
                    : <Fragment key={j}>{part}</Fragment>,
            )}
        </Fragment>
    ));
}

// 공고 카드의 마감일 (예: 2026-12-31T23:59 → ~12.31)
function closeLabel(closeAt) {
    return closeAt ? `~${closeAt.slice(5, 10).replace('-', '.')}` : null;
}

// 카드에 붙는 작업 버튼 이름
const ACTION_LABEL = { BOOKMARK_ADD: '관심 등록', BOOKMARK_DELETE: '관심 해제', POSTING_APPLICANTS: '지원자 보기' };

// 카드를 누르면 열 화면 (kind 는 Spring ChatDto.ItemKind)
const ITEM_PATH = {
    POSTING: id => `/p/postings/${id}`,
    INTERVIEW: id => `/p/interviews/${id}`,
    INTERVIEW_RESULT: id => `/p/interviews/${id}/result`,
    MY_POSTING: id => `/c/applicants?postingId=${id}`,
    MY_DRAFT: id => `/c/postings/new?postingId=${id}`,
    APPLICANT: id => `/c/applications/${id}`,
};

// 챗봇이 대신 조회한 결과 카드. 게시가 끝난 공고는 상세 화면이 없어 누를 수 없다.
// used: 이미 누른 작업의 카드 번호 (한 번 누른 버튼은 다시 누를 수 없다)
function ResultCards({ items, used, busy, onOpen, onAction }) {
    return (
        <ul className="cb-cards">
            {items.map(item => (
                <li key={item.id}>
                    <button type="button" className="cb-card" disabled={!item.open} onClick={() => onOpen(item)}>
                        {item.orgName && <small>{item.orgName}</small>}
                        <b>{item.title}</b>
                        <span className="cb-card-info">
                            <em>{item.status}</em>
                            {closeLabel(item.closeAt) && <span>{closeLabel(item.closeAt)}</span>}
                            {item.note && <span>{item.note}</span>}
                            {!item.open && <span>게시가 끝난 공고예요</span>}
                        </span>
                    </button>
                    {ACTION_LABEL[item.action] && (
                        <button
                            type="button"
                            className="cb-act"
                            disabled={busy || used.includes(item.id)}
                            onClick={() => onAction(item.action, item.id)}
                        >
                            {ACTION_LABEL[item.action]}
                        </button>
                    )}
                </li>
            ))}
        </ul>
    );
}

// 프구리와 어울리는 너구리 쓰레기통 (귀 달린 뚜껑 · 얼굴 · 볼터치, 색은 마스코트와 같게)
// 위에 올리면 뚜껑이 열리고 웃는 눈으로 바뀐다 (CSS: .cb-trash-over)
function TrashIcon() {
    return (
        <svg className="cb-trash-svg" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
            <ellipse cx="24" cy="44.5" rx="11" ry="1.8" fill="#2B5F82" opacity="0.15" />
            {/* 몸통 */}
            <path d="M12.5 19.5h23l-2.1 20.3a3.6 3.6 0 0 1-3.6 3.2H18.2a3.6 3.6 0 0 1-3.6-3.2z"
                fill="#F3F7FB" stroke="#2B5F82" strokeWidth="2" strokeLinejoin="round" />
            {/* 너구리 꼬리 같은 줄무늬 */}
            <path d="M14.1 34.5h19.8" stroke="#B3C4D8" strokeWidth="3" strokeLinecap="round" />
            <path d="M14.5 38.3h19" stroke="#B3C4D8" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
            {/* 얼굴 */}
            <g className="cb-trash-eyes">
                <circle cx="19.6" cy="26.2" r="1.7" fill="#2B5F82" />
                <circle cx="28.4" cy="26.2" r="1.7" fill="#2B5F82" />
                <circle cx="20.1" cy="25.6" r="0.5" fill="#fff" />
                <circle cx="28.9" cy="25.6" r="0.5" fill="#fff" />
            </g>
            <g className="cb-trash-eyes-happy" fill="none" stroke="#2B5F82" strokeWidth="1.6" strokeLinecap="round">
                <path d="M17.9 26.8q1.7-2 3.4 0" />
                <path d="M26.7 26.8q1.7-2 3.4 0" />
            </g>
            <ellipse cx="16.8" cy="29.3" rx="1.9" ry="1.2" fill="#F7B6C6" />
            <ellipse cx="31.2" cy="29.3" rx="1.9" ry="1.2" fill="#F7B6C6" />
            <path className="cb-trash-mouth" d="M22.4 29.2q1.6 1.5 3.2 0" fill="none" stroke="#2B5F82" strokeWidth="1.4" strokeLinecap="round" />
            {/* 귀 달린 뚜껑 */}
            <g className="cb-trash-lid">
                <path d="M13.2 14.6l-0.6-5.2c-0.1-0.9 0.9-1.4 1.6-0.8l3.9 3.6z" fill="#2B5F82" />
                <path d="M34.8 14.6l0.6-5.2c0.1-0.9-0.9-1.4-1.6-0.8l-3.9 3.6z" fill="#2B5F82" />
                <path d="M14 12.2l-0.2-2 1.5 1.4z" fill="#F7B6C6" />
                <path d="M34 12.2l0.2-2-1.5 1.4z" fill="#F7B6C6" />
                <rect x="10" y="14.2" width="28" height="5.6" rx="2.8" fill="#2B5F82" />
                <rect x="21" y="11.2" width="6" height="3.4" rx="1.7" fill="#4FA3D9" />
            </g>
        </svg>
    );
}

export default function ChatbotWidget({ role }) {
    const text = TEXT[role];
    const firstMessages = () => [{ from: 'bot', text: text.greeting(displayName(role)) }];

    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState(firstMessages);
    const [suggestions, setSuggestions] = useState(text.suggestions);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [teaser, setTeaser] = useState(false);
    const [slow, setSlow] = useState(false);

    const [panel, setPanel] = useState(loadPanel);
    const [narrow, setNarrow] = useState(() => window.innerWidth <= NARROW);
    const [fab, setFab] = useState(loadFab);
    const [buddy, setBuddy] = useState(() => loadPos(BUDDY_KEY));
    const [buddyHidden, setBuddyHidden] = useState(false); // 전신 너구리만 쓰레기통에 넣은 경우
    // 쓰레기통에 넣으면 숨긴다. 저장하지 않아서 새로고침하거나 다른 메뉴로 가면 다시 나타난다.
    const [hidden, setHidden] = useState(false);
    const [undo, setUndo] = useState(false); // 숨긴 직후 '되돌리기' 안내
    const [trash, setTrash] = useState(null); // 끄는 중: 'show' | 'over'

    const listRef = useRef(null);
    const inputRef = useRef(null);
    const panelRef = useRef(null);
    const dragRef = useRef(null);
    const rootRef = useRef(null);
    const buddyRef = useRef(null);
    const fabDragRef = useRef(null);
    const trashRef = useRef(null);
    const overTrashRef = useRef(false);
    const actingRef = useRef(false); // 작업 버튼을 빠르게 두 번 눌러도 한 번만 보낸다
    const fabMovedRef = useRef(false); // 방금 끌었으면 이어지는 클릭(열기)을 무시한다
    const location = useLocation();
    const navigate = useNavigate();

    // 새 답변은 첫 줄부터 보이게, 그 밖에는(내 질문 · 기다리는 중) 맨 아래로
    useEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const answer = !loading && messages.at(-1)?.from === 'bot' ? list.lastElementChild : null;
        list.scrollTop = answer
            ? list.scrollTop + answer.getBoundingClientRect().top - list.getBoundingClientRect().top - 12
            : list.scrollHeight;
    }, [messages, loading, open]);

    // 답이 늦어지면 로딩 문구를 바꾼다
    useEffect(() => {
        if (!loading) {
            setSlow(false);
            return undefined;
        }
        const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
        return () => clearTimeout(timer);
    }, [loading]);

    // 사이트를 열면 잠시 뒤 전신 + 말풍선을 띄운다 (레이아웃에 붙어 있어 메뉴를 옮겨도 다시 뜨지 않음)
    // 말풍선은 브라우저 탭마다 한 번만 띄운다
    useEffect(() => {
        if (sessionStorage.getItem(TEASER_SEEN_KEY)) return undefined;
        const timer = setTimeout(() => {
            sessionStorage.setItem(TEASER_SEEN_KEY, '1');
            setTeaser(true);
        }, TEASER_DELAY);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!teaser) return undefined;
        const timer = setTimeout(() => setTeaser(false), TEASER_SHOW);
        return () => clearTimeout(timer);
    }, [teaser]);

    function hideTeaser() {
        setTeaser(false);
    }

    function toggle() {
        if (fabMovedRef.current) {
            fabMovedRef.current = false;
            return;
        }
        hideTeaser();
        setOpen(v => !v);
    }

    // 열면 입력창에 커서, Esc로 닫기
    useEffect(() => {
        if (!open) return undefined;
        inputRef.current?.focus();
        const onKey = e => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    // 창 크기가 바뀌어 대화창이 화면 밖으로 나가면 원래 자리로 돌린다
    useEffect(() => {
        function onResize() {
            setNarrow(window.innerWidth <= NARROW);
            const root = rootRef.current?.getBoundingClientRect();
            if (root && (root.left < 0 || root.top < 0 || root.right > window.innerWidth || root.bottom > window.innerHeight)) {
                const next = { x: 0, y: 0 };
                saveFab(next);
                setFab(next);
            }
            const rect = panelRef.current?.getBoundingClientRect();
            if (rect && (rect.left < 0 || rect.top < 0 || rect.right > window.innerWidth || rect.bottom > window.innerHeight)) {
                setPanel(p => {
                    const next = { ...p, x: 0, y: 0 };
                    savePanel(next);
                    return next;
                });
            }
        }
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    // 너구리를 옮겨 둔 뒤 대화창을 열면, 대화창이 화면 밖으로 나가지 않게 안쪽으로 당긴다
    useLayoutEffect(() => {
        if (!open || narrow || !panelRef.current) return;
        const r = panelRef.current.getBoundingClientRect();
        let dx = 0;
        let dy = 0;
        if (r.left < EDGE) dx = EDGE - r.left;
        else if (r.right > window.innerWidth - EDGE) dx = window.innerWidth - EDGE - r.right;
        if (r.top < EDGE) dy = EDGE - r.top;
        else if (r.bottom > window.innerHeight - EDGE) dy = window.innerHeight - EDGE - r.bottom;
        if (dx || dy) setPanel(p => ({ ...p, x: p.x + dx, y: p.y + dy }));
    }, [open, narrow]);

    // 닫혀 있을 때 너구리·도움말 버튼을 끌면 위젯 전체가 옮겨진다 (살짝 누르면 기존처럼 열기)
    // kind: 'fab' = 도움말 버튼(+대화창) / 'buddy' = 전신 너구리. 둘은 위치를 따로 기억한다.
    function startFabDrag(e, kind = 'fab') {
        if (narrow || e.button !== 0) return;
        const el = kind === 'buddy' ? buddyRef.current : rootRef.current;
        fabDragRef.current = {
            kind, sx: e.clientX, sy: e.clientY, start: kind === 'buddy' ? buddy : fab,
            rect: el.getBoundingClientRect(), moved: false,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
    }

    function onFabDrag(e) {
        const drag = fabDragRef.current;
        if (!drag) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (!drag.moved && Math.hypot(dx, dy) < CLICK_SLOP) return;
        drag.moved = true;
        const t = trashRef.current?.getBoundingClientRect();
        const over = t && e.clientX >= t.left && e.clientX <= t.right && e.clientY >= t.top && e.clientY <= t.bottom;
        overTrashRef.current = Boolean(over);
        setTrash(over ? 'over' : 'show');
        const { start, rect } = drag;
        const x = clamp(start.x + dx, start.x + EDGE - rect.left, start.x + window.innerWidth - EDGE - rect.right);
        const y = clamp(start.y + dy, start.y + EDGE - rect.top, start.y + window.innerHeight - EDGE - rect.bottom);
        (drag.kind === 'buddy' ? setBuddy : setFab)({ x, y });
    }

    function endFabDrag() {
        const drag = fabDragRef.current;
        if (!drag) return;
        fabDragRef.current = null;
        fabMovedRef.current = drag.moved;
        const dropped = overTrashRef.current;
        overTrashRef.current = false;
        setTrash(null);
        if (dropped) {
            if (drag.kind === 'buddy') hideBuddy(drag.start);
            else hideWidget(drag.start);
            return;
        }
        if (drag.moved) {
            const [setter, key] = drag.kind === 'buddy' ? [setBuddy, BUDDY_KEY] : [setFab, FAB_KEY];
            setter(pos => {
                savePos(key, pos);
                return pos;
            });
        }
    }

    // 쓰레기통에 놓으면 숨기고, 잠깐 되돌리기 안내를 띄운다
    function hideWidget(prevFab) {
        setFab(prevFab); // 끌기 전 자리로 돌려 두어, 되돌리면 원래 자리에 나타나게 한다
        setOpen(false);
        setHidden(true);
        setUndo(true);
    }

    // 전신 너구리의 X를 누르거나 쓰레기통에 넣으면 너구리만 숨긴다 (도움말 버튼은 그대로)
    function hideBuddy(prevBuddy) {
        setBuddy(prevBuddy);
        setTeaser(false);
        setBuddyHidden(true);
        setUndo(true);
    }

    function restoreWidget() {
        setHidden(false);
        setBuddyHidden(false);
        setUndo(false);
    }

    // 다른 메뉴로 이동하면 숨겼던 도움말 버튼을 다시 보여 준다 (전신 너구리는 새로고침할 때까지 숨겨 둔다)
    useEffect(() => {
        setHidden(false);
        setUndo(false);
    }, [location.pathname]);

    // 처음 열 때·다시 나타날 때 저장된 위치가 화면 밖이면 (창 크기가 바뀐 경우 등) 제자리로 돌린다
    useLayoutEffect(() => {
        if (hidden || narrow) return;
        const r = rootRef.current?.getBoundingClientRect();
        if (r && (r.left < 0 || r.top < 0 || r.right > window.innerWidth || r.bottom > window.innerHeight)) {
            saveFab({ x: 0, y: 0 });
            setFab({ x: 0, y: 0 });
        }
        const b = buddyRef.current?.getBoundingClientRect();
        if (b && (b.left < 0 || b.top < 0 || b.right > window.innerWidth || b.bottom > window.innerHeight)) {
            savePos(BUDDY_KEY, { x: 0, y: 0 });
            setBuddy({ x: 0, y: 0 });
        }
    }, [hidden, narrow, open]);

    useEffect(() => {
        if (!undo) return undefined;
        const timer = setTimeout(() => setUndo(false), UNDO_MS);
        return () => clearTimeout(timer);
    }, [undo]);

    const buddyHandlers = {
        onPointerDown: e => startFabDrag(e, 'buddy'),
        onPointerMove: onFabDrag,
        onPointerUp: endFabDrag,
        onPointerCancel: endFabDrag,
    };

    const fabHandlers = {
        onPointerDown: e => startFabDrag(e, 'fab'),
        onPointerMove: onFabDrag,
        onPointerUp: endFabDrag,
        onPointerCancel: endFabDrag,
    };

    // 헤더(옮기기)나 왼쪽 위 모서리(크기)를 누르면 시작
    function startDrag(e, mode) {
        if (narrow || e.button !== 0) return;
        if (mode === 'move' && e.target.closest('button')) return;
        const rect = panelRef.current.getBoundingClientRect();
        dragRef.current = { mode, sx: e.clientX, sy: e.clientY, start: { ...panel, w: rect.width, h: rect.height }, rect };
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
    }

    function onDrag(e) {
        const drag = dragRef.current;
        if (!drag) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        const { start, rect } = drag;

        if (drag.mode === 'move') {
            // 화면 밖으로 나가지 않게 이동 범위를 막는다
            const x = clamp(start.x + dx, start.x + EDGE - rect.left, start.x + window.innerWidth - EDGE - rect.right);
            const y = clamp(start.y + dy, start.y + EDGE - rect.top, start.y + window.innerHeight - EDGE - rect.bottom);
            setPanel(p => ({ ...p, x, y }));
        } else {
            // 오른쪽 아래는 고정, 왼쪽 위로 끌수록 커진다
            // resize-x: 왼쪽 가장자리(폭만) / resize-y: 위쪽 가장자리(높이만) / resize: 모서리(둘 다)
            const w = drag.mode === 'resize-y' ? start.w : clamp(start.w - dx, PANEL_MIN.w, rect.right - EDGE);
            const h = drag.mode === 'resize-x' ? start.h : clamp(start.h - dy, PANEL_MIN.h, rect.bottom - EDGE);
            setPanel(p => ({ ...p, w, h, big: false }));
        }
    }

    function endDrag() {
        if (!dragRef.current) return;
        dragRef.current = null;
        setPanel(p => {
            savePanel(p);
            return p;
        });
    }

    // 헤더를 두 번 누르면 대화창과 너구리 모두 원래 자리·크기로
    function resetPanel(e) {
        if (e.target.closest('button')) return;
        const next = { x: 0, y: 0, w: null, h: null };
        savePanel(next);
        setPanel(next);
        saveFab({ x: 0, y: 0 });
        setFab({ x: 0, y: 0 });
        savePos(BUDDY_KEY, { x: 0, y: 0 });
        setBuddy({ x: 0, y: 0 });
    }

    const buddyStyle = narrow || (!buddy.x && !buddy.y) ? undefined : { transform: `translate(${buddy.x}px, ${buddy.y}px)` };

    const rootStyle = narrow || (!fab.x && !fab.y) ? undefined : { transform: `translate(${fab.x}px, ${fab.y}px)` };

    // 헤더 버튼: 크게 보기 ↔ 원래 크기
    const BIG = { w: 560, h: 760 };
    const isBig = Boolean(panel.big);
    function toggleSize() {
        const rect = panelRef.current?.getBoundingClientRect();
        const next = isBig
            ? { ...panel, w: null, h: null, big: false }
            : {
                ...panel,
                w: Math.min(BIG.w, (rect?.right ?? window.innerWidth) - EDGE),
                h: Math.min(BIG.h, (rect?.bottom ?? window.innerHeight) - EDGE),
                big: true,
            };
        savePanel(next);
        setPanel(next);
    }

    const panelStyle = narrow ? undefined : {
        width: panel.w ?? undefined,
        height: panel.h ?? undefined,
        transform: panel.x || panel.y ? `translate(${panel.x}px, ${panel.y}px)` : undefined,
    };

    async function ask(value) {
        const message = value.trim();
        if (!message || loading) return;

        // 첫 인사말과 오류 안내는 대화 기록에서 뺀다
        const history = messages
            .slice(1)
            .filter(m => !m.error)
            .slice(-MAX_HISTORY)
            .map(m => ({ role: m.from === 'user' ? 'user' : 'assistant', text: m.text }));

        setMessages(prev => [...prev, { from: 'user', text: message }]);
        setInput('');
        setLoading(true);

        try {
            const data = await sendChat({ message, history, page: pageLabel(location) });
            setMessages(prev => [...prev, {
                from: 'bot',
                text: data.answer,
                menus: data.menus || [],
                items: data.items || [],
                confirm: data.confirm || null,
                used: [],
            }]);
            if (data.suggestions?.length) setSuggestions(data.suggestions);
        } catch (err) {
            const failText = err?.status === 0
                ? '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
                : '답변을 가져오지 못했어요. 잠시 후 다시 시도해 주세요.';
            setMessages(prev => [...prev, { from: 'bot', text: failText, error: true }]);
        } finally {
            setLoading(false);
            inputRef.current?.focus();
        }
    }

    // 누른 버튼을 잠그거나(on) 다시 누를 수 있게 푼다
    function markUsed(target, id, on) {
        const change = m => ({ ...m, used: on ? [...m.used, id] : m.used.filter(usedId => usedId !== id) });
        setMessages(prev => prev.map((m, i) => (i === target ? change(m) : m)));
    }

    // 사용자가 [확인]이나 카드 버튼을 누른 작업을 실행하고 결과를 말풍선으로 보여 준다
    async function act(index, action, targetId) {
        if (actingRef.current || loading) return;
        actingRef.current = true;
        markUsed(index, targetId, true);
        setLoading(true);
        try {
            const data = await runChatAction({ action, targetId });
            setMessages(prev => [...prev, { from: 'bot', text: data.answer, menus: data.menus, items: data.items, used: [] }]);
        } catch {
            markUsed(index, targetId, false);
            setMessages(prev => [...prev, { from: 'bot', text: '처리하지 못했어요. 잠시 후 다시 눌러 주세요.', error: true }]);
        } finally {
            actingRef.current = false;
            setLoading(false);
        }
    }

    function cancel(index, targetId) {
        markUsed(index, targetId, true);
        setMessages(prev => [...prev, { from: 'bot', text: '알겠어요. 그대로 둘게요.' }]);
    }

    function reset() {
        setMessages(firstMessages());
        setSuggestions(text.suggestions);
        setInput('');
    }

    function goTo(menu) {
        const path = MENU_PATH[menu];
        if (path) navigate(path);
    }

    return (
        <>
        {/* 쓰레기통은 위젯 밖에 둔다 (위젯이 옮겨져 transform 이 걸려도 화면 기준으로 고정되게) */}
        {trash && (
            <div ref={trashRef} className={`cb-trash${trash === 'over' ? ' cb-trash-over' : ''}`} aria-hidden="true">
                <TrashIcon />
                <span className="cb-trash-label">놓으면 쏙 숨어요</span>
            </div>
        )}
        {(hidden || buddyHidden) && undo && (
            <div className="cb-undo" role="status">
                {hidden ? '프구리를 숨겼어요. 새로고침하거나 다른 메뉴로 가면 다시 나타나요.' : '너구리를 숨겼어요. 새로고침하면 다시 나타나요.'}
                <button type="button" onClick={restoreWidget}>되돌리기</button>
            </div>
        )}
        {/* 전신 너구리: 도움말 버튼과 따로 움직이도록 위젯 묶음 밖에 둔다. 항상 보이고, 말풍선만 탭마다 한 번 잠깐 뜬다 */}
            {!hidden && !open && !buddyHidden && (
                <div className="cb-teaser cb-buddy" ref={buddyRef} style={buddyStyle}>
                    <button type="button" className="cb-teaser-raccoon" onClick={toggle} aria-label="프구리에게 물어보기" title="끌어서 옮기기" {...buddyHandlers}>
                        <img src={raccoonFull} alt="" />
                    </button>
                    <button type="button" className="cb-buddy-close" onClick={() => hideBuddy(buddy)} aria-label="너구리 숨기기" title="숨기기">✕</button>
                    {teaser && (
                        <div className="cb-teaser-bubble">
                            <button type="button" className="cb-teaser-close" onClick={hideTeaser} aria-label="말풍선 닫기">✕</button>
                            <button type="button" className="cb-teaser-body" onClick={toggle}>
                                <b>프구리 안내봇</b>
                                <span>{text.teaser}</span>
                                <small className="cb-teaser-tip">너구리 옆 ✕를 누르면 숨길 수 있어요</small>
                            </button>
                        </div>
                    )}
                </div>
            )}

        {!hidden && (
        <div className="cb" ref={rootRef} style={rootStyle}>
            {open && (
                <section className="cb-panel" role="dialog" aria-label="프구리" ref={panelRef} style={panelStyle}>
                    <div
                        className="cb-resize"
                        title="끌어서 크기 조절"
                        aria-hidden="true"
                        onPointerDown={e => startDrag(e, 'resize')}
                        onPointerMove={onDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                    />
                    {['x', 'y'].map(axis => (
                        <div
                            key={axis}
                            className={`cb-edge cb-edge-${axis}`}
                            aria-hidden="true"
                            onPointerDown={e => startDrag(e, `resize-${axis}`)}
                            onPointerMove={onDrag}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                        />
                    ))}
                    <header
                        className="cb-head"
                        title="끌어서 옮기기 · 두 번 누르면 원래 자리로"
                        onPointerDown={e => startDrag(e, 'move')}
                        onPointerMove={onDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        onDoubleClick={resetPanel}
                    >
                        <img className="cb-head-face" src={raccoonFace} alt="" />
                        <div className="cb-head-text">
                            <span className="cb-eyebrow">{text.eyebrow}</span>
                            <b>프구리</b>
                            <span className="cb-sub">{text.sub}</span>
                        </div>
                        <div className="cb-head-actions">
                            {!narrow && (
                                <button type="button" onClick={toggleSize} aria-label={isBig ? '원래 크기' : '크게 보기'} title={isBig ? '원래 크기' : '크게 보기'}>
                                    {isBig ? '⤡' : '⤢'}
                                </button>
                            )}
                            <button type="button" onClick={reset} disabled={loading} aria-label="새 대화" title="새 대화">↺</button>
                            <button type="button" onClick={() => setOpen(false)} aria-label="닫기" title="닫기">✕</button>
                        </div>
                    </header>

                    <div className="cb-msgs" ref={listRef} aria-live="polite">
                        {messages.map((m, i) => (m.from === 'user' ? (
                            <div key={i} className="cb-row cb-row-user">
                                <div className="cb-bubble cb-user">{m.text}</div>
                            </div>
                        ) : (
                            <div key={i} className="cb-row">
                                <img className="cb-avatar" src={raccoonFace} alt="" />
                                <div className={`cb-bot-col${m.items?.length ? ' cb-bot-col-cards' : ''}`}>
                                    <div className={`cb-bubble cb-bot${m.error ? ' cb-error' : ''}`}>
                                        {renderText(m.text)}
                                    </div>
                                    {m.items?.length > 0 && (
                                        <ResultCards
                                            items={m.items}
                                            used={m.used}
                                            busy={loading}
                                            onOpen={item => navigate(ITEM_PATH[item.kind](item.id))}
                                            onAction={(action, id) => act(i, action, id)}
                                        />
                                    )}
                                    {m.confirm && (
                                        <div className="cb-confirm" role="group" aria-label={`${m.confirm.label} ${ACTION_LABEL[m.confirm.action]}`}>
                                            <button
                                                type="button"
                                                className="cb-act cb-act-main"
                                                disabled={loading || m.used.includes(m.confirm.targetId)}
                                                onClick={() => act(i, m.confirm.action, m.confirm.targetId)}
                                            >
                                                확인
                                            </button>
                                            <button
                                                type="button"
                                                className="cb-act"
                                                disabled={loading || m.used.includes(m.confirm.targetId)}
                                                onClick={() => cancel(i, m.confirm.targetId)}
                                            >
                                                취소
                                            </button>
                                        </div>
                                    )}
                                    {m.menus?.some(link => MENU_PATH[link.menu] !== location.pathname) && (
                                        <div className="cb-menus">
                                            {m.menus.filter(link => MENU_PATH[link.menu] !== location.pathname).map(link => (
                                                <button key={link.menu} type="button" className="cb-menu" onClick={() => goTo(link.menu)}>
                                                    {link.label} 바로가기 →
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )))}

                        {loading && (
                            <div className="cb-row">
                                <img className="cb-avatar" src={raccoonFace} alt="" />
                                <div className="cb-bubble cb-bot cb-typing">
                                    <span className="cb-dots" aria-hidden="true"><span /><span /><span /></span>
                                    <span className="cb-typing-text">
                                        {slow ? '답이 조금 늦어지고 있어요…' : '프구리가 찾아보는 중…'}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {suggestions.length > 0 && (
                        <div className="cb-chips">
                            {suggestions.map(s => (
                                <button key={s} type="button" className="cb-chip" disabled={loading} onClick={() => ask(s)}>
                                    {s}
                                </button>
                            ))}
                        </div>
                    )}

                    <form className="cb-input" onSubmit={e => { e.preventDefault(); ask(input); }}>
                        <input
                            ref={inputRef}
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            placeholder="궁금한 점을 입력하세요"
                            maxLength={500}
                            aria-label="질문 입력"
                        />
                        <button type="submit" disabled={loading || !input.trim()}>전송</button>
                    </form>
                    <p className="cb-foot">{text.foot}</p>
                </section>
            )}

            <button type="button" className="cb-fab" onClick={toggle} aria-expanded={open} title="끌어서 옮기기" {...fabHandlers}>
                <img src={raccoonFace} alt="" />
                {open ? '도움말 닫기' : '도움말'}
            </button>
        </div>
        )}
        </>
    );
}
