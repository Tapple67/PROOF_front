import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getBookmarks, removeBookmark } from '../../api/postingApi';
import { OrgIcon, PageHead, StableLabel, useToast } from '../../components/ui';

// 경력 · 지역 · 마감일 중 등록된 정보만 한 줄로 보여 준다.
const postingSummary = posting => [
    posting.careerLevel,
    posting.location,
    posting.closeAt && `${posting.closeAt.slice(0, 10)} 마감`,
].filter(Boolean).join(' · ');

// 로그인한 회원이 저장한 공고 중 게시 중인 공고를 표시한다.
export default function Bookmarks() {
    const [postings, setPostings] = useState(null);
    const [error, setError] = useState('');
    const [removingId, setRemovingId] = useState(null);
    const [toast, showToast] = useToast();

    useEffect(() => {
        let active = true;

        getBookmarks()
            .then(items => {
                if (active) setPostings(items ?? []);
            })
            .catch(failure => {
                if (active) setError(failure.message || '관심 공고를 불러오지 못했어요.');
            });

        return () => { active = false; };
    }, []);

    async function remove(postingId) {
        if (removingId !== null) return;
        setRemovingId(postingId);

        try {
            await removeBookmark(postingId);
            setPostings(items => items.filter(item => item.id !== postingId));
            showToast('관심 공고에서 뺐어요.');
        } catch (failure) {
            showToast(failure.message || '관심 공고를 해제하지 못했어요.');
        } finally {
            setRemovingId(null);
        }
    }

    return (
        <>
            <PageHead title="관심 공고" desc="저장한 공고 중 지금 게시 중인 공고를 보여드려요." />

            <div className="card">
                {error ? (
                    <div className="empty" role="alert">{error}</div>
                ) : postings === null ? (
                    <div className="empty" role="status">관심 공고를 불러오는 중이에요.</div>
                ) : postings.length === 0 ? (
                    <div className="empty">
                        <p>저장한 공고가 없어요.</p>
                        <Link className="btn" to="/p/recommend">공고 보러 가기</Link>
                    </div>
                ) : postings.map(posting => {
                    const organization = posting.orgName || '기업';
                    const summary = postingSummary(posting);

                    return (
                        <div key={posting.id} className="list-row">
                            <OrgIcon name={organization} color="var(--blue)" />
                            <div>
                                <div className="small muted">{organization}</div>
                                <Link to={`/p/postings/${posting.id}`}><b>{posting.title}</b></Link>
                                {summary && <div className="small muted">{summary}</div>}
                            </div>
                            <span className="spacer" />
                            <button
                                type="button"
                                className="btn"
                                aria-label={`${posting.title} 관심 해제`}
                                disabled={removingId !== null}
                                onClick={() => remove(posting.id)}
                            >
                                <StableLabel
                                    labels={['관심 해제', '해제 중…']}
                                    current={removingId === posting.id ? '해제 중…' : '관심 해제'}
                                />
                            </button>
                        </div>
                    );
                })}
            </div>
            {toast}
        </>
    );
}
