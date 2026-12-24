import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getApplicationDetail, getPostingApplications, rateClass, rateColor, readRegCert, setApplicationStatus, signUpCompany, verifyBusiness } from '../../api/api';
import { closePosting, createPosting, deletePosting, extractPosting, getCompanyPosting, getCompanyPostings, updatePosting } from '../../api/postingApi';
import { EvidenceList } from '../../components/Evidence';
import PolicyAgreement from '../../components/PolicyAgreement';
import PostingOriginalFile from '../../components/PostingOriginalFile';
import { Logo, MessageSlot, PageHead, Rate, loginCompanyName, useToast } from '../../components/ui';
import './company.css';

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

// 채용 홈에서 공고를 나눠 보는 기준
const POSTING_TABS = [
    ['ALL', '전체'],
    ['OPEN', '게시 중'],
    ['DRAFT', '임시 저장'],
    ['CLOSED', '마감'],
    ['HIDDEN', '비공개'],
];

// 게시 중이어도 마감일이 지났으면 구직자에게 보이지 않으므로 마감으로 보여 준다.
const shownStatus = posting =>
    posting.status === 'OPEN' && posting.closeAt && new Date(posting.closeAt) <= new Date()
        ? 'CLOSED'
        : posting.status;

// 오늘 날짜를 기준으로 남은 날을 센다.
function deadlineText(closeAt) {
    if (!closeAt) return '마감일 없음';

    const close = new Date(closeAt);
    const date = `${close.getMonth() + 1}월 ${close.getDate()}일`;
    if (close <= new Date()) return `${date}에 마감됐어요`;

    const days = Math.round((new Date(closeAt).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
    return `${days === 0 ? '오늘 마감' : `D-${days}`} (${date} ${closeAt.slice(11, 16)}까지)`;
}

// AI가 공고에서 요건을 뽑는 작업의 상태
const ANALYSIS_STATUS = {
    PENDING: ['분석 중', 'b-yellow'],
    DONE: ['분석 완료', 'b-green'],
    FAILED: ['분석 실패', 'b-red'],
};

// 분석 중인 공고가 있으면 3초마다 확인하고, 3분 동안 변화가 없으면 멈춘다.
const CHECK_INTERVAL = 3000;
const MAX_CHECKS = 60;

const EMPTY_POSTING = {
    title: '',
    jobCategory: '',
    careerLevel: '',
    employmentType: '',
    location: '',
    sourceUrl: '',
    closeAt: '',
    keywords: '',
    description: '',
};

// 공고 등록 화면의 선택지 (DB 컬럼은 자유 입력이라 목록에 없는 값도 저장된 그대로 보여 준다)
const CAREER_LEVELS = ['신입', '경력', '신입·경력', '무관'];
const EMPLOYMENT_TYPES = ['정규직', '계약직', '인턴', '파견직'];

// 게시할 때 꼭 채워야 하는 칸을 검사한다 (백엔드 PostingService.requirePublishable과 같은 조건)
const MIN_TITLE_LENGTH = 5;
const MIN_DESCRIPTION_LENGTH = 50;

function publishErrors(form, hasFile) {
    const bodyLength = form.description.replace(/\s/g, '').length;
    return [
        form.title.trim().length < MIN_TITLE_LENGTH && ['title', `제목을 ${MIN_TITLE_LENGTH}자 이상 입력해 주세요.`],
        !form.jobCategory.trim() && ['jobCategory', '직무를 입력해 주세요.'],
        !form.careerLevel && ['careerLevel', '경력을 선택해 주세요.'],
        !form.employmentType && ['employmentType', '고용 형태를 선택해 주세요.'],
        !form.location.trim() && ['location', '근무지를 입력해 주세요.'],
        // 본문을 비워 두면 첨부 원본에서 추출한다.
        (bodyLength > 0 || !hasFile) && bodyLength < MIN_DESCRIPTION_LENGTH
            && ['description', `본문을 공백 빼고 ${MIN_DESCRIPTION_LENGTH}자 이상 입력해 주세요.`],
    ].filter(Boolean).map(([field, reason]) => ({ field, reason }));
}

const splitKeywords = value => value.split(',').map(item => item.trim()).filter(Boolean);

const MAX_FILE = 10 * 1024 * 1024;

// 공고 원본과 사업자등록증에 올릴 수 있는 파일
const isAllowedFile = file => /\.(pdf|png|jpe?g)$/i.test(file.name) && file.size <= MAX_FILE;

// 점선 칸을 조금 벗어나 놓아도 브라우저가 파일을 열어 입력한 내용이 사라지지 않게, dropArea를 붙인 영역 전체에서 파일을 받는다.
function useFileDrop(onPick, disabled) {
    const [dragging, setDragging] = useState(false);
    const isFileDrag = event => event.dataTransfer.types.includes('Files');

    const dropArea = {
        onDragOver: event => {
            if (!isFileDrag(event)) return;
            event.preventDefault();
            if (!disabled) setDragging(true);
        },
        onDragLeave: event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        },
        onDrop: event => {
            if (!isFileDrag(event)) return;
            event.preventDefault();
            setDragging(false);
            if (!disabled) onPick(event.dataTransfer.files[0]);
        },
    };

    return [dragging, dropArea];
}

// 고른 파일을 보여 주고, 없으면 파일을 놓거나 고를 수 있는 점선 칸을 보여 준다.
function FileDropBox({ id, file, dragging, text, onPick, onRemove }) {
    return (
        <>
            {file ? (
                <div className={`pf-file${dragging ? ' over' : ''}`}>
                    <span className={`ext${/\.pdf$/i.test(file.name) ? '' : ' img'}`} aria-hidden="true">
                        {file.name.split('.').pop().toUpperCase()}
                    </span>
                    <div className="name">
                        <b>{file.name}</b>
                        <span className="small muted">{Math.max(1, Math.round(file.size / 1024))}KB</span>
                    </div>
                    <label htmlFor={id} className="btn pf-btn">파일 바꾸기</label>
                    <button type="button" className="btn pf-btn" style={{ color: 'var(--red)' }} onClick={onRemove}>
                        삭제
                    </button>
                </div>
            ) : (
                <label htmlFor={id} className={`pf-drop${dragging ? ' over' : ''}`}>
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#0873b0" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 16V4" /><path d="M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                    </svg>
                    <b>{text}</b>
                    <span>또는 <u>파일 선택</u></span>
                </label>
            )}
            <input
                id={id}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={event => {
                    const picked = event.target.files[0];
                    event.target.value = ''; // 지운 파일을 다시 골라도 선택되게 한다.
                    onPick(picked);
                }}
                style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
            />
        </>
    );
}

// 사업자등록번호를 숫자만 남겨 123-45-67890 모양으로 맞춘다.
const formatRegNo = value => {
    const digits = value.replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 5) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
};

// 국세청 확인 결과별 안내
const VERIFY_RESULT = {
    VALID: {
        color: 'var(--green)',
        text: '국세청 확인이 끝났어요. 가입하면 바로 승인돼요.',
    },
    INVALID: {
        color: 'var(--red)',
        // 아래 문구 자리는 2줄이므로 2줄 안에 들어가게 쓴다
        text: '국세청 기록과 달라요. 번호 · 대표자명 · 개업일자를 등록증과 비교해 주세요. 개업한 지 1~2일 안이면 잠시 뒤 다시 확인해 주세요.',
    },
    UNAVAILABLE: {
        color: 'var(--ink-2)',
        text: '지금은 국세청 확인을 할 수 없어요. 가입은 되고, 관리자가 등록증을 확인한 뒤 승인해요.',
    },
};

// 국세청 확인에 쓰는 칸 — 값이 바뀌면 확인을 다시 받아야 한다
const VERIFY_KEYS = ['businessRegNo', 'representativeName', 'openDate'];

// 등록증에서 읽어 채우는 칸
const OCR_KEYS = ['companyName', ...VERIFY_KEYS];

// 등록증 읽기 상태별 안내
const OCR_MESSAGE = {
    reading: { color: 'var(--ink-2)', text: '등록증을 읽는 중이에요…' },
    filled: { color: 'var(--green)', text: '등록증에서 읽은 값을 채웠어요. 등록증과 같은지 꼭 확인해 주세요.' },
    empty: { color: 'var(--ink-2)', text: '등록증을 읽지 못했어요. 아래 칸을 직접 입력해 주세요.' },
    invalid: { color: 'var(--red)', text: 'PDF, PNG, JPG 파일을 10MB 이하로 첨부해 주세요.' },
};

// 사업자등록증 정보를 국세청에서 확인한 뒤 기업 가입을 신청한다.
export function CompanySignup() {
    const nav = useNavigate();
    const [form, setForm] = useState({
        companyName: '',
        businessRegNo: '',
        representativeName: '',
        openDate: '',
        industry: '',
        name: '',
        email: '',
        password: '',
    });
    const [file, setFile] = useState(null);
    const [error, setError] = useState(null);
    const [sending, setSending] = useState(false);
    const [done, setDone] = useState(null);
    const [agreed, setAgreed] = useState(false);
    // 국세청 확인: null(아직) · 'checking' · VALID · INVALID · UNAVAILABLE
    const [verify, setVerify] = useState(null);
    // 등록증 읽기: null(아직) · 'reading' · 'filled' · 'empty' · 'invalid'(올릴 수 없는 파일)
    const [ocr, setOcr] = useState(null);
    // 읽는 중에 파일을 바꾸면 앞 파일의 결과는 버린다
    const ocrRequest = useRef(0);

    const set = key => event => {
        const value = key === 'businessRegNo' ? formatRegNo(event.target.value) : event.target.value;
        setForm({ ...form, [key]: value });
        if (VERIFY_KEYS.includes(key)) setVerify(null);
    };

    // 파일을 고르면 AI가 등록증을 읽어 빈칸을 채운다. 못 읽은 칸은 그대로 둔다
    async function pickFile(selected) {
        if (!selected) return;
        // 올릴 수 없는 파일이면 안내만 하고, 먼저 고른 파일은 그대로 둔다.
        if (!isAllowedFile(selected)) {
            setOcr('invalid');
            return;
        }

        setFile(selected);
        const requestNo = ++ocrRequest.current;
        setOcr('reading');
        let read = {};
        try {
            read = await readRegCert(selected);
        } catch {
            // 읽기 실패는 직접 입력하면 되므로 오류로 보여 주지 않는다
        }
        if (requestNo !== ocrRequest.current) return;

        const values = Object.fromEntries(OCR_KEYS.filter(key => read?.[key]).map(key => [key, read[key]]));
        if (Object.keys(values).length === 0) {
            setOcr('empty');
            return;
        }
        setForm(prev => ({ ...prev, ...values }));
        if (VERIFY_KEYS.some(key => key in values)) setVerify(null);
        setOcr('filled');
    }

    function removeFile() {
        ocrRequest.current += 1; // 읽는 중이던 결과는 버린다
        setFile(null);
        setOcr(null);
    }

    const [dragging, dropArea] = useFileDrop(pickFile, sending || done !== null);

    const canVerify = VERIFY_KEYS.every(key => form[key].trim()) && verify !== 'checking';
    const canSubmit = verify === 'VALID' || verify === 'UNAVAILABLE';

    async function checkBusiness() {
        setError(null);
        setVerify('checking');
        try {
            const { result } = await verifyBusiness({
                businessRegNo: form.businessRegNo,
                representativeName: form.representativeName.trim(),
                openDate: form.openDate,
            });
            setVerify(result);
        } catch (err) {
            setVerify(null);
            setError(err);
        }
    }

    async function submit(event) {
        event.preventDefault();
        setError(null);

        setSending(true);
        try {
            setDone(await signUpCompany({ ...form, regCertFile: file }));
        } catch (err) {
            // 확인 뒤에 국세청 결과가 바뀐 경우 — 다시 확인하게 한다
            if (err.code === 'BUSINESS_NOT_VERIFIED') setVerify('INVALID');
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
            {fieldError(key) && <p className="field-error" title={fieldError(key)}>{fieldError(key)}</p>}
        </div>
    );

    const approved = done?.approvalStatus === 'APPROVED';

    return (
        <div className="role-page" {...dropArea}>
            <div className="card" style={{ width: 560, padding: 36 }}>
                <Logo tag="기업" />
                <h2 style={{ margin: '18px 0 4px' }}>기업 회원가입 · 인증 요청</h2>
                <p className="small muted">
                    사업자등록증 정보를 국세청에서 확인하면 바로 공고를 게시할 수 있어요.
                </p>

                {done ? (
                    <div style={{ marginTop: 18 }}>
                        <div className="info">
                            <span className="i">✓</span>
                            <div>
                                <b>{approved ? '가입과 승인이 끝났어요' : '가입 신청이 완료됐어요'}</b>
                                {done.companyName} · {done.name}님,{' '}
                                {approved
                                    ? '로그인하면 바로 기업 기능을 쓸 수 있어요.'
                                    : '관리자 승인 후 기업 기능을 쓸 수 있어요.'}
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
                        <div style={{ position: 'relative', marginBottom: 18 }}>
                            <div className="small muted" style={{ marginBottom: 6 }}>
                                <b>사업자등록증</b> (PDF · JPG · PNG, 10MB)
                            </div>
                            <FileDropBox
                                id="reg-cert"
                                file={file}
                                dragging={dragging}
                                text="사업자등록증을 여기에 끌어다 놓으세요"
                                onPick={pickFile}
                                onRemove={removeFile}
                            />
                            {/* 안내가 1줄 · 2줄로 바뀌어도 아래 칸이 움직이지 않게 2줄 자리를 잡아 둔다 */}
                            <MessageSlot lines={2} style={{ marginTop: 6 }}>
                                <p role="status" style={{ color: OCR_MESSAGE[ocr]?.color ?? 'var(--ink-3)' }}>
                                    {OCR_MESSAGE[ocr]?.text ?? '등록증을 올리면 회사명 · 사업자등록번호 · 대표자명 · 개업일자를 자동으로 채워요.'}
                                </p>
                            </MessageSlot>
                            {fieldError('regCertFile') && (
                                <p className="field-error" title={fieldError('regCertFile')}>{fieldError('regCertFile')}</p>
                            )}
                        </div>

                        <div className="grid-2">
                            {field('companyName', '회사명')}
                            {field('businessRegNo', '사업자등록번호', {
                                placeholder: '123-45-67890',
                                inputMode: 'numeric',
                            })}
                        </div>

                        <div className="grid-2">
                            {field('representativeName', '대표자명', { placeholder: '등록증에 적힌 이름' })}
                            {field('openDate', '개업일자', { type: 'date' })}
                        </div>

                        <div className="field">
                            <button
                                type="button"
                                className="btn block"
                                disabled={!canVerify}
                                onClick={checkBusiness}
                                // 확인이 끝나면 초록색으로 눈에 띄게
                                style={verify === 'VALID'
                                    ? { background: 'var(--green)', borderColor: 'var(--green)', color: '#fff' }
                                    : undefined}
                            >
                                {verify === 'checking'
                                    ? '국세청에 확인하는 중…'
                                    : verify === 'VALID'
                                        ? '✓ 국세청 확인 완료'
                                        : '사업자 확인'}
                            </button>
                            {/* 확인 중에도 결과 자리를 비워 두어 카드 높이가 바뀌지 않게 한다 (가장 긴 결과 2줄) */}
                            <MessageSlot lines={2} style={{ marginTop: 6 }}>
                                {VERIFY_RESULT[verify] && (
                                    <p role="status" style={{ color: VERIFY_RESULT[verify].color }}>
                                        {VERIFY_RESULT[verify].text}
                                    </p>
                                )}
                            </MessageSlot>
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

                        <MessageSlot lines={2} style={{ marginBottom: 8 }}>
                            {error && <p role="alert" style={{ color: 'var(--red)' }}>{error.message}</p>}
                        </MessageSlot>
                        <PolicyAgreement onChange={setAgreed} />
                        <button className="btn primary block" disabled={sending || !canSubmit || !agreed}>
                            {sending ? '보내는 중…' : !canSubmit ? '사업자 확인 후 가입할 수 있어요' : agreed ? '인증 요청' : '필수 항목에 모두 동의해 주세요'}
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
    // 삭제 실패는 화면 아래에 잠깐 띄운다 (목록 위에 문구가 끼어들어 표가 밀리지 않게)
    const [toast, showToast] = useToast();
    const [deletingId, setDeletingId] = useState(null);
    const [closingId, setClosingId] = useState(null);
    const [filter, setFilter] = useState('ALL');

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

    const pendingIds = (postings ?? [])
        .filter(posting => posting.analysisStatus === 'PENDING')
        .map(posting => posting.id)
        .join(',');

    // 분석이 끝나면 새로고침하지 않아도 상태가 바뀌게 한다.
    useEffect(() => {
        // 삭제 중에는 멈춰서, 먼저 보낸 조회 결과가 최신 목록을 덮어쓰지 않게 한다.
        if (deletingId !== null || !pendingIds) return;

        let active = true;
        let checks = 0;
        let timer = setTimeout(check, CHECK_INTERVAL);

        async function check() {
            try {
                const items = await getCompanyPostings();
                if (!active) return;
                setPostings(items ?? []);
            } catch {
                // 잠깐 연결이 끊겨도 화면은 그대로 두고 다음 차례에 다시 확인한다.
            }

            checks += 1;
            if (active && checks < MAX_CHECKS) timer = setTimeout(check, CHECK_INTERVAL);
        }

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [deletingId, pendingIds]);

    const inTab = status => (postings ?? []).filter(posting => status === 'ALL' || shownStatus(posting) === status);
    const visible = inTab(filter);
    // 비공개는 신고로 가려진 공고가 있을 때만 나오는 탭이다.
    const tabs = POSTING_TABS
        .map(([status, label]) => [status, label, inTab(status).length])
        .filter(([status, , count]) => status !== 'HIDDEN' || count > 0);

    async function closeOwnPosting(posting) {
        if (closingId !== null || deletingId !== null) return;
        if (!window.confirm(`‘${posting.title}’ 공고를 마감할까요?\n구직자 목록과 추천에서 빠지고 더 이상 지원을 받지 않아요. 지원자 기록은 그대로 남아요.\n마감한 공고는 다시 열거나 수정할 수 없어요.`)) return;

        setClosingId(posting.id);

        try {
            await closePosting(posting.id);
            setPostings(items => items.map(item => item.id === posting.id ? { ...item, status: 'CLOSED' } : item));
            showToast('공고를 마감했어요.');
        } catch (error) {
            showToast(error.message || '공고를 마감하지 못했어요.');
        } finally {
            setClosingId(null);
        }
    }

    async function removePosting(posting) {
        if (deletingId !== null) return;
        // 지원 기록은 지원자와 기업 모두에게 필요해서, 지원자가 있는 공고는 서버도 삭제를 막는다.
        if (posting.applicantCount > 0) {
            showToast('지원자가 있는 공고는 삭제할 수 없어요. 마감해 주세요.');
            return;
        }
        if (!window.confirm(`‘${posting.title}’ 공고를 삭제할까요?\n요건과 이 공고로 계산한 매칭 결과도 함께 지워져요.`)) return;

        setDeletingId(posting.id);

        try {
            await deletePosting(posting.id);
            setPostings(items => items.filter(item => item.id !== posting.id));
        } catch (error) {
            showToast(error.message || '공고를 삭제하지 못했어요.');
        } finally {
            setDeletingId(null);
        }
    }

    return (
        <div className="pf-mid">
            <div className="pf-head">
                <div>
                    <h1 className="pf-h1">채용 홈</h1>
                    <p className="small muted" style={{ margin: '6px 0 0' }}>우리 기업의 게시 공고와 임시 저장 공고를 관리해요.</p>
                </div>
                <Link to="/c/postings/new" className="btn primary pf-strong pf-btn">공고 등록</Link>
            </div>

            {state?.notice && <p className="info" role="status" style={{ marginBottom: 16 }}>{state.notice}</p>}
            {toast}

            <section className="pf-card" aria-labelledby="company-postings-title">
                <div className="row" style={{ flexWrap: 'wrap', marginBottom: 16 }}>
                    <h2 id="company-postings-title">우리 공고</h2>
                    <span className="spacer" />
                    {postings?.length > 0 && (
                        <div className="pf-filter pf-chips" role="group" aria-label="상태로 거르기">
                            {tabs.map(([status, label, count]) => (
                                <button
                                    key={status}
                                    type="button"
                                    className="btn"
                                    aria-pressed={filter === status}
                                    onClick={() => setFilter(status)}
                                >
                                    {label} {count}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {loadError ? (
                    <div className="empty" role="alert">{loadError}</div>
                ) : postings === null ? (
                    <div className="empty" role="status">우리 공고를 불러오는 중이에요.</div>
                ) : postings.length === 0 ? (
                    <div className="empty">등록한 공고가 없어요.</div>
                ) : visible.length === 0 ? (
                    <div className="empty">해당하는 공고가 없어요.</div>
                ) : (
                    <div className="cp-posts">
                        {visible.map(posting => (
                            <CompanyPostingRow
                                key={posting.id}
                                posting={posting}
                                deleting={deletingId === posting.id}
                                closing={closingId === posting.id}
                                disabled={deletingId !== null || closingId !== null}
                                onDelete={() => removePosting(posting)}
                                onClose={() => closeOwnPosting(posting)}
                            />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

// 더보기(⋯) 메뉴 — 바깥을 누르거나 Esc를 누르면 닫힌다.
function MoreMenu({ label, disabled, children }) {
    const [open, setOpen] = useState(false);
    const box = useRef(null);

    useEffect(() => {
        if (!open) return;

        const closeOutside = event => {
            if (!box.current?.contains(event.target)) setOpen(false);
        };
        const closeOnEsc = event => {
            if (event.key === 'Escape') setOpen(false);
        };

        document.addEventListener('mousedown', closeOutside);
        document.addEventListener('keydown', closeOnEsc);
        return () => {
            document.removeEventListener('mousedown', closeOutside);
            document.removeEventListener('keydown', closeOnEsc);
        };
    }, [open]);

    return (
        <div className="cp-more" ref={box}>
            <button
                type="button"
                className="btn pf-btn cp-more-btn"
                aria-label={label}
                aria-haspopup="menu"
                aria-expanded={open}
                disabled={disabled}
                onClick={() => setOpen(value => !value)}
            >
                ⋯
            </button>
            {/* 메뉴 항목을 누르면 메뉴를 닫는다. */}
            {open && <div className="cp-menu" role="menu" onClick={() => setOpen(false)}>{children}</div>}
        </div>
    );
}

function CompanyPostingRow({ posting, deleting, closing, disabled, onDelete, onClose }) {
    const status = shownStatus(posting);
    const draft = status === 'DRAFT';
    const [label, badge] = POSTING_STATUS[status] ?? [status, 'b-gray'];
    const analysis = ANALYSIS_STATUS[posting.analysisStatus];
    const conditions = [
        posting.jobCategory, posting.careerLevel, posting.employmentType, posting.location,
    ].filter(Boolean).join(' · ');
    const editPath = `/c/postings/new?postingId=${posting.id}`;
    // 직접 마감한 공고는 서버가 수정을 막는다. 마감일이 지난 공고는 마감일을 고쳐 다시 열 수 있다.
    const canEdit = !draft && posting.status !== 'CLOSED';

    return (
        <article className="cp-post">
            <div className="cp-post-info">
                <div className="cp-post-badges">
                    <span className={`badge ${badge}`}>{label}</span>
                    {analysis && <span className={`badge ${analysis[1]}`}>{analysis[0]}</span>}
                </div>
                <Link to={editPath} className="cp-post-title">{posting.title || '-'}</Link>
                <div className="small muted">{conditions || '-'}</div>
                <div className="small muted">{draft ? '아직 게시하지 않은 공고예요.' : deadlineText(posting.closeAt)}</div>
                {posting.analysisStatus === 'FAILED' && (
                    <div className="small" style={{ color: 'var(--red)' }}>
                        요건을 찾지 못해 매칭률을 계산할 수 없어요. 본문이나 첨부 파일을 바꿔 저장하면 다시 분석해요.
                    </div>
                )}
            </div>

            {/* 지원자 수를 숫자로 크게 보여 준다. 임시 저장 공고는 지원을 받지 않아 '-'로 둔다. */}
            <div className="cp-post-count">
                <b>{draft ? '-' : posting.applicantCount ?? '-'}</b>
                <small>지원자</small>
                {!draft && posting.newApplicantCount > 0 && <span className="badge b-blue">새 지원 {posting.newApplicantCount}</span>}
            </div>

            <div className="cp-post-acts">
                {/* 메뉴는 누르면 닫히므로 처리 중인 작업은 버튼 옆에 따로 보여 준다. */}
                {(deleting || closing) && <span className="small muted" role="status">{deleting ? '삭제 중…' : '마감 중…'}</span>}
                {draft ? (
                    <Link to={editPath} className="btn primary pf-strong pf-btn">이어서 작성</Link>
                ) : (
                    <Link to={`/c/applicants?postingId=${posting.id}`} className="btn primary pf-strong pf-btn">지원자 보기</Link>
                )}
                <MoreMenu label={`${posting.title} 더보기`} disabled={disabled}>
                    {canEdit && <Link to={editPath} role="menuitem">수정</Link>}
                    {status === 'OPEN' && (
                        <button type="button" role="menuitem" onClick={onClose}>마감하기</button>
                    )}
                    <button type="button" role="menuitem" className="danger" onClick={onDelete}>삭제</button>
                </MoreMenu>
            </div>
        </article>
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
    const [keywordDraft, setKeywordDraft] = useState('');
    const [extracting, setExtracting] = useState(false);
    const [extractNote, setExtractNote] = useState('');
    const extractSeq = useRef(0);
    // 새 공고는 파일을 읽은 뒤(또는 직접 작성을 고르면) 공고 정보 칸을 보여 준다.
    const [showInfo, setShowInfo] = useState(editing);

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
                    employmentType: posting.employmentType ?? '',
                    location: posting.location ?? '',
                    sourceUrl: posting.sourceUrl ?? '',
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
        // 고치기 시작한 칸의 오류 문구는 지운다.
        setSaveError(current => {
            if (!current?.details?.length) return current;
            const details = current.details.filter(item => item.field !== name);
            return details.length ? { ...current, details } : null;
        });
    }

    // 올릴 수 없는 파일이면 안내만 하고, 먼저 고른 파일은 그대로 둔다.
    function pickAttachment(file) {
        if (!file) return;
        if (!isAllowedFile(file)) {
            setSaveError({ message: 'PDF, PNG, JPG 파일을 10MB 이하로 첨부해 주세요.' });
            return;
        }

        setAttachment(file);
        setSaveError(null);
        extractFromFile(file);
    }

    // 첨부한 공고 파일을 읽어 칸을 채운다. 저장은 사용자가 확인한 뒤 따로 한다.
    async function extractFromFile(file) {
        const seq = ++extractSeq.current;
        setExtracting(true);
        setExtractNote('');

        try {
            const result = await extractPosting(file);
            if (seq !== extractSeq.current) return;

            const filled = Object.keys(EMPTY_POSTING).filter(key => result?.[key]);
            setForm(current => {
                const next = { ...current };
                filled.forEach(key => { next[key] = result[key]; });
                return next;
            });
            setExtractNote(filled.length
                ? `파일에서 ${filled.length}개 칸을 채웠어요. 내용을 확인하고 고친 뒤 저장해 주세요.`
                : '파일에서 읽은 값이 없어요. 칸을 직접 입력해 주세요.');
        } catch {
            if (seq !== extractSeq.current) return;
            setExtractNote('파일을 읽지 못했어요. 칸을 직접 입력해 주세요. 본문을 비워 두면 게시 후 원본에서 추출해요.');
        } finally {
            if (seq === extractSeq.current) {
                setExtracting(false);
                setShowInfo(true);
            }
        }
    }

    // 첨부를 지우면 진행 중인 추출 결과는 버린다.
    function removeAttachment() {
        extractSeq.current += 1;
        setExtracting(false);
        setExtractNote('');
        setAttachment(null);
    }

    const [dragging, dropArea] = useFileDrop(pickAttachment, saving || extracting);

    async function submitPosting(event) {
        event.preventDefault();
        if (loading || saving || extracting || loadError || !validId) return;

        const title = form.title.trim();
        const description = form.description.trim();
        // 게시 버튼을 누르면 OPEN을 보내고, 일반 저장은 현재 상태를 사용한다.
        const publishing = event.nativeEvent.submitter?.value === 'OPEN';
        const status = publishing ? 'OPEN' : currentStatus;

        if (status === 'OPEN') {
            const details = publishErrors(form, Boolean(attachment || original));
            if (details.length > 0) {
                setSaveError({ message: '게시하려면 표시된 칸을 채워 주세요.', details });
                document.getElementById(`posting-${details[0].field}`)?.focus();
                return;
            }
        }

        if (!title || (!description && !attachment && !original)) {
            setSaveError({ message: '공고 제목을 입력하고, 본문을 작성하거나 파일을 첨부해 주세요.' });
            return;
        }

        const payload = {
            title,
            jobCategory: form.jobCategory.trim() || null,
            careerLevel: form.careerLevel.trim() || null,
            employmentType: form.employmentType.trim() || null,
            location: form.location.trim() || null,
            sourceUrl: form.sourceUrl.trim() || null,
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
        <div className="pf-field">
            <label htmlFor={`posting-${name}`}>{label}</label>
            <input
                id={`posting-${name}`}
                className="input"
                name={name}
                value={form[name]}
                onChange={changeField}
                {...props}
            />
            {fieldError(name) && <p className="err" title={fieldError(name)}>{fieldError(name)}</p>}
        </div>
    );
    const select = (name, label, choices) => (
        <div className="pf-field">
            <label htmlFor={`posting-${name}`}>{label}</label>
            <select id={`posting-${name}`} className="input" name={name} value={form[name]} onChange={changeField}>
                <option value="">선택 안 함</option>
                {[...new Set([...choices, form[name]].filter(Boolean))].map(choice => (
                    <option key={choice} value={choice}>{choice}</option>
                ))}
            </select>
            {fieldError(name) && <p className="err" title={fieldError(name)}>{fieldError(name)}</p>}
        </div>
    );

    const keywords = splitKeywords(form.keywords);

    function setKeywords(items) {
        setForm(current => ({ ...current, keywords: items.join(', ') }));
    }

    function addKeyword() {
        const value = keywordDraft.replaceAll(',', ' ').trim();
        if (value && !keywords.includes(value)) setKeywords([...keywords, value]);
        setKeywordDraft('');
    }

    function keywordKey(event) {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault();
            addKeyword();
        } else if (event.key === 'Backspace' && !keywordDraft && keywords.length) {
            setKeywords(keywords.slice(0, -1));
        }
    }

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

    const closeLabel = form.closeAt ? `${form.closeAt.slice(5, 16).replace('-', '.').replace('T', ' ')} 마감` : '';
    const previewMeta = [form.jobCategory, form.location, form.careerLevel, form.employmentType, closeLabel]
        .map(item => item?.trim()).filter(Boolean).join(' · ');

    return (
        <form
            onSubmit={submitPosting}
            className="pf-mid"
            {...dropArea}
        >
            <div className="pf-head">
                <div>
                    <Link to="/c" className="pf-link">← 공고 목록</Link>
                    <h1 className="pf-h1" style={{ marginTop: 4 }}>
                        {editing ? '공고 수정' : '공고 등록'}
                        {editing && (
                            <span className={`badge ${POSTING_STATUS[currentStatus]?.[1] ?? 'b-gray'}`} style={{ marginLeft: 10, verticalAlign: 'middle' }}>
                                {POSTING_STATUS[currentStatus]?.[0]}
                            </span>
                        )}
                    </h1>
                </div>
                {showInfo && (
                    <div className="actions">
                        {/* 게시할 때는 브라우저 안내 대신 칸 아래의 안내를 쓴다 */}
                        <button
                            type="submit"
                            className="btn pf-btn"
                            disabled={saving || extracting}
                            formNoValidate={currentStatus === 'OPEN'}
                        >
                            {editing ? '수정 저장' : '임시 저장'}
                        </button>
                        {currentStatus === 'DRAFT' && (
                            <button
                                type="submit"
                                value="OPEN"
                                className="btn primary pf-strong pf-btn"
                                disabled={saving || extracting}
                                formNoValidate
                            >
                                게시하기
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* 저장 오류 자리를 미리 잡아 두어 오류가 나도 아래 편집 칸이 밀리지 않게 한다 */}
            <MessageSlot style={{ margin: '8px 0' }}>
                {saveError && (
                    <p role="alert" style={{ color: 'var(--red)' }}>
                        {saveError.message || '공고를 저장하지 못했어요.'}
                    </p>
                )}
            </MessageSlot>

            <fieldset disabled={saving || extracting} className="pf-editor" style={{ border: 0, margin: 0, padding: 0 }}>
                <div className="main-col">
                    <section className="pf-card pf-stack" aria-labelledby="posting-file-title">
                        <div className="row" style={{ flexWrap: 'wrap' }}>
                            <h2 id="posting-file-title">공고 원본</h2>
                            <span className="spacer" />
                            <span className="small muted">PDF·PNG·JPG · 최대 10MB</span>
                        </div>

                        <FileDropBox
                            id="posting-attachment"
                            file={attachment}
                            dragging={dragging}
                            text={original ? '바꿀 원본을 여기에 끌어다 놓으세요' : '공고 원본을 여기에 끌어다 놓으세요'}
                            onPick={pickAttachment}
                            onRemove={removeAttachment}
                        />

                        {extracting && <p role="status" className="small muted">공고 파일을 읽어 칸을 채우는 중이에요…</p>}
                        {!extracting && extractNote && <p role="status" className="small muted">{extractNote}</p>}

                        {!showInfo && !extracting && (
                            <div className="row" style={{ flexWrap: 'wrap' }}>
                                <span className="small muted">파일을 넣으면 공고 정보를 자동으로 채워 드려요.</span>
                                <span className="spacer" />
                                <button type="button" className="pf-link" onClick={() => setShowInfo(true)}>
                                    파일 없이 직접 작성하기
                                </button>
                            </div>
                        )}

                        {original && !attachment && (
                            <details>
                                <summary>현재 공고 원본 · {original.fileName}</summary>
                                <PostingOriginalFile postingId={id} fileName={original.fileName} company />
                            </details>
                        )}
                    </section>

                    {showInfo && <section className="pf-card pf-stack" aria-labelledby="posting-info-title">
                        <div className="row" style={{ flexWrap: 'wrap' }}>
                            <h2 id="posting-info-title">공고 정보</h2>
                            <span className="spacer" />
                            <span className="small muted">* 게시할 때 꼭 필요해요</span>
                        </div>

                        {field('title', '공고 제목 *', { required: true, maxLength: 200 })}

                        <div className="pf-fields">
                            {field('jobCategory', '직무 *', { maxLength: 50 })}
                            {select('careerLevel', '경력 *', CAREER_LEVELS)}
                            {select('employmentType', '고용 형태 *', EMPLOYMENT_TYPES)}
                            {field('location', '근무지 *', { maxLength: 100, placeholder: '예: 서울 성수' })}
                            {field('closeAt', '마감 일시', { type: 'datetime-local', step: 1 })}
                        </div>

                        <div className="pf-field">
                            <div className="row" style={{ justifyContent: 'space-between' }}>
                                <label htmlFor="posting-sourceUrl">접수 링크</label>
                                <span className="hint">선택</span>
                            </div>
                            <input
                                id="posting-sourceUrl"
                                className="input"
                                name="sourceUrl"
                                type="url"
                                placeholder="https://"
                                maxLength={500}
                                value={form.sourceUrl}
                                onChange={changeField}
                            />
                            {fieldError('sourceUrl') && <p className="err" title={fieldError('sourceUrl')}>{fieldError('sourceUrl')}</p>}
                        </div>

                        <div className="pf-field">
                            <label htmlFor="posting-keywords">키워드</label>
                            <div className="pf-kw">
                                {keywords.map(keyword => (
                                    <span key={keyword}>
                                        {keyword}
                                        <button
                                            type="button"
                                            aria-label={`${keyword} 지우기`}
                                            onClick={() => setKeywords(keywords.filter(item => item !== keyword))}
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                                <input
                                    id="posting-keywords"
                                    placeholder="입력 후 Enter"
                                    value={keywordDraft}
                                    onChange={event => setKeywordDraft(event.target.value)}
                                    onKeyDown={keywordKey}
                                    onBlur={addKeyword}
                                    maxLength={100}
                                />
                            </div>
                            <span className="hint">최대 500자</span>
                            {fieldError('keywords') && <p className="err" title={fieldError('keywords')}>{fieldError('keywords')}</p>}
                        </div>

                        <div className="pf-field">
                            <label htmlFor="posting-description">본문 *</label>
                            <textarea
                                id="posting-description"
                                name="description"
                                className="input"
                                rows={8}
                                style={{ resize: 'vertical', lineHeight: 1.7 }}
                                value={form.description}
                                onChange={changeField}
                                required={!attachment && !original}
                            />
                            {fieldError('description') && <p className="err" title={fieldError('description')}>{fieldError('description')}</p>}
                        </div>
                    </section>}
                </div>

                {showInfo && <aside>
                    <section className="pf-card" aria-labelledby="posting-preview-title">
                        <h2 id="posting-preview-title" style={{ fontSize: 15 }}>미리보기</h2>
                        <div className="pf-preview">
                            <small>{loginCompanyName('기업')}</small>
                            <b>{form.title.trim() || '공고 제목'}</b>
                            {previewMeta && <small>{previewMeta}</small>}
                            {keywords.length > 0 && (
                                <div className="pf-chips" style={{ marginTop: 4, gap: 6 }}>
                                    {keywords.map(keyword => (
                                        <span key={keyword} className="badge b-gray">{keyword}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>
                </aside>}
            </fieldset>
        </form>
    );
}

// 자사 공고별 지원자 목록을 매칭률 또는 최근 제출 순으로 표시한다.
export function Applicants() {
    // 고른 공고를 주소에 남겨, 채용 홈에서 바로 열거나 지원서를 보고 돌아와도 유지되게 한다.
    const [params, setParams] = useSearchParams();
    const postingId1 = params.get('postingId') ?? '';
    const [postings, setPostings] = useState(null);
    const [apps, setApps] = useState(null);
    const [error, setError] = useState('');
    const [sort, setSort] = useState('rate');

    // 자사 공고 목록 조회
    useEffect(() => {
        let active = true;

        getCompanyPostings()
            .then(items => {
                if (active) setPostings(items);
            })
            .catch(err => {
                if (active) setError(err.message);
            });

        return () => { active = false; };
    }, []);

    // 선택한 공고의 지원자 목록 조회
    useEffect(() => {
        if (!postingId1) return;

        let active = true;

        getPostingApplications(postingId1)
            .then(items => {
                if (active) setApps(items);
            })
            .catch(err => {
                if (active) setError(err.message);
            });

        return () => { active = false; };
    }, [postingId1]);

    // 매칭률 또는 최근 제출 순으로 정렬
    const list = [...(apps ?? [])].sort((a, b) =>
        sort === 'rate'
            ? (b.matchRate ?? -1) - (a.matchRate ?? -1)
            : (b.submittedAt ?? '').localeCompare(a.submittedAt ?? '')
    );

    return (
        <div className="pf-mid">
            <div className="pf-head">
                <div>
                    <h1 className="pf-h1">지원자 목록</h1>
                    <p className="small muted" style={{ margin: '6px 0 0' }}>제출 당시 매칭률과 누락된 요건을 한눈에 봐요.</p>
                </div>
            </div>

            <section className="pf-card" aria-label="지원자">
                <div className="cp-toolbar">
                    <select
                        className="input"
                        aria-label="공고 선택"
                        value={postingId1}
                        onChange={e => {
                            setParams(e.target.value ? { postingId: e.target.value } : {}, { replace: true });
                            setApps(null);
                            setError('');
                        }}
                    >
                        <option value="">공고를 선택해 주세요.</option>
                        {postings?.map(posting => (
                            <option key={posting.id} value={posting.id}>
                                {posting.title}
                            </option>
                        ))}
                    </select>
                    <span className="spacer" />
                    <div className="pf-filter pf-chips" role="group" aria-label="정렬">
                        <button type="button" className="btn" aria-pressed={sort === 'rate'} onClick={() => setSort('rate')}>
                            매칭률 높은 순
                        </button>
                        <button type="button" className="btn" aria-pressed={sort === 'date'} onClick={() => setSort('date')}>
                            최근 지원 순
                        </button>
                    </div>
                </div>

                {error ? (
                    <div className="empty" role="alert">{error}</div>
                ) : !postings || (postingId1 && !apps) ? (
                    <div className="empty">불러오는 중이에요.</div>
                ) : postings.length === 0 ? (
                    <div className="empty">등록한 공고가 없어요.</div>
                ) : !postingId1 ? (
                    <div className="empty">공고를 선택해 주세요.</div>
                ) : apps.length === 0 ? (
                    <div className="empty">이 공고에 지원한 지원자가 없어요.</div>
                ) : (
                    <div className="cp-apps">
                        <div className="cp-app cp-app-head" aria-hidden="true">
                            <span>지원자</span>
                            <span>매칭률</span>
                            <span>충족</span>
                            <span>누락 요건</span>
                            <span>상태</span>
                            <span />
                        </div>
                        {list.map(app => {
                            const [statusLabel, statusBadge] = STATUS[app.status] ?? [app.status || '-', 'b-gray'];

                            return (
                                <Link key={app.applicationId} to={`/c/applications/${app.applicationId}`} className="cp-app">
                                    <span className="cp-app-who">
                                        <b>{app.applicantName || '-'}</b>
                                        <small>{formatDateTime(app.submittedAt)} 제출</small>
                                    </span>
                                    <span className="cp-app-rate">
                                        <b className={`rate ${rateClass(app.matchRate)}`}>
                                            {app.matchRate != null ? `${Math.round(app.matchRate)}%` : '-'}
                                        </b>
                                        <span className="cp-meter"><span style={{ width: `${app.matchRate ?? 0}%`, background: rateColor(app.matchRate) }} /></span>
                                    </span>
                                    <span>
                                        {app.matched != null && app.evaluated != null
                                            ? `${app.matched} / ${app.evaluated}`
                                            : '-'}
                                    </span>
                                    <span className="cp-app-miss">
                                        {app.notFound?.length
                                            ? app.notFound.map((name, index) => (
                                                <span key={index} className="badge b-red">{name}</span>
                                            ))
                                            : <span className="muted">-</span>}
                                    </span>
                                    <span><span className={`badge ${statusBadge}`}>{statusLabel}</span></span>
                                    <span className="cp-app-go" aria-hidden="true">›</span>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

// 날짜·시간 문자열을 'YYYY-MM-DD HH:mm'으로 보여 주고, 없으면 '-'로 둔다.
const formatDateTime = value => (value ? value.replace('T', ' ').slice(0, 16) : '-');

// 제출 당시 분석 결과와 요건별 근거 조회 및 검토 상태 변경
export function Submission() {
    const { applicationId } = useParams();
    const [app, setApp] = useState(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [toast, showToast] = useToast();

    // 선택한 지원서 상세 조회
    useEffect(() => {
        let active = true;

        setApp(null);
        setError('');

        getApplicationDetail(applicationId)
            .then(data => {
                if (active) setApp(data);
            })
            .catch(err => {
                if (active) setError(err.message);
            });

        return () => { active = false; };
    }, [applicationId]);

    // 지원서 검토 상태 변경
    async function changeStatus(event) {
        const status = event.target.value;
        setSaving(true);

        try {
            await setApplicationStatus(applicationId, status);

            setApp(current =>
                current?.applicationId === app.applicationId
                    ? { ...current, status }
                    : current
            );
        } catch (err) {
            showToast(err.message);
        } finally {
            setSaving(false);
        }
    }

    if (error) return <div className="empty" role="alert">{error}</div>;

    if (!app || String(app.applicationId) !== applicationId) {
        return <div className="empty">지원서를 불러오는 중이에요.</div>;
    }

    return (
        <>
            <div className="pf-head">
                <div>
                    <Link to={`/c/applicants?postingId=${app.postingId}`} className="pf-link">← 지원자 목록</Link>
                    <h1 className="pf-h1" style={{ marginTop: 4 }}>{app.applicantName || '-'} · 제출본</h1>
                    <p className="small muted" style={{ margin: '6px 0 0' }}>
                        {app.postingTitle || '-'} · {formatDateTime(app.submittedAt)} 제출
                    </p>
                </div>
            </div>

            {toast}

            <div className="cp-sub">
                <aside className="pf-stack">
                    <section className="pf-card" aria-labelledby="sub-rate-title">
                        <div className="row">
                            <h2 id="sub-rate-title">제출 당시 매칭률</h2>
                            <span className="spacer" />
                            <span className="badge b-blue">제출본 고정</span>
                        </div>

                        <div className="rate-box">
                            {app.matchRate != null ? <Rate value={app.matchRate} /> : <span className="rate big muted">-</span>}
                            <div className="small muted">
                                충족 {app.matched ?? '-'} ÷ 평가 요건 {app.evaluated ?? '-'}
                            </div>
                        </div>
                        <div className="small muted" style={{ textAlign: 'center' }}>분석 #{app.analysisId ?? '-'}</div>
                    </section>

                    {/* 검토 상태 변경 */}
                    <section className="pf-card" aria-labelledby="sub-status-title">
                        <h2 id="sub-status-title" style={{ marginBottom: 12 }}>검토 상태</h2>

                        <select
                            className="input"
                            aria-label="검토 상태"
                            value={app.status}
                            onChange={changeStatus}
                            disabled={saving}
                        >
                            {Object.entries(STATUS).map(([value, [label]]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </section>
                </aside>

                <section className="pf-card" aria-labelledby="sub-evidence-title">
                    <h2 id="sub-evidence-title" style={{ marginBottom: 8 }}>요건별 판정 및 근거</h2>

                    {app.requirementResults?.length ? (
                        <EvidenceList results={app.requirementResults} submitted />
                    ) : (
                        <div className="empty">요건별 분석 결과가 없어요.</div>
                    )}
                </section>
            </div>
        </>
    );
}
