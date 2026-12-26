import { describe, it, expect, beforeAll, afterAll } from 'vitest';

process.env.STUDIO_NO_LISTEN = '1';
process.env.STUDIO_FAKE_PROVIDERS = '1';

const { app } = await import('../../server/index.js');

let server;
let baseUrl;
const createdProjectIds = [];

describe('Agent Studio API integration (fake providers)', () => {
  beforeAll(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    for (const id of createdProjectIds) {
      await fetch(`${baseUrl}/api/projects/${id}`, { method: 'DELETE' }).catch(() => {});
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/health returns ok: true', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.ffmpeg).toBeDefined();
  });

  it('GET /api/settings never leaks raw apiKey', async () => {
    const res = await fetch(`${baseUrl}/api/settings`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.apiKey).toBeUndefined();
    expect(typeof body.hasApiKey).toBe('boolean');
  });

  it('POST /api/projects rejects invalid body with 400 (Zod validation)', async () => {
    const res = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '', idea: '' }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeTruthy();
    expect(Array.isArray(body.details)).toBe(true);
  });

  it('supports project CRUD and fake-provider planning stage', async () => {
    const createRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '__test_vitest_project__',
        idea: 'اختبار مسار التخطيط باستخدام مزود وهمي',
        format: 'reels',
        targetDuration: 15,
      }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.id).toBeTruthy();
    createdProjectIds.push(created.id);

    const getRes = await fetch(`${baseUrl}/api/projects/${created.id}`);
    expect(getRes.status).toBe(200);
    const loaded = await getRes.json();
    expect(loaded.title).toBe('__test_vitest_project__');

    const patchRes = await fetch(`${baseUrl}/api/projects/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '__test_vitest_updated__' }),
    });
    expect(patchRes.status).toBe(200);
    const updated = await patchRes.json();
    expect(updated.title).toBe('__test_vitest_updated__');

    // Run single stage (planning) with fake LLM provider (zero tokens)
    const runRes = await fetch(`${baseUrl}/api/projects/${created.id}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: 'planning', singleStage: true }),
    });
    expect(runRes.status).toBe(200);

    // Poll briefly until planning stage completes
    let finalProj = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 150));
      const poll = await fetch(`${baseUrl}/api/projects/${created.id}`);
      finalProj = await poll.json();
      if (finalProj.stages?.planning?.status === 'completed') break;
    }
    expect(finalProj?.stages?.planning?.status).toBe('completed');
    expect(finalProj?.stages?.planning?.output?.scenes?.length).toBeGreaterThan(0);

    // Duplicate preserves all project settings (AUD-013)
    const dupRes = await fetch(`${baseUrl}/api/projects/${created.id}/duplicate`, {
      method: 'POST',
    });
    expect(dupRes.status).toBe(201);
    const dup = await dupRes.json();
    createdProjectIds.push(dup.id);
    expect(dup.title).toContain('(نسخة)');
    expect(dup.renderSettings).toEqual(loaded.renderSettings);
    expect(dup.motionSettings).toEqual(loaded.motionSettings);

    const delDupRes = await fetch(`${baseUrl}/api/projects/${dup.id}`, { method: 'DELETE' });
    expect(delDupRes.status).toBe(200);
    createdProjectIds.pop();

    const delRes = await fetch(`${baseUrl}/api/projects/${created.id}`, { method: 'DELETE' });
    expect(delRes.status).toBe(200);
    createdProjectIds.pop();
  });
});
