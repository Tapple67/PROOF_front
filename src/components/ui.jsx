import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { KIND, VERDICT, getMe, kindClass, logout, rateClass } from '../api/api';
import { ROLE_KEY, clearAccessToken, getAccessToken, getLoginUser, setLoginUser } from '../api/http';
/** 로그인한 회원 이름. 시연 역할 선택으로 들어와 로그인 정보가 없으면 시안 이름(fallback) */
export const loginName = (fallback) => getLoginUser()?.name || fallback;
/** 로그인한 기업 담당자의 회사 이름 (없으면 fallback) */
export const loginCompanyName = (fallback) => {
    const u = getLoginUser();
    return u ? u.company?.name : fallback;
};
import logoNavy from '../assets/logo.svg';
import logoWhite from '../assets/logo-white.svg';
export const getRole = () => localStorage.getItem(ROLE_KEY);
// 역할을 지우면(역할 전환) 저장된 로그인 토큰도 같이 지운다
export const setRole = (r) => {
    if (r) {
        localStorage.setItem(ROLE_KEY, r);
    } else {
        localStorage.removeItem(ROLE_KEY);
        clearAccessToken();
    }
};
// 피그마 'PROOF 로고' 이미지. 어두운 배경에서는 white
export function Logo({ tag, white }) {
    return <span className="logo"><img src={white ? logoWhite : logoNavy} alt="PROOF"/>{tag && <span className="tag">{tag}</span>}</span>;
}
function Footer() {
    return (<footer className="footer"><div className="container">
      <Logo />
      <div>프루프 · 이력서 · 포트폴리오 · GitHub를 경험 공간에 모아 공고를 추천하고, 선택한 공고에 맞춰 자기소개서를 첨삭해요.</div>
      <div>정규 프로젝트 2 · 짱짱2조 · 시연용 데이터</div>
    </div></footer>);
}
// 로그인했으면 '로그아웃'(서버 로그아웃 → 로그인 화면), 시연 역할 선택으로 들어왔으면 '역할 전환'
function useSignOut() {
    const nav = useNavigate();
    const loggedIn = Boolean(getAccessToken());
    const run = async () => {
        if (loggedIn) {
            await logout();
            nav('/login');
        } else {
            setRole(null);
            nav('/');
        }
    };
    return [loggedIn ? '로그아웃' : '역할 전환', run];
}
function RoleSwitch() {
    const [label, run] = useSignOut();
    return <button className="btn" style={{ padding: '6px 12px', fontSize: 12 }} onClick={run}>{label}</button>;
}
const PERSONAL_NAV = [['/p/recommend', '공고 추천'], ['/p/space', '경험 공간'], ['/p/cover-letter', '자소서 첨삭'], ['/p/documents', '내 자료'], ['/p/applications', '지원 내역']];
const COMPANY_NAV = [['/c', '채용 홈'], ['/c/postings/new', '공고 등록'], ['/c/applicants', '지원자']];
export function PersonalLayout() {
    return (<div className="shell">
      <header className="header"><div className="container">
        <NavLink to="/p"><Logo /></NavLink>
        <nav className="nav">{PERSONAL_NAV.map(([to, l]) => <NavLink key={to} to={to}>{l}</NavLink>)}</nav>
        <div className="right">
          <input className="search" placeholder="⌕ 기업, 직무, 기술 검색"/>
          <span className="avatar">{loginName('김서윤').charAt(0)}</span><b>{loginName('김서윤')}</b>
          <RoleSwitch />
        </div>
      </div></header>
      <main className="main"><div className="container"><Outlet /></div></main>
      <Footer />
    </div>);
}
// 기업 상단: 회사 이름 · 담당자 이름 (회사 이름이 없으면 담당자 이름만)
function CompanyWho() {
    const company = loginCompanyName('모노랩스');
    const name = loginName('정하린');
    const label = company ? `${company} · ${name}` : name;
    return <><span className="avatar">{label.charAt(0)}</span><b>{label}</b></>;
}
// 기업 승인 상태 안내 — 로그인한 기업 담당자의 회사가 승인 대기 · 반려면 상단에 띄운다.
// 화면이 처음 뜰 때 내 정보를 다시 받아 승인 상태를 최신으로 맞춘다 (관리자가 그 사이 승인했을 수 있음)
function ApprovalBanner() {
    const [company, setCompany] = useState(() => getLoginUser()?.company ?? null);
    useEffect(() => {
        if (!getAccessToken()) {
            return;
        }
        let alive = true;
        getMe().then(me => {
            if (!alive) {
                return;
            }
            const user = getLoginUser();
            if (user) {
                setLoginUser({ ...user, name: me.name, company: me.company });
            }
            setCompany(me.company);
        }).catch(() => {});
        return () => { alive = false; };
    }, []);
    if (!company || company.approvalStatus === 'APPROVED') {
        return null;
    }
    return company.approvalStatus === 'REJECTED'
        ? (<div className="info" style={{ marginBottom: 18 }}><span className="i">!</span><div><b>기업 가입이 반려됐어요</b>사유: {company.reviewNote || '(사유 없음)'} — 내용을 고쳐 다시 신청해 주세요.</div></div>)
        : (<div className="info" style={{ marginBottom: 18 }}><span className="i">⏳</span><div><b>관리자 승인을 기다리고 있어요</b>승인 후 공고 등록 · 지원자 확인 같은 기업 기능을 이용할 수 있어요.</div></div>);
}
export function CompanyLayout() {
    return (<div className="shell">
      <header className="header"><div className="container">
        <NavLink to="/c"><Logo tag="기업"/></NavLink>
        <nav className="nav">{COMPANY_NAV.map(([to, l]) => <NavLink key={to} to={to} end={to === '/c'}>{l}</NavLink>)}</nav>
        <div className="right"><CompanyWho /><RoleSwitch /></div>
      </div></header>
      <main className="main"><div className="container"><ApprovalBanner /><Outlet /></div></main>
      <Footer />
    </div>);
}
const ADMIN_NAV = [
    ['운영', [['/a', '대시보드'], ['/a/applications', '지원 내역 · 제출본']]],
    ['관리', [['/a/companies', '기업 가입 승인'], ['/a/reports', '신고 처리']]],
    ['시스템', [['/a/queue', '분석 큐 · 재시도']]],
];
export function AdminLayout() {
    const [signOutLabel, signOut] = useSignOut();
    return (<div className="admin">
      <aside className="sidebar">
        <div className="row"><Logo white/><div><b style={{ color: '#fff' }}>Admin</b><div className="sub">운영 콘솔</div></div></div>
        {ADMIN_NAV.map(([sec, items]) => (<div key={sec}><div className="sec">{sec}</div>
            {items.map(([to, l]) => <NavLink key={to} to={to} end={to === '/a'}>▢ {l}</NavLink>)}</div>))}
        <div className="bottom"><a href="#" onClick={e => { e.preventDefault(); signOut(); }}>⇄ {signOutLabel}</a></div>
      </aside>
      <div className="admin-main">
        <div className="admin-top">관리자 / <b>운영 콘솔</b><div className="right"><input className="search" placeholder="지원자 · 기업 검색"/>운영팀 · {loginName('박관리')}</div></div>
        <div className="admin-body"><Outlet /></div>
      </div>
    </div>);
}
// ---------------------------------------------------------------- 작은 요소
export function PageHead({ title, desc, children }) {
    return <div className="page-head"><div><h1>{title}</h1>{desc && <p>{desc}</p>}</div>{children && <div className="actions">{children}</div>}</div>;
}
export function CardHead({ title, sub, right }) {
    return <div className="card-head"><div><h3>{title}</h3>{sub && <div className="sub">{sub}</div>}</div>{right}</div>;
}
export const KindBadge = ({ kind }) => <span className={`badge ${kindClass(kind)}`}>{KIND[kind]}</span>;
export const VerdictBadge = ({ v }) => <span className={`badge ${VERDICT[v][1]}`}>{VERDICT[v][0]}</span>;
export function Rate({ value, size = 'big' }) {
    return <span className={`rate ${size} ${rateClass(value)}`}>{value == null ? '산정 대기' : `${Math.round(value)}%`}</span>;
}
export function OrgIcon({ name, color }) {
    return <span className="logo-sq" style={{ background: color }}>{name[0]}</span>;
}
export function useToast() {
    const [msg, setMsg] = useState(null);
    useEffect(() => { if (!msg)
        return; const t = setTimeout(() => setMsg(null), 2200); return () => clearTimeout(t); }, [msg]);
    return [msg ? <div className="toast">{msg}</div> : null, setMsg];
}
/** 비동기 데이터 로드 (API 호출 1개) */
export function useLoad(fn, deps = []) {
    const [data, setData] = useState(null);
    const [tick, setTick] = useState(0);
    useEffect(() => { let alive = true; fn().then(d => alive && setData(d)); return () => { alive = false; }; }, [...deps, tick]); // eslint-disable-line
    return [data, () => setTick(t => t + 1)];
}
