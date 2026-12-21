import { useCallback, useEffect, useRef, useState } from 'react';
import { getDocument, getDocuments } from '../../api/api';
import DocumentUploadDialog from './DocumentUploadDialog';
import { useParseWatch } from './useParseWatch';

// 비교에 쓸 수 있는 자료 종류 (공고 추천 자료 고르기와 같은 열 구성)
export const DOCUMENT_COLUMNS = [
    {
        type: 'RESUME',
        label: '이력서',
        upload: '이력서 PDF 올리기',
        icon: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M10 12h5M10 16h5" /></>,
    },
    {
        type: 'PORTFOLIO',
        label: '포트폴리오',
        upload: '포트폴리오 PDF 올리기',
        icon: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>,
    },
    {
        type: 'GITHUB',
        label: 'GitHub',
        upload: 'GitHub 저장소 올리기',
        icon: <><path d="M8 17l-5-5 5-5" /><path d="M16 7l5 5-5 5" /></>,
    },
];

export const typeLabel = docType => DOCUMENT_COLUMNS.find(column => column.type === docType)?.label ?? '-';

const PARSE_LABEL = {
    PENDING: ['추출 대기', 'b-yellow'],
    DONE: ['추출 완료', 'b-green'],
    FAILED: ['추출 실패', 'b-red'],
};

const shortDate = value => (value ? value.slice(5, 10).replace('-', '.') : '-');

// 자료와 버전을 모두 불러온다 (버전은 최신순).
async function loadDocumentVersions() {
    const items = (await getDocuments())
        .filter(item => DOCUMENT_COLUMNS.some(column => column.type === item.docType));
    const details = await Promise.all(items.map(item => getDocument(item.documentId)));
    return details.map(detail => ({
        documentId: detail.documentId,
        docType: detail.docType,
        title: detail.title,
        versions: [...(detail.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo),
    }));
}

export function useDocumentVersions() {
    const [documents, setDocuments] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;

        loadDocumentVersions()
            .then(items => {
                if (active) setDocuments(items);
            })
            .catch(failure => {
                if (active) setError(failure.message || '내 자료를 불러오지 못했어요.');
            });

        return () => {
            active = false;
        };
    }, []);

    // 다시 불러오지 못하면 지금 목록을 그대로 둔다.
    const reload = useCallback(async () => {
        const items = await loadDocumentVersions().catch(() => null);
        if (items) setDocuments(items);
    }, []);

    useParseWatch(
        (documents ?? []).flatMap(document => document.versions)
            .filter(version => version.parseStatus === 'PENDING').map(version => version.versionId).join(','),
        reload,
    );

    return [documents, error, reload];
}

// 고른 버전 ID를 자료 정보와 묶어 돌려준다 (요약 · 첨삭 링크에 사용).
export function pickedVersions(documents, documentVersionIds) {
    return (documents ?? []).flatMap(document => document.versions
        .filter(version => documentVersionIds.includes(version.versionId))
        .map(version => ({
            versionId: version.versionId,
            versionNo: version.versionNo,
            documentId: document.documentId,
            docType: document.docType,
            title: document.title,
        })));
}

export default function PostingVersionPicker({ documents, error, documentVersionIds, onSelectionChange, onUploaded }) {
    // 체크를 풀어도 카드에서 고른 버전은 기억해 둔다.
    const [chosen, setChosen] = useState({});
    const [uploadType, setUploadType] = useState(null);
    // 이 화면에서 올린 자료 ID. 추출이 끝나면 자동으로 골라 준다.
    const uploaded = useRef([]);

    useEffect(() => {
        const ready = (documents ?? [])
            .filter(document => uploaded.current.includes(document.documentId))
            .map(document => [document.documentId, document.versions.find(version => version.parseStatus === 'DONE')])
            .filter(([, version]) => version);
        if (!ready.length) return;
        uploaded.current = uploaded.current.filter(id => !ready.some(([documentId]) => documentId === id));
        onSelectionChange([...new Set([...documentVersionIds, ...ready.map(([, version]) => version.versionId)])]);
    }, [documents, documentVersionIds, onSelectionChange]);

    if (error) return <p role="alert">{error}</p>;
    if (!documents) return <p role="status">내 자료를 불러오는 중이에요.</p>;

    // 자료 하나당 버전 하나만 비교에 쓴다.
    function versionOf(document) {
        const picked = document.versions.find(version => documentVersionIds.includes(version.versionId));
        if (picked) return picked;
        return document.versions.find(version => version.versionId === chosen[document.documentId])
            ?? document.versions.find(version => version.parseStatus === 'DONE')
            ?? document.versions[0];
    }

    function withoutDocument(document) {
        const ids = document.versions.map(version => version.versionId);
        return documentVersionIds.filter(id => !ids.includes(id));
    }

    function toggleDocument(document, checked) {
        const version = versionOf(document);
        const rest = withoutDocument(document);
        onSelectionChange(checked && version ? [...rest, version.versionId] : rest);
    }

    function changeVersion(document, versionId, on) {
        setChosen(current => ({ ...current, [document.documentId]: versionId }));
        if (on) onSelectionChange([...withoutDocument(document), versionId]);
    }

    return (
        <div className="pf-cols pd-cols">
            {DOCUMENT_COLUMNS.map(column => {
                const items = documents.filter(document => document.docType === column.type);
                const count = items.filter(document => withoutDocument(document).length !== documentVersionIds.length).length;

                return (
                    <div key={column.type} className="pf-col">
                        <fieldset>
                            <legend>
                                <span className="head">
                                    <span className="ic" aria-hidden="true">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{column.icon}</svg>
                                    </span>
                                    <span style={{ flex: 1 }}>
                                        <b>{column.label}</b>
                                        <small>추출 완료된 버전만 고를 수 있어요</small>
                                    </span>
                                    {count > 0 && <span className="badge b-blue">{count}개</span>}
                                </span>
                            </legend>

                            {items.length === 0 ? (
                                <div className="pf-empty-slot">
                                    <span>등록한 {column.label} 없음</span>
                                    <button type="button" className="btn pf-btn" onClick={() => setUploadType(column.type)}>+ {column.upload}</button>
                                </div>
                            ) : items.map(document => (
                                <DocumentCard
                                    key={document.documentId}
                                    document={document}
                                    version={versionOf(document)}
                                    on={withoutDocument(document).length !== documentVersionIds.length}
                                    onToggle={checked => toggleDocument(document, checked)}
                                    onVersionChange={(versionId, on) => changeVersion(document, versionId, on)}
                                />
                            ))}
                        </fieldset>
                    </div>
                );
            })}

            {uploadType && (
                <DocumentUploadDialog
                    docType={uploadType}
                    onClose={() => setUploadType(null)}
                    onDone={result => {
                        uploaded.current.push(result.documentId);
                        setUploadType(null);
                        onUploaded();
                    }}
                />
            )}
        </div>
    );
}

function DocumentCard({ document, version, on, onToggle, onVersionChange }) {
    const ready = version?.parseStatus === 'DONE';
    const anyReady = document.versions.some(item => item.parseStatus === 'DONE');
    const [statusLabel, statusClass] = PARSE_LABEL[version?.parseStatus] ?? ['상태 확인 필요', 'b-gray'];
    const sub = !version
        ? '등록된 버전 없음'
        : document.docType === 'GITHUB'
            ? (version.commitSha ? `커밋 ${version.commitSha.slice(0, 7)}` : '-')
            : `${shortDate(version.createdAt)}${version.fileName ? ` · ${version.fileName}` : ''}`;

    return (
        <div className={`pf-opt pd-doc${on ? ' on' : ''}${anyReady ? '' : ' off'}`}>
            <label className="pd-doc-main">
                <input
                    type="checkbox"
                    checked={on}
                    disabled={!anyReady || (!ready && !on)}
                    onChange={event => onToggle(event.target.checked)}
                />
                <span className="t">
                    <b>{document.title}</b>
                    <small>{sub}</small>
                </span>
            </label>

            {document.versions.length > 1 ? (
                // 버전이 여러 개면 카드 안에서 바로 고른다 (추출이 끝나지 않은 버전은 고를 수 없음)
                <select
                    className="pd-ver"
                    aria-label={`${document.title} 버전`}
                    value={version?.versionId ?? ''}
                    onChange={event => onVersionChange(Number(event.target.value), on)}
                >
                    {document.versions.map((item, index) => (
                        <option key={item.versionId} value={item.versionId} disabled={item.parseStatus !== 'DONE'}>
                            v{item.versionNo}
                            {index === 0 ? ' · 최신' : ''}
                            {item.parseStatus !== 'DONE' ? ` · ${PARSE_LABEL[item.parseStatus]?.[0] ?? '상태 확인 필요'}` : ''}
                        </option>
                    ))}
                </select>
            ) : (
                version && <span className="pd-ver static">v{version.versionNo}</span>
            )}

            {!ready && <span className={`badge ${statusClass}`}>{statusLabel}</span>}
        </div>
    );
}
