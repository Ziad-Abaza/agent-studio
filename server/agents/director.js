import { appendLog, listRawAssets } from '../store.js';
import { MODELS } from '../config/models.js';
import { callLLMJson } from '../services/llm.js';
import { buildDirectorPrompt } from '../prompts/director.js';
import { ALLOWED_TEMPLATES, StoryboardOutputSchema, validateAgentOutput } from '../schemas/agents.js';

export async function runDirectorAgent({ project, script, wordTimings }) {
  if (!script || !Array.isArray(script.beats) || script.beats.length === 0) {
    throw new Error('لا يوجد سيناريو (script.json) لتوجيه المونتاج.');
  }
  if (!Array.isArray(wordTimings) || wordTimings.length === 0) {
    throw new Error('توقيت الكلمات غير متوفر. المخرج البصري يعمل بعد الصوت والتوقيت فقط.');
  }

  appendLog(project, 'director', 'بدأ المخرج البصري في تقسيم اللقطات بناءً على توقيت الكلمات...');

  const rawAssets = listRawAssets().map((a) => ({ name: a.name, type: a.type }));
  const indexedWords = wordTimings.map((w, idx) => ({
    idx,
    word: w.word,
    start: w.start,
    end: w.end,
  }));

  const systemPrompt = buildDirectorPrompt({
    templates: ALLOWED_TEMPLATES,
  });

  const userPrompt = JSON.stringify(
    {
      beats: script.beats.map((b) => b.text),
      words: indexedWords,
      available_assets: rawAssets,
    },
    null,
    2
  );

  const { data, modelUsed } = await callLLMJson(systemPrompt, userPrompt, {
    model: MODELS.agents.director,
  });

  const validated = validateAgentOutput(StoryboardOutputSchema, 'director', data);

  // Enforce no consecutive duplicate templates
  for (let i = 1; i < validated.shots.length; i++) {
    if (validated.shots[i].template === validated.shots[i - 1].template) {
      throw new Error(
        `كرّر المخرج البصري القالب (${validated.shots[i].template}) مرتين متتاليتين عند اللقطة ${i + 1}.`
      );
    }
  }

  appendLog(
    project,
    'director',
    `أتم المخرج البصري تقطيع ${validated.shots.length} لقطة عبر ${modelUsed}.`,
    'success'
  );
  return validated;
}
