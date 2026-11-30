import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAnalysis, getApplications, postingOf, reqOf, submitApplication } from '../../api/api';
import { CardHead, KindBadge, PageHead, Rate, VerdictBadge, useLoad, useToast } from '../../components/ui';
// P14 · 지원하기 · 제출본 고정 (APP-01 · 02)
export function Apply() {
    const id = Number(useParams().postingId);
    const nav = useNavigate();
    const [a] = useLoad(() => getAnalysis(101));
    const [agree, setAgree] = useState(true);
    const [toast, show] = useToast();
    if (!a)
        return null;
    const p = postingOf(id);
    return (<>
      <PageHead title="지원하기" desc="제출하면 공고 · 문서 버전 · 분석 결과가 함께 고정돼요. 기업과 관리자도 이 제출본을 그대로 봐요."/>
      <div className="split">
        <div className="col">
          <div className="card"><CardHead title="고정될 제출본" sub="제출 후에는 바뀌지 않아요"/>
            <dl className="kv"><dt>공고</dt><dd>{p.orgName} · {p.title} (공고 버전 11.20)</dd><dt>문서</dt><dd>{a.versions.slice(0, 3).join(' · ')}</dd>
              <dt>분석 결과</dt><dd>충족 {a.matchedCount} ÷ 요건 {a.evaluatedCount} · 분석 #{a.analysisId}</dd><dt>자기소개서</dt><dd>3문항 · 1,820자</dd></dl></div>
          <div className="card"><CardHead title="제출 전 체크리스트" sub="요건별 충족 · 보완 · 누락"/>
            {a.results.map(r => <div key={r.requirementId} className="list-row"><KindBadge kind={reqOf(r.requirementId).kind}/>{reqOf(r.requirementId).content}<span className="spacer"/><VerdictBadge v={r.verdict}/></div>)}
          </div>
        </div>
        <div className="col">
          <div className="card"><CardHead title="제출될 매칭률"/><div className="rate-box"><Rate value={a.matchRate}/><div className="small muted">충족 {a.matchedCount} ÷ 평가 요건 {a.evaluatedCount}</div><div className="small muted">제출 후 재분석해도 이 점수는 보존돼요</div></div></div>
          <label className="row small"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)}/>제출본이 기업 담당자와 관리자에게 그대로 보이는 것에 동의해요</label>
          <div className="row"><button className="btn" style={{ flex: 1 }} onClick={() => show('체크리스트 PDF를 내려받아요 (ANL-07)')}>체크리스트 PDF</button>
            <button className="btn primary" style={{ flex: 1 }} disabled={!agree} onClick={async () => { await submitApplication(); nav('/p/applications?done=1'); }}>제출하기</button></div>
        </div>
      </div>
      {toast}
    </>);
}
const STATUS = { SUBMITTED: ['지원 완료', 'b-gray'], REVIEWING: ['서류 검토', 'b-blue'], INTERVIEW: ['면접 제안', 'b-green'] };
// P15 · 지원 내역 (APP-03 · 04)
export function Applications() {
    const [apps] = useLoad(getApplications);
    const done = new URLSearchParams(location.search).get('done');
    if (!apps)
        return null;
    const mine = apps.filter(a => a.userName === '김서윤');
    return (<>
      <PageHead title="지원 내역" desc="제출한 순간의 매칭률과 자료가 그대로 남아 있어요"/>
      {done && <div className="info" style={{ marginBottom: 16 }}><span className="i">✓</span><div><b>지원을 마쳤어요</b>제출본이 고정됐어요. 기업이 열람하면 상태가 바뀌어요.</div></div>}
      <div className="card">
        <table className="table"><thead><tr><th>공고</th><th>제출일시</th><th>제출 당시 매칭률</th><th>현재 매칭률</th><th>상태</th><th></th></tr></thead>
          <tbody>{mine.map(a => {
            const p = postingOf(a.postingId);
            return (<tr key={a.applicationId}><td><b>{p.orgName}</b> · {p.title}</td><td>{a.submittedAt}</td><td><b>{a.matchRate}%</b> <span className="badge b-blue">제출본 고정</span></td><td>85%</td>
              <td><span className={`badge ${STATUS[a.status][1]}`}>{STATUS[a.status][0]}</span></td><td><Link to={`/p/analyses/${a.analysisId}`} className="small" style={{ fontWeight: 700 }}>제출본 보기 →</Link></td></tr>);
        })}
            <tr><td><b>오르빗테크</b> · 주니어 서버 개발자</td><td>2026-11-20 10:02</td><td><b>60%</b></td><td>60%</td><td><span className="badge b-gray">지원 완료</span></td><td /></tr>
          </tbody></table>
      </div>
    </>);
}
