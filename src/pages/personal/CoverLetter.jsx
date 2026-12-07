import { useEffect, useState } from 'react';
import { request } from '../../api/http';
import { CardHead, PageHead } from '../../components/ui';

const endpoint = '/api/v1/cover-letters';
const emptyAnswer = { questionNo: 1, question: '', answer: '', charLimit: null };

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

    useEffect(() => {
        let active = true;

        async function load() {
            try {
                const [saved, openPostings] = await Promise.all([
                    request(endpoint),
                    request('/api/v1/postings1'),
                ]);

                if (active) {
                    setLetters(saved);
                    setPostings(openPostings);
                }
            } catch (failure) {
                if (active) setError(failure.message);
            } finally {
                if (active) setBusy(false);
            }
        }

        load();
        return () => { active = false; };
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

    function openLetter(documentId, versionId) {
        return run(async () => {
            const path = versionId
                ? `${endpoint}/${documentId}?versionId=${versionId}`
                : `${endpoint}/${documentId}`;

            setDetail(await request(path));
            setMode('');
        });
    }

    function save(event) {
        event.preventDefault();

        return run(async () => {
            let path = endpoint;
            let body;

            if (mode === 'copy') {
                // 현재 화면에서 선택한 버전의 문항과 답변을 복사한다.
                path += `/${detail.document.documentId}/versions/${detail.selectedVersion.versionId}/copy`;
                body = { postingId: Number(postingId), title: title.trim() };
            } else if (mode === 'revise') {
                path += `/${detail.document.documentId}/versions`;
                body = { answers };
            } else {
                body = { postingId: Number(postingId), title: title.trim(), answers };
            }

            const saved = await request(path, { method: 'POST', body });
            setDetail(saved);
            setLetters(current => [
                saved.document,
                ...current.filter(item => item.documentId !== saved.document.documentId),
            ]);
            setMode('');
        });
    }

    const availablePostings = postings.filter(posting =>
        mode !== 'copy' || posting.postingId !== detail?.document.postingId,
    );

    return (
        <>
            <PageHead
                title="자기소개서"
                desc="공고별 자소서를 작성하고 이전 수정본을 다른 공고의 초안으로 활용해요."
            >
                <button
                    className="btn primary"
                    type="button"
                    disabled={busy || !!mode}
                    onClick={() => openEditor('create')}
                >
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
                        <button
                            type="button"
                            className="btn"
                            disabled={busy || !!mode}
                            onClick={() => openLetter(letter.documentId)}
                        >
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
                            disabled={busy || !!mode}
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

                        <button className="btn" type="button" disabled={busy || !!mode}
                            onClick={() => openEditor('revise')}>
                            수정본 추가
                        </button>

                        <button className="btn" type="button"
                            disabled={busy || !!mode || detail.answers.length === 0}
                            onClick={() => openEditor('copy')}>
                            다른 공고에 복사
                        </button>
                    </div>

                    {detail.answers.map(answer => (
                        <div key={answer.questionNo}>
                            <h3>문항 {answer.questionNo} · {answer.question}</h3>
                            <p style={{ whiteSpace: 'pre-wrap' }}>{answer.answer}</p>
                        </div>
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
                                                <option key={posting.postingId} value={posting.postingId}>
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
                                <p>
                                    {versionLabel(detail.selectedVersion)}의 문항과 답변을 복사해요.
                                    새 초안을 열고 대상 공고의 문항에 맞게 수정할 수 있어요.
                                </p>
                            ) : (
                                <>
                                    {answers.map((answer, index) => (
                                        <div className="field" key={answer.questionNo}>
                                            <label htmlFor={`question-${index}`}>
                                                문항 {answer.questionNo}
                                            </label>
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