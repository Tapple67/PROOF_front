import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getMyApplications, rateClass } from '../../api/api';
import {
    createInterview, deleteInterview, finishInterview, getInterviewResult, getInterviews, submitAnswer,
    transcribeAnswer, watchInterview,
} from '../../api/interviewApi';
import { CardHead, MessageSlot, PageHead, Rate, StableLabel } from '../../components/ui';
import { useQuestionSpeech, useRecorder } from './useInterviewVoice';
import './interview.css';

const QUESTION_COUNTS = [3, 5, 7, 10];
const ANSWER_MAX = 5000;
const ITEMS_PER_PAGE = 5;
// 질문을 자동으로 읽을지 기억한다. 끈 적이 없으면 읽는다.
const AUTO_SPEECH_KEY = 'proof.interviewAutoSpeech';

const STATUS = {
    PREPARING: ['질문 준비 중', 'b-blue'],
    IN_PROGRESS: ['진행 중', 'b-blue'],
    FINISHING: ['결과 정리 중', 'b-blue'],
    COMPLETED: ['완료', 'b-green'],
    CANCELED: ['취소', 'b-gray'],
    FAILED: ['시작 실패', 'b-red'],
};
const ACTIVE = ['PREPARING', 'IN_PROGRESS', 'FINISHING'];

const VERDICT = { SATISFIED: ['충족', 'b-green'], NEEDS_WORK: ['보완 필요', 'b-yellow'] };
const POINT = {
    MET: ['충족', 'b-green'],
    PARTIAL: ['일부', 'b-yellow'],
    MISSING: ['빠짐', 'b-gray'],
    WRONG: ['틀림', 'b-red'],
};
const SOURCE = { COVER_LETTER: '자기소개서', PORTFOLIO: '포트폴리오' };

// 2026-12-17T17:20:00 → 2026-12-17 17:20
const dateTime = value => value.replace('T', ' ').slice(0, 16);

const Badge = ({ of }) => <span className={`badge ${of[1]}`}>{of[0]}</span>;

// 목록을 나눠 보여 준다. 페이지는 주소에 남겨 다른 화면을 보다가 뒤로 가도 보던 곳이 유지된다.
// 한 화면에 목록이 둘이라 주소에서 쓰는 이름(name)을 다르게 준다.
function usePaging(items, name) {
    const [params] = useSearchParams();
    // 마지막 페이지의 항목이 모두 없어지면 앞 페이지를 보여 준다.
    const totalPages = Math.max(Math.ceil(items.length / ITEMS_PER_PAGE), 1);
    const page = Math.min(Math.max(Math.trunc(Number(params.get(name))) || 1, 1), totalPages);
    const shown = items.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

    // 다른 목록의 페이지는 그대로 둔다.
    const pageLink = number => {
        const next = new URLSearchParams(params);
        next.set(name, number);
        return `?${next}`;
    };
    return { shown, page, totalPages, pageLink };
}

function Pager({ label, page, totalPages, pageLink }) {
    if (totalPages <= 1) return null;
    return (
        <nav className="posting-pager" aria-label={label}>
            {page > 1 && <Link className="btn" to={pageLink(page - 1)} preventScrollReset>이전</Link>}
            <span className="small muted" aria-current="page">{page} / {totalPages}</span>
            {page < totalPages && <Link className="btn" to={pageLink(page + 1)} preventScrollReset>다음</Link>}
        </nav>
    );
}

// ---------------------------------------------------------------- 지원 내역을 골라 시작하는 화면
export function InterviewHome() {
    const navigate = useNavigate();
    const [apps, setApps] = useState(null);
    const [interviews, setInterviews] = useState([]);
    const [count, setCount] = useState(5);
    const [startingId, setStartingId] = useState(null);
    const [error, setError] = useState('');
    const [startError, setStartError] = useState('');
    const { shown: shownApps, ...appPaging } = usePaging(apps ?? [], 'appPage');

    useEffect(() => {
        let active = true;

        Promise.all([getMyApplications(), getInterviews()])
            .then(([applications, items]) => {
                if (!active) return;
                setApps(applications ?? []);
                setInterviews(items ?? []);
            })
            .catch(failure => {
                if (active) setError(failure.message || '지원 내역을 불러오지 못했어요.');
            });

        return () => { active = false; };
    }, []);

    async function start(applicationId) {
        if (startingId !== null) return;
        setStartingId(applicationId);
        setStartError('');

        try {
            const interview = await createInterview(applicationId, count);
            navigate(`/p/interviews/${interview.interviewId}`);
        } catch (failure) {
            setStartError(failure.message || '면접을 시작하지 못했어요.');
            setStartingId(null);
        }
    }

    const activeOf = applicationId =>
        interviews.find(item => item.applicationId === applicationId && ACTIVE.includes(item.status));

    return (
        <>
            <PageHead title="모의 면접" desc="지원할 때 낸 자기소개서와 포트폴리오로 기술 면접을 연습해요.">
                <label className="iv-count">
                    <span>질문 수</span>
                    <select className="input" value={count} onChange={event => setCount(Number(event.target.value))}>
                        {QUESTION_COUNTS.map(value => <option key={value} value={value}>{value}개</option>)}
                    </select>
                </label>
            </PageHead>

            <div className="card">
                <CardHead title="면접 볼 공고" sub="공고에 나온 기술을 먼저 물어봐요." />
                {startError && <MessageSlot><p role="alert" className="iv-error">{startError}</p></MessageSlot>}
                {error ? (
                    <div className="empty" role="alert">{error}</div>
                ) : apps === null ? (
                    <div className="empty" role="status">지원 내역을 불러오는 중이에요.</div>
                ) : apps.length === 0 ? (
                    <div className="empty">
                        <p>지원한 공고가 있어야 모의 면접을 할 수 있어요.</p>
                        <Link className="btn" to="/p/postings">공고 보러 가기</Link>
                    </div>
                ) : (
                    shownApps.map(app => {
                        const current = activeOf(app.applicationId);
                        return (
                            <div key={app.applicationId} className="list-row">
                                <div className="iv-app">
                                    <div className="small muted">{app.orgName || '기업'}</div>
                                    <b>{app.postingTitle}</b>
                                    <div className="small muted">{dateTime(app.submittedAt)} 지원</div>
                                </div>
                                {current ? (
                                    <Link className="btn" to={`/p/interviews/${current.interviewId}`}>이어서 하기</Link>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn primary"
                                        aria-label={`${app.postingTitle} 면접 시작`}
                                        disabled={startingId !== null}
                                        onClick={() => start(app.applicationId)}
                                    >
                                        <StableLabel
                                            labels={['면접 시작', '시작 중…']}
                                            current={startingId === app.applicationId ? '시작 중…' : '면접 시작'}
                                        />
                                    </button>
                                )}
                            </div>
                        );
                    })
                )}
                {!error && <Pager label="면접 볼 공고 페이지" {...appPaging} />}
            </div>

            {interviews.length > 0 && (
                <InterviewRecords
                    interviews={interviews}
                    onDeleted={id => setInterviews(items => items.filter(item => item.interviewId !== id))}
                />
            )}
        </>
    );
}

function InterviewRecords({ interviews, onDeleted }) {
    const { shown, ...paging } = usePaging(interviews, 'page');
    const [deletingId, setDeletingId] = useState(null);
    const [error, setError] = useState('');

    async function remove(item) {
        const message = `‘${item.postingTitle}’ 면접 기록을 삭제할까요?\n질문과 답변, 점수, 피드백이 함께 지워지고 되돌릴 수 없어요.`;
        if (deletingId !== null || !window.confirm(message)) return;
        setDeletingId(item.interviewId);
        setError('');

        try {
            await deleteInterview(item.interviewId);
            onDeleted(item.interviewId);
        } catch (failure) {
            setError(failure.message || '면접 기록을 삭제하지 못했어요.');
        } finally {
            setDeletingId(null);
        }
    }

    return (
        <div className="card">
            <CardHead title="면접 기록" sub={`모두 ${interviews.length}개`} />
            {error && <MessageSlot><p role="alert" className="iv-error">{error}</p></MessageSlot>}
            {shown.map(item => (
                <div key={item.interviewId} className="list-row">
                    <div className="iv-app">
                        <b>{item.postingTitle}</b>
                        <div className="small muted">{dateTime(item.createdAt)}</div>
                    </div>
                    <Badge of={STATUS[item.status]} />
                    {item.status === 'COMPLETED' && (
                        <Link className="btn" to={`/p/interviews/${item.interviewId}/result`}>결과 보기</Link>
                    )}
                    {ACTIVE.includes(item.status) ? (
                        <Link className="btn" to={`/p/interviews/${item.interviewId}`}>이어서 하기</Link>
                    ) : (
                        <button
                            type="button"
                            className="btn danger"
                            aria-label={`${item.postingTitle} ${dateTime(item.createdAt)} 면접 기록 삭제`}
                            disabled={deletingId !== null}
                            onClick={() => remove(item)}
                        >
                            <StableLabel
                                labels={['삭제', '삭제 중…']}
                                current={deletingId === item.interviewId ? '삭제 중…' : '삭제'}
                            />
                        </button>
                    )}
                </div>
            ))}
            <Pager label="면접 기록 페이지" {...paging} />
        </div>
    );
}

// ---------------------------------------------------------------- 면접 진행 화면
function Waiting({ title, children }) {
    return (
        <div className="pf-wait" role="status">
            <span className="pf-pulse" aria-hidden="true"><i /><i /><i /></span>
            <div>
                <b>{title}</b>
                <div className="small muted">{children}</div>
            </div>
        </div>
    );
}

const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// 질문이 바뀌면 key로 새로 만들어 입력칸을 비우고, 읽던 음성과 녹음을 멈춘다.
function AnswerForm({ interviewId, question, connected, autoSpeech, onAutoSpeech }) {
    const [answer, setAnswer] = useState('');
    const [sending, setSending] = useState(false);
    const [transcribing, setTranscribing] = useState(false);
    const [transcribed, setTranscribed] = useState(false);
    const [error, setError] = useState('');
    const speech = useQuestionSpeech(interviewId, question.turnId, autoSpeech);
    const recorder = useRecorder(transcribe);

    const recording = recorder.status !== 'idle';
    const busy = sending || transcribing || recording;

    // 받아쓴 글은 쓰던 답변 뒤에 붙이고, 지원자가 고친 뒤 직접 보내게 한다.
    async function transcribe(audio) {
        setTranscribing(true);

        try {
            const text = await transcribeAnswer(interviewId, question.turnId, audio);
            if (text) {
                setAnswer(before => `${before.trimEnd()} ${text}`.trim().slice(0, ANSWER_MAX));
                setTranscribed(true);
            } else {
                setError('목소리가 들리지 않았어요. 다시 녹음해 주세요.');
            }
        } catch (failure) {
            setError(failure.message || '답변을 받아쓰지 못했어요.');
        } finally {
            setTranscribing(false);
        }
    }

    // 질문 음성이 답변에 섞여 녹음되지 않게 먼저 멈춘다.
    function record() {
        speech.stop();
        setError('');
        setTranscribed(false);
        recorder.start();
    }

    async function send(text) {
        if (busy) return;
        speech.stop();
        setSending(true);
        setError('');

        try {
            // 다음 상태는 watchInterview가 가져온다. 그때까지 버튼을 잠가 두 번 보내지 않게 한다.
            await submitAnswer(interviewId, question.turnId, text);
        } catch (failure) {
            setError(failure.message || '답변을 보내지 못했어요.');
            setSending(false);
        }
    }

    const failure = error || recorder.error;
    const guide = !connected ? '연결이 끊겨 다시 연결하고 있어요.'
        : recording ? '답변을 녹음하고 있어요. 한 번에 3분까지 말할 수 있어요.'
            : transcribed ? '받아쓴 글이 맞는지 확인하고, 틀린 곳은 고쳐서 보내 주세요.'
                : speech.error;

    return (
        <form
            className="pf-card"
            onSubmit={event => { event.preventDefault(); send(answer.trim()); }}
        >
            <div className="row">
                <span className="badge b-blue">질문 {question.questionNo}</span>
                {question.followUp && <span className="badge b-purple">꼬리 질문</span>}
                <div className="iv-listen">
                    <label className="iv-auto">
                        <input
                            type="checkbox"
                            checked={autoSpeech}
                            disabled={busy}
                            onChange={event => onAutoSpeech(event.target.checked)}
                        />
                        자동으로 읽기
                    </label>
                    <button
                        type="button"
                        className="btn"
                        disabled={busy || speech.status === 'loading'}
                        onClick={speech.status === 'playing' ? speech.stop : speech.play}
                    >
                        <StableLabel
                            labels={['질문 듣기', '준비 중…', '그만 듣기']}
                            current={{ idle: '질문 듣기', loading: '준비 중…', playing: '그만 듣기' }[speech.status]}
                        />
                    </button>
                </div>
            </div>
            <h2 className="iv-question" id="iv-question">{question.question}</h2>
            <textarea
                className="input iv-answer"
                aria-labelledby="iv-question"
                placeholder="마이크로 답하거나 직접 적어 주세요."
                maxLength={ANSWER_MAX}
                value={answer}
                disabled={sending}
                readOnly={transcribing || recording}
                autoFocus
                onChange={event => setAnswer(event.target.value)}
            />
            <MessageSlot>
                {failure ? <p role="alert" className="iv-error">{failure}</p>
                    : guide ? <p role="status" className="muted">{guide}</p>
                        : null}
            </MessageSlot>
            <div className="actions iv-send">
                <button
                    type="button"
                    className={`btn pf-btn iv-mic${recording ? ' danger' : ''}`}
                    disabled={sending || transcribing || recorder.status === 'starting'}
                    onClick={recorder.status === 'recording' ? recorder.stop : record}
                >
                    {recorder.status === 'recording' && <span className="iv-rec" aria-hidden="true" />}
                    {transcribing ? '받아쓰는 중…'
                        : recorder.status === 'recording' ? `녹음 끝내기 ${clock(recorder.seconds)}`
                            : '마이크로 답하기'}
                </button>
                <button type="button" className="btn pf-btn" disabled={busy} onClick={() => send('')}>모르겠어요</button>
                <button type="submit" className="btn primary pf-btn" disabled={busy || !answer.trim()}>
                    <StableLabel labels={['답변 보내기', '보내는 중…']} current={sending ? '보내는 중…' : '답변 보내기'} />
                </button>
            </div>
        </form>
    );
}

function Room({ interviewId }) {
    const navigate = useNavigate();
    const [interview, setInterview] = useState(null);
    const [connected, setConnected] = useState(true);
    const [error, setError] = useState('');
    const [finishing, setFinishing] = useState(false);
    const [finishError, setFinishError] = useState('');
    const [autoSpeech, setAutoSpeech] = useState(() => localStorage.getItem(AUTO_SPEECH_KEY) !== '0');

    useEffect(() => watchInterview(interviewId, {
        onState: setInterview,
        onError: failure => setError(failure.message || '면접을 불러오지 못했어요.'),
        onConnection: setConnected,
    }), [interviewId]);

    const completed = interview?.status === 'COMPLETED';
    useEffect(() => {
        if (completed) navigate(`/p/interviews/${interviewId}/result`, { replace: true });
    }, [completed, interviewId, navigate]);

    if (error) {
        return (
            <div className="card empty">
                <p role="alert">{error}</p>
                <Link className="btn" to="/p/interviews">모의 면접으로</Link>
            </div>
        );
    }
    if (!interview || completed) {
        return (
            <div className="card">
                <div className="empty" role="status">
                    {connected ? '면접을 불러오는 중이에요.' : '서버에 연결하지 못해 다시 시도하고 있어요.'}
                </div>
            </div>
        );
    }

    const { status, current, grading, history, totalQuestions } = interview;
    const running = status === 'IN_PROGRESS';
    const questionNo = current?.questionNo ?? history.at(-1)?.questionNo ?? 0;
    // 꼬리 질문이 나올 수 있어, 다음 질문으로 넘어가야 끝난 것으로 센다.
    const doneCount = Math.max(questionNo - 1, 0);

    function changeAutoSpeech(on) {
        localStorage.setItem(AUTO_SPEECH_KEY, on ? '1' : '0');
        setAutoSpeech(on);
    }

    async function finish() {
        const message = history.length > 0
            ? '남은 질문을 건너뛰고 결과를 볼까요?'
            : '아직 답한 질문이 없어 결과 없이 끝나요. 면접을 끝낼까요?';
        if (finishing || !window.confirm(message)) return;
        setFinishing(true);
        setFinishError('');

        try {
            await finishInterview(interviewId);
        } catch (failure) {
            setFinishError(failure.message || '면접을 끝내지 못했어요.');
        } finally {
            setFinishing(false);
        }
    }

    return (
        <>
            <PageHead title="모의 면접" desc={interview.postingTitle}>
                {running && (
                    <button type="button" className="btn" disabled={finishing} onClick={finish}>면접 끝내기</button>
                )}
            </PageHead>
            {finishError && <MessageSlot><p role="alert" className="iv-error">{finishError}</p></MessageSlot>}

            <div className="pf-stack iv-stack">
                {running && (
                    <div className="iv-progress">
                        <div
                            className="progress"
                            role="progressbar"
                            aria-label="면접 진행"
                            aria-valuemin={0}
                            aria-valuemax={totalQuestions}
                            aria-valuenow={doneCount}
                        >
                            <div style={{ width: `${(doneCount / totalQuestions) * 100}%` }} />
                        </div>
                        <span className="small muted">질문 {questionNo} / {totalQuestions}</span>
                    </div>
                )}

                {interview.notice && status !== 'FAILED' && (
                    <div className="info"><span className="i">!</span><div>{interview.notice}</div></div>
                )}

                {status === 'PREPARING' && (
                    <Waiting title="면접 질문을 준비하고 있어요">
                        자기소개서와 포트폴리오에서 기술을 찾고 있어요. 1분 정도 걸릴 수 있어요.
                    </Waiting>
                )}
                {running && grading && (
                    <Waiting title="답변을 확인하고 있어요">잠시 뒤 다음 질문이 나와요.</Waiting>
                )}
                {status === 'FINISHING' && (
                    <Waiting title="면접 결과를 정리하고 있어요">질문마다 피드백을 쓰고 있어요. 1분 정도 걸릴 수 있어요.</Waiting>
                )}
                {(status === 'FAILED' || status === 'CANCELED') && (
                    <div className="card empty">
                        <p>{status === 'FAILED' ? interview.notice : '면접을 끝냈어요. 답한 질문이 없어 결과는 없어요.'}</p>
                        <Link className="btn" to="/p/interviews">모의 면접으로</Link>
                    </div>
                )}

                {current && (
                    <AnswerForm
                        key={current.turnId}
                        interviewId={interviewId}
                        question={current}
                        connected={connected}
                        autoSpeech={autoSpeech}
                        onAutoSpeech={changeAutoSpeech}
                    />
                )}

                {history.length > 0 && (
                    <div className="pf-card">
                        <h2>지난 문답</h2>
                        {/* 방금 답한 것이 위에 오게 한다 */}
                        {history.toReversed().map(turn => (
                            <div key={turn.turnId} className="req">
                                <b>{turn.followUp ? `꼬리 질문 ${turn.questionNo}` : `질문 ${turn.questionNo}`}. {turn.question}</b>
                                <div className="quote iv-text">{turn.answer || '모르겠어요'}</div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}

export function InterviewRoom() {
    const { interviewId } = useParams();
    return <div className="pf-narrow"><Room key={interviewId} interviewId={interviewId} /></div>;
}

// ---------------------------------------------------------------- 결과 화면
function ResultItem({ item }) {
    const changed = item.followUp && item.firstScore != null && item.firstScore !== item.finalScore;

    return (
        <article className="pf-card">
            <div className="row">
                <span className="badge b-blue">질문 {item.questionNo}</span>
                <span className="badge b-gray">{item.category}</span>
                <span className="spacer" />
                {item.finalScore == null ? <span className="small muted">채점하지 못했어요</span> : (
                    <>
                        {changed && <span className="small muted">첫 답변 {Math.round(item.firstScore)}%</span>}
                        <b className={rateClass(item.finalScore)}>{Math.round(item.finalScore)}%</b>
                        <Badge of={VERDICT[item.verdict]} />
                    </>
                )}
            </div>
            <h2 className="iv-question">{item.question}</h2>

            <div className="cl-label">내 답변</div>
            <div className="quote iv-text">{item.answer || '모르겠어요'}</div>
            {item.followUp && (
                <>
                    <div className="cl-label iv-gap">꼬리 질문</div>
                    <b>{item.followUp.question}</b>
                    <div className="quote iv-text">{item.followUp.answer || '모르겠어요'}</div>
                </>
            )}

            {item.points.length > 0 && (
                <>
                    <div className="cl-label iv-gap">채점 기준</div>
                    <ul className="iv-points">
                        {item.points.map(point => (
                            <li key={point.point}>
                                <Badge of={POINT[point.verdict]} />
                                <div>
                                    <b>{point.point}</b>
                                    {point.note && <div className="small muted">{point.note}</div>}
                                </div>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {item.feedback && (
                <>
                    <div className="cl-label iv-gap">피드백</div>
                    <p className="iv-text">{item.feedback}</p>
                </>
            )}
            {item.improvedAnswer && (
                <>
                    <div className="cl-label iv-gap">이렇게 답해 보세요</div>
                    <div className="add iv-text">{item.improvedAnswer}</div>
                </>
            )}
        </article>
    );
}

export function InterviewResult() {
    const { interviewId } = useParams();
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;

        getInterviewResult(interviewId)
            .then(data => { if (active) setResult(data); })
            .catch(failure => { if (active) setError(failure.message || '면접 결과를 불러오지 못했어요.'); });

        return () => { active = false; };
    }, [interviewId]);

    if (!result) {
        return (
            <div className="card">
                <div className="empty" role={error ? 'alert' : 'status'}>{error || '면접 결과를 불러오는 중이에요.'}</div>
            </div>
        );
    }

    const scores = result.items.map(item => item.finalScore).filter(score => score != null);
    const average = scores.length > 0 ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;
    const satisfied = result.items.filter(item => item.verdict === 'SATISFIED').length;

    return (
        <div className="pf-narrow">
            <PageHead title="면접 결과" desc={result.postingTitle}>
                <Link className="btn" to="/p/interviews">모의 면접으로</Link>
            </PageHead>

            <div className="pf-stack iv-stack">
                {result.notice && <div className="info"><span className="i">!</span><div>{result.notice}</div></div>}

                <div className="card iv-summary">
                    <div className="iv-score">
                        <Rate value={average} size="mid" />
                        <div className="small muted">질문 {result.items.length}개 중 {satisfied}개 충족</div>
                    </div>
                    <div>
                        <h3>총평</h3>
                        <p className="iv-text">{result.overallFeedback || '총평을 만들지 못했어요. 아래에서 질문별 결과를 확인해 주세요.'}</p>
                    </div>
                </div>

                {result.categories.length > 0 && (
                    <div className="card">
                        <CardHead title="기술별 점수" />
                        {result.categories.map(category => (
                            <div key={category.category} className="iv-category">
                                <b>{category.category}</b>
                                <div className="progress" aria-hidden="true"><div style={{ width: `${category.score}%` }} /></div>
                                <b className={rateClass(category.score)}>{Math.round(category.score)}%</b>
                            </div>
                        ))}
                    </div>
                )}

                {result.items.map(item => <ResultItem key={item.questionNo} item={item} />)}

                {result.keywords.length > 0 && (
                    <div className="card">
                        <CardHead title="내 자료에서 찾은 키워드" sub="질문을 고를 때 참고한 문장이에요." />
                        {result.keywords.map(keyword => (
                            <div key={`${keyword.keyword}-${keyword.sentence}`} className="list-row">
                                <span className="badge b-blue">{keyword.keyword}</span>
                                <div>
                                    {keyword.sentence}
                                    <div className="small muted">{SOURCE[keyword.source]}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
