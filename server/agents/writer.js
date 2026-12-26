import { appendLog, getPerformanceLessons, getSettings } from '../store.js';
import { MODELS } from '../config/models.js';
import { callLLMJson } from '../services/llm.js';
import { buildWriterPrompt } from '../prompts/writer.js';
import { ScriptOutputSchema, validateAgentOutput } from '../schemas/agents.js';
import { getCalibratedWps } from '../services/calibration.js';
import { loadStyleGuideSummary } from '../services/styleGuide.js';

export async function runWriterAgent({ project, research, feedback = '' }) {
  appendLog(project, 'writer', 'بدأ الكاتب في صياغة السيناريو بالعامية المصرية...');

  const settings = getSettings();
  const voice = project.ttsVoice || settings.ttsVoice || MODELS.tts.defaultVoice;
  const wps = getCalibratedWps(voice);
  const duration = Math.max(15, Number(project.targetDuration) || 30);
  const maxWords = Math.round(duration * wps);
  const sources = research?.facts || [];
  const styleGuide = loadStyleGuideSummary();
  const lessons = getPerformanceLessons();

  const systemPrompt = buildWriterPrompt({
    audience: project.audience || 'الجمهور العام المهتم بالتقنية',
    duration,
    maxWords,
    sources,
  });

  const userPrompt = [
    `الموضوع: ${project.title}`,
    project.idea ? `الفكرة: ${project.idea}` : '',
    project.script ? `مسودة/نقاط المستخدم: ${project.script}` : '',
    styleGuide ? `\nملف الأسلوب البنيوي (حلل البنية واستلهم الإيقاع فقط، ممنوع النسخ):\n${styleGuide}` : '',
    lessons.length > 0 ? `\nدروس من أداء فيديوهات سابقة (استمرار 3ث ونسبة الإكمال):\n${JSON.stringify(lessons, null, 2)}` : '',
    feedback ? `\nملاحظات الناقد للتحسين:\n${feedback}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const { data, modelUsed } = await callLLMJson(systemPrompt, userPrompt, {
    model: MODELS.agents.writer,
  });

  const validated = validateAgentOutput(ScriptOutputSchema, 'writer', data);
  appendLog(
    project,
    'writer',
    `أتم الكاتب السيناريو (${validated.beats.length} فقرات، معدل ${wps} كلمة/ث) عبر ${modelUsed}.`,
    'success'
  );
  return validated;
}
