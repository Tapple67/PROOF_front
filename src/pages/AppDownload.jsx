import { useEffect, useState } from 'react';
import { PageHead } from '../components/ui';
import { APP_FILE, APP_INFO } from '../api/app';
import './app-download.css';

// 앱 내려받기 — 파일과 버전 정보는 화면과 같은 S3의 app 폴더에 있다.
// 새 APK는 그 폴더의 두 파일만 바꾸면 되고 화면을 다시 배포하지 않아도 된다
export default function AppDownload() {
    const [info, setInfo] = useState(null);

    useEffect(() => {
        let active = true;
        fetch(APP_INFO, { cache: 'no-store' })
            .then(res => (res.ok ? res.json() : null))
            .then(data => { if (active) setInfo(data); })
            .catch(() => {
                // 버전 정보를 못 읽어도 내려받기는 할 수 있다
            });
        return () => { active = false; };
    }, []);

    return (
        <>
            <PageHead title="앱 내려받기" desc="휴대폰에 프루프 앱을 설치하고 관심 공고의 마감 알림을 받아 보세요" />
            <section className="pf-card app-get">
                <div>
                    <h2>프루프 안드로이드 앱</h2>
                    <p>안드로이드 7.0 이상에서 쓸 수 있어요. 아이폰용 앱은 아직 없어요.</p>
                    {info && <p className="small muted">버전 {info.version} · {info.sizeMb}MB · {info.date}</p>}
                </div>
                <a className="btn primary pf-strong" href={APP_FILE} download="proof.apk">앱 내려받기</a>
            </section>
            <section className="pf-card">
                <h2>설치 방법</h2>
                <ol className="app-steps">
                    <li>휴대폰으로 이 화면을 열고 <b>앱 내려받기</b>를 눌러요. PC에서 보고 있다면 QR 코드를 휴대폰으로 찍어 접속하세요.</li>
                    <li>내려받은 <b>proof.apk</b> 파일을 열어요. 설치를 허용할지 물으면 지금 쓰는 브라우저를 허용해 주세요.</li>
                    <li><b>설치</b>를 누르고, 앱을 열어 같은 계정으로 로그인해요.</li>
                </ol>
                <p className="small muted">구글 플레이에 올린 앱이 아니어서 설치할 때 경고가 나올 수 있어요.</p>
            </section>
        </>
    );
}
