import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { matchPostingMaterials } from '../../api/analysisApi';
import { getAnalysis, getMyApplications, reqOf } from '../../api/api';
import { addBookmark, getBookmarks, getPosting, removeBookmark } from '../../api/postingApi';
import { EvidenceList, VerdictSummary } from '../../components/Evidence';
import PostingOriginalFile from '../../components/PostingOriginalFile';
import { ReportButton } from '../../components/Report';
import {
    CardHead, KindBadge, OrgIcon, PageHead, Rate, VerdictBadge, useLoad, useToast,
} from '../../components/ui';
import ApplyDialog from './ApplyDialog';
import PostingVersionPicker, { pickedVersions, typeLabel, useDocumentVersions } from './PostingVersionPicker';
import './posting.css';

// 서버가 반환한 요건을 종류별로 표시한다.
const GROUPS = [
    ['REQUIRED', '필수 요건'],
    ['PREFERRED', '우대 요건'],
    ['DUTY', '담당 업무'],
    ['TALENT', '인재상 키워드'],
];

// 자료 이름과 버전 (값이 없으면 "-")
const versionLabel = (title, versionNo) => `${title || '-'}${versionNo != null ? ` v${versionNo}` : ''}`;

export function PostingDetail() {
    const { postingId } = useParams();
    const [params] = useSearchParams();
    const openComparison = params.get('compare') === '1';
    const { state } = useLocation();
    const initialVersionIds = openComparison ? state?.versionIds : undefined;

    // 다른 공고로 이동하면 자료 선택과 비교 결과를 초기화한다.
    return (
        <PostingDetailContent
            key={`${postingId}:${openComparison}`}
            id={Number(postingId)}
            openComparison={openComparison}
            initialVersionIds={initialVersionIds}
        />
    );
}

function PostingDetailContent({ id, openComparison, initialVersionIds }) {
    const [posting, setPosting] = useState(null);
    const [closed, setClosed] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [bookmarked, setBookmarked] = useState(null);
    // 관심 공고 오류는 화면 아래에 잠깐 띄운다 (머리글 아래에 문구가 끼어들어 본문이 밀리지 않게)
    const [toast, showToast] = useToast();
    const [savingBookmark, setSavingBookmark] = useState(false);
    // 본문 보기: posting(공고 원문) · pick(자료 고르기) · result(매칭 결과)
    const [view, setView] = useState(
        openComparison ? (initialVersionIds?.length ? 'result' : 'pick') : 'posting',
    );
    const [documents, documentsError, reloadDocuments] = useDocumentVersions();
    const [documentVersionIds, setDocumentVersionIds] = useState(initialVersionIds ?? []);
    const [comparison, setComparison] = useState(null);
    const [comparisonError, setComparisonError] = useState('');
    const [comparing, setComparing] = useState(false);
    const [applied, setApplied] = useState(false);
    const [applying, setApplying] = useState(false);
    // 개발 모드(StrictMode)에서 자동 비교 요청이 두 번 나가지 않게 막는다.
    const autoCompared = useRef(false);

    useEffect(() => {
        if (!Number.isSafeInteger(id) || id < 1) return;

        let active = true;

        // 공고 본문과 현재 버전의 요건을 조회한다.
        getPosting(id)
            .then(data => {
                if (!active) return;
                setPosting(data);
                setClosed(Boolean(data.closeAt) && new Date(data.closeAt) < new Date());
            })
            .catch(error => {
                if (active) setLoadError(error.message || '공고를 불러오지 못했어요.');
            });

        // 로그인한 회원의 관심 공고 목록에서 현재 공고를 확인한다.
        getBookmarks()
            .then(items => {
                if (active) {
                    setBookmarked((items ?? []).some(item => Number(item.id) === id));
                }
            })
            .catch(error => {
                if (active) {
                    showToast(error.message || '관심 공고 상태를 불러오지 못했어요.');
                }
            });

        // 이미 지원한 공고인지 확인한다. 조회에 실패해도 중복 지원은 서버에서 막는다.
        getMyApplications()
            .then(items => {
                if (active) setApplied((items ?? []).some(item => Number(item.postingId) === id));
            })
            .catch(() => {});

        return () => {
            active = false;
        };
    }, [id]);

    // 매칭 결과가 있어야 지원할 수 있으므로, 없으면 자료 선택부터 안내한다.
    function startApply() {
        if (comparison) {
            setApplying(true);
            return;
        }
        setView(comparing ? 'result' : 'pick');
        showToast(comparing ? '매칭률 계산이 끝나면 지원할 수 있어요.' : '자료를 골라 매칭률을 계산한 뒤 지원할 수 있어요.');
    }

    // 서버에서 저장 또는 해제가 성공한 뒤 버튼 상태를 바꾼다.
    async function toggleBookmark() {
        if (bookmarked === null || savingBookmark) return;

        const nextBookmarked = !bookmarked;
        setSavingBookmark(true);

        try {
            if (nextBookmarked) {
                await addBookmark(id);
            } else {
                await removeBookmark(id);
            }
            setBookmarked(nextBookmarked);
        } catch (error) {
            showToast(error.message || '관심 공고를 변경하지 못했어요.');
        } finally {
            setSavingBookmark(false);
        }
    }

    // 고른 자료가 바뀌면 이전 비교 결과는 더 이상 맞지 않으므로 지운다.
    function changeSelectedVersions(nextIds) {
        setDocumentVersionIds(nextIds);
        setComparison(null);
        setComparisonError('');
    }

    // 추천에서 넘어오면 추천에 쓴 자료로 저장된 분석 결과를 바로 불러온다.
    useEffect(() => {
        if (autoCompared.current || !initialVersionIds?.length) return;
        autoCompared.current = true;
        requestComparison(initialVersionIds);
    }, [initialVersionIds]);

    // 현재 공고 ID와 선택한 자료 버전 ID로 매칭을 요청한다. 결과는 한 화면에 크게 보여 준다.
    async function runComparison(event) {
        event.preventDefault();
        if (comparing || documentVersionIds.length === 0) return;
        setView('result');
        await requestComparison(documentVersionIds);
    }

    async function requestComparison(versionIds) {
        setComparing(true);
        setComparison(null);
        setComparisonError('');

        try {
            const result = await matchPostingMaterials(id, versionIds);
            setComparison(result);
        } catch (error) {
            setComparisonError(error.message || '자료 비교를 완료하지 못했어요.');
        } finally {
            setComparing(false);
        }
    }

    if (!Number.isSafeInteger(id) || id < 1) {
        return <div className="empty">올바른 공고 주소가 아니에요.</div>;
    }

    if (loadError) {
        return <div className="empty" role="alert">{loadError}</div>;
    }

    if (!posting) {
        return <div className="empty" role="status">공고를 불러오는 중이에요.</div>;
    }

    const orgName = posting.orgName || '기업';
    const conditions = [
        posting.jobCategory,
        posting.location,
        posting.careerLevel,
        posting.employmentType,
    ].filter(Boolean);

    // 등록된 조건과 마감 일시, 지원자 수(1명 이상일 때)를 상세 제목 아래에 표시한다.
    const deadline = posting.closeAt
        ? `${posting.closeAt.replace('T', ' ').slice(0, 16)} 마감`
        : '';
    const applicants = posting.applicantCount > 0 && `지원자 ${posting.applicantCount.toLocaleString()}명`;
    const metadata = [...conditions, deadline, applicants].filter(Boolean).join(' · ');

    const picked = pickedVersions(documents, documentVersionIds);
    const feedbackParams = new URLSearchParams({ postingId: String(id) });

    // 이력서를 한 버전만 골랐을 때 첨삭 화면에서 그 버전을 미리 선택한다.
    const resumes = picked.filter(version => version.docType === 'RESUME');
    if (resumes.length === 1) {
        feedbackParams.set('documentId', String(resumes[0].documentId));
        feedbackParams.set('versionId', String(resumes[0].versionId));
    }
    const feedbackPath = `/p/cover-letter?${feedbackParams.toString()}`;

    // 매칭을 한 번 요청하면 결과를 주인공으로, 자료 · 공고는 왼쪽 패널에서 다시 고를 수 있게 한다.
    const hasResult = comparing || Boolean(comparison) || Boolean(comparisonError);
    const docTypeOf = versionId => typeLabel(
        documents?.find(document => document.versions.some(version => version.versionId === versionId))?.docType,
    );
    const chips = comparison
        ? comparison.selectedVersions.map(version => ({
            id: version.versionId,
            type: docTypeOf(version.versionId),
            label: versionLabel(version.title, version.versionNo),
        }))
        : picked.map(version => ({
            id: version.versionId,
            type: typeLabel(version.docType),
            label: versionLabel(version.title, version.versionNo),
        }));

    return (
        <>
            <header className="pd-head">
                <OrgIcon name={orgName} color="var(--blue)" />
                <div className="pd-head-info">
                    <div className="pd-org">{orgName}</div>
                    <h1>{posting.title || '-'}</h1>
                    <div className="pd-meta">
                        {conditions.map(condition => <span key={condition} className="pd-chip">{condition}</span>)}
                        {[deadline, applicants].filter(Boolean).map(text => <span key={text} className="pd-chip line">{text}</span>)}
                        {!metadata && <span className="pd-chip">-</span>}
                    </div>
                </div>
                <div className="pd-head-acts">
                    <button
                        type="button"
                        className={`btn pd-icon${bookmarked ? ' on' : ''}`}
                        onClick={toggleBookmark}
                        disabled={bookmarked === null || savingBookmark}
                        aria-pressed={bookmarked === true}
                        aria-label="관심 공고"
                        title={bookmarked ? '관심 공고 해제' : '관심 공고 저장'}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill={bookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                            <path d="M6 3h12v18l-6-4.5L6 21z" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        className="btn pf-btn"
                        onClick={() => setView('pick')}
                        aria-pressed={view === 'pick'}
                    >
                        내 자료와 비교
                    </button>
                    <Link to={feedbackPath} className="btn pf-btn">이력서 자기소개 첨삭</Link>
                    {applied ? (
                        <Link to="/p/applications" className="btn pf-btn">지원 완료 · 내역 보기</Link>
                    ) : (
                        <button type="button" className="btn primary pf-btn" disabled={closed} onClick={startApply}>
                            {closed ? '지원 마감' : '지원하기'}
                        </button>
                    )}
                    <MoreMenu postingId={id} />
                </div>
            </header>

            {applying && comparison && (
                <ApplyDialog posting={posting} comparison={comparison} onClose={() => setApplying(false)} />
            )}

            {toast}

            {view === 'pick' ? (
                <form className="pd-pick" onSubmit={runComparison}>
                    <div className="pd-pick-head">
                        <h2>어떤 자료와 비교할까요?</h2>
                        <p>자료마다 버전을 하나씩 고를 수 있어요. 추출이 완료된 버전만 선택할 수 있어요.</p>
                    </div>

                    {/* 매칭 요청이 진행되는 동안 자료 선택을 고정한다. */}
                    <fieldset disabled={comparing} className="pd-fieldset" aria-label="비교할 자료 버전 선택">
                        <PostingVersionPicker
                            documents={documents}
                            error={documentsError}
                            documentVersionIds={documentVersionIds}
                            onSelectionChange={changeSelectedVersions}
                            onUploaded={reloadDocuments}
                        />
                    </fieldset>

                    <div className="pf-dock">
                        <div className="sum" aria-live="polite">
                            <b>{documentVersionIds.length ? `${documentVersionIds.length}개 선택` : '고른 자료 없음'}</b>
                            {chips.length > 0 && <div>{chips.map(chip => `${chip.type} · ${chip.label}`).join('  ·  ')}</div>}
                        </div>
                        <button type="button" className="btn ghost" onClick={() => setView(hasResult ? 'result' : 'posting')}>
                            {hasResult ? '결과로 돌아가기' : '공고로 돌아가기'}
                        </button>
                        <button type="submit" className="btn go" disabled={comparing || documentVersionIds.length === 0}>
                            매칭률 계산 →
                        </button>
                    </div>
                </form>
            ) : hasResult ? (
                <div className="pd-focus">
                    <aside className="pd-side">
                        <div className="pd-tabs" role="group" aria-label="보기 전환">
                            <button type="button" aria-pressed={view === 'result'} onClick={() => setView('result')}>
                                매칭 결과
                            </button>
                            <button type="button" aria-pressed={view === 'posting'} onClick={() => setView('posting')}>
                                공고 원문 · 요건
                            </button>
                        </div>

                        <div className="pd-side-block">
                            <div className="pd-side-title">비교한 자료</div>
                            {chips.length ? (
                                <ul className="pd-side-list">
                                    {chips.map(chip => (
                                        <li key={chip.id}><i>{chip.type}</i><span>{chip.label}</span></li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="pd-side-none">-</p>
                            )}
                            <button type="button" className="btn pf-btn block" onClick={() => setView('pick')}>
                                자료 다시 고르기
                            </button>
                        </div>
                    </aside>

                    <div className="pd-main">
                        {view === 'result' ? (
                            <MaterialComparisonResults
                                orgName={orgName}
                                comparison={comparison}
                                comparing={comparing}
                                error={comparisonError}
                                chips={chips}
                                feedbackPath={feedbackPath}
                            />
                        ) : (
                            <PostingBody id={id} posting={posting} stacked />
                        )}
                    </div>
                </div>
            ) : (
                <PostingBody id={id} posting={posting} />
            )}
        </>
    );
}

// 신고처럼 자주 쓰지 않는 동작을 모아 두는 더보기(⋯) 메뉴
function MoreMenu({ postingId }) {
    const [open, setOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!open) return;

        // 메뉴 밖을 누르거나 Esc를 누르면 닫는다 (신고 창은 메뉴 안에 있으므로 창을 눌러도 닫히지 않는다)
        const closeOutside = event => {
            if (!menuRef.current?.contains(event.target)) setOpen(false);
        };
        const closeOnEscape = event => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', closeOutside);
        document.addEventListener('keydown', closeOnEscape);

        return () => {
            document.removeEventListener('mousedown', closeOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [open]);

    return (
        <div className="pd-more" ref={menuRef}>
            <button
                type="button"
                className="btn pd-icon"
                aria-label="더보기"
                aria-haspopup="true"
                aria-expanded={open}
                onClick={() => setOpen(value => !value)}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
                </svg>
            </button>
            {open && (
                <div className="pd-more-pop">
                    <ReportButton targetType="POSTING" targetId={postingId} label="공고 신고" />
                </div>
            )}
        </div>
    );
}

// 공고 원문 · 요건 · 핵심 키워드. stacked면 결과 화면 오른쪽 본문에 한 줄로 쌓는다.
function PostingBody({ id, posting, stacked = false }) {
    const requirements = posting.requirements ?? [];

    const original = (
        <div className="card">
            <CardHead title="공고 원문" />
            {posting.hasOriginalFile ? (
                <PostingOriginalFile postingId={id} fileName={posting.originalFileName} />
            ) : (
                <div className="quote" style={{ lineHeight: 1.9, whiteSpace: 'pre-wrap' }}>
                    {posting.description || '등록된 공고 본문이 없어요.'}
                </div>
            )}
        </div>
    );

    const requirementCard = (
        <div className="card">
            <CardHead title="공고 요건" />
            {requirements.length === 0 && (
                <div className="empty">등록된 공고 요건이 없어요.</div>
            )}

            {GROUPS.map(([kind, label]) => {
                const items = requirements.filter(item => item.kind === kind);
                if (!items.length) return null;

                return (
                    <div key={kind} style={{ marginBottom: 10 }}>
                        <div className="small muted" style={{ margin: '8px 0 2px' }}>
                            {label} · {items.length}
                        </div>
                        {items.map(item => (
                            <div key={item.id} className="list-row">
                                {item.content}
                            </div>
                        ))}
                    </div>
                );
            })}
        </div>
    );

    const keywords = (
        <div className="card">
            <CardHead title="핵심 키워드" />
            {posting.keywords ? (
                <div className="pd-keywords">
                    {posting.keywords.split(',').map(word => word.trim()).filter(Boolean).map(word => (
                        <span key={word} className="chip">{word}</span>
                    ))}
                </div>
            ) : (
                <div className="small muted">-</div>
            )}
        </div>
    );

    if (stacked) {
        return <div>{original}{requirementCard}{keywords}</div>;
    }

    return (
        <div className="split">
            <div className="col">
                {original}
                {requirementCard}
            </div>
            <div className="col">{keywords}</div>
        </div>
    );
}

// 시안 P09 근거 확인: 요약(고른 자료 · 매칭률) → 미충족 → 충족(접힘)
function MaterialComparisonResults({ orgName, comparison, comparing, error, chips, feedbackPath }) {
    if (comparing) {
        return (
            <div className="pf-wait" role="status" aria-live="polite">
                <span className="pf-pulse" aria-hidden="true"><i /><i /><i /></span>
                <b>선택한 자료가 공고 요건을 얼마나 충족하는지 확인하고 있어요</b>
            </div>
        );
    }

    if (error) {
        return <div className="pf-card" role="alert" style={{ color: 'var(--red)' }}>{error}</div>;
    }

    // 근거에 연결된 자료 이름과 버전 번호를 찾는다.
    const versions = new Map(
        comparison.selectedVersions.map(version => [version.versionId, version]),
    );
    const sourceOf = versionId => {
        const version = versions.get(versionId);
        return version ? versionLabel(version.title, version.versionNo) : '-';
    };

    return (
        <section className="pd-result" aria-labelledby="pd-result-title">
            <div className="pd-summary">
                <div className="pd-summary-info">
                    <span className="small muted">
                        {orgName} · 공고 {comparison.postingVersion != null ? `v${comparison.postingVersion}` : '-'} 기준
                    </span>
                    <h2 id="pd-result-title">공고 매칭 결과</h2>
                    <div className="pf-picked" aria-label="고른 자료">
                        {chips.length
                            ? chips.map(chip => <span key={chip.id}><i>{chip.type}</i>{chip.label}</span>)
                            : <span>-</span>}
                    </div>
                </div>
                <VerdictSummary
                    results={comparison.results}
                    rate={comparison.matchRate}
                    matched={comparison.matchedCount}
                    evaluated={comparison.evaluatedCount}
                />
            </div>

            <EvidenceList
                results={comparison.results}
                sourceOf={sourceOf}
                actions={(
                    <>
                        <Link to={feedbackPath} className="btn primary pf-btn">이력서 첨삭으로 보완하기</Link>
                        <Link to="/p/documents" className="btn pf-btn">자료 추가</Link>
                    </>
                )}
            />
        </section>
    );
}

// 기존 요건별 근거 화면에서 사용하는 컴포넌트다.
export function EvidencePage() {
    const id = Number(useParams().analysisId);
    const [a] = useLoad(() => getAnalysis(id), [id]);
    const [toast, show] = useToast();

    if (!a) return null;

    const p = a.postingId === 7 ? '모노랩스 · 신입 백엔드 개발자' : '공고';

    return (
        <>
            <PageHead
                title={`${p} · 요건별 근거`}
                desc={`요건마다 내 자료의 어느 부분이 근거인지 보여줘요 · ${a.versions.join(' · ')} 기준`}
            >
                <button className="btn" onClick={() => show('체크리스트 PDF를 내려받아요 (ANL-07)')}>
                    체크리스트 PDF 다운로드
                </button>
                <Link to="/p/cover-letter" className="btn primary">보완 제안 보기</Link>
                <ReportButton targetType="ANALYSIS" targetId={id} label="분석 결과 신고" />
            </PageHead>

            <div className="split left">
                <div className="card">
                    <CardHead title="매칭률" sub="근거가 연결된 요건 ÷ 평가 요건 수" />
                    <VerdictSummary
                        results={a.results}
                        rate={a.matchRate ?? 0}
                        matched={a.matchedCount}
                        evaluated={a.evaluatedCount}
                    />
                </div>
                <div className="card">
                    <CardHead title="요건별 결과" sub="필수 · 우대 · 담당 업무 순서" />
                    <EvidenceList results={a.results} />
                </div>
            </div>
            {toast}
        </>
    );
}

// 기존 수정 전후 비교 화면에서 사용하는 컴포넌트다.
export function Compare() {
    const [b] = useLoad(() => getAnalysis(100));
    const [a] = useLoad(() => getAnalysis(101));
    const nav = useNavigate();

    if (!a || !b) return null;

    const changed = a.results.filter(
        r => b.results.find(x => x.requirementId === r.requirementId)?.verdict !== r.verdict,
    );
    const still = a.results.filter(r => r.verdict === 'NOT_FOUND');

    return (
        <>
            <PageHead title="수정 전후 비교" desc="첨삭을 반영한 자기소개서로 다시 분석한 결과예요">
                <Link to="/p/cover-letter" className="btn">첨삭 다시 보기</Link>
                <button className="btn primary" onClick={() => nav('/p/apply/7')}>
                    이 결과로 지원하기
                </button>
            </PageHead>

            <div className="row" style={{ alignItems: 'stretch', gap: 20 }}>
                <div className="card" style={{ flex: 1 }}>
                    <CardHead title="수정 전" sub={`분석 #${b.analysisId} · ${b.versions.join(' · ')}`} />
                    <div className="rate-box">
                        <Rate value={b.matchRate} />
                        <div className="small muted">충족 {b.matchedCount} ÷ {b.evaluatedCount}</div>
                    </div>
                </div>
                <div style={{ alignSelf: 'center', fontSize: 30, color: 'var(--blue)' }}>→</div>
                <div className="card" style={{ flex: 1 }}>
                    <CardHead title="수정 후" sub={`분석 #${a.analysisId} · ${a.versions.join(' · ')}`} />
                    <div className="rate-box">
                        <Rate value={a.matchRate} />
                        <div className="small muted">충족 {a.matchedCount} ÷ {a.evaluatedCount}</div>
                    </div>
                </div>
            </div>

            <div className="grid-2" style={{ marginTop: 20 }}>
                <div className="card">
                    <CardHead title="판정이 바뀐 요건" sub={`${changed.length}개`} />
                    {changed.map(r => (
                        <div key={r.requirementId} className="list-row">
                            <KindBadge kind={reqOf(r.requirementId).kind} />
                            {reqOf(r.requirementId).content}
                            <span className="spacer" />
                            <span className="badge b-yellow">보완 필요</span>
                            →<VerdictBadge v={r.verdict} />
                        </div>
                    ))}
                    {changed[0] && (
                        <div className="quote" style={{ marginTop: 10 }}>
                            “{changed[0].evidences[0]?.quote}”
                        </div>
                    )}
                </div>
                <div className="card">
                    <CardHead title="아직 남은 요건" sub="자료를 추가하면 올릴 수 있어요" />
                    {still.map(r => (
                        <div key={r.requirementId} className="list-row">
                            <KindBadge kind={reqOf(r.requirementId).kind} />
                            {reqOf(r.requirementId).content}
                            <span className="spacer" />
                            <VerdictBadge v="NOT_FOUND" />
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}