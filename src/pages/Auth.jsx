import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login, logout, signUp } from '../api/api';
import { HOME_BY_ROLE, Logo, setRole } from '../components/ui';
// P01 · 로그인 — 실제 백엔드로 보내고, 역할에 맞는 화면으로 이동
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
            nav(HOME_BY_ROLE[user.role] || '/login');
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
        <Link to="/signup" className="muted">회원가입</Link><span className="muted">·</span><Link to="/c/signup" className="muted">기업 회원가입</Link>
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
        <Link to="/login" className="muted">로그인</Link><span className="muted">·</span><Link to="/c/signup" className="muted">기업 회원가입</Link>
      </div>
    </form></div>);
}
