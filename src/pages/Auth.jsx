import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GITHUB_LOGIN_URL, GOOGLE_LOGIN_URL, login, logout, sendEmailCode, signUp, verifyEmailCode } from '../api/api';
import PolicyAgreement from '../components/PolicyAgreement';
import { HOME_BY_ROLE, Logo, MessageSlot, StableLabel, setRole } from '../components/ui';
// 소셜 로그인에 실패하면 백엔드가 /login?error=코드 로 돌려보낸다
const SOCIAL_ERROR = {
    EMAIL_DUPLICATED: '이미 가입된 이메일이에요. 이메일과 비밀번호로 로그인해 주세요.',
    SOCIAL_EMAIL_REQUIRED: '확인된 이메일이 없어 가입할 수 없어요. 이메일 제공에 동의했는지 확인해 주세요.',
    SOCIAL_LOGIN_FAILED: '소셜 로그인에 실패했어요. 다시 시도해 주세요.',
};
// 시연용 계정 — 누구나 볼 수 있으니 시연이 끝나면 지운다
const DEMO_PASSWORD = 'proof1234!';
const DEMO_ACCOUNTS = [
    { label: '개인 회원', email: 'user0001@example.com' },
    { label: '기업 담당자', email: 'hr0001@company.example.com' },
    { label: '관리자', email: 'admin@proof.example.com' },
];
function GoogleLogo() {
    return (<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>);
}
function GithubLogo() {
    return (<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="#1f2328" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
    </svg>);
}
// P01 · 로그인 — 실제 백엔드로 보내고, 역할에 맞는 화면으로 이동
export function Login() {
    const nav = useNavigate();
    const [params] = useSearchParams();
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
    const fillDemo = (demoEmail) => {
        setEmail(demoEmail);
        setPw(DEMO_PASSWORD);
        setError(null);
    };
    const fieldError = (k) => error?.details?.find(d => d.field === k)?.reason;
    const message = error ? error.message : SOCIAL_ERROR[params.get('error')];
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
    return (<div className="role-page"><form className="card" style={{ width: 420, padding: '18px 36px' }} onSubmit={submit} noValidate>
      <div style={{ textAlign: 'center', marginBottom: 16 }}><Logo /><p className="muted small">내 경험으로 공고를 준비해요</p></div>
      <div className="field"><label>이메일</label><input className="input" type="email" name="email" value={email} onChange={e => setEmail(e.target.value)}/>
        {fieldError('email') && <p className="field-error" title={fieldError('email')}>{fieldError('email')}</p>}</div>
      <div className="field"><label>비밀번호</label><input className="input" type="password" name="password" value={pw} onChange={e => setPw(e.target.value)}/>
        {fieldError('password') && <p className="field-error" title={fieldError('password')}>{fieldError('password')}</p>}</div>
      {/* 오류 문구 자리를 미리 잡아 두어 로그인 버튼이 움직이지 않게 한다 (가장 긴 문구 2줄) */}
      <MessageSlot lines={2} style={{ marginBottom: 12 }}>{message && <p role="alert" style={{ color: 'var(--red)' }}>{message}</p>}</MessageSlot>
      <button className="btn primary block" disabled={sending}><StableLabel labels={['로그인', '로그인 중…']} current={sending ? '로그인 중…' : '로그인'} /></button>
      {/* 화면 안에서 요청하는 게 아니라 브라우저가 구글 · 깃허브로 이동해야 해서 Link · fetch가 아닌 a를 쓴다 */}
      <a className="btn block" href={GOOGLE_LOGIN_URL} style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><GoogleLogo />Google로 로그인</a>
      <a className="btn block" href={GITHUB_LOGIN_URL} style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><GithubLogo />GitHub로 로그인</a>
      {/* 소셜 계정은 처음 로그인할 때 바로 가입되므로 버튼 아래에서 약관을 안내한다 */}
      <p className="muted small" style={{ margin: '10px 0 0', textAlign: 'center', wordBreak: 'keep-all' }}>
        Google · GitHub로 처음 로그인하면 회원으로 가입돼요. 계속하면 <Link to="/terms" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>이용약관</Link>과 <Link to="/privacy" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>개인정보 수집 · 이용</Link>에 동의하고, 만 18세 이상임을 확인하는 것으로 봐요.
      </p>
      <div className="row small" style={{ marginTop: 14, justifyContent: 'center' }}>
        <Link to="/signup" className="muted">회원가입</Link><span className="muted">·</span><Link to="/c/signup" className="muted">기업 회원가입</Link>
      </div>
      <section aria-label="시연용 계정" style={{ marginTop: 14, padding: '10px 12px', borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--line)' }}>
        <div className="small" style={{ display: 'flex', justifyContent: 'space-between' }}><b>시연용 계정 (누르면 채워져요)</b><span>비밀번호 {DEMO_PASSWORD}</span></div>
        {DEMO_ACCOUNTS.map(({ label, email: demoEmail }) => (
          <button key={demoEmail} type="button" className="btn block small" style={{ marginTop: 4, padding: '5px 10px', display: 'flex', justifyContent: 'space-between' }} onClick={() => fillDemo(demoEmail)}>
            {label}<span style={{ fontWeight: 400 }}>{demoEmail}</span>
          </button>
        ))}
      </section>
    </form></div>);
}
// 개인 회원가입 — 이메일 인증번호를 확인한 뒤에만 가입 버튼이 켜진다. 성공하면 로그인 화면으로
const FIELD_LABEL = { password: '비밀번호', name: '이름' };
export function Signup() {
    const nav = useNavigate();
    const [form, setForm] = useState({ email: '', password: '', name: '' });
    const [error, setError] = useState(null);
    const [done, setDone] = useState(null);
    const [sending, setSending] = useState(false);
    const [agreed, setAgreed] = useState(false);
    // 이메일 인증: idle → sent(번호 입력 중) → verified
    const [mail, setMail] = useState({ step: 'idle', code: '', busy: false, error: null });
    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
    const changeEmail = (e) => {
        setForm({ ...form, email: e.target.value });
        setMail({ step: 'idle', code: '', busy: false, error: null }); // 이메일을 바꾸면 인증을 다시
    };
    const sendCode = async () => {
        setMail(m => ({ ...m, busy: true, error: null }));
        try {
            await sendEmailCode(form.email.trim());
            setMail({ step: 'sent', code: '', busy: false, error: null });
        } catch (err) {
            setMail(m => ({ ...m, busy: false, error: err }));
        }
    };
    const verifyCode = async () => {
        setMail(m => ({ ...m, busy: true, error: null }));
        try {
            await verifyEmailCode(form.email.trim(), mail.code.trim());
            setMail(m => ({ ...m, step: 'verified', busy: false }));
        } catch (err) {
            setMail(m => ({ ...m, busy: false, error: err }));
        }
    };
    const submit = async (e) => {
        e.preventDefault();
        setError(null);
        setSending(true);
        try {
            setDone(await signUp(form));
        } catch (err) {
            setError(err);
            if (err.code === 'EMAIL_NOT_VERIFIED') setMail({ step: 'idle', code: '', busy: false, error: null });
        } finally {
            setSending(false);
        }
    };
    const fieldError = (k) => error?.details?.find(d => d.field === k)?.reason;
    const mailError = mail.error?.details?.[0]?.reason ?? mail.error?.message;
    const verified = mail.step === 'verified';
    if (done) {
        return (<div className="role-page"><div className="card" style={{ width: 420, padding: 36, textAlign: 'center' }}>
          <Logo />
          <p style={{ margin: '20px 0' }}><b>{done.name}</b>님, 가입이 완료됐어요. ({done.email})</p>
          <button className="btn primary block" onClick={() => nav('/login')}>로그인하러 가기</button>
        </div></div>);
    }
    return (<div className="role-page"><form className="card" style={{ width: 420, padding: 36 }} onSubmit={submit} noValidate>
      <div style={{ textAlign: 'center', marginBottom: 24 }}><Logo /><p className="muted small">개인 회원가입</p></div>
      <div className="field">
        <label>이메일</label>
        <div className="row" style={{ gap: 8 }}>
          <input className="input" name="email" type="email" value={form.email} onChange={changeEmail} readOnly={verified} style={{ flex: 1 }}/>
          <button type="button" className="btn" onClick={sendCode} disabled={verified || mail.busy || !form.email.trim()} style={{ whiteSpace: 'nowrap' }}>
            {mail.step === 'idle' ? '인증번호 받기' : '다시 받기'}
          </button>
        </div>
        {fieldError('email') && <p className="field-error" title={fieldError('email')}>{fieldError('email')}</p>}
      </div>
      {mail.step === 'sent' && (<div className="field">
        <label>인증번호</label>
        <div className="row" style={{ gap: 8 }}>
          <input className="input" name="code" inputMode="numeric" maxLength={6} placeholder="메일로 받은 6자리" value={mail.code}
            onChange={e => setMail(m => ({ ...m, code: e.target.value.replace(/\D/g, '') }))} style={{ flex: 1 }}/>
          <button type="button" className="btn" onClick={verifyCode} disabled={mail.busy || mail.code.length !== 6}>확인</button>
        </div>
        <p className="muted small" style={{ marginTop: 4 }}>10분 안에 입력해 주세요. 메일이 안 보이면 스팸함도 확인해 주세요.</p>
      </div>)}
      {verified && <p className="small" style={{ color: 'var(--green, #1a7f37)', margin: '-4px 0 12px' }}>✓ 이메일 인증을 마쳤어요.</p>}
      {mailError && <p role="alert" className="small" style={{ color: 'var(--red)', margin: '-4px 0 12px' }}>{mailError}</p>}
      {['password', 'name'].map(k => (<div className="field" key={k}>
          <label>{FIELD_LABEL[k]}</label>
          <input className="input" name={k} type={k === 'password' ? 'password' : 'text'} value={form[k]} onChange={set(k)}
            placeholder={k === 'password' ? '8~64자, 영문 · 숫자 · 특수문자 포함' : ''}/>
          {fieldError(k) && <p className="field-error" title={fieldError(k)}>{fieldError(k)}</p>}
        </div>))}
      <MessageSlot style={{ marginBottom: 12 }}>{error && <p role="alert" style={{ color: 'var(--red)' }}>{error.message}</p>}</MessageSlot>
      <PolicyAgreement onChange={setAgreed} />
      <button className="btn primary block" disabled={sending || !verified || !agreed} title={!verified ? '이메일 인증을 먼저 해 주세요' : !agreed ? '필수 항목에 모두 동의해 주세요' : undefined}>
        <StableLabel labels={['가입하기', '가입 중…']} current={sending ? '가입 중…' : '가입하기'} />
      </button>
      <div className="row small" style={{ marginTop: 14, justifyContent: 'center' }}>
        <Link to="/login" className="muted">로그인</Link><span className="muted">·</span><Link to="/c/signup" className="muted">기업 회원가입</Link>
      </div>
    </form></div>);
}
