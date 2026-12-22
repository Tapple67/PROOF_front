import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getDocument, getDocuments, getMyApplications } from '../../api/api';
import { request } from '../../api/http';
import { getBookmarks, getPosting, getPostingPage } from '../../api/postingApi';
import { MessageSlot, OrgIcon, StableLabel } from '../../components/ui';
import DocumentUploadDialog from './DocumentUploadDialog';
import { useParseWatch } from './useParseWatch';
import './cover-letter.css';

const FEEDBACK_ENDPOINT = '/api/v1/cover-letters/resumes';
const SEARCH_SIZE = 10;

const PARSE_LABEL = {
    PENDING: ['추출 대기', 'b-yellow'],
    PROCESSING: ['추출 중', 'b-yellow'],
    FAILED: ['추출 실패', 'b-red'],
};

const FEEDBACK_LABELS = {
    supplement: ['보완', 'b-yellow'],
    talent: ['인재상', 'b-blue'],
};

const REQUIREMENT_LABELS = {
    REQUIRED: '필수',
    PREFERRED: '우대',
    DUTY: '담당 업무',
    TALENT: '인재상',
};

const formatDateTime = value => value.slice(0, 16).replaceAll('-', '.').replace('T', ' ');
const shortDate = value => (value ? value.slice(0, 10).replaceAll('-', '.') : '');

const feedbackPath = (documentId, versionId, postingId) =>
    `${FEEDBACK_ENDPOINT}/${documentId}/versions/${versionId}/feedback?${new URLSearchParams({ postingId })}`;

// 목록 · 관심 공고 · 지원 내역 · 상세 응답의 이름이 달라 한 모양으로 맞춘다.
const toPick = posting => ({
    id: String(posting.id ?? posting.postingId),
    orgName: posting.orgName || '기업',
    title: posting.title ?? posting.postingTitle,
    jobCategory: posting.jobCategory,
    careerLevel: posting.careerLevel,
    closeAt: posting.closeAt,
});

// 직무 · 경력 · 마감일은 자리를 고정하고, 없는 값은 "-"로 보여 준다.
const postingMeta = posting => [
    posting.jobCategory || '-',
    posting.careerLevel || '-',
    `마감 ${posting.closeAt ? shortDate(posting.closeAt) : '-'}`,
].join(' · ');

// 내 이력서마다 버전 목록을 함께 불러온다. 최신 버전이 위로 온다.
async function loadResumes() {
    const resumes = (await getDocuments()).filter(item => item.docType === 'RESUME');
    return Promise.all(resumes.map(async resume => {
        const detail = await getDocument(resume.documentId);
        return {
            documentId: String(resume.documentId),
            title: resume.title,
            versions: [...(detail.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo),
        };
    }));
}

export default function CoverLetter() {
    const [params] = useSearchParams();
    const initialPostingId = params.get('postingId') ?? '';
    const initialDocumentId = params.get('documentId') ?? '';
    const initialVersionId = params.get('versionId') ?? '';

    return (
        <ResumeFeedbackPage
            key={`${initialPostingId}:${initialDocumentId}:${initialVersionId}`}
            initialPostingId={initialPostingId}
            initialDocumentId={initialDocumentId}
            initialVersionId={initialVersionId}
        />
    );
}

function ResumeFeedbackPage({ initialPostingId, initialDocumentId, initialVersionId }) {
    // posting(공고 고르기) → resume(이력서 고르기) → result(첨삭 결과)
    const [step, setStep] = useState(initialPostingId ? 'resume' : 'posting');

    const [posting, setPosting] = useState(null);
    const [resumes, setResumes] = useState(null);
    const [documentId, setDocumentId] = useState('');
    const [versionId, setVersionId] = useState('');

    const [loadingPosting, setLoadingPosting] = useState(Boolean(initialPostingId));
    const [loadingText, setLoadingText] = useState(false);
    const [loadingSaved, setLoadingSaved] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [postingError, setPostingError] = useState('');
    const [resumesError, setResumesError] = useState('');
    const [textError, setTextError] = useState('');
    const [feedbackError, setFeedbackError] = useState('');

    const [resumeText, setResumeText] = useState('');
    const [feedback, setFeedback] = useState(null);

    const postingId = posting?.id ?? '';

    useEffect(() => {
        if (!initialPostingId) return;
        let active = true;

        // 공고 상세에서 넘어오면 그 공고를 미리 골라 둔다.
        getPosting(initialPostingId)
            .then(detail => {
                if (active) setPosting(toPick({ id: initialPostingId, ...detail }));
            })
            .catch(error => {
                if (!active) return;
                setPostingError(error.message || '넘겨받은 공고를 불러오지 못했어요. 공고를 다시 골라 주세요.');
                setStep('posting');
            })
            .finally(() => {
                if (active) setLoadingPosting(false);
            });

        return () => { active = false; };
    }, [initialPostingId]);

    useEffect(() => {
        let active = true;

        // 로그인한 사용자의 이력서와 버전을 불러온다.
        loadResumes()
            .then(items => {
                if (!active) return;
                setResumes(items);

                // 주소로 받은 이력서 · 버전도 추출이 끝난 버전일 때만 고른다.
                const initial = items.find(item => item.documentId === initialDocumentId);
                if (initial?.versions.some(version =>
                    String(version.versionId) === initialVersionId && version.parseStatus === 'DONE')) {
                    setDocumentId(initialDocumentId);
                    setVersionId(initialVersionId);
                }
            })
            .catch(error => {
                if (active) setResumesError(error.message || '이력서 목록을 불러오지 못했어요.');
            });

        return () => { active = false; };
    }, [initialDocumentId, initialVersionId]);

    useEffect(() => {
        if (!documentId || !versionId) return;

        let active = true;
        setLoadingText(true);

        // PDF에서 추출해 저장한 자기소개를 선택한 버전 기준으로 가져온다.
        request(`${FEEDBACK_ENDPOINT}/${documentId}/versions/${versionId}/text`)
            .then(text => {
                if (active) setResumeText(text);
            })
            .catch(error => {
                if (active) setTextError(error.message || '추출된 자기소개를 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setLoadingText(false);
            });

        return () => { active = false; };
    }, [documentId, versionId]);

    useEffect(() => {
        if (!postingId || !documentId || !versionId) return;

        let active = true;
        setLoadingSaved(true);

        // 같은 이력서 버전과 공고로 받은 첨삭이 있으면 AI에 다시 묻지 않고 보여 준다.
        request(feedbackPath(documentId, versionId, postingId))
            .then(saved => {
                if (active) setFeedback(saved);
            })
            .catch(error => {
                if (active) setFeedbackError(error.message || '저장된 첨삭을 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setLoadingSaved(false);
            });

        return () => { active = false; };
    }, [postingId, documentId, versionId]);

    function clearFeedback() {
        setFeedback(null);
        setFeedbackError('');
        setLoadingSaved(false);
    }

    function pickPosting(next) {
        setPosting(next);
        setPostingError('');
        if (next.id !== postingId) clearFeedback();
        setStep('resume');
    }

    function pickVersion(nextDocumentId, nextVersionId) {
        setDocumentId(nextDocumentId);
        setVersionId(nextVersionId);
        setLoadingText(false);
        setTextError('');
        setResumeText('');
        clearFeedback();
    }

    const canSubmit = Boolean(postingId && documentId && versionId && resumeText.trim())
        && !loadingText && !loadingSaved && !submitting;

    // Spring은 저장된 원문을 읽어 선택한 공고 기준으로 첨삭을 요청한다.
    async function submitFeedback() {
        if (!canSubmit) return;

        // 다시 첨삭하다 실패해도 전에 받은 결과는 화면에 남겨 둔다.
        setStep('result');
        setSubmitting(true);
        setFeedbackError('');

        try {
            setFeedback(await request(feedbackPath(documentId, versionId, postingId), { method: 'POST' }));
        } catch (error) {
            setFeedbackError(error.message || '첨삭 결과를 불러오지 못했어요.');
        } finally {
            setSubmitting(false);
        }
    }

    // 이력서를 올린 뒤와 추출을 기다리는 동안 목록을 다시 불러온다. 실패하면 지금 목록을 그대로 둔다.
    async function reloadResumes() {
        const items = await loadResumes().catch(() => null);
        if (items) setResumes(items);
    }

    useParseWatch(
        (resumes ?? []).flatMap(item => item.versions)
            .filter(version => version.parseStatus === 'PENDING').map(version => version.versionId).join(','),
        reloadResumes,
    );

    const resume = resumes?.find(item => item.documentId === documentId);
    const version = resume?.versions.find(item => String(item.versionId) === versionId);
    const resumeLabel = resume && version ? `${resume.title} v${version.versionNo}` : '';

    return (
        <div className={step === 'result' ? 'cl-page wide' : 'cl-page'}>
            <Steps current={step === 'posting' ? 1 : step === 'resume' ? 2 : 3} />

            {/* 검색어와 결과를 유지하도록 공고 고르기는 숨기기만 한다 */}
            <div hidden={step !== 'posting'}>
                <h1 className="pf-h1" style={{ fontSize: 28 }}>어떤 공고에 맞춰 첨삭할까요?</h1>
                <MessageSlot style={{ margin: '6px 0 0' }}>
                    {postingError && <p role="alert" style={{ color: 'var(--red)' }}>{postingError}</p>}
                </MessageSlot>
                <PostingPicker selectedId={postingId} onPick={pickPosting} />
            </div>

            {step === 'resume' && (
                <ResumeStep
                    posting={posting}
                    loadingPosting={loadingPosting}
                    resumes={resumes}
                    resumesError={resumesError}
                    onUploaded={reloadResumes}
                    versionId={versionId}
                    onPick={pickVersion}
                    onChangePosting={() => setStep('posting')}
                    resumeText={resumeText}
                    resumeLabel={resumeLabel}
                    loadingText={loadingText}
                    textError={textError}
                    loadingSaved={loadingSaved}
                    feedback={feedback}
                    feedbackError={feedbackError}
                    canSubmit={canSubmit}
                    onSubmit={submitFeedback}
                    onShowSaved={() => setStep('result')}
                />
            )}

            {step === 'result' && (
                <div className="cl-result">
                    <aside className="cl-side" aria-label="고른 공고와 이력서">
                        <div className="cl-side-block">
                            <span className="cl-label">공고</span>
                            <div className="cl-side-posting">
                                <OrgIcon name={posting.orgName} color="#0873b0" />
                                <div>
                                    <small>{posting.orgName}</small>
                                    <b>{posting.title}</b>
                                </div>
                            </div>
                            <small className="cl-meta">{postingMeta(posting)}</small>
                        </div>
                        <div className="cl-side-block">
                            <span className="cl-label">이력서</span>
                            <b>{resumeLabel || '-'}</b>
                            {version?.fileName && <small className="cl-meta">{version.fileName}</small>}
                        </div>
                        {resumeText && (
                            <details className="cl-text">
                                <summary>추출한 자기소개 보기</summary>
                                <div className="quote">{resumeText}</div>
                            </details>
                        )}
                        <div className="cl-side-acts">
                            <button type="button" className="btn pf-btn" disabled={submitting} onClick={() => setStep('resume')}>
                                ← 다시 고르기
                            </button>
                            <button type="button" className="btn primary pf-btn" disabled={!canSubmit} onClick={submitFeedback}>
                                <StableLabel labels={['다시 첨삭', '첨삭 중…']} current={submitting ? '첨삭 중…' : '다시 첨삭'} />
                            </button>
                        </div>
                    </aside>

                    <section className="cl-main" aria-busy={submitting}>
                        <div className="cl-main-head">
                            <h1 className="pf-h1">첨삭 결과</h1>
                            {feedback && !submitting && (
                                <span className="small muted">{formatDateTime(feedback.createdAt)} 첨삭</span>
                            )}
                        </div>

                        {feedbackError && (
                            <div className="pf-card cl-error" role="alert">
                                <p>{feedbackError}</p>
                                <button type="button" className="btn" disabled={!canSubmit} onClick={submitFeedback}>다시 시도</button>
                            </div>
                        )}

                        {submitting && (
                            <div className="pf-wait" role="status" aria-live="polite">
                                <span className="pf-pulse" aria-hidden="true"><i /><i /><i /></span>
                                <b>공고 요건과 자기소개를 비교하고 있어요</b>
                            </div>
                        )}

                        {!submitting && feedback && <FeedbackResult feedback={feedback} />}
                    </section>
                </div>
            )}
        </div>
    );
}

function Steps({ current }) {
    const labels = ['공고 고르기', '이력서 고르기', '첨삭 결과'];

    return (
        <ol className="pf-steps" aria-label="첨삭 단계">
            {labels.flatMap((label, index) => {
                const number = index + 1;
                const item = (
                    <li key={label} className={number <= current ? 'on' : ''} aria-current={number === current ? 'step' : undefined}>
                        <span className="dot">
                            {number < current ? (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                            ) : number}
                        </span>
                        <span className="label" data-label={label}>{label}</span>
                    </li>
                );
                return index === 0
                    ? [item]
                    : [<li key={`line-${label}`} aria-hidden="true" className={`line${number <= current ? ' on' : ''}`} />, item];
            })}
        </ol>
    );
}

// 공고가 많아 드롭다운 대신 검색 · 빠른 선택 · 더보기 목록으로 고른다.
function PostingPicker({ selectedId, onPick }) {
    const [source, setSource] = useState('search');
    const [query, setQuery] = useState({ keyword: '', page: 0 });
    const [found, setFound] = useState(null);
    const [searching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState('');
    const [bookmarks, setBookmarks] = useState(null);
    const [applied, setApplied] = useState(null);

    useEffect(() => {
        let active = true;
        setSearching(true);
        setSearchError('');

        // 검색어가 없으면 최신 공고부터 보여 주고, 더보기를 누르면 다음 페이지를 이어 붙인다.
        getPostingPage(query.page, SEARCH_SIZE, query.keyword ? { keyword: query.keyword } : {})
            .then(data => {
                if (!active) return;
                setFound(current => ({
                    keyword: query.keyword,
                    items: [...(query.page === 0 ? [] : current?.items ?? []), ...data.content.map(toPick)],
                    total: data.page.totalElements,
                    more: query.page + 1 < data.page.totalPages,
                }));
            })
            .catch(error => {
                if (active) setSearchError(error.message || '공고를 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setSearching(false);
            });

        return () => { active = false; };
    }, [query]);

    useEffect(() => {
        let active = true;

        // 빠른 선택은 보조 기능이라 불러오지 못하면 비워 둔다.
        getBookmarks()
            .then(items => {
                if (active) setBookmarks((items ?? []).map(toPick));
            })
            .catch(() => {
                if (active) setBookmarks([]);
            });
        // 게시가 끝난 공고는 열 수 없으므로 게시 중인 지원 공고만 고를 수 있다.
        getMyApplications()
            .then(items => {
                if (!active) return;
                const open = (items ?? []).filter(item => item.postingStatus === 'OPEN').map(toPick);
                setApplied(open.filter((item, index) => open.findIndex(other => other.id === item.id) === index));
            })
            .catch(() => {
                if (active) setApplied([]);
            });

        return () => { active = false; };
    }, []);

    function search(event) {
        event.preventDefault();
        setSource('search');
        setQuery({ keyword: new FormData(event.currentTarget).get('keyword').trim(), page: 0 });
    }

    const tabs = [
        ['search', '전체 공고', found?.total],
        ['bookmarks', '관심 공고', bookmarks?.length],
        ['applied', '지원한 공고', applied?.length],
    ];
    const items = source === 'search' ? found?.items : source === 'bookmarks' ? bookmarks : applied;

    return (
        <div className="cl-picker">
            <form className="cl-search" role="search" onSubmit={search}>
                <label className="cl-search-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                    <input
                        type="search"
                        name="keyword"
                        aria-label="공고 검색"
                        placeholder="공고 제목이나 기업 이름으로 검색"
                        maxLength={100}
                    />
                </label>
                <button type="submit" className="btn primary pf-btn">검색</button>
            </form>

            <div className="cl-tabs" role="tablist" aria-label="공고 목록 종류">
                {tabs.map(([key, label, count]) => (
                    <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={source === key}
                        className={source === key ? 'on' : ''}
                        onClick={() => setSource(key)}
                    >
                        {label}
                        <small>{count == null ? '-' : count.toLocaleString()}</small>
                    </button>
                ))}
            </div>

            <div className="cl-list" role="tabpanel" aria-busy={source === 'search' && searching}>
                {source === 'search' && found?.keyword && (
                    <p className="cl-list-note">‘{found.keyword}’ 검색 결과 {found.total.toLocaleString()}건</p>
                )}

                {source === 'search' && searchError && <p className="cl-list-empty" role="alert">{searchError}</p>}

                {items == null && !searchError && <p className="cl-list-empty" role="status">공고를 불러오는 중이에요.</p>}

                {items?.length === 0 && (
                    <p className="cl-list-empty">
                        {source === 'search'
                            ? (found?.keyword ? '검색어에 맞는 공고가 없어요.' : '게시 중인 공고가 없어요.')
                            : source === 'bookmarks' ? '저장한 관심 공고가 없어요.' : '게시 중인 지원 공고가 없어요.'}
                    </p>
                )}

                {items?.map(item => (
                    <button
                        key={item.id}
                        type="button"
                        className={`cl-post${item.id === selectedId ? ' on' : ''}`}
                        onClick={() => onPick(item)}
                    >
                        <OrgIcon name={item.orgName} color={item.id === selectedId ? 'var(--navy)' : '#0873b0'} />
                        <span className="t">
                            <small>{item.orgName}</small>
                            <b>{item.title}</b>
                            <small>{postingMeta(item)}</small>
                        </span>
                        <span className="go" aria-hidden="true">{item.id === selectedId ? '선택됨' : '선택'}</span>
                    </button>
                ))}

                {source === 'search' && found?.more && (
                    <button
                        type="button"
                        className="btn pf-btn cl-more"
                        disabled={searching}
                        onClick={() => setQuery(current => ({ ...current, page: current.page + 1 }))}
                    >
                        <StableLabel
                            labels={['더보기', '불러오는 중…']}
                            current={searching ? '불러오는 중…' : '더보기'}
                        />
                        <small>{found.items.length.toLocaleString()} / {found.total.toLocaleString()}</small>
                    </button>
                )}
            </div>
        </div>
    );
}

function ResumeStep({
    posting, loadingPosting, resumes, resumesError, versionId, onPick, onChangePosting,
    resumeText, resumeLabel, loadingText, textError, loadingSaved, feedback, feedbackError,
    canSubmit, onSubmit, onShowSaved, onUploaded,
}) {
    const [uploading, setUploading] = useState(false);

    return (
        <>
            {/* 고른 공고는 위에 고정해 두고 언제든 바꿀 수 있다 */}
            <div className="cl-chosen" aria-label="고른 공고">
                {posting ? (
                    <>
                        <OrgIcon name={posting.orgName} color="var(--navy)" />
                        <div className="t">
                            <small>{posting.orgName}</small>
                            <b>{posting.title}</b>
                            <small>{postingMeta(posting)}</small>
                        </div>
                    </>
                ) : (
                    <p className="t" role="status">{loadingPosting ? '공고를 불러오는 중이에요.' : '-'}</p>
                )}
                <button type="button" className="pf-link" onClick={onChangePosting}>바꾸기</button>
            </div>

            <h1 className="pf-h1" style={{ fontSize: 28, marginTop: 24 }}>어떤 이력서로 첨삭할까요?</h1>
            <p className="small muted" style={{ margin: '6px 0 0' }}>추출이 끝난 버전만 고를 수 있어요.</p>

            {resumesError && <p role="alert" style={{ color: 'var(--red)' }}>{resumesError}</p>}
            {uploading && (
                <DocumentUploadDialog
                    onClose={() => setUploading(false)}
                    onDone={() => {
                        setUploading(false);
                        onUploaded();
                    }}
                />
            )}
            {!resumes && !resumesError && <p role="status">이력서를 불러오는 중이에요.</p>}

            {resumes && (
                <div className="pf-cols">
                    {resumes.length === 0 ? (
                        <div className="pf-col">
                            <div className="pf-empty-slot">
                                <span>등록한 이력서 없음</span>
                                <button type="button" className="btn pf-btn" onClick={() => setUploading(true)}>+ 이력서 PDF 올리기</button>
                            </div>
                        </div>
                    ) : resumes.map(resume => (
                        <div key={resume.documentId} className="pf-col">
                            <fieldset>
                                <legend>
                                    <span className="head">
                                        <span className="ic" aria-hidden="true">
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M10 12h5M10 16h5" /></svg>
                                        </span>
                                        <span style={{ flex: 1, minWidth: 0 }}>
                                            <b>{resume.title}</b>
                                            <small>버전 {resume.versions.length}개</small>
                                        </span>
                                    </span>
                                </legend>

                                {resume.versions.length === 0 && <div className="pf-empty-slot">등록한 버전 없음</div>}
                                {resume.versions.map((version, index) => {
                                    const id = String(version.versionId);
                                    const ready = version.parseStatus === 'DONE';
                                    const on = id === versionId;
                                    const [statusLabel, statusClass] = PARSE_LABEL[version.parseStatus] ?? ['상태 확인 필요', 'b-gray'];

                                    return (
                                        <label key={id} className={`pf-opt${on ? ' on' : ''}${ready ? '' : ' off'}`}>
                                            <input
                                                type="radio"
                                                name="pick-resume-version"
                                                checked={on}
                                                disabled={!ready}
                                                onChange={() => onPick(resume.documentId, id)}
                                            />
                                            <span className="t">
                                                <b>v{version.versionNo}{index === 0 ? ' · 최신' : ''}</b>
                                                <small>{[shortDate(version.createdAt), version.fileName].filter(Boolean).join(' · ') || '-'}</small>
                                            </span>
                                            {!ready && <span className={`badge ${statusClass}`}>{statusLabel}</span>}
                                        </label>
                                    );
                                })}
                            </fieldset>
                        </div>
                    ))}
                </div>
            )}

            {resumeText && (
                <details className="cl-text">
                    <summary>추출한 자기소개 미리 보기</summary>
                    <div className="quote">{resumeText}</div>
                </details>
            )}

            <MessageSlot style={{ margin: '10px 0' }}>
                {loadingText && <p role="status">추출된 자기소개를 불러오는 중이에요.</p>}
                {textError && <p role="alert" style={{ color: 'var(--red)' }}>{textError}</p>}
                {!loadingText && !textError && loadingSaved && <p role="status">저장된 첨삭을 확인하는 중이에요.</p>}
                {!loadingText && !textError && feedbackError && <p role="alert" style={{ color: 'var(--red)' }}>{feedbackError}</p>}
            </MessageSlot>

            <div className="pf-dock">
                <div className="sum" aria-live="polite">
                    <b>{resumeLabel || '고른 이력서 없음'}</b>
                    <div>{posting ? `${posting.orgName} · ${posting.title}` : '-'}</div>
                </div>
                <Link to="/p/documents" className="btn ghost">내 자료 관리</Link>
                {feedback && (
                    <button type="button" className="btn ghost" disabled={!canSubmit} onClick={onSubmit}>다시 첨삭</button>
                )}
                <button
                    type="button"
                    className="btn go"
                    disabled={feedback ? false : !canSubmit}
                    onClick={feedback ? onShowSaved : onSubmit}
                >
                    {feedback ? '저장된 첨삭 보기 →' : '첨삭 받기 →'}
                </button>
            </div>
        </>
    );
}

function FeedbackResult({ feedback }) {
    const { edits, guides, missing } = feedback.result;

    return (
        <div className="cl-cards">
            <section className="pf-card">
                <div className="cl-card-head">
                    <h2>고치면 좋은 문장 <span>{edits.length}개</span></h2>
                    <p>추천 문장이 실제 경험과 맞는지 확인한 뒤, 이력서를 직접 고쳐 새 버전으로 올려 주세요.</p>
                </div>
                {feedback.editsKept && (
                    <p className="small muted" role="status">
                        이번에는 새로 고칠 문장이 없어, 전에 받은 추천 문장을 그대로 보여 드려요.
                    </p>
                )}
                {edits.length === 0 && <p className="muted">고칠 문장을 찾지 못했어요.</p>}
                {edits.map((item, index) => {
                    const [label, color] = FEEDBACK_LABELS[item.type] ?? FEEDBACK_LABELS.supplement;
                    return (
                        <article className="letter cl-edit" key={index}>
                            <div className="row" style={{ marginBottom: 8 }}>
                                <span className={`badge ${color}`}>{label}</span>
                                <b>{item.title}</b>
                            </div>
                            {item.beforeText && (
                                <>
                                    <span className="small muted">{item.afterText ? '원래 문장' : '빼도 좋은 문장'}</span>
                                    <span className="del">{item.beforeText}</span>
                                </>
                            )}
                            {item.afterText && (
                                <>
                                    <span className="small muted">{item.beforeText ? '추천 문장' : '추가하면 좋은 문장'}</span>
                                    <div className="add with-copy">
                                        <span>{item.afterText}</span>
                                        <CopyButton text={item.afterText} />
                                    </div>
                                </>
                            )}
                            <p className="cl-why">{item.description}</p>
                        </article>
                    );
                })}
            </section>

            {guides.length > 0 && (
                <section className="pf-card">
                    <div className="cl-card-head">
                        <h2>설명을 더하면 좋은 요건 <span>{guides.length}개</span></h2>
                    </div>
                    {guides.map((guide, index) => (
                        <div className="reason IMPROVE" key={index}>
                            <b>
                                <span className="badge b-yellow" style={{ marginRight: 6 }}>{REQUIREMENT_LABELS[guide.kind] ?? '요건'}</span>
                                {guide.keyword}
                            </b>
                            {guide.feedback}
                        </div>
                    ))}
                </section>
            )}

            <section className="pf-card">
                <div className="cl-card-head">
                    <h2>자기소개에서 찾지 못한 필수 요건 <span>{missing.length}개</span></h2>
                </div>
                {missing.length === 0 ? (
                    <p className="muted">자기소개에서 빠진 필수 요건이 없어요.</p>
                ) : (
                    <>
                        <div className="row" style={{ flexWrap: 'wrap' }}>
                            {missing.map(keyword => (
                                <span className="badge b-red" style={{ whiteSpace: 'normal' }} key={keyword}>{keyword}</span>
                            ))}
                        </div>
                        <p className="small muted" style={{ marginTop: 10 }}>
                            관련 경험이 있다면 어떤 상황에서 무엇을 했는지 추가해 보세요.
                        </p>
                    </>
                )}
            </section>
        </div>
    );
}

// 추천 문장을 클립보드에 복사하고 잠깐 '복사됨'을 보여 준다.
function CopyButton({ text }) {
    const [copied, setCopied] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            // 권한이 없으면 복사만 건너뛴다. 사용자는 직접 드래그해 복사할 수 있다.
        }
    }

    return (
        <button className="btn" type="button" onClick={copy}>
            {copied ? '복사됨' : '복사'}
        </button>
    );
}
