import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { KIND, VERDICT, getMe, kindClass, logout, rateClass } from '../api/api';
import { ROLE_KEY, getAccessToken, getLoginUser, setLoginUser } from '../api/http';
import logoNavy from '../assets/logo.svg';
import logoWhite from '../assets/logo-white.svg';
import ChatbotWidget from './chatbot/ChatbotWidget';

export const loginName = fallback => getLoginUser()?.name || fallback;
export const loginCompanyName = fallback => getLoginUser()?.company?.name || fallback;

export const getRole = () => localStorage.getItem(ROLE_KEY);
export const setRole = role => localStorage.setItem(ROLE_KEY, role);
export const HOME_BY_ROLE = { PERSONAL: '/p', COMPANY: '/c', ADMIN: '/a' };

const PERSONAL_NAV = [
    ['/p/recommend', '공고 추천'],
    ['/p/postings', '공고 목록'],
    ['/p/space', '경험 공간'],
    ['/p/cover-letter', '자소서 첨삭'],
    ['/p/documents', '내 자료'],
    ['/p/bookmarks', '관심 공고'],
    ['/p/applications', '지원 내역'],
];

const COMPANY_NAV = [
    ['/c', '채용 홈'],
    ['/c/postings/new', '공고 등록'],
    ['/c/applicants', '지원자'],
];

const ADMIN_NAV = [
    ['운영', [['/a', '대시보드', 'grid'], ['/a/applications', '지원 내역 · 제출본', 'file']]],
    ['관리', [['/a/companies', '기업 가입 승인', 'building'], ['/a/reports', '신고 처리', 'flag']]],
    ['회원 관리', [['/a/churn', '이탈 위험 회원', 'alert'], ['/a/push', '푸시 보내기', 'bell']]],
    ['시스템', [['/a/queue', '분석 큐 · 재시도', 'refresh']]],
];

// 관리자 메뉴 아이콘 (선 아이콘, 글자색을 따라감)
const ADMIN_ICON = {
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    file: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6',
    building: 'M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M2 21h20',
    flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
    refresh: 'M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4',
    logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
    alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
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
                <div>정규 프로젝트 2 · 짱짱2조</div>
                <div><Link to="/terms">이용약관</Link> · <Link to="/privacy">개인정보 처리방침</Link></div>
            </div>
        </footer>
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
function RoundHeader({ home, tag, menuLabel, nav, account }) {
    return (
        <header className="personal-header">
            <div className="personal-header-inner">
                <NavLink className="personal-brand" to={home} aria-label="PROOF 홈">
                    <Logo tag={tag} />
                </NavLink>

                <nav className="personal-navigation" aria-label={menuLabel}>
                    {nav.map(([to, label, end]) => (
                        <NavLink key={to} to={to} end={end}>{label}</NavLink>
                    ))}
                </nav>

                <div className="personal-account">
                    {account}
                    <SignOutButton />
                </div>
            </div>
        </header>
    );
}

export function PersonalLayout() {
    const memberName = loginName('회원');

    return (
        <div className="shell personal-shell">
            <RoundHeader
                home="/p"
                menuLabel="개인 회원 메뉴"
                nav={[['/p', '홈', true], ...PERSONAL_NAV]}
                account={(
                    <>
                        <span className="avatar" aria-hidden="true">{memberName.charAt(0)}</span>
                        <b>{memberName}</b>
                    </>
                )}
            />

            <main className="main">
                <div className="container"><Outlet /></div>
            </main>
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
        <div className="shell personal-shell">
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