import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getRecommendation, rateClass } from '../../api/api';
import { OrgIcon, PageHead, useLoad } from '../../components/ui';
import { Progress } from './Space';
// P07 · 찾는 중 → P08 · 퍼센트 계산 중 (REC-01 → REC-02 SSE)
export function RecommendProgress() {
    const nav = useNavigate();
    const [stage, setStage] = useState('SEARCHING');
    return stage === 'SEARCHING'
        ? <Progress key="s" title="경험 공간과 맞는 공고를 찾고 있어요" desc="게시 중인 채용 공고 1,284개를 살펴봐요." steps={['경험 공간 노드 48개 읽기', '사용 스킬 · 역할 · 문제 해결 경험 정리', '비슷한 공고 찾기', '후보 공고 4개 고르기']} onDone={() => setStage('SCORING')}/>
        : <Progress key="c" title="공고마다 퍼센트를 계산하고 있어요" desc="후보 공고 4개의 요건을 내 자료와 하나씩 대조해요." steps={['모노랩스 · 신입 백엔드 개발자', '오르빗테크 · 주니어 서버 개발자', '웨이브웍스 · 플랫폼 개발자', '넥스트팩토리 · MES 백엔드 개발자']} onDone={() => nav('/p/recommend')}/>;
}
// P09 · 공고 추천 결과 (REC-03)
export function RecommendResult() {
    const nav = useNavigate();
    const [items] = useLoad(getRecommendation);
    if (!items)
        return null;
    const list = items;
    return (<>
      <PageHead title={`추천 공고 · ${items.length}개`} desc="경험 공간 기준 매칭률이 높은 순서예요. 공고를 누르면 세부 내용을 볼 수 있어요.">
        <button className="btn" onClick={() => nav('/p/recommend/progress')}>다시 찾기</button>
      </PageHead>
      {list.map(a => (<Link key={a.analysisId} to={`/p/postings/${a.postingId}`} className="card row" style={{ display: 'flex', marginBottom: 12 }}>
          <OrgIcon name={a.posting.orgName} color={a.posting.color}/>
          <div>
            <div className="small muted">{a.posting.orgName}</div>
            <b style={{ fontSize: 16 }}>{a.posting.title}</b>
            <div className="small muted">{a.posting.location} · D-{a.posting.dDay} · {a.posting.collectSource === 'MANUAL' ? '프루프 지원' : '원문 링크'}</div>
          </div>
          <span className="spacer"/>
          <div style={{ textAlign: 'right' }}>
            <span className={`rate mid ${rateClass(a.matchRate)}`}>{a.matchRate == null ? '산정 대기' : `${a.matchRate}%`}</span>
            <div className="small muted">{a.matchRate == null ? '평가 요건을 정리하는 중이에요' : `요건 ${a.evaluatedCount}개 중 ${a.matchedCount}개 충족`}</div>
          </div>
        </Link>))}
    </>);
}
