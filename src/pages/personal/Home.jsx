import { Link, useNavigate } from 'react-router-dom';
import { getRecommendation, rateClass } from '../../api/api';
import { CardHead, OrgIcon, Rate, loginName, useLoad } from '../../components/ui';
// P02 · 홈 · 준비 현황 (HOME-01)
export default function Home() {
    const nav = useNavigate();
    const [items] = useLoad(getRecommendation);
    const top = items?.slice(0, 3) ?? [];
    return (<>
      <section className="hero">
        <div>
          <div className="eyebrow">FOR {loginName('SEOYUN')}</div>
          <h2>관심 공고 4개 중 3개에서 ‘테스트 코드’ 요건이 누락이에요</h2>
          <p>같은 자료로 여러 공고를 비교했어요. 반복해서 부족한 요건부터 고치면 여러 공고가 함께 좋아져요.</p>
          <div className="row">
            <button className="btn" onClick={() => nav('/p/cover-letter')}>보완 제안 보기</button>
            <button className="btn primary" onClick={() => nav('/p/recommend/progress')}>공고 추천 받기</button>
          </div>
        </div>
        <div className="score"><div className="small muted">모노랩스 · 신입 백엔드</div><Rate value={70} size="mid"/><div className="small muted">충족 7 ÷ 평가 요건 10</div></div>
      </section>

      <div className="row" style={{ margin: '34px 0 14px' }}>
        <div><h2 style={{ fontSize: 19 }}>준비 중인 공고</h2><div className="small muted">관심 공고를 같은 경험 공간으로 점검해요</div></div>
        <Link to="/p/recommend" className="spacer" style={{ textAlign: 'right', fontWeight: 700, fontSize: 13 }}>추천 공고 전체 →</Link>
      </div>
      <div className="grid-3">
        {top.map(a => (<Link key={a.analysisId} to={`/p/postings/${a.postingId}`} className="card">
            <div className="row"><OrgIcon name={a.posting.orgName} color={a.posting.color}/><div><div className="small muted">{a.posting.orgName}</div><b style={{ fontSize: 16 }}>{a.posting.title}</b></div></div>
            <div style={{ margin: '14px 0' }}>{a.posting.keywords.map(k => <span key={k} className="chip">{k}</span>)}</div>
            <div className="row small muted">채용 · D-{a.posting.dDay} · 충족 {a.matchedCount}/{a.evaluatedCount}
              <span className="spacer"/><span className={`badge ${rateClass(a.matchRate) === 'mid-c' ? 'b-yellow' : 'b-blue'}`}>매칭 {a.matchRate}%</span></div>
          </Link>))}
      </div>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <div className="card">
          <CardHead title="경험 공간" sub="세 자료를 나눠서 정리했어요"/>
          {[['이력서', '인적사항 · 학력 · 자격증 · 자기소개서 3문항'], ['포트폴리오', '프로젝트 2개 · Q-Flow, 모니터링 MVP'], ['GitHub', '저장소 2개 · q-flow, shop-api']].map(([t, d]) => (<div key={t} className="list-row" style={{ borderLeft: '2px solid var(--line)', paddingLeft: 14 }}><div><b>{t}</b><div className="small muted">{d}</div></div></div>))}
          <Link to="/p/space" className="small" style={{ fontWeight: 700 }}>경험 공간 열기 →</Link>
        </div>
        <div className="card">
          <CardHead title="자기소개서 첨삭"/>
          <Link to="/p/cover-letter" className="list-row"><div><b>모노랩스 · 문항 1</b><div className="small muted">'운영 중 문제 해결' 설명 보완 제안 3개</div></div><span className="spacer"/><span className="badge b-yellow">보완 필요</span></Link>
          <div className="list-row"><div><b>오르빗테크 · 문항 2</b><div className="small muted">첨삭 반영 완료</div></div><span className="spacer"/><span className="badge b-green">완료</span></div>
        </div>
      </div>
    </>);
}
