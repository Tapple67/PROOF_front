import { request } from './http';

// 내 경험 공간의 모든 노드 (분류 → 항목 → 세부 내용)
export const getExperiences = () => request('/api/v1/experiences');

// 자료 하나의 최신 버전을 경험별로 정리해 가져온다.
export const importExperiences = documentId =>
    request(`/api/v1/experiences/documents/${documentId}`, { method: 'POST' });
