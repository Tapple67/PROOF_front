import { request } from './http';

// 게시 중인 공고 목록을 조회한다.
export function getPostings() {
    return request('/api/v1/postings1');
}

// 공개 공고의 본문과 현재 버전의 요건을 조회한다.
export function getPosting(postingId) {
    return request(`/api/v1/postings1/${postingId}`);
}

// 로그인한 기업의 공고 목록을 조회하며 임시 저장 공고도 포함한다.
export function getCompanyPostings() {
    return request('/api/v1/company/postings');
}

// 자사 공고의 상세 내용과 현재 게시 상태를 조회한다.
export function getCompanyPosting(postingId) {
    return request(`/api/v1/company/postings/${postingId}`);
}

// 기업 담당자가 새 공고를 임시 저장하거나 게시한다.
export function createPosting(form) {
    return request('/api/v1/postings', {
        method: 'POST',
        body: form,
    });
}

// 기업 담당자가 기존 자사 공고를 수정한다.
export function updatePosting(postingId, form) {
    return request(`/api/v1/postings2/${postingId}`, {
        method: 'PUT',
        body: form,
    });
}

// 기업 담당자가 자사 공고를 삭제한다.
export function deletePosting(postingId) {
    return request(`/api/v1/postings3/${postingId}`, {
        method: 'DELETE',
    });
}

// 로그인한 사용자가 저장한 관심 공고 목록을 조회한다.
export function getBookmarks() {
    return request('/api/b1/book');
}

// 공고를 관심 목록에 추가한다.
export function addBookmark(postingId) {
    return request(`/api/b1/${postingId}`, {
        method: 'POST',
    });
}

// 공고를 관심 목록에서 해제한다.
export function removeBookmark(postingId) {
    return request(`/api/b1/${postingId}`, {
        method: 'DELETE',
    });
}