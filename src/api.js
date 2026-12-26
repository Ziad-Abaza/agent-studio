const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function request(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  health: () => request('/api/health'),
  getSettings: () => request('/api/settings'),
  saveSettings: (data) => request('/api/settings', { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(data) }),
  getBrand: () => request('/api/brand'),
  saveBrand: (data) => request('/api/brand', { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(data) }),
  getAssets: () => request('/api/assets'),
  uploadAssets: async (files) => {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    const res = await fetch('/api/assets/upload', { method: 'POST', body: fd });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },
  updateAssetMeta: (name, data) =>
    request(`/api/assets/${encodeURIComponent(name)}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify(data) }),
  deleteAsset: (name) => request(`/api/assets/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  getProjects: () => request('/api/projects'),
  getProject: (id) => request(`/api/projects/${id}`),
  createProject: (data) => request('/api/projects', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(data) }),
  updateProject: (id, data) => request(`/api/projects/${id}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify(data) }),
  updateStageOutput: (id, stage, output) =>
    request(`/api/projects/${id}/stages/${stage}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ output }) }),
  deleteProject: (id) => request(`/api/projects/${id}`, { method: 'DELETE' }),
  duplicateProject: (id) => request(`/api/projects/${id}/duplicate`, { method: 'POST' }),
  runPipeline: (id, body = {}) => request(`/api/projects/${id}/run`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }),
  approveStage: (id, nextStage) =>
    request(`/api/projects/${id}/approve`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ nextStage }) }),
  pausePipeline: (id) => request(`/api/projects/${id}/pause`, { method: 'POST' }),
  getMotionCode: (id) => request(`/api/projects/${id}/motion-code`),
  saveMotionCode: (id, code) =>
    request(`/api/projects/${id}/motion-code`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ code }) }),
  generateSceneImage: (id, sceneIdx, body = {}) =>
    request(`/api/projects/${id}/scenes/${sceneIdx}/image`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }),
  clearLogs: (id) => request(`/api/projects/${id}/logs`, { method: 'DELETE' }),
  recordAnalytics: (id, data) =>
    request(`/api/projects/${id}/analytics`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(data) }),
};
