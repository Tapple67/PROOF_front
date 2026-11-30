import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { KIND, VERDICT, kindClass, rateClass } from '../api/api';
import logoNavy from '../assets/logo.svg';
import logoWhite from '../assets/logo-white.svg';
export const getRole = () => localStorage.getItem('proof.role');
export const setRole = (r) => (r ? localStorage.setItem('proof.role', r) : localStorage.removeItem('proof.role'));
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
function RoleSwitch() {
    const nav = useNavigate();
    return <button className="btn" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => { setRole(null); nav('/'); }}>역할 전환</button>;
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
          <span className="avatar">서</span><b>김서윤</b>
          <RoleSwitch />
        </div>
      </div></header>
      <main className="main"><div className="container"><Outlet /></div></main>
      <Footer />
    </div>);
}
export function CompanyLayout() {
    return (<div className="shell">
      <header className="header"><div className="container">
        <NavLink to="/c"><Logo tag="기업"/></NavLink>
        <nav className="nav">{COMPANY_NAV.map(([to, l]) => <NavLink key={to} to={to} end={to === '/c'}>{l}</NavLink>)}</nav>
        <div className="right"><span className="avatar">M</span><b>모노랩스 · 정하린</b><RoleSwitch /></div>
      </div></header>
      <main className="main"><div className="container"><Outlet /></div></main>
      <Footer />
    </div>);
}
const ADMIN_NAV = [
    ['운영', [['/a', '대시보드'], ['/a/applications', '지원 내역 · 제출본']]],
    ['관리', [['/a/companies', '기업 가입 승인'], ['/a/reports', '신고 처리']]],
    ['시스템', [['/a/queue', '분석 큐 · 재시도']]],
];
export function AdminLayout() {
    const nav = useNavigate();
    return (<div className="admin">
      <aside className="sidebar">
        <div className="row"><Logo white/><div><b style={{ color: '#fff' }}>Admin</b><div className="sub">운영 콘솔</div></div></div>
        {ADMIN_NAV.map(([sec, items]) => (<div key={sec}><div className="sec">{sec}</div>
            {items.map(([to, l]) => <NavLink key={to} to={to} end={to === '/a'}>▢ {l}</NavLink>)}</div>))}
        <div className="bottom"><a href="#" onClick={e => { e.preventDefault(); setRole(null); nav('/'); }}>⇄ 역할 전환</a></div>
      </aside>
      <div className="admin-main">
        <div className="admin-top">관리자 / <b>운영 콘솔</b><div className="right"><input className="search" placeholder="지원자 · 기업 검색"/>운영팀 · 박관리</div></div>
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
