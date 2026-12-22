import { useState } from 'react';
import { Link } from 'react-router-dom';

const ITEMS = [
    { key: 'age', text: '만 18세 이상이에요.' },
    { key: 'terms', text: '이용약관에 동의해요.', to: '/terms' },
    { key: 'privacy', text: '개인정보 수집 · 이용에 동의해요.', to: '/privacy' },
];

// 가입 화면의 필수 동의 — 세 가지를 모두 체크했는지만 onChange로 알려 준다 (서버에는 저장하지 않는다)
export default function PolicyAgreement({ onChange }) {
    const [checked, setChecked] = useState({});

    const toggle = key => event => {
        const next = { ...checked, [key]: event.target.checked };
        setChecked(next);
        onChange(ITEMS.every(item => next[item.key]));
    };

    return (
        <div role="group" aria-label="필수 동의" className="small" style={{ margin: '4px 0 14px' }}>
            {ITEMS.map(({ key, text, to }) => (
                <div key={key} className="row" style={{ gap: 8, padding: '4px 0' }}>
                    <label className="row" style={{ gap: 8, flex: 1, cursor: 'pointer' }}>
                        <input type="checkbox" name={`agree-${key}`} checked={!!checked[key]} onChange={toggle(key)} />
                        <span>{text} (필수)</span>
                    </label>
                    {/* 입력하던 내용이 사라지지 않게 새 탭으로 연다 */}
                    {to && <Link to={to} target="_blank" rel="noopener" className="muted" aria-label={key === 'terms' ? '이용약관 보기' : '개인정보 처리방침 보기'}>보기</Link>}
                </div>
            ))}
        </div>
    );
}
