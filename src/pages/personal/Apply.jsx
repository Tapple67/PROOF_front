import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getMyApplications } from '../../api/api';
import { PageHead } from '../../components/ui';

const STATUS = { SUBMITTED: ['지원 완료', 'b-gray'], REVIEWING: ['서류 검토', 'b-blue'], INTERVIEW: ['면접 제안', 'b-green'] };
// 로그인한 본인의 지원 내역을 제출 당시 매칭률과 함께 표시한다. (APP-03 · 04)
export function Applications() {
    const [apps, setApps] = useState(null);
    const [error, setError] = useState('');
    const [params] = useSearchParams();

    useEffect(() => {
        let active = true;

        getMyApplications()
            .then(items => {
                if (active) setApps(items ?? []);
            })
            .catch(failure => {
                if (active) setError(failure.message || '지원 내역을 불러오지 못했어요.');
            });

        return () => { active = false; };
    }, []);

    return (
        <>
            <PageHead title="지원 내역" desc="제출한 순간의 매칭률이 그대로 남아 있어요." />
            {params.has('done') && (
                <div className="info" style={{ marginBottom: 16 }}>
                    <span className="i">✓</span>
                    <div><b>지원을 마쳤어요</b>기업이 검토를 시작하면 상태가 바뀌어요.</div>
                </div>
            )}

            <div className="card" style={{ overflowX: 'auto' }}>
                {error ? (
                    <div className="empty" role="alert">{error}</div>
                ) : apps === null ? (
                    <div className="empty" role="status">지원 내역을 불러오는 중이에요.</div>
                ) : apps.length === 0 ? (
                    <div className="empty">
                        <p>아직 지원한 공고가 없어요.</p>
                        <Link className="btn" to="/p/recommend">공고 보러 가기</Link>
                    </div>
                ) : (
                    <table className="table" style={{ minWidth: 560 }}>
                        <thead>
                            <tr>
                                <th>공고</th>
                                <th>제출일시</th>
                                <th>제출 당시 매칭률</th>
                                <th>충족</th>
                                <th>상태</th>
                            </tr>
                        </thead>
                        <tbody>
                            {apps.map(app => (
                                <tr key={app.applicationId}>
                                    <td>
                                        <div className="small muted">{app.orgName || '기업'}</div>
                                        {/* 게시가 끝난 공고는 상세를 열 수 없으므로 제목만 남긴다 */}
                                        {app.postingStatus === 'OPEN'
                                            ? <Link to={`/p/postings/${app.postingId}`}><b>{app.postingTitle}</b></Link>
                                            : <><b>{app.postingTitle}</b> <span className="badge b-gray">게시 종료</span></>}
                                    </td>
                                    <td>{app.submittedAt.replace('T', ' ').slice(0, 16)}</td>
                                    <td><b>{app.matchRate != null ? `${app.matchRate}%` : '—'}</b></td>
                                    <td>
                                        {app.matched != null && app.evaluated != null
                                            ? `${app.matched} / ${app.evaluated}`
                                            : '—'}
                                    </td>
                                    <td>
                                        <span className={`badge ${STATUS[app.status][1]}`}>{STATUS[app.status][0]}</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </>
    );
}
