import { useEffect, useState } from 'react';
import { getDocument, getDocuments } from '../../api/api';
import { getAccessToken, request } from '../../api/http';
import { MessageSlot, useToast } from '../../components/ui';
import DocumentUploadDialog from './DocumentUploadDialog';

const types = {
    RESUME: '이력서',
    PORTFOLIO: '포트폴리오',
    GITHUB: 'GitHub',
};

// 추출이 끝난 자료는 표시하지 않고, 확인이 필요한 상태만 보여 준다.
const statuses = {
    PENDING: ['추출 대기', 'var(--yellow)'],
    FAILED: ['추출 실패', 'var(--red)'],
};

const icons = {
    RESUME: <><path d="M6 3h8l4 4v14H6z" /><path d="M9 12h6M9 16h6" /></>,
    PORTFOLIO: <><path d="M4 8h16v11H4z" /><path d="M9 8V5h6v3M4 13h16" /></>,
    GITHUB: <path d="M9 7l-5 5 5 5M15 7l5 5-5 5" />,
};

// 추출 대기 중인 자료가 있으면 3초마다 확인하고, 3분 동안 변화가 없으면 멈춘다.
const CHECK_INTERVAL = 3000;
const MAX_CHECKS = 60;

const formatDate = value => (value ? value.slice(0, 10).replaceAll('-', '.') : '');

function Status({ value }) {
    const [label, color] = statuses[value] ?? [];
    return label ? <span className="pf-state" style={{ color }}>{label}</span> : null;
}

export default function Documents() {
    const [docs, setDocs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [detail, setDetail] = useState(null);
    const [detailError, setDetailError] = useState('');
    const [detailTry, setDetailTry] = useState(0);
    // 고른 종류 탭과 자료. 고르지 않았거나 고른 자료가 지워졌으면 첫 번째 것을 보여 준다.
    const [tab, setTab] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    // 올리기 창: null이면 닫힘, { mode, doc }이면 새 자료 · 새 버전 · 제목 수정
    const [editor, setEditor] = useState(null);
    const [actionError, setActionError] = useState('');
    const [busy, setBusy] = useState(false);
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

    const docType = tab ?? Object.keys(types).find(type => docs.some(doc => doc.docType === type)) ?? 'RESUME';
    const tabDocs = docs.filter(doc => doc.docType === docType);
    const selected = tabDocs.find(doc => doc.documentId === selectedId) ?? tabDocs[0];
    const currentId = selected?.documentId;

    // 고른 자료의 버전 기록을 불러온다. 그 사이 다른 자료를 고르면 먼저 보낸 결과는 버린다.
    useEffect(() => {
        if (!currentId) return;
        let active = true;
        setDetailError('');
        getDocument(currentId)
            .then(result => { if (active) setDetail(result); })
            .catch(error => { if (active) setDetailError(error.message); });
        return () => {
            active = false;
        };
    }, [currentId, detailTry]);

    const pendingIds = docs
        .filter(doc => doc.latestVersion?.parseStatus === 'PENDING')
        .map(doc => doc.latestVersion.versionId)
        .join(',');
    const detailId = detail?.documentId;
    const detailPending = detail?.versions.some(version => version.parseStatus === 'PENDING') ?? false;

    // 추출이 끝나면 새로고침하지 않아도 상태가 바뀌게 한다.
    useEffect(() => {
        // 올리기 창이 열려 있거나 삭제 중에는 멈춰서, 먼저 보낸 조회 결과가 최신 목록을 덮어쓰지 않게 한다.
        if (busy || editor || (!pendingIds && !detailPending)) return;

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
    }, [busy, editor, pendingIds, detailId, detailPending, show]);

    async function finishEditor(result, message) {
        setEditor(null);
        setActionError('');
        setDetail(current => current?.documentId === result.documentId ? result : current);
        show(message);
        await loadDocuments();
        selectDocument(result);
    }

    function selectDocument(doc) {
        setTab(doc.docType);
        setSelectedId(doc.documentId);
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
            setTab(doc.docType);
            show('자료를 삭제했어요.');
            await loadDocuments();
        } catch (error) {
            setActionError(error.message);
        } finally {
            setBusy(false);
        }
    }

    const failedDocs = docs.filter(doc => doc.latestVersion?.parseStatus === 'FAILED');
    const latest = selected?.latestVersion;
    const isGithub = docType === 'GITHUB';
    const versions = detail && detail.documentId === currentId
        ? [...detail.versions].sort((a, b) => b.versionNo - a.versionNo)
        : null;

    return (
        <div className="pf-mid">
            <div className="pf-head">
                <div className="row" style={{ flexWrap: 'wrap', gap: 16 }}>
                    <h1 className="pf-h1">내 자료</h1>
                    {failedDocs.length > 0 && (
                        <button type="button" className="pf-link danger"
                            onClick={() => selectDocument(failedDocs[(failedDocs.indexOf(selected) + 1) % failedDocs.length])}>
                            추출 실패 {failedDocs.length}개 보기
                        </button>
                    )}
                </div>
                <button type="button" className="btn primary pf-strong pf-btn"
                    onClick={() => setEditor({ mode: 'create', docType })}>자료 올리기</button>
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

            {!listError && (!loading || docs.length > 0) && (
                <div className="pf-lib">
                    <div className="side">
                        <div className="tabs" role="group" aria-label="자료 종류">
                            {Object.entries(types).map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-pressed={docType === value}
                                    onClick={() => setTab(value)}
                                >
                                    {label} <span>{docs.filter(doc => doc.docType === value).length}</span>
                                </button>
                            ))}
                        </div>
                        <div className="list">
                            {tabDocs.map(doc => (
                                <button
                                    key={doc.documentId}
                                    type="button"
                                    aria-pressed={doc === selected}
                                    onClick={() => selectDocument(doc)}
                                >
                                    <b>{doc.title}</b>
                                    <Status value={doc.latestVersion?.parseStatus} />
                                </button>
                            ))}
                        </div>
                    </div>

                    {selected ? (
                        <section className="detail" aria-labelledby="doc-title">
                            <div className="title">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    {icons[docType]}
                                </svg>
                                <h2 id="doc-title">{selected.title}</h2>
                                <Status value={latest?.parseStatus} />
                            </div>
                            <p className="meta">
                                {(isGithub
                                    ? [latest?.repoUrl?.replace(/^https?:\/\//, ''), latest?.commitSha?.slice(0, 7)]
                                    : [latest?.fileName]).filter(Boolean).join(' · ')}
                            </p>
                            {latest?.parseStatus === 'FAILED' && (
                                <p className="fail">
                                    내용을 읽지 못해 추천에 쓸 수 없어요. {isGithub ? '저장소를 다시 등록해 주세요.' : '새 버전을 올려 주세요.'}
                                </p>
                            )}

                            <div className="vhead">
                                <h3>버전 기록</h3>
                                {!isGithub && (
                                    <button type="button" className="btn pf-btn" disabled={busy}
                                        onClick={() => setEditor({ mode: 'version', doc: selected })}>새 버전 올리기</button>
                                )}
                            </div>
                            {detailError ? (
                                <div role="alert">
                                    <p>{detailError}</p>
                                    <button type="button" className="btn" onClick={() => setDetailTry(count => count + 1)}>다시 불러오기</button>
                                </div>
                            ) : (
                                <ul className="versions">
                                    {versions?.map(version => (
                                        <li key={version.versionId}>
                                            <b>v{version.versionNo}</b>
                                            <span className="file">{version.fileName || version.repoUrl}</span>
                                            <Status value={version.parseStatus} />
                                            <span className="date">{formatDate(version.createdAt)}</span>
                                            <button type="button" className="pf-link" disabled={busy}
                                                onClick={() => downloadOriginal(selected.documentId, version)}>내려받기</button>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            <div className="acts">
                                <button type="button" className="pf-link plain" disabled={busy}
                                    onClick={() => setEditor({ mode: 'rename', doc: selected })}>제목 수정</button>
                                <button type="button" className="pf-link danger" disabled={busy}
                                    onClick={() => deleteDocument(selected)}>삭제</button>
                            </div>
                        </section>
                    ) : (
                        <div className="empty">
                            <p>등록한 {types[docType]} 자료가 없어요.</p>
                            <button type="button" className="btn pf-btn"
                                onClick={() => setEditor({ mode: 'create', docType })}>{types[docType]} 올리기</button>
                        </div>
                    )}
                </div>
            )}
            {editor && <DocumentUploadDialog {...editor} onClose={() => setEditor(null)} onDone={finishEditor} />}
            {toast}
        </div>
    );
}
