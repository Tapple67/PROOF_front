import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo, setRole } from '../components/ui';
// 00 · 시연 역할 선택 (AUTH-06)
export function RoleSelect() {
    const nav = useNavigate();
    const go = (r, to) => { setRole(r); nav(to); };
    const cards = [
        ['PERSONAL', '개인', '김서윤 · 신입 백엔드 지원자', '자료를 경험 공간에 모으고, 공고 추천 · 요건별 근거 · 자기소개서 첨삭을 받아 지원해요.', '/p'],
        ['COMPANY', '기업', '모노랩스 · 정하린 (인사 담당)', '공고를 올리면 요건이 정리되고, 지원자의 제출본과 근거를 요건별로 확인해요.', '/c'],
        ['ADMIN', '관리자', '운영팀 · 박관리', '기업 승인, 신고 처리, 지원 내역, 분석 큐 재시도를 관리해요.', '/a'],
    ];
    return (<div className="role-page"><div className="role-box">
      <Logo white/>
      <p style={{ opacity: .8, marginTop: 10 }}>공고를 요건으로 나누고, 내 자료로 충족 · 보완 필요 · 누락을 제출 전에 알려드려요.</p>
      <div className="role-cards">
        {cards.map(([r, name, who, desc, to]) => (<button key={r} className="role-card" onClick={() => go(r, to)}>
            <span className="badge b-blue">{name}</span>
            <h3>{who}</h3>
            <p>{desc}</p>
            <b style={{ color: 'var(--blue)' }}>{name}으로 시작하기 →</b>
          </button>))}
      </div>
      <p className="small" style={{ opacity: .6, marginTop: 24 }}>시연용 화면입니다. <Link to="/login" style={{ textDecoration: 'underline' }}>이메일로 로그인</Link> · <Link to="/c/signup" style={{ textDecoration: 'underline' }}>기업 회원가입</Link></p>
    </div></div>);
}
// P01 · 로그인 (AUTH-03)
export function Login() {
    const nav = useNavigate();
    const [email, setEmail] = useState('seoyun@example.com');
    const [pw, setPw] = useState('');
    return (<div className="role-page"><div className="card" style={{ width: 420, padding: 36 }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}><Logo /><p className="muted small">내 경험으로 공고를 준비해요</p></div>
      <div className="field"><label>이메일</label><input className="input" value={email} onChange={e => setEmail(e.target.value)}/></div>
      <div className="field"><label>비밀번호</label><input className="input" type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="8자 이상"/></div>
      <button className="btn primary block" onClick={() => { setRole('PERSONAL'); nav('/p'); }}>로그인</button>
      <div className="row small" style={{ marginTop: 14, justifyContent: 'center' }}>
        <a className="muted">회원가입</a><span className="muted">·</span><Link to="/c/signup" className="muted">기업 회원가입</Link><span className="muted">·</span><Link to="/" className="muted">시연 역할 선택</Link>
      </div>
    </div></div>);
}
