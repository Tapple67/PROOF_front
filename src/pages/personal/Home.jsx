import { Link } from 'react-router-dom';
import { CardHead, loginName } from '../../components/ui';
import { PublishedPostings } from './Recommend';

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

                <section className="card dashboard-tools">
                    <CardHead title="취업 준비 도구" />
                    <Link className="dashboard-tool" to="/p/cover-letter">
                        <span>
                            <b>자기소개서 첨삭</b>
                            <small>공고에 맞춰 답변 보완하기</small>
                        </span>
                        <span aria-hidden="true">→</span>
                    </Link>
                    <Link className="dashboard-tool" to="/p/space">
                        <span>
                            <b>경험 공간</b>
                            <small>프로젝트와 경험 정리하기</small>
                        </span>
                        <span aria-hidden="true">→</span>
                    </Link>
                </section>

                <section className="card dashboard-postings">
                    <CardHead
                        title="게시 중인 공고"
                        right={<Link to="/p/recommend">공고 전체 보기</Link>}
                    />
                    <PublishedPostings limit={3} />
                </section>
            </div>
        </div>
    );
}