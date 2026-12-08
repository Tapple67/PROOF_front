import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApplications, getCompanies, getCompanyRegCert, getQueue, getReports, handleReport, postingOf, retryAnalysis, reviewCompany } from '../../api/api';
import { CardHead, PageHead, useLoad, useToast } from '../../components/ui';
const Num = ({ label, value, color, sub }) => (<div className="card"><div className="small muted">{label}</div><div className="rate mid" style={{ color }}>{value}</div>{sub && <div className="small muted">{sub}</div>}</div>);
// A01 · 대시보드 · 운영 통계 (ADM-01)
export function Dashboard() {
    const [q] = useLoad(getQueue);
    const [toast, show] = useToast();
    return (<>
      <PageHead title="대시보드 · 운영 통계"><button className="btn" onClick={() => show('운영 통계를 내려받아요 (ADM-02, 2차)')}>운영 통계 내려받기</button></PageHead>
      <div className="grid-4">
        <Num label="전체 지원" value="128건" color="var(--navy)" sub="이번 주 +23"/>
        <Num label="기업 승인 대기" value="3건" color="var(--yellow)"/>
        <Num label="처리할 신고" value="2건" color="var(--red)"/>
        <Num label="게시 중인 공고" value="1,284건" color="var(--blue)" sub="고용24 수집 포함"/>
      </div>
      <div className="split" style={{ marginTop: 18 }}>
        <div className="card"><CardHead title="지원 현황" sub="최근 7일"/>
          <table className="table"><thead><tr><th>기업 · 공고</th><th>지원</th><th>평균 매칭률</th><th>면접 제안</th></tr></thead><tbody>
            <tr><td>모노랩스 · 신입 백엔드</td><td>12</td><td>65%</td><td>2</td></tr><tr><td>오르빗테크 · 주니어 서버</td><td>9</td><td>68%</td><td>3</td></tr><tr><td>웨이브웍스 · 플랫폼</td><td>7</td><td>57%</td><td>1</td></tr>
          </tbody></table><Link to="/a/applications" className="small" style={{ fontWeight: 700 }}>지원 내역 전체 →</Link></div>
        <div className="card"><CardHead title="분석 큐" sub="지금 · 동시 처리 4건"/>
          <dl className="kv"><dt>대기</dt><dd><b>{q?.filter(x => x.status === 'QUEUED').length ?? 0}건</b></dd><dt>처리 중</dt><dd><b>{q?.filter(x => x.status === 'RUNNING' || x.status === 'RETRYING').length ?? 0}건</b></dd><dt>오늘 완료</dt><dd><b>312건</b></dd><dt>오늘 실패</dt><dd><b>3건 · 재시도 후 1건</b></dd></dl>
          <Link to="/a/queue" className="small" style={{ fontWeight: 700, display: 'block', marginTop: 12 }}>큐 모니터링 →</Link></div>
      </div>
      {toast}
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
    return (<div className="card"><p style={{ color: 'var(--red)' }}>{error.message}</p>
      {needLogin && <p className="small muted" style={{ marginTop: 8 }}>관리자 계정으로 로그인해야 실제 데이터를 볼 수 있어요. <Link to="/login" style={{ textDecoration: 'underline' }}>로그인</Link></p>}
    </div>);
}
const fmt = (t) => (t ? t.slice(0, 16).replace('T', ' ') : '');
function Pager({ page, onPage }) {
    if (!page || page.totalPages <= 1)
        return null;
    return (<div className="row small" style={{ justifyContent: 'center', marginTop: 14 }}>
      <button className="btn" disabled={page.page === 0} onClick={() => onPage(page.page - 1)}>이전</button>
      <span className="muted">{page.page + 1} / {page.totalPages} · 전체 {page.totalElements}건</span>
      <button className="btn" disabled={page.page + 1 >= page.totalPages} onClick={() => onPage(page.page + 1)}>다음</button>
    </div>);
}
// A02 · 기업 가입 승인 — 신청 목록 조회 · 사업자등록증 보기 · 승인 · 반려
const APPROVAL = { PENDING: ['승인 대기', 'b-yellow'], APPROVED: ['승인', 'b-green'], REJECTED: ['반려', 'b-red'] };
export function Companies() {
    const [status, setStatus] = useState('PENDING');
    const [keyword, setKeyword] = useState('');
    const [search, setSearch] = useState('');
    const [pageNo, setPageNo] = useState(0);
    const [page, error, , setPage] = useApi(() => getCompanies({ status, keyword: search, page: pageNo, size: 20 }), [status, search, pageNo]);
    const [rejecting, setRejecting] = useState(null); // 반려 사유를 쓰는 중인 companyId
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [toast, show] = useToast();
    const [cert, setCert] = useState({ loading: null, error: null }); // 등록증을 여는 중인 companyId · 실패한 줄의 오류
    // 사업자등록증 보기 — 토큰을 붙여 파일을 받아 새 창에 띄운다 (<a href>로 열면 토큰이 안 붙는다).
    // 팝업 차단을 피하려고 클릭하자마자 빈 창을 먼저 열고, 파일을 받으면 그 창의 주소를 바꾼다
    const openRegCert = async (c) => {
        const win = window.open('', '_blank');
        if (win) {
            win.opener = null;
            win.document.title = '사업자등록증';
            win.document.body.textContent = '사업자등록증을 불러오는 중…';
        }
        setCert({ loading: c.companyId, error: null });
        try {
            const url = URL.createObjectURL(await getCompanyRegCert(c.companyId));
            if (win) {
                win.location.href = url;
            } else {
                window.open(url, '_blank');
            }
            setTimeout(() => URL.revokeObjectURL(url), 60_000); // 새 창이 다 읽은 뒤 해제
            setCert({ loading: null, error: null });
        } catch (err) {
            win?.close();
            setCert({ loading: null, error: { companyId: c.companyId, message: err.message } });
        }
    };
    const review = async (c, approvalStatus) => {
        setBusy(true);
        try {
            const r = await reviewCompany(c.companyId, approvalStatus, approvalStatus === 'REJECTED' ? note : null);
            // 응답으로 그 줄만 갱신
            setPage({ ...page, content: page.content.map(x => x.companyId === r.companyId ? { ...x, ...r } : x) });
            setRejecting(null);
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
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {[['PENDING', '승인 대기'], ['APPROVED', '승인'], ['REJECTED', '반려'], ['ALL', '전체']].map(([k, l]) => <button key={k} className={`tab ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPageNo(0); }}>{l}</button>)}
        </div>
        <span className="spacer"/>
        <form className="row" onSubmit={e => { e.preventDefault(); setSearch(keyword.trim()); setPageNo(0); }}>
          <input className="input" style={{ width: 240 }} placeholder="회사명 · 사업자등록번호" value={keyword} onChange={e => setKeyword(e.target.value)}/>
          <button className="btn">검색</button>
        </form>
      </div>
      {error ? <LoadError error={error}/> : !page ? null : (<div className="card">
        {page.content.length === 0 ? <p className="muted">해당하는 신청이 없어요.</p> : (<table className="table"><thead><tr><th>기업</th><th>사업자등록번호</th><th>업종</th><th>신청자</th><th>신청일</th><th>상태</th><th></th></tr></thead>
          <tbody>{page.content.map(c => (<tr key={c.companyId}>
              <td><b>{c.name}</b></td><td>{c.businessRegNo}</td><td>{c.industry || '-'}</td>
              <td>{c.applicant ? <>{c.applicant.name}<div className="small muted">{c.applicant.email}</div></> : '-'}</td>
              <td>{fmt(c.createdAt)}</td>
              <td><span className={`badge ${APPROVAL[c.approvalStatus][1]}`}>{APPROVAL[c.approvalStatus][0]}</span>
                {c.reviewNote && <div className="small muted" style={{ marginTop: 4 }}>사유: {c.reviewNote}</div>}
                {c.reviewedAt && <div className="small muted">{fmt(c.reviewedAt)}</div>}</td>
              <td>
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn" disabled={cert.loading === c.companyId} onClick={() => openRegCert(c)}>{cert.loading === c.companyId ? '여는 중…' : '등록증'}</button>
                  {c.approvalStatus === 'PENDING' && rejecting !== c.companyId && <>
                    <button className="btn danger" disabled={busy} onClick={() => { setRejecting(c.companyId); setNote(''); }}>반려</button>
                    <button className="btn primary" disabled={busy} onClick={() => review(c, 'APPROVED')}>승인</button></>}
                </div>
                {cert.error?.companyId === c.companyId && <p className="small" style={{ color: 'var(--red)', marginTop: 6, textAlign: 'right' }}>등록증: {cert.error.message}</p>}
                {rejecting === c.companyId && (<div className="row" style={{ marginTop: 8, justifyContent: 'flex-end' }}>
                    <input className="input" style={{ width: 220 }} placeholder="반려 사유 (필수)" value={note} onChange={e => setNote(e.target.value)} maxLength={500}/>
                    <button className="btn" onClick={() => setRejecting(null)}>취소</button>
                    <button className="btn danger" disabled={busy} onClick={() => review(c, 'REJECTED')}>반려 확정</button>
                  </div>)}
              </td></tr>))}</tbody></table>)}
        <Pager page={page} onPage={setPageNo}/>
      </div>)}
      {toast}
    </>);
}
// A03 · 신고 처리 — 신고 목록 조회 · 처리 중으로 바꾸기 · 처리 완료(공고 신고는 공고 비공개 선택)
const REPORT_STATUS = { RECEIVED: ['접수', 'b-red'], IN_PROGRESS: ['처리 중', 'b-yellow'], DONE: ['처리 완료', 'b-green'] };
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
    return (<div style={{ marginTop: 12 }}>
      <div className="row">
        <input className="input" placeholder="처리 내용 (처리 완료 시 필수)" value={note} onChange={e => setNote(e.target.value)} maxLength={500}/>
        {report.targetType === 'POSTING' && <label className="row small" style={{ gap: 4, whiteSpace: 'nowrap' }}><input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)}/>공고 비공개</label>}
        {report.status === 'RECEIVED' && <button className="btn" disabled={busy} onClick={() => send('IN_PROGRESS')}>처리 중으로</button>}
        <button className="btn primary" disabled={busy || !note.trim()} onClick={() => send('DONE')}>처리 완료</button>
      </div>
      {err && <p className="small" style={{ color: 'var(--red)', marginTop: 6 }}>{err}</p>}
    </div>);
}
export function Reports() {
    const [status, setStatus] = useState('');
    const [targetType, setTargetType] = useState('');
    const [pageNo, setPageNo] = useState(0);
    const [page, error, , setPage] = useApi(() => getReports({ status, targetType, page: pageNo, size: 20 }), [status, targetType, pageNo]);
    const [toast, show] = useToast();
    return (<>
      <PageHead title="신고 처리" desc="공고와 분석 결과에 대한 신고를 확인하고 처리해요"/>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {[['', '전체'], ['RECEIVED', '접수'], ['IN_PROGRESS', '처리 중'], ['DONE', '처리 완료']].map(([k, l]) => <button key={k} className={`tab ${status === k ? 'on' : ''}`} onClick={() => { setStatus(k); setPageNo(0); }}>{l}</button>)}
        </div>
        <span className="spacer"/>
        <select className="input" style={{ width: 160 }} value={targetType} onChange={e => { setTargetType(e.target.value); setPageNo(0); }}>
          <option value="">대상 전체</option><option value="POSTING">공고</option><option value="ANALYSIS">분석 결과</option>
        </select>
      </div>
      {error ? <LoadError error={error}/> : !page ? null : page.content.length === 0 ? <div className="card"><p className="muted">해당하는 신고가 없어요.</p></div> : (<>
        {page.content.map(r => (<div key={r.reportId} className="card">
            <div className="row"><span className="badge b-gray">{r.targetType === 'POSTING' ? '공고' : '분석 결과'}</span><b>{r.targetTitle ?? '(삭제된 대상)'}</b><span className="spacer"/><span className={`badge ${REPORT_STATUS[r.status][1]}`}>{REPORT_STATUS[r.status][0]}</span></div>
            <dl className="kv" style={{ marginTop: 12 }}><dt>사유</dt><dd>{r.reason}</dd><dt>신고자 메모</dt><dd>{r.memo || '-'}</dd><dt>신고자 · 일시</dt><dd>{r.reporter?.name} · {fmt(r.createdAt)}</dd>
              {r.handleNote && <><dt>처리 내용</dt><dd>{r.handleNote} · {fmt(r.handledAt)}</dd></>}</dl>
            {r.status !== 'DONE' && <ReportHandle report={r} onDone={(res) => {
                // 응답으로 그 줄만 갱신
                setPage({ ...page, content: page.content.map(x => x.reportId === res.reportId ? { ...x, ...res } : x) });
                show(res.status === 'DONE' ? (res.targetHidden ? '처리 완료 · 공고를 비공개로 바꿨어요' : '처리 완료') : '처리 중으로 바꿨어요');
            }}/>}
          </div>))}
        <Pager page={page} onPage={setPageNo}/>
      </>)}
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
