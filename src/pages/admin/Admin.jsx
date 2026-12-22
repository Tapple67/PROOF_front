import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getApplications, getChurnRisks, getCompanies, getCompanyRegCert, getPushSummary, getQueue, getReports, handleReport, postingOf, retryAnalysis, reviewCompany, runChurnScore, sendAdminPush } from '../../api/api';
import { getPostingPage } from '../../api/postingApi';
import { MessageSlot, PageHead, StableLabel, useLoad, useToast } from '../../components/ui';
import './admin.css';
const Num = ({ label, value, color, sub }) => (<div className="card"><div className="small muted">{label}</div><div className="rate mid" style={{ color }}>{value}</div>{sub && <div className="small muted">{sub}</div>}</div>);
// 숫자 카드 — 값을 못 얻으면 '-'로 두고, to가 있으면 카드 전체가 바로가기가 된다
function Stat({ label, value, sub, tone, to }) {
    const body = (<>
      <span className="adm-stat-label">{label}</span>
      <b className={`adm-stat-num ${value == null ? 'none' : tone ?? ''}`}>{value ?? '-'}</b>
      <span className="adm-stat-sub">{sub}{to && <span aria-hidden="true"> →</span>}</span>
    </>);
    return to ? <Link to={to} className="adm-stat link">{body}</Link> : <div className="adm-stat">{body}</div>;
}
// A01 · 대시보드 — 실제 API로 셀 수 있는 값만 보여 주고, 집계 API가 없는 값은 '-'로 둔다
export function Dashboard() {
    const [pending, pendingError] = useApi(() => getCompanies({ status: 'PENDING', page: 0, size: 5 }), []);
    const [received, receivedError] = useApi(() => getReports({ status: 'RECEIVED', page: 0, size: 5 }), []);
    const [inProgress] = useApi(() => getReports({ status: 'IN_PROGRESS', page: 0, size: 1 }), []);
    const [open] = useApi(() => getPostingPage(0, 1), []);
    const loginError = [pendingError, receivedError].find(e => e && (e.status === 401 || e.status === 403));
    return (<>
      <PageHead title="대시보드" desc="지금 처리할 일을 확인하고 바로 이동해요"/>
      {loginError && <div style={{ marginBottom: 16 }}><LoadError error={loginError}/></div>}
      <div className="adm-stats">
        <Stat label="승인 대기 기업" value={pending?.totalElements} sub="기업 가입 승인" tone="warn" to="/a/companies"/>
        <Stat label="접수된 신고" value={received?.totalElements} sub="신고 처리" tone="danger" to="/a/reports"/>
        <Stat label="처리 중인 신고" value={inProgress?.totalElements} sub="신고 처리" to="/a/reports"/>
        <Stat label="게시 중인 공고" value={open?.page?.totalElements} sub="구직자에게 보이는 공고"/>
        {/* 전체 지원 수 · 분석 큐는 관리자용 집계 API가 아직 없어 값을 만들지 않는다 */}
        <Stat label="전체 지원" sub="집계 API 준비 중"/>
        <Stat label="분석 대기" sub="집계 API 준비 중"/>
      </div>
      <div className="adm-two">
        <section className="pf-card">
          <div className="adm-card-head"><h2>승인 대기 기업</h2><Link to="/a/companies" className="pf-link">전체 보기 →</Link></div>
          {pendingError ? <p className="muted small">-</p> : !pending ? <p className="muted small">불러오는 중이에요.</p> : pending.content.length === 0 ? <p className="adm-empty">승인을 기다리는 기업이 없어요.</p> : (<ul className="adm-mini">
              {pending.content.map(c => (<li key={c.companyId}><Link to="/a/companies">
                  <span className="t"><b>{c.name || '-'}</b><small>{c.businessRegNo || '-'} · {c.applicant?.name || '-'}</small></span>
                  <span className="small muted">{fmt(c.createdAt)}</span>
                </Link></li>))}
            </ul>)}
        </section>
        <section className="pf-card">
          <div className="adm-card-head"><h2>새로 접수된 신고</h2><Link to="/a/reports" className="pf-link">전체 보기 →</Link></div>
          {receivedError ? <p className="muted small">-</p> : !received ? <p className="muted small">불러오는 중이에요.</p> : received.content.length === 0 ? <p className="adm-empty">새로 접수된 신고가 없어요.</p> : (<ul className="adm-mini">
              {received.content.map(r => (<li key={r.reportId}><Link to="/a/reports">
                  <span className="t"><b>{r.targetTitle ?? '(삭제된 대상)'}</b><small>{TARGET[r.targetType] ?? '-'} · {r.reason || '-'}</small></span>
                  <span className="small muted">{fmt(r.createdAt)}</span>
                </Link></li>))}
            </ul>)}
        </section>
      </div>
    </>);
}
// 실제 백엔드에서 불러오는 목록 — 오류(로그인 필요 · 권한 없음 등)도 함께 돌려준다
function useApi(fn, deps) {
    const [state, setState] = useState({ data: null, error: null });
    const [tick, setTick] = useState(0);
    useEffect(() => {
        let alive = true;
        fn().then(data => alive && setState({ data, error: null }))
            .catch(error => alive && setState({ data: null, error }));
        return () => { alive = false; };
    }, [...deps, tick]); // eslint-disable-line
    return [state.data, state.error, () => setTick(t => t + 1), (data) => setState({ data, error: null })];
}
function LoadError({ error }) {
    const needLogin = error.status === 401 || error.status === 403;
    return (<div className="pf-card"><p style={{ color: 'var(--red)', margin: 0 }}>{error.message}</p>
      {needLogin && <p className="small muted" style={{ marginTop: 8 }}>관리자 계정으로 로그인해야 실제 데이터를 볼 수 있어요. <Link to="/login" style={{ textDecoration: 'underline' }}>로그인</Link></p>}
    </div>);
}
const fmt = (t) => (t ? t.slice(0, 16).replace('T', ' ') : '-');
const TARGET = { POSTING: '공고', ANALYSIS: '분석 결과' };
function Pager({ page, onPage }) {
    if (!page || page.totalPages <= 1)
        return null;
    return (<div className="row small" style={{ justifyContent: 'center', marginTop: 14 }}>
      <button className="btn" disabled={page.page === 0} onClick={() => onPage(page.page - 1)}>이전</button>
      <span className="muted">{page.page + 1} / {page.totalPages} · 전체 {page.totalElements}건</span>
      <button className="btn" disabled={page.page + 1 >= page.totalPages} onClick={() => onPage(page.page + 1)}>다음</button>
    </div>);
}
// 상태 탭 — 공통 pf-filter 모양
function FilterTabs({ items, value, onChange, label }) {
    return (<div className="pf-filter pf-chips" role="group" aria-label={label}>
      {items.map(([k, l]) => <button key={k} type="button" className="btn" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}
    </div>);
}
// A02 · 기업 가입 승인 — 왼쪽 신청 목록, 오른쪽 상세(사업자등록증 미리보기 · 승인 · 반려)
const APPROVAL = { PENDING: ['승인 대기', 'b-yellow'], APPROVED: ['승인', 'b-green'], REJECTED: ['반려', 'b-red'] };
const approvalOf = (s) => APPROVAL[s] ?? [s || '-', 'b-gray'];
export function Companies() {
    const [status, setStatus] = useState('PENDING');
    const [keyword, setKeyword] = useState('');
    const [search, setSearch] = useState('');
    const [pageNo, setPageNo] = useState(0);
    const [page, error, , setPage] = useApi(() => getCompanies({ status, keyword: search, page: pageNo, size: 20 }), [status, search, pageNo]);
    const [selectedId, setSelectedId] = useState(null);
    const [rejecting, setRejecting] = useState(false); // 반려 사유를 쓰는 중인지
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [toast, show] = useToast();
    const [certLoading, setCertLoading] = useState(false); // 등록증을 새 창으로 여는 중인지
    const [preview, setPreview] = useState(null); // 고른 기업의 등록증 미리보기 { url, image } · { error }
    const selected = page?.content.find(c => c.companyId === selectedId) ?? null;
    // 기업을 고르면 등록증을 받아 오른쪽 패널에 바로 보여 준다
    useEffect(() => {
        setPreview(null);
        if (selectedId == null)
            return;
        let alive = true;
        let url = null;
        getCompanyRegCert(selectedId)
            .then(blob => {
                if (!alive)
                    return;
                url = URL.createObjectURL(blob);
                setPreview({ url, image: blob.type.startsWith('image/') });
            })
            .catch(err => alive && setPreview({ error: err.message }));
        return () => {
            alive = false;
            if (url)
                URL.revokeObjectURL(url);
        };
    }, [selectedId]);
    const select = (c) => {
        setSelectedId(c.companyId);
        setRejecting(false);
        setNote('');
    };
    // 사업자등록증 새 창으로 보기 — 토큰을 붙여 파일을 받아 새 창에 띄운다 (<a href>로 열면 토큰이 안 붙는다).
    // 팝업 차단을 피하려고 클릭하자마자 빈 창을 먼저 열고, 파일을 받으면 그 창의 주소를 바꾼다
    const openRegCert = async (c) => {
        const win = window.open('', '_blank');
        if (win) {
            win.opener = null;
            win.document.title = '사업자등록증';
            win.document.body.textContent = '사업자등록증을 불러오는 중…';
        }
        setCertLoading(true);
        try {
            const url = URL.createObjectURL(await getCompanyRegCert(c.companyId));
            if (win) {
                win.location.href = url;
            } else {
                window.open(url, '_blank');
            }
            setTimeout(() => URL.revokeObjectURL(url), 60_000); // 새 창이 다 읽은 뒤 해제
        } catch (err) {
            win?.close();
            show(`등록증: ${err.message}`);
        } finally {
            setCertLoading(false);
        }
    };
    const review = async (c, approvalStatus) => {
        setBusy(true);
        try {
            const r = await reviewCompany(c.companyId, approvalStatus, approvalStatus === 'REJECTED' ? note : null);
            // 응답으로 그 줄만 갱신
            setPage({ ...page, content: page.content.map(x => x.companyId === r.companyId ? { ...x, ...r } : x) });
            setRejecting(false);
            setNote('');
            show(approvalStatus === 'APPROVED' ? `${c.name} 승인 완료` : `${c.name} 반려 완료`);
        } catch (err) {
            show(err.message);
        } finally {
            setBusy(false);
        }
    };
    return (<>
      <PageHead title="기업 가입 승인" desc="사업자등록증을 확인하고 승인하면 공고를 게시할 수 있어요"/>
      <div className="row" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        <FilterTabs label="승인 상태" value={status} onChange={k => { setStatus(k); setPageNo(0); }} items={[['PENDING', '승인 대기'], ['APPROVED', '승인'], ['REJECTED', '반려'], ['ALL', '전체']]}/>
        <span className="spacer"/>
        <form className="row" onSubmit={e => { e.preventDefault(); setSearch(keyword.trim()); setPageNo(0); }}>
          <input className="input" style={{ width: 240 }} placeholder="회사명 · 사업자등록번호" value={keyword} onChange={e => setKeyword(e.target.value)}/>
          <button className="btn">검색</button>
        </form>
      </div>
      {error ? <LoadError error={error}/> : !page ? null : (<div className="adm-master">
        <section className="pf-card adm-list" aria-label="가입 신청 목록">
          {page.content.length === 0 ? <p className="adm-empty">해당하는 신청이 없어요.</p> : page.content.map(c => {
                const [label, badge] = approvalOf(c.approvalStatus);
                return (<button key={c.companyId} type="button" className={`adm-item ${selectedId === c.companyId ? 'on' : ''}`} aria-pressed={selectedId === c.companyId} onClick={() => select(c)}>
                  <span className="t"><b>{c.name || '-'}</b><small>{c.businessRegNo || '-'} · {c.applicant?.name || '-'} · {fmt(c.createdAt)}</small></span>
                  <span className={`badge ${badge}`}>{label}</span>
                </button>);
            })}
          <Pager page={page} onPage={setPageNo}/>
        </section>
        <aside className="pf-card adm-detail" aria-label="기업 상세">
          {!selected ? <p className="adm-empty">왼쪽 목록에서 기업을 고르면 신청 정보와 사업자등록증을 여기서 확인할 수 있어요.</p> : (<>
            <div className="adm-card-head"><h2>{selected.name || '-'}</h2><span className={`badge ${approvalOf(selected.approvalStatus)[1]}`}>{approvalOf(selected.approvalStatus)[0]}</span></div>
            <dl className="kv">
              <dt>사업자등록번호</dt><dd>{selected.businessRegNo || '-'}</dd>
              <dt>업종</dt><dd>{selected.industry || '-'}</dd>
              <dt>신청자</dt><dd>{selected.applicant?.name || '-'}</dd>
              <dt>이메일</dt><dd>{selected.applicant?.email || '-'}</dd>
              <dt>신청일</dt><dd>{fmt(selected.createdAt)}</dd>
              <dt>검토일</dt><dd>{fmt(selected.reviewedAt)}</dd>
              {selected.reviewNote && <><dt>반려 사유</dt><dd>{selected.reviewNote}</dd></>}
            </dl>
            <div className="adm-cert">
              <div className="row"><b className="small">사업자등록증</b><span className="spacer"/>
                <button type="button" className="pf-link" disabled={certLoading} onClick={() => openRegCert(selected)}><StableLabel labels={['새 창에서 보기', '여는 중…']} current={certLoading ? '여는 중…' : '새 창에서 보기'}/></button></div>
              <div className="adm-cert-view">
                {!preview ? <span className="small muted">불러오는 중이에요.</span>
                    : preview.error ? <span className="small" style={{ color: 'var(--red)' }}>{preview.error}</span>
                        : preview.image ? <img src={preview.url} alt={`${selected.name} 사업자등록증`}/>
                            : <iframe src={preview.url} title={`${selected.name} 사업자등록증`}/>}
              </div>
            </div>
            {selected.approvalStatus === 'PENDING' && (!rejecting ? (<div className="adm-acts">
                <button type="button" className="btn danger pf-btn" disabled={busy} onClick={() => { setRejecting(true); setNote(''); }}>반려</button>
                <button type="button" className="btn primary pf-btn" disabled={busy} onClick={() => review(selected, 'APPROVED')}>승인</button>
              </div>) : (<div className="adm-reject">
                <input className="input" placeholder="반려 사유 (필수)" value={note} onChange={e => setNote(e.target.value)} maxLength={500} autoFocus/>
                <div className="adm-acts">
                  <button type="button" className="btn pf-btn" onClick={() => setRejecting(false)}>취소</button>
                  <button type="button" className="btn danger pf-btn" disabled={busy} onClick={() => review(selected, 'REJECTED')}>반려 확정</button>
                </div>
              </div>))}
          </>)}
        </aside>
      </div>)}
      {toast}
    </>);
}
// A03 · 신고 처리 — 왼쪽 신고 목록, 오른쪽 상세 · 처리(공고 신고는 공고 비공개 선택)
const REPORT_STATUS = { RECEIVED: ['접수', 'b-red'], IN_PROGRESS: ['처리 중', 'b-yellow'], DONE: ['처리 완료', 'b-green'] };
const reportStatusOf = (s) => REPORT_STATUS[s] ?? [s || '-', 'b-gray'];
// 신고 한 건 처리 폼 — 처리 내용(완료 시 필수) · 공고 비공개(공고 신고만)
function ReportHandle({ report, onDone }) {
    const [note, setNote] = useState('');
    const [hide, setHide] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState(null);
    const send = async (status) => {
        setBusy(true);
        setErr(null);
        try {
            onDone(await handleReport(report.reportId, { status, handleNote: note.trim(), hideTarget: report.targetType === 'POSTING' && hide }));
        } catch (e) {
            setErr(e.message);
        } finally {
            setBusy(false);
        }
    };
    return (<div className="adm-handle">
      <b className="small">처리하기</b>
      <input className="input" placeholder="처리 내용 (처리 완료 시 필수)" value={note} onChange={e => setNote(e.target.value)} maxLength={500}/>
      {report.targetType === 'POSTING' && <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)}/>공고 비공개</label>}
      <div className="adm-acts">
        {report.status === 'RECEIVED' && <button type="button" className="btn pf-btn" disabled={busy} onClick={() => send('IN_PROGRESS')}>처리 중으로</button>}
        <button type="button" className="btn primary pf-btn" disabled={busy || !note.trim()} onClick={() => send('DONE')}>처리 완료</button>
      </div>
      <MessageSlot>{err && <p role="alert" style={{ color: 'var(--red)' }}>{err}</p>}</MessageSlot>
    </div>);
}
export function Reports() {
    const [status, setStatus] = useState('');
    const [targetType, setTargetType] = useState('');
    const [pageNo, setPageNo] = useState(0);
    const [page, error, , setPage] = useApi(() => getReports({ status, targetType, page: pageNo, size: 20 }), [status, targetType, pageNo]);
    const [selectedId, setSelectedId] = useState(null);
    const [toast, show] = useToast();
    const selected = page?.content.find(r => r.reportId === selectedId) ?? null;
    return (<>
      <PageHead title="신고 처리" desc="공고와 분석 결과에 대한 신고를 확인하고 처리해요"/>
      <div className="row" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        <FilterTabs label="처리 상태" value={status} onChange={k => { setStatus(k); setPageNo(0); }} items={[['', '전체'], ['RECEIVED', '접수'], ['IN_PROGRESS', '처리 중'], ['DONE', '처리 완료']]}/>
        <span className="spacer"/>
        <select className="input" style={{ width: 160 }} aria-label="신고 대상" value={targetType} onChange={e => { setTargetType(e.target.value); setPageNo(0); }}>
          <option value="">대상 전체</option><option value="POSTING">공고</option><option value="ANALYSIS">분석 결과</option>
        </select>
      </div>
      {error ? <LoadError error={error}/> : !page ? null : (<div className="adm-master">
        <section className="pf-card adm-list" aria-label="신고 목록">
          {page.content.length === 0 ? <p className="adm-empty">해당하는 신고가 없어요.</p> : page.content.map(r => {
                const [label, badge] = reportStatusOf(r.status);
                return (<button key={r.reportId} type="button" className={`adm-item ${selectedId === r.reportId ? 'on' : ''}`} aria-pressed={selectedId === r.reportId} onClick={() => setSelectedId(r.reportId)}>
                  <span className="t"><b><span className="badge b-gray">{TARGET[r.targetType] ?? '-'}</span> {r.targetTitle ?? '(삭제된 대상)'}</b><small>{r.reason || '-'} · {r.reporter?.name || '-'} · {fmt(r.createdAt)}</small></span>
                  <span className={`badge ${badge}`}>{label}</span>
                </button>);
            })}
          <Pager page={page} onPage={setPageNo}/>
        </section>
        <aside className="pf-card adm-detail" aria-label="신고 상세">
          {!selected ? <p className="adm-empty">왼쪽 목록에서 신고를 고르면 내용을 확인하고 여기서 처리할 수 있어요.</p> : (<>
            <div className="adm-card-head"><h2>{selected.targetTitle ?? '(삭제된 대상)'}</h2><span className={`badge ${reportStatusOf(selected.status)[1]}`}>{reportStatusOf(selected.status)[0]}</span></div>
            <dl className="kv">
              <dt>대상</dt><dd>{TARGET[selected.targetType] ?? '-'}</dd>
              <dt>사유</dt><dd>{selected.reason || '-'}</dd>
              <dt>신고자 메모</dt><dd>{selected.memo || '-'}</dd>
              <dt>신고자</dt><dd>{selected.reporter?.name || '-'}</dd>
              <dt>신고 일시</dt><dd>{fmt(selected.createdAt)}</dd>
              {selected.handleNote && <><dt>처리 내용</dt><dd>{selected.handleNote} · {fmt(selected.handledAt)}</dd></>}
            </dl>
            {selected.status !== 'DONE' && <ReportHandle key={selected.reportId} report={selected} onDone={(res) => {
                    // 응답으로 그 줄만 갱신
                    setPage({ ...page, content: page.content.map(x => x.reportId === res.reportId ? { ...x, ...res } : x) });
                    show(res.status === 'DONE' ? (res.targetHidden ? '처리 완료 · 공고를 비공개로 바꿨어요' : '처리 완료') : '처리 중으로 바꿨어요');
                }}/>}
          </>)}
        </aside>
      </div>)}
      {toast}
    </>);
}
// A05 · 지원 내역 · 제출본 (ADM-13)
export function AdminApplications() {
    const [apps] = useLoad(getApplications);
    if (!apps)
        return null;
    return (<>
      <PageHead title="지원 내역 · 제출본" desc="모든 지원의 고정된 제출본을 확인해요"/>
      <div className="card"><table className="table"><thead><tr><th>기업 · 공고</th><th>지원자</th><th>매칭률</th><th>상태</th><th>제출일시</th><th>분석</th></tr></thead>
        <tbody>{apps.map(a => {
            const p = postingOf(a.postingId);
            return (<tr key={a.applicationId}><td>{p.orgName} · {p.title}</td><td><b>{a.userName}</b></td><td>{a.matchRate}%</td><td>{a.status}</td><td>{a.submittedAt}</td><td className="muted">#{a.analysisId}</td></tr>);
        })}</tbody></table></div>
    </>);
}
// A06 · 분석 큐 · 재시도 (ADM-14 · 15)
export function Queue() {
    const [q, reload] = useLoad(getQueue);
    const [filter, setFilter] = useState('ALL');
    if (!q)
        return null;
    const label = { QUEUED: ['대기', 'b-gray'], RUNNING: ['분석 중', 'b-blue'], RETRYING: ['재시도 중', 'b-yellow'], FAILED: ['실패', 'b-red'], DONE: ['완료', 'b-green'] };
    const list = q.filter(x => filter === 'ALL' || x.status === filter);
    return (<>
      <PageHead title="분석 큐 · 재시도" desc="분석 요청은 작업 큐로 처리하고, 실패하면 최대 3번 재시도해요"/>
      <div className="grid-4" style={{ marginBottom: 18 }}>
        <Num label="대기" value={`${q.filter(x => x.status === 'QUEUED').length}건`} color="var(--ink)"/>
        <Num label="처리 중" value={`${q.filter(x => ['RUNNING', 'RETRYING'].includes(x.status)).length}건`} color="var(--blue)"/>
        <Num label="오늘 완료" value="312건" color="var(--green)"/>
        <Num label="오늘 실패" value={`${q.filter(x => x.status === 'FAILED').length}건`} color="var(--red)"/>
      </div>
      <div className="tabs">{['ALL', 'QUEUED', 'RUNNING', 'RETRYING', 'FAILED'].map(s => <button key={s} className={`tab ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>{s === 'ALL' ? '전체' : label[s][0]}</button>)}</div>
      <div className="card"><table className="table"><thead><tr><th>분석</th><th>요청자</th><th>공고</th><th>상태</th><th>단계</th><th>시도</th><th>실패 사유</th><th>요청</th><th></th></tr></thead>
        <tbody>{list.map(x => (<tr key={x.analysisId}><td>#{x.analysisId}</td><td>{x.user}</td><td>{x.posting}</td><td><span className={`badge ${label[x.status][1]}`}>{label[x.status][0]}</span></td>
            <td className="small">{x.step}</td><td>{x.attempt} / 3</td><td className="small" style={{ color: 'var(--red)' }}>{x.error}</td><td>{x.requestedAt}</td>
            <td>{x.status === 'FAILED' && <button className="btn primary" onClick={async () => { await retryAnalysis(x.analysisId); reload(); }}>재시도</button>}</td></tr>))}</tbody></table></div>
    </>);
}

// 이탈 위험 회원 — 매일 15:10 채점 결과 (행동 로그 → 특징 6개 → 모델). 점수는 확률이 아니라 순서로만 본다
const topPct = (rank) => `상위 ${Math.max(1, Math.round((1 - rank) * 100))}%`;
export function ChurnRisks() {
    const [date, setDate] = useState('');
    const [data, error, reload] = useApi(() => getChurnRisks({ date, limit: 100 }), [date]);
    const [busy, setBusy] = useState(false);
    const [picked, setPicked] = useState([]);
    const [toast, show] = useToast();
    const navigate = useNavigate();
    const users = data?.users ?? [];
    const risky = users.filter(u => u.riskRank > 0.9);
    const toggle = (id) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
    const score = async () => {
        setBusy(true);
        try {
            const r = await runChurnScore();
            show(`${r.scored}명 채점 · 위험 ${r.risky}명 · 푸시 ${r.pushed}명`);
            setDate('');
            reload();
        } catch (e) {
            show(e.message);
        } finally {
            setBusy(false);
        }
    };
    return (<>
      <PageHead title="이탈 위험 회원" desc="최근 7일 안에 활동한 개인 회원을 매일 15:10에 채점해요. 점수는 확률이 아니라 위험한 순서를 보는 값이에요"/>
      <div className="row" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <span className="small muted">채점일</span>
        <input className="input" type="date" style={{ width: 170 }} aria-label="채점일" value={date || data?.scoredOn || ''} onChange={e => { setDate(e.target.value); setPicked([]); }}/>
        <span className="spacer"/>
        <button type="button" className="btn pf-btn" disabled={busy} onClick={score}><StableLabel labels={['지금 채점하기', '채점 중…']} current={busy ? '채점 중…' : '지금 채점하기'}/></button>
        <button type="button" className="btn primary pf-btn" disabled={picked.length === 0} onClick={() => navigate('/a/push', { state: { userIds: picked } })}>고른 {picked.length}명에게 푸시</button>
      </div>
      {error ? <LoadError error={error}/> : !data ? null : (<>
        <div className="adm-stats" style={{ marginBottom: 16 }}>
          <div className="adm-stat"><span className="adm-stat-label">채점한 회원</span><b className={`adm-stat-num ${users.length ? '' : 'none'}`}>{users.length}</b><span className="adm-stat-sub">{data.scoredOn ? `${data.scoredOn} 기준` : '아직 채점 기록이 없어요'}</span></div>
          <div className="adm-stat"><span className="adm-stat-label">위험 상위 10%</span><b className={`adm-stat-num ${risky.length ? 'danger' : 'none'}`}>{risky.length}</b><span className="adm-stat-sub">이탈 방지 푸시 대상</span></div>
          <div className="adm-stat"><span className="adm-stat-label">푸시 보냄</span><b className="adm-stat-num">{users.filter(u => u.pushedAt).length}</b><span className="adm-stat-sub">같은 회원에게는 7일에 한 번</span></div>
        </div>
        <div className="pf-card">
          {users.length === 0 ? <p className="adm-empty">채점한 회원이 없어요. 회원 행동 로그가 쌓이면 다음 채점부터 보여요.</p> : (
            <table className="table"><thead><tr><th style={{ width: 36 }}></th><th>회원</th><th>위험 순위</th><th>점수</th><th>이유</th><th>푸시</th></tr></thead>
              <tbody>{users.map(u => (<tr key={u.userId}>
                <td><input type="checkbox" aria-label={`${u.name ?? u.userId} 고르기`} checked={picked.includes(u.userId)} onChange={() => toggle(u.userId)}/></td>
                <td><b>{u.name ?? '(탈퇴한 회원)'}</b> <span className="small muted">#{u.userId}</span></td>
                <td><span className={`badge ${u.riskRank > 0.9 ? 'b-red' : u.riskRank > 0.7 ? 'b-yellow' : 'b-gray'}`}>{topPct(u.riskRank)}</span></td>
                <td className="small">{u.score.toFixed(3)}</td>
                <td className="small">{u.reasons.length ? u.reasons.join(' · ') : '-'}</td>
                <td className="small muted">{u.pushedAt ?? '-'}</td>
              </tr>))}</tbody></table>)}
        </div>
      </>)}
      {toast}
    </>);
}

// 푸시 보내기 — 받는 사람(전체 · 이탈 위험 회원 · 고른 회원) · 제목 · 본문
const PUSH_TARGETS = [['ALL', '앱을 쓰는 모든 회원'], ['CHURN_RISK', '이탈 위험 회원 (최근 채점 상위 10%)'], ['USERS', '고른 회원']];
export function PushSend() {
    const { state } = useLocation();
    const presetIds = state?.userIds ?? [];
    const [target, setTarget] = useState(presetIds.length ? 'USERS' : 'ALL');
    const [emails, setEmails] = useState('');
    const [userIds, setUserIds] = useState(presetIds);
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState(null);
    const [err, setErr] = useState(null);
    const [summary] = useApi(() => getPushSummary(), []);
    const emailList = emails.split(/[\s,;]+/).map(e => e.trim()).filter(Boolean);
    const noReceiver = target === 'USERS' && emailList.length === 0 && userIds.length === 0;
    const canSend = title.trim() && body.trim() && !noReceiver && !busy;
    const send = async () => {
        const who = target === 'USERS' ? `고른 회원 ${userIds.length + emailList.length}명` : PUSH_TARGETS.find(([k]) => k === target)[1];
        if (!window.confirm(`${who}에게 푸시를 보낼까요?\n\n${title.trim()}\n${body.trim()}`))
            return;
        setBusy(true);
        setErr(null);
        setResult(null);
        try {
            setResult(await sendAdminPush({ target, userIds: target === 'USERS' ? userIds : [], emails: target === 'USERS' ? emailList : [], title: title.trim(), body: body.trim() }));
        } catch (e) {
            setErr(e.message);
        } finally {
            setBusy(false);
        }
    };
    return (<>
      <PageHead title="푸시 보내기" desc={`앱에 기기를 등록한 회원에게 알림을 보내요${summary ? ` · 지금 기기 등록 회원 ${summary.usersWithToken}명` : ''}`}/>
      <div className="adm-two" style={{ marginTop: 0 }}>
        <section className="pf-card adm-push" aria-label="푸시 작성">
          <b className="small">받는 사람</b>
          <div className="adm-push-targets" role="radiogroup" aria-label="받는 사람">
            {PUSH_TARGETS.map(([k, l]) => (<label key={k} className="row small" style={{ gap: 6 }}><input type="radio" name="push-target" checked={target === k} onChange={() => setTarget(k)}/>{l}</label>))}
          </div>
          {target === 'USERS' && (<>
            {userIds.length > 0 && <div className="row small" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className="muted">이탈 위험 화면에서 고른 회원</span>{userIds.map(id => <span key={id} className="badge b-gray">#{id}</span>)}
              <button type="button" className="pf-link" onClick={() => setUserIds([])}>비우기</button></div>}
            <textarea className="input" rows={3} placeholder="받는 회원 이메일 (쉼표 · 줄바꿈으로 여러 명)" value={emails} onChange={e => setEmails(e.target.value)}/>
          </>)}
          <b className="small">제목</b>
          <input className="input" maxLength={50} placeholder="예: 새 공고가 올라왔어요" value={title} onChange={e => setTitle(e.target.value)}/>
          <b className="small">본문 <span className="muted">({body.length}/200)</span></b>
          <textarea className="input" rows={4} maxLength={200} placeholder="알림에 보일 내용" value={body} onChange={e => setBody(e.target.value)}/>
          <div className="adm-acts"><button type="button" className="btn primary pf-btn" disabled={!canSend} onClick={send}><StableLabel labels={['보내기', '보내는 중…']} current={busy ? '보내는 중…' : '보내기'}/></button></div>
          <MessageSlot>{err && <p role="alert" style={{ color: 'var(--red)' }}>{err}</p>}</MessageSlot>
        </section>
        <aside className="pf-card adm-push" aria-label="미리보기 · 결과">
          <b className="small">휴대폰 알림 미리보기</b>
          <div className="adm-push-preview"><span className="small muted">PROOF · 지금</span><b>{title.trim() || '제목'}</b><span>{body.trim() || '본문'}</span></div>
          {result && (<dl className="kv">
            <dt>받는 사람</dt><dd>{result.targetUsers}명</dd>
            <dt>보냄</dt><dd>{result.pushedUsers}명 (기기 {result.sent}대)</dd>
            <dt>기기 없음</dt><dd>{result.noToken}명</dd>
            {result.removedTokens > 0 && <><dt>지운 기기</dt><dd>{result.removedTokens}대 (앱 삭제 등)</dd></>}
            {result.unknownEmails.length > 0 && <><dt>없는 이메일</dt><dd>{result.unknownEmails.join(', ')}</dd></>}
          </dl>)}
        </aside>
      </div>
    </>);
}


// 서버 상태 — Prometheus가 모은 지표를 Grafana 대시보드(PROOF 서버 상태)로 그려 여기 넣는다
// Grafana 주소는 VITE_GRAFANA_URL (기본 http://localhost:3000). 켜기: PROOF_back에서 docker compose up -d prometheus grafana
const GRAFANA_URL = (import.meta.env.VITE_GRAFANA_URL || 'http://localhost:3000').replace(/\/$/, '');
const GRAFANA_DASHBOARD = 'proof-server';
const RANGES = [['now-15m', '15분'], ['now-1h', '1시간'], ['now-6h', '6시간'], ['now-24h', '24시간']];
export function ServerStatus() {
    const [range, setRange] = useState('now-15m');
    const [reachable, setReachable] = useState(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        setReachable(null);
        // 다른 출처라 응답 내용은 못 읽지만(no-cors), 연결이 되는지는 알 수 있다
        fetch(`${GRAFANA_URL}/api/health`, { mode: 'no-cors', cache: 'no-store' })
            .then(() => active && setReachable(true))
            .catch(() => active && setReachable(false));
        return () => { active = false; };
    }, [attempt]);
    const query = `orgId=1&from=${range}&to=now&refresh=10s&theme=light`;
    const embed = `${GRAFANA_URL}/d/${GRAFANA_DASHBOARD}/?${query}&kiosk`;
    const full = `${GRAFANA_URL}/d/${GRAFANA_DASHBOARD}/?${query}`;
    return (<>
      <PageHead title="서버 상태" desc="Spring · Python 서버의 응답 시간, 스레드 풀 대기열, Gemini 호출을 10초마다 모아 보여 줘요 (Prometheus · Grafana)">
        <a className="btn pf-btn" href={full} target="_blank" rel="noreferrer">Grafana에서 크게 보기</a>
      </PageHead>
      <div className="tabs" role="group" aria-label="볼 기간">
        {RANGES.map(([value, label]) => <button key={value} type="button" className={`tab ${range === value ? 'on' : ''}`} aria-pressed={range === value} onClick={() => setRange(value)}>최근 {label}</button>)}
      </div>
      {reachable === false ? (
        <div className="pf-card adm-monitor-off">
          <h2>Grafana에 연결하지 못했어요</h2>
          <p className="small muted">지표 서버가 꺼져 있어요. PROOF_back 폴더에서 아래 명령으로 켠 뒤 다시 확인해 주세요.</p>
          <code className="adm-monitor-cmd">docker compose up -d prometheus grafana</code>
          <div className="adm-acts"><button type="button" className="btn primary pf-btn" onClick={() => setAttempt(n => n + 1)}>다시 확인</button></div>
        </div>
      ) : reachable ? (
        <iframe key={range} className="adm-monitor" src={embed} title="PROOF 서버 상태 대시보드"/>
      ) : <div className="pf-card adm-monitor-wait small muted">Grafana에 연결하는 중…</div>}
    </>);
}
