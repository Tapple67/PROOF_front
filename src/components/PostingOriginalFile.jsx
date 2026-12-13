import { useEffect, useState } from 'react';
import { getPostingOriginal } from '../api/postingApi';

export default function PostingOriginalFile({ postingId, fileName, company = false }) {
    const [file, setFile] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        let objectUrl;
        setFile(null);
        setError('');

        // 인증된 응답만 브라우저에서 표시할 임시 주소로 변환한다.
        getPostingOriginal(postingId, company)
            .then(blob => {
                if (!active) return;
                objectUrl = URL.createObjectURL(blob);
                setFile({ url: objectUrl, type: blob.type });
            })
            .catch(failure => {
                if (active) setError(failure.message || '공고 원본을 불러오지 못했어요.');
            });

        return () => {
            active = false;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [postingId, company]);

    if (error) return <p role="alert">{error}</p>;
    if (!file) return <p role="status">공고 원본을 불러오는 중이에요.</p>;

    const title = fileName || '공고 원본';

    return (
        <div>
            {file.type.startsWith('image/') && (
                <img
                    src={file.url}
                    alt={title}
                    style={{ display: 'block', maxWidth: '100%' }}
                />
            )}
            {file.type === 'application/pdf' && (
                <iframe
                    src={file.url}
                    title={title}
                    style={{ width: '100%', minHeight: 520, border: 0 }}
                />
            )}
            <a href={file.url} target="_blank" rel="noopener">
                {title} 새 탭에서 열기
            </a>
        </div>
    );
}