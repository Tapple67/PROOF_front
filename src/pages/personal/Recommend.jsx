import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { recommendPostings } from '../../api/analysisApi';
import { getPostings } from '../../api/postingApi';
import { CardHead, OrgIcon, PageHead, Rate } from '../../components/ui';
import PostingVersionPicker from './PostingVersionPicker';

export function RecommendProgress() {
    return <Navigate to="/p/recommend" replace />;
}

export function RecommendResult() {
    const [versionIds, setVersionIds] = useState([]);
    const [recommendation, setRecommendation] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    function changeSelection(nextIds) {
        setVersionIds(nextIds);
        setRecommendation(null);
        setError('');
    }

    async function runRecommendation(event) {
        event.preventDefault();
        if (busy || !versionIds.length) return;

        setBusy(true);
        setError('');
        setRecommendation(null);
        try {
            setRecommendation(await recommendPostings(versionIds));
        } catch (failure) {
            setError(failure.message || '공고 추천을 완료하지 못했어요.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <PageHead title="공고 추천" desc="등록한 자료의 버전을 골라 맞는 공고를 찾아보세요." />
            <form onSubmit={runRecommendation}>
                <fieldset disabled={busy} style={{ margin: 0, padding: 0, border: 0 }}>
                    <p className="small muted">
                        이력서·포트폴리오는 각각 한 버전, GitHub는 저장소마다 한 버전을 선택할 수 있어요.
                        {' '}<Link to="/p/documents">내 자료 관리</Link>
                    </p>
                    <PostingVersionPicker
                        documentVersionIds={versionIds}
                        onSelectionChange={changeSelection}
                    />
                    <button className="btn primary" type="submit" disabled={busy || !versionIds.length}>
                        {busy ? '추천 공고를 찾는 중…' : '추천 받기'}
                    </button>
                </fieldset>
            </form>

            {error && <p role="alert">{error}</p>}
            {recommendation && (
                <section className="card" style={{ margin: '16px 0' }}>
                    <CardHead title="추천 결과" />
                    {recommendation.results.length === 0 && (
                        <p className="muted">추천할 게시 공고가 없어요.</p>
                    )}
                    {recommendation.results.map(posting => (
                        <PostingRow key={posting.postingId} posting={posting} recommended />
                    ))}
                </section>
            )}

            <section className="card" style={{ marginTop: 16 }}>
                <CardHead title="게시 중인 공고" />
                <PublishedPostings />
            </section>
        </>
    );
}

export function PublishedPostings({ limit }) {
    const [postings, setPostings] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        getPostings()
            .then(items => {
                if (active) setPostings(items);
            })
            .catch(failure => {
                if (active) setError(failure.message || '공고 목록을 불러올 수 없어요.');
            });

        return () => { active = false; };
    }, []);

    if (error) return <p role="alert">{error}</p>;
    if (postings === null) return <p role="status">공고를 불러오는 중이에요.</p>;
    if (postings.length === 0) return <p className="muted">게시 중인 공고가 없어요.</p>;

    const visiblePostings = limit === undefined ? postings : postings.slice(0, limit);
    return visiblePostings.map(posting => <PostingRow key={posting.id} posting={posting} />);
}

function PostingRow({ posting, recommended = false }) {
    const organization = posting.orgName || '기업';
    const detailPath = '/p/postings/' + (posting.postingId ?? posting.id);

    return (
        <div className="list-row">
            <OrgIcon name={organization} color="var(--blue)" />
            <div>
                <div className="small muted">{organization}</div>
                <Link to={detailPath}><b>{posting.title}</b></Link>
            </div>
            <span className="spacer" />
            {recommended && <Rate value={posting.matchRate} size="mid" />}
            <Link className="btn" to={detailPath + '?compare=1'}>내 자료와 비교</Link>
        </div>
    );
}