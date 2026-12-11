
import { useEffect, useState } from 'react';
import {
    addPdfVersion,
    createGithubDocument,
    createPdfDocument,
    getDocument,
    getDocuments,
} from '../../api/api';
import { getAccessToken, request } from '../../api/http';
import { CardHead, PageHead, useToast } from '../../components/ui';

const types = {
    RESUME: '이력서',
    PORTFOLIO: '포트폴리오',
    GITHUB: 'GitHub',
};

const statuses = {
    PENDING: ['추출 대기', 'b-yellow'],
    DONE: ['추출 완료', 'b-green'],
    FAILED: ['추출 실패', 'b-red'],
};

const initialForm = { title: '', docType: 'RESUME', file: null, repoUrl: '' };

export default function Documents() {
    const [docs, setDocs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [detail, setDetail] = useState(null);
    const [editor, setEditor] = useState(null);
    const [form, setForm] = useState(initialForm);
    const [formError, setFormError] = useState('');
    const [actionError, setActionError] = useState('');
    const [busy, setBusy] = useState(false);
    const [toast, show] = useToast();

    const creating = editor?.mode === 'create';
    const renaming = editor?.mode === 'rename';
    const isGithub = form.docType === 'GITHUB';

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

    function openEditor(mode, doc = null) {
        setEditor({ mode, documentId: doc?.documentId });
        setForm(doc
            ? { ...initialForm, title: doc.title, docType: doc.docType }
            : initialForm);
        setFormError('');
        setActionError('');
    }

    function setField(name, value) {
        setForm(current => ({ ...current, [name]: value }));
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
        if (creating && isGithub && !repoUrl) {
            setFormError('공개 GitHub 저장소 링크를 입력해 주세요.');
            return;
        }
        if (!renaming && !isGithub) {
            if (!form.file || !form.file.name.toLowerCase().endsWith('.pdf')) {
                setFormError('PDF 파일을 선택해 주세요.');
                return;
            }
            if (form.file.size > 10 * 1024 * 1024) {
                setFormError('파일은 10MB 이하만 올릴 수 있어요.');
                return;
            }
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
            } else if (editor.mode === 'version') {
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
            setEditor(null);
            show(message);
            await loadDocuments();
        } catch (error) {
            setFormError(error.message);
        } finally {
            setBusy(false);
        }
    }

    async function openVersions(documentId) {
        setBusy(true);
        setDetail(null);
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
        if (!window.confirm(`"${doc.title}" 자료를 삭제할까요?`)) return;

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

    return (
        <>
            <PageHead title="마이페이지 · 내 자료"
                desc="이력서·포트폴리오 PDF와 GitHub README를 관리해요.">
                <button className="btn primary" type="button"
                    disabled={busy || !!editor} onClick={() => openEditor('create')}>
                    자료 추가
                </button>
            </PageHead>

            {editor && (
                <section className="card" style={{ marginBottom: 16 }}>
                    <CardHead title={creating ? '자료 추가' : renaming ? '제목 수정' : '새 버전 추가'} />
                    <form onSubmit={submit}>
                        <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
                            {creating && (
                                <div className="field">
                                    <label htmlFor="document-type">자료 종류</label>
                                    <select id="document-type" className="input" value={form.docType}
                                        onChange={event => setForm({
                                            ...form, docType: event.target.value, file: null, repoUrl: '',
                                        })}>
                                        {Object.entries(types).map(([value, label]) => (
                                            <option key={value} value={value}>{label}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {creating || renaming ? (
                                <div className="field">
                                    <label htmlFor="document-title">자료 제목</label>
                                    <input id="document-title" className="input" required maxLength={200}
                                        value={form.title}
                                        onChange={event => setField('title', event.target.value)} />
                                </div>
                            ) : <p><b>{form.title}</b>에 새 PDF를 추가해요.</p>}

                            {creating && isGithub && (
                                <div className="field">
                                    <label htmlFor="document-repo">공개 GitHub 저장소 링크</label>
                                    <input id="document-repo" className="input" type="url" required
                                        maxLength={500} placeholder="https://github.com/계정명/저장소명"
                                        value={form.repoUrl}
                                        onChange={event => setField('repoUrl', event.target.value)} />
                                </div>
                            )}

                            {!renaming && !isGithub && (
                                <div className="field">
                                    <label htmlFor="document-file">PDF 파일 · 최대 10MB</label>
                                    <input key={form.docType} id="document-file" className="input"
                                        type="file" accept=".pdf,application/pdf" required
                                        onChange={event => setField('file', event.target.files[0] ?? null)} />
                                </div>
                            )}

                            {formError && <p role="alert">{formError}</p>}
                            <div className="row">
                                <button type="button" className="btn" onClick={() => setEditor(null)}>취소</button>
                                <button type="submit" className="btn primary">
                                    {busy ? '저장 중…' : renaming ? '수정' : '등록'}
                                </button>
                            </div>
                        </fieldset>
                    </form>
                </section>
            )}

            <section className="card">
                <CardHead title="등록한 자료" />
                {actionError && <p role="alert">{actionError}</p>}
                {loading && <p role="status">자료를 불러오는 중이에요.</p>}
                {!loading && listError && (
                    <div role="alert">
                        <p>{listError}</p>
                        <button type="button" className="btn" onClick={loadDocuments}>다시 불러오기</button>
                    </div>
                )}
                {!loading && !listError && docs.length === 0 && <p>등록한 자료가 아직 없어요.</p>}

                {!loading && !listError && docs.map(doc => {
                    const version = doc.latestVersion;
                    const [status, color] = statuses[version?.parseStatus] ?? ['상태 없음', 'b-gray'];
                    const canAddVersion = doc.docType === 'RESUME' || doc.docType === 'PORTFOLIO';

                    return (
                        <div className="list-row" key={doc.documentId}>
                            <div>
                                <b>{doc.title}</b>
                                <div className="small muted">
                                    {types[doc.docType] ?? doc.docType}
                                    {version && ` · v${version.versionNo}`}
                                    {version?.fileName && ` · ${version.fileName}`}
                                </div>
                            </div>
                            <span className="spacer" />
                            <span className={`badge ${color}`}>{status}</span>
                            <button type="button" className="btn" disabled={busy || !!editor}
                                onClick={() => openVersions(doc.documentId)}>버전 보기</button>
                            {canAddVersion && (
                                <button type="button" className="btn" disabled={busy || !!editor}
                                    onClick={() => openEditor('version', doc)}>새 버전 추가</button>
                            )}
                            <button type="button" className="btn" disabled={busy || !!editor}
                                onClick={() => openEditor('rename', doc)}>제목 수정</button>
                            <button type="button" className="btn" disabled={busy || !!editor}
                                onClick={() => deleteDocument(doc)}>삭제</button>
                        </div>
                    );
                })}
            </section>

            {detail && (
                <section className="card" style={{ marginTop: 16 }}>
                    <CardHead title={`${detail.title} · 버전 목록`} />
                    {detail.versions.length === 0 && <p>등록된 버전이 없어요.</p>}
                    {detail.versions.map(version => {
                        const [status, color] = statuses[version.parseStatus] ?? ['상태 없음', 'b-gray'];

                        return (
                            <div className="list-row" key={version.versionId}>
                                <div>
                                    <b>v{version.versionNo}</b>
                                    <div className="small muted">{version.fileName}</div>
                                </div>
                                <span className="spacer" />
                                <span className={`badge ${color}`}>{status}</span>
                                <button type="button" className="btn" disabled={busy}
                                    onClick={() => downloadOriginal(detail.documentId, version)}>
                                    원본 다운로드
                                </button>
                            </div>
                        );
                    })}
                    <button type="button" className="btn" disabled={busy}
                        onClick={() => setDetail(null)}>닫기</button>
                </section>
            )}
            {toast}
        </>
    );
}