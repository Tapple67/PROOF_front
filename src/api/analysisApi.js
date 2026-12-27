import { request } from './http';

// 요건별 후보 문단만 검색하는 기존 호출이다.
export function comparePostingMaterials(postingId, documentVersionIds) {
    return request('/api/v1/analyses/compare', {
        method: 'POST',
        body: { postingId, documentVersionIds },
    });
}

// 한 공고의 전체 매칭률, 요건별 판정과 원문 근거를 가져온다.
export function matchPostingMaterials(postingId, documentVersionIds) {
    return request('/api/v1/analyses/match', {
        method: 'POST',
        body: { postingId, documentVersionIds },
    });
}

// 선택한 자료에 맞는 게시 공고와 공고별 매칭률을 가져온다.
// excludePostingIds: 더 추천받을 때 뺄, 이미 보여준 공고
export function recommendPostings(documentVersionIds, excludePostingIds = []) {
    return request('/api/v1/recommendations', {
        method: 'POST',
        body: { documentVersionIds, excludePostingIds },
    });
}