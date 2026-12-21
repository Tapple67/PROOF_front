import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addPdfVersion, createGithubDocument, createPdfDocument } from '../../api/api';
import { request } from '../../api/http';
import { MessageSlot, StableLabel } from '../../components/ui';
import './upload-dialog.css';

const uploadTypes = [
    ['RESUME', '이력서 PDF'],
    ['PORTFOLIO', '포트폴리오 PDF'],
    ['GITHUB', 'GitHub 저장소'],
];

const MAX_FILE = 10 * 1024 * 1024;

const formatSize = bytes => (bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)}MB`
    : `${Math.max(1, Math.round(bytes / 1024))}KB`);

/**
 * 자료 올리기 창. 내 자료 · 공고 추천 · 공고 상세 · 자소서 첨삭 · 경험 공간에서 함께 쓴다.
 * mode: create(새 자료) · version(새 버전) · rename(제목 수정)
 * docType: 처음 골라 둘 자료 종류 · doc: 버전 추가 · 제목 수정 대상
 * onDone(result, message): 서버에 저장된 뒤 호출한다. 창은 부르는 쪽에서 닫는다.
 */
export default function DocumentUploadDialog({ mode = 'create', docType = 'RESUME', doc, onClose, onDone }) {
    const [form, setForm] = useState({
        title: doc?.title ?? '',
        docType: doc?.docType ?? docType,
        file: null,
        repoUrl: '',
    });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [dragging, setDragging] = useState(false);
    const dialog = useRef(null);

    const creating = mode === 'create';
    const renaming = mode === 'rename';
    const isGithub = creating && form.docType === 'GITHUB';
    const heading = creating ? '자료 올리기' : renaming ? '제목 수정' : '새 버전 올리기';

    // showModal로 열어야 뒤쪽 화면이 막히고, Tab이 창 안에서만 돌고, 닫으면 눌렀던 버튼으로 돌아간다.
    // 화면에서 지워지기 전에 닫아야 버튼으로 돌아가므로 useLayoutEffect를 쓴다.
    useLayoutEffect(() => {
        const element = dialog.current;
        element.showModal();
        element.querySelector('#document-title')?.focus();
        return () => element.close();
    }, []);

    function setField(name, value) {
        setForm(current => ({ ...current, [name]: value }));
    }

    function pickFile(file) {
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.pdf')) {
            setError('PDF 파일을 선택해 주세요.');
            return;
        }
        if (file.size > MAX_FILE) {
            setError('파일은 10MB 이하만 올릴 수 있어요.');
            return;
        }
        setError('');
        setField('file', file);
    }

    function dropFile(event) {
        event.preventDefault();
        setDragging(false);
        if (!busy) pickFile(event.dataTransfer.files?.[0]);
    }

    async function submit(event) {
        event.preventDefault();
        // 공고 상세의 비교 폼 안에서 열려도 바깥 폼까지 제출되지 않게 막는다.
        event.stopPropagation();
        if (busy) return;
        setError('');

        const title = form.title.trim();
        const repoUrl = form.repoUrl.trim();

        if ((creating || renaming) && !title) {
            setError('자료 제목을 입력해 주세요.');
            return;
        }
        if (isGithub && !repoUrl) {
            setError('공개 GitHub 저장소 링크를 입력해 주세요.');
            return;
        }
        if (!renaming && !isGithub && !form.file) {
            setError('PDF 파일을 선택해 주세요.');
            return;
        }

        setBusy(true);
        try {
            let result;
            let message;
            if (renaming) {
                result = await request(`/api/v1/documents/${doc.documentId}`, {
                    method: 'PATCH',
                    body: { title },
                });
                message = '제목을 수정했어요.';
            } else if (!creating) {
                result = await addPdfVersion(doc.documentId, form.file);
                message = '새 버전을 등록했어요.';
            } else if (isGithub) {
                result = await createGithubDocument({ title, repoUrl });
                message = 'GitHub 자료를 등록했어요.';
            } else {
                result = await createPdfDocument({ title, docType: form.docType, file: form.file });
                message = 'PDF 자료를 등록했어요.';
            }
            onDone(result, message);
        } catch (failure) {
            setError(failure.message);
            setBusy(false);
        }
    }

    return createPortal(
        <dialog
            ref={dialog}
            className="ud"
            aria-labelledby="upload-title"
            onCancel={event => {
                // 파일 선택 창을 취소할 때도 cancel 이벤트가 올라오므로, 이 창의 Esc일 때만 닫는다.
                if (event.target !== event.currentTarget) return;
                event.preventDefault();
                if (!busy) onClose();
            }}
            onClose={() => {
                // Esc를 연달아 누르면 브라우저가 강제로 닫는다. 저장 중이면 다시 열어 결과를 보여 준다.
                if (!dialog.current || dialog.current.open) return;
                if (busy) dialog.current.showModal();
                else onClose();
            }}
        >
            <form onSubmit={submit} noValidate>
                <fieldset disabled={busy} className="pf-stack ud-body">
                    <div className="row">
                        <h2 id="upload-title">{heading}</h2>
                        <span className="spacer" />
                        <button type="button" className="ud-x" aria-label="닫기" onClick={onClose}>✕</button>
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
                                        onChange={() => {
                                            setForm({ ...form, docType: value, file: null, repoUrl: '' });
                                            setError('');
                                        }}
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
                                maxLength={200}
                                value={form.title}
                                onChange={event => setField('title', event.target.value)}
                            />
                        </div>
                    ) : (
                        <p style={{ margin: 0 }}><b>{form.title}</b></p>
                    )}

                    {isGithub && (
                        <div className="pf-field">
                            <label htmlFor="document-repo">공개 GitHub 저장소 링크</label>
                            <input
                                id="document-repo"
                                className="input"
                                type="url"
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
                                    onClick={() => setField('file', null)}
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
                                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 16V4" /><path d="M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                                </svg>
                                <b>PDF를 여기에 끌어다 놓으세요</b>
                                <span>또는 <u>파일 선택</u> · PDF만, 최대 10MB</span>
                                <input
                                    id="document-file"
                                    type="file"
                                    accept=".pdf,application/pdf"
                                    onChange={event => pickFile(event.target.files[0])}
                                />
                            </label>
                        )
                    )}

                    <MessageSlot>{error && <p role="alert" style={{ color: 'var(--red)' }}>{error}</p>}</MessageSlot>

                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="btn pf-btn" onClick={onClose}>취소</button>
                        <button type="submit" className="btn primary pf-strong pf-btn">
                            <StableLabel
                                labels={['등록하기', '수정하기', '저장 중…']}
                                current={busy ? '저장 중…' : renaming ? '수정하기' : '등록하기'}
                            />
                        </button>
                    </div>
                </fieldset>
            </form>
        </dialog>,
        document.body,
    );
}
