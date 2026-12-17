import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDocuments } from '../../api/api';
import { getExperiences, importExperiences } from '../../api/experienceApi';
import { CardHead, PageHead, StableLabel, loginName } from '../../components/ui';

const CATEGORIES = [['RESUME', '이력서'], ['PORTFOLIO', '포트폴리오'], ['GITHUB', 'GitHub']];
const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);

// 2026-12-17T17:20:00 → 12.17 17:20
const shortDate = value => `${value.slice(5, 10).replace('-', '.')} ${value.slice(11, 16)}`;

// 화면을 열 때 한 번 불러온다.
function useFetched(fetcher, failMessage) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;

        fetcher()
            .then(items => { if (active) setData(items ?? []); })
            .catch(failure => { if (active) setError(failure.message || failMessage); });

        return () => { active = false; };
    }, [fetcher, failMessage]);

    return [data, error];
}

const useExperiences = () => useFetched(getExperiences, '경험 공간을 불러오지 못했어요.');

const LoadState = ({ error }) => (
    <div className="card">
        <div className="empty" role={error ? 'alert' : 'status'}>{error || '경험 공간을 불러오는 중이에요.'}</div>
    </div>
);

// ---------------------------------------------------------------- 마인드맵
const MAP_WIDTH = 1200;
const ROW_HEIGHT = 76;
const GROUP_GAP = 28;
const CATEGORY_X = 220;
const ITEM_X = 470;

// 이력서는 왼쪽, 포트폴리오와 GitHub은 오른쪽에 두고 항목 수만큼 높이를 늘린다.
// 분류가 하나뿐이면 한쪽으로 쏠리지 않게 항목을 양쪽에 나누고, 분류 이름은 가운데에 적는다.
function layout(categories, nodes) {
    const itemsOf = category => nodes.filter(node => node.parentId === category.experienceId);
    let sides;

    if (categories.length === 1) {
        const items = itemsOf(categories[0]);
        const half = Math.ceil(items.length / 2);
        sides = [[{ items: items.slice(0, half) }], [{ items: items.slice(half) }]];
    } else {
        const groups = categories.map(category => ({ category, items: itemsOf(category) }));
        sides = [
            groups.filter(group => group.category.category === 'RESUME'),
            groups.filter(group => group.category.category !== 'RESUME'),
        ];
    }

    const heightOf = groups => groups.reduce(
        (sum, group) => sum + group.items.length * ROW_HEIGHT, Math.max(0, groups.length - 1) * GROUP_GAP);
    const height = Math.max(400, ...sides.map(groups => heightOf(groups) + 60));
    const center = MAP_WIDTH / 2;
    const placed = [];
    const lines = [];

    sides.forEach((groups, index) => {
        const side = index === 0 ? -1 : 1;
        let top = (height - heightOf(groups)) / 2;

        groups.forEach(({ category, items }) => {
            let from = [center + side * 85, height / 2];

            if (category) {
                const x = center + side * CATEGORY_X;
                const y = top + (items.length * ROW_HEIGHT) / 2;
                placed.push({ node: category, x, y });
                lines.push([...from, x - side * 75, y]);
                from = [x + side * 75, y];
            }
            items.forEach((item, row) => {
                const y = top + (row + 0.5) * ROW_HEIGHT;
                placed.push({ node: item, x: center + side * ITEM_X, y });
                lines.push([...from, center + side * (ITEM_X - 115), y]);
            });
            top += items.length * ROW_HEIGHT + GROUP_GAP;
        });
    });

    return { height, placed, lines };
}

const curve = ([x1, y1, x2, y2]) =>
    `M${x1} ${y1} C${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;

function MindMap({ categories, nodes }) {
    const { height, placed, lines } = layout(categories, nodes);

    return (
        <div className="mindmap">
            <div className="canvas" style={{ height }}>
                <svg viewBox={`0 0 ${MAP_WIDTH} ${height}`} preserveAspectRatio="none" aria-hidden="true">
                    {lines.map((line, index) => (
                        <path key={index} d={curve(line)} fill="none" stroke="#c9d6e3" strokeWidth="1.5" />
                    ))}
                </svg>
                <div className="node root" style={{ left: '50%', top: '50%' }}>
                    {loginName('나')}
                    {categories.length === 1 && <div className="s">{categories[0].title}</div>}
                </div>
                {placed.map(({ node, x, y }) => {
                    const style = { left: `${(x / MAP_WIDTH) * 100}%`, top: y };

                    if (node.nodeType === 'CATEGORY') {
                        return <div key={node.experienceId} className="node cat" style={style}>{node.title}</div>;
                    }
                    return (
                        <Link
                            key={node.experienceId}
                            to={`/p/space/${node.experienceId}`}
                            className="node item"
                            style={style}
                            title={node.title}
                        >
                            <span className="t">{node.title}</span>
                            {node.content && <span className="s">{node.content}</span>}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}

export function SpaceMap() {
    const [nodes, error] = useExperiences();
    const [filter, setFilter] = useState('ALL');

    const items = (nodes ?? []).filter(node => node.nodeType === 'ITEM');
    const count = category => items.filter(item => item.category === category).length;
    const categories = (nodes ?? []).filter(node =>
        node.nodeType === 'CATEGORY' && count(node.category) > 0 && (filter === 'ALL' || node.category === filter));
    const lastUpdated = (nodes ?? []).map(node => node.updatedAt).filter(Boolean).sort().at(-1);

    return (
        <>
            <PageHead title="경험 공간" desc="올린 자료를 경험별로 정리해 보여드려요. 항목을 누르면 자세한 내용을 볼 수 있어요.">
                <Link className="btn primary" to="/p/space/importing">자료에서 가져오기</Link>
            </PageHead>

            {nodes === null ? <LoadState error={error} /> : items.length === 0 ? (
                <div className="card">
                    <div className="empty">
                        <p>아직 정리한 경험이 없어요. 올린 자료에서 가져와 주세요.</p>
                        <Link className="btn" to="/p/space/importing">자료에서 가져오기</Link>
                    </div>
                </div>
            ) : (
                <>
                    <div className="row" style={{ marginBottom: 18 }}>
                        <div className="tabs" style={{ margin: 0 }}>
                            {[['ALL', '전체', items.length], ...CATEGORIES.map(([key, label]) => [key, label, count(key)])]
                                .map(([key, label, total]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        className={`tab ${filter === key ? 'on' : ''}`}
                                        aria-pressed={filter === key}
                                        onClick={() => setFilter(key)}
                                    >
                                        {label} · {total}
                                    </button>
                                ))}
                        </div>
                        <span className="spacer" />
                        {lastUpdated && <span className="small muted">마지막 정리 {shortDate(lastUpdated)}</span>}
                    </div>
                    {categories.length > 0
                        ? <MindMap categories={categories} nodes={nodes} />
                        : <div className="card"><div className="empty">{CATEGORY_LABEL[filter]}에 정리한 경험이 없어요.</div></div>}
                </>
            )}
        </>
    );
}

// ---------------------------------------------------------------- 자료에서 가져오기
const STEP_TEXT = { wait: '기다리는 중', now: '경험별로 정리하는 중…', done: '가져왔어요' };

export function SpaceImport() {
    const [documents, error] = useFetched(getDocuments, '자료를 불러오지 못했어요.');
    const [unchecked, setUnchecked] = useState([]);
    const [steps, setSteps] = useState({}); // documentId → { state, message }
    const [running, setRunning] = useState(false);

    const items = (documents ?? []).filter(doc => CATEGORY_LABEL[doc.docType]);
    const isReady = doc => doc.latestVersion?.parseStatus === 'DONE';
    const selected = items.filter(doc => isReady(doc) && !unchecked.includes(doc.documentId));
    const finished = !running && Object.keys(steps).length > 0;

    const toggle = id => setUnchecked(ids => (ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]));
    const setStep = (id, state, message) => setSteps(current => ({ ...current, [id]: { state, message } }));

    // Gemini 요청이 몰리지 않게 자료를 하나씩 차례로 정리한다.
    async function start() {
        setRunning(true);
        setSteps(Object.fromEntries(selected.map(doc => [doc.documentId, { state: 'wait' }])));

        for (const doc of selected) {
            setStep(doc.documentId, 'now');
            try {
                await importExperiences(doc.documentId);
                setStep(doc.documentId, 'done');
            } catch (failure) {
                setStep(doc.documentId, 'failed', failure.message || '가져오지 못했어요.');
            }
        }
        setRunning(false);
    }

    return (
        <div className="pf-narrow">
            <PageHead title="자료에서 가져오기" desc="자료마다 가장 최신 버전을 읽어 경험별로 나눠요. 자료가 많으면 시간이 조금 걸려요.">
                <Link to="/p/space" className="btn">경험 공간으로</Link>
            </PageHead>

            <div className="card">
                {documents === null ? (
                    <div className="empty" role={error ? 'alert' : 'status'}>{error || '자료를 불러오는 중이에요.'}</div>
                ) : items.length === 0 ? (
                    <div className="empty">
                        <p>가져올 자료가 없어요. 이력서나 포트폴리오를 먼저 올려 주세요.</p>
                        <Link className="btn" to="/p/documents">자료 올리러 가기</Link>
                    </div>
                ) : (
                    <>
                        <div className="steps" style={{ marginTop: 0 }} aria-live="polite">
                            {items.map(doc => {
                                const step = steps[doc.documentId];
                                const checked = selected.includes(doc);

                                return (
                                    <label key={doc.documentId} className={`step ${step?.state ?? ''}`}>
                                        {step && step.state !== 'failed' ? (
                                            <span className="dot">{step.state === 'done' ? '✓' : ''}</span>
                                        ) : (
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                disabled={running || !isReady(doc)}
                                                onChange={() => toggle(doc.documentId)}
                                            />
                                        )}
                                        <span className="badge b-blue">{CATEGORY_LABEL[doc.docType]}</span>
                                        <b>{doc.title}</b>
                                        <span className="spacer" />
                                        <span className="small muted" style={step?.state === 'failed' ? { color: 'var(--red)' } : undefined}>
                                            {step ? step.message ?? STEP_TEXT[step.state]
                                                : !isReady(doc) ? '아직 읽지 못한 자료예요' : ''}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                        <div className="row" style={{ marginTop: 18 }}>
                            <span className="small muted">다시 가져오면 그 자료에서 정리한 경험이 새 내용으로 바뀌어요.</span>
                            <span className="spacer" />
                            {finished && <Link className="btn primary" to="/p/space">결과 보기</Link>}
                            <button
                                type="button"
                                className={`btn ${finished ? '' : 'primary'}`}
                                disabled={running || selected.length === 0}
                                onClick={start}
                            >
                                <StableLabel
                                    labels={['가져오기', '가져오는 중…', '다시 가져오기']}
                                    current={running ? '가져오는 중…' : finished ? '다시 가져오기' : '가져오기'}
                                />
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

// ---------------------------------------------------------------- 경험 자세히 보기
export function SpaceDetail() {
    const { nodeId } = useParams();
    const id = Number(nodeId);
    const [nodes, error] = useExperiences();

    if (nodes === null) return <LoadState error={error} />;

    const item = nodes.find(node => node.experienceId === id && node.nodeType === 'ITEM');
    if (!item) {
        return (
            <div className="card">
                <div className="empty">
                    <p>경험을 찾을 수 없어요.</p>
                    <Link className="btn" to="/p/space">경험 공간으로</Link>
                </div>
            </div>
        );
    }

    const fields = nodes.filter(node => node.parentId === id);

    return (
        <div className="pf-narrow">
            <PageHead title={item.title} desc={item.content}>
                <Link to="/p/space" className="btn">마인드맵으로</Link>
            </PageHead>

            <div className="card">
                <CardHead
                    title={CATEGORY_LABEL[item.category]}
                    sub={item.sourceLocation && `원본 · ${item.sourceLocation}`}
                />
                {fields.length === 0 ? (
                    <div className="empty">세부 내용이 없어요.</div>
                ) : (
                    <dl className="space-detail">
                        {fields.map(field => (
                            <div key={field.experienceId}>
                                <dt>{field.title}</dt>
                                <dd>
                                    {field.fieldType === 'SKILLS'
                                        ? (field.content ?? '').split(',').map(skill => skill.trim()).filter(Boolean)
                                            .map(skill => <span key={skill} className="badge b-blue">{skill}</span>)
                                        : field.content}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}
            </div>
        </div>
    );
}
