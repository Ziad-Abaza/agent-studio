import { appendLog } from '../store.js';
import { MODELS } from '../config/models.js';
import { callLLMJson } from '../services/llm.js';
import { buildCriticPrompt } from '../prompts/critic.js';
import { ReviewOutputSchema, validateAgentOutput } from '../schemas/agents.js';

export async function runCriticAgent({ project, script, research }) {
  if (!script || !Array.isArray(script.beats) || script.beats.length === 0) {
    throw new Error('لا يوجد سيناريو (script.json) لمراجعته.');
  }

  appendLog(project, 'critic', 'بدأ الناقد في تقييم السيناريو بشكل مستقل...');

  // Critic sees ONLY the final spoken beats and sources — never writer's hook brainstorms or justifications
  const isolatedScript = {
    chosen_hook: script.chosen_hook,
    beats: script.beats.map((b) => ({ text: b.text, claim_source: b.claim_source })),
  };

  const systemPrompt = buildCriticPrompt({
    sources: research?.facts || [],
  });
  const userPrompt = `السيناريو المطلوب تقييمه:\n${JSON.stringify(isolatedScript, null, 2)}`;

  const { data, modelUsed } = await callLLMJson(systemPrompt, userPrompt, {
    model: MODELS.agents.critic,
  });

  const validated = validateAgentOutput(ReviewOutputSchema, 'critic', data);
  appendLog(
    project,
    'critic',
    `انتهى تقييم الناقد (${modelUsed}): ${validated.pass ? 'ناجح (pass=true)' : `يحتاج تعديل (${validated.issues.length} ملاحظات)`}.`,
    validated.pass ? 'success' : 'warn'
  );
  return validated;
}
