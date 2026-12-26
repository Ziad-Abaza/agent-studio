import { test, expect } from '@playwright/test';

const PROJECT_TITLE = '__e2e_core_journey__';

test.describe('Core User Journey (Fake Providers)', () => {
  test('Create project -> Run planning -> Edit shot -> Navigate stages -> Delete project', async ({ page, request }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    const newProjBtn = page.getByRole('button', { name: 'مشروع فيديو جديد' });
    await expect(newProjBtn).toBeVisible();

    // 1. Create project
    await newProjBtn.click();
    await page.locator('#new-proj-title').fill(PROJECT_TITLE);
    await page.locator('textarea').first().fill('فكرة اختبار تلقائي للمسار الأساسي بدون استهلاك توكنز');
    await page.locator('form button[type="submit"]').first().click();

    await expect(page.locator(`text=${PROJECT_TITLE}`).first()).toBeVisible();

    // Extract created project ID via API for clean verification/cleanup
    const listRes = await request.get('/api/projects');
    const projects = await listRes.json();
    const proj = projects.find((p) => p.title === PROJECT_TITLE);
    expect(proj).toBeTruthy();

    try {
      // 2. Run single stage: planning (uses FakeLLMProvider via STUDIO_FAKE_PROVIDERS=1)
      const runBtn = page.locator('button:has-text("تشغيل المرحلة")').first();
      if (await runBtn.isVisible()) {
        await runBtn.click();
      } else {
        // Trigger via stage action button if labeled differently
        await page.locator('button:has-text("تشغيل")').first().click();
      }

      // Wait for planning scenes to appear
      await expect(page.locator('text=المقدمة والخطاف').first()).toBeVisible({ timeout: 15000 });

      // 3. Verify planning scene & edit an input field
      await expect(page.locator('text=النتيجة والإحصائية').first()).toBeVisible();
      const firstInput = page.locator('input[value="فيديو احترافي في دقائق"]').first();
      if (await firstInput.count()) {
        await firstInput.fill('عنوان معدل للاختبار');
      }

      // 4. Navigate across all 6 stage tabs
      for (const stageLabel of ['التخطيط', 'المخرج', 'الموشن', 'المونتاج', 'الأغلفة', 'التصدير']) {
        const tab = page.locator(`button:has-text("${stageLabel}")`).first();
        await tab.click();
      }

      expect(pageErrors).toEqual([]);
    } finally {
      await request.delete(`/api/projects/${proj.id}`);
    }
  });

  test('AUD-001: ExportStageView analytics save should not throw ReferenceError', async ({ page, request }) => {
    const createRes = await request.post('/api/projects', {
      data: { title: '__e2e_aud001__', idea: 'اختبار خطأ التصدير', format: 'reels', targetDuration: 15 },
    });
    const proj = await createRes.json();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    try {
      await page.goto('/');
      await page.locator(`text=__e2e_aud001__`).first().click();
      await page.locator('button:has-text("التصدير")').first().click();
      await page.locator('button:has-text("حفظ المؤشرات للكاتب")').click();
      await page.waitForTimeout(300);
      expect(pageErrors).toEqual([]);
    } finally {
      await request.delete(`/api/projects/${proj.id}`);
    }
  });

  test('AUD-002: waiting_approval banner & StageNextStepBar should match completed stage', async ({ page, request }) => {
    const createRes = await request.post('/api/projects', {
      data: { title: '__e2e_aud002__', idea: 'اختبار بوابة الموافقة', format: 'reels', targetDuration: 15 },
    });
    const proj = await createRes.json();

    try {
      // Run full pipeline until it pauses at waiting_approval after planning
      await request.post(`/api/projects/${proj.id}/run`, { data: {} });
      await page.waitForTimeout(1000);

      await page.goto('/');
      await page.locator(`text=__e2e_aud002__`).first().click();

      // Banner & StageNextStepBar should show approve button for the next stage (المخرج والأصول)
      await expect(page.getByRole('button', { name: 'اعتماد والانتقال إلى المخرج والأصول' }).first()).toBeVisible();
    } finally {
      await request.delete(`/api/projects/${proj.id}`);
    }
  });
});
