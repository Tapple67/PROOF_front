import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getPostingPage } from '../../api/postingApi';
import { PageHead } from '../../components/ui';
import { PostingRow } from './Recommend';

const PAGE_SIZE = 10;

// 등록된 조건만 한 줄로 보여 준다.
const postingSummary = posting => [
    posting.jobCategory,
    posting.careerLevel,
    posting.employmentType,
    posting.location,
    posting.closeAt && `${posting.closeAt.slice(0, 10)} 마감`,
].filter(Boolean).join(' · ');

// 현재 페이지 앞뒤 2쪽과 첫 쪽, 마지막 쪽 번호를 고른다.
function pageNumbers(current, total) {
    const near = [1, total];
    for (let number = current - 2; number <= current + 2; number += 1) near.push(number);
    return [...new Set(near)]
        .filter(number => number >= 1 && number <= total)
        .sort((a, b) => a - b);
}

// 게시 중인 공고 전체를 페이지로 나눠 보여 준다.
export default function Postings() {
    const [params] = useSearchParams();
    const requested = Number(params.get('page'));
    // 주소의 페이지는 1부터 시작한다. 공고를 보고 돌아와도 보던 페이지가 유지된다.
    const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
    const [result, setResult] = useState(null);

    useEffect(() => {
        let active = true;

        getPostingPage(page - 1, PAGE_SIZE)
            .then(data => {
                if (!active) return;
                setResult({ page, data });
                window.scrollTo(0, 0);
            })
            .catch(failure => {
                if (active) setResult({ page, error: failure.message || '공고 목록을 불러오지 못했어요.' });
            });

        return () => { active = false; };
    }, [page]);

    const postings = result?.data?.content ?? [];
    const total = result?.data?.page.totalElements ?? 0;
    const totalPages = result?.data?.page.totalPages ?? 0;

    return (
        <>
            <PageHead title="공고 목록" desc="지금 게시 중인 공고를 최신순으로 보여드려요." />

            {/* 다음 페이지를 받는 동안 이전 목록을 남겨 화면이 깜빡이지 않게 한다. */}
            <div className="card" aria-busy={result?.page !== page}>
                {result === null ? (
                    <div className="empty" role="status">공고를 불러오는 중이에요.</div>
                ) : result.error ? (
                    <div className="empty" role="alert">{result.error}</div>
                ) : total === 0 ? (
                    <div className="empty">게시 중인 공고가 없어요.</div>
                ) : postings.length === 0 ? (
                    <div className="empty">
                        <p>이 페이지에는 공고가 없어요.</p>
                        <Link className="btn" to="/p/postings">첫 페이지로 가기</Link>
                    </div>
                ) : (
                    <>
                        <p className="small muted">전체 {total.toLocaleString()}건</p>
                        {postings.map(posting => (
                            <PostingRow key={posting.id} posting={posting} summary={postingSummary(posting)} />
                        ))}
                        {totalPages > 1 && <Pager page={page} totalPages={totalPages} />}
                    </>
                )}
            </div>
        </>
    );
}

function Pager({ page, totalPages }) {
    const numbers = pageNumbers(page, totalPages);

    return (
        <nav className="posting-pager" aria-label="공고 목록 페이지">
            {page > 1 && <Link className="btn" to={`?page=${page - 1}`}>이전</Link>}
            {numbers.map((number, index) => (
                <span key={number}>
                    {index > 0 && number - numbers[index - 1] > 1 && <span className="muted">… </span>}
                    <Link
                        className={number === page ? 'btn primary' : 'btn'}
                        to={`?page=${number}`}
                        aria-label={`${number}페이지`}
                        aria-current={number === page ? 'page' : undefined}
                    >
                        {number}
                    </Link>
                </span>
            ))}
            {page < totalPages && <Link className="btn" to={`?page=${page + 1}`}>다음</Link>}
        </nav>
    );
}
