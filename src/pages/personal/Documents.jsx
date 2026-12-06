import { useEffect, useState } from 'react';
import {
    createGithubDocument,
    createPdfDocument,
    getDocuments,
} from '../../api/api';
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
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(initialForm);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');
    const [toast, show] = useToast();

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

    function openForm() {
        setForm(initialForm);
        setFormError('');
        setShowForm(true);
    }

    async function submit(event) {
        event.preventDefault();
        if (saving) return;
        setFormError('');

        const title = form.title.trim();
        const repoUrl = form.repoUrl.trim();
        if (!title) {
            setFormError('자료 제목을 입력해 주세요.');
            return;
        }
        if (form.docType === 'GITHUB' && !repoUrl) {
            setFormError('GitHub 저장소 링크를 입력해 주세요.');
            return;
        }
        if (form.docType !== 'GITHUB') {
            if (!form.file || !form.file.name.toLowerCase().endsWith('.pdf')) {
                setFormError('PDF 파일을 선택해 주세요.');
                return;
            }
            if (form.file.size > 10 * 1024 * 1024) {
                setFormError('파일은 10MB 이하만 올릴 수 있어요.');
                return;
            }
        }

        setSaving(true);
        try {
            if (form.docType === 'GITHUB') {
                await createGithubDocument({ title, repoUrl });
            } else {
                await createPdfDocument({ title, docType: form.docType, file: form.file });
            }
            setShowForm(false);
            show('자료를 등록했어요.');
            await loadDocuments();
        } catch (error) {
            setFormError(error.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <PageHead title="마이페이지 · 내 자료" desc="이력서·포트폴리오 PDF와 GitHub README를 등록해요.">
                <button type="button" className="btn primary" onClick={openForm} disabled={showForm || saving}>
                    자료 추가
                </button>
            </PageHead>

            {showForm && (
                <section className="card" style={{ marginBottom: 16 }}>
                    <CardHead title="자료 추가" />
                    <form onSubmit={submit}>
                        <fieldset disabled={saving} style={{ border: 0, padding: 0, margin: 0 }}>
                            <div className="field">
                                <label htmlFor="document-type">자료 종류</label>
                                <select id="document-type" className="input" value={form.docType}
                                    onChange={event => setForm({ ...form, docType: event.target.value, file: null, repoUrl: '' })}>
                                    {Object.entries(types).map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="field">
                                <label htmlFor="document-title">자료 제목</label>
                                <input id="document-title" className="input" maxLength={200} required
                                    value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} />
                            </div>
                            {form.docType === 'GITHUB' ? (
                                <div className="field">
                                    <label htmlFor="document-repo">공개 GitHub 저장소 링크</label>
                                    <input id="document-repo" className="input" type="url" required maxLength={500}
                                        placeholder="https://github.com/계정명/저장소명"
                                        value={form.repoUrl} onChange={event => setForm({ ...form, repoUrl: event.target.value })} />
                                </div>
                            ) : (
                                <div className="field">
                                    <label htmlFor="document-file">PDF 파일 · 최대 10MB</label>
                                    <input key={form.docType} id="document-file" className="input" type="file"
                                        accept=".pdf,application/pdf" required
                                        onChange={event => setForm({ ...form, file: event.target.files[0] ?? null })} />
                                </div>
                            )}
                            {formError && <p role="alert">{formError}</p>}
                            <div className="row">
                                <button type="button" className="btn" onClick={() => setShowForm(false)}>취소</button>
                                <button type="submit" className="btn primary">{saving ? '등록 중…' : '등록'}</button>
                            </div>
                        </fieldset>
                    </form>
                </section>
            )}

            <section className="card">
                <CardHead title="등록한 자료" />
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
                        </div>
                    );
                })}
            </section>
            {toast}
        </>
    );
}
