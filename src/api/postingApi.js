import { request } from './http';

// 게시 중인 공고를 한 페이지씩 받는다. page는 0부터 시작하고 size는 최대 100이다.
// filters: keyword, jobCategory, careerLevel, employmentType, sort(LATEST · DEADLINE) 중 필요한 것만 넘긴다.
export function getPostingPage(page, size, filters = {}) {
    const params = new URLSearchParams({ page, size, ...filters });
    return request('/api/v1/postings1?' + params);
}

// 페이지를 나누지 않는 화면에서 최신 공고를 최대 100개까지 목록만 꺼내 쓴다.
export function getPostings() {
    return getPostingPage(0, 100).then(result => result.content);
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

// 공고 파일을 저장하지 않고 읽어 등록 칸별 값과 본문을 받는다.
export function extractPosting(file) {
    const body = new FormData();
    body.append('file', file);
    return request('/api/v1/company/postings/extract', { method: 'POST', body });
}

export function updatePosting(postingId, posting, file) {
    return request('/api/v1/company/postings/' + postingId, {
        method: 'PUT',
        body: postingForm(posting, file),
    });
}

// 게시 중인 공고를 마감한다. 지원자 기록은 그대로 남는다.
export function closePosting(postingId) {
    return request('/api/v1/company/postings/' + postingId + '/close', { method: 'POST' });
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
