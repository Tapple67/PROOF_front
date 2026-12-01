import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addNode, getSpace, updateNode } from '../../api/api';
import { CardHead, PageHead, loginName, useLoad, useToast } from '../../components/ui';
// 단계별 진행 화면 (P04 · P07 · P08 공용)
export function Progress({ title, desc, steps, onDone }) {
    const [i, setI] = useState(0);
    useEffect(() => {
        if (i >= steps.length) {
            const t = setTimeout(onDone, 500);
            return () => clearTimeout(t);
        }
        const t = setTimeout(() => setI(i + 1), 1100);
        return () => clearTimeout(t);
    }, [i]); // eslint-disable-line
    return (<div className="center-box">
      <h1 style={{ fontSize: 26, color: 'var(--navy-dark)' }}>{title}</h1>
      <p className="muted">{desc}</p>
      <div className="progress" style={{ margin: '24px 0 6px' }}><div style={{ width: `${Math.min(100, (i / steps.length) * 100)}%` }}/></div>
      <div className="small muted" style={{ textAlign: 'right' }}>{Math.min(i, steps.length)} / {steps.length}</div>
      <div className="steps" style={{ textAlign: 'left' }}>
        {steps.map((s, k) => (<div key={s} className={`step ${k < i ? 'done' : k === i ? 'now' : ''}`}><span className="dot">{k < i ? '✓' : ''}</span>{s}</div>))}
      </div>
    </div>);
}
// P04 · 경험 공간으로 옮기는 중 (SPACE-01 → SPACE-02 SSE)
export function SpaceImporting() {
    const nav = useNavigate();
    return <Progress title="경험 공간으로 옮기는 중이에요" desc="자료 5개를 이력서 · 포트폴리오 · GitHub으로 나눠 정리하고 있어요." steps={['GitHub · q-flow — README · 코드 · PR 읽기', 'GitHub · shop-api — 저장소 구조 읽기', '김서윤_이력서_v3.pdf — 항목 나누기', '포트폴리오_v3.pdf — 프로젝트별로 나누기 (OCR)', '정보처리기사_자격증.jpg — 자격증 추가']} onDone={() => nav('/p/space')}/>;
}
// P05 · 경험 공간 · 마인드맵 (SPACE-03)
export function SpaceMap() {
    const nav = useNavigate();
    const [nodes] = useLoad(getSpace);
    const [filter, setFilter] = useState('ALL');
    if (!nodes)
        return null;
    const cats = nodes.filter(n => n.nodeType === 'CATEGORY' && (filter === 'ALL' || n.category === filter));
    const kids = (id) => nodes.filter(n => n.parentId === id && n.nodeType === 'ITEM');
    const W = 1200, H = 620, cx = W / 2, cy = H / 2;
    // 이력서는 왼쪽, 나머지는 오른쪽에 배치
    const left = cats.filter(c => c.category === 'RESUME'), right = cats.filter(c => c.category !== 'RESUME');
    const placed = [], lines = [];
    const side = (list, dir) => {
        list.forEach((c, ci) => {
            const y = list.length === 1 ? cy : 150 + ci * ((H - 300) / (list.length - 1));
            const x = cx + dir * 260;
            placed.push({ n: c, x, y });
            lines.push([cx + dir * 85, cy, x - dir * 75, y]);
            const ks = kids(c.nodeId), total = ks.length + (dir === 1 ? 1 : 0);
            const span = Math.min(H - 80, total * 82), y0 = y - span / 2 + 41;
            ks.forEach((k, ki) => { const ky = Math.max(45, Math.min(H - 45, y0 + ki * 82)); placed.push({ n: k, x: cx + dir * 490, y: ky }); lines.push([x + dir * 75, y, cx + dir * 400, ky]); });
        });
    };
    side(left, -1);
    side(right, 1);
    const curve = ([x1, y1, x2, y2]) => `M${x1} ${y1} C${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;
    const count = (c) => nodes.filter(n => n.category === c && n.nodeType === 'ITEM').length;
    return (<>
      <PageHead title="경험 공간" desc="이력서 · 포트폴리오 · GitHub을 한눈에 보고 바로 고칠 수 있어요. 노드를 누르면 내용을 편집해요.">
        <button className="btn" onClick={() => nav('/p/space/importing')}>자료 다시 가져오기</button>
        <button className="btn primary" onClick={() => nav('/p/recommend/progress')}>공고 추천 받기</button>
      </PageHead>
      <div className="row" style={{ marginBottom: 18 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {[['ALL', '전체'], ['RESUME', `이력서 · ${count('RESUME')}`], ['PORTFOLIO', `포트폴리오 · ${count('PORTFOLIO')}`], ['GITHUB', `GitHub · ${count('GITHUB')}`]].map(([k, l]) => <button key={k} className={`tab ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
        <span className="spacer"/><span className="small muted">마지막 수정 11.25 17:55 · 자료 5개 기준</span>
      </div>
      <div className="mindmap">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">{lines.map((l, i) => <path key={i} d={curve(l)} fill="none" stroke="#c9d6e3" strokeWidth="1.5"/>)}</svg>
        <div className="node root" style={{ left: '50%', top: '50%' }}>{loginName('김서윤')}<div className="s">신입 백엔드 개발자</div></div>
        {placed.map(({ n, x, y }) => (<div key={n.nodeId} className={`node ${n.nodeType === 'CATEGORY' ? 'cat' : ''}`} style={{ left: `${(x / W) * 100}%`, top: y }} onClick={() => n.nodeType === 'ITEM' && nav(`/p/space/${n.nodeId}`)}>
            {n.title}{n.isEdited && <span className="badge b-yellow" style={{ marginLeft: 6 }}>수정됨</span>}<div className="s">{n.content}</div>
          </div>))}
        {right.some(c => c.category === 'GITHUB') && <div className="node add" style={{ left: `${((cx + 490) / W) * 100}%`, top: H - 50 }} onClick={() => nav('/p/documents')}>+ 프로젝트 추가</div>}
      </div>
      <div className="grid-2" style={{ marginTop: 18 }}>
        <div className="info"><span className="i">i</span><div><b>노드를 눌러 바로 고쳐요</b>고친 내용은 다음 공고 추천과 자기소개서 첨삭부터 반영돼요.</div></div>
        <Link to="/p/recommend" className="info"><span className="i">i</span><div><b>경험 공간 기준으로 공고를 추천해요</b>매칭률이 높은 공고부터 보여줘요.</div><span className="spacer"/>→</Link>
      </div>
    </>);
}
const FIELD_LABEL = { DESCRIPTION: '설명', SKILLS: '사용 스킬', ROLE: '내 역할', PROBLEM_SOLVING: '문제 해결', RESULT: '성과', CUSTOM: '직접 추가' };
// P06 · 경험 공간 · 프로젝트 편집 (SPACE-04 · 05 · 06)
export function SpaceEdit() {
    const { nodeId } = useParams();
    const id = Number(nodeId);
    const [nodes, reload] = useLoad(getSpace);
    const [draft, setDraft] = useState({});
    const [newTitle, setNewTitle] = useState('');
    const [toast, show] = useToast();
    if (!nodes)
        return null;
    const item = nodes.find(n => n.nodeId === id);
    if (!item)
        return <div className="empty">노드를 찾을 수 없어요</div>;
    const fields = nodes.filter(n => n.parentId === id);
    const save = async () => {
        for (const [k, v] of Object.entries(draft))
            await updateNode(Number(k), v);
        setDraft({});
        reload();
        show('저장했어요. 다음 추천 · 분석부터 반영돼요 (SPACE-06)');
    };
    return (<>
      <PageHead title={`경험 공간 · ${item.title}`} desc={`${item.category === 'GITHUB' ? 'GitHub' : item.category === 'PORTFOLIO' ? '포트폴리오' : '이력서'} › ${item.title} · ${item.content ?? ''}`}>
        <Link to="/p/space" className="btn">마인드맵으로</Link>
        <button className="btn primary" disabled={!Object.keys(draft).length} onClick={save}>저장</button>
      </PageHead>
      <div className="split">
        <div className="card">
          <CardHead title="세부 내용" sub="원본 위치를 같이 남겨서 근거로 써요"/>
          {fields.length === 0 && <div className="empty">세부 내용이 아직 없어요. 아래에서 추가해 주세요.</div>}
          {fields.map(f => (<div key={f.nodeId} className="field">
              <label className="row"><b style={{ color: 'var(--ink)' }}>{FIELD_LABEL[f.fieldType ?? 'CUSTOM']}</b>{f.source && <span className="small muted">원본 · {f.source}</span>}
                {f.isEdited && <span className="badge b-yellow">직접 수정</span>}</label>
              <textarea className="input" style={{ minHeight: 64 }} value={draft[f.nodeId] ?? f.content ?? ''} onChange={e => setDraft({ ...draft, [f.nodeId]: e.target.value })}/>
            </div>))}
          <div className="row"><input className="input" placeholder="새 항목 제목 (예: 배운 점)" value={newTitle} onChange={e => setNewTitle(e.target.value)}/>
            <button className="btn" disabled={!newTitle} onClick={async () => { await addNode(id, newTitle, ''); setNewTitle(''); reload(); }}>+ 항목 추가</button></div>
        </div>
        <div className="col">
          <div className="card"><CardHead title="이 경험이 쓰인 곳"/>
            <div className="kv"><dt>채용 공고</dt><dd>3곳 · 근거로 사용</dd><dt>자소서 첨삭</dt><dd>모노랩스 문항 1</dd></div></div>
          <div className="info"><span className="i">i</span><div><b>대신 지어내지 않아요</b>여기에 적힌 기록만 매칭 근거와 첨삭 근거로 써요.</div></div>
        </div>
      </div>
      {toast}
    </>);
}
