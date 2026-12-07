import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login, logout, signUp } from '../api/api';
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
// P01 · 로그인 — 실제 백엔드로 보내고, 역할에 맞는 화면으로 이동
const HOME_BY_ROLE = { PERSONAL: '/p', COMPANY: '/c', ADMIN: '/a' };
export function Login() {
    const nav = useNavigate();
    const [email, setEmail] = useState('');
    const [pw, setPw] = useState('');
    const [error, setError] = useState(null);
    const [sending, setSending] = useState(false);
    const [pendingCompany, setPendingCompany] = useState(null); // 승인 전 · 반려된 기업 담당자
    const submit = async (e) => {
        e.preventDefault();
        setError(null);
        setSending(true);
        try {
            const { user } = await login({ email, password: pw });
            setRole(user.role);
            if (user.role === 'COMPANY' && user.company?.approvalStatus !== 'APPROVED') {
                setPendingCompany(user.company);
                return;
            }
            nav(HOME_BY_ROLE[user.role] || '/');
        } catch (err) {
            setError(err);
        } finally {
            setSending(false);
        }
    };
    const fieldError = (k) => error?.details?.find(d => d.field === k)?.reason;
    if (pendingCompany) {
        const rejected = pendingCompany.approvalStatus === 'REJECTED';
        return (<div className="role-page"><div className="card" style={{ width: 420, padding: 36, textAlign: 'center' }}>
          <Logo />
          <h3 style={{ marginTop: 20 }}>{pendingCompany.name}</h3>
          {rejected
            ? <p style={{ margin: '12px 0 20px' }}>기업 가입이 반려됐어요.<br/><span className="small" style={{ color: 'var(--red)' }}>사유: {pendingCompany.reviewNote || '(사유 없음)'}</span></p>
            : <p style={{ margin: '12px 0 20px' }}>관리자 승인을 기다리고 있어요. 승인되면 기업 기능을 쓸 수 있어요.</p>}
          <button className="btn primary block" onClick={() => nav('/c')}>기업 화면 둘러보기</button>
          <button className="btn block" style={{ marginTop: 8 }} onClick={async () => { await logout(); setPendingCompany(null); }}>로그아웃</button>
        </div></div>);
    }
    return (<div className="role-page"><form className="card" style={{ width: 420, padding: 36 }} onSubmit={submit} noValidate>
      <div style={{ textAlign: 'center', marginBottom: 24 }}><Logo /><p className="muted small">내 경험으로 공고를 준비해요</p></div>
      <div className="field"><label>이메일</label><input className="input" type="email" name="email" value={email} onChange={e => setEmail(e.target.value)}/>
        {fieldError('email') && <p className="small" style={{ color: 'var(--red)', marginTop: 4 }}>{fieldError('email')}</p>}</div>
      <div className="field"><label>비밀번호</label><input className="input" type="password" name="password" value={pw} onChange={e => setPw(e.target.value)}/>
        {fieldError('password') && <p className="small" style={{ color: 'var(--red)', marginTop: 4 }}>{fieldError('password')}</p>}</div>
      {error && <p role="alert" className="small" style={{ color: 'var(--red)', marginBottom: 12 }}>{error.message}</p>}
      <button className="btn primary block" disabled={sending}>{sending ? '로그인 중…' : '로그인'}</button>
      <div className="row small" style={{ marginTop: 14, justifyContent: 'center' }}>
        <Link to="/signup" className="muted">회원가입</Link><span className="muted">·</span><Link to="/c/signup" className="muted">기업 회원가입</Link><span className="muted">·</span><Link to="/" className="muted">시연 역할 선택</Link>
      </div>
    </form></div>);
}
// 개인 회원가입 — 실제 백엔드로 보낸다. 성공하면 로그인 화면으로
const FIELD_LABEL = { email: '이메일', password: '비밀번호', name: '이름' };
export function Signup() {
    const nav = useNavigate();
    const [form, setForm] = useState({ email: '', password: '', name: '' });
    const [error, setError] = useState(null);
    const [done, setDone] = useState(null);
    const [sending, setSending] = useState(false);
    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
    const submit = async (e) => {
        e.preventDefault();
        setError(null);
        setSending(true);
        try {
            setDone(await signUp(form));
        } catch (err) {
            setError(err);
        } finally {
            setSending(false);
        }
    };
    const fieldError = (k) => error?.details?.find(d => d.field === k)?.reason;
    if (done) {
        return (<div className="role-page"><div className="card" style={{ width: 420, padding: 36, textAlign: 'center' }}>
          <Logo />
          <p style={{ margin: '20px 0' }}><b>{done.name}</b>님, 가입이 완료됐어요. ({done.email})</p>
          <button className="btn primary block" onClick={() => nav('/login')}>로그인하러 가기</button>
        </div></div>);
    }
    return (<div className="role-page"><form className="card" style={{ width: 420, padding: 36 }} onSubmit={submit} noValidate>
      <div style={{ textAlign: 'center', marginBottom: 24 }}><Logo /><p className="muted small">개인 회원가입</p></div>
      {['email', 'password', 'name'].map(k => (<div className="field" key={k}>
          <label>{FIELD_LABEL[k]}</label>
          <input className="input" name={k} type={k === 'password' ? 'password' : k === 'email' ? 'email' : 'text'} value={form[k]} onChange={set(k)}
            placeholder={k === 'password' ? '8~64자, 영문 · 숫자 · 특수문자 포함' : ''}/>
          {fieldError(k) && <p className="small" style={{ color: 'var(--red)', marginTop: 4 }}>{fieldError(k)}</p>}
        </div>))}
      {error && <p role="alert" className="small" style={{ color: 'var(--red)', marginBottom: 12 }}>{error.message}</p>}
      <button className="btn primary block" disabled={sending}>{sending ? '가입 중…' : '가입하기'}</button>
      <div className="row small" style={{ marginTop: 14, justifyContent: 'center' }}>
        <Link to="/login" className="muted">로그인</Link><span className="muted">·</span><Link to="/" className="muted">시연 역할 선택</Link>
      </div>
    </form></div>);
}
