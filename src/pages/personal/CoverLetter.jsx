import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAnswers, getSuggestions, setAllSuggestions, setSuggestion } from '../../api/api';
import { CardHead, PageHead, useLoad } from '../../components/ui';
import { Progress } from './Space';
const REASON_TAG = { IMPROVE: ['보완', 'var(--yellow)'], TALENT: ['인재상', 'var(--blue)'], MISSING: ['누락', 'var(--red)'] };
// P11 · 자기소개서 첨삭 피드백 (CL-03 · 05~10)
export default function CoverLetter() {
    const nav = useNavigate();
    const [answers] = useLoad(getAnswers);
    const [sugs, reload] = useLoad(getSuggestions);
    const [qi, setQi] = useState(0);
    const [oneByOne, setOneByOne] = useState(false);
    const [running, setRunning] = useState(false);
    if (running)
        return <Progress title="첨삭을 반영하고 다시 분석하고 있어요" desc="자기소개서 v2를 저장하고 같은 공고로 분석해요 (CL-10)" steps={['자기소개서 v2 저장', '대기열 등록 · 1번째', '근거 찾기', '피드백 만들기']} onDone={() => nav('/p/compare')}/>;
    if (!answers || !sugs)
        return null;
    const ans = answers[qi];
    const mine = sugs.filter(s => s.answerId === ans.answerId);
    const sOf = (id) => mine.find(s => s.suggestionId === id);
    // 표시 규칙: 삭제 제안은 대기 중이면 빨간 줄, 반영하면 사라짐 / 추가 제안은 대기 중이면 초록, 되돌리면 사라짐
    const visible = (s) => !s || !((s.changeType === 'DELETE' && s.status === 'APPLIED') || (s.changeType === 'ADD' && s.status === 'REVERTED'));
    const style = (s) => (!s || s.status !== 'PENDING' ? '' : s.changeType === 'DELETE' ? 'del' : 'add');
    const text = ans.parts.filter(p => { const s = sOf(p.suggestionId); return visible(s) && !(s?.changeType === 'DELETE' && s.status === 'PENDING'); }).map(p => p.text).join(' ');
    const chars = text.length;
    const act = async (id, st) => { await setSuggestion(id, st); reload(); };
    return (<>
      <PageHead title="자기소개서 첨삭 · 모노랩스 신입 백엔드 개발자" desc="공고 요건과 모노랩스 인재상에 맞춰 문장을 고쳐 드려요. 근거는 경험 공간에서만 가져와요.">
        <button className="btn" onClick={() => nav('/p/space/51')}>경험 공간에서 근거 보기</button>
        <button className="btn primary" onClick={() => setRunning(true)}>첨삭 반영하고 재분석</button>
      </PageHead>
      <div className="tabs">{answers.map((a, i) => <button key={a.answerId} className={`tab ${qi === i ? 'on' : ''}`} onClick={() => setQi(i)}>문항 {a.questionNo} · {a.question}</button>)}</div>
      <div className="split">
        <div className="card">
          <CardHead title={`문항 ${ans.questionNo} · 첨삭 보기`} sub={`빨간 글자는 빼고, 초록 글자는 추가한 부분이에요 · ${chars.toLocaleString()} / ${ans.charLimit.toLocaleString()}자`}/>
          <div className="letter">
            {ans.parts.map((p, i) => {
            const s = sOf(p.suggestionId);
            if (!visible(s))
                return null;
            const cls = style(s);
            return cls ? <span key={i} className={cls}>{p.text}</span> : <span key={i}>{p.text} </span>;
        })}
          </div>
          {oneByOne && mine.filter(s => s.reasonType !== 'MISSING').map(s => (<div key={s.suggestionId} className="list-row small">
              <span className={`badge ${s.changeType === 'DELETE' ? 'b-red' : 'b-green'}`}>{s.changeType === 'DELETE' ? '삭제' : '추가'}</span>
              <span style={{ flex: 1 }}>{s.beforeText ?? s.afterText}</span>
              <span className="muted">{s.status === 'PENDING' ? '대기' : s.status === 'APPLIED' ? '반영됨' : '되돌림'}</span>
              <button className="btn" onClick={() => act(s.suggestionId, 'APPLIED')}>반영</button>
              <button className="btn" onClick={() => act(s.suggestionId, 'REVERTED')}>되돌리기</button>
            </div>))}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn primary" onClick={async () => { await setAllSuggestions(ans.answerId, 'APPLIED'); reload(); }}>모두 반영</button>
            <button className={`btn ${oneByOne ? 'primary' : ''}`} style={oneByOne ? { background: 'var(--navy)' } : {}} onClick={() => setOneByOne(!oneByOne)}>하나씩 보기</button>
            <button className="btn" onClick={async () => { await setAllSuggestions(ans.answerId, 'REVERTED'); reload(); }}>원문으로 되돌리기</button>
          </div>
        </div>
        <div className="col">
          <div className="card"><CardHead title="왜 이렇게 고쳤나요"/>
            {mine.length === 0 && <div className="small muted">이 문항은 첨삭 제안이 없어요.</div>}
            {mine.map(s => (<div key={s.suggestionId} className={`reason ${s.reasonType}`}>
                <div className="row"><b style={{ flex: 1 }}>{s.reason}</b><span className="small" style={{ color: REASON_TAG[s.reasonType][1], fontWeight: 700 }}>{REASON_TAG[s.reasonType][0]}</span></div>
                <span className="muted">{s.reasonType === 'MISSING' ? '' : '근거: '}{s.evidencePath}</span>
              </div>))}
          </div>
          <div className="card"><CardHead title="이 문항의 요건 반영"/>
            <div className="kv"><dt>필수 요건</dt><dd><b>4개 중 {mine.some(s => s.status === 'APPLIED') ? 3 : 2}개 언급</b></dd><dt>인재상 키워드</dt><dd><b>3개 중 2개</b></dd><dt>글자 수</dt><dd><b>{chars.toLocaleString()} / {ans.charLimit.toLocaleString()}자</b></dd></div>
          </div>
          <div className="info"><span className="i">i</span><div><b>대신 지어내지 않아요</b>경험 공간에 있는 기록만 근거로 문장을 고쳐요.</div></div>
        </div>
      </div>
    </>);
}
