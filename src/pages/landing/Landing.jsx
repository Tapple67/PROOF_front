import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { APP_FILE } from '../../api/app';
import { Logo } from '../../components/ui';
import EyeLogo from './EyeLogo';
import Raccoon from './Raccoon';
import './landing.css';

// 안내 한 장의 틀: 왼쪽은 글, 오른쪽은 프구리가 앉은 예시 카드
function Slide({ step, title, text, tip, warn, act, children }) {
    return (
        <>
            <div className="pf-ld-copy">
                <h2 tabIndex={-1}>{step && <span className="pf-ld-step">{step}단계</span>}{title}</h2>
                <p>{text}</p>
                {tip && <p className={`pf-ld-tip ${warn ? 'pf-ld-warn' : ''}`}>{tip}</p>}
            </div>
            <figure className="pf-ld-demo">
                <Raccoon act={act} />
                {children}
                <figcaption>이해를 돕기 위한 예시예요</figcaption>
            </figure>
        </>
    );
}

function Row({ title, sub, children }) {
    return <div className="pf-ld-row"><div><b>{title}</b><small>{sub}</small></div>{children}</div>;
}

function Requirement({ title, badge, color, children }) {
    return (
        <div className="pf-ld-req">
            <div className="pf-ld-req-head">{title}<span className={`pf-ld-badge pf-ld-${color}`}>{badge}</span></div>
            <p>{children}</p>
        </div>
    );
}

const SLIDES = [
    {
        name: '소개',
        body: (
            <Slide act="wave" title={<>내 경험으로<br />공고를 준비해요</>} text="프루프는 내 이력서와 프로젝트를 읽고, 공고가 원하는 조건과 하나씩 맞춰 봐요. 어떻게 쓰는지 다섯 단계로 보여 드릴게요.">
                <div className="pf-ld-match">
                    <div className="pf-ld-panel"><h3>내 자료</h3><ul><li className="pf-ld-hit">Spring Boot로 주문 API 개발</li><li className="pf-ld-hit">PostgreSQL 조회 속도 개선</li><li>교내 밴드 동아리 회장</li></ul></div>
                    <div className="pf-ld-panel"><h3>공고 요건</h3><ul><li className="pf-ld-hit">Spring 기반 API 개발 경험</li><li className="pf-ld-hit">관계형 DB 활용 능력</li><li>AWS 배포 경험</li></ul></div>
                </div>
            </Slide>
        ),
    },
    {
        name: '자료 올리기',
        body: (
            <Slide act="stack" step={1} title="자료를 올려요" text="이력서와 포트폴리오는 PDF로, 프로젝트는 공개 GitHub 저장소 링크로 올릴 수 있어요. 한 번 올려 두면 여러 공고에 계속 써요." warn tip="자료 내용은 AI가 읽어요. 이름, 연락처, 주소는 지우고 올려 주세요.">
                <div className="pf-ld-panel">
                    <div className="pf-ld-drop">PDF를 여기에 끌어다 놓으세요<small>PDF만, 최대 10MB</small></div>
                    <Row title="백엔드 이력서" sub="이력서.pdf"><span className="pf-ld-badge pf-ld-g">준비 완료</span></Row>
                    <Row title="주문 서비스 프로젝트" sub="공개 GitHub 저장소"><span className="pf-ld-badge pf-ld-b">읽는 중</span></Row>
                </div>
            </Slide>
        ),
    },
    {
        name: '공고 추천',
        body: (
            <Slide act="point" step={2} title="맞는 공고를 추천받아요" text="추천에 쓸 자료를 고르면, 게시 중인 공고와 비교해서 잘 맞는 순서로 보여 줘요." tip="매칭률은 공고 요건 가운데 내 자료에서 확인된 비율이에요. 합격 가능성은 아니에요.">
                <div className="pf-ld-panel">
                    <h3>가장 잘 맞아요</h3>
                    <Row title="백엔드 개발자 (Java · Spring)" sub="가나다소프트"><span className="pf-ld-rate pf-ld-ok">80%</span></Row>
                    <Row title="서버 개발자 신입" sub="라마바커머스"><span className="pf-ld-rate pf-ld-hi">67%</span></Row>
                    <Row title="웹 서비스 개발자" sub="사아자랩"><span className="pf-ld-rate pf-ld-mid">50%</span></Row>
                </div>
            </Slide>
        ),
    },
    {
        name: '근거 확인',
        body: (
            <Slide act="lens" step={3} title="왜 맞는지 근거를 봐요" text="요건마다 내 자료의 어느 문장이 근거인지 보여 줘요. 부족한 요건도 함께 알려 주니, 무엇을 보완할지 바로 알 수 있어요.">
                <div className="pf-ld-panel">
                    <h3>백엔드 개발자 (Java · Spring)</h3>
                    <Requirement title="Spring 기반 API 개발 경험" badge="충족" color="g">“<mark>Spring Boot로 주문 API를 개발</mark>했습니다.”</Requirement>
                    <Requirement title="대용량 트래픽 처리 경험" badge="보완 필요" color="y">“조회 속도를 개선했습니다.” 처리량이 드러나지 않아요.</Requirement>
                    <Requirement title="AWS 배포 경험" badge="누락" color="r">내 자료에서 찾지 못했어요.</Requirement>
                </div>
            </Slide>
        ),
    },
    {
        name: '첨삭',
        body: (
            <Slide act="nap" step={4} title="자기소개서를 다듬어요" text="지원할 공고를 고르면 고치면 좋은 문장과 추천 문장을 나란히 보여 줘요. 빠진 필수 요건도 찾아 줘요." tip="추천 문장이 내 실제 경험과 맞는지 꼭 확인한 뒤에 써 주세요.">
                <div className="pf-ld-panel">
                    <h3>고치면 좋은 문장</h3>
                    <div className="pf-ld-before"><b>지금 문장</b>프로젝트에서 백엔드를 맡아 열심히 개발했습니다.</div>
                    <div className="pf-ld-after"><b>추천 문장</b>주문 서비스에서 백엔드를 맡아 Spring Boot로 주문 API를 개발하고, PostgreSQL 조회 속도를 개선했습니다.</div>
                </div>
            </Slide>
        ),
    },
    {
        name: '지원',
        body: (
            <Slide act="plane" step={5} title="지원하고 진행 상태를 봐요" text="준비가 되면 프루프에서 바로 지원해요. 기업이 검토를 시작하면 상태가 바뀌어요." tip="기업에는 이름, 매칭률, 요건별 판정과 근거 문장이 보여요. 올린 파일 원본은 보이지 않아요.">
                <div className="pf-ld-panel">
                    <h3>지원 내역</h3>
                    <Row title="백엔드 개발자 (Java · Spring)" sub="가나다소프트 · 제출 당시 매칭률 80%"><span className="pf-ld-badge pf-ld-b">서류 검토</span></Row>
                    <ol className="pf-ld-track"><li className="pf-ld-done">지원 완료</li><li className="pf-ld-done">서류 검토</li><li>면접 제안</li></ol>
                </div>
            </Slide>
        ),
    },
    {
        name: '시작하기',
        final: true,
        body: (
            <div className="pf-ld-copy">
                <Raccoon act="dance" />
                <h2 tabIndex={-1}>이제 내 자료로 해 볼까요?</h2>
                <p>계속하려면 회원가입하거나 로그인해 주세요.</p>
                <div className="pf-ld-actions"><Link to="/signup" className="pf-ld-btn pf-ld-primary">회원가입</Link><Link to="/login" className="pf-ld-btn">로그인</Link></div>
            </div>
        ),
    },
];
const LAST = SLIDES.length - 1;

// 처음 온 사람에게 회원인지 묻는 화면
// 소개 영상 — 누르기 전에는 표지만 받고, 누르면 그 자리에서 재생한다 (영상은 public/intro.html 한 파일)
function IntroVideo() {
    const [playing, setPlaying] = useState(false);
    return (
        <div className="pf-ld-video">
            {playing
                ? <iframe src="/intro.html" title="프루프 소개 영상" allow="fullscreen" onLoad={(e) => e.currentTarget.focus()} />
                : (
                    <button type="button" onClick={() => setPlaying(true)}>
                        <img src="/intro-poster.webp" alt="" width="1120" height="630" />
                        <span className="pf-ld-video-label"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" /></svg>소개 영상 보기<small>1분</small></span>
                    </button>
                )}
        </div>
    );
}

function Ask({ onNew }) {
    return (
        <section className="pf-ld-ask">
            <div className="pf-ld-ask-body">
                <EyeLogo />
                <h1 tabIndex={-1}>프루프 회원이신가요?</h1>
                <div className="pf-ld-ask-choices">
                    <Link to="/login" className="pf-ld-choice">네, 회원이에요<small>로그인하기</small></Link>
                    <button type="button" className="pf-ld-choice pf-ld-main" onClick={onNew}>아니요, 처음이에요<small>이용 방법 보기</small></button>
                </div>
                <IntroVideo />
            </div>
            <div className="pf-ld-ask-app">
                <a href={APP_FILE} download="proof.apk" className="pf-ld-btn">안드로이드 앱 내려받기</a>
            </div>
            <p className="pf-ld-ask-foot">채용 담당자이신가요?<Link to="/c/signup" className="pf-ld-link">기업 회원가입</Link></p>
        </section>
    );
}

function Guide({ now, back, go }) {
    const touch = useRef(null);
    const slide = SLIDES[now];

    useEffect(() => {
        const onKey = (e) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            if (e.key === 'ArrowRight') go(now + 1);
            if (e.key === 'ArrowLeft') go(now - 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [now, go]);

    // 옆으로 밀면 넘기고, 위아래 스크롤은 그대로 둔다
    const onTouchStart = (e) => { touch.current = [e.touches[0].clientX, e.touches[0].clientY]; };
    const onTouchEnd = (e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current[0];
        const dy = e.changedTouches[0].clientY - touch.current[1];
        touch.current = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(now + (dx < 0 ? 1 : -1));
    };

    return (
        <div className="pf-ld-guide">
            <header className="pf-ld-top">
                <Link to="/" aria-label="프루프 첫 화면으로"><Logo /></Link>
                <nav><Link to="/login">로그인</Link><Link to="/signup">회원가입</Link></nav>
            </header>
            <main key={now} className="pf-ld-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <section className={`pf-ld-slide ${back ? 'pf-ld-back' : ''} ${slide.final ? 'pf-ld-final' : ''}`}>{slide.body}</section>
            </main>
            <nav className="pf-ld-bar" aria-label="안내 넘기기">
                <button type="button" className="pf-ld-btn" onClick={() => go(now - 1)}>이전</button>
                <div>
                    <div className="pf-ld-dots">
                        {SLIDES.map((s, i) => (
                            <button key={s.name} type="button" className={i < now ? 'pf-ld-past' : undefined} aria-current={i === now ? 'step' : undefined} onClick={() => go(i)}>{s.name}</button>
                        ))}
                    </div>
                    <div className="pf-ld-count" aria-live="polite">{now + 1} / {SLIDES.length}</div>
                </div>
                {now < LAST && <button type="button" className="pf-ld-btn pf-ld-primary" onClick={() => go(now + 1)}>다음</button>}
            </nav>
        </div>
    );
}

// 로그인하지 않은 사람이 보는 첫 화면. 안내 몇 번째 장인지는 주소의 #1~#7에 있어 브라우저 뒤로 가기로도 돌아간다
export default function Landing() {
    const navigate = useNavigate();
    const { hash } = useLocation();
    const root = useRef(null);
    const n = Number(hash.slice(1));
    const now = Number.isInteger(n) && n >= 1 && n <= SLIDES.length ? n - 1 : -1; // -1은 질문 화면
    const [move, setMove] = useState({ now, back: false });
    if (move.now !== now) setMove({ now, back: now < move.now });

    // 장이 바뀌면 화면 낭독기가 새 제목부터 읽게 한다
    const first = useRef(now);
    useEffect(() => {
        if (first.current === now) return;
        first.current = null;
        root.current.querySelector('h1, h2').focus({ preventScroll: true });
    }, [now]);

    const go = (to) => {
        if (to <= LAST && to !== now) navigate({ pathname: '/', hash: to < 0 ? '' : `#${to + 1}` });
    };

    return (
        <div className="pf-ld" ref={root}>
            {now < 0 ? <Ask onNew={() => go(0)} /> : <Guide now={now} back={move.back} go={go} />}
        </div>
    );
}
