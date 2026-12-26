import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { KIND, VERDICT, getMe, kindClass, logout, rateClass } from '../api/api';
import { ROLE_KEY, getAccessToken, getLoginUser, setLoginUser } from '../api/http';
import logoNavy from '../assets/logo.svg';
import logoWhite from '../assets/logo-white.svg';
import qrProof from '../assets/qr-proof.svg';
import ChatbotWidget from './chatbot/ChatbotWidget';

export const loginName = fallback => getLoginUser()?.name || fallback;
export const loginCompanyName = fallback => getLoginUser()?.company?.name || fallback;

export const getRole = () => localStorage.getItem(ROLE_KEY);
export const setRole = role => localStorage.setItem(ROLE_KEY, role);
export const HOME_BY_ROLE = { PERSONAL: '/p', COMPANY: '/c', ADMIN: '/a' };

// 개인 화면은 상단에서 '공고 · 마이페이지 · 앱' 모드를 고르고, 로고 아래 사이드바에서 세부 메뉴를 고른다
// match: 이 경로들에 있으면 그 모드로 본다 (세부 메뉴에 없는 화면 포함)
const PERSONAL_MODES = [
    {
        key: 'postings',
        label: '공고',
        items: [['/p/recommend', '공고 추천', 'spark'], ['/p/postings', '공고 목록', 'list']],
        match: ['/p/recommend', '/p/postings', '/p/analyses', '/p/compare'],
    },
    {
        key: 'my',
        label: '마이페이지',
        items: [
            ['/p/documents', '내 자료', 'file'],
            ['/p/space', '경험 공간', 'nodes'],
            ['/p/cover-letter', '자소서 첨삭', 'pen'],
            ['/p/bookmarks', '관심 공고', 'bookmark'],
            ['/p/applications', '지원 내역', 'check'],
            ['/p/interviews', '모의 면접', 'mic'],
        ],
        match: ['/p/documents', '/p/space', '/p/cover-letter', '/p/bookmarks', '/p/applications', '/p/interviews'],
    },
    {
        key: 'app',
        label: '앱',
        items: [['/p/app', '앱 내려받기', 'phone']],
        match: ['/p/app'],
    },
];

// 홈처럼 어느 모드에도 속하지 않는 화면은 '공고' 모드로 보여 준다
const personalModeOf = pathname =>
    PERSONAL_MODES.find(mode => mode.match.some(path => pathname.startsWith(path))) ?? PERSONAL_MODES[0];

const COMPANY_NAV = [
    ['/c', '채용 홈'],
    ['/c/postings/new', '공고 등록'],
    ['/c/applicants', '지원자'],
];

const ADMIN_NAV = [
    ['운영', [['/a', '대시보드', 'grid']]],
    ['관리', [['/a/companies', '기업 가입 승인', 'building'], ['/a/reports', '신고 처리', 'flag']]],
    ['회원 관리', [['/a/churn', '이탈 위험 회원', 'alert'], ['/a/push', '푸시 보내기', 'bell']]],
    ['시스템', [['/a/monitoring', '서버 상태', 'pulse']]],
];

// 관리자 메뉴 아이콘 (선 아이콘, 글자색을 따라감)
const ADMIN_ICON = {
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    file: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6',
    building: 'M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M2 21h20',
    flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
    refresh: 'M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4',
    logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
    spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
    list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    nodes: 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M5 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M19 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M12 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4M6.6 7.6l3.6 3M17.4 7.6l-3.6 3M12 14.5V18',
    pen: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    bookmark: 'M6 3h12v18l-6-4-6 4z',
    check: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4',
    phone: 'M7 3h10v18H7zM11 18h2',
    mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
    alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
    pulse: 'M3 12h4l3-7 4 14 3-7h4',
};

function AdminIcon({ name }) {
    return (
        <svg className="admin-ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={ADMIN_ICON[name]} />
        </svg>
    );
}

export function Logo({ tag, white }) {
    return (
        <span className="logo">
            <img src={white ? logoWhite : logoNavy} alt="PROOF" />
            {tag && <span className="tag">{tag}</span>}
        </span>
    );
}

function Footer() {
    return (
        <footer className="footer">
            <div className="container">
                <Logo />
                <div>프루프 · 채용공고 추천과 자기소개서 첨삭</div>
                <div>정규 프로젝트 2 · 프루프랩</div>
                <div><Link to="/terms">이용약관</Link> · <Link to="/privacy">개인정보 처리방침</Link></div>
            </div>
        </footer>
    );
}

// 시연용 QR 코드 — 휴대폰으로 찍으면 배포된 서비스가 열린다.
// 주소가 바뀌면 assets/qr-proof.svg도 새 주소로 다시 만들어야 한다
function DemoQr() {
    return (
        <div className="demo-qr">
            <img src={qrProof} alt="프루프 접속 QR 코드 (proof.p-e.kr)" width="120" height="120" />
            <b>휴대폰으로 접속하기</b>
            <span>proof.p-e.kr</span>
        </div>
    );
}

// 서버 로그아웃을 마치면 로그인 화면으로 이동한다.
function useSignOut() {
    const navigate = useNavigate();

    return async () => {
        await logout();
        navigate('/login');
    };
}

function SignOutButton() {
    const signOut = useSignOut();

    return (
        <button
            className="btn"
            type="button"
            style={{ padding: '6px 12px', fontSize: 12 }}
            onClick={signOut}
        >
            로그아웃
        </button>
    );
}

// 개인 · 기업 화면이 함께 쓰는 둥근 상단 메뉴 (로고 · 메뉴 · 계정 세 덩어리)
// center를 주면 가운데 메뉴 대신 그것을 보여 준다 (개인 화면의 모드 전환)
function RoundHeader({ home, tag, menuLabel, nav, center, account }) {
    return (
        <header className="personal-header">
            <div className={'personal-header-inner' + (center ? ' has-mode' : '')}>
                <NavLink className="personal-brand" to={home} aria-label="PROOF 홈">
                    <Logo tag={tag} />
                </NavLink>

                {center ?? (
                    <nav className="personal-navigation" aria-label={menuLabel}>
                        {nav.map(([to, label, end]) => (
                            <NavLink key={to} to={to} end={end}>{label}</NavLink>
                        ))}
                    </nav>
                )}

                <div className="personal-account">
                    {account}
                    <SignOutButton />
                </div>
            </div>
        </header>
    );
}

// 상단 모드 전환 — 누르면 둥근 배경이 옆으로 미끄러지고 그 모드의 첫 화면으로 간다
function ModeSwitch({ mode }) {
    const navigate = useNavigate();

    return (
        <div className="mode-switch" role="group" aria-label="메뉴 모드" data-mode={mode.key}>
            <span className="mode-thumb" aria-hidden="true" />
            {PERSONAL_MODES.map(item => (
                <button
                    key={item.key}
                    type="button"
                    aria-pressed={item.key === mode.key}
                    onClick={() => {
                        if (item.key !== mode.key) navigate(item.items[0][0]);
                    }}
                >
                    {item.label}
                </button>
            ))}
        </div>
    );
}

// 로고 아래 사이드바 — 모드가 바뀌면 그 방향에서 세부 메뉴가 밀려 들어온다
function SideMenu({ mode }) {
    return (
        <aside className="personal-side">
            <nav aria-label={`${mode.label} 메뉴`}>
                <div className="side-title">{mode.label}</div>
                <div className="side-list" key={mode.key} data-from={mode.key === 'postings' ? 'left' : 'right'}>
                    {mode.items.map(([to, label, icon]) => (
                        <NavLink key={to} to={to}>
                            <AdminIcon name={icon} />
                            <span>{label}</span>
                        </NavLink>
                    ))}
                </div>
            </nav>
        </aside>
    );
}

export function PersonalLayout() {
    const memberName = loginName('회원');
    const mode = personalModeOf(useLocation().pathname);

    return (
        <div className="shell personal-shell">
            <RoundHeader
                home="/p"
                center={<ModeSwitch mode={mode} />}
                account={(
                    <>
                        <span className="avatar" aria-hidden="true">{memberName.charAt(0)}</span>
                        <b>{memberName}</b>
                    </>
                )}
            />

            <div className="personal-body">
                <div className="side-col">
                    <SideMenu mode={mode} />
                    <DemoQr />
                </div>
                <main className="main">
                    <div className="container"><Outlet /></div>
                </main>
            </div>
            <Footer />
            <ChatbotWidget role="PERSONAL" />
        </div>
    );
}

function CompanyWho() {
    const company = loginCompanyName(null);
    const name = loginName('기업 담당자');
    const label = company ? `${company} · ${name}` : name;

    return (
        <>
            <span className="avatar" aria-hidden="true">{label.charAt(0)}</span>
            <b>{label}</b>
        </>
    );
}

// 기업 화면을 열면 서버에서 현재 승인 상태를 다시 확인한다.
function ApprovalBanner() {
    const [company, setCompany] = useState(() => getLoginUser()?.company ?? null);

    useEffect(() => {
        if (!getAccessToken()) return;

        let active = true;

        getMe()
            .then(me => {
                if (!active) return;

                const user = getLoginUser();
                if (user) {
                    setLoginUser({ ...user, name: me.name, company: me.company });
                }
                setCompany(me.company);
            })
            .catch(() => {
                // 재조회에 실패하면 로그인할 때 받은 승인 정보를 유지한다.
            });

        return () => {
            active = false;
        };
    }, []);

    if (!company || company.approvalStatus === 'APPROVED') return null;

    if (company.approvalStatus === 'REJECTED') {
        return (
            <div className="info" style={{ marginBottom: 18 }}>
                <span className="i">!</span>
                <div>
                    <b>기업 가입이 반려됐어요</b>
                    <div>사유 {company.reviewNote || '(사유 없음)'}</div>
                </div>
            </div>
        );
    }

    return (
        <div className="info" style={{ marginBottom: 18 }}>
            <span className="i">⏳</span>
            <div>
                <b>관리자 승인을 기다리고 있어요</b>
                승인 후 공고를 등록할 수 있어요.
            </div>
        </div>
    );
}

export function CompanyLayout() {
    return (
        <div className="shell personal-shell company-shell">
            <RoundHeader
                home="/c"
                tag="기업"
                menuLabel="기업 메뉴"
                nav={COMPANY_NAV.map(([to, label]) => [to, label, to === '/c'])}
                account={<CompanyWho />}
            />

            <main className="main">
                <div className="container"><ApprovalBanner /><Outlet /></div>
            </main>
            <div className="company-qr"><DemoQr /></div>
            <Footer />
            <ChatbotWidget role="COMPANY" />
        </div>
    );
}

export function AdminLayout() {
    const signOut = useSignOut();
    const { pathname } = useLocation();
    const current = ADMIN_NAV.flatMap(([, items]) => items)
        .find(([to]) => (to === '/a' ? pathname === '/a' || pathname === '/a/' : pathname.startsWith(to)));

    return (
        <div className="admin">
            <aside className="sidebar">
                <div className="row">
                    <Logo white />
                    <div>
                        <b style={{ color: '#fff' }}>Admin</b>
                        <div className="sub">운영 콘솔</div>
                    </div>
                </div>

                {ADMIN_NAV.map(([section, items]) => (
                    <div key={section}>
                        <div className="sec">{section}</div>
                        {items.map(([to, label, icon]) => (
                            <NavLink key={to} to={to} end={to === '/a'}><AdminIcon name={icon} />{label}</NavLink>
                        ))}
                    </div>
                ))}

                <div className="bottom">
                    <DemoQr />
                    <a href="/login" onClick={event => { event.preventDefault(); signOut(); }}>
                        <AdminIcon name="logout" />로그아웃
                    </a>
                </div>
            </aside>

            <div className="admin-main">
                <div className="admin-top">
                    관리자 / <b>{current ? current[1] : '운영 콘솔'}</b>
                    <div className="right">{loginName('관리자')}</div>
                </div>
                <div className="admin-body"><Outlet /></div>
            </div>
        </div>
    );
}

// 페이지와 카드에서 반복 사용하는 제목 영역이다.
export function PageHead({ title, desc, children }) {
    return (
        <div className="page-head">
            <div>
                <h1>{title}</h1>
                {desc && <p>{desc}</p>}
            </div>
            {children && <div className="actions">{children}</div>}
        </div>
    );
}

export function CardHead({ title, sub, right }) {
    return (
        <div className="card-head">
            <div>
                <h3>{title}</h3>
                {sub && <div className="sub">{sub}</div>}
            </div>
            {right}
        </div>
    );
}

export function KindBadge({ kind }) {
    return <span className={`badge ${kindClass(kind)}`}>{KIND[kind] ?? kind}</span>;
}

export function VerdictBadge({ v }) {
    const [label, className] = VERDICT[v] ?? [v || '판정 대기', 'b-gray'];
    return <span className={`badge ${className}`}>{label}</span>;
}

export function Rate({ value, size = 'big' }) {
    return (
        <span className={`rate ${size} ${rateClass(value)}`}>
            {value == null ? '산정 대기' : `${Math.round(value)}%`}
        </span>
    );
}

/**
 * 안내 · 오류 문구 자리 — 문구가 없을 때도 lines줄만큼 높이를 잡아 두어, 문구가 생기거나 사라져도 아래 화면이 움직이지 않는다.
 * 안의 문구는 role="alert" · role="status"를 그대로 붙여 쓴다.
 */
export function MessageSlot({ lines = 1, children, style }) {
    return <div className="msg-slot" style={{ minHeight: lines * 18, ...style }}>{children}</div>;
}

/**
 * 버튼 글자 — labels(바뀔 수 있는 글자 전부) 중 가장 긴 것의 폭으로 고정하고 current만 보여 준다.
 * 예: <StableLabel labels={['저장', '저장 중…']} current={saving ? '저장 중…' : '저장'} />
 */
export function StableLabel({ labels, current }) {
    return (
        <span className="stable-label">
            {labels.map(label => (
                <span key={label} className={label === current ? undefined : 'off'} aria-hidden={label === current ? undefined : true}>
                    {label}
                </span>
            ))}
        </span>
    );
}

export function OrgIcon({ name, color }) {
    return <span className="logo-sq" style={{ background: color }}>{name[0]}</span>;
}

export function useToast() {
    const [message, setMessage] = useState(null);

    useEffect(() => {
        if (!message) return;
        const timer = setTimeout(() => setMessage(null), 2200);
        return () => clearTimeout(timer);
    }, [message]);

    return [message ? <div className="toast">{message}</div> : null, setMessage];
}

// 조회 결과와 다시 불러오는 함수를 반환한다.
export function useLoad(fn, deps = []) {
    const [data, setData] = useState(null);
    const [tick, setTick] = useState(0);

    useEffect(() => {
        let active = true;
        fn().then(result => {
            if (active) setData(result);
        });
        return () => {
            active = false;
        };
    }, [...deps, tick]); // eslint-disable-line

    return [data, () => setTick(current => current + 1)];
}