import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getDocument, getDocuments, rateColor } from '../../api/api';
import { recommendPostings } from '../../api/analysisApi';
import { getPostings } from '../../api/postingApi';
import { OrgIcon } from '../../components/ui';
import DocumentUploadDialog from './DocumentUploadDialog';
import { useParseWatch } from './useParseWatch';

export function RecommendProgress() {
    return <Navigate to="/p/recommend" replace />;
}

const COLUMNS = [
    {
        type: 'RESUME',
        label: '이력서',
        rule: '1개 선택',
        multi: false,
        upload: '이력서 PDF 올리기',
        icon: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M10 12h5M10 16h5" /></>,
    },
    {
        type: 'PORTFOLIO',
        label: '포트폴리오',
        rule: '1개 선택',
        multi: false,
        upload: '포트폴리오 PDF 올리기',
        icon: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>,
    },
    {
        type: 'GITHUB',
        label: 'GitHub',
        rule: '저장소마다 1개',
        multi: true,
        upload: 'GitHub 저장소 올리기',
        icon: <><path d="M8 17l-5-5 5-5" /><path d="M16 7l5 5-5 5" /></>,
    },
];

const PARSE_LABEL = { PENDING: ['추출 대기', 'b-yellow'], FAILED: ['추출 실패', 'b-red'] };

const shortDate = value => (value ? value.slice(5, 10).replace('-', '.') : '');

// 자료별 버전을 모두 불러와 종류별 선택지로 바꾼다. (홈의 추천 공고 상자도 쓴다)
export async function loadOptions() {
    const documents = (await getDocuments())
        .filter(doc => COLUMNS.some(column => column.type === doc.docType));
    const details = await Promise.all(documents.map(doc => getDocument(doc.documentId)));

    return details.flatMap(detail => {
        const versions = [...(detail.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);
        // GitHub는 저장소마다 최신 버전 하나만 고른다.
        const shown = detail.docType === 'GITHUB' ? versions.slice(0, 1) : versions;
        const latestNo = versions[0]?.versionNo;

        return shown.map(version => ({
            versionId: version.versionId,
            documentId: detail.documentId,
            type: detail.docType,
            label: detail.docType === 'GITHUB' ? detail.title : `${detail.title} v${version.versionNo}`,
            sub: detail.docType === 'GITHUB'
                ? (version.commitSha ? `커밋 ${version.commitSha.slice(0, 7)}` : 'README')
                : [shortDate(version.createdAt), version.versionNo === latestNo && '최신'].filter(Boolean).join(' · '),
            ready: version.parseStatus === 'DONE',
            parseStatus: version.parseStatus,
        }));
    });
}

// 처음 열면 종류마다 사용할 수 있는 가장 최근 버전을 골라 둔다.
export function defaultSelection(options) {
    const selected = [];
    COLUMNS.forEach(column => {
        const ready = options.filter(option => option.type === column.type && option.ready);
        if (column.multi) selected.push(...ready.map(option => option.versionId));
        else if (ready[0]) selected.push(ready[0].versionId);
    });
    return selected;
}

// P08 · 공고 추천 1단계: 자료 고르기
export function RecommendResult() {
    const navigate = useNavigate();
    const [options, setOptions] = useState(null);
    const [selected, setSelected] = useState([]);
    const [error, setError] = useState('');
    const [uploadType, setUploadType] = useState(null);
    // 이 화면에서 올린 자료 ID. 추출이 끝나면 자동으로 골라 준다.
    const uploaded = useRef([]);

    // 올린 자료를 목록에 반영한다. 다시 불러오지 못하면 지금 목록을 그대로 둔다.
    async function refresh() {
        const items = await loadOptions().catch(() => null);
        if (!items) return;
        setOptions(items);

        const ready = items.filter(item => item.ready && uploaded.current.includes(item.documentId));
        if (!ready.length) return;
        uploaded.current = uploaded.current.filter(id => !ready.some(item => item.documentId === id));
        setSelected(current => ready.reduce((ids, item) => {
            const multi = COLUMNS.find(column => column.type === item.type).multi;
            const taken = items.some(other => other.type === item.type && ids.includes(other.versionId));
            return multi || !taken ? [...ids, item.versionId] : ids;
        }, current));
    }

    useParseWatch(
        (options ?? []).filter(option => option.parseStatus === 'PENDING').map(option => option.versionId).join(','),
        refresh,
    );

    useEffect(() => {
        let active = true;
        loadOptions()
            .then(items => {
                if (!active) return;
                setOptions(items);
                setSelected(defaultSelection(items));
            })
            .catch(failure => {
                if (active) setError(failure.message || '내 자료를 불러오지 못했어요.');
            });
        return () => { active = false; };
    }, []);

    function toggle(column, option, checked) {
        setSelected(current => {
            if (column.multi) {
                return checked
                    ? [...current, option.versionId]
                    : current.filter(id => id !== option.versionId);
            }
            const others = current.filter(id =>
                !options.some(item => item.versionId === id && item.type === column.type));
            return [...others, option.versionId];
        });
    }

    const picked = (options ?? []).filter(option => selected.includes(option.versionId));

    function start() {
        if (!picked.length) return;
        navigate('/p/recommend/result', {
            state: {
                versionIds: picked.map(option => option.versionId),
                picked: picked.map(option => ({
                    type: COLUMNS.find(column => column.type === option.type).label,
                    label: option.label,
                })),
            },
        });
    }

    return (
        <div className="pf-pick">
            <Steps current={1} />
            <h1 className="pf-h1" style={{ fontSize: 28 }}>어떤 자료로 추천받을까요?</h1>

            {error && <p role="alert">{error}</p>}
            {!options && !error && <p role="status">내 자료를 불러오는 중이에요.</p>}

            {options && (
                <div className="pf-cols">
                    {COLUMNS.map(column => {
                        const items = options.filter(option => option.type === column.type);
                        const count = items.filter(option => selected.includes(option.versionId)).length;

                        return (
                            <div key={column.type} className="pf-col">
                                <fieldset>
                                    <legend>
                                        <span className="head">
                                            <span className="ic" aria-hidden="true">
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{column.icon}</svg>
                                            </span>
                                            <span style={{ flex: 1 }}>
                                                <b>{column.label}</b>
                                                <small>{column.rule}</small>
                                            </span>
                                            {count > 0 && <span className="badge b-blue">{count}개</span>}
                                        </span>
                                    </legend>

                                    {items.length === 0 ? (
                                        <div className="pf-empty-slot">
                                            <span>등록한 {column.label} 없음</span>
                                            <button type="button" className="btn pf-btn" onClick={() => setUploadType(column.type)}>+ {column.upload}</button>
                                        </div>
                                    ) : items.map(option => {
                                        const on = selected.includes(option.versionId);
                                        const [statusLabel, statusClass] = PARSE_LABEL[option.parseStatus] ?? ['상태 확인 필요', 'b-gray'];

                                        return (
                                            <label
                                                key={option.versionId}
                                                className={`pf-opt${on ? ' on' : ''}${option.ready ? '' : ' off'}`}
                                            >
                                                <input
                                                    type={column.multi ? 'checkbox' : 'radio'}
                                                    name={`pick-${column.type}`}
                                                    checked={on}
                                                    disabled={!option.ready}
                                                    onChange={event => toggle(column, option, event.target.checked)}
                                                />
                                                <span className="t">
                                                    <b>{option.label}</b>
                                                    {option.sub && <small>{option.sub}</small>}
                                                </span>
                                                {!option.ready && <span className={`badge ${statusClass}`}>{statusLabel}</span>}
                                            </label>
                                        );
                                    })}
                                </fieldset>
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="pf-dock">
                <div className="sum" aria-live="polite">
                    <b>{picked.length ? `${picked.length}개 선택` : '고른 자료 없음'}</b>
                    {picked.length > 0 && <div>{picked.map(option => option.label).join(' · ')}</div>}
                </div>
                <Link to="/p/documents" className="btn ghost">내 자료 관리</Link>
                <button type="button" className="btn go" disabled={!picked.length} onClick={start}>
                    추천 받기 →
                </button>
            </div>

            {uploadType && (
                <DocumentUploadDialog
                    docType={uploadType}
                    onClose={() => setUploadType(null)}
                    onDone={result => {
                        uploaded.current.push(result.documentId);
                        setUploadType(null);
                        refresh();
                    }}
                />
            )}
        </div>
    );
}

// P08 · 공고 추천 2단계: 추천 결과
export function RecommendOutcome() {
    const { state } = useLocation();
    const versionIds = state?.versionIds;
    const [recommendation, setRecommendation] = useState(null);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [loadingMore, setLoadingMore] = useState(false);
    const [moreError, setMoreError] = useState('');
    // 개발 모드(StrictMode)에서 같은 추천 요청이 두 번 저장되지 않게 막는다.
    const requested = useRef(-1);

    useEffect(() => {
        if (!versionIds?.length || requested.current === attempt) return;
        requested.current = attempt;

        setRecommendation(null);
        setError('');
        recommendPostings(versionIds)
            .then(setRecommendation)
            .catch(failure => setError(failure.message || '공고 추천을 완료하지 못했어요.'));
    }, [versionIds, attempt]);

    if (!versionIds?.length) return <Navigate to="/p/recommend" replace />;

    const results = recommendation?.results ?? [];
    // 더 받은 공고의 매칭률이 더 높을 수 있어, '가장 잘 맞아요'는 순서가 아니라 매칭률로 정한다.
    const best = results.reduce((top, posting) => (Number(posting.matchRate ?? -1) > Number(top?.matchRate ?? -1) ? posting : top), null);

    // 보여준 공고를 뺀 다음 공고를 받아 목록 아래에 붙인다.
    const loadMore = () => {
        setLoadingMore(true);
        setMoreError('');
        recommendPostings(versionIds, results.map(posting => posting.postingId))
            .then(more => setRecommendation(current => ({ ...more, results: [...current.results, ...more.results] })))
            .catch(failure => setMoreError(failure.message || '공고를 더 추천받지 못했어요.'))
            .finally(() => setLoadingMore(false));
    };

    return (
        <div className="pf-result">
            <Steps current={2} />
            <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <h1 className="pf-h1" style={{ fontSize: 28 }}>
                    추천 공고
                    {recommendation && (
                        <span style={{ fontSize: 18, color: '#5f6c79', fontWeight: 500 }}> {results.length}건</span>
                    )}
                </h1>
                <span className="spacer" />
                <Link to="/p/recommend" className="pf-link">자료 다시 고르기</Link>
            </div>

            <div className="pf-picked" aria-label="고른 자료">
                {(state.picked ?? []).map(item => (
                    <span key={item.type + item.label}><i>{item.type}</i>{item.label}</span>
                ))}
            </div>

            {!recommendation && !error && <Waiting />}

            {error && (
                <div className="pf-card" role="alert" style={{ marginTop: 20 }}>
                    <p style={{ marginTop: 0 }}>{error}</p>
                    <button type="button" className="btn" onClick={() => setAttempt(value => value + 1)}>
                        다시 시도
                    </button>
                </div>
            )}

            {recommendation && results.length === 0 && (
                <div className="pf-card empty" style={{ marginTop: 20 }}>추천할 게시 공고가 없어요.</div>
            )}

            {results.length > 0 && (
                <section className="pf-recs" aria-label="추천 결과, 추천받은 5개씩 매칭률 높은 순">
                    {results.map((posting, index) => (
                        <RecommendCard key={posting.postingId} posting={posting} index={index % 5} best={posting === best} versionIds={versionIds} />
                    ))}
                </section>
            )}

            {loadingMore && (
                <div className="pf-wait" role="status" style={{ marginTop: 14 }}>
                    <span className="pf-pulse" aria-hidden="true"><i /><i /><i /></span>
                    <b>다음 공고와 비교하고 있어요</b>
                </div>
            )}

            {moreError && <p role="alert" style={{ textAlign: 'center' }}>{moreError}</p>}

            {recommendation?.hasMore && !loadingMore && (
                <div style={{ marginTop: 20, textAlign: 'center' }}>
                    <button type="button" className="btn" onClick={loadMore}>더 추천받기</button>
                </div>
            )}
        </div>
    );
}

function Steps({ current }) {
    const step = (number, label) => (
        <li className={number <= current ? 'on' : ''} aria-current={number === current ? 'step' : undefined}>
            <span className="dot">
                {number < current ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                ) : number}
            </span>
            {/* 지금 단계만 굵게 바뀌어도 옆 단계가 밀리지 않게, 굵은 글자 폭을 미리 잡는다 (styles.css .pf-steps .label) */}
            <span className="label" data-label={label}>{label}</span>
        </li>
    );

    return (
        <ol className="pf-steps" aria-label="추천 단계">
            {step(1, '자료 고르기')}
            <li aria-hidden="true" className={`line${current > 1 ? ' on' : ''}`} />
            {step(2, '추천 결과')}
        </ol>
    );
}

function Waiting() {
    return (
        <div className="pf-recs">
            <div className="pf-wait" role="status" aria-live="polite">
                <span className="pf-pulse" aria-hidden="true"><i /><i /><i /></span>
                <b>게시 중인 공고와 비교하고 있어요</b>
            </div>
            {[1, 0.8, 0.6, 0.4].map((opacity, index) => (
                <div key={opacity} className="pf-skel" aria-hidden="true" style={{ opacity, '--d': `${index * 0.15}s` }}>
                    <div className="sk" style={{ width: 48, height: 48, borderRadius: 10, flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div className="sk" style={{ width: 90, height: 12 }} />
                        <div className="sk" style={{ width: '55%', height: 18 }} />
                        <div className="sk" style={{ width: '100%', height: 8, borderRadius: 4 }} />
                    </div>
                    <div className="sk" style={{ width: 80, height: 40, flexShrink: 0 }} />
                    <div className="sk" style={{ width: 190, height: 44, borderRadius: 8, flexShrink: 0 }} />
                </div>
            ))}
        </div>
    );
}

// 매칭률 100% 공고에 한 번 터지는 폭죽 — 터지는 자리(카드 안 위치 %)와 시작 시간(초)
const BURSTS = [{ x: 14, y: 30, at: 0 }, { x: 84, y: 24, at: 0.35 }, { x: 50, y: 12, at: 0.7 }];
const SPARKS = 16;
const SPARK_COLORS = ['#f2b90c', '#ffd95a', '#0873b0', '#2bb673', '#f0607f'];

function Fireworks() {
    return (
        <span className="pf-fireworks" aria-hidden="true">
            {BURSTS.map(burst => Array.from({ length: SPARKS }, (_, i) => {
                const angle = (i / SPARKS) * Math.PI * 2;
                const reach = i % 2 ? 62 : 92;
                return (
                    <i
                        key={`${burst.x}-${i}`}
                        style={{
                            left: `${burst.x}%`,
                            top: `${burst.y}%`,
                            background: SPARK_COLORS[i % SPARK_COLORS.length],
                            '--dx': `${Math.round(Math.cos(angle) * reach)}px`,
                            '--dy': `${Math.round(Math.sin(angle) * reach)}px`,
                            '--at': `${burst.at}s`,
                        }}
                    />
                );
            }))}
        </span>
    );
}

function RecommendCard({ posting, index, best, versionIds }) {
    const organization = posting.orgName || '기업';
    const detailPath = '/p/postings/' + posting.postingId;
    const rate = posting.matchRate == null ? null : Math.round(Number(posting.matchRate));
    const perfect = rate === 100;

    return (
        <article className={`pf-rec${best ? ' best' : ''}${perfect ? ' perfect' : ''}`} style={{ '--i': index, '--rec-line': rate == null ? undefined : rateColor(rate) }}>
            {perfect && <Fireworks />}
            <OrgIcon name={organization} color={best ? 'var(--navy)' : '#0873b0'} />
            <div className="info">
                <div className="org">
                    {organization}
                    {best && <span className="badge b-blue">가장 잘 맞아요</span>}
                </div>
                <Link to={detailPath} className="title">{posting.title}</Link>
                {rate == null ? (
                    <div className="meter">평가할 요건 없음</div>
                ) : (
                    <div className="meter">
                        <div role="img" aria-label={`충족 ${posting.matchedCount}, 평가 ${posting.evaluatedCount}`}>
                            <div style={{ width: `${rate}%`, background: perfect ? undefined : rateColor(rate) }} />
                        </div>
                        충족 {posting.matchedCount} / 평가 {posting.evaluatedCount}
                    </div>
                )}
            </div>
            <div className="pct">
                <b style={{ color: rateColor(rate) }}>{rate == null ? '–' : `${rate}%`}</b>
                <small>매칭률</small>
            </div>
            <div className="acts">
                <Link className="btn" to={detailPath}>공고 보기</Link>
                {rate != null && (
                    <Link className={`btn${best ? ' primary pf-strong' : ''}`} to={detailPath + '?compare=1'} state={{ versionIds }}>근거 확인</Link>
                )}
            </div>
        </article>
    );
}

export function PublishedPostings({ limit }) {
    const [postings, setPostings] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        getPostings()
            .then(items => {
                if (active) setPostings(items);
            })
            .catch(failure => {
                if (active) setError(failure.message || '공고 목록을 불러올 수 없어요.');
            });

        return () => { active = false; };
    }, []);

    if (error) return <p role="alert">{error}</p>;
    if (postings === null) return <p role="status">공고를 불러오는 중이에요.</p>;
    if (postings.length === 0) return <p className="muted">게시 중인 공고가 없어요.</p>;

    const visiblePostings = limit === undefined ? postings : postings.slice(0, limit);
    return visiblePostings.map(posting => <PostingRow key={posting.id} posting={posting} />);
}

function PostingRow({ posting }) {
    const organization = posting.orgName || '기업';
    const detailPath = '/p/postings/' + (posting.postingId ?? posting.id);

    return (
        <div className="list-row">
            <OrgIcon name={organization} color="var(--blue)" />
            <div>
                <div className="small muted">{organization}</div>
                <Link to={detailPath}><b>{posting.title}</b></Link>
            </div>
            <span className="spacer" />
            <Link className="btn" to={detailPath + '?compare=1'}>내 자료와 비교</Link>
        </div>
    );
}
