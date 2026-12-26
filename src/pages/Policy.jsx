import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from '../components/ui';
import './policy.css';

// 팀이 아직 정하지 않은 값 — null이면 화면에 '확정 전'으로 나온다. 정해지면 여기에 글자로 넣는다
const VALUES = {
    termsEffectiveDate: '2026-12-22', // 이용약관 시행일
    privacyEffectiveDate: '2026-12-25', // 개인정보 처리방침 시행일
    teamEmail: 'officialproofcompany@gmail.com', // 문의 · 개인정보 요청을 받을 팀 이메일
    privacyOfficer: '최윤성', // 개인정보 보호책임자 이름
    applicationRetention: '제출한 날부터 90일', // 지원에 쓴 자료와 제출본 보관 기간
    deleteDeadline: '종료일로부터 90일', // 프로젝트가 끝난 뒤 개인정보를 지우는 기한 (예: 종료일로부터 ○일)
    geminiLocation: 'Google 또는 대리인의 시설이 있는 국가(미국 등)', // Gemini API가 정보를 처리하는 나라
    firebaseLocation: 'Google 또는 대리인의 시설이 있는 국가(미국 등)', // Firebase가 정보를 처리하는 나라
    mailService: 'Google (Gmail)', // 인증 메일을 보내는 서비스 이름
    mailLocation: 'Google 또는 대리인의 시설이 있는 국가(미국 등)', // 메일 서비스가 정보를 처리하는 나라
    geminiDataUse: 'Gemini API는 무료로 이용하고 있어, Google이 보낸 내용과 답변을 제품과 AI 기술 개선에 사용할 수 있고 사람이 검토할 수도 있습니다. 악용을 확인하기 위해 55일 동안 보관합니다. 올리는 자료, 챗봇 대화, 모의 면접 답변에서 이름, 연락처, 주소처럼 본인을 알아볼 수 있는 정보는 지워 주세요.', // Gemini의 보관 기간과 학습 이용 여부
};

// 정해진 값은 그대로, 아직이면 '확정 전' 표시. label은 문장 안에서 무엇이 확정 전인지 알려 줄 때 쓴다
function Value({ name, label }) {
    return VALUES[name] ?? <span className="badge b-yellow">{label ? `${label} 확정 전` : '확정 전'}</span>;
}

function Section({ title, children }) {
    return (
        <section>
            <h2>{title}</h2>
            {children}
        </section>
    );
}

// 좁은 화면에서는 표 안에서만 가로로 스크롤된다
function PolicyTable({ label, head, rows, wide }) {
    return (
        <div className="pf-policy-table" role="region" aria-label={label} tabIndex={0}>
            <table className={wide ? 'table wide' : 'table'}>
                <thead>
                    <tr>{head.map(name => <th key={name} scope="col">{name}</th>)}</tr>
                </thead>
                <tbody>
                    {rows.map(([first, ...rest]) => (
                        <tr key={first.key ?? first}>
                            <th scope="row">{first}</th>
                            {rest.map((cell, index) => <td key={head[index + 1]}>{cell}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function PolicyPage({ title, dateName, children }) {
    // 다른 화면 아래쪽의 링크로 들어와도 제목부터 보이게 한다
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    return (
        <div className="shell pf-policy">
            <header className="pf-policy-bar">
                <div className="container">
                    <Link to="/" aria-label="PROOF 홈"><Logo /></Link>
                    <nav aria-label="약관과 처리방침">
                        <NavLink to="/terms">이용약관</NavLink>
                        <NavLink to="/privacy">개인정보 처리방침</NavLink>
                    </nav>
                </div>
            </header>

            <main className="main">
                <article className="container card">
                    <h1>{title}</h1>
                    <p className="pf-policy-date">시행일: <Value name={dateName} /></p>
                    <p className="pf-policy-note">프루프는 학생 팀 프로젝트로 운영하는 서비스입니다.</p>
                    {children}
                </article>
            </main>
        </div>
    );
}

export function Terms() {
    return (
        <PolicyPage title="프루프 이용약관" dateName="termsEffectiveDate">
            <Section title="1. 목적">
                <p>이 약관은 프루프랩(이하 &quot;팀&quot;)이 정규 프로젝트로 운영하는 프루프(이하 &quot;서비스&quot;)를 이용할 때 팀과 회원의 권리와 의무를 정합니다.</p>
            </Section>

            <Section title="2. 서비스 내용">
                <ul>
                    <li>채용공고 검색과 관심 공고 저장</li>
                    <li>올린 자료를 바탕으로 한 공고 추천과 요건 비교</li>
                    <li>자기소개서 첨삭</li>
                    <li>지원한 공고의 AI 모의 면접</li>
                    <li>공고 지원과 제출본 전달</li>
                    <li>기업 회원의 공고 등록과 지원자 확인</li>
                    <li>이용 안내 챗봇과 알림</li>
                </ul>
                <p>서비스는 교육 목적으로 무료로 운영하며, 정해진 시간에만 열릴 수 있습니다.</p>
            </Section>

            <Section title="3. 회원가입">
                <ul>
                    <li>이메일 인증을 거치거나 Google · GitHub 계정으로 가입합니다.</li>
                    <li>기업 회원은 사업자등록증을 내고 국세청 사업자 정보 확인을 거칩니다. 확인되면 바로 승인되고, 국세청 조회를 할 수 없을 때는 관리자가 확인한 뒤 승인합니다.</li>
                    <li>다른 사람의 정보로 가입하거나 거짓 정보를 등록하면 이용을 제한할 수 있습니다.</li>
                </ul>
            </Section>

            <Section title="4. 회원의 의무">
                <p>회원은 다음 행동을 하지 않습니다.</p>
                <ul>
                    <li>다른 사람의 계정이나 자료를 허락 없이 사용하는 것</li>
                    <li>거짓 경력이나 거짓 공고를 올리는 것</li>
                    <li>다른 사람의 권리를 침해하거나 법을 어기는 자료를 올리는 것</li>
                    <li>서비스 운영을 방해하는 것</li>
                </ul>
            </Section>

            <Section title="5. 올린 자료의 권리">
                <ul>
                    <li>회원이 올린 자료의 권리는 회원에게 있습니다.</li>
                    <li>팀은 추천 · 첨삭 · 지원 · 모의 면접처럼 회원이 요청한 기능을 제공하는 데 필요한 범위에서만 자료를 사용합니다.</li>
                    <li>공고에 지원하면 그때의 분석 결과가 제출본으로 고정되고, 해당 기업이 볼 수 있습니다. 제출본에는 올린 자료에서 뽑은 근거 문장이 들어갑니다.</li>
                </ul>
            </Section>

            <Section title="6. AI 결과에 대한 안내">
                <ul>
                    <li>추천, 요건 비교, 첨삭, 챗봇 답변, 모의 면접의 질문과 채점 결과는 AI가 만든 참고 자료이며 틀릴 수 있습니다.</li>
                    <li>매칭률과 모의 면접 점수는 합격 가능성이 아닙니다.</li>
                    <li>제출하기 전에 내용을 직접 확인해 주세요.</li>
                </ul>
            </Section>

            <Section title="7. 공고 정보">
                <p>외부에서 가져온 공고는 원문과 다르거나 이미 마감됐을 수 있습니다. 지원하기 전에 원문을 확인해 주세요. 채용 여부와 조건은 회원과 기업 사이에서 정해지며, 팀은 채용 결과를 보장하지 않습니다.</p>
            </Section>

            <Section title="8. 신고와 이용 제한">
                <p>약관을 어긴 공고나 내용은 신고할 수 있습니다. 관리자가 확인한 뒤 공고를 내리거나 이용을 제한할 수 있습니다.</p>
            </Section>

            <Section title="9. 서비스 변경과 종료">
                <p>프로젝트 일정에 따라 서비스를 바꾸거나 끝낼 수 있습니다. 미리 알릴 수 있는 경우 화면에 알립니다.</p>
            </Section>

            <Section title="10. 책임의 범위">
                <p>팀은 고의나 중대한 잘못이 없는 한, 무료 서비스 이용으로 생긴 손해에 대해 관련 법이 허용하는 범위에서 책임을 지지 않습니다.</p>
            </Section>

            <Section title="11. 약관 변경">
                <p>약관을 바꿀 때는 시행 7일 전에 화면에 알립니다. 회원에게 불리한 변경은 30일 전에 알립니다.</p>
            </Section>

            <Section title="12. 준거법과 문의">
                <p>이 약관은 대한민국 법을 따릅니다.</p>
                <p>문의: <Value name="teamEmail" label="팀 이메일" /></p>
            </Section>
        </PolicyPage>
    );
}

export function Privacy() {
    return (
        <PolicyPage title="프루프 개인정보 처리방침" dateName="privacyEffectiveDate">
            <p>프루프랩(이하 &quot;팀&quot;)은 프루프를 운영하면서 회원의 개인정보를 아래와 같이 처리합니다.</p>

            <Section title="1. 처리하는 정보와 목적">
                <PolicyTable
                    wide
                    label="처리하는 정보와 목적"
                    head={['구분', '항목', '목적']}
                    rows={[
                        ['회원가입 · 로그인', '이메일, 이름, 비밀번호(암호화해 저장)', '본인 확인, 계정 관리'],
                        ['소셜 로그인', 'Google · GitHub 계정 번호, 이메일, 이름', '소셜 계정으로 로그인'],
                        ['기업 회원', '회사명, 사업자등록번호, 업종, 사업자등록증 파일, 대표자명과 개업일자(확인에만 쓰고 따로 저장하지 않음)', '기업 확인과 가입 승인'],
                        ['올린 자료', '이력서 · 자기소개서 · 포트폴리오 파일과 그 안의 내용, GitHub 저장소 주소, 정리한 경험', '공고 추천, 요건 비교, 첨삭, 모의 면접 질문 만들기'],
                        ['지원', '지원한 공고, 제출본, 분석 결과, 진행 상태', '기업에 지원 내용 전달'],
                        ['모의 면접', '질문, 답변 글, 점수와 피드백, 답변을 녹음한 음성(글로 바꾸는 데만 쓰고 저장하지 않음)', '면접 연습, 답변 채점과 피드백'],
                        ['신고', '신고 대상, 사유, 메모', '신고 처리'],
                        ['알림', '기기 푸시 토큰, 기기 종류', '앱 알림 보내기'],
                        ['이용 기록', '접속, 공고 검색 · 조회 · 관심 저장 등 행동의 종류와 시각', '이용이 뜸해진 회원 파악, 안내 알림'],
                        ['챗봇', '입력한 질문과 대화 내용', '답변 만들기'],
                    ]}
                />
                <p>올리는 자료에는 주민등록번호, 건강 정보처럼 서비스에 필요 없는 정보를 넣지 말아 주세요. 자료 안의 개인정보를 자동으로 가리지 않습니다.</p>
            </Section>

            <Section title="2. 이용 기록을 이용한 자동 분석">
                <ul>
                    <li>개인 회원의 최근 이용 기록으로 이용이 뜸해질 가능성을 하루 한 번 계산합니다.</li>
                    <li>계산 방법을 개선하려고 접속 · 이용 횟수를 통계로 학습에 쓰며, 이때 회원 번호는 알아볼 수 없는 값으로 바꿉니다.</li>
                    <li>안내 알림의 효과를 확인하려고 일부 회원에게는 알림을 보내지 않을 수 있습니다.</li>
                    <li>결과는 관리자가 확인하며, 안내 알림을 보낼 회원을 고르는 데만 씁니다.</li>
                    <li>공고 추천, 지원, 채용 결과에는 쓰지 않으며 기업에 제공하지 않습니다.</li>
                </ul>
            </Section>

            <Section title="3. 보관 기간">
                <PolicyTable
                    label="보관 기간"
                    head={['정보', '기간']}
                    rows={[
                        ['회원 정보', '탈퇴를 요청해 처리할 때까지'],
                        ['올린 자료', '회원이 삭제할 때까지. 삭제하면 원본 파일과 분석 결과도 지웁니다'],
                        ['지원에 쓴 자료와 제출본', <><Value name="applicationRetention" />. 지원에 쓴 자료는 화면에서 바로 삭제할 수 없습니다</>],
                        ['모의 면접 질문 · 답변 · 결과', '지원 내역을 지울 때 함께 지웁니다. 녹음한 음성은 저장하지 않습니다'],
                        ['이용 기록 · 이탈 가능성 점수', '90일'],
                        ['이탈 분석을 개선하는 데 쓰는 이용 통계', '1년. 회원 번호를 알아볼 수 없는 값으로 바꾸고, 접속 · 이용 횟수와 28일 동안 접속하지 않았는지만 남깁니다'],
                        ['그 밖의 정보', '프로젝트가 끝날 때까지'],
                    ]}
                />
                <p>프로젝트가 끝나면 <Value name="deleteDeadline" label="기한" /> 안에 모든 개인정보를 지웁니다. 법에서 보관하도록 정한 정보는 그 기간 동안 따로 보관합니다.</p>
            </Section>

            <Section title="4. 다른 사람에게 제공">
                <p>회원이 공고에 지원하면 이름, 제출 일시, 진행 상태, 매칭률, 요건별 판정 결과, 올린 자료에서 뽑은 근거 문장을 해당 공고의 기업에 제공합니다. 올린 파일 원본과 모의 면접 내용은 기업에 제공하지 않습니다. 그 밖에는 회원의 동의나 법에 따른 요구 없이 제공하지 않습니다.</p>
            </Section>

            <Section title="5. 외부 서비스 이용과 국외 이전">
                <PolicyTable
                    wide
                    label="외부 서비스 이용과 국외 이전"
                    head={['받는 곳', '맡기는 일', '전달되는 정보', '위치']}
                    rows={[
                        ['Amazon Web Services', '서버 · 데이터베이스 · 파일 보관', '1번의 저장 정보', '한국(서울)'],
                        ['Google (Gemini API)', '문서 내용 읽기, 첨삭, 챗봇 답변, 모의 면접(질문 만들기 · 읽어 주기, 답변 받아쓰기 · 채점)', '올린 문서와 자기소개서 내용, 사업자등록증 파일, 챗봇 대화, 모의 면접 질문과 답변, 답변을 녹음한 음성', <Value key="location" name="geminiLocation" />],
                        ['국세청 (사업자등록정보 조회)', '사업자 정보 확인', '사업자등록번호, 대표자명, 개업일자', '한국'],
                        ['Google (Firebase)', '앱 알림 전송', '푸시 토큰, 알림 내용', <Value key="location" name="firebaseLocation" />],
                        [<Value key="mail" name="mailService" label="메일 서비스" />, '인증 메일 전송', '이메일, 인증번호', <Value key="location" name="mailLocation" />],
                    ]}
                />
                <ul>
                    <li>국외로 보내는 정보는 해당 기능을 쓸 때 암호화된 통신으로 전달됩니다.</li>
                    <li>받는 곳의 보관 기간과 학습 이용 여부: <Value name="geminiDataUse" /></li>
                    <li>원하지 않으면 해당 기능을 쓰지 않을 수 있지만, 문서 분석 · 첨삭 · 챗봇 · 모의 면접은 이용할 수 없습니다. 모의 면접에서 마이크를 쓰지 않고 글로 답하면 음성은 전달되지 않습니다.</li>
                </ul>
            </Section>

            <Section title="6. 회원의 권리">
                <p>회원은 자신의 개인정보를 보거나, 고치거나, 지우거나, 처리를 멈추도록 요청할 수 있습니다.</p>
                <ul>
                    <li>올린 자료: 자료 화면에서 직접 수정하거나 삭제</li>
                    <li>회원 탈퇴와 그 밖의 요청: 팀 이메일(<Value name="teamEmail" />)로 요청. 본인 확인 후 10일 안에 답합니다</li>
                </ul>
            </Section>

            <Section title="7. 브라우저에 저장하는 정보">
                <p>로그인 유지와 화면 설정을 위해 브라우저 저장소를 사용합니다. 광고 추적에는 쓰지 않습니다. 브라우저 설정에서 지울 수 있으며, 지우면 다시 로그인해야 합니다.</p>
            </Section>

            <Section title="8. 안전하게 지키는 방법">
                <ul>
                    <li>비밀번호는 원래 값을 알 수 없게 암호화해 저장합니다.</li>
                    <li>관리자 · 기업 · 개인 회원의 권한을 나누어 접근을 제한합니다.</li>
                </ul>
            </Section>

            <Section title="9. 만 18세 미만">
                <p>만 18세 미만은 가입할 수 없습니다.</p>
            </Section>

            <Section title="10. 개인정보 보호책임자와 문의">
                <ul>
                    <li>책임자: <Value name="privacyOfficer" /></li>
                    <li>연락처: <Value name="teamEmail" label="팀 이메일" /></li>
                    <li>다른 상담 기관: 개인정보침해신고센터 (국번 없이 118), 개인정보분쟁조정위원회 (1833-6972)</li>
                </ul>
            </Section>

            <Section title="11. 변경 안내">
                <p>내용을 바꿀 때는 시행 7일 전에 화면에 알립니다.</p>
            </Section>
        </PolicyPage>
    );
}
