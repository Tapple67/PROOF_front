import { useEffect, useState } from 'react';
import { getDocument, getDocuments } from '../../api/api';
import { CardHead } from '../../components/ui';

const DOCUMENT_TYPES = {
    RESUME: '이력서',
    PORTFOLIO: '포트폴리오',
    GITHUB: 'GitHub README',
};

const PARSE_STATUS_LABELS = {
    PENDING: '추출 대기',
    DONE: '추출 완료',
    FAILED: '추출 실패',
};

export default function PostingVersionPicker({
    documentVersionIds,
    onSelectionChange,
}) {
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;

        // 비교와 추천에서 지원하는 자료 목록을 조회한다.
        getDocuments()
            .then(items => {
                if (active) {
                    setDocuments(items.filter(item => Object.hasOwn(DOCUMENT_TYPES, item.docType)));
                }
            })
            .catch(error => {
                if (active) setError(error.message || '내 자료를 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    function changeVersionSelection(document, versionId, checked) {
        const nextIds = checked
            ? [...new Set([...documentVersionIds, versionId])]
            : documentVersionIds.filter(id => id !== versionId);

        // 공고 상세가 첨삭에 사용할 이력서와 버전을 식별할 수 있게 전달한다.
        onSelectionChange(nextIds, {
            documentId: document.documentId,
            docType: document.docType,
            versionId,
            checked,
        });
    }

    return (
        <section className="card">
            <CardHead
                title="비교할 자료 버전"
                sub="자료 이름을 눌러 펼친 뒤, 추출 완료된 버전을 체크해 주세요."
            />

            {loading && <p role="status">내 자료를 불러오는 중이에요.</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && documents.length === 0 && (
                <p className="muted">등록된 이력서, 포트폴리오 또는 GitHub 자료가 없어요.</p>
            )}

            {documents.map(document => (
                <DocumentVersionGroup
                    key={document.documentId}
                    document={document}
                    documentVersionIds={documentVersionIds}
                    onToggleVersion={changeVersionSelection}
                />
            ))}

            <p className="small muted" aria-live="polite">
                선택한 버전 {documentVersionIds.length}개
            </p>
        </section>
    );
}

function DocumentVersionGroup({ document, documentVersionIds, onToggleVersion }) {
    const [open, setOpen] = useState(false);

    return (
        <details onToggle={event => setOpen(event.currentTarget.open)}>
            <summary style={{ cursor: 'pointer' }}>
                {document.title} · {DOCUMENT_TYPES[document.docType]}
            </summary>

            {open && (
                <DocumentVersionOptions
                    documentId={document.documentId}
                    documentVersionIds={documentVersionIds}
                    onToggleVersion={(versionId, checked) =>
                        onToggleVersion(document, versionId, checked)
                    }
                />
            )}
        </details>
    );
}

function DocumentVersionOptions({ documentId, documentVersionIds, onToggleVersion }) {
    const [versions, setVersions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;

        // 자료를 펼치면 최신 버전과 이전 버전을 함께 조회한다.
        getDocument(documentId)
            .then(detail => {
                if (active) setVersions(detail.versions ?? []);
            })
            .catch(error => {
                if (active) setError(error.message || '자료 버전을 불러오지 못했어요.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [documentId]);

    if (loading) return <p role="status">버전을 불러오는 중이에요.</p>;
    if (error) return <p role="alert">{error}</p>;
    if (versions.length === 0) return <p className="muted">등록된 버전이 없어요.</p>;

    return (
        <ul style={{ listStyle: 'none', paddingLeft: 16 }}>
            {versions.map(version => {
                const checked = documentVersionIds.includes(version.versionId);
                const ready = version.parseStatus === 'DONE';

                return (
                    <li key={version.versionId}>
                        <label>
                            <input
                                type="checkbox"
                                checked={checked}
                                disabled={!ready && !checked}
                                onChange={event =>
                                    onToggleVersion(version.versionId, event.target.checked)
                                }
                            />
                            {' '}v{version.versionNo}
                            {version.fileName && ` · ${version.fileName}`}
                            {' · '}{PARSE_STATUS_LABELS[version.parseStatus] ?? '상태 확인 필요'}
                        </label>
                    </li>
                );
            })}
        </ul>
    );
}