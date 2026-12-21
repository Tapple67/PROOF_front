import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDocuments } from '../../api/api';
import { getExperiences, importExperiences } from '../../api/experienceApi';
import { StableLabel, loginName } from '../../components/ui';
import DocumentUploadDialog from './DocumentUploadDialog';
import { useParseWatch } from './useParseWatch';
import './space.css';

const CATEGORIES = [['RESUME', '이력서'], ['PORTFOLIO', '포트폴리오'], ['GITHUB', 'GitHub']];
const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);

// 2026-12-17T17:20:00 → 12.17 17:20
const shortDate = value => `${value.slice(5, 10).replace('-', '.')} ${value.slice(11, 16)}`;

// 없는 값은 지어내지 않고 '-'로 보여 준다.
const orDash = value => (value === null || value === undefined || String(value).trim() === '' ? '-' : value);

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

    // 다시 불러오지 못하면 지금 내용을 그대로 둔다.
    const reload = useCallback(async () => {
        const items = await fetcher().catch(() => null);
        if (items) setData(items);
    }, [fetcher]);

    return [data, error, reload];
}

const useExperiences = () => useFetched(getExperiences, '경험 공간을 불러오지 못했어요.');

const LoadState = ({ error }) => (
    <div className="pf-card">
        <div className="empty" role={error ? 'alert' : 'status'}>{error || '경험 공간을 불러오는 중이에요.'}</div>
    </div>
);

// ---------------------------------------------------------------- 마인드맵 배치
// 위에 나(중심), 그 아래 분류, 분류마다 항목을 세로 줄로 늘어놓는 나무 모양이다.
// 항목이 많으면 여러 줄로 나눠, 전체가 화면 비율(가로로 긴 모양)에 가깝게 한다.
const PAD = 40;
const COL_W = 240;
const NODE_W = 208;
const ROW = 60;
const CAT_GAP = 36;
const ROOT_Y = 48;
const CAT_Y = 140;
const RAIL_Y = 184;
const FIRST_Y = 228;
const RATIO = 1.8;

function layout(categories, nodes) {
    const groups = categories.map(category => ({
        category,
        items: nodes.filter(node => node.parentId === category.experienceId),
    }));
    const most = Math.max(1, ...groups.map(group => group.items.length));

    const sizeOf = rows => {
        const cols = groups.reduce((sum, group) => sum + Math.max(1, Math.ceil(group.items.length / rows)), 0);
        return {
            width: cols * COL_W + Math.max(0, groups.length - 1) * CAT_GAP + PAD * 2,
            height: FIRST_Y + (Math.min(rows, most) - 0.5) * ROW + PAD,
        };
    };

    // 한 줄에 놓을 항목 수를 바꿔 보며 가로세로 비율이 가장 알맞은 값을 고른다.
    let rows = Math.min(3, most);
    for (let candidate = rows; candidate <= most; candidate += 1) {
        const score = size => Math.abs(Math.log(size.width / size.height / RATIO));
        if (score(sizeOf(candidate)) < score(sizeOf(rows))) rows = candidate;
    }

    const { width, height } = sizeOf(rows);
    const root = { x: width / 2, y: ROOT_Y };
    const placed = [];
    const lines = [];
    let left = PAD;

    groups.forEach(({ category, items }) => {
        const cols = Math.max(1, Math.ceil(items.length / rows));
        const catX = left + (cols * COL_W) / 2;

        placed.push({ node: category, x: catX, y: CAT_Y });
        lines.push(`M${root.x} ${root.y + 24} C${root.x} ${(root.y + CAT_Y) / 2 + 20}, ${catX} ${(root.y + CAT_Y) / 2}, ${catX} ${CAT_Y - 18}`);

        for (let col = 0; col < cols; col += 1) {
            const colItems = items.slice(col * rows, (col + 1) * rows);
            if (colItems.length === 0) continue;

            const busX = left + col * COL_W + 8;
            const nodeLeft = left + col * COL_W + 20;
            const lastY = FIRST_Y + (colItems.length - 1) * ROW;

            lines.push(`M${catX} ${CAT_Y + 18} V${RAIL_Y} H${busX} V${lastY}`);
            colItems.forEach((item, row) => {
                const y = FIRST_Y + row * ROW;
                placed.push({ node: item, x: nodeLeft + NODE_W / 2, y });
                lines.push(`M${busX} ${y} H${nodeLeft}`);
            });
        }
        left += cols * COL_W + CAT_GAP;
    });

    return { width, height, root, placed, lines };
}

// ---------------------------------------------------------------- 확대 · 이동
const MIN_SCALE = 0.3;
const MAX_SCALE = 2;
const clampScale = scale => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

// 전체가 들어가는 배율. 처음 열 때는 글자가 너무 작아지지 않게 0.7배 아래로는 줄이지 않고 중심 노드를 가운데에 둔다.
function fitView(map, box, first) {
    const fit = Math.min(1, (box.w - 32) / map.width, (box.h - 32) / map.height);
    const scale = first ? Math.max(0.7, fit) : clampScale(fit);
    const x = first ? box.w / 2 - map.root.x * scale : (box.w - map.width * scale) / 2;
    const y = map.height * scale <= box.h ? (box.h - map.height * scale) / 2 : 12;
    return { x, y, scale };
}

function MindMap({ categories, nodes, selectedId, fitKey }) {
    const map = layout(categories, nodes);
    const viewRef = useRef(null);
    const drag = useRef(null);
    const swallowClick = useRef(false);
    const fittedKey = useRef(null);
    const fittedWidth = useRef(0);
    const [box, setBox] = useState({ w: 0, h: 0 });
    const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
    const [dragging, setDragging] = useState(false);

    const mapKey = `${fitKey}:${map.width}x${map.height}`;

    // 화면 크기가 바뀌어도 확대 · 맞춤 계산이 맞도록 캔버스 크기를 기억한다.
    useEffect(() => {
        const element = viewRef.current;
        const observer = new ResizeObserver(([entry]) => {
            setBox({ w: entry.contentRect.width, h: entry.contentRect.height });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // 처음 열 때와 거르기를 바꿨을 때만 자리를 다시 잡는다.
    useEffect(() => {
        if (!box.w) return;

        // 상세 패널이 열리거나 닫혀 폭이 바뀌면 보던 위치가 가운데에 남도록 옮긴다.
        const widthDiff = box.w - fittedWidth.current;
        fittedWidth.current = box.w;
        if (fittedKey.current === mapKey) {
            if (widthDiff) setView(current => ({ ...current, x: current.x + widthDiff / 2 }));
            return;
        }
        fittedKey.current = mapKey;
        setView(fitView(map, box, true));
    }, [mapKey, box, map]);

    // 기준점(캔버스 안 좌표)을 그대로 둔 채 배율만 바꾼다.
    const zoomAt = useCallback((factor, px, py) => {
        setView(current => {
            const scale = clampScale(current.scale * factor);
            const ratio = scale / current.scale;
            return { scale, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio };
        });
    }, []);

    // 캔버스 위에서는 휠로 확대 · 축소한다. 페이지가 같이 스크롤되지 않게 passive를 끈다.
    useEffect(() => {
        const element = viewRef.current;
        const onWheel = event => {
            event.preventDefault();
            const rect = element.getBoundingClientRect();
            zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
        };
        element.addEventListener('wheel', onWheel, { passive: false });
        return () => element.removeEventListener('wheel', onWheel);
    }, [zoomAt]);

    function onPointerDown(event) {
        if (event.button !== 0) return;
        swallowClick.current = false;
        drag.current = { x: event.clientX, y: event.clientY, startX: view.x, startY: view.y, moved: false };
    }

    function onPointerMove(event) {
        const current = drag.current;
        if (!current) return;
        const dx = event.clientX - current.x;
        const dy = event.clientY - current.y;

        // 조금 움직인 건 클릭으로 본다. 넘으면 그때부터 끌어서 이동한다.
        if (!current.moved) {
            if (Math.hypot(dx, dy) < 5) return;
            current.moved = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragging(true);
        }
        setView(state => ({ ...state, x: current.startX + dx, y: current.startY + dy }));
    }

    function onPointerUp() {
        if (drag.current?.moved) swallowClick.current = true;
        drag.current = null;
        setDragging(false);
    }

    // 끌어서 이동한 뒤에 따라오는 클릭은 노드 열기로 처리하지 않는다.
    function onClickCapture(event) {
        if (!swallowClick.current) return;
        swallowClick.current = false;
        event.preventDefault();
        event.stopPropagation();
    }

    const zoomCenter = factor => zoomAt(factor, box.w / 2, box.h / 2);

    return (
        <div className="sp-map">
            <div
                ref={viewRef}
                className={`sp-view${dragging ? ' dragging' : ''}`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onClickCapture={onClickCapture}
            >
                <div
                    className="sp-world"
                    style={{
                        width: map.width,
                        height: map.height,
                        transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                        visibility: fittedKey.current ? 'visible' : 'hidden',
                    }}
                >
                    <svg width={map.width} height={map.height} viewBox={`0 0 ${map.width} ${map.height}`} aria-hidden="true">
                        {map.lines.map((line, index) => (
                            <path key={index} d={line} fill="none" stroke="var(--line-2)" strokeWidth="1.5" strokeLinejoin="round" />
                        ))}
                    </svg>
                    <div className="node root" style={{ left: map.root.x, top: map.root.y }}>{loginName('나')}</div>
                    {map.placed.map(({ node, x, y }) => {
                        const style = { left: x, top: y };

                        if (node.nodeType === 'CATEGORY') {
                            return <div key={node.experienceId} className="node cat" style={style}>{node.title}</div>;
                        }
                        const on = node.experienceId === selectedId;
                        return (
                            <Link
                                key={node.experienceId}
                                to={`/p/space/${node.experienceId}`}
                                className={`node item${on ? ' on' : ''}`}
                                aria-current={on ? 'true' : undefined}
                                style={style}
                                title={node.title}
                                draggable={false}
                            >
                                <span className="t">{node.title}</span>
                                {node.content && <span className="s">{node.content}</span>}
                            </Link>
                        );
                    })}
                </div>
            </div>

            <div className="sp-tools" role="group" aria-label="마인드맵 보기 조절">
                <button type="button" className="btn" aria-label="축소" onClick={() => zoomCenter(1 / 1.2)}
                    disabled={view.scale <= MIN_SCALE}>−</button>
                <span className="pct" aria-live="polite">{Math.round(view.scale * 100)}%</span>
                <button type="button" className="btn" aria-label="확대" onClick={() => zoomCenter(1.2)}
                    disabled={view.scale >= MAX_SCALE}>+</button>
                <button type="button" className="btn fit" onClick={() => setView(fitView(map, box, false))}>맞춤</button>
            </div>
            <p className="sp-hint">휠로 확대 · 축소, 빈 곳을 끌어서 이동해요.</p>
        </div>
    );
}

// ---------------------------------------------------------------- 경험 자세히 보기 (오른쪽 패널)
function DetailPanel({ nodes, id, documents }) {
    const item = nodes.find(node => node.experienceId === id && node.nodeType === 'ITEM');

    if (!item) {
        return (
            <aside className="sp-panel" aria-label="경험 자세히 보기">
                <div className="empty">
                    <p>경험을 찾을 수 없어요.</p>
                    <Link className="btn" to="/p/space">닫기</Link>
                </div>
            </aside>
        );
    }

    const fields = nodes.filter(node => node.parentId === id);
    // 경험 응답에는 버전 번호만 있어서, 자료 목록의 최신 버전과 같을 때만 자료 이름을 찾을 수 있다.
    const source = (documents ?? []).find(doc => doc.latestVersion?.versionId === item.versionId);
    const file = source && (source.latestVersion.fileName || source.latestVersion.repoUrl?.replace(/^https?:\/\//, ''));

    return (
        <aside className="sp-panel" aria-labelledby="sp-panel-title">
            <div className="top">
                <span className={`badge ${item.category === 'GITHUB' ? 'b-gray' : 'b-blue'}`}>
                    {orDash(CATEGORY_LABEL[item.category])}
                </span>
                <span className="spacer" />
                <Link to="/p/space" className="btn sp-close">닫기</Link>
            </div>

            <h2 id="sp-panel-title">{item.title}</h2>
            <p className="sp-summary">{orDash(item.content)}</p>

            <dl className="sp-meta">
                <div>
                    <dt>출처 자료</dt>
                    <dd><span className="sp-chip">{orDash(source?.title)}</span></dd>
                </div>
                <div>
                    <dt>파일</dt>
                    <dd><span className="sp-chip">{orDash(file)}</span></dd>
                </div>
                <div>
                    <dt>원본 위치</dt>
                    <dd><span className="sp-chip">{orDash(item.sourceLocation)}</span></dd>
                </div>
            </dl>

            {fields.length === 0 ? (
                <div className="empty">세부 내용이 없어요.</div>
            ) : (
                <dl className="space-detail sp-fields">
                    {fields.map(field => {
                        const skills = field.fieldType === 'SKILLS'
                            ? (field.content ?? '').split(',').map(skill => skill.trim()).filter(Boolean)
                            : [];
                        return (
                            <div key={field.experienceId}>
                                <dt>{field.title}</dt>
                                <dd>
                                    {field.fieldType === 'SKILLS' && skills.length > 0
                                        ? skills.map(skill => <span key={skill} className="badge b-blue">{skill}</span>)
                                        : orDash(field.content)}
                                </dd>
                            </div>
                        );
                    })}
                </dl>
            )}
        </aside>
    );
}

// ---------------------------------------------------------------- 경험 공간 (마인드맵 + 자세히 보기)
// /p/space/:nodeId 로 들어오면 마인드맵 옆에 그 경험을 펼쳐 보여 준다.
export function SpaceMap() {
    const { nodeId } = useParams();
    const selectedId = nodeId ? Number(nodeId) : null;
    const [nodes, error] = useExperiences();
    const [documents] = useFetched(getDocuments, '자료를 불러오지 못했어요.');
    const [filter, setFilter] = useState('ALL');

    const items = (nodes ?? []).filter(node => node.nodeType === 'ITEM');
    const count = category => items.filter(item => item.category === category).length;
    const categories = (nodes ?? []).filter(node =>
        node.nodeType === 'CATEGORY' && count(node.category) > 0 && (filter === 'ALL' || node.category === filter));
    const lastUpdated = (nodes ?? []).map(node => node.updatedAt).filter(Boolean).sort().at(-1);

    return (
        <>
            <div className="pf-head">
                <div>
                    <h1 className="pf-h1">경험 공간</h1>
                    <p className="sp-desc">올린 자료를 경험별로 정리해 보여드려요. 항목을 누르면 옆에서 자세한 내용을 볼 수 있어요.</p>
                </div>
                <Link className="btn primary pf-strong pf-btn" to="/p/space/importing">자료에서 가져오기</Link>
            </div>

            {nodes === null ? <LoadState error={error} /> : items.length === 0 ? (
                <div className="pf-card">
                    <div className="empty">
                        <p>아직 정리한 경험이 없어요. 올린 자료에서 가져와 주세요.</p>
                        <Link className="btn pf-btn" to="/p/space/importing">자료에서 가져오기</Link>
                    </div>
                </div>
            ) : (
                <>
                    <div className="row sp-bar">
                        <div className="pf-filter pf-chips" role="group" aria-label="종류로 거르기">
                            {[['ALL', '전체', items.length], ...CATEGORIES.map(([key, label]) => [key, label, count(key)])]
                                .map(([key, label, total]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        className="btn"
                                        aria-pressed={filter === key}
                                        onClick={() => setFilter(key)}
                                    >
                                        {label} <span className="n">{total}</span>
                                    </button>
                                ))}
                        </div>
                        <span className="spacer" />
                        <span className="small muted">마지막 정리 {lastUpdated ? shortDate(lastUpdated) : '-'}</span>
                    </div>

                    <div className={`sp-body${selectedId ? ' with-panel' : ''}`}>
                        {categories.length > 0 ? (
                            <MindMap categories={categories} nodes={nodes} selectedId={selectedId} fitKey={filter} />
                        ) : (
                            <div className="pf-card sp-none">
                                <div className="empty">{CATEGORY_LABEL[filter]}에 정리한 경험이 없어요.</div>
                            </div>
                        )}
                        {selectedId && <DetailPanel nodes={nodes} id={selectedId} documents={documents} />}
                    </div>
                </>
            )}
        </>
    );
}

// 경로(/p/space/:nodeId)는 그대로 두고, 같은 화면에서 패널로 연다.
export const SpaceDetail = SpaceMap;

// ---------------------------------------------------------------- 자료에서 가져오기
const STEP_BADGE = {
    wait: ['기다리는 중', 'b-gray'],
    now: ['정리하는 중…', 'b-yellow'],
    done: ['가져왔어요', 'b-green'],
    failed: ['가져오지 못했어요', 'b-red'],
};

export function SpaceImport() {
    const [documents, error, reloadDocuments] = useFetched(getDocuments, '자료를 불러오지 못했어요.');
    const [uploading, setUploading] = useState(false);
    const [unchecked, setUnchecked] = useState([]);
    const [steps, setSteps] = useState({}); // documentId → { state, message }
    const [running, setRunning] = useState(false);

    const items = (documents ?? []).filter(doc => CATEGORY_LABEL[doc.docType]);
    const isReady = doc => doc.latestVersion?.parseStatus === 'DONE';
    useParseWatch(
        items.filter(doc => doc.latestVersion?.parseStatus === 'PENDING').map(doc => doc.latestVersion.versionId).join(','),
        reloadDocuments,
    );
    const selected = items.filter(doc => isReady(doc) && !unchecked.includes(doc.documentId));
    const finished = !running && Object.keys(steps).length > 0;
    const doneCount = Object.values(steps).filter(step => step.state === 'done' || step.state === 'failed').length;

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

    const subOf = doc => {
        const version = doc.latestVersion;
        if (!isReady(doc)) return '아직 읽지 못한 자료예요';
        const parts = doc.docType === 'GITHUB'
            ? [version?.repoUrl?.replace(/^https?:\/\//, '')]
            : [version?.versionNo && `v${version.versionNo}`, version?.fileName];
        return orDash(parts.filter(Boolean).join(' · '));
    };

    return (
        <div className="pf-narrow">
            <div className="pf-head">
                <div>
                    <h1 className="pf-h1">자료에서 가져오기</h1>
                    <p className="sp-desc">자료마다 가장 최신 버전을 읽어 경험별로 나눠요. 자료가 많으면 시간이 조금 걸려요.</p>
                </div>
                <Link to="/p/space" className="btn pf-btn">경험 공간으로</Link>
            </div>

            {uploading && (
                <DocumentUploadDialog
                    onClose={() => setUploading(false)}
                    onDone={() => {
                        setUploading(false);
                        reloadDocuments();
                    }}
                />
            )}

            <section className="pf-card" aria-labelledby="sp-import-title">
                <div className="row" style={{ marginBottom: 14 }}>
                    <h2 id="sp-import-title">가져올 자료</h2>
                    <span className="spacer" />
                    <span className="small muted">다시 가져오면 그 자료에서 정리한 경험이 새 내용으로 바뀌어요.</span>
                </div>

                {documents === null ? (
                    <div className="empty" role={error ? 'alert' : 'status'}>{error || '자료를 불러오는 중이에요.'}</div>
                ) : items.length === 0 ? (
                    <div className="empty">
                        <p>가져올 자료가 없어요. 이력서나 포트폴리오를 먼저 올려 주세요.</p>
                        <button type="button" className="btn pf-btn" onClick={() => setUploading(true)}>+ 자료 올리기</button>
                    </div>
                ) : (
                    <div className="sp-opts" aria-live="polite">
                        {items.map(doc => {
                            const step = steps[doc.documentId];
                            const on = selected.includes(doc);
                            const [stepText, stepColor] = step ? STEP_BADGE[step.state] : [];

                            return (
                                <label
                                    key={doc.documentId}
                                    className={`pf-opt${on ? ' on' : ''}${isReady(doc) ? '' : ' off'}`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={on}
                                        disabled={running || !isReady(doc)}
                                        onChange={() => toggle(doc.documentId)}
                                    />
                                    <span className={`badge ${doc.docType === 'GITHUB' ? 'b-gray' : 'b-blue'}`}>
                                        {CATEGORY_LABEL[doc.docType]}
                                    </span>
                                    <span className="t">
                                        <b>{doc.title}</b>
                                        <small>{subOf(doc)}</small>
                                    </span>
                                    {step && (
                                        <span className={`badge ${stepColor}`} title={step.message}>{stepText}</span>
                                    )}
                                </label>
                            );
                        })}
                    </div>
                )}
            </section>

            {items.length > 0 && (
                <div className="pf-dock sp-dock">
                    <div className="sum" aria-live="polite">
                        <b>
                            {running ? `가져오는 중 · ${doneCount}/${Object.keys(steps).length}`
                                : selected.length ? `${selected.length}개 선택` : '고른 자료 없음'}
                        </b>
                        {selected.length > 0 && <div>{selected.map(doc => doc.title).join(' · ')}</div>}
                    </div>
                    <button
                        type="button"
                        className={`btn ${finished ? 'ghost' : 'go'}`}
                        disabled={running || selected.length === 0}
                        onClick={start}
                    >
                        <StableLabel
                            labels={['가져오기', '가져오는 중…', '다시 가져오기']}
                            current={running ? '가져오는 중…' : finished ? '다시 가져오기' : '가져오기'}
                        />
                    </button>
                    {finished && <Link className="btn go" to="/p/space">결과 보기 →</Link>}
                </div>
            )}
        </div>
    );
}
