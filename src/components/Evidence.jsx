import { reqOf } from '../api/api';
import { KindBadge, VerdictBadge } from './ui';
/** 요건별 판정 + 근거 목록 (P12 · C05 · M02 공용, ANL-04 응답을 그대로 그림) */
export function EvidenceList({ results }) {
    return (<>
      {results.map(r => {
            const q = reqOf(r.requirementId);
            const ev = r.evidences[0];
            return (<div key={r.requirementId} className="req">
            <div className="row"><KindBadge kind={q.kind}/><b style={{ fontSize: 15 }}>{q.content}</b><span className="spacer"/><VerdictBadge v={r.verdict}/></div>
            {ev ? (<>
                <div className="src">출처 <a>{ev.label}{ev.location ? ` · ${ev.location}` : ''}</a>{ev.role === 'CURRENT' && <span className="badge b-yellow" style={{ marginLeft: 6 }}>지금 문장</span>}</div>
                <div className="quote">“{ev.quote}”</div>
              </>) : <div className="src miss">출처 선택한 자료에서 찾지 못함</div>}
            {r.feedback && r.verdict !== 'NOT_FOUND' && <div className="small" style={{ marginTop: 8 }}>✎ {r.feedback}{r.feedbackExample && <span className="muted"> · 예: {r.feedbackExample}</span>}</div>}
          </div>);
        })}
    </>);
}
export function VerdictSummary({ results, rate, matched, evaluated }) {
    const c = (v) => results.filter(r => r.verdict === v);
    const box = (bg, title, list, tag) => (<div style={{ background: bg, borderRadius: 6, padding: '12px 14px', marginTop: 10 }}>
      <div className="row"><b>{title} · {list.length}개</b><span className="spacer"/>{tag && <span className="small">{tag}</span>}</div>
      <div className="small muted">{list.map(r => reqOf(r.requirementId).content).join(' · ') || '없음'}</div>
    </div>);
    return (<>
      <div className="rate-box"><span className={`rate big ${rate >= 75 ? 'ok' : 'hi'}`}>{rate}%</span><div className="small muted">충족 {matched} ÷ 평가 요건 {evaluated}</div></div>
      {box('var(--green-weak)', '충족', c('CONFIRMED'))}
      {box('var(--yellow-weak)', '보완 필요', c('NEEDS_IMPROVEMENT'), '수정')}
      {box('var(--red-weak)', '누락', c('NOT_FOUND'), '추가')}
    </>);
}
