// 프구리: assets/raccoon_full.svg를 부위별로 나누고 팔을 붙인 그림. 동작은 landing.css의 [data-act]에 있다
// act: wave 손 흔들기, stack 서류 이고 비틀비틀, point 지시봉, lens 돋보기, nap 졸기, plane 종이비행기, dance 춤

const PLANE = (
    <>
        <path d="M-70 -34 L90 0 L-70 38 L-44 4 Z" fill="#fff" stroke="#0873b0" strokeWidth="9" strokeLinejoin="round" />
        <path d="M-44 4 L90 0" stroke="#0873b0" strokeWidth="9" />
    < />
);

const SHEETS = [['#5BB0E4', 290], ['#F3F7FB', 260], ['#FFD66B', 280], ['#F3F7FB', 240]]; // 색, 너비

// 머리와 함께 움직이는 것
const ON_HEAD = {
    stack: SHEETS.map(([color, width], i) => (
        <rect key={i} className="pf-ld-sheet" style={{ '--n': i + 1 }} x={500 - width / 2} y={122 - i * 46} width={width} height="42" rx="8" fill={color} stroke="#2B5F82" strokeWidth="7" />
    )),
    nap: (
        <>
            <g className="pf-ld-shut" stroke="#fff" strokeWidth="13" strokeLinecap="round" fill="none">
                <path d="M275 492 Q345 545 415 492" />
                <path d="M585 492 Q655 545 725 492" />
            </g>
            <circle className="pf-ld-snot" cx="556" cy="650" r="50" fill="#cfeafb" fillOpacity=".85" stroke="#5BB0E4" strokeWidth="6" />
        < />
    ),
};

// 오른쪽 손에 든 것
const IN_HAND = {
    point: (
        <>
            <path d="M0 120V390" stroke="#8a5a2b" strokeWidth="15" strokeLinecap="round" />
            <circle cy="392" r="16" fill="#e5484d" />
        < />
    ),
    lens: (
        <>
            <path d="M0 130V205" stroke="#8a5a2b" strokeWidth="26" strokeLinecap="round" />
            <circle cy="325" r="128" fill="#9fd4f5" fillOpacity=".22" stroke="#0F3A5C" strokeWidth="20" />
        < />
    ),
    nap: (
        <g transform="translate(0 130) rotate(28)">
            <path d="M-15 -80H15V70H-15Z" fill="#FFD66B" />
            <path d="M-15 70H15L0 104Z" fill="#f3dcc0" />
            <path d="M-5 92H5L0 104Z" fill="#1b2a38" />
            <path d="M-15 -80H15V-102H-15Z" fill="#F08AA3" />
        </g>
    ),
    plane: <g className="pf-ld-held" transform="translate(4 158) rotate(98)">{PLANE}</g>,
};

// 몸 밖에 있는 것
const BESIDE = {
    nap: (
        <>
            <path d="M690 945H880L910 975H670Z" fill="#fff" stroke="#b9c7d4" strokeWidth="7" strokeLinejoin="round" />
            <g fill="#0873b0" fontWeight="900" fontFamily="sans-serif">
                <text className="pf-ld-z" x="820" y="250" fontSize="110">Z</text>
                <text className="pf-ld-z" x="900" y="160" fontSize="80">z</text>
            </g>
        < />
    ),
    plane: <g className="pf-ld-fly">{PLANE}</g>,
};

// 어깨가 (0, 0), 손이 (0, 130)
function Arm({ side, x, children }) {
    return (
        <g transform={`translate(${x} 795)`}>
            <g className={side === 'left' ? 'pf-ld-la' : 'pf-ld-ra'}>
                <path d="M0 0V88" stroke="#2C5476" strokeWidth="58" strokeLinecap="round" />
                <path d="M-27 100H27" stroke="#F3F7FB" strokeWidth="14" strokeLinecap="round" />
                {children}
                <circle cy="130" r="35" fill="#2B5F82" />
            </g>
        </g>
    );
}

export default function Raccoon({ act }) {
    return (
        <div className="pf-ld-pg" data-act={act}>
            <svg viewBox="110 70 800 910" aria-hidden="true">
                <defs>
                    <clipPath id={`pf-ld-body-${act}`}><ellipse cx="500" cy="840" rx="150" ry="120" /></clipPath>
                    <clipPath id={`pf-ld-tail-${act}`}><ellipse rx="85" ry="125" /></clipPath>
                </defs>
                <g className="pf-ld-all">
                    {/* 꼬리 */}
                    <g className="pf-ld-tail">
                        <g transform="translate(705 815) rotate(30)">
                            <ellipse cx="0" cy="0" rx="85" ry="125" fill="#B3C4D8" />
                            <g clipPath={`url(#pf-ld-tail-${act})`} fill="#2B5F82">
                                <rect x="-130" y="-135" width="260" height="40" />
                                <rect x="-130" y="-55" width="260" height="28" />
                                <rect x="-130" y="12" width="260" height="28" />
                                <rect x="-130" y="80" width="260" height="50" />
                            </g>
                        </g>
                    </g>
                    {/* 몸과 정장 */}
                    <ellipse cx="500" cy="840" rx="150" ry="120" fill="#B3C4D8" />
                    <ellipse cx="500" cy="858" rx="95" ry="82" fill="#F3F7FB" />
                    <g clipPath={`url(#pf-ld-body-${act})`}>
                        <rect x="340" y="700" width="320" height="280" fill="#1F3F5C" />
                        <path d="M440 720 L500 870 L560 720 Z" fill="#FFFFFF" />
                        <path d="M440 720 L470 800 L432 810 L500 905 L420 760 Z" fill="#2C5476" />
                        <path d="M560 720 L530 800 L568 810 L500 905 L580 760 Z" fill="#2C5476" />
                        <path d="M462 722 L500 760 L478 775 Z M538 722 L500 760 L522 775 Z" fill="#F3F7FB" />
                    </g>
                    {/* 넥타이와 단추 */}
                    <path d="M486 752 L514 752 L508 772 L492 772 Z" fill="#0A84C8" />
                    <path d="M492 772 L508 772 L522 858 L500 880 L478 858 Z" fill="#0A84C8" />
                    <g stroke="#5BB0E4" strokeWidth="5">
                        <path d="M486 800 L516 790 M483 825 L519 815 M482 850 L520 840" />
                    </g>
                    <circle cx="500" cy="900" r="6" fill="#FFD66B" />
                    <circle cx="500" cy="925" r="6" fill="#FFD66B" />
                    {/* 발 */}
                    <ellipse cx="410" cy="940" rx="58" ry="40" fill="#2B5F82" />
                    <ellipse cx="590" cy="940" rx="58" ry="40" fill="#2B5F82" />
                    <g fill="#F7B6C6">
                        <ellipse cx="410" cy="948" rx="21" ry="14" />
                        <circle cx="385" cy="926" r="8" />
                        <circle cx="410" cy="919" r="8" />
                        <circle cx="435" cy="926" r="8" />
                        <ellipse cx="590" cy="948" rx="21" ry="14" />
                        <circle cx="565" cy="926" r="8" />
                        <circle cx="590" cy="919" r="8" />
                        <circle cx="615" cy="926" r="8" />
                    </g>
                    {/* 머리 */}
                    <g className="pf-ld-head">
                        <g transform="rotate(-7 500 470)">
                            <ellipse cx="240" cy="215" rx="100" ry="105" fill="#B3C4D8" transform="rotate(-15 240 215)" />
                            <ellipse cx="760" cy="215" rx="100" ry="105" fill="#B3C4D8" transform="rotate(15 760 215)" />
                            <ellipse cx="248" cy="226" rx="58" ry="62" fill="#2B5F82" transform="rotate(-15 248 226)" />
                            <ellipse cx="752" cy="226" rx="58" ry="62" fill="#2B5F82" transform="rotate(15 752 226)" />
                            <ellipse cx="252" cy="234" rx="32" ry="36" fill="#F7B6C6" transform="rotate(-15 252 234)" />
                            <ellipse cx="748" cy="234" rx="32" ry="36" fill="#F7B6C6" transform="rotate(15 748 234)" />
                            <g fill="#B3C4D8">
                                <circle cx="170" cy="545" r="58" />
                                <circle cx="160" cy="480" r="46" />
                                <circle cx="198" cy="605" r="48" />
                                <circle cx="830" cy="545" r="58" />
                                <circle cx="840" cy="480" r="46" />
                                <circle cx="802" cy="605" r="48" />
                            </g>
                            <path d="M500 155 C770 155 880 310 880 485 C880 660 730 735 500 735 C270 735 120 660 120 485 C120 310 230 155 500 155 Z" fill="#B3C4D8" />
                            <path d="M490 165 C470 110 520 85 545 115 C525 110 505 125 520 160 Z" fill="#B3C4D8" />
                            <path d="M500 430 C705 430 810 505 810 590 C810 680 690 722 500 722 C310 722 190 680 190 590 C190 505 295 430 500 430 Z" fill="#F3F7FB" />
                            <ellipse cx="340" cy="478" rx="140" ry="120" fill="#2B5F82" transform="rotate(-12 340 478)" />
                            <ellipse cx="660" cy="478" rx="140" ry="120" fill="#2B5F82" transform="rotate(12 660 478)" />
                            <path d="M405 400 Q500 432 595 400 L605 515 Q548 505 500 545 Q452 505 395 515 Z" fill="#2B5F82" />
                            {/* 눈 */}
                            <g className="pf-ld-eye1">
                                <circle cx="345" cy="488" r="100" fill="#FFFFFF" />
                                <circle cx="352" cy="500" r="87" fill="#0E3654" />
                                <ellipse cx="356" cy="532" rx="64" ry="48" fill="#22608A" />
                                <ellipse cx="358" cy="552" rx="40" ry="22" fill="#4FA3D9" />
                                <path d="M318 455 C305 435 276 440 276 464 C276 486 318 508 318 508 C318 508 360 486 360 464 C360 440 331 435 318 455 Z" fill="#FFFFFF" />
                                <circle cx="390" cy="535" r="14" fill="#FFFFFF" />
                                <circle cx="372" cy="566" r="6" fill="#FFFFFF" />
                                <path d="M383 450 l6 14 14 6 -14 6 -6 14 -6 -14 -14 -6 14 -6 Z" fill="#FFFFFF" />
                            </g>
                            <g className="pf-ld-eye2">
                                <circle cx="655" cy="488" r="100" fill="#FFFFFF" />
                                <circle cx="648" cy="500" r="87" fill="#0E3654" />
                                <ellipse cx="644" cy="532" rx="64" ry="48" fill="#22608A" />
                                <ellipse cx="642" cy="552" rx="40" ry="22" fill="#4FA3D9" />
                                <path d="M618 455 C605 435 576 440 576 464 C576 486 618 508 618 508 C618 508 660 486 660 464 C660 440 631 435 618 455 Z" fill="#FFFFFF" />
                                <circle cx="690" cy="535" r="14" fill="#FFFFFF" />
                                <circle cx="672" cy="566" r="6" fill="#FFFFFF" />
                                <path d="M683 450 l6 14 14 6 -14 6 -6 14 -6 -14 -14 -6 14 -6 Z" fill="#FFFFFF" />
                            </g>
                            <ellipse cx="300" cy="625" rx="62" ry="38" fill="#F7B6C6" />
                            <ellipse cx="700" cy="625" rx="62" ry="38" fill="#F7B6C6" />
                            <g stroke="#EE8FA8" strokeWidth="6" strokeLinecap="round">
                                <path d="M282 632 l12 -20 M306 632 l12 -20" />
                                <path d="M682 632 l12 -20 M706 632 l12 -20" />
                            </g>
                            <path d="M482 610 Q500 598 518 610 Q516 626 500 630 Q484 626 482 610 Z" fill="#2B5F82" />
                            <ellipse cx="494" cy="608" rx="6" ry="3" fill="#FFFFFF" opacity="0.8" />
                            <path d="M466 640 Q483 662 500 640 Q517 662 534 640" stroke="#2B5F82" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                            <path className="pf-ld-mouth" d="M486 652 Q500 690 514 652 Q500 660 486 652 Z" fill="#F08AA3" />
                            {ON_HEAD[act]}
                        </g>
                    </g>
                    {/* 팔 */}
                    <Arm side="left" x={385} />
                    <Arm side="right" x={615}>
                        {IN_HAND[act]}
                    </Arm>
                </g>
                {BESIDE[act]}
            </svg>
        </div>
    );
}
