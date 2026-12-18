import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getDocument, getDocuments } from '../../api/api';
import { request } from '../../api/http';
import { getPostings } from '../../api/postingApi';
import { CardHead, MessageSlot, PageHead, StableLabel } from '../../components/ui';

const FEEDBACK_ENDPOINT = '/api/v1/cover-letters/resumes';

const PARSE_STATUS_LABELS = {
    PENDING: '추출 대기',
    PROCESSING: '추출 중',
    DONE: '추출 완료',
    FAILED: '추출 실패',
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

const feedbackPath = (documentId, versionId, postingId) =>
    `${FEEDBACK_ENDPOINT}/${documentId}/versions/${versionId}/feedback?${new URLSearchParams({ postingId })}`;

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
    const [postings, setPostings] = useState([]);
    const [resumes, setResumes] = useState([]);
    const [versions, setVersions] = useState([]);

    const [postingId, setPostingId] = useState('');
    const [documentId, setDocumentId] = useState('');
    const [versionId, setVersionId] = useState('');

    const [loadingChoices, setLoadingChoices] = useState(true);
    const [loadingVersions, setLoadingVersions] = useState(false);
    const [loadingText, setLoadingText] = useState(false);
    const [loadingSaved, setLoadingSaved] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [choicesError, setChoicesError] = useState('');
    const [versionsError, setVersionsError] = useState('');
    const [textError, setTextError] = useState('');
    const [feedbackError, setFeedbackError] = useState('');

    const [resumeText, setResumeText] = useState('');
    const [feedback, setFeedback] = useState(null);

    useEffect(() => {
        let active = true;

        // 게시 중인 공고와 로그인한 사용자의 이력서를 불러온다.
        Promise.all([getPostings(), getDocuments()])
            .then(([openPostings, ownedDocuments]) => {
                if (!active) return;

                const ownedResumes = ownedDocuments.filter(item => item.docType === 'RESUME');
                setPostings(openPostings);
                setResumes(ownedResumes);

                // 공고 상세에서 받은 ID도 조회 결과에 있는 항목만 선택한다.
                if (openPostings.some(item => String(item.id) === initialPostingId)) {
                    setPostingId(initialPostingId);
                }
                if (ownedResumes.some(item => String(item.documentId) === initialDocumentId)) {
                    setDocumentId(initialDocumentId);
                }
            })
            .catch(error => {
                if (active) setChoicesError(error.message || '공고와 이력서 목록을 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setLoadingChoices(false);
            });

        return () => {
            active = false;
        };
    }, [initialPostingId, initialDocumentId]);

    useEffect(() => {
        if (!documentId) return;

        let active = true;
        setLoadingVersions(true);

        // 사용자가 고른 이력서의 버전 목록을 조회한다.
        getDocument(documentId)
            .then(detail => {
                if (!active) return;

                const items = detail.versions ?? [];
                setVersions(items);

                const initialVersion = items.find(item =>
                    String(item.versionId) === initialVersionId && item.parseStatus === 'DONE',
                );
                if (documentId === initialDocumentId && initialVersion) {
                    setVersionId(initialVersionId);
                }
            })
            .catch(error => {
                if (active) setVersionsError(error.message || '이력서 버전을 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setLoadingVersions(false);
            });

        return () => {
            active = false;
        };
    }, [documentId, initialDocumentId, initialVersionId]);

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

        return () => {
            active = false;
        };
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

        return () => {
            active = false;
        };
    }, [postingId, documentId, versionId]);

    function clearFeedback() {
        setFeedback(null);
        setFeedbackError('');
        setLoadingSaved(false);
    }

    function changePosting(event) {
        setPostingId(event.target.value);
        clearFeedback();
    }

    function changeDocument(event) {
        setDocumentId(event.target.value);
        setVersionId('');
        setVersions([]);
        setLoadingVersions(false);
        setLoadingText(false);
        setVersionsError('');
        setTextError('');
        setResumeText('');
        clearFeedback();
    }

    function changeVersion(event) {
        setVersionId(event.target.value);
        setLoadingText(false);
        setTextError('');
        setResumeText('');
        clearFeedback();
    }

    const canSubmit = Boolean(postingId && documentId && versionId && resumeText.trim())
        && !loadingText && !loadingSaved && !submitting;

    // Spring은 저장된 원문을 읽어 선택한 공고 기준으로 첨삭을 요청한다.
    async function submitFeedback(event) {
        event.preventDefault();
        if (!canSubmit) return;

        // 다시 첨삭하다 실패해도 전에 받은 결과는 화면에 남겨 둔다.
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

    return (
        <>
            <PageHead
                title="자기소개서 첨삭"
                desc="이력서에서 추출한 자기소개를 선택한 공고에 맞춰 점검해요."
            />

            <section className="card">
                <CardHead title="첨삭할 공고와 이력서" />

                {/* 불러오는 중 · 오류 문구가 같은 자리를 쓰므로 다 불러와도 아래 칸이 움직이지 않는다 */}
                <MessageSlot style={{ marginBottom: 10 }}>
                    {loadingChoices && <p role="status">공고와 이력서를 불러오는 중이에요.</p>}
                    {choicesError && <p role="alert" style={{ color: 'var(--red)' }}>{choicesError}</p>}
                </MessageSlot>

                {!loadingChoices && !choicesError && postings.length === 0 && (
                    <p className="muted">선택할 수 있는 게시 중인 공고가 없어요.</p>
                )}

                {!loadingChoices && !choicesError && resumes.length === 0 && (
                    <p className="muted">
                        등록한 이력서가 없어요. <Link to="/p/documents">내 자료에서 이력서 등록</Link>
                    </p>
                )}

                <form onSubmit={submitFeedback}>
                    <fieldset
                        disabled={loadingChoices || Boolean(choicesError) || submitting}
                        style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
                    >
                        <div className="field">
                            <label htmlFor="feedback-posting">채용공고</label>
                            <select
                                id="feedback-posting"
                                className="input"
                                value={postingId}
                                onChange={changePosting}
                                required
                            >
                                <option value="">공고를 선택해 주세요</option>
                                {postings.map(posting => (
                                    <option key={posting.id} value={posting.id}>
                                        {[posting.orgName, posting.title].filter(Boolean).join(' · ')}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="field">
                            <label htmlFor="feedback-document">이력서</label>
                            <select
                                id="feedback-document"
                                className="input"
                                value={documentId}
                                onChange={changeDocument}
                                required
                            >
                                <option value="">이력서를 선택해 주세요</option>
                                {resumes.map(resume => (
                                    <option key={resume.documentId} value={resume.documentId}>
                                        {resume.title}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="field">
                            <label htmlFor="feedback-version">이력서 버전</label>
                            <select
                                id="feedback-version"
                                className="input"
                                value={versionId}
                                onChange={changeVersion}
                                disabled={!documentId || loadingVersions}
                                required
                            >
                                <option value="">
                                    {loadingVersions ? '버전을 불러오는 중이에요' : '버전을 선택해 주세요'}
                                </option>
                                {versions.map(version => (
                                    <option
                                        key={version.versionId}
                                        value={version.versionId}
                                        disabled={version.parseStatus !== 'DONE'}
                                    >
                                        {[
                                            `v${version.versionNo}`,
                                            version.fileName,
                                            PARSE_STATUS_LABELS[version.parseStatus] ?? '상태 확인 필요',
                                        ].filter(Boolean).join(' · ')}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* 이력서 · 버전을 고를 때 나오는 안내를 한 자리에 모아, 바뀌어도 아래 버튼이 움직이지 않게 한다 */}
                        <MessageSlot style={{ marginBottom: 12 }}>
                            {versionsError && <p role="alert" style={{ color: 'var(--red)' }}>{versionsError}</p>}
                            {!versionsError && documentId && !loadingVersions
                                && !versions.some(version => version.parseStatus === 'DONE') && (
                                <p className="muted">추출이 완료된 이력서 버전이 있어야 첨삭할 수 있어요.</p>
                            )}
                            {loadingText && <p role="status">추출된 자기소개를 불러오는 중이에요.</p>}
                            {textError && <p role="alert" style={{ color: 'var(--red)' }}>{textError}</p>}
                        </MessageSlot>

                        {resumeText && (
                            <section style={{ marginBottom: 16 }}>
                                <h3>이력서에서 추출한 자기소개</h3>
                                <div className="quote cl-text" style={{ marginTop: 8 }}>
                                    {resumeText.split(/\n{2,}/).map(block => block.trim()).filter(Boolean).map((block, index) =>
                                        isHeading(block)
                                            ? <b key={index} className="cl-q">{block}</b>
                                            : <p key={index}>{block}</p>
                                    )}
                                </div>
                            </section>
                        )}

                        <button className="btn primary" type="submit" disabled={!canSubmit}>
                            <StableLabel
                                labels={['첨삭 받기', '다시 첨삭', '첨삭 중…']}
                                current={submitting ? '첨삭 중…' : feedback ? '다시 첨삭' : '첨삭 받기'}
                            />
                        </button>
                    </fieldset>
                </form>
            </section>

            <MessageSlot style={{ margin: '10px 0' }}>
                {feedbackError && <p role="alert" style={{ color: 'var(--red)' }}>{feedbackError}</p>}
                {submitting && <p role="status" className="small muted">첨삭 중이에요. 보통 10~20초 걸려요.</p>}
                {loadingSaved && <p role="status">저장된 첨삭을 확인하는 중이에요.</p>}
            </MessageSlot>

            {feedback && <FeedbackResult feedback={feedback} />}
        </>
    );
}

function FeedbackResult({ feedback }) {
    const { edits, guides, missing } = feedback.result;

    return (
        <>
            <section className="card">
                <CardHead
                    title={`고치면 좋은 문장 ${edits.length}개`}
                    sub="추천 문장이 실제 경험과 맞는지 확인한 뒤, 이력서를 직접 고쳐 새 버전으로 올려 주세요."
                    right={<span className="small muted">{formatDateTime(feedback.createdAt)} 첨삭</span>}
                />
                {feedback.editsKept && (
                    <p className="small muted" role="status">
                        이번에는 새로 고칠 문장이 없어, 전에 받은 추천 문장을 그대로 보여 드려요.
                    </p>
                )}
                {edits.length === 0 && <p className="muted">고칠 문장을 찾지 못했어요.</p>}
                {edits.map((item, index) => {
                    const [label, color] = FEEDBACK_LABELS[item.type] ?? FEEDBACK_LABELS.supplement;
                    return (
                        <div className="req" key={index}>
                            <div className="row" style={{ marginBottom: 10 }}>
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
                            <p className="small muted why">{item.description}</p>
                        </div>
                    );
                })}
            </section>

            {guides.length > 0 && (
                <section className="card">
                    <CardHead title={`설명을 더하면 좋은 요건 ${guides.length}개`} />
                    {guides.map((guide, index) => (
                        <div className="list-row" key={index}>
                            <span className="badge b-yellow">{REQUIREMENT_LABELS[guide.kind] ?? '요건'}</span>
                            <div>
                                <b>{guide.keyword}</b>
                                <p>{guide.feedback}</p>
                            </div>
                        </div>
                    ))}
                </section>
            )}

            <section className="card">
                <CardHead title={`자기소개에서 찾지 못한 필수 요건 ${missing.length}개`} />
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
        </>
    );
}

// 문항 번호로 시작하거나, '성장과정'처럼 짧고 마침표로 끝나지 않는 줄은 문항 제목으로 본다.
function isHeading(block) {
    return block.length < 40
        && (/^\d{1,2}[.)]\s/.test(block) || !/[.!?…。"'”’)\]]$/.test(block));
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
