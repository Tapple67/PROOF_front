import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { restoreSession } from './api/api';
import { getAccessToken } from './api/http';
import { AdminLayout, CompanyLayout, HOME_BY_ROLE, PersonalLayout, getRole } from './components/ui';
import { Login, Signup } from './pages/Auth';
import Home from './pages/personal/Home';
import Documents from './pages/personal/Documents';
import { SpaceEdit, SpaceImporting, SpaceMap } from './pages/personal/Space';
import { RecommendProgress, RecommendResult } from './pages/personal/Recommend';
import { Compare, EvidencePage, PostingDetail } from './pages/personal/Posting';
import CoverLetter from './pages/personal/CoverLetter';
import { Applications, Apply } from './pages/personal/Apply';
import { Applicants, CompanyHome, CompanySignup, PostingNew, Submission } from './pages/company/Company';
import { AdminApplications, Companies, Dashboard, Queue, Reports } from './pages/admin/Admin';
/** 권한 확인: 로그인하지 않았으면 로그인 화면으로, 역할이 다르면 내 역할의 첫 화면으로 */
function Guard({ role, children }) {
    if (!getAccessToken()) {
        return <Navigate to="/login" replace/>;
    }
    return getRole() === role ? <>{children}</> : <Navigate to={HOME_BY_ROLE[getRole()] || '/login'} replace/>;
}
/** 첫 화면: 로그인했으면 역할별 첫 화면, 아니면 로그인 화면 */
function Start() {
    return <Navigate to={(getAccessToken() && HOME_BY_ROLE[getRole()]) || '/login'} replace/>;
}
export default function App() {
    // 새로고침 · 새 탭이면 Refresh Token 쿠키로 로그인을 먼저 복원한 뒤 화면을 그린다 (가드가 역할을 보기 전에)
    const [ready, setReady] = useState(false);
    useEffect(() => {
        restoreSession().finally(() => setReady(true));
    }, []);
    if (!ready)
        return null;
    return (<BrowserRouter>
      <Routes>
        <Route path="/" element={<Start />}/>
        <Route path="/login" element={<Login />}/>                {/* P01 */}
        <Route path="/signup" element={<Signup />}/>
        <Route path="/c/signup" element={<CompanySignup />}/>     {/* C01 */}

        <Route path="/p" element={<Guard role="PERSONAL"><PersonalLayout /></Guard>}>
          <Route index element={<Home />}/>                                   {/* P02 */}
          <Route path="documents" element={<Documents />}/>                   {/* P03 */}
          <Route path="space/importing" element={<SpaceImporting />}/>        {/* P04 */}
          <Route path="space" element={<SpaceMap />}/>                        {/* P05 */}
          <Route path="space/:nodeId" element={<SpaceEdit />}/>               {/* P06 */}
          <Route path="recommend/progress" element={<RecommendProgress />}/>  {/* P07 · P08 */}
          <Route path="recommend" element={<RecommendResult />}/>             {/* P09 */}
          <Route path="postings/:postingId" element={<PostingDetail />}/>     {/* P10 */}
          <Route path="cover-letter" element={<CoverLetter />}/>              {/* P11 */}
          <Route path="analyses/:analysisId" element={<EvidencePage />}/>     {/* P12 */}
          <Route path="compare" element={<Compare />}/>                       {/* P13 */}
          <Route path="apply/:postingId" element={<Apply />}/>                {/* P14 */}
          <Route path="applications" element={<Applications />}/>             {/* P15 */}
        </Route>

        <Route path="/c" element={<Guard role="COMPANY"><CompanyLayout /></Guard>}>
          <Route index element={<CompanyHome />}/>                            {/* C02 */}
          <Route path="postings/new" element={<PostingNew />}/>               {/* C03 */}
          <Route path="applicants" element={<Applicants />}/>                 {/* C04 */}
          <Route path="applications/:applicationId" element={<Submission />}/>{/* C05 */}
        </Route>

        <Route path="/a" element={<Guard role="ADMIN"><AdminLayout /></Guard>}>
          <Route index element={<Dashboard />}/>                              {/* A01 */}
          <Route path="companies" element={<Companies />}/>                   {/* A02 */}
          <Route path="reports" element={<Reports />}/>                       {/* A03 */}
          <Route path="applications" element={<AdminApplications />}/>        {/* A05 */}
          <Route path="queue" element={<Queue />}/>                           {/* A06 */}
        </Route>
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>
    </BrowserRouter>);
}
