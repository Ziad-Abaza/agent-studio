import fs from 'fs';
import path from 'path';
import { getSettings } from '../store.js';
import { MODELS } from '../config/models.js';

export function extractJson(text) {
  if (!text) return null;
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    return null;
  }
}

function getApiKeyForProvider(provider) {
  const settings = getSettings();
  return (
    settings.apiKey ||
    (provider === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY)
  );
}

/**
 * Calls the configured LLM and parses JSON output.
 * Accepts optional `model`, `tools` (e.g. [{ google_search: {} }]), and `parts` override.
 */
export async function callLLMJson(systemPrompt, userPrompt, options = {}) {
  if (process.env.STUDIO_FAKE_PROVIDERS === '1') {
    const isPlanning = systemPrompt.includes('"scenes"') || systemPrompt.includes('visualType');
    if (isPlanning) {
      return {
        modelUsed: 'fake-llm',
        groundingMetadata: null,
        data: {
          summary: 'خطة فيديو اختبارية متكاملة لإنتاج ريلز سريع واحترافي.',
          hook: 'هل تريد إنتاج فيديو احترافي في دقائق؟',
          totalDuration: 9,
          scenes: [
            {
              id: 1,
              title: 'المقدمة والخطاف',
              startSec: 0,
              endSec: 3,
              narration: 'هل تريد إنتاج فيديو احترافي في دقائق؟',
              onScreenText: 'فيديو احترافي في دقائق',
              visualType: 'hero-hook',
              visualDirection: 'عنوان بارز مع حركة دخول سلسة',
              imagePrompt: 'modern creative studio desk dark mode neon accent',
              statNumber: null,
            },
            {
              id: 2,
              title: 'النتيجة والإحصائية',
              startSec: 3,
              endSec: 6,
              narration: 'الذكاء الاصطناعي يوفر تسعين في المئة من وقتك.',
              onScreenText: 'وفر 90% من وقتك',
              visualType: 'stat-counter',
              visualDirection: 'عداد رقمي متحرك مع خلفية تقنية',
              imagePrompt: 'futuristic analytics dashboard minimalist dark',
              statNumber: '90%',
            },
            {
              id: 3,
              title: 'الخاتمة والدعوة للإجراء',
              startSec: 6,
              endSec: 9,
              narration: 'جرب الاستوديو الآن وابدأ أول مشروع.',
              onScreenText: 'ابدأ مشروعك الآن',
              visualType: 'cta-outro',
              visualDirection: 'شعار وزر دعوة للإجراء واضح',
              imagePrompt: 'clean call to action minimal dark',
              statNumber: null,
            },
          ],
        },
      };
    }
    return {
      modelUsed: 'fake-llm',
      groundingMetadata: null,
      data: { ok: true, scenes: [] },
    };
  }

  const settings = getSettings();
  const provider = settings.provider === 'local' ? 'gemini' : settings.provider;
  const apiKey = getApiKeyForProvider(provider);

  if (!apiKey) {
    throw new Error(`مفتاح API غير مضبوط لمزود الذكاء الاصطناعي (${provider}).`);
  }

  if (provider === 'gemini') {
    const preferred = options.model || settings.model || MODELS.llm.geminiDefault;
    const candidates = [...new Set([preferred, ...MODELS.llm.geminiFallbacks])];

    let lastErr = '';
    for (const model of candidates) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const body = {
        contents: [
          {
            role: 'user',
            parts: options.parts || [{ text: `${systemPrompt}\n\n${userPrompt}` }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      };
      if (Array.isArray(options.tools) && options.tools.length > 0) {
        body.tools = options.tools;
        // Grounded search responses cannot always enforce responseMimeType: application/json on all models
        delete body.generationConfig.responseMimeType;
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n');
        const parsed = extractJson(text);
        if (parsed) return { data: parsed, modelUsed: model, groundingMetadata: data.candidates?.[0]?.groundingMetadata || null };
        lastErr = `Gemini (${model}) أرجع استجابة غير صالحة كـ JSON`;
      } else {
        const errBody = await res.text().catch(() => '');
        lastErr = `Gemini (${model}) HTTP ${res.status}: ${errBody.slice(0, 200)}`;
        if (res.status !== 404 && res.status !== 503 && res.status !== 429) break;
      }
    }
    throw new Error(lastErr || 'تعذر الحصول على استجابة صالحة من Gemini.');
  }

  if (provider === 'openai') {
    const model = options.model || settings.model || MODELS.llm.openaiDefault;
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content;
    const parsed = extractJson(text);
    if (!parsed) throw new Error('OpenAI أرجع استجابة غير صالحة كـ JSON.');
    return { data: parsed, modelUsed: model, groundingMetadata: null };
  }

  throw new Error(`مزود الذكاء الاصطناعي غير مدعوم: ${provider}`);
}

/**
 * Uploads an MP4 video to Gemini Files API, waits until ACTIVE, runs generateContent, and deletes the file.
 */
export async function callGeminiWithVideo({ model, videoPath, systemPrompt, userPrompt }) {
  const apiKey = getApiKeyForProvider('gemini');
  if (!apiKey) {
    throw new Error('مفتاح Gemini API مطلوب لمراجعة الفيديو.');
  }
  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error('ملف الفيديو غير موجود لمراجعة الجودة.');
  }

  const stat = fs.statSync(videoPath);
  const displayName = path.basename(videoPath);

  // 1a. Initialize resumable upload
  const initRes = await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(stat.size),
      'X-Goog-Upload-Header-Content-Type': 'video/mp4',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: displayName } }),
  });
  if (!initRes.ok) {
    throw new Error(`فشل بدء رفع الفيديو إلى Gemini Files API: HTTP ${initRes.status}`);
  }
  const uploadUrl = initRes.headers.get('x-goog-upload-url');
  if (!uploadUrl) {
    throw new Error('لم يُرجع Gemini Files API رابط الرفع.');
  }

  // 1b. Upload bytes
  const videoBytes = fs.readFileSync(videoPath);
  const upRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Length': String(stat.size),
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body: videoBytes,
  });
  if (!upRes.ok) {
    throw new Error(`فشل رفع بيانات الفيديو: HTTP ${upRes.status}`);
  }
  const fileInfo = await upRes.json();
  const fileUri = fileInfo.file?.uri;
  const fileName = fileInfo.file?.name;
  if (!fileUri || !fileName) {
    throw new Error('لم يُرجع Gemini Files API معرف الملف.');
  }

  try {
    // 1c. Poll until ACTIVE
    let state = fileInfo.file?.state;
    let attempts = 0;
    while (state === 'PROCESSING' && attempts < 30) {
      await new Promise((r) => setTimeout(r, 2000));
      const checkRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/${fileName}`, {
        headers: { 'x-goog-api-key': apiKey },
      });
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        state = checkData.state || checkData.file?.state;
      }
      attempts++;
    }
    if (state !== 'ACTIVE') {
      throw new Error(`لم يصبح الفيديو جاهزاً للمعالجة (state=${state}).`);
    }

    // 2. Call generateContent with file_data
    return await callLLMJson(systemPrompt, userPrompt, {
      model: model || MODELS.agents.qa,
      parts: [
        { text: `${systemPrompt}\n\n${userPrompt}` },
        { file_data: { mime_type: 'video/mp4', file_uri: fileUri } },
      ],
    });
  } finally {
    // 3. Cleanup uploaded file
    await fetch(`https://generativelanguage.googleapis.com/v1beta/${fileName}`, {
      method: 'DELETE',
      headers: { 'x-goog-api-key': apiKey },
    }).catch(() => {});
  }
}
