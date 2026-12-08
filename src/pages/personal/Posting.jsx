import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAnalysis, getPosting, getRequirements, latestAnalysis, reqOf } from '../../api/api';
import { EvidenceList, VerdictSummary } from '../../components/Evidence';
import { ReportButton } from '../../components/Report';
import { CardHead, KindBadge, OrgIcon, PageHead, Rate, VerdictBadge, useLoad, useToast } from '../../components/ui';
const GROUPS = [['REQUIRED', '필수 요건'], ['PREFERRED', '우대 요건'], ['DUTY', '담당 업무'], ['TALENT', '인재상 키워드']];
// P10 · 공고 세부 · 요건 분석 (POST-02, ANL-01~04)
export function PostingDetail() {
    const id = Number(useParams().postingId);
    const nav = useNavigate();
    const [p] = useLoad(() => getPosting(id), [id]);
    const [reqs] = useLoad(() => getRequirements(id), [id]);
    const [a] = useLoad(() => latestAnalysis(id), [id]);
    const [toast, show] = useToast();
    if (!p || !reqs)
        return null;
    const verdictOf = (rid) => a?.results.find(r => r.requirementId === rid)?.verdict;
    return (<>
      <div className="card row" style={{ display: 'flex', marginBottom: 20 }}>
        <OrgIcon name={p.orgName} color={p.color}/>
        <div><div className="small muted">{p.orgName}</div><h1 style={{ fontSize: 22 }}>{p.title}</h1>
          <div className="small muted">{p.location} · {p.careerLevel} · {p.employmentType} · {p.closeAt} 마감 (D-{p.dDay}) · 출처 {p.collectSource === 'MANUAL' ? '기업 직접 등록' : '고용24'}</div></div>
        <span className="spacer"/>
        {a && <Link to={`/p/analyses/${a.analysisId}`} className="info" style={{ display: 'block', textAlign: 'center', padding: '8px 18px' }}><Rate value={a.matchRate} size="mid"/><div className="small">요건별 근거 보기</div></Link>}
        <button className="btn" onClick={() => nav('/p/cover-letter')}>자기소개서 첨삭 받기</button>
        <button className="btn primary" onClick={() => nav(`/p/apply/${id}`)}>지원하기</button>
        <ReportButton targetType="POSTING" targetId={id} label="공고 신고"/>
      </div>
      <div className="split">
        <div className="col">
          <div className="card">
            <CardHead title="공고 요건 분석" sub="필수 · 우대 · 담당 업무로 나누고, 내 자료와 비교한 결과를 표시해요"/>
            {GROUPS.map(([k, label]) => {
            const list = reqs.filter(r => r.kind === k);
            if (!list.length)
                return null;
            return (<div key={k} style={{ marginBottom: 10 }}>
                  <div className="small muted" style={{ margin: '8px 0 2px' }}>{label} · {list.length}{k === 'TALENT' && ' (매칭률에는 들어가지 않아요)'}</div>
                  {list.map(r => {
                    const v = verdictOf(r.requirementId);
                    return (<div key={r.requirementId} className="list-row">{r.content}<span className="spacer"/>{v ? <VerdictBadge v={v}/> : k === 'TALENT' ? <span className="badge b-purple">첨삭에 사용</span> : null}</div>);
                })}
                </div>);
        })}
          </div>
          <div className="card">
            <CardHead title="공고 원문" sub="요건으로 뽑은 문장을 표시해요"/>
            <div className="quote" style={{ lineHeight: 1.9 }}>{p.description}</div>
          </div>
        </div>
        <div className="col">
          {a && <div className="card"><CardHead title="매칭률" sub={`${a.versions.join(' · ')} 기준 · ${a.requestedAt} 분석`}/>
            <div className="rate-box"><Rate value={a.matchRate}/><div className="small muted">충족 {a.matchedCount} ÷ 평가 요건 {a.evaluatedCount}</div></div>
            <div className="kv" style={{ margin: '12px 0 16px' }}>
              <dt>충족</dt><dd>{a.results.filter(r => r.verdict === 'CONFIRMED').length}개</dd>
              <dt>보완 필요</dt><dd>{a.results.filter(r => r.verdict === 'NEEDS_IMPROVEMENT').length}개 · 기록은 있음</dd>
              <dt>누락</dt><dd>{a.results.filter(r => r.verdict === 'NOT_FOUND').length}개 · 자료 추가 필요</dd>
            </div>
            <Link to={`/p/analyses/${a.analysisId}`} className="btn primary block" style={{ display: 'block', textAlign: 'center' }}>요건별 근거 보기</Link>
          </div>}
          <div className="card"><CardHead title="비교 자료"/>
            <div className="small">{a?.versions.join(' · ')}</div>
            <button className="btn block" style={{ marginTop: 12 }} onClick={() => show('분석을 요청했어요 · 대기 2번째 (ANL-01)')}>자료 바꿔서 분석 요청</button>
          </div>
        </div>
      </div>
      {toast}
    </>);
}
// P12 · 요건별 근거 · 매칭률 (ANL-03 · 04 · 07)
export function EvidencePage() {
    const id = Number(useParams().analysisId);
    const [a] = useLoad(() => getAnalysis(id), [id]);
    const [toast, show] = useToast();
    if (!a)
        return null;
    const p = a.postingId === 7 ? '모노랩스 · 신입 백엔드 개발자' : '공고';
    return (<>
      <PageHead title={`${p} · 요건별 근거`} desc={`요건마다 내 자료의 어느 부분이 근거인지 보여줘요 · ${a.versions.join(' · ')} 기준`}>
        <button className="btn" onClick={() => show('체크리스트 PDF를 내려받아요 (ANL-07)')}>체크리스트 PDF 다운로드</button>
        <Link to="/p/cover-letter" className="btn primary">보완 제안 보기</Link>
        <ReportButton targetType="ANALYSIS" targetId={id} label="분석 결과 신고"/>
      </PageHead>
      <div className="split left">
        <div className="card"><CardHead title="매칭률" sub="근거가 연결된 요건 ÷ 평가 요건 수"/>
          <VerdictSummary results={a.results} rate={a.matchRate ?? 0} matched={a.matchedCount} evaluated={a.evaluatedCount}/></div>
        <div className="card"><CardHead title="요건별 결과" sub="필수 · 우대 · 담당 업무 순서"/><EvidenceList results={a.results}/></div>
      </div>
      {toast}
    </>);
}
// P13 · 수정 전후 비교 (ANL-05)
export function Compare() {
    const [b] = useLoad(() => getAnalysis(100));
    const [a] = useLoad(() => getAnalysis(101));
    const nav = useNavigate();
    if (!a || !b)
        return null;
    const changed = a.results.filter(r => b.results.find(x => x.requirementId === r.requirementId)?.verdict !== r.verdict);
    const still = a.results.filter(r => r.verdict === 'NOT_FOUND');
    return (<>
      <PageHead title="수정 전후 비교" desc="첨삭을 반영한 자기소개서로 다시 분석한 결과예요">
        <Link to="/p/cover-letter" className="btn">첨삭 다시 보기</Link>
        <button className="btn primary" onClick={() => nav('/p/apply/7')}>이 결과로 지원하기</button>
      </PageHead>
      <div className="row" style={{ alignItems: 'stretch', gap: 20 }}>
        <div className="card" style={{ flex: 1 }}><CardHead title="수정 전" sub={`분석 #${b.analysisId} · ${b.versions.join(' · ')}`}/><div className="rate-box"><Rate value={b.matchRate}/><div className="small muted">충족 {b.matchedCount} ÷ {b.evaluatedCount}</div></div></div>
        <div style={{ alignSelf: 'center', fontSize: 30, color: 'var(--blue)' }}>→</div>
        <div className="card" style={{ flex: 1 }}><CardHead title="수정 후" sub={`분석 #${a.analysisId} · ${a.versions.join(' · ')}`}/><div className="rate-box"><Rate value={a.matchRate}/><div className="small muted">충족 {a.matchedCount} ÷ {a.evaluatedCount}</div></div></div>
      </div>
      <div className="grid-2" style={{ marginTop: 20 }}>
        <div className="card"><CardHead title="판정이 바뀐 요건" sub={`${changed.length}개`}/>
          {changed.map(r => <div key={r.requirementId} className="list-row"><KindBadge kind={reqOf(r.requirementId).kind}/>{reqOf(r.requirementId).content}<span className="spacer"/>
            <span className="badge b-yellow">보완 필요</span>→<VerdictBadge v={r.verdict}/></div>)}
          {changed[0] && <div className="quote" style={{ marginTop: 10 }}>“{changed[0].evidences[0]?.quote}”</div>}
        </div>
        <div className="card"><CardHead title="아직 남은 요건" sub="자료를 추가하면 올릴 수 있어요"/>
          {still.map(r => <div key={r.requirementId} className="list-row"><KindBadge kind={reqOf(r.requirementId).kind}/>{reqOf(r.requirementId).content}<span className="spacer"/><VerdictBadge v="NOT_FOUND"/></div>)}
        </div>
      </div>
    </>);
}
