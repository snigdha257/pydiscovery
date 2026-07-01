const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(body ? {} : {}) },
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  // Learner progress
  getProgress: () => request('GET', '/learners/me/progress'),
  patchProgress: (patch) => request('PATCH', '/learners/me/progress', patch),

  // Annotations
  getAnnotations: (moduleId) =>
    request('GET', `/sandbox/annotations?moduleId=${encodeURIComponent(moduleId)}`),
  createAnnotation: (data) => request('POST', '/sandbox/annotations', data),
  deleteAnnotation: (id) => request('DELETE', `/sandbox/annotations/${id}`),

  // Hypothesis check
  checkHypothesis: (prediction, actualOutput) =>
    request('POST', '/tutor/check-hypothesis', { prediction, actualOutput }),
};