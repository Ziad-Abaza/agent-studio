import { appendLog, listRawAssets } from '../store.js';
import { MODELS } from '../config/models.js';
import { callLLMJson } from '../services/llm.js';
import { buildAssetManagerPrompt } from '../prompts/assetManager.js';
import { AssetsOutputSchema, validateAgentOutput } from '../schemas/agents.js';

export async function runAssetManagerAgent({ project, storyboard }) {
  if (!storyboard || !Array.isArray(storyboard.shots) || storyboard.shots.length === 0) {
    throw new Error('لا يوجد storyboard.json لاختيار الأصول له.');
  }

  appendLog(project, 'assets', 'بدأ مدير الأصول في مطابقة اللقطات مع مكتبة الملفات المتاحة...');

  const library = listRawAssets().map((a) => ({
    name: a.name,
    type: a.type,
    path: `raw/${a.name}`,
    source: 'user',
    license: 'user-owned',
  }));

  const systemPrompt = buildAssetManagerPrompt({ library });
  const userPrompt = JSON.stringify(
    {
      shots: storyboard.shots.map((s, idx) => ({
        shot_id: idx,
        template: s.template,
        asset: s.asset,
        text: s.text,
        motion: s.motion,
      })),
    },
    null,
    2
  );

  const { data, modelUsed } = await callLLMJson(systemPrompt, userPrompt, {
    model: MODELS.agents.assetManager,
  });

  const validated = validateAgentOutput(AssetsOutputSchema, 'assetManager', data);
  appendLog(
    project,
    'assets',
    `أتم مدير الأصول ربط ${validated.assets.length} لقطة عبر ${modelUsed} (${validated.requests.length} طلبات أصول مفقودة).`,
    validated.requests.length > 0 ? 'warn' : 'success'
  );
  return validated;
}
