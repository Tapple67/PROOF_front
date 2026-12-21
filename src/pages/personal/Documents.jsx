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

const statuses = {
    PENDING: ['추출 대기', 'b-yellow'],
    DONE: ['추출 완료', 'b-green'],
    FAILED: ['추출 실패', 'b-red'],
};

// 추출 대기 중인 자료가 있으면 3초마다 확인하고, 3분 동안 변화가 없으면 멈춘다.
const CHECK_INTERVAL = 3000;
const MAX_CHECKS = 60;

const formatDate = value => (value ? value.slice(0, 10).replaceAll('-', '.') : '');

export default function Documents() {
    const [docs, setDocs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [detail, setDetail] = useState(null);
    // 올리기 창: null이면 닫힘, { mode, doc }이면 새 자료 · 새 버전 · 제목 수정
    const [editor, setEditor] = useState(null);
    const [actionError, setActionError] = useState('');
    const [busy, setBusy] = useState(false);
    const [filter, setFilter] = useState('ALL');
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
    const latestNo = detail ? Math.max(0, ...detail.versions.map(v => v.versionNo ?? 0)) : 0;

    return (
        <div className="pf-narrow">
            <div className="pf-head">
                <div className="row" style={{ flexWrap: 'wrap' }}>
                    <h1 className="pf-h1">내 자료</h1>
                    {docs.length > 0 && (
                        <div className="pf-chips">
                            <span className="badge b-gray">등록 {docs.length}</span>
                            <span className="badge b-green">사용 가능 {counts.done}</span>
                            {counts.pending > 0 && <span className="badge b-yellow">추출 대기 {counts.pending}</span>}
                        </div>
                    )}
                </div>
                <button type="button" className="btn primary pf-strong pf-btn"
                    onClick={() => setEditor({ mode: 'create' })}>+ 자료 올리기</button>
            </div>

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
                    <div className="empty">
                        <p>{filter === 'ALL' ? '등록한 자료가 없어요.' : `등록한 ${types[filter]} 자료가 없어요.`}</p>
                        <button type="button" className="btn pf-btn"
                            onClick={() => setEditor({ mode: 'create', docType: filter === 'ALL' ? undefined : filter })}>
                            + 자료 올리기
                        </button>
                    </div>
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
                                                onClick={() => setEditor({ mode: 'version', doc })}>새 버전</button>
                                        )}
                                    </div>
                                    <div className="row" style={{ gap: 14 }}>
                                        <button type="button" className="pf-link" disabled={busy}
                                            onClick={() => setEditor({ mode: 'rename', doc })}>제목 수정</button>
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
            {editor && <DocumentUploadDialog {...editor} onClose={() => setEditor(null)} onDone={finishEditor} />}
            {toast}
        </div>
    );
}
