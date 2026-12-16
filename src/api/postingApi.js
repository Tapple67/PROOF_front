import { request } from './http';

// 서버가 페이지로 나눠 주므로, 최신 공고를 한 번에 받을 수 있는 최대 개수(100개)만큼 목록만 꺼낸다.
export function getPostings() {
    return request('/api/v1/postings1?size=100').then(page => page.content);
}

export function getPosting(postingId) {
    return request('/api/v1/postings1/' + postingId);
}

// 원본은 인증이 필요한 API에서 Blob으로 받는다.
export function getPostingOriginal(postingId, company = false) {
    const base = company ? '/api/v1/company/postings' : '/api/v1/postings1';
    return request(base + '/' + postingId + '/original', { responseType: 'blob' });
}

export function getCompanyPostings() {
    return request('/api/v1/company/postings');
}

export function getCompanyPosting(postingId) {
    return request('/api/v1/company/postings/' + postingId);
}

// Spring이 JSON 공고 정보와 첨부 파일을 별도 파트로 받는다.
function postingForm(posting, file) {
    const body = new FormData();
    body.append('posting', new Blob([JSON.stringify(posting)], { type: 'application/json' }));
    if (file) body.append('file', file);
    return body;
}

export function createPosting(posting, file) {
    return request('/api/v1/company/postings', {
        method: 'POST',
        body: postingForm(posting, file),
    });
}

export function updatePosting(postingId, posting, file) {
    return request('/api/v1/company/postings/' + postingId, {
        method: 'PUT',
        body: postingForm(posting, file),
    });
}

export function deletePosting(postingId) {
    return request('/api/v1/postings3/' + postingId, { method: 'DELETE' });
}

export function getBookmarks() {
    return request('/api/b1/book');
}

export function addBookmark(postingId) {
    return request('/api/b1/' + postingId, { method: 'POST' });
}

export function removeBookmark(postingId) {
    return request('/api/b1/' + postingId, { method: 'DELETE' });
}