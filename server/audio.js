import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { DIRS, resolveSafePath, getSettings } from './store.js';
import { MODELS } from './config/models.js';

const execFileAsync = promisify(execFile);

const LYRIA_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.music.gemini}:generateContent`;

export const BGM_PRESETS = [
  { id: 'none', label: 'بدون موسيقى خلفية' },
  {
    id: 'upbeat-promo',
    label: 'إيقاع ترويجي حديث (Lyria AI)',
    prompt: 'Instrumental upbeat modern tech promo background music, clean electronic beat, subtle warm synth pads, no vocals, loopable',
  },
  {
    id: 'corporate-tech',
    label: 'تقني احترافي (Lyria AI)',
    prompt: 'Instrumental minimal corporate tech background music, soft marimba and clean ambient synth pulse, calm and focused, no vocals',
  },
  {
    id: 'cinematic-ambient',
    label: 'سينمائي ملهم (Lyria AI)',
    prompt: 'Instrumental inspiring cinematic ambient background music, warm strings and gentle piano, subtle build, no vocals',
  },
];

/**
 * Generates real background music via Gemini Lyria (`lyria-3-clip-preview`).
 * Throws explicitly if API key is missing or generation fails.
 */
export async function generateLyriaBgm(presetId, outputPath, apiKey) {
  if (!presetId || presetId === 'none') return null;
  if (process.env.STUDIO_FAKE_PROVIDERS === '1') return null;

  const preset = BGM_PRESETS.find((p) => p.id === presetId);
  if (!preset || !preset.prompt) {
    throw new Error(`قالب الموسيقى غير معروف: ${presetId}`);
  }

  if (!apiKey) {
    throw new Error('مفتاح Gemini API مطلوب لتوليد موسيقى الخلفية عبر Lyria (أو ارفع ملف موسيقى مرخص في raw/).');
  }

  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const res = await fetch(LYRIA_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: preset.prompt }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`فشل توليد الموسيقى من Lyria (HTTP ${res.status}): ${errText.slice(0, 250)}`);
  }

  const data = await res.json();
  const audioPart = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  const b64 = audioPart?.inlineData?.data;
  if (!b64) {
    throw new Error('نموذج الموسيقى Lyria لم يُرجع بيانات صوتية.');
  }

  fs.writeFileSync(outputPath, Buffer.from(b64, 'base64'));
  return outputPath;
}

/**
 * Resolves a BGM source (licensed user-uploaded audio in raw/ or Lyria-generated track)
 * and mixes it cleanly with the voiceover using sidechain ducking and a single -14 LUFS loudnorm pass.
 */
export async function mixVoiceAndBgm({
  voicePath,
  bgmPreset = 'none',
  customBgmAsset = '',
  bgmVolume = 0.18,
  duration = 30,
  workDir,
  outputPath,
}) {
  if (!fs.existsSync(workDir)) fs.mkdirSync(workDir, { recursive: true });

  let bgmPath = null;
  if (customBgmAsset && typeof customBgmAsset === 'string') {
    const abs = resolveSafePath(DIRS.raw, path.basename(customBgmAsset));
    if (abs && fs.existsSync(abs) && !fs.statSync(abs).isDirectory()) bgmPath = abs;
  }

  if (!bgmPath && bgmPreset && bgmPreset !== 'none') {
    const genBgmPath = path.join(workDir, `bgm-${bgmPreset}.mp3`);
    if (fs.existsSync(genBgmPath) && fs.statSync(genBgmPath).size > 0) {
      bgmPath = genBgmPath;
    } else {
      const settings = getSettings();
      const apiKey = settings.apiKey || process.env.GEMINI_API_KEY || '';
      bgmPath = await generateLyriaBgm(bgmPreset, genBgmPath, apiKey);
    }
  }

  const hasVoice = Boolean(voicePath && fs.existsSync(voicePath));
  const hasBgm = Boolean(bgmPath && fs.existsSync(bgmPath));

  if (!hasVoice && !hasBgm) return null;

  if (hasVoice && !hasBgm) {
    await execFileAsync(
      'ffmpeg',
      ['-y', '-i', voicePath, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'libmp3lame', '-b:a', '192k', outputPath],
      { timeout: 45000 }
    );
    return outputPath;
  }

  if (!hasVoice && hasBgm) {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-stream_loop', '-1',
        '-i', bgmPath,
        '-t', String(duration),
        '-af', `volume=${Math.max(0.25, bgmVolume)},loudnorm=I=-14:TP=-1.5:LRA=11`,
        '-c:a', 'libmp3lame',
        '-b:a', '192k',
        outputPath,
      ],
      { timeout: 45000 }
    );
    return outputPath;
  }

  // Mix voice + auto-ducked BGM with a single -14 LUFS loudnorm pass on the final mix
  const vol = Math.min(0.6, Math.max(0.05, Number(bgmVolume) || 0.18));
  const fadeOutStart = Math.max(0, Number(duration) - 1.5);
  const filterComplex = [
    `[0:a]aformat=sample_rates=44100:channel_layouts=stereo,apad=pad_dur=0.2[v_main]`,
    `[v_main]asplit=2[v_sc][v_mix]`,
    `[1:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=${vol},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=1.5[bgm_raw]`,
    `[bgm_raw][v_sc]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=350[bgm_duck]`,
    `[v_mix][bgm_duck]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[out]`,
  ].join(';');

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i', voicePath,
      '-stream_loop', '-1',
      '-i', bgmPath,
      '-filter_complex', filterComplex,
      '-map', '[out]',
      '-t', String(duration),
      '-c:a', 'libmp3lame',
      '-b:a', '192k',
      outputPath,
    ],
    { timeout: 60000 }
  );
  return outputPath;
}
