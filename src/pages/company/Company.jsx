import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAnalysis, getApplications, setApplicationStatus, signUpCompany } from '../../api/api';
import { requirements } from '../../api/data';
import { EvidenceList } from '../../components/Evidence';
import { CardHead, Logo, PageHead, Rate, setRole, useLoad, useToast } from '../../components/ui';
const STATUS = { SUBMITTED: ['새 지원', 'b-gray'], REVIEWING: ['서류 검토', 'b-blue'], INTERVIEW: ['면접 제안', 'b-green'] };
// C01 · 기업 회원가입 · 인증 요청 — 사업자등록증을 올려 승인 대기로 가입한다
const MAX_FILE = 10 * 1024 * 1024;
export function CompanySignup() {
    const nav = useNavigate();
    const [form, setForm] = useState({ companyName: '', businessRegNo: '', industry: '', name: '', email: '', password: '' });
    const [file, setFile] = useState(null);
    const [error, setError] = useState(null);
    const [sending, setSending] = useState(false);
    const [done, setDone] = useState(null);
    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
    const submit = async (e) => {
        e.preventDefault();
        setError(null);
        // 10MB를 넘으면 보내기 전에 막는다 (서버도 413으로 막음)
        if (file && file.size > MAX_FILE) {
            setError({ message: '사업자등록증 파일은 10MB 이하만 올릴 수 있어요.', details: [] });
            return;
        }
        setSending(true);
        try {
            setDone(await signUpCompany({ ...form, regCertFile: file }));
        } catch (err) {
            setError(err);
        } finally {
            setSending(false);
        }
    };
    const fieldError = (k) => error?.details?.find(d => d.field === k)?.reason;
    const field = (k, label, props = {}) => (<div className="field">
        <label>{label}</label>
        <input className="input" name={k} value={form[k]} onChange={set(k)} {...props}/>
        {fieldError(k) && <p className="small" style={{ color: 'var(--red)', marginTop: 4 }}>{fieldError(k)}</p>}
      </div>);
    return (<div className="role-page"><div className="card" style={{ width: 560, padding: 36 }}>
      <Logo tag="기업"/>
      <h2 style={{ margin: '18px 0 4px' }}>기업 회원가입 · 인증 요청</h2>
      <p className="small muted">사업자등록증을 확인한 뒤 관리자가 승인하면 공고를 게시할 수 있어요.</p>
      {done ? (<div style={{ marginTop: 18 }}>
          <div className="info"><span className="i">✓</span><div><b>가입 신청이 완료됐어요</b>{done.companyName} · {done.name}님, 관리자 승인 후 기업 기능을 쓸 수 있어요.</div></div>
          <button className="btn primary block" style={{ marginTop: 16 }} onClick={() => nav('/login')}>로그인 화면으로</button>
        </div>) : (<form style={{ marginTop: 18 }} onSubmit={submit} noValidate>
          <div className="grid-2">{field('companyName', '회사명')}{field('businessRegNo', '사업자등록번호', { placeholder: '123-45-67890' })}</div>
          <div className="grid-2">{field('name', '담당자 이름')}{field('industry', '업종 (선택)', { placeholder: '예: IT · 소프트웨어' })}</div>
          {field('email', '회사 이메일', { type: 'email' })}
          {field('password', '비밀번호', { type: 'password', placeholder: '8~64자, 영문 · 숫자 · 특수문자 포함' })}
          <div className="field"><label>사업자등록증 (PDF · JPG · PNG, 10MB)</label>
            <input className="input" type="file" name="regCertFile" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setFile(e.target.files[0] || null)}/>
            {fieldError('regCertFile') && <p className="small" style={{ color: 'var(--red)', marginTop: 4 }}>{fieldError('regCertFile')}</p>}</div>
          {error && <p role="alert" className="small" style={{ color: 'var(--red)', marginBottom: 12 }}>{error.message}</p>}
          <button className="btn primary block" disabled={sending}>{sending ? '보내는 중…' : '인증 요청'}</button>
        </form>)}
      <div className="row small" style={{ marginTop: 14, justifyContent: 'center' }}>
        <a className="muted" onClick={() => { setRole('COMPANY'); nav('/c'); }} style={{ cursor: 'pointer' }}>승인된 계정으로 둘러보기</a><span className="muted">·</span><Link className="muted" to="/">시연 역할 선택</Link></div>
    </div></div>);
}
// C02 · 기업 홈 (CO-01 · 02)
export function CompanyHome() {
    const [apps] = useLoad(getApplications);
    if (!apps)
        return null;
    const avg = Math.round(apps.reduce((s, a) => s + a.matchRate, 0) / apps.length);
    return (<>
      <PageHead title="채용 홈" desc="모노랩스 · 승인 완료 기업"><Link to="/c/postings/new" className="btn primary">공고 등록</Link></PageHead>
      <div className="grid-4">
        {[['게시 중인 공고', '2건'], ['전체 지원자', `${apps.length + 17}명`], ['이번 주 새 지원', '6명'], ['평균 매칭률', `${avg}%`]].map(([l, v]) => (<div key={l} className="card"><div className="small muted">{l}</div><div className="rate mid" style={{ color: 'var(--navy)' }}>{v}</div></div>))}
      </div>
      <div className="card" style={{ marginTop: 18 }}><CardHead title="우리 공고"/>
        <table className="table"><thead><tr><th>공고</th><th>상태</th><th>마감</th><th>지원자</th><th>평균 매칭률</th><th>면접 제안</th><th></th></tr></thead>
          <tbody>
            <tr><td><b>신입 백엔드 개발자</b></td><td><span className="badge b-green">게시 중</span></td><td>12.04 (D-9)</td><td>{apps.length}명</td><td>{avg}%</td><td>{apps.filter(a => a.status === 'INTERVIEW').length}명</td><td><Link to="/c/applicants" style={{ fontWeight: 700 }}>지원자 보기 →</Link></td></tr>
            <tr><td><b>데이터 엔지니어 (경력 2년)</b></td><td><span className="badge b-green">게시 중</span></td><td>12.18 (D-23)</td><td>17명</td><td>61%</td><td>1명</td><td /></tr>
            <tr><td><b>QA 엔지니어</b></td><td><span className="badge b-gray">임시 저장</span></td><td>-</td><td>-</td><td>-</td><td>-</td><td /></tr>
          </tbody></table>
      </div>
    </>);
}
// C03 · 공고 등록 · 요건 정리 (CO-03 · 05 · 06 · 07)
export function PostingNew() {
    const [toast, show] = useToast();
    const [extracted, setExtracted] = useState(true);
    const groups = [['REQUIRED', '필수 요건'], ['PREFERRED', '우대 요건'], ['DUTY', '담당 업무'], ['TALENT', '인재상 키워드']];
    const [reqs, setReqs] = useState(requirements.filter(r => r.postingId === 7));
    return (<>
      <PageHead title="공고 등록" desc="핵심 키워드와 본문을 함께 넣으면 필수 · 우대 요건과 담당 업무를 정리해요. 이 요건이 지원자 매칭의 기준이에요.">
        <button className="btn" onClick={() => show('임시 저장했어요 (CO-03)')}>임시 저장</button>
        <button className="btn primary" onClick={() => show('공고를 게시했어요 (CO-07)')}>공고 게시</button>
      </PageHead>
      <div className="split">
        <div className="card"><CardHead title="공고 내용"/>
          <div className="field"><label>공고명</label><input className="input" defaultValue="신입 백엔드 개발자"/></div>
          <div className="grid-3"><div className="field"><label>직무</label><input className="input" defaultValue="백엔드"/></div>
            <div className="field"><label>경력</label><input className="input" defaultValue="신입"/></div><div className="field"><label>마감일</label><input className="input" type="date" defaultValue="2026-12-04"/></div></div>
          <div className="field"><label>핵심 키워드</label><input className="input" defaultValue="Spring Boot, JPA, RDBMS, 테스트 코드, Docker, AWS, 정보처리기사"/></div>
          <div className="field"><label>본문</label><textarea className="input" style={{ minHeight: 200 }} defaultValue={'제조 설비 데이터를 수집·가공하는 백엔드를 함께 만들 개발자를 찾습니다.\nSpring Boot 기반 REST API 개발 경험, JPA와 RDBMS 설계 이해, 운영 중 발생한 문제를 해결한 경험이 있는 분.\n테스트 코드 작성 습관이 있는 분을 찾습니다. Docker, AWS, 정보처리기사 우대합니다.'}/></div>
          <button className="btn" onClick={() => { setExtracted(false); setTimeout(() => setExtracted(true), 900); }}>AI로 요건 다시 정리</button>
        </div>
        <div className="col">
          <div className="card"><CardHead title="정리된 요건" sub="눌러서 지울 수 있어요"/>
            {!extracted ? <div className="empty">본문에서 요건을 정리하는 중이에요…</div> : groups.map(([k, l]) => {
            const list = reqs.filter(r => r.kind === k);
            return <div key={k} style={{ marginBottom: 8 }}><div className="small muted" style={{ marginBottom: 6 }}>{l} · {list.length}</div>
                {list.map(r => <span key={r.requirementId} className="chip" style={{ cursor: 'pointer', background: k === 'TALENT' ? '#efe9fa' : 'var(--blue-weak)' }} title="지우기" onClick={() => setReqs(reqs.filter(x => x.requirementId !== r.requirementId))}>{r.content} ×</span>)}</div>;
        })}
          </div>
          <div className="card"><CardHead title="매칭 계산 방식"/>
            <div className="small">매칭률 = 충족한 요건 ÷ (필수 + 우대 + 담당 업무). 인재상 키워드는 매칭률에 넣지 않고 지원자의 자기소개서 첨삭에만 써요.</div></div>
        </div>
      </div>
      {toast}
    </>);
}
// C04 · 지원자 목록 (CO-09)
export function Applicants() {
    const nav = useNavigate();
    const [apps] = useLoad(getApplications);
    const [sort, setSort] = useState('rate');
    if (!apps)
        return null;
    const list = [...apps].sort((a, b) => sort === 'rate' ? b.matchRate - a.matchRate : b.submittedAt.localeCompare(a.submittedAt));
    return (<>
      <PageHead title="지원자 · 신입 백엔드 개발자" desc="제출 당시 매칭률과 누락된 요건을 한눈에 봐요. 행을 누르면 제출본과 근거가 열려요."/>
      <div className="tabs"><button className={`tab ${sort === 'rate' ? 'on' : ''}`} onClick={() => setSort('rate')}>매칭률 높은 순</button><button className={`tab ${sort === 'date' ? 'on' : ''}`} onClick={() => setSort('date')}>최근 지원 순</button></div>
      <div className="card"><table className="table"><thead><tr><th>지원자</th><th>제출일시</th><th>매칭률</th><th>충족</th><th>누락 요건</th><th>상태</th></tr></thead>
        <tbody>{list.map(a => (<tr key={a.applicationId} className="click" onClick={() => nav(`/c/applications/${a.applicationId}`)}>
            <td><b>{a.userName}</b></td><td>{a.submittedAt}</td><td><b style={{ color: a.matchRate >= 75 ? 'var(--green)' : 'var(--blue)' }}>{a.matchRate}%</b></td><td>{a.matched} / {a.evaluated}</td>
            <td className="small">{a.notFound.map(n => <span key={n} className="badge b-red" style={{ marginRight: 4 }}>{n}</span>)}</td>
            <td><span className={`badge ${STATUS[a.status][1]}`}>{STATUS[a.status][0]}</span></td></tr>))}</tbody></table></div>
    </>);
}
// C05 · 지원자 제출본 · 근거 확인 (CO-10 · 11, ANL-04)
export function Submission() {
    const id = Number(useParams().applicationId);
    const nav = useNavigate();
    const [apps, reload] = useLoad(getApplications);
    const [an] = useLoad(() => getAnalysis(101));
    const [toast, show] = useToast();
    if (!apps || !an)
        return null;
    const app = apps.find(a => a.applicationId === id) ?? apps[0];
    const qs = an.results.filter(r => r.interviewQuestion);
    return (<>
      <PageHead title={`${app.userName} · 제출본`} desc={`신입 백엔드 개발자 · ${app.submittedAt} 제출 · 이력서 v3 · 포트폴리오 v3 · GitHub q-flow@a1b2c3d`}>
        <button className="btn" onClick={() => nav('/c/applicants')}>목록</button>
        <button className="btn primary" disabled={app.status === 'INTERVIEW'} onClick={async () => { await setApplicationStatus(app.applicationId, 'INTERVIEW'); reload(); show('면접 제안을 보냈어요 (CO-11)'); }}>
          {app.status === 'INTERVIEW' ? '면접 제안 완료' : '면접 제안'}</button>
      </PageHead>
      <div className="split left">
        <div className="col">
          <div className="card"><CardHead title="제출 당시 매칭률" sub={`분석 #${app.analysisId} · 지원자 화면과 같은 값`}/>
            <div className="rate-box"><Rate value={app.matchRate}/><div className="small muted">충족 {app.matched} ÷ 평가 요건 {app.evaluated}</div><span className="badge b-blue" style={{ marginTop: 8 }}>제출본 고정</span></div></div>
          <div className="card"><CardHead title="면접 질문 준비" sub="근거가 부족한 요건 중심"/>
            {qs.map(r => <div key={r.requirementId} className="quote" style={{ marginBottom: 8 }}><b>{r.interviewQuestion}</b><div className="small muted">{r.verdict === 'NOT_FOUND' ? '누락' : '보완 필요'}</div></div>)}
          </div>
        </div>
        <div className="card"><CardHead title="요건별 근거 · 원문으로 이동" sub="요건을 누르면 제출 자료의 해당 위치가 열려요"/><EvidenceList results={an.results}/></div>
      </div>
      {toast}
    </>);
}
