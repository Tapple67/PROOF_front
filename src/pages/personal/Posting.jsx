import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { matchPostingMaterials } from '../../api/analysisApi';
import { getAnalysis, getMyApplications, reqOf } from '../../api/api';
import { addBookmark, getBookmarks, getPosting, removeBookmark } from '../../api/postingApi';
import { EvidenceList, VerdictSummary } from '../../components/Evidence';
import PostingOriginalFile from '../../components/PostingOriginalFile';
import { ReportButton } from '../../components/Report';
import {
    CardHead, KindBadge, MessageSlot, OrgIcon, PageHead, Rate, StableLabel, VerdictBadge, useLoad, useToast,
} from '../../components/ui';
import ApplyDialog from './ApplyDialog';
import PostingVersionPicker from './PostingVersionPicker';

// 서버가 반환한 요건을 종류별로 표시한다.
const GROUPS = [
    ['REQUIRED', '필수 요건'],
    ['PREFERRED', '우대 요건'],
    ['DUTY', '담당 업무'],
    ['TALENT', '인재상 키워드'],
];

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
    const [showVersionPicker, setShowVersionPicker] = useState(openComparison);
    const [documentVersionIds, setDocumentVersionIds] = useState(initialVersionIds ?? []);
    const [selectedResumeVersions, setSelectedResumeVersions] = useState([]);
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
        setShowVersionPicker(true);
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

    // 비교에 사용한 버전 중 이력서만 첨삭 화면의 미리 선택에 사용한다.
function changeSelectedVersions(nextIds, changedVersion) {
    setDocumentVersionIds(nextIds);
    setSelectedResumeVersions(current => {
        const remaining = current.filter(item =>
            nextIds.includes(item.versionId) && item.versionId !== changedVersion?.versionId,
        );

        if (changedVersion?.docType === 'RESUME' && changedVersion.checked) {
            return [...remaining, changedVersion];
        }

        return remaining;
    });
    setComparison(null);
    setComparisonError('');
}

    // 추천에서 넘어오면 추천에 쓴 자료로 저장된 분석 결과를 바로 불러온다.
    useEffect(() => {
        if (autoCompared.current || !initialVersionIds?.length) return;
        autoCompared.current = true;
        requestComparison(initialVersionIds);
    }, [initialVersionIds]);

    // 현재 공고 ID와 선택한 자료 버전 ID로 매칭을 요청한다.
    async function runComparison(event) {
        event.preventDefault();
        if (comparing || documentVersionIds.length === 0) return;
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

    const requirements = posting.requirements ?? [];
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

    const feedbackParams = new URLSearchParams({ postingId: String(id) });

    // 이력서를 한 버전만 골랐을 때 첨삭 화면에서 그 버전을 미리 선택한다.
    if (selectedResumeVersions.length === 1) {
        const resume = selectedResumeVersions[0];
        feedbackParams.set('documentId', String(resume.documentId));
        feedbackParams.set('versionId', String(resume.versionId));
    }

    return (
        <>
            <div className="card row" style={{ display: 'flex', flexWrap: 'wrap', marginBottom: 20 }}>
                <OrgIcon name={orgName} color="var(--blue)" />
                <div>
                    <div className="small muted">{orgName}</div>
                    <h1 style={{ fontSize: 22 }}>{posting.title}</h1>
                    {metadata && <div className="small muted">{metadata}</div>}
                </div>
                <span className="spacer" />
                <button
                    type="button"
                    className="btn"
                    onClick={toggleBookmark}
                    disabled={bookmarked === null || savingBookmark}
                    aria-pressed={bookmarked === true}
                >
                    <StableLabel
                        labels={['관심 공고 저장', '관심 해제', '처리 중…']}
                        current={savingBookmark ? '처리 중…' : bookmarked ? '관심 해제' : '관심 공고 저장'}
                    />
                </button>
                <button
                    type="button"
                    className="btn primary"
                    onClick={() => setShowVersionPicker(open => !open)}
                    aria-expanded={showVersionPicker}
                    aria-controls="posting-version-picker"
                >
                    <StableLabel
                        labels={['내 자료와 비교', '자료 선택 닫기']}
                        current={showVersionPicker ? '자료 선택 닫기' : '내 자료와 비교'}
                    />
                </button>
                <Link to={`/p/cover-letter?${feedbackParams.toString()}`} className="btn">
                    이력서 자기소개 첨삭
                </Link>
                {applied ? (
                    <Link to="/p/applications" className="btn">지원 완료 · 내역 보기</Link>
                ) : (
                    <button type="button" className="btn primary" disabled={closed} onClick={startApply}>
                        {closed ? '지원 마감' : '지원하기'}
                    </button>
                )}
                <ReportButton targetType="POSTING" targetId={id} label="공고 신고" />
            </div>

            {applying && comparison && (
                <ApplyDialog posting={posting} comparison={comparison} onClose={() => setApplying(false)} />
            )}

            {toast}

            <div id="posting-version-picker" hidden={!showVersionPicker} style={{ marginBottom: 20 }}>
                {showVersionPicker && (
                    <>
                        <p className="small muted">
                            추출이 완료된 자료만 선택할 수 있어요. <Link to="/p/documents">내 자료 관리</Link>
                        </p>
                        <form onSubmit={runComparison}>
                            {/* 매칭 요청이 진행되는 동안 자료 선택을 고정한다. */}
                            <fieldset
                                disabled={comparing}
                                aria-label="비교할 자료 버전 선택"
                                style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
                            >
                                <PostingVersionPicker
                                    documentVersionIds={documentVersionIds}
                                    onSelectionChange={changeSelectedVersions}
                                />
                                <button
                                    type="submit"
                                    className="btn primary"
                                    disabled={comparing || documentVersionIds.length === 0}
                                    style={{ marginTop: 12 }}
                                >
                                    <StableLabel labels={['매칭률 계산', '매칭률 계산 중…']} current={comparing ? '매칭률 계산 중…' : '매칭률 계산'} />
                                </button>
                            </fieldset>
                        </form>

                        {/* 계산 중 안내와 오류가 같은 자리를 쓰므로 바뀌어도 결과 위치가 그대로다 */}
                        <MessageSlot style={{ margin: '10px 0' }}>
                            {comparing && <p role="status">선택한 자료가 공고 요건을 얼마나 충족하는지 확인하고 있어요.</p>}
                            {comparisonError && <p role="alert" style={{ color: 'var(--red)' }}>{comparisonError}</p>}
                        </MessageSlot>
                        {comparison && (
                            <MaterialComparisonResults
                                comparison={comparison}
                                onApply={applied || closed ? null : startApply}
                            />
                        )}
                    </>
                )}
            </div>

            <div className="split">
                <div className="col">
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
                </div>

                {posting.keywords && (
                    <div className="col">
                        <div className="card">
                            <CardHead title="핵심 키워드" />
                            <div className="small">{posting.keywords}</div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

function MaterialComparisonResults({ comparison, onApply }) {
    // 근거에 연결된 자료 이름과 버전 번호를 찾는다.
    const versions = new Map(
        comparison.selectedVersions.map(version => [version.versionId, version]),
    );

    return (
        <section className="card" style={{ marginTop: 16 }}>
            <CardHead title="공고 매칭 결과" sub={`공고 v${comparison.postingVersion} 기준`} />
            <div className="row" style={{ gap: 12, marginBottom: 16 }}>
                <Rate value={comparison.matchRate} />
                <span>충족 {comparison.matchedCount}개 / 평가 {comparison.evaluatedCount}개</span>
                <span className="spacer" />
                {onApply && (
                    <button type="button" className="btn primary" onClick={onApply}>이 결과로 지원하기</button>
                )}
            </div>

            {comparison.results.map(result => {
                const version = versions.get(result.versionId);

                return (
                    <section key={result.requirementId} style={{ marginBottom: 16 }}>
                        <h3 className="row" style={{ gap: 8 }}>
                            <KindBadge kind={result.kind} />
                            <span>{result.content}</span>
                            <VerdictBadge v={result.verdict} />
                        </h3>

                        {result.quote ? (
                            <div className="quote">
                                {version && (
                                    <div className="small muted">
                                        {version.title} · v{version.versionNo}
                                        {version.fileName && ' · ' + version.fileName}
                                    </div>
                                )}
                                <div style={{ whiteSpace: 'pre-wrap' }}>{result.quote}</div>
                            </div>
                        ) : (
                            <p className="small muted">선택한 자료에서 확인된 근거가 없어요.</p>
                        )}
                    </section>
                );
            })}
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