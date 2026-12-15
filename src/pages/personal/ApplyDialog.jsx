import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitApplication } from '../../api/api';
import { MessageSlot, Rate, StableLabel } from '../../components/ui';

// 제출할 매칭 결과를 확인하고 동의한 뒤 공고에 지원한다.
export default function ApplyDialog({ posting, comparison, onClose }) {
    const navigate = useNavigate();
    const [agreed, setAgreed] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');

    const close = () => {
        if (!sending) onClose();
    };

    async function submit(event) {
        event.preventDefault();
        if (!agreed || sending) return;
        setSending(true);
        setError('');

        try {
            await submitApplication(posting.id, comparison.analysisId);
            navigate('/p/applications?done=1');
        } catch (failure) {
            setError(failure.message || '지원하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
            setSending(false);
        }
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-title"
            onClick={close}
            onKeyDown={event => { if (event.key === 'Escape') close(); }}
            style={{
                position: 'fixed', inset: 0, background: 'rgba(15,30,46,.45)',
                display: 'grid', placeItems: 'center', zIndex: 90, padding: 16,
            }}
        >
            <form
                className="card"
                style={{ width: '100%', maxWidth: 440, maxHeight: '100%', overflowY: 'auto', padding: 28 }}
                onClick={event => event.stopPropagation()}
                onSubmit={submit}
            >
                <h3 id="apply-title" style={{ marginBottom: 6 }}>이 결과로 지원할까요?</h3>
                <p className="small muted" style={{ marginBottom: 16 }}>
                    제출하면 지금의 매칭 결과가 그대로 고정되고, 취소하거나 다시 지원할 수 없어요.
                </p>

                <div className="small muted">{posting.orgName || '기업'}</div>
                <b>{posting.title}</b>

                <div className="row" style={{ gap: 12, margin: '14px 0' }}>
                    <Rate value={comparison.matchRate} />
                    <span>충족 {comparison.matchedCount}개 / 평가 {comparison.evaluatedCount}개</span>
                </div>

                <div className="quote" style={{ marginBottom: 16 }}>
                    <div className="small muted">비교에 쓴 자료</div>
                    {comparison.selectedVersions.map(version => (
                        <div key={version.versionId}>{version.title} · v{version.versionNo}</div>
                    ))}
                </div>

                <label className="row small" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                    <input
                        type="checkbox"
                        autoFocus
                        checked={agreed}
                        disabled={sending}
                        onChange={event => setAgreed(event.target.checked)}
                    />
                    <span>내 이름과 매칭률, 요건별 판정과 근거 문장을 기업 담당자가 볼 수 있다는 것에 동의해요.</span>
                </label>

                <MessageSlot lines={2} style={{ margin: '12px 0' }}>
                    {error && <p role="alert" style={{ color: 'var(--red)' }}>{error}</p>}
                </MessageSlot>

                <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button type="button" className="btn" disabled={sending} onClick={close}>취소</button>
                    <button type="submit" className="btn primary" disabled={!agreed || sending}>
                        <StableLabel labels={['지원하기', '제출 중…']} current={sending ? '제출 중…' : '지원하기'} />
                    </button>
                </div>
            </form>
        </div>
    );
}
