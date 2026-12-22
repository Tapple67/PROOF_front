import { useEffect, useRef, useState } from 'react';

// assets/logo.svg의 글자와 두 눈. 눈만 따로 움직이려고 나눠 두었다
const LETTERS_PR = [
    'M48,38H150A115,115 0 0,1 150,268H100V322Q100,352 70,352H48Q18,352 18,322V68Q18,38 48,38ZM100,118V186H148A34,34 0 0,0 148,118Z',
    'M317,38H418A115,115 0 0,1 495,238L532,288Q552,315 526,334L506,348Q480,366 461,340L403,268H370V322Q370,352 340,352H317Q287,352 287,322V68Q287,38 317,38ZM370,118V186H416A34,34 0 0,0 416,118Z',
];
const LETTER_F = 'M1330,38H1513Q1543,38 1543,68V88Q1543,118 1513,118H1382V158H1475Q1505,158 1505,188V198Q1505,228 1475,228H1382V322Q1382,352 1352,352H1330Q1300,352 1300,322V68Q1300,38 1330,38Z';
const EYES = [ // [테두리, 눈동자]
    ['M567,182a166,166 0 1,0 332,0a166,166 0 1,0 -332,0ZM640,182a93,93 0 1,0 186,0a93,93 0 1,0 -186,0Z', 'M711,181a57,57 0 1,0 114,0a57,57 0 1,0 -114,0ZM774,160a16,16 0 1,0 32,0a16,16 0 1,0 -32,0Z'],
    ['M927,182a166,166 0 1,0 332,0a166,166 0 1,0 -332,0ZM1000,182a93,93 0 1,0 186,0a93,93 0 1,0 -186,0Z', 'M1071,181a57,57 0 1,0 114,0a57,57 0 1,0 -114,0ZM1134,160a16,16 0 1,0 32,0a16,16 0 1,0 -32,0Z'],
];

// 이스터에그: OO를 더블클릭하면 다른 글자가 사라지고 눈이 마우스(휴대폰은 누른 곳)를 따라간다. 다시 더블클릭하면 로고로 돌아간다
export default function EyeLogo() {
    const [awake, setAwake] = useState(false);
    const [blink, setBlink] = useState(false);
    const eyes = useRef(null);
    const pointer = useRef([0, 0]);

    const look = () => {
        const [x, y] = pointer.current;
        eyes.current.querySelectorAll('.pf-ld-eye').forEach((eye) => {
            const ring = eye.firstElementChild.getBoundingClientRect();
            const dx = x - ring.left - ring.width / 2;
            const dy = y - ring.top - ring.height / 2;
            const distance = Math.hypot(dx, dy) || 1;
            const move = Math.min(35, distance);
            // 로고의 눈동자는 원래 눈 가운데에서 (35, -1)만큼 떨어져 있다
            eye.lastElementChild.style.transform = `translate(${dx / distance * move - 35}px, ${dy / distance * move + 1}px)`;
        });
    };

    useEffect(() => {
        if (!awake) return undefined;
        const group = eyes.current;
        const follow = (e) => { pointer.current = [e.clientX, e.clientY]; look(); };
        look();
        window.addEventListener('pointermove', follow);
        window.addEventListener('pointerdown', follow);
        return () => {
            window.removeEventListener('pointermove', follow);
            window.removeEventListener('pointerdown', follow);
            group.querySelectorAll('.pf-ld-pupil').forEach((pupil) => { pupil.style.transform = ''; });
        };
    }, [awake]);

    const toggle = (e) => {
        pointer.current = [e.clientX, e.clientY];
        setBlink(true);
        setAwake(!awake);
    };
    // 눈이 자리를 옮긴 뒤 시선을 다시 맞춘다
    const onMoved = (e) => { if (awake && e.target === eyes.current) look(); };

    return (
        <svg className={`pf-ld-wordmark ${awake ? 'pf-ld-awake' : ''}`} viewBox="10 10 1542 348" role="img" aria-label="PROOF">
            <g fill="#0d4b6c">
                <g className="pf-ld-letter">{LETTERS_PR.map((d) => <path key={d} fillRule="evenodd" d={d} />)}</g>
                <g ref={eyes} className={`pf-ld-oo ${blink ? 'pf-ld-blink' : ''}`} onDoubleClick={toggle} onAnimationEnd={() => setBlink(false)} onTransitionEnd={onMoved}>
                    {EYES.map(([ring, pupil]) => (
                        <g key={ring} className="pf-ld-eye">
                            <path fillRule="evenodd" d={ring} />
                            <g className="pf-ld-pupil"><path fillRule="evenodd" d={pupil} /></g>
                        </g>
                    ))}
                    <rect x="567" y="16" width="692" height="332" fill="transparent" />
                </g>
                <g className="pf-ld-letter"><path d={LETTER_F} /></g>
            </g>
        </svg>
    );
}
