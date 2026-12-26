import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { probeMedia } from './ffmpeg.js';
import { MODELS } from './config/models.js';
import { updateVoiceCalibration } from './services/calibration.js';

const execFileAsync = promisify(execFile);

function writeFakeWav(filePath, durationSec = 2.5, sampleRate = 24000) {
  const numSamples = Math.max(2400, Math.round(durationSec * sampleRate));
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 900);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

const GEMINI_TTS_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.tts.gemini}:generateContent`;

function ensureWavBuffer(rawBuf, mimeType = '') {
  // If already a valid RIFF/WAVE container, return as-is
  if (rawBuf.length >= 12 && rawBuf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return rawBuf;
  }
  // Gemini TTS may return raw PCM 16-bit (e.g. audio/L16;codec=pcm;rate=24000)
  const rateMatch = String(mimeType).match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = rawBuf.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, rawBuf]);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Synthesizes a single text segment to a WAV file using Gemini 3.8 Flash TTS.
 * Retries transient errors up to `maxAttempts` times.
 */
export async function synthGeminiTts(text, outPath, apiKey, options = {}) {
  const voice = options.voice || MODELS.tts.defaultVoice;
  const style = options.style || MODELS.tts.defaultStyle;
  const maxAttempts = options.maxAttempts || 3;

  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(GEMINI_TTS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speech_metadata: { style },
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voice },
              },
            },
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        const err = new Error(`Gemini TTS HTTP ${res.status}: ${errText.slice(0, 300)}`);
        if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts) {
          lastError = err;
          const retryMatch = errText.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
          const delayMs = res.status === 429
            ? (retryMatch ? Math.ceil(Number(retryMatch[1]) * 1000) + 1500 : 18000 * attempt)
            : 1500 * attempt;
          await sleep(delayMs);
          continue;
        }
        throw err;
      }

      const data = await res.json();
      const audioPart = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      const b64 = audioPart?.inlineData?.data;
      if (!b64) {
        throw new Error('Gemini TTS لم يُرجع أي بيانات صوتية.');
      }

      const rawBuf = Buffer.from(b64, 'base64');
      const wavBuf = ensureWavBuffer(rawBuf, audioPart?.inlineData?.mimeType);
      fs.writeFileSync(outPath, wavBuf);
      return outPath;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await sleep(1200 * attempt);
      }
    }
  }

  throw lastError || new Error('فشل Gemini TTS بعد عدة محاولات.');
}

/**
 * Generates per-scene Arabic voiceover (.wav via Gemini TTS sequentially at natural speed),
 * concatenates them with 0.15s breathing room, and returns exact timings.
 * Throws an explicit error if synthesis fails for any non-empty scene.
 */
export async function generateVoiceoverForScenes({
  scenes,
  outputDir,
  apiKey = '',
  voice = MODELS.tts.defaultVoice,
  style = MODELS.tts.defaultStyle,
}) {
  if (!Array.isArray(scenes) || scenes.length === 0) return null;
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const isFake = process.env.STUDIO_FAKE_PROVIDERS === '1';
  if (!apiKey && !isFake) {
    throw new Error('مفتاح Gemini API مطلوب لتوليد الصوت عبر Gemini TTS (gemini-3.8-flash-tts).');
  }

  const effectiveVoice = !voice || voice.endsWith('Neural') ? MODELS.tts.defaultVoice : voice;
  const effectiveStyle = style || MODELS.tts.defaultStyle;

  const items = scenes.map((s, idx) => ({
    id: s.id ?? idx + 1,
    text: (s.narration || s.onScreenText || '').trim(),
    durationHint: Math.max(2, Number(s.endSec || 0) - Number(s.startSec || 0) || 2.5),
    outPath: path.join(outputDir, `scene-${idx + 1}.wav`),
  }));

  // Generate scenes sequentially with consistent voice & style
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.text) continue;
    if (fs.existsSync(item.outPath) && fs.statSync(item.outPath).size > 1000) {
      continue;
    }
    if (isFake) {
      writeFakeWav(item.outPath, item.durationHint);
      continue;
    }
    try {
      await synthGeminiTts(item.text, item.outPath, apiKey, {
        voice: effectiveVoice,
        style: effectiveStyle,
        maxAttempts: 4,
      });
    } catch (err) {
      throw new Error(`فشل توليد الصوت للمشهد ${i + 1}: ${err.message}`);
    }
  }

  // Measure exact duration of each generated scene audio
  const validFiles = [];
  const timings = [];
  let cursor = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const scene = scenes[i];
    if (!item.text) {
      const dur = Math.max(1.5, Number(scene.endSec || 0) - Number(scene.startSec || 0) || 3);
      const startSec = Number(cursor.toFixed(2));
      const endSec = Number((cursor + dur).toFixed(2));
      cursor = endSec;
      timings.push({ ...scene, startSec, endSec });
      continue;
    }

    if (!fs.existsSync(item.outPath) || fs.statSync(item.outPath).size === 0) {
      throw new Error(`ملف الصوت للمشهد ${i + 1} فارغ أو غير موجود.`);
    }

    const info = await probeMedia(item.outPath);
    if (!info?.duration || info.duration <= 0.1) {
      throw new Error(`تعذر قراءة مدة الصوت للمشهد ${i + 1}.`);
    }

    const padDur = Number((info.duration + 0.15).toFixed(2));
    validFiles.push({ path: item.outPath, dur: info.duration, padDur, index: i });

    const startSec = Number(cursor.toFixed(2));
    const endSec = Number((cursor + padDur).toFixed(2));
    cursor = endSec;
    timings.push({ ...scene, startSec, endSec, audioDuration: Number(info.duration.toFixed(2)) });
  }

  if (validFiles.length === 0) {
    throw new Error('لم يتم توليد أي مقاطع صوتية صالحة.');
  }

  // Pad each scene clip with 0.15s silence and concatenate into voice.wav
  const finalVoicePath = path.join(outputDir, 'voice.wav');
  const concatListPath = path.join(outputDir, '_concat.txt');
  const paddedFiles = [];

  for (let i = 0; i < validFiles.length; i++) {
    const vf = validFiles[i];
    const paddedPath = path.join(outputDir, `scene-${i + 1}-pad.wav`);
    await execFileAsync('ffmpeg', [
      '-y',
      '-i', vf.path,
      '-af', 'apad=pad_dur=0.15,aformat=sample_rates=44100:channel_layouts=stereo',
      '-c:a', 'pcm_s16le',
      paddedPath,
    ]);
    paddedFiles.push(paddedPath);
  }

  fs.writeFileSync(
    concatListPath,
    paddedFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf-8'
  );

  await execFileAsync('ffmpeg', [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', concatListPath,
    '-c:a', 'pcm_s16le',
    finalVoicePath,
  ]);

  for (const f of [...items.map((i) => i.outPath), ...paddedFiles, concatListPath]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }

  const totalWords = items.reduce((sum, it) => sum + (it.text ? it.text.split(/\s+/).filter(Boolean).length : 0), 0);
  const totalSpeakSec = validFiles.reduce((sum, vf) => sum + vf.dur, 0);
  const calibratedWps = updateVoiceCalibration(effectiveVoice, totalWords, totalSpeakSec);

  return {
    voicePath: finalVoicePath,
    totalDuration: Number(cursor.toFixed(2)),
    calibratedWps,
    scenes: timings,
  };
}
