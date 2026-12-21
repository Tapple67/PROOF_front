import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { addBookmark, getBookmarks, getPostingPage, removeBookmark } from '../../api/postingApi';
import { PageHead, useToast } from '../../components/ui';
import './postings.css';

const PAGE_SIZE = 10;

// 주소와 서버 요청에 같은 이름으로 쓰는 조건들. 첫 선택지(빈 값)는 주소에 남기지 않는다.
const FILTERS = [
    { key: 'jobCategory', label: '직무', options: ['백엔드', '프론트엔드', '데이터', 'AI'] },
    { key: 'careerLevel', label: '경력', options: ['신입', '경력'], note: '경력 무관 공고는 어느 쪽을 골라도 함께 보여 드려요.' },
    { key: 'employmentType', label: '고용 형태', options: ['정규직', '계약직', '인턴', '파견직'] },
];
const SORTS = [['', '최신순'], ['DEADLINE', '마감 임박순']];
const FILTER_KEYS = ['keyword', ...FILTERS.map(filter => filter.key), 'sort'];

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 마감일을 '1/13(수) 마감'과 D-day로 나눈다.
function deadlineOf(closeAt) {
    if (!closeAt) return null;
    const close = new Date(closeAt);
    const text = `${close.getMonth() + 1}/${close.getDate()}(${WEEKDAYS[close.getDay()]}) 마감`;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    close.setHours(0, 0, 0, 0);
    const days = Math.round((close - today) / 86400000);
    return { text, dday: days === 0 ? '오늘 마감' : `D-${days}`, soon: days <= 3 };
}

// 서버의 경력 필터와 같은 규칙: '신입'이 들어 있거나 '무관'이면 신입도 지원할 수 있다.
const openToNewcomer = careerLevel => careerLevel === '무관' || (careerLevel ?? '').includes('신입');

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
    // 목록 응답에는 관심 여부가 없어서 관심 공고를 따로 불러와 맞춰 본다. 불러오기 전에는 null이다.
    const [bookmarks, setBookmarks] = useState(null);
    const [savingId, setSavingId] = useState(null);
    const [toast, showToast] = useToast();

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

    useEffect(() => {
        let active = true;

        getBookmarks()
            .then(items => {
                if (active) setBookmarks(new Set(items.map(item => item.id)));
            })
            .catch(() => {
                // 관심 여부를 모르면 별을 누를 수 없게 두고 목록은 그대로 보여 준다.
            });

        return () => { active = false; };
    }, []);

    async function toggleBookmark(id) {
        const saved = bookmarks.has(id);
        setSavingId(id);
        try {
            await (saved ? removeBookmark(id) : addBookmark(id));
            setBookmarks(current => {
                const next = new Set(current);
                if (saved) next.delete(id);
                else next.add(id);
                return next;
            });
        } catch (failure) {
            showToast(failure.message || '관심 공고를 변경하지 못했어요.');
        } finally {
            setSavingId(null);
        }
    }

    const postings = result?.data?.content ?? [];
    const total = result?.data?.page.totalElements ?? 0;
    const totalPages = result?.data?.page.totalPages ?? 0;

    return (
        <>
            <PageHead title="공고 목록" desc="지금 지원할 수 있는 공고를 검색하고 조건에 맞게 골라 보세요." />

            <div className="pl-filter">
                <form
                    className="pl-search"
                    role="search"
                    onSubmit={event => {
                        event.preventDefault();
                        changeFilter('keyword', new FormData(event.currentTarget).get('keyword').trim());
                    }}
                >
                    <label className="pl-search-box">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                        {/* 뒤로 가기로 검색어가 바뀌면 입력 칸도 그 검색어로 다시 그린다. */}
                        <input
                            key={filters.keyword ?? ''}
                            type="search"
                            name="keyword"
                            aria-label="공고 검색"
                            placeholder="공고 제목, 기업, 직무, 지역, 키워드로 검색"
                            maxLength={100}
                            defaultValue={filters.keyword ?? ''}
                        />
                    </label>
                    <button type="submit" className="btn primary pf-btn">검색</button>
                </form>

                <div className="pl-pills">
                    {FILTERS.map(filter => (
                        <FilterPill
                            key={filter.key}
                            filter={filter}
                            value={filters[filter.key] ?? ''}
                            onApply={value => changeFilter(filter.key, value)}
                        />
                    ))}
                </div>
            </div>

            {/* 다음 페이지를 받는 동안 이전 목록을 남겨 화면이 깜빡이지 않게 한다. */}
            <div className="pl-list" aria-busy={result?.query !== query}>
                <div className="pl-bar">
                    <span className="pl-count">
                        {filtered ? '검색 결과' : '전체'} <b>{result?.data ? total.toLocaleString() : '-'}</b>건
                    </span>
                    {filtered && <Link className="pf-link" to="/p/postings">조건 지우기</Link>}
                    <span className="spacer" />
                    <div className="pl-sort" role="group" aria-label="정렬">
                        {SORTS.map(([value, text]) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={(filters.sort ?? '') === value}
                                onClick={() => changeFilter('sort', value)}
                            >
                                {text}
                            </button>
                        ))}
                    </div>
                </div>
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
                        {postings.map(posting => (
                            <PostingCard
                                key={posting.id}
                                posting={posting}
                                bookmarked={bookmarks?.has(posting.id) ?? false}
                                starDisabled={!bookmarks || savingId !== null}
                                onToggleBookmark={() => toggleBookmark(posting.id)}
                            />
                        ))}
                        {totalPages > 1 && <Pager page={page} totalPages={totalPages} pageLink={pageLink} />}
                    </>
                )}
            </div>
            {toast}
        </>
    );
}

// 누르면 아래로 펼쳐지는 조건 하나. 서버가 조건마다 값을 하나만 받아서 한 개만 고른다.
function FilterPill({ filter, value, onApply }) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(value);
    const box = useRef(null);
    const pill = useRef(null);

    // 적용하지 않고 바깥을 누르거나 Esc를 누르면 고르던 값은 버린다.
    useEffect(() => {
        if (!open) return;

        const closeOutside = event => {
            if (!box.current?.contains(event.target)) setOpen(false);
        };
        const closeOnEsc = event => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            pill.current?.focus();
        };

        document.addEventListener('mousedown', closeOutside);
        document.addEventListener('keydown', closeOnEsc);
        return () => {
            document.removeEventListener('mousedown', closeOutside);
            document.removeEventListener('keydown', closeOnEsc);
        };
    }, [open]);

    function toggle() {
        setDraft(value);
        setOpen(current => !current);
    }

    function apply() {
        setOpen(false);
        pill.current?.focus();
        if (draft !== value) onApply(draft);
    }

    return (
        <div className="pl-pill-box" ref={box}>
            <button
                ref={pill}
                type="button"
                className={`pl-pill${value ? ' on' : ''}`}
                aria-expanded={open}
                onClick={toggle}
            >
                {value ? `${filter.label} · ${value}` : filter.label}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>

            {open && (
                <div className="pl-panel" role="group" aria-label={`${filter.label} 고르기`}>
                    <div className="pl-panel-body">
                        <div className="pl-tiles">
                            {['', ...filter.options].map(option => (
                                <button
                                    key={option}
                                    type="button"
                                    className="pl-tile"
                                    aria-pressed={draft === option}
                                    onClick={() => setDraft(option)}
                                >
                                    {option || '전체'}
                                </button>
                            ))}
                        </div>
                        {filter.note && <p>{filter.note}</p>}
                    </div>
                    <div className="pl-panel-foot">
                        <button type="button" className="pl-reset" onClick={() => setDraft('')}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 5v6h-6" /></svg>
                            초기화
                        </button>
                        <button type="button" className="btn primary pf-btn" onClick={apply}>적용하기</button>
                    </div>
                </div>
            )}
        </div>
    );
}

// 공고 한 건. 왼쪽에 남은 기간을 크게 두고, 등록된 정보만 한 줄로 보여 준다.
function PostingCard({ posting, bookmarked, starDisabled, onToggleBookmark }) {
    const detailPath = `/p/postings/${posting.id}`;
    const deadline = deadlineOf(posting.closeAt);
    const meta = [
        posting.jobCategory,
        posting.careerLevel,
        posting.employmentType,
        posting.location,
    ].filter(Boolean);
    const stubClass = !deadline ? ' none' : deadline.soon ? ' soon' : '';

    return (
        <article className="pl-post">
            <div className={`pl-stub${stubClass}`}>
                <b>{deadline ? deadline.dday : '-'}</b>
                <span>{deadline ? deadline.text : '마감일 미정'}</span>
            </div>
            <div className="pl-main">
                <div className="pl-org">
                    {posting.orgName || '-'}
                    {openToNewcomer(posting.careerLevel) && <span className="pl-tag">신입 가능</span>}
                </div>
                <Link to={detailPath} className="pl-title" title={posting.title}>{posting.title || '-'}</Link>
                <div className="pl-meta">
                    {meta.length > 0
                        ? meta.map((value, index) => <span key={index}>{value}</span>)
                        : <span>상세 정보 없음</span>}
                </div>
            </div>
            <div className="pl-side">
                <button
                    type="button"
                    className="pl-star"
                    aria-label={`${posting.title} 관심 공고`}
                    aria-pressed={bookmarked}
                    disabled={starDisabled}
                    onClick={onToggleBookmark}
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill={bookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z" /></svg>
                </button>
                <Link className="pl-cta" to={`${detailPath}?compare=1`}>내 자료와 비교 →</Link>
            </div>
        </article>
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
