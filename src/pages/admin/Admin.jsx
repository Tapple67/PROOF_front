import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getApplications, getCompanies, getQueue, getReports, handleReport, postingOf, retryAnalysis, setApproval } from '../../api/api';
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
// A02 · 기업 가입 승인 (ADM-03 · 04 · 05)
export function Companies() {
    const [list, reload] = useLoad(getCompanies);
    const [toast, show] = useToast();
    if (!list)
        return null;
    const label = { PENDING: ['승인 대기', 'b-yellow'], APPROVED: ['승인', 'b-green'], REJECTED: ['반려', 'b-red'] };
    return (<>
      <PageHead title="기업 가입 승인" desc="사업자등록증을 확인하고 승인하면 공고를 게시할 수 있어요"/>
      <div className="card"><table className="table"><thead><tr><th>기업</th><th>사업자등록번호</th><th>업종</th><th>신청자</th><th>신청일</th><th>상태</th><th></th></tr></thead>
        <tbody>{list.map(c => (<tr key={c.companyId}><td><b>{c.name}</b></td><td>{c.businessRegNo}</td><td>{c.industry}</td><td>{c.applicant}</td><td>{c.createdAt}</td>
            <td><span className={`badge ${label[c.approvalStatus][1]}`}>{label[c.approvalStatus][0]}</span></td>
            <td className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => show('사업자등록증을 열어요 (ADM-04)')}>등록증</button>
              {c.approvalStatus === 'PENDING' && <><button className="btn danger" onClick={async () => { await setApproval(c.companyId, 'REJECTED'); reload(); }}>반려</button>
                <button className="btn primary" onClick={async () => { await setApproval(c.companyId, 'APPROVED'); reload(); }}>승인</button></>}
            </td></tr>))}</tbody></table></div>
      {toast}
    </>);
}
// A03 · 신고 처리 (ADM-06 · 07)
export function Reports() {
    const [list, reload] = useLoad(getReports);
    if (!list)
        return null;
    const label = { RECEIVED: ['접수', 'b-red'], IN_PROGRESS: ['처리 중', 'b-yellow'], DONE: ['처리 완료', 'b-green'] };
    return (<>
      <PageHead title="신고 처리" desc="공고와 분석 결과에 대한 신고를 확인하고 처리해요"/>
      {list.map(r => (<div key={r.reportId} className="card">
          <div className="row"><span className="badge b-gray">{r.targetType === 'POSTING' ? '공고' : '분석 결과'}</span><b>{r.target}</b><span className="spacer"/><span className={`badge ${label[r.status][1]}`}>{label[r.status][0]}</span></div>
          <dl className="kv" style={{ marginTop: 12 }}><dt>사유</dt><dd>{r.reason}</dd><dt>신고자 메모</dt><dd>{r.memo}</dd><dt>신고자 · 일시</dt><dd>{r.reporter} · {r.createdAt}</dd></dl>
          {r.status !== 'DONE' && <div className="row" style={{ marginTop: 12 }}><input className="input" placeholder="처리 내용"/><button className="btn">공고 비공개</button><button className="btn primary" onClick={async () => { await handleReport(r.reportId); reload(); }}>처리 완료</button></div>}
        </div>))}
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
