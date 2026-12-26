import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { MODELS } from './config/models.js';

const PYTHON_WHISPER_SCRIPT = `
import json
import os
import subprocess
import sys
import tempfile
import wave
import numpy as np

try:
    from faster_whisper import WhisperModel
except ImportError:
    print(json.dumps({"available": False, "reason": "faster_whisper not installed"}))
    sys.exit(0)

audio_path = sys.argv[1]
lang = sys.argv[2] if len(sys.argv) > 2 else "ar"
model_size = sys.argv[3] if len(sys.argv) > 3 else "small"

# Decode via ffmpeg to 16kHz mono WAV to avoid PyAV metadata_errors incompatibility
tmp_wav = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
tmp_wav.close()
try:
    subprocess.run(
        ["ffmpeg", "-y", "-i", audio_path, "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", tmp_wav.name],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    with wave.open(tmp_wav.name, "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    audio_np = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
finally:
    if os.path.exists(tmp_wav.name):
        os.remove(tmp_wav.name)

model = WhisperModel(model_size, device="cpu", compute_type="int8")
segments, _ = model.transcribe(audio_np, language=lang, word_timestamps=True)

words = []
for seg in segments:
    if not seg.words:
        continue
    for w in seg.words:
        txt = (w.word or "").strip()
        if txt:
            words.append({
                "word": txt,
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
            })

print(json.dumps({"available": True, "words": words}, ensure_ascii=False))
`;

/**
 * Extracts word-level timestamps from an audio file using faster-whisper.
 * Throws an explicit error if faster-whisper is missing or fails.
 */
export async function extractWordTimestamps(
  audioPath,
  { language = MODELS.stt.language, modelSize = MODELS.stt.whisperSize } = {}
) {
  if (!audioPath || !fs.existsSync(audioPath)) {
    throw new Error('ملف الصوت غير موجود لاستخراج توقيت الكلمات.');
  }

  if (process.env.STUDIO_FAKE_PROVIDERS === '1') {
    return {
      available: true,
      words: [
        { word: 'هل', start: 0.1, end: 0.4 },
        { word: 'تريد', start: 0.45, end: 0.8 },
        { word: 'إنتاج', start: 0.85, end: 1.3 },
        { word: 'فيديو', start: 1.35, end: 1.8 },
        { word: 'احترافي', start: 1.85, end: 2.4 },
        { word: 'الذكاء', start: 3.1, end: 3.6 },
        { word: 'الاصطناعي', start: 3.65, end: 4.3 },
        { word: 'يوفر', start: 4.35, end: 4.8 },
        { word: 'وقتك', start: 4.85, end: 5.5 },
        { word: 'جرب', start: 6.1, end: 6.5 },
        { word: 'الاستوديو', start: 6.55, end: 7.2 },
        { word: 'الآن', start: 7.25, end: 7.8 },
      ],
    };
  }

  const workDir = path.dirname(audioPath);
  const scriptPath = path.join(workDir, '_whisper_ts.py');
  fs.writeFileSync(scriptPath, PYTHON_WHISPER_SCRIPT, 'utf-8');

  try {
    const stdout = await new Promise((resolve, reject) => {
      execFile(
        'python',
        [scriptPath, audioPath, language, modelSize],
        { timeout: 180000, maxBuffer: 10 * 1024 * 1024 },
        (err, out, stderr) => {
          if (err) reject(new Error(stderr || err.message));
          else resolve(out);
        }
      );
    });
    const parsed = JSON.parse(stdout.trim() || '{}');
    if (!parsed.available) {
      throw new Error(parsed.reason || 'مكتبة faster-whisper غير متوفرة في بايثون.');
    }
    const words = Array.isArray(parsed.words) ? parsed.words : [];
    if (words.length === 0) {
      throw new Error('لم يتمكن faster-whisper من استخراج أي كلمات من الصوت.');
    }
    return { available: true, words };
  } finally {
    if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
  }
}

function normalizeArabicToken(str = '') {
  return String(str)
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
}

function tokenSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return Math.max(0, 1 - dp[m][n] / maxLen);
}

/**
 * Aligns faster-whisper ASR word timestamps back onto the original script words
 * using monotonic dynamic programming, interpolating any unmatched words smoothly.
 */
export function alignWordsToScript(scenes = [], whisperWords = []) {
  const scriptTokens = [];
  for (let sIdx = 0; sIdx < scenes.length; sIdx++) {
    const scene = scenes[sIdx];
    const cleaned = String(scene.narration || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) continue;
    const rawWords = cleaned.split(/\s+/).filter(Boolean);
    for (const w of rawWords) {
      scriptTokens.push({
        word: w,
        norm: normalizeArabicToken(w),
        sceneIdx: sIdx,
        sceneStart: Number(scene.startSec || 0),
        sceneEnd: Number(scene.endSec || (Number(scene.startSec || 0) + 4)),
        endsClause: /[.،؟!؛:]$/.test(w),
        start: null,
        end: null,
      });
    }
  }

  if (scriptTokens.length === 0) return [];
  if (!Array.isArray(whisperWords) || whisperWords.length === 0) return [];

  const asrTokens = whisperWords.map((w) => ({
    ...w,
    norm: normalizeArabicToken(w.word),
  }));

  const M = scriptTokens.length;
  const N = asrTokens.length;

  // Monotonic Needleman-Wunsch alignment
  const dp = Array.from({ length: M + 1 }, () => new Float64Array(N + 1));
  const trace = Array.from({ length: M + 1 }, () => new Uint8Array(N + 1)); // 1=match, 2=skip script, 3=skip asr
  const GAP = -0.35;

  for (let i = 1; i <= M; i++) {
    dp[i][0] = dp[i - 1][0] + GAP;
    trace[i][0] = 2;
  }
  for (let j = 1; j <= N; j++) {
    dp[0][j] = dp[0][j - 1] + GAP;
    trace[0][j] = 3;
  }

  for (let i = 1; i <= M; i++) {
    const sNorm = scriptTokens[i - 1].norm;
    for (let j = 1; j <= N; j++) {
      const sim = tokenSimilarity(sNorm, asrTokens[j - 1].norm);
      const matchScore = sim >= 0.45 ? sim * 2.0 : -0.8;
      const diag = dp[i - 1][j - 1] + matchScore;
      const up = dp[i - 1][j] + GAP;
      const left = dp[i][j - 1] + GAP;

      if (diag >= up && diag >= left) {
        dp[i][j] = diag;
        trace[i][j] = 1;
      } else if (up >= left) {
        dp[i][j] = up;
        trace[i][j] = 2;
      } else {
        dp[i][j] = left;
        trace[i][j] = 3;
      }
    }
  }

  let i = M;
  let j = N;
  while (i > 0 || j > 0) {
    const dir = trace[i][j];
    if (dir === 1) {
      const sim = tokenSimilarity(scriptTokens[i - 1].norm, asrTokens[j - 1].norm);
      if (sim >= 0.45) {
        scriptTokens[i - 1].start = asrTokens[j - 1].start;
        scriptTokens[i - 1].end = asrTokens[j - 1].end;
      }
      i--;
      j--;
    } else if (dir === 2) {
      i--;
    } else {
      j--;
    }
  }

  // Interpolate any unmatched script words between matched neighbors
  let idx = 0;
  while (idx < M) {
    if (scriptTokens[idx].start !== null) {
      idx++;
      continue;
    }
    let endIdx = idx;
    while (endIdx + 1 < M && scriptTokens[endIdx + 1].start === null) {
      endIdx++;
    }
    const prevEnd = idx > 0 ? scriptTokens[idx - 1].end : scriptTokens[idx].sceneStart;
    const nextStart =
      endIdx + 1 < M
        ? scriptTokens[endIdx + 1].start
        : scriptTokens[endIdx].sceneEnd;
    const count = endIdx - idx + 1;
    const span = Math.max(0.18 * count, nextStart - prevEnd);
    const step = span / count;
    for (let k = 0; k < count; k++) {
      scriptTokens[idx + k].start = Number((prevEnd + k * step).toFixed(3));
      scriptTokens[idx + k].end = Number((prevEnd + (k + 1) * step).toFixed(3));
    }
    idx = endIdx + 1;
  }

  return scriptTokens;
}

/**
 * Splits a clause of words into balanced chunks of 2..4 words without leaving a 1-word orphan.
 */
function splitWordsBalanced(words, maxWords = 4) {
  if (words.length <= maxWords) return [words];
  const numParts = Math.ceil(words.length / maxWords);
  const baseSize = Math.floor(words.length / numParts);
  const remainder = words.length % numParts;
  const parts = [];
  let offset = 0;
  for (let p = 0; p < numParts; p++) {
    const take = baseSize + (p < remainder ? 1 : 0);
    parts.push(words.slice(offset, offset + take));
    offset += take;
  }
  return parts;
}

/**
 * Splits Arabic/Latin narration into natural subtitle chunks (2..4 words)
 * without breaking phrases or leaving orphan single words.
 */
export function splitNarrationIntoChunks(text = '', maxWords = 4) {
  const cleaned = String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];

  const rawClauses = cleaned
    .split(/(?<=[.،؟!؛:])\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const chunks = [];
  for (const clause of rawClauses) {
    const words = clause.split(/\s+/).filter(Boolean);
    for (const part of splitWordsBalanced(words, maxWords)) {
      chunks.push(part.join(' '));
    }
  }
  return chunks;
}

/**
 * Builds timed subtitle cues (2..4 words per cue, clause-aware, with per-word timestamps).
 * Aligns faster-whisper word timestamps to the original script when available.
 */
export function buildSubtitleCues(scenes = [], whisperWords = [], maxWords = 4) {
  const cues = [];
  let cueIdx = 1;

  const aligned = alignWordsToScript(scenes, whisperWords);
  if (aligned.length > 0) {
    // Group aligned script words into clauses (by punctuation, pause > 0.30s, or scene change),
    // then split each clause evenly into 2..4 word cues so phrases never break awkwardly.
    let clauseBuf = [];
    const flushClause = () => {
      if (clauseBuf.length === 0) return;
      const parts = splitWordsBalanced(clauseBuf, maxWords);
      for (const part of parts) {
        cues.push({
          index: cueIdx++,
          start: part[0].start,
          end: Math.max(part[0].start + 0.25, part[part.length - 1].end),
          text: part.map((x) => x.word).join(' '),
          words: part.map((x) => ({ word: x.word, start: x.start, end: x.end })),
        });
      }
      clauseBuf = [];
    };

    for (let i = 0; i < aligned.length; i++) {
      const w = aligned[i];
      clauseBuf.push(w);
      const next = i + 1 < aligned.length ? aligned[i + 1] : null;
      const nextPause = next ? next.start - w.end : 0;
      const sceneChanges = next ? next.sceneIdx !== w.sceneIdx : false;
      if (w.endsClause || nextPause > 0.3 || sceneChanges || !next) {
        flushClause();
      }
    }
    return cues;
  }

  // Fallback (used only for preview before audio generation)
  for (const scene of scenes) {
    const chunks = splitNarrationIntoChunks(scene.narration || '', maxWords);
    if (chunks.length === 0) continue;

    const sceneStart = Number(scene.startSec || 0);
    const sceneEnd = Number(scene.endSec || sceneStart + 4);
    const speakDur = Math.max(0.4, scene.audioDuration || sceneEnd - sceneStart - 0.15);
    const totalChars = chunks.reduce((sum, c) => sum + Math.max(1, c.length), 0);

    let cursor = sceneStart;
    for (const text of chunks) {
      const weight = Math.max(1, text.length) / totalChars;
      const chunkDur = speakDur * weight;
      const start = Number(cursor.toFixed(3));
      const end = Number((cursor + chunkDur).toFixed(3));
      cursor = end;
      cues.push({ index: cueIdx++, start, end, text });
    }
  }

  return cues;
}
