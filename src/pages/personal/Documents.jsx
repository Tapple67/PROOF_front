import { useEffect, useRef, useState } from 'react';
import {
    addPdfVersion,
    createGithubDocument,
    createPdfDocument,
    getDocument,
    getDocuments,
} from '../../api/api';
import { getAccessToken, request } from '../../api/http';
import { MessageSlot, StableLabel, useToast } from '../../components/ui';

const types = {
    RESUME: '이력서',
    PORTFOLIO: '포트폴리오',
    GITHUB: 'GitHub',
};

const uploadTypes = [
    ['RESUME', '이력서 PDF'],
    ['PORTFOLIO', '포트폴리오 PDF'],
    ['GITHUB', 'GitHub 저장소'],
];

const statuses = {
    PENDING: ['추출 대기', 'b-yellow'],
    DONE: ['추출 완료', 'b-green'],
    FAILED: ['추출 실패', 'b-red'],
};

const MAX_FILE = 10 * 1024 * 1024;

// 추출 대기 중인 자료가 있으면 3초마다 확인하고, 3분 동안 변화가 없으면 멈춘다.
const CHECK_INTERVAL = 3000;
const MAX_CHECKS = 60;

const initialForm = { title: '', docType: 'RESUME', file: null, repoUrl: '' };

const formatSize = bytes => (bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)}MB`
    : `${Math.max(1, Math.round(bytes / 1024))}KB`);

const formatDate = value => (value ? value.slice(0, 10).replaceAll('-', '.') : '');

export default function Documents() {
    const [docs, setDocs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [detail, setDetail] = useState(null);
    // 기본은 새 자료 등록, 버전 추가 · 제목 수정은 같은 카드에서 처리한다.
    const [editor, setEditor] = useState({ mode: 'create' });
    const [form, setForm] = useState(initialForm);
    const [formError, setFormError] = useState('');
    const [actionError, setActionError] = useState('');
    const [busy, setBusy] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [filter, setFilter] = useState('ALL');
    const [toast, show] = useToast();
    const fileInput = useRef(null);

    const creating = editor.mode === 'create';
    const renaming = editor.mode === 'rename';
    const addingVersion = editor.mode === 'version';
    const isGithub = creating && form.docType === 'GITHUB';

    async function loadDocuments() {
        setLoading(true);
        setListError('');
        try {
            setDocs(await getDocuments());
        } catch (error) {
            setListError(error.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadDocuments();
    }, []);

    const pendingIds = docs
        .filter(doc => doc.latestVersion?.parseStatus === 'PENDING')
        .map(doc => doc.latestVersion.versionId)
        .join(',');
    const detailId = detail?.documentId;
    const detailPending = detail?.versions.some(version => version.parseStatus === 'PENDING') ?? false;

    // 추출이 끝나면 새로고침하지 않아도 상태가 바뀌게 한다.
    useEffect(() => {
        // 등록·수정·삭제 중에는 멈춰서, 먼저 보낸 조회 결과가 최신 목록을 덮어쓰지 않게 한다.
        if (busy || (!pendingIds && !detailPending)) return;

        const waiting = new Set(pendingIds.split(','));
        let active = true;
        let checks = 0;
        let timer = setTimeout(check, CHECK_INTERVAL);

        async function check() {
            try {
                const [items, versions] = await Promise.all([
                    getDocuments(),
                    detailPending ? getDocument(detailId) : null,
                ]);
                if (!active) return;

                setDocs(items);
                if (versions) setDetail(versions);

                const finished = items.filter(({ latestVersion }) =>
                    waiting.has(String(latestVersion?.versionId)) && latestVersion.parseStatus !== 'PENDING');
                const failed = finished.find(doc => doc.latestVersion.parseStatus === 'FAILED');
                if (failed) show(`‘${failed.title}’ 내용을 추출하지 못했어요.`);
                else if (finished.length > 0) show(`‘${finished[0].title}’ 내용 추출을 마쳤어요.`);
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
    }, [busy, pendingIds, detailId, detailPending, show]);

    function openEditor(mode, doc = null) {
        setEditor({ mode, documentId: doc?.documentId });
        setForm(doc
            ? { ...initialForm, title: doc.title, docType: doc.docType }
            : initialForm);
        setFormError('');
        setActionError('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function resetEditor() {
        setEditor({ mode: 'create' });
        setForm(initialForm);
        setFormError('');
        if (fileInput.current) fileInput.current.value = '';
    }

    function setField(name, value) {
        setForm(current => ({ ...current, [name]: value }));
    }

    function pickFile(file) {
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.pdf')) {
            setFormError('PDF 파일을 선택해 주세요.');
            return;
        }
        if (file.size > MAX_FILE) {
            setFormError('파일은 10MB 이하만 올릴 수 있어요.');
            return;
        }
        setFormError('');
        setField('file', file);
    }

    function dropFile(event) {
        event.preventDefault();
        setDragging(false);
        if (busy) return;
        pickFile(event.dataTransfer.files?.[0]);
    }

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        setFormError('');

        const title = form.title.trim();
        const repoUrl = form.repoUrl.trim();

        if ((creating || renaming) && !title) {
            setFormError('자료 제목을 입력해 주세요.');
            return;
        }
        if (isGithub && !repoUrl) {
            setFormError('공개 GitHub 저장소 링크를 입력해 주세요.');
            return;
        }
        if (!renaming && !isGithub && !form.file) {
            setFormError('PDF 파일을 선택해 주세요.');
            return;
        }

        setBusy(true);
        try {
            let result;
            let message;
            if (renaming) {
                result = await request(`/api/v1/documents/${editor.documentId}`, {
                    method: 'PATCH',
                    body: { title },
                });
                message = '제목을 수정했어요.';
            } else if (addingVersion) {
                result = await addPdfVersion(editor.documentId, form.file);
                message = '새 버전을 등록했어요.';
            } else if (isGithub) {
                result = await createGithubDocument({ title, repoUrl });
                message = 'GitHub 자료를 등록했어요.';
            } else {
                result = await createPdfDocument({ title, docType: form.docType, file: form.file });
                message = 'PDF 자료를 등록했어요.';
            }
            setDetail(current => current?.documentId === result.documentId ? result : current);
            resetEditor();
            show(message);
            await loadDocuments();
        } catch (error) {
            setFormError(error.message);
        } finally {
            setBusy(false);
        }
    }

    async function toggleVersions(documentId) {
        if (detail?.documentId === documentId) {
            setDetail(null);
            return;
        }
        setBusy(true);
        setActionError('');
        try {
            setDetail(await getDocument(documentId));
        } catch (error) {
            setActionError(error.message);
        } finally {
            setBusy(false);
        }
    }

    async function downloadOriginal(documentId, version) {
        setBusy(true);
        setActionError('');
        try {
            const blob = await request(
                `/api/v1/documents/${documentId}/versions/${version.versionId}/original`,
                { responseType: 'blob' },
            );
            const url = URL.createObjectURL(blob);
            const link = window.document.createElement('a');
            link.href = url;
            link.download = version.fileName || `version-${version.versionNo}`;
            window.document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
            setActionError(error.message);
        } finally {
            setBusy(false);
        }
    }

    async function deleteDocument(doc) {
        if (!window.confirm(`"${doc.title}" 자료를 삭제할까요?\n이 자료로 받은 매칭·추천 결과, 첨삭 결과, 경험 공간의 내용도 함께 지워져요.`)) return;
        setBusy(true);
        setActionError('');
        try {
            const token = getAccessToken();
            // 삭제 성공 응답은 204 No Content다.
            const response = await fetch(`/api/v1/documents/${doc.documentId}`, {
                method: 'DELETE',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.error?.message || '자료를 삭제하지 못했어요.');
            }
            setDetail(current => current?.documentId === doc.documentId ? null : current);
            show('자료를 삭제했어요.');
            await loadDocuments();
        } catch (error) {
            setActionError(error.message);
        } finally {
            setBusy(false);
        }
    }

    const counts = docs.reduce((acc, doc) => {
        const status = doc.latestVersion?.parseStatus;
        if (status === 'DONE') acc.done += 1;
        if (status === 'PENDING') acc.pending += 1;
        return acc;
    }, { done: 0, pending: 0 });

    const visibleDocs = filter === 'ALL' ? docs : docs.filter(doc => doc.docType === filter);
    const editorTitle = creating ? '자료 올리기' : renaming ? '제목 수정' : '새 버전 올리기';
    const latestNo = detail ? Math.max(0, ...detail.versions.map(v => v.versionNo ?? 0)) : 0;

    return (
        <div className="pf-narrow">
            <div className="pf-head">
                <h1 className="pf-h1">내 자료</h1>
                {docs.length > 0 && (
                    <div className="pf-chips">
                        <span className="badge b-gray">등록 {docs.length}</span>
                        <span className="badge b-green">사용 가능 {counts.done}</span>
                        {counts.pending > 0 && <span className="badge b-yellow">추출 대기 {counts.pending}</span>}
                    </div>
                )}
            </div>

            <section className="pf-card" aria-labelledby="upload-title">
                <form onSubmit={submit}>
                    <fieldset disabled={busy} className="pf-stack" style={{ border: 0, margin: 0, padding: 0 }}>
                        <div className="row">
                            <h2 id="upload-title">{editorTitle}</h2>
                            <span className="spacer" />
                            {!creating && (
                                <button type="button" className="btn" onClick={resetEditor}>취소</button>
                            )}
                        </div>

                        {creating && (
                            <div className="pf-seg" role="radiogroup" aria-label="자료 종류">
                                {uploadTypes.map(([value, label]) => (
                                    <label key={value} className={form.docType === value ? 'on' : ''}>
                                        <input
                                            type="radio"
                                            name="docType"
                                            value={value}
                                            checked={form.docType === value}
                                            onChange={() => setForm({ ...form, docType: value, file: null, repoUrl: '' })}
                                        />
                                        {label}
                                    </label>
                                ))}
                            </div>
                        )}

                        {(creating || renaming) ? (
                            <div className="pf-field">
                                <label htmlFor="document-title">자료 제목</label>
                                <input
                                    id="document-title"
                                    className="input"
                                    required
                                    maxLength={200}
                                    value={form.title}
                                    onChange={event => setField('title', event.target.value)}
                                />
                            </div>
                        ) : (
                            <p style={{ margin: 0 }}><b>{form.title}</b> · {types[form.docType]}</p>
                        )}

                        {isGithub && (
                            <div className="pf-field">
                                <label htmlFor="document-repo">공개 GitHub 저장소 링크</label>
                                <input
                                    id="document-repo"
                                    className="input"
                                    type="url"
                                    required
                                    maxLength={500}
                                    placeholder="https://github.com/계정명/저장소명"
                                    value={form.repoUrl}
                                    onChange={event => setField('repoUrl', event.target.value)}
                                />
                            </div>
                        )}

                        {!renaming && !isGithub && (
                            form.file ? (
                                <div className="pf-file">
                                    <span className="ext" aria-hidden="true">PDF</span>
                                    <div className="name">
                                        <div className="row" style={{ justifyContent: 'space-between' }}>
                                            <b>{form.file.name}</b>
                                            <span className="small muted">{formatSize(form.file.size)}</span>
                                        </div>
                                        {/* 진행 막대 · 빼기 버튼은 자리를 남긴 채 숨겨서, 올리기 시작해도 상자 크기가 그대로다 */}
                                        <div
                                            className="pf-bar"
                                            role="progressbar"
                                            aria-label="업로드 중"
                                            aria-hidden={!busy}
                                            style={{ visibility: busy ? 'visible' : 'hidden' }}
                                        >
                                            <div />
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn"
                                        aria-label="파일 빼기"
                                        style={{ visibility: busy ? 'hidden' : 'visible' }}
                                        onClick={() => {
                                            setField('file', null);
                                            if (fileInput.current) fileInput.current.value = '';
                                        }}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ) : (
                                <label
                                    htmlFor="document-file"
                                    className={`pf-drop${dragging ? ' over' : ''}`}
                                    onDragOver={event => { event.preventDefault(); setDragging(true); }}
                                    onDragLeave={() => setDragging(false)}
                                    onDrop={dropFile}
                                >
                                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#0873b0" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M12 16V4" /><path d="M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                                    </svg>
                                    <b>PDF를 여기에 끌어다 놓으세요</b>
                                    <span>또는 <u>파일 선택</u> · PDF만, 최대 10MB</span>
                                    <input
                                        ref={fileInput}
                                        id="document-file"
                                        type="file"
                                        accept=".pdf,application/pdf"
                                        onChange={event => pickFile(event.target.files[0])}
                                    />
                                </label>
                            )
                        )}

                        <MessageSlot>{formError && <p role="alert" style={{ color: 'var(--red)' }}>{formError}</p>}</MessageSlot>

                        <div className="row" style={{ justifyContent: 'flex-end' }}>
                            <button type="submit" className="btn primary pf-strong pf-btn">
                                <StableLabel
                                    labels={['등록하기', '수정하기', '저장 중…']}
                                    current={busy ? '저장 중…' : renaming ? '수정하기' : '등록하기'}
                                />
                            </button>
                        </div>
                    </fieldset>
                </form>
            </section>

            <section className="pf-card" aria-labelledby="list-title">
                <div className="row" style={{ flexWrap: 'wrap', marginBottom: 16 }}>
                    <h2 id="list-title">등록한 자료</h2>
                    <span className="spacer" />
                    <div className="pf-filter pf-chips" role="group" aria-label="종류로 거르기">
                        {[['ALL', '전체'], ...Object.entries(types)].map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                className="btn"
                                aria-pressed={filter === value}
                                onClick={() => setFilter(value)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* 처리 오류 · 불러오는 중 문구가 같은 자리를 써서, 나타나도 목록이 밀리지 않는다 */}
                <MessageSlot style={{ marginBottom: 10 }}>
                    {actionError && <p role="alert" style={{ color: 'var(--red)' }}>{actionError}</p>}
                    {!actionError && loading && <p role="status">자료를 불러오는 중이에요.</p>}
                </MessageSlot>
                {!loading && listError && (
                    <div role="alert">
                        <p>{listError}</p>
                        <button type="button" className="btn" onClick={loadDocuments}>다시 불러오기</button>
                    </div>
                )}
                {!loading && !listError && visibleDocs.length === 0 && (
                    <div className="empty">등록한 자료가 없어요.</div>
                )}

                {!loading && !listError && visibleDocs.length > 0 && (
                    <div className="pf-docs">
                        {visibleDocs.map(doc => {
                            const version = doc.latestVersion;
                            const [status, color] = statuses[version?.parseStatus] ?? ['상태 없음', 'b-gray'];
                            const canAddVersion = doc.docType === 'RESUME' || doc.docType === 'PORTFOLIO';
                            const open = detail?.documentId === doc.documentId;
                            const meta = doc.docType === 'GITHUB'
                                ? [version?.repoUrl?.replace(/^https?:\/\//, ''), version?.commitSha?.slice(0, 7)]
                                : [version && `v${version.versionNo}`, version?.fileName, formatDate(version?.createdAt)];

                            return (
                                <article key={doc.documentId} className={`pf-doc${open ? ' on' : ''}`}>
                                    <div className="top">
                                        <span className={`badge ${doc.docType === 'GITHUB' ? 'b-gray' : 'b-blue'}`}>
                                            {types[doc.docType] ?? doc.docType}
                                        </span>
                                        <span className={`badge ${color}`}>{status}</span>
                                    </div>
                                    <div>
                                        <b style={{ fontSize: 15 }}>{doc.title}</b>
                                        <div className="meta">{meta.filter(Boolean).join(' · ')}</div>
                                    </div>
                                    <div className="acts">
                                        <button
                                            type="button"
                                            className="btn"
                                            aria-expanded={open}
                                            disabled={busy}
                                            onClick={() => toggleVersions(doc.documentId)}
                                        >
                                            {open ? '버전 닫기' : '버전 보기'}
                                        </button>
                                        {canAddVersion && (
                                            <button type="button" className="btn" disabled={busy}
                                                onClick={() => openEditor('version', doc)}>새 버전</button>
                                        )}
                                    </div>
                                    <div className="row" style={{ gap: 14 }}>
                                        <button type="button" className="pf-link" disabled={busy}
                                            onClick={() => openEditor('rename', doc)}>제목 수정</button>
                                        <button type="button" className="pf-link danger" disabled={busy}
                                            onClick={() => deleteDocument(doc)}>삭제</button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}

                {detail && (
                    <div className="pf-versions">
                        <b style={{ color: 'var(--navy)' }}>{detail.title} · 버전 기록</b>
                        {detail.versions.length === 0 ? (
                            <p className="muted">등록된 버전이 없어요.</p>
                        ) : (
                            <div className="pf-vt-wrap">
                                <table className="pf-vt">
                                    <thead>
                                        <tr>
                                            <th scope="col" style={{ width: '12%' }}>버전</th>
                                            <th scope="col" style={{ width: '40%' }}>파일</th>
                                            <th scope="col" style={{ width: '18%' }}>올린 날</th>
                                            <th scope="col" style={{ width: '15%' }}>상태</th>
                                            <th scope="col" style={{ width: '15%', textAlign: 'right' }}>원본</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {detail.versions.map(version => {
                                            const [status, color] = statuses[version.parseStatus] ?? ['상태 없음', 'b-gray'];
                                            return (
                                                <tr key={version.versionId}>
                                                    <td>
                                                        <b>v{version.versionNo}</b>
                                                        {version.versionNo === latestNo && <> <span className="badge b-blue">최신</span></>}
                                                    </td>
                                                    <td>{version.fileName || version.repoUrl}</td>
                                                    <td>{formatDate(version.createdAt)}</td>
                                                    <td><span className={`badge ${color}`}>{status}</span></td>
                                                    <td style={{ textAlign: 'right' }}>
                                                        <button type="button" className="pf-link" disabled={busy}
                                                            onClick={() => downloadOriginal(detail.documentId, version)}>
                                                            내려받기
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </section>
            {toast}
        </div>
    );
}
