import fs from 'fs';
import { appendLog } from '../store.js';
import { MODELS } from '../config/models.js';
import { callGeminiWithVideo } from '../services/llm.js';
import { buildQaPrompt } from '../prompts/qa.js';
import { QaOutputSchema, validateAgentOutput } from '../schemas/agents.js';

export async function runQaAgent({ project, videoPath }) {
  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error('ملف الفيديو المصيّر غير موجود لمراجعة الجودة.');
  }

  appendLog(project, 'qa', 'بدأ مراجع الجودة في فحص الفيديو النهائي بالصوت والصورة...');

  const systemPrompt = buildQaPrompt();
  const userPrompt = `راجع الفيديو المرفق للمشروع "${project.title}" (المدة المستهدفة: ${project.targetDuration} ثانية) وحدد أي عيوب بدقة.`;

  const { data, modelUsed } = await callGeminiWithVideo({
    model: MODELS.agents.qa,
    videoPath,
    systemPrompt,
    userPrompt,
  });

  const validated = validateAgentOutput(QaOutputSchema, 'qa', data);
  appendLog(
    project,
    'qa',
    `أتم مراجع الجودة الفحص عبر ${modelUsed}: ${validated.pass ? 'ناجح (pass=true)' : `رُصدت ${validated.issues.length} ملاحظات`}.`,
    validated.pass ? 'success' : 'warn'
  );
  return validated;
}
