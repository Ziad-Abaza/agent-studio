import { appendLog } from '../store.js';
import { MODELS } from '../config/models.js';
import { callLLMJson } from '../services/llm.js';
import { buildResearcherPrompt } from '../prompts/researcher.js';
import { ResearchOutputSchema, validateAgentOutput } from '../schemas/agents.js';

export async function runResearcherAgent({ project }) {
  const topic = [project.title, project.idea].filter(Boolean).join(' — ');
  appendLog(project, 'research', `بدأ الباحث في جمع الحقائق والمصادر الموثوقة حول: ${topic}`);

  const systemPrompt = buildResearcherPrompt({ topic });
  const userPrompt = `ابحث واجمع الحقائق الموثقة للموضوع التالي بالروابط:\n${topic}`;

  const { data, modelUsed } = await callLLMJson(systemPrompt, userPrompt, {
    model: MODELS.agents.researcher,
    tools: [{ google_search: {} }],
  });

  const validated = validateAgentOutput(ResearchOutputSchema, 'researcher', data);
  appendLog(
    project,
    'research',
    `أتم الباحث جمع ${validated.facts.length} حقيقة موثقة بالمصادر عبر ${modelUsed}.`,
    'success'
  );
  return validated;
}
