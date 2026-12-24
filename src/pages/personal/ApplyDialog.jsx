import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { rateColor, submitApplication } from '../../api/api';
import { MessageSlot, StableLabel } from '../../components/ui';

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

    // 값이 없으면 "-"로 표시한다.
    const rate = comparison.matchRate == null ? '-' : `${Math.round(Number(comparison.matchRate))}%`;
    const count = value => (value == null ? '-' : value);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-title"
            className="pd-dialog"
            onClick={close}
            onKeyDown={event => { if (event.key === 'Escape') close(); }}
        >
            <form
                className="pd-dialog-box"
                onClick={event => event.stopPropagation()}
                onSubmit={submit}
            >
                <h3 id="apply-title">이 결과로 지원할까요?</h3>
                <p className="pd-dialog-note">
                    제출하면 지금의 매칭 결과가 그대로 고정되고, 취소하거나 다시 지원할 수 없어요.
                </p>

                <div className="pd-dialog-posting">
                    <div>
                        <div className="small muted">{posting.orgName || '기업'}</div>
                        <b>{posting.title || '-'}</b>
                    </div>
                    <div className="pd-dialog-rate">
                        <b style={{ color: rateColor(comparison.matchRate) }}>{rate}</b>
                        <small>충족 {count(comparison.matchedCount)} / 평가 {count(comparison.evaluatedCount)}</small>
                    </div>
                </div>

                <div className="pd-dialog-sub">비교에 쓴 자료</div>
                <div className="pf-picked" style={{ marginTop: 6 }}>
                    {comparison.selectedVersions.length ? comparison.selectedVersions.map(version => (
                        <span key={version.versionId}>
                            {version.title || '-'}{version.versionNo != null && ` v${version.versionNo}`}
                        </span>
                    )) : <span>-</span>}
                </div>

                <label className="pd-dialog-agree">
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

                <div className="pd-dialog-acts">
                    <button type="button" className="btn pf-btn" disabled={sending} onClick={close}>취소</button>
                    <button type="submit" className="btn primary pf-btn" disabled={!agreed || sending}>
                        <StableLabel labels={['지원하기', '제출 중…']} current={sending ? '제출 중…' : '지원하기'} />
                    </button>
                </div>
            </form>
        </div>
    );
}
