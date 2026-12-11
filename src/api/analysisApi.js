import { request } from './http';

// 선택한 공고와 자료 버전으로 요건별 근거 후보를 조회한다.
export function comparePostingMaterials(postingId, documentVersionIds) {
    return request('/api/v1/analyses/compare', {
        method: 'POST',
        body: {
            postingId,
            documentVersionIds,
        },
    });
}