import { useState } from 'react';
import { createReport } from '../api/api';
import { MessageSlot, StableLabel } from './ui';

// 신고 사유 — 대상마다 고르기 쉬운 것 몇 가지 (100자 이하)
const REASONS = {
    POSTING: ['마감됐거나 없는 공고예요', '공고 내용이 사실과 달라요', '부적절하거나 불법적인 내용이에요', '기타'],
    ANALYSIS: ['요건 판정이 틀렸어요', '근거가 내 자료와 맞지 않아요', '분석 결과가 이상해요', '기타'],
};

/**
 * 신고 버튼 + 신고 창 — 공고(POSTING) · 분석 결과(ANALYSIS)를 신고한다.
 * 서버 오류(이미 신고함 · 대상 없음 · 남의 분석 결과)는 창 안에 그대로 보여 준다
 */
export function ReportButton({ targetType, targetId, label = '신고' }) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState(REASONS[targetType][0]);
    const [memo, setMemo] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState(null);
    const [done, setDone] = useState(false);
    const close = () => {
        setOpen(false);
        setError(null);
        setDone(false);
        setMemo('');
        setReason(REASONS[targetType][0]);
    };
    const submit = async (e) => {
        e.preventDefault();
        setSending(true);
        setError(null);
        try {
            await createReport({ targetType, targetId, reason, memo: memo.trim() });
            setDone(true);
        } catch (err) {
            setError(err.message);
        } finally {
            setSending(false);
        }
    };
    const what = targetType === 'POSTING' ? '공고' : '분석 결과';
    return (<>
      <button className="btn" onClick={() => setOpen(true)}>{label}</button>
      {open && (<div role="dialog" aria-modal="true" onClick={close}
        style={{ position: 'fixed', inset: 0, background: 'rgba(15,30,46,.45)', display: 'grid', placeItems: 'center', zIndex: 90 }}>
        <form className="card" style={{ width: 420, padding: 28 }} onClick={e => e.stopPropagation()} onSubmit={submit} noValidate>
          <h3 style={{ marginBottom: 6 }}>{what} 신고</h3>
          {done ? (<>
            <p style={{ margin: '12px 0 20px' }}>신고가 접수됐어요. 관리자가 확인한 뒤 처리해요.</p>
            <button type="button" className="btn primary block" onClick={close}>닫기</button>
          </>) : (<>
            <p className="small muted" style={{ marginBottom: 14 }}>관리자가 확인한 뒤 처리해요. 같은 {what}은 처리되기 전까지 한 번만 신고할 수 있어요.</p>
            <div className="field"><label>사유</label>
              <select className="input" value={reason} onChange={e => setReason(e.target.value)}>
                {REASONS[targetType].map(r => <option key={r} value={r}>{r}</option>)}
              </select></div>
            <div className="field"><label>자세한 내용 (선택)</label>
              <textarea className="input" style={{ minHeight: 90 }} value={memo} onChange={e => setMemo(e.target.value)} maxLength={1000}/></div>
            <MessageSlot style={{ marginBottom: 12 }}>{error && <p role="alert" style={{ color: 'var(--red)' }}>{error}</p>}</MessageSlot>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={close}>취소</button>
              <button className="btn danger" disabled={sending}><StableLabel labels={['신고하기', '보내는 중…']} current={sending ? '보내는 중…' : '신고하기'}/></button>
            </div>
          </>)}
        </form>
      </div>)}
    </>);
}
