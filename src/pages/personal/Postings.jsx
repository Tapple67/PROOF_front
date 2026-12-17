import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getPostingPage } from '../../api/postingApi';
import { PageHead } from '../../components/ui';
import { PostingRow } from './Recommend';

const PAGE_SIZE = 10;

// 주소와 서버 요청에 같은 이름으로 쓰는 조건들. 첫 선택지(빈 값)는 주소에 남기지 않는다.
const SELECTS = [
    ['jobCategory', '직무', [['', '직무 전체'], ...['백엔드', '프론트엔드', '데이터', 'AI'].map(name => [name, name])]],
    ['careerLevel', '경력', [['', '경력 전체'], ['신입', '신입'], ['경력', '경력']]],
    ['employmentType', '고용 형태', [['', '고용 형태 전체'], ...['정규직', '계약직', '인턴', '파견직'].map(name => [name, name])]],
    ['sort', '정렬', [['', '최신순'], ['DEADLINE', '마감 임박순']]],
];
const FILTER_KEYS = ['keyword', ...SELECTS.map(([key]) => key)];

// 등록된 조건만 한 줄로 보여 준다.
const postingSummary = posting => [
    posting.jobCategory,
    posting.careerLevel,
    posting.employmentType,
    posting.location,
    posting.closeAt && `${posting.closeAt.slice(0, 10)} 마감`,
    posting.applicantCount > 0 && `지원자 ${posting.applicantCount.toLocaleString()}명`,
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
    const [params, setParams] = useSearchParams();
    const requested = Number(params.get('page'));
    // 주소의 페이지는 1부터 시작한다. 공고를 보고 돌아와도 보던 페이지가 유지된다.
    const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
    const [result, setResult] = useState(null);

    // 조건도 주소에 남겨, 공고를 보고 돌아오거나 새로고침해도 유지되게 한다.
    const filters = Object.fromEntries(FILTER_KEYS.map(key => [key, params.get(key)]).filter(([, value]) => value));
    const filterQuery = new URLSearchParams(filters).toString();
    const query = `${page}&${filterQuery}`;
    const filtered = FILTER_KEYS.some(key => key !== 'sort' && filters[key]);

    // 조건을 바꾸면 첫 페이지부터 다시 본다.
    function changeFilter(key, value) {
        const next = { ...filters, [key]: value };
        if (!value) delete next[key];
        setParams(next);
    }

    const pageLink = number => {
        const next = new URLSearchParams(filterQuery);
        if (number > 1) next.set('page', number);
        return `/p/postings?${next}`;
    };

    useEffect(() => {
        let active = true;

        getPostingPage(page - 1, PAGE_SIZE, Object.fromEntries(new URLSearchParams(filterQuery)))
            .then(data => {
                if (!active) return;
                setResult({ query, data });
                window.scrollTo(0, 0);
            })
            .catch(failure => {
                if (active) setResult({ query, error: failure.message || '공고 목록을 불러오지 못했어요.' });
            });

        return () => { active = false; };
    }, [page, filterQuery, query]);

    const postings = result?.data?.content ?? [];
    const total = result?.data?.page.totalElements ?? 0;
    const totalPages = result?.data?.page.totalPages ?? 0;

    return (
        <>
            <PageHead title="공고 목록" desc="지금 지원할 수 있는 공고를 검색하고 조건에 맞게 골라 보세요." />

            <div className="posting-search" role="search">
                <form
                    className="search-box"
                    onSubmit={event => {
                        event.preventDefault();
                        changeFilter('keyword', new FormData(event.currentTarget).get('keyword').trim());
                    }}
                >
                    {/* 뒤로 가기로 검색어가 바뀌면 입력 칸도 그 검색어로 다시 그린다. */}
                    <input
                        key={filters.keyword ?? ''}
                        className="input"
                        type="search"
                        name="keyword"
                        aria-label="공고 검색"
                        placeholder="공고 제목, 기업, 직무, 지역, 키워드로 검색"
                        maxLength={100}
                        defaultValue={filters.keyword ?? ''}
                    />
                    <button type="submit" className="btn primary">검색</button>
                </form>
                {SELECTS.map(([key, label, options]) => (
                    <select
                        key={key}
                        className="input"
                        aria-label={label}
                        value={filters[key] ?? ''}
                        onChange={event => changeFilter(key, event.target.value)}
                    >
                        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </select>
                ))}
            </div>

            {/* 다음 페이지를 받는 동안 이전 목록을 남겨 화면이 깜빡이지 않게 한다. */}
            <div className="card" aria-busy={result?.query !== query}>
                {result === null ? (
                    <div className="empty" role="status">공고를 불러오는 중이에요.</div>
                ) : result.error ? (
                    <div className="empty" role="alert">{result.error}</div>
                ) : total === 0 && filtered ? (
                    <div className="empty">
                        <p>조건에 맞는 공고가 없어요.</p>
                        <Link className="btn" to="/p/postings">조건 지우기</Link>
                    </div>
                ) : total === 0 ? (
                    <div className="empty">게시 중인 공고가 없어요.</div>
                ) : postings.length === 0 ? (
                    <div className="empty">
                        <p>이 페이지에는 공고가 없어요.</p>
                        <Link className="btn" to={pageLink(1)}>첫 페이지로 가기</Link>
                    </div>
                ) : (
                    <>
                        <p className="small muted">{filtered ? '검색 결과' : '전체'} {total.toLocaleString()}건</p>
                        {postings.map(posting => (
                            <PostingRow key={posting.id} posting={posting} summary={postingSummary(posting)} />
                        ))}
                        {totalPages > 1 && <Pager page={page} totalPages={totalPages} pageLink={pageLink} />}
                    </>
                )}
            </div>
        </>
    );
}

function Pager({ page, totalPages, pageLink }) {
    const numbers = pageNumbers(page, totalPages);

    return (
        <nav className="posting-pager" aria-label="공고 목록 페이지">
            {page > 1 && <Link className="btn" to={pageLink(page - 1)}>이전</Link>}
            {numbers.map((number, index) => (
                <span key={number}>
                    {index > 0 && number - numbers[index - 1] > 1 && <span className="muted">… </span>}
                    <Link
                        className={number === page ? 'btn primary' : 'btn'}
                        to={pageLink(number)}
                        aria-label={`${number}페이지`}
                        aria-current={number === page ? 'page' : undefined}
                    >
                        {number}
                    </Link>
                </span>
            ))}
            {page < totalPages && <Link className="btn" to={pageLink(page + 1)}>다음</Link>}
        </nav>
    );
}
