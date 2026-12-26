import { KIND, rateClass, reqOf } from '../api/api';
import { KindBadge, VerdictBadge } from './ui';
// 근거 화면 스타일 (공고 상세 · 기업 제출본에서 함께 사용)
import '../pages/personal/posting.css';

// 화면마다 다른 결과 모양을 요건 · 판정 · 근거 목록으로 맞춘다.
function normalize(r, submitted, sourceOf) {
    // 공고 매칭 결과: 요건마다 근거 문장 하나와 그 문장이 나온 자료 버전
    if (sourceOf) {
        return {
            id: r.requirementId,
            kind: r.kind,
            content: r.content,
            verdict: r.verdict,
            evidences: r.quote ? [{ key: 0, source: sourceOf(r.versionId), quote: r.quote }] : [],
        };
    }

    // 기업에 제출된 지원서: 요건 내용과 근거 목록이 함께 온다
    if (submitted) {
        return {
            id: r.requirementId,
            kind: r.kind,
            content: r.content,
            verdict: r.verdict,
            evidences: (r.evidences ?? []).map((ev, index) => ({
                key: ev.evidenceId ?? index,
                source: ev.sourceType === 'CHUNK' ? '자료 문단' : ev.sourceType ? '경험 공간' : '-',
                quote: ev.quote,
            })),
        };
    }

    // 예전 분석 결과(목업): 요건 정보는 reqOf로 찾고 첫 근거만 보여 준다
    const q = reqOf(r.requirementId);
    return {
        id: r.requirementId,
        kind: q?.kind,
        content: q?.content,
        verdict: r.verdict,
        evidences: (r.evidences ?? []).slice(0, 1).map((ev, index) => ({
            key: ev.evidenceId ?? index,
            source: [ev.label, ev.location].filter(Boolean).join(' · ') || '-',
            quote: ev.quote,
            current: ev.role === 'CURRENT',
        })),
        feedback: r.feedback,
        feedbackExample: r.feedbackExample,
    };
}

// 누락 판정에는 근거 문장이 없고, 경력 연수가 안 맞을 때만 자료에 적힌 경력이 근거로 함께 온다.
const isCareerMismatch = (verdict, quote) => verdict === 'NOT_FOUND' && Boolean(quote);

const UNMET_ORDER = { NOT_FOUND: 0, NEEDS_IMPROVEMENT: 1 };

const MARK = {
    CONFIRMED: ['ok', <path key="i" d="M6 12.5l4 4 8-9" />],
    NEEDS_IMPROVEMENT: ['warn', <path key="i" d="M12 6v8M12 18v.5" />],
    NOT_FOUND: ['miss', <path key="i" d="M7 7l10 10M17 7L7 17" />],
};

// 요건 종류별 개수 (예: 필수 3 · 우대 2)
function kindBreakdown(items) {
    return Object.entries(KIND)
        .map(([kind, label]) => [label, items.filter(item => item.kind === kind).length])
        .filter(([, count]) => count > 0)
        .map(([label, count]) => `${label} ${count}`)
        .join(' · ');
}

/**
 * 요건별 판정 및 근거 — 미충족(누락 · 보완 필요)을 먼저 펼쳐 보여 주고, 충족은 접어 둔다.
 * submitted: 기업 제출본 결과 · sourceOf(versionId): 공고 매칭 결과의 출처 자료 이름 · actions: 미충족 아래 버튼
 */
export function EvidenceList({ results, submitted = false, sourceOf, actions }) {
    const items = results.map(r => normalize(r, submitted, sourceOf));
    const unmet = items
        .filter(item => item.verdict !== 'CONFIRMED')
        .sort((a, b) => (UNMET_ORDER[a.verdict] ?? 2) - (UNMET_ORDER[b.verdict] ?? 2));
    const met = items.filter(item => item.verdict === 'CONFIRMED');
    const hasKind = items.some(item => item.kind);
    const requiredMissing = unmet.filter(item => item.kind === 'REQUIRED').length;
    const missText = submitted ? '연결된 근거가 없습니다.' : '고른 자료에서 찾지 못했어요.';

    return (
        <div className="ev">
            <section className="ev-group miss" aria-label={`미충족 ${unmet.length}개`}>
                <div className="ev-group-head">
                    <h3>미충족</h3>
                    <span className="badge b-red">{unmet.length}</span>
                    {hasKind && <span className="ev-group-sub">필수 미충족 {requiredMissing}</span>}
                </div>

                {unmet.length === 0 ? (
                    <p className="ev-empty">미충족 요건이 없어요.</p>
                ) : unmet.map(item => (
                    <EvidenceRow key={item.id} item={item} open missText={missText} />
                ))}

                {unmet.length > 0 && actions && <div className="ev-actions">{actions}</div>}
            </section>

            <details className="ev-group ok">
                <summary className="ev-group-head">
                    <h3>충족</h3>
                    <span className="badge b-green">{met.length}</span>
                    {hasKind && met.length > 0 && <span className="ev-group-sub">{kindBreakdown(met)}</span>}
                    <Chevron />
                </summary>

                {met.length === 0 ? (
                    <p className="ev-empty">충족한 요건이 없어요.</p>
                ) : met.map(item => (
                    <EvidenceRow key={item.id} item={item} missText={missText} />
                ))}
            </details>
        </div>
    );
}

function EvidenceRow({ item, open = false, missText }) {
    const [tone, icon] = MARK[item.verdict] ?? ['none', null];

    return (
        <details className="ev-req" open={open}>
            <summary>
                <span className={`ev-mark ${tone}`} aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
                </span>
                <span className="ev-body">
                    <span className="ev-tags">
                        {item.kind && <KindBadge kind={item.kind} />}
                        <VerdictBadge v={item.verdict} />
                        {isCareerMismatch(item.verdict, item.evidences[0]?.quote) && <span className="badge b-red">경력 조건 안 맞음</span>}
                    </span>
                    <b>{item.content || '-'}</b>
                </span>
                <Chevron />
            </summary>

            {item.evidences.length ? item.evidences.map(ev => (
                <div key={ev.key} className="ev-quote">
                    <small>
                        {ev.source || '-'}
                        {ev.current && <span className="badge b-yellow" style={{ marginLeft: 6 }}>지금 문장</span>}
                    </small>
                    “{ev.quote}”
                </div>
            )) : (
                <div className="ev-quote none">{missText}</div>
            )}

            {item.feedback && item.verdict !== 'NOT_FOUND' && (
                <div className="ev-feedback small">
                    ✎ {item.feedback}
                    {item.feedbackExample && <span className="muted"> · 예: {item.feedbackExample}</span>}
                </div>
            )}
        </details>
    );
}

function Chevron() {
    return (
        <svg className="ev-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
        </svg>
    );
}

const show = value => (value == null ? '-' : value);

/**
 * 매칭률 요약 — 큰 숫자 + 충족/평가 + 판정별 막대와 개수. 값이 없으면 "-"로 표시한다.
 */
export function VerdictSummary({ results, rate, matched, evaluated }) {
    const count = verdict => results.filter(r => r.verdict === verdict).length;
    const parts = [
        ['충족', count('CONFIRMED'), 'ok'],
        ['보완 필요', count('NEEDS_IMPROVEMENT'), 'warn'],
        ['누락', count('NOT_FOUND'), 'miss'],
    ];
    const total = parts.reduce((sum, [, n]) => sum + n, 0);
    const rounded = rate == null ? null : Math.round(Number(rate));
    const careerMismatch = results.some(r => r.kind === 'REQUIRED' && isCareerMismatch(r.verdict, r.quote));

    return (
        <div className="ev-summary">
            <div className="ev-rate">
                <b className={`rate ${rateClass(rounded)}`}>{rounded == null ? '-' : `${rounded}%`}</b>
                <span>충족 {show(matched)} / 평가 {show(evaluated)}</span>
            </div>
            {careerMismatch && <div><span className="badge b-red">경력 조건 안 맞음</span></div>}
            <div
                className="ev-bar"
                role="img"
                aria-label={parts.map(([label, n]) => `${label} ${n}`).join(', ')}
            >
                {total > 0 && parts.map(([label, n, tone]) => n > 0 && (
                    <div key={label} className={tone} style={{ width: `${(n / total) * 100}%` }} />
                ))}
            </div>
            <div className="ev-legend">
                {parts.map(([label, n, tone]) => (
                    <span key={label}><i className={tone} aria-hidden="true" />{label} <b>{n}</b></span>
                ))}
            </div>
        </div>
    );
}
