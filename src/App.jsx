import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SOCIAL_CALLBACK_PATH, restoreSession } from './api/api';
import { getAccessToken } from './api/http';
import {
    AdminLayout, CompanyLayout, HOME_BY_ROLE, PageHead, PersonalLayout, getRole,
} from './components/ui';
import AppDownload from './pages/AppDownload';
import { Login, Signup } from './pages/Auth';
import { Privacy, Terms } from './pages/Policy';
import { ChurnRisks, Companies, Dashboard, PushSend, Reports, ServerStatus } from './pages/admin/Admin';
import { CompanyHome, CompanySignup, PostingNew, Applicants, Submission } from './pages/company/Company';
import Landing from './pages/landing/Landing';
import { Applications } from './pages/personal/Apply';
import Bookmarks from './pages/personal/Bookmarks';
import CoverLetter from './pages/personal/CoverLetter';
import Documents from './pages/personal/Documents';
import Home from './pages/personal/Home';
import { InterviewHome, InterviewResult, InterviewRoom } from './pages/personal/Interview';
import { PostingDetail } from './pages/personal/Posting';
import Postings from './pages/personal/Postings';
import { RecommendOutcome, RecommendProgress, RecommendResult } from './pages/personal/Recommend';
import { SpaceDetail, SpaceImport, SpaceMap } from './pages/personal/Space';

// 로그인 상태와 역할을 확인해 접근할 화면을 결정한다.
function Guard({ role, children }) {
    if (!getAccessToken()) {
        return <Navigate to="/login" replace />;
    }

    const loginRole = getRole();
    return loginRole === role
        ? children
        : <Navigate to={HOME_BY_ROLE[loginRole] || '/login'} replace />;
}

// 로그인한 사람은 자기 홈으로, 아니면 첫 화면을 보여 준다
function Start() {
    const home = getAccessToken() && HOME_BY_ROLE[getRole()];
    return home ? <Navigate to={home} replace /> : <Landing />;
}

// 소셜 로그인에서 돌아온 화면 — 여기 오기 전에 restoreSession이 쿠키로 로그인을 끝내 둔다
function SocialCallback() {
    const home = getAccessToken() && HOME_BY_ROLE[getRole()];
    return <Navigate to={home || '/login?error=SOCIAL_LOGIN_FAILED'} replace />;
}

// 아직 데이터 연동이 안 된 화면 — 메뉴는 그대로 두고 빈 상태로 보여 준다
function PendingScreen({ title }) {
    return (
        <>
            <PageHead title={title} />
            <div className="card empty-state">
                <span className="empty-state-ic" aria-hidden="true">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16v12H4zM4 7l2-3h12l2 3M9 12h6" /></svg>
                </span>
                <b>아직 보여 드릴 내용이 없어요</b>
                <p>이 화면은 데이터 연동을 준비하고 있어요.</p>
            </div>
        </>
    );
}

export default function App() {
    const [ready, setReady] = useState(false);

    // 새로고침하면 세션을 복원한 뒤 역할별 경로를 검사한다.
    useEffect(() => {
        restoreSession().finally(() => setReady(true));
    }, []);

    if (!ready) return null;

    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Start />} />
                <Route path="/login" element={<Login />} />
                <Route path={SOCIAL_CALLBACK_PATH} element={<SocialCallback />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/c/signup" element={<CompanySignup />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/privacy" element={<Privacy />} />

                <Route path="/p" element={<Guard role="PERSONAL"><PersonalLayout /></Guard>}>
                    <Route index element={<Home />} />
                    <Route path="documents" element={<Documents />} />
                    <Route path="space/importing" element={<SpaceImport />} />
                    <Route path="space" element={<SpaceMap />} />
                    <Route path="space/:nodeId" element={<SpaceDetail />} />
                    <Route path="recommend/progress" element={<RecommendProgress />} />
                    <Route path="recommend" element={<RecommendResult />} />
                    <Route path="recommend/result" element={<RecommendOutcome />} />
                    <Route path="postings" element={<Postings />} />
                    <Route path="postings/:postingId" element={<PostingDetail />} />
                    <Route path="cover-letter" element={<CoverLetter />} />
                    <Route path="analyses/:analysisId" element={<PendingScreen title="분석 이력" />} />
                    <Route path="compare" element={<PendingScreen title="수정 전후 비교" />} />
                    <Route path="bookmarks" element={<Bookmarks />} />
                    <Route path="applications" element={<Applications />} />
                    <Route path="interviews" element={<InterviewHome />} />
                    <Route path="interviews/:interviewId" element={<InterviewRoom />} />
                    <Route path="interviews/:interviewId/result" element={<InterviewResult />} />
                    <Route path="app" element={<AppDownload />} />
                </Route>

                <Route path="/c" element={<Guard role="COMPANY"><CompanyLayout /></Guard>}>
                    <Route index element={<CompanyHome />} />
                    <Route path="postings/new" element={<PostingNew />} />
                    <Route path="applicants" element={<Applicants />} />
                    <Route path="applications/:applicationId" element={<Submission />} />
                </Route>

                <Route path="/a" element={<Guard role="ADMIN"><AdminLayout /></Guard>}>
                    <Route index element={<Dashboard />} />
                    <Route path="companies" element={<Companies />} />
                    <Route path="reports" element={<Reports />} />
                    <Route path="churn" element={<ChurnRisks />} />
                    <Route path="push" element={<PushSend />} />
                    <Route path="monitoring" element={<ServerStatus />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}