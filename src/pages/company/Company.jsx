import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getAnalysis, getApplications, setApplicationStatus, signUpCompany } from '../../api/api';
import {
    createPosting,
    deletePosting,
    getCompanyPosting,
    getCompanyPostings,
    updatePosting,
} from '../../api/postingApi';
import { EvidenceList } from '../../components/Evidence';
import PostingOriginalFile from '../../components/PostingOriginalFile';
import { CardHead, Logo, PageHead, Rate, useLoad, useToast } from '../../components/ui';

const STATUS = {
    SUBMITTED: ['새 지원', 'b-gray'],
    REVIEWING: ['서류 검토', 'b-blue'],
    INTERVIEW: ['면접 제안', 'b-green'],
};

const POSTING_STATUS = {
    DRAFT: ['임시 저장', 'b-gray'],
    OPEN: ['게시 중', 'b-green'],
    CLOSED: ['마감', 'b-gray'],
    HIDDEN: ['비공개', 'b-gray'],
};

const EMPTY_POSTING = {
    title: '',
    jobCategory: '',
    careerLevel: '',
    closeAt: '',
    keywords: '',
    description: '',
};

const MAX_FILE = 10 * 1024 * 1024;

// 사업자등록증을 첨부해 기업 가입을 신청한다.
export function CompanySignup() {
    const nav = useNavigate();
    const [form, setForm] = useState({
        companyName: '',
        businessRegNo: '',
        industry: '',
        name: '',
        email: '',
        password: '',
    });
    const [file, setFile] = useState(null);
    const [error, setError] = useState(null);
    const [sending, setSending] = useState(false);
    const [done, setDone] = useState(null);

    const set = key => event => setForm({ ...form, [key]: event.target.value });

    async function submit(event) {
        event.preventDefault();
        setError(null);

        if (file && file.size > MAX_FILE) {
            setError({
                message: '사업자등록증 파일은 10MB 이하만 올릴 수 있어요.',
                details: [],
            });
            return;
        }

        setSending(true);
        try {
            setDone(await signUpCompany({ ...form, regCertFile: file }));
        } catch (err) {
            setError(err);
        } finally {
            setSending(false);
        }
    }

    const fieldError = key => error?.details?.find(item => item.field === key)?.reason;
    const field = (key, label, props = {}) => (
        <div className="field">
            <label htmlFor={`signup-${key}`}>{label}</label>
            <input
                id={`signup-${key}`}
                className="input"
                name={key}
                value={form[key]}
                onChange={set(key)}
                {...props}
            />
            {fieldError(key) && (
                <p className="small" style={{ color: 'var(--red)' }}>{fieldError(key)}</p>
            )}
        </div>
    );

    return (
        <div className="role-page">
            <div className="card" style={{ width: 560, padding: 36 }}>
                <Logo tag="기업" />
                <h2 style={{ margin: '18px 0 4px' }}>기업 회원가입 · 인증 요청</h2>
                <p className="small muted">
                    사업자등록증을 확인한 뒤 관리자가 승인하면 공고를 게시할 수 있어요.
                </p>

                {done ? (
                    <div style={{ marginTop: 18 }}>
                        <div className="info">
                            <span className="i">✓</span>
                            <div>
                                <b>가입 신청이 완료됐어요</b>
                                {done.companyName} · {done.name}님, 관리자 승인 후 기업 기능을 쓸 수 있어요.
                            </div>
                        </div>
                        <button
                            className="btn primary block"
                            style={{ marginTop: 16 }}
                            onClick={() => nav('/login')}
                        >
                            로그인 화면으로
                        </button>
                    </div>
                ) : (
                    <form style={{ marginTop: 18 }} onSubmit={submit} noValidate>
                        <div className="grid-2">
                            {field('companyName', '회사명')}
                            {field('businessRegNo', '사업자등록번호', { placeholder: '123-45-67890' })}
                        </div>

                        <div className="grid-2">
                            {field('name', '담당자 이름')}
                            {field('industry', '업종 (선택)', { placeholder: '예: IT · 소프트웨어' })}
                        </div>

                        {field('email', '회사 이메일', { type: 'email' })}
                        {field('password', '비밀번호', {
                            type: 'password',
                            placeholder: '8~64자, 영문 · 숫자 · 특수문자 포함',
                        })}

                        <div className="field">
                            <label htmlFor="reg-cert">사업자등록증 (PDF · JPG · PNG, 10MB)</label>
                            <input
                                id="reg-cert"
                                className="input"
                                type="file"
                                name="regCertFile"
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={event => setFile(event.target.files[0] || null)}
                            />
                            {fieldError('regCertFile') && (
                                <p className="small" style={{ color: 'var(--red)' }}>
                                    {fieldError('regCertFile')}
                                </p>
                            )}
                        </div>

                        {error && <p role="alert" className="small">{error.message}</p>}
                        <button className="btn primary block" disabled={sending}>
                            {sending ? '보내는 중…' : '인증 요청'}
                        </button>
                    </form>
                )}

                <div className="row small" style={{ marginTop: 14, justifyContent: 'center' }}>
                    <Link className="muted" to="/login">로그인</Link>
                    <span className="muted">·</span>
                    <Link className="muted" to="/signup">개인 회원가입</Link>
                </div>
            </div>
        </div>
    );
}

// 자사 공고를 불러와 등록·수정·삭제 화면을 연결한다.
export function CompanyHome() {
    const { state } = useLocation();
    const [postings, setPostings] = useState(null);
    const [loadError, setLoadError] = useState('');
    const [deleteError, setDeleteError] = useState('');
    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        let active = true;

        getCompanyPostings()
            .then(items => {
                if (active) setPostings(items ?? []);
            })
            .catch(error => {
                if (active) setLoadError(error.message || '우리 공고를 불러오지 못했어요.');
            });

        return () => {
            active = false;
        };
    }, []);

    async function removePosting(posting) {
        if (deletingId !== null) return;
        if (!window.confirm(`‘${posting.title}’ 공고를 삭제할까요?`)) return;

        setDeleteError('');
        setDeletingId(posting.id);

        try {
            await deletePosting(posting.id);
            setPostings(items => items.filter(item => item.id !== posting.id));
        } catch (error) {
            setDeleteError(error.message || '공고를 삭제하지 못했어요.');
        } finally {
            setDeletingId(null);
        }
    }

    return (
        <>
            <PageHead title="채용 홈" desc="우리 기업의 게시 공고와 임시 저장 공고를 관리해요.">
                <Link to="/c/postings/new" className="btn primary">공고 등록</Link>
            </PageHead>

            {state?.notice && <p className="info" role="status">{state.notice}</p>}
            {deleteError && <p className="small" role="alert">{deleteError}</p>}

            <div className="card">
                <CardHead title="우리 공고" />

                {loadError ? (
                    <div className="empty" role="alert">{loadError}</div>
                ) : postings === null ? (
                    <div className="empty" role="status">우리 공고를 불러오는 중이에요.</div>
                ) : postings.length === 0 ? (
                    <div className="empty">등록한 공고가 없어요.</div>
                ) : (
                    <table className="table">
                        <thead>
                            <tr>
                                <th>공고</th>
                                <th>상태</th>
                                <th>마감</th>
                                <th>관리</th>
                            </tr>
                        </thead>
                        <tbody>
                            {postings.map(posting => {
                                const [label, badge] =
                                    POSTING_STATUS[posting.status] ?? [posting.status, 'b-gray'];

                                return (
                                    <tr key={posting.id}>
                                        <td><b>{posting.title}</b></td>
                                        <td><span className={`badge ${badge}`}>{label}</span></td>
                                        <td>{posting.closeAt?.replace('T', ' ').slice(0, 16) || '—'}</td>
                                        <td>
                                            <div className="row" style={{ gap: 8 }}>
                                                <Link
                                                    to={`/c/postings/new?postingId=${posting.id}`}
                                                    className="btn"
                                                >
                                                    수정
                                                </Link>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    disabled={deletingId !== null}
                                                    onClick={() => removePosting(posting)}
                                                >
                                                    {deletingId === posting.id ? '삭제 중…' : '삭제'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        </>
    );
}

// 등록과 수정에서 같은 공고 편집 화면을 사용한다.
export function PostingNew() {
    const [params] = useSearchParams();
    const postingId = params.get('postingId');

    return <PostingEditor key={postingId ?? 'new'} postingId={postingId} />;
}

function PostingEditor({ postingId }) {
    const nav = useNavigate();
    const editing = postingId !== null;
    const id = Number(postingId);
    const validId = !editing || (Number.isSafeInteger(id) && id > 0);

    const [form, setForm] = useState(EMPTY_POSTING);
    const [attachment, setAttachment] = useState(null);
    const [original, setOriginal] = useState(null);
    const [currentStatus, setCurrentStatus] = useState('DRAFT');
    const [loading, setLoading] = useState(editing && validId);
    const [loadError, setLoadError] = useState('');
    const [saveError, setSaveError] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!editing || !validId) return;

        let active = true;

        getCompanyPosting(id)
            .then(({ posting, status }) => {
                if (!active) return;

                setForm({
                    title: posting.title ?? '',
                    jobCategory: posting.jobCategory ?? '',
                    careerLevel: posting.careerLevel ?? '',
                    closeAt: posting.closeAt?.slice(0, 19) ?? '',
                    keywords: posting.keywords ?? '',
                    description: posting.description ?? '',
                });
                setCurrentStatus(status);

                if (posting.hasOriginalFile) {
                    setOriginal({ fileName: posting.originalFileName });
                }
            })
            .catch(error => {
                if (active) setLoadError(error.message || '공고를 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [editing, id, validId]);

    function changeField(event) {
        const { name, value } = event.target;
        setForm(current => ({ ...current, [name]: value }));
    }

    function changeAttachment(event) {
        const file = event.target.files[0] || null;

        if (file && (!/\.(pdf|png|jpe?g)$/i.test(file.name) || file.size > MAX_FILE)) {
            event.target.value = '';
            setAttachment(null);
            setSaveError({ message: 'PDF, PNG, JPG 파일을 10MB 이하로 첨부해 주세요.' });
            return;
        }

        setAttachment(file);
        setSaveError(null);
    }

    async function submitPosting(event) {
        event.preventDefault();
        if (loading || saving || loadError || !validId) return;

        const title = form.title.trim();
        const description = form.description.trim();

        if (!title || (!description && !attachment && !original)) {
            setSaveError({ message: '공고 제목을 입력하고, 본문을 작성하거나 파일을 첨부해 주세요.' });
            return;
        }

        // 게시 버튼을 누르면 OPEN을 보내고, 일반 저장은 현재 상태를 사용한다.
        const publishing = event.nativeEvent.submitter?.value === 'OPEN';
        const status = publishing ? 'OPEN' : currentStatus;
        const payload = {
            title,
            jobCategory: form.jobCategory.trim() || null,
            careerLevel: form.careerLevel.trim() || null,
            closeAt: form.closeAt || null,
            keywords: form.keywords.trim() || null,
            description: description || null,
            status,
        };

        setSaveError(null);
        setSaving(true);

        try {
            if (editing) {
                await updatePosting(id, payload, attachment);
            } else {
                await createPosting(payload, attachment);
            }

            const notice = publishing
                ? '공고를 게시했어요.'
                : editing
                    ? '공고를 수정했어요.'
                    : '공고를 임시 저장했어요.';

            nav('/c', { replace: true, state: { notice } });
        } catch (error) {
            setSaveError(error);
        } finally {
            setSaving(false);
        }
    }

    const fieldError = name => saveError?.details?.find(item => item.field === name)?.reason;
    const field = (name, label, props = {}) => (
        <div className="field">
            <label htmlFor={`posting-${name}`}>{label}</label>
            <input
                id={`posting-${name}`}
                className="input"
                name={name}
                value={form[name]}
                onChange={changeField}
                {...props}
            />
            {fieldError(name) && <p className="small">{fieldError(name)}</p>}
        </div>
    );

    if (!validId || loadError) {
        return (
            <>
                <PageHead title="공고 수정">
                    <Link to="/c" className="btn">목록</Link>
                </PageHead>
                <div className="empty" role="alert">
                    {loadError || '올바른 공고 주소가 아니에요.'}
                </div>
            </>
        );
    }

    if (loading) {
        return <div className="empty" role="status">공고를 불러오는 중이에요.</div>;
    }

    return (
        <form onSubmit={submitPosting}>
            <PageHead title={editing ? '공고 수정' : '공고 등록'}>
                <Link to="/c" className="btn">목록</Link>
                <button type="submit" className="btn" disabled={saving}>
                    {editing ? '수정 저장' : '임시 저장'}
                </button>
                {currentStatus === 'DRAFT' && (
                    <button type="submit" value="OPEN" className="btn primary" disabled={saving}>
                        공고 게시
                    </button>
                )}
            </PageHead>

            {saveError && (
                <p role="alert" className="small">
                    {saveError.message || '공고를 저장하지 못했어요.'}
                </p>
            )}

            <div className="card">
                <CardHead
                    title="공고 내용"
                    sub={editing ? POSTING_STATUS[currentStatus]?.[0] : undefined}
                />

                <fieldset disabled={saving} style={{ border: 0, margin: 0, padding: 0 }}>
                    {field('title', '공고명', { required: true, maxLength: 200 })}

                    <div className="grid-3">
                        {field('jobCategory', '직무', { maxLength: 50 })}
                        {field('careerLevel', '경력', { maxLength: 20 })}
                        {field('closeAt', '마감 일시', { type: 'datetime-local', step: 1 })}
                    </div>

                    {field('keywords', '핵심 키워드', { maxLength: 500 })}

                    <div className="field">
                        <label htmlFor="posting-attachment">공고 원본 첨부</label>
                        <input
                            id="posting-attachment"
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg"
                            onChange={changeAttachment}
                        />
                        <div className="small muted">PDF·PNG·JPG, 최대 10MB</div>

                        {original && (
                            <details>
                                <summary>현재 공고 원본</summary>
                                <PostingOriginalFile
                                    postingId={id}
                                    fileName={original.fileName}
                                    company
                                />
                            </details>
                        )}

                        {attachment && (
                            <p className="small muted">
                                게시하면 선택한 파일을 공고 상세에 표시해요.
                            </p>
                        )}
                    </div>

                    <div className="field">
                        <label htmlFor="posting-description">본문</label>
                        <textarea
                            id="posting-description"
                            name="description"
                            className="input"
                            style={{ minHeight: 200 }}
                            value={form.description}
                            onChange={changeField}
                            required={!attachment && !original}
                        />
                        {fieldError('description') && (
                            <p className="small">{fieldError('description')}</p>
                        )}
                    </div>
                </fieldset>
            </div>
        </form>
    );
}

// 기존 지원자 목록을 매칭률 또는 최근 제출 순으로 표시한다.
export function Applicants() {
    const nav = useNavigate();
    const [apps] = useLoad(getApplications);
    const [sort, setSort] = useState('rate');

    if (!apps) return null;

    const list = [...apps].sort((a, b) =>
        sort === 'rate' ? b.matchRate - a.matchRate : b.submittedAt.localeCompare(a.submittedAt),
    );

    return (
        <>
            <PageHead
                title="지원자 · 신입 백엔드 개발자"
                desc="제출 당시 매칭률과 누락된 요건을 한눈에 봐요. 행을 누르면 제출본과 근거가 열려요."
            />

            <div className="tabs">
                <button className={`tab ${sort === 'rate' ? 'on' : ''}`} onClick={() => setSort('rate')}>
                    매칭률 높은 순
                </button>
                <button className={`tab ${sort === 'date' ? 'on' : ''}`} onClick={() => setSort('date')}>
                    최근 지원 순
                </button>
            </div>

            <div className="card">
                <table className="table">
                    <thead>
                        <tr>
                            <th>지원자</th><th>제출일시</th><th>매칭률</th>
                            <th>충족</th><th>누락 요건</th><th>상태</th>
                        </tr>
                    </thead>
                    <tbody>
                        {list.map(app => (
                            <tr
                                key={app.applicationId}
                                className="click"
                                onClick={() => nav(`/c/applications/${app.applicationId}`)}
                            >
                                <td><b>{app.userName}</b></td>
                                <td>{app.submittedAt}</td>
                                <td>
                                    <b style={{ color: app.matchRate >= 75 ? 'var(--green)' : 'var(--blue)' }}>
                                        {app.matchRate}%
                                    </b>
                                </td>
                                <td>{app.matched} / {app.evaluated}</td>
                                <td className="small">
                                    {app.notFound.map(name => (
                                        <span key={name} className="badge b-red" style={{ marginRight: 4 }}>
                                            {name}
                                        </span>
                                    ))}
                                </td>
                                <td>
                                    <span className={`badge ${STATUS[app.status][1]}`}>
                                        {STATUS[app.status][0]}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
}

// 기존 지원서 제출본과 요건별 근거를 표시한다.
export function Submission() {
    const id = Number(useParams().applicationId);
    const nav = useNavigate();
    const [apps, reload] = useLoad(getApplications);
    const [analysis] = useLoad(() => getAnalysis(101));
    const [toast, show] = useToast();

    if (!apps || !analysis) return null;

    const app = apps.find(item => item.applicationId === id) ?? apps[0];
    const questions = analysis.results.filter(result => result.interviewQuestion);

    return (
        <>
            <PageHead
                title={`${app.userName} · 제출본`}
                desc={`신입 백엔드 개발자 · ${app.submittedAt} 제출 · 이력서 v3 · 포트폴리오 v3 · GitHub q-flow@a1b2c3d`}
            >
                <button className="btn" onClick={() => nav('/c/applicants')}>목록</button>
                <button
                    className="btn primary"
                    disabled={app.status === 'INTERVIEW'}
                    onClick={async () => {
                        await setApplicationStatus(app.applicationId, 'INTERVIEW');
                        reload();
                        show('면접 제안을 보냈어요 (CO-11)');
                    }}
                >
                    {app.status === 'INTERVIEW' ? '면접 제안 완료' : '면접 제안'}
                </button>
            </PageHead>

            <div className="split left">
                <div className="col">
                    <div className="card">
                        <CardHead title="제출 당시 매칭률" sub={`분석 #${app.analysisId} · 지원자 화면과 같은 값`} />
                        <div className="rate-box">
                            <Rate value={app.matchRate} />
                            <div className="small muted">충족 {app.matched} ÷ 평가 요건 {app.evaluated}</div>
                        </div>
                        <span className="badge b-blue" style={{ marginTop: 8 }}>제출본 고정</span>
                    </div>

                    <div className="card">
                        <CardHead title="면접 질문 준비" sub="근거가 부족한 요건 중심" />
                        {questions.map(result => (
                            <div key={result.requirementId} className="quote" style={{ marginBottom: 8 }}>
                                <b>{result.interviewQuestion}</b>
                                <div className="small muted">
                                    {result.verdict === 'NOT_FOUND' ? '누락' : '보완 필요'}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="card">
                    <CardHead title="요건별 근거 · 원문으로 이동" sub="요건을 누르면 제출 자료의 해당 위치가 열려요" />
                    <EvidenceList results={analysis.results} />
                </div>
            </div>
            {toast}
        </>
    );
}