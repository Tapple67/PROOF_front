import { useEffect, useState } from 'react';
import { request } from '../../api/http';
import { getPostings } from '../../api/postingApi';
import { CardHead, PageHead } from '../../components/ui';

const endpoint = '/api/v1/cover-letters';
const emptyAnswer = { questionNo: 1, question: '', answer: '', charLimit: null };

const feedbackLabels = {
    missing: '누락',
    supplement: '보완',
    talent: '인재상',
};

function versionLabel(version) {
    return version.versionNo === 1 ? '최초 작성본' : `${version.versionNo - 1}차 수정본`;
}

export default function CoverLetter() {
    const [letters, setLetters] = useState([]);
    const [postings, setPostings] = useState([]);
    const [detail, setDetail] = useState(null);
    const [mode, setMode] = useState('');
    const [title, setTitle] = useState('');
    const [postingId, setPostingId] = useState('');
    const [answers, setAnswers] = useState([]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(true);
    const [feedbackByQuestion, setFeedbackByQuestion] = useState({});
    const [feedbackQuestion, setFeedbackQuestion] = useState(null);

    useEffect(() => {
        let active = true;

        // 저장한 자소서와 작성·복사에 쓸 공개 공고를 조회한다.
        Promise.all([request(endpoint), getPostings()])
            .then(([saved, openPostings]) => {
                if (active) {
                    setLetters(saved);
                    setPostings(openPostings);
                }
            })
            .catch(failure => {
                if (active) setError(failure.message);
            })
            .finally(() => {
                if (active) setBusy(false);
            });

        return () => {
            active = false;
        };
    }, []);

    async function run(action) {
        setError('');
        setBusy(true);

        try {
            await action();
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(false);
        }
    }

    function openEditor(nextMode) {
        setMode(nextMode);
        setTitle('');
        setPostingId('');
        setAnswers(nextMode === 'revise' ? detail.answers : [emptyAnswer]);
        setError('');
    }

    function updateAnswer(index, field, value) {
        setAnswers(current => current.map((item, i) =>
            i === index ? { ...item, [field]: value } : item,
        ));
    }

    // 작성본을 바꿀 때 이전 버전의 피드백을 화면에서 지운다.
    function showDetail(saved) {
        setDetail(saved);
        setFeedbackByQuestion({});
        setMode('');
    }

    function openLetter(documentId, versionId) {
        return run(async () => {
            const path = versionId
                ? `${endpoint}/${documentId}?versionId=${versionId}`
                : `${endpoint}/${documentId}`;

            showDetail(await request(path));
        });
    }

    function save(event) {
        event.preventDefault();

        return run(async () => {
            let path = endpoint;
            let body;

            if (mode === 'copy') {
                path += `/${detail.document.documentId}/versions/${detail.selectedVersion.versionId}/copy`;
                body = { postingId: Number(postingId), title: title.trim() };
            } else if (mode === 'revise') {
                path += `/${detail.document.documentId}/versions`;
                body = { answers };
            } else {
                body = { postingId: Number(postingId), title: title.trim(), answers };
            }

            const saved = await request(path, { method: 'POST', body });
            setLetters(current => [
                saved.document,
                ...current.filter(item => item.documentId !== saved.document.documentId),
            ]);
            showDetail(saved);
        });
    }

    // 선택한 작성본의 저장된 문항을 기준으로 피드백을 받는다.
    async function reviewAnswer(questionNo) {
        if (busy || mode || feedbackQuestion !== null) return;

        const path = `${endpoint}/${detail.document.documentId}`
            + `/versions/${detail.selectedVersion.versionId}/questions/${questionNo}/feedback`;

        setFeedbackQuestion(questionNo);
        setFeedbackByQuestion(current => ({
            ...current,
            [questionNo]: null,
        }));

        try {
            const feedback = await request(path, { method: 'POST' });
            setFeedbackByQuestion(current => ({
                ...current,
                [questionNo]: { items: feedback.items },
            }));
        } catch (failure) {
            setFeedbackByQuestion(current => ({
                ...current,
                [questionNo]: { error: failure.message || '보완점을 불러오지 못했어요.' },
            }));
        } finally {
            setFeedbackQuestion(null);
        }
    }

    const feedbackBusy = feedbackQuestion !== null;
    const locked = busy || feedbackBusy || Boolean(mode);
    const availablePostings = postings.filter(posting =>
        mode !== 'copy' || posting.id !== detail?.document.postingId,
    );

    return (
        <>
            <PageHead
                title="자기소개서"
                desc="공고별 자소서를 작성하고 저장한 문항의 보완점을 확인해요."
            >
                <button className="btn primary" type="button" disabled={locked}
                    onClick={() => openEditor('create')}>
                    자소서 작성
                </button>
            </PageHead>

            {error && <p role="alert">{error}</p>}

            <section className="card">
                <CardHead title="내 자기소개서" />
                {!busy && !error && letters.length === 0 && <p>저장한 자기소개서가 없어요.</p>}

                {letters.map(letter => (
                    <div className="list-row" key={letter.documentId}>
                        <div>
                            <b>{letter.title}</b>
                            <div className="small muted">{letter.postingTitle}</div>
                        </div>
                        <span className="spacer" />
                        <button className="btn" type="button" disabled={locked}
                            onClick={() => openLetter(letter.documentId)}>
                            열기
                        </button>
                    </div>
                ))}
            </section>

            {detail && (
                <section className="card" style={{ marginTop: 16 }}>
                    <CardHead title={detail.document.title} sub={detail.document.postingTitle} />

                    <div className="row">
                        <label htmlFor="letter-version">수정 이력</label>
                        <select
                            id="letter-version"
                            value={detail.selectedVersion.versionId}
                            disabled={locked}
                            onChange={event =>
                                openLetter(detail.document.documentId, Number(event.target.value))
                            }
                        >
                            {detail.versions.map(version => (
                                <option value={version.versionId} key={version.versionId}>
                                    {versionLabel(version)}
                                </option>
                            ))}
                        </select>

                        <button className="btn" type="button" disabled={locked}
                            onClick={() => openEditor('revise')}>
                            수정본 추가
                        </button>

                        <button className="btn" type="button"
                            disabled={locked || detail.answers.length === 0}
                            onClick={() => openEditor('copy')}>
                            다른 공고에 복사
                        </button>
                    </div>

                    {detail.answers.map(answer => (
                        <section key={answer.questionNo} style={{ marginTop: 16 }}>
                            <h3>문항 {answer.questionNo} · {answer.question}</h3>
                            <p style={{ whiteSpace: 'pre-wrap' }}>{answer.answer}</p>

                            <button
                                className="btn"
                                type="button"
                                disabled={locked || !answer.answer.trim() || !detail.document.postingId}
                                onClick={() => reviewAnswer(answer.questionNo)}
                            >
                                {feedbackQuestion === answer.questionNo ? '보완점 확인 중…' : '보완점 확인'}
                            </button>

                            <QuestionFeedback
                                loading={feedbackQuestion === answer.questionNo}
                                result={feedbackByQuestion[answer.questionNo]}
                            />
                        </section>
                    ))}
                </section>
            )}

            {mode && (
                <section className="card" style={{ marginTop: 16 }}>
                    <CardHead title={
                        mode === 'copy' ? '다른 공고에 복사'
                            : mode === 'revise' ? '수정본 추가' : '자소서 작성'
                    } />

                    <form onSubmit={save}>
                        <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
                            {mode !== 'revise' && (
                                <>
                                    <div className="field">
                                        <label htmlFor="letter-posting">대상 공고</label>
                                        <select
                                            id="letter-posting"
                                            className="input"
                                            value={postingId}
                                            required
                                            onChange={event => setPostingId(event.target.value)}
                                        >
                                            <option value="">공고를 선택해 주세요</option>
                                            {availablePostings.map(posting => (
                                                <option key={posting.id} value={posting.id}>
                                                    {posting.title}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="field">
                                        <label htmlFor="letter-title">자소서 제목</label>
                                        <input
                                            id="letter-title"
                                            className="input"
                                            value={title}
                                            required
                                            maxLength={200}
                                            onChange={event => setTitle(event.target.value)}
                                        />
                                    </div>
                                </>
                            )}

                            {mode === 'copy' ? (
                                <p>{versionLabel(detail.selectedVersion)}의 문항과 답변을 복사해요.</p>
                            ) : (
                                <>
                                    {answers.map((answer, index) => (
                                        <div className="field" key={answer.questionNo}>
                                            <label htmlFor={`question-${index}`}>문항 {answer.questionNo}</label>
                                            <input
                                                id={`question-${index}`}
                                                className="input"
                                                value={answer.question}
                                                required
                                                maxLength={300}
                                                onChange={event =>
                                                    updateAnswer(index, 'question', event.target.value)
                                                }
                                            />

                                            <label htmlFor={`answer-${index}`}>답변</label>
                                            <textarea
                                                id={`answer-${index}`}
                                                className="input"
                                                value={answer.answer}
                                                maxLength={10000}
                                                onChange={event =>
                                                    updateAnswer(index, 'answer', event.target.value)
                                                }
                                            />

                                            {answers.length > 1 && (
                                                <button
                                                    className="btn"
                                                    type="button"
                                                    onClick={() => setAnswers(current =>
                                                        current.filter((_, i) => i !== index),
                                                    )}
                                                >
                                                    문항 삭제
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    <button
                                        className="btn"
                                        type="button"
                                        disabled={answers.length >= 30}
                                        onClick={() => setAnswers(current => [
                                            ...current,
                                            {
                                                ...emptyAnswer,
                                                questionNo: Math.max(...current.map(item => item.questionNo)) + 1,
                                            },
                                        ])}
                                    >
                                        문항 추가
                                    </button>
                                </>
                            )}

                            <div className="row" style={{ marginTop: 12 }}>
                                <button className="btn" type="button" onClick={() => setMode('')}>
                                    취소
                                </button>
                                <button className="btn primary" type="submit">
                                    {mode === 'copy' ? '초안 복사' : '저장'}
                                </button>
                            </div>
                        </fieldset>
                    </form>
                </section>
            )}
        </>
    );
}

function QuestionFeedback({ loading, result }) {
    if (loading) return <p role="status">공고 요건을 기준으로 답변을 확인하고 있어요.</p>;
    if (!result) return null;
    if (result.error) return <p role="alert">{result.error}</p>;
    if (!result.items.length) return <p className="small muted">표시할 보완점이 없어요.</p>;

    return (
        <div style={{ marginTop: 8 }}>
            <h4>AI가 제안한 보완점</h4>
            <ul>
                {result.items.map((item, index) => (
                    <li key={`${item.type}-${index}`}>
                        <b>{feedbackLabels[item.type]} · {item.title}</b>
                        <div>{item.description}</div>
                    </li>
                ))}
            </ul>
        </div>
    );
}