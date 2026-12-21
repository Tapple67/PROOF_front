import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { recommendPostings } from '../../api/analysisApi';
import { CardHead, OrgIcon, loginName } from '../../components/ui';
import { PublishedPostings, defaultSelection, loadOptions } from './Recommend';

// 추천을 부를 때마다 서버에 추천 기록이 한 줄씩 남는다.
// 그래서 같은 자료 조합의 결과는 이 탭(세션)에 저장해 두고 홈에 다시 와도 서버를 부르지 않는다.
const CACHE_PREFIX = 'proof.homeRecs:';
// 같은 요청이 동시에 두 번 나가지 않게 진행 중인 요청을 함께 쓴다 (개발 모드는 화면을 두 번 그린다)
const inFlight = new Map();

const rateColor = rate => (rate == null ? 'var(--ink-3)' : rate >= 75 ? 'var(--green)' : rate >= 65 ? 'var(--blue)' : 'var(--yellow)');

async function loadHomeRecommendations() {
    const options = await loadOptions();
    const versionIds = defaultSelection(options);
    if (!versionIds.length) return { versionIds, picked: [], results: [] };

    const picked = options.filter(option => versionIds.includes(option.versionId)).map(option => option.label);
    const key = CACHE_PREFIX + [...versionIds].sort((a, b) => a - b).join(',');
    const cached = sessionStorage.getItem(key);
    if (cached) return { versionIds, picked, results: JSON.parse(cached) };

    if (!inFlight.has(key)) {
        inFlight.set(key, recommendPostings(versionIds)
            .then(recommendation => {
                const results = recommendation?.results ?? [];
                sessionStorage.setItem(key, JSON.stringify(results));
                return results;
            })
            .finally(() => inFlight.delete(key)));
    }
    return { versionIds, picked, results: await inFlight.get(key) };
}

// 홈 오른쪽 상자 — 종류마다 가장 최근 자료로 추천한 공고 (상자 안에서 스크롤)
function HomeRecommendations() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        loadHomeRecommendations()
            .then(result => {
                if (active) setData(result);
            })
            .catch(failure => {
                if (active) setError(failure.message || '추천 공고를 불러오지 못했어요.');
            });
        return () => { active = false; };
    }, [attempt]);

    const retry = () => {
        setError('');
        setData(null);
        setAttempt(value => value + 1);
    };

    return (
        <section className="card dashboard-recs" aria-busy={!data && !error}>
            <CardHead
                title="최근 자료로 추천한 공고"
                sub={data?.picked.length ? data.picked.join(' · ') : undefined}
                right={<Link to="/p/recommend">자료 고르기</Link>}
            />

            {!data && !error && (
                <div className="home-rec-wait" role="status">
                    <span className="pf-pulse" aria-hidden="true"><i /><i /><i /></span>
                    최근 자료로 공고를 찾고 있어요
                </div>
            )}

            {error && (
                <div className="home-rec-wait" role="alert">
                    {error}
                    <button type="button" className="btn" onClick={retry}>다시 시도</button>
                </div>
            )}

            {data && data.versionIds.length === 0 && (
                <div className="home-rec-wait">
                    분석이 끝난 자료가 없어요.
                    <Link className="btn" to="/p/documents">자료 올리기</Link>
                </div>
            )}

            {data && data.versionIds.length > 0 && data.results.length === 0 && (
                <div className="home-rec-wait">추천할 게시 공고가 없어요.</div>
            )}

            {data && data.results.length > 0 && (
                <ol className="home-rec-list" aria-label="추천 공고, 매칭률 높은 순">
                    {data.results.map(posting => {
                        const rate = posting.matchRate == null ? null : Math.round(Number(posting.matchRate));
                        const organization = posting.orgName || '기업';
                        return (
                            <li key={posting.postingId}>
                                <Link
                                    className="home-rec"
                                    to={`/p/postings/${posting.postingId}${rate == null ? '' : '?compare=1'}`}
                                    state={{ versionIds: data.versionIds }}
                                >
                                    <OrgIcon name={organization.replace(/\(주\)|주식회사/g, '').trim() || organization} color="var(--blue)" />
                                    <span className="home-rec-info">
                                        <small>{organization}</small>
                                        <b>{posting.title}</b>
                                    </span>
                                    <span className="home-rec-rate" style={{ color: rateColor(rate) }}>
                                        {rate == null ? '–' : `${rate}%`}
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}

export default function Home() {
    const name = loginName('');

    return (
        <div className="personal-dashboard">
            <div className="dashboard-intro">
                <h1>{name ? name + '님의 취업 준비' : '나의 취업 준비'}</h1>
                <Link className="btn" to="/p/documents">내 자료 관리</Link>
            </div>

            <div className="dashboard-grid">
                <section className="dashboard-feature">
                    <h2>내 자료에 맞는 공고 찾기</h2>
                    <p>이력서·포트폴리오·GitHub 자료를 골라 맞는 공고를 추천받을 수 있어요.</p>
                    <Link className="btn dashboard-feature-action" to="/p/recommend">
                        공고 추천 받기
                    </Link>
                </section>

                <HomeRecommendations />

                <section className="card dashboard-postings">
                    <CardHead
                        title="게시 중인 공고"
                        right={<Link to="/p/postings">공고 전체 보기</Link>}
                    />
                    <PublishedPostings limit={3} />
                </section>
            </div>
        </div>
    );
}