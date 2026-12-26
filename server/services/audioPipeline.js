import fs from 'fs';
import path from 'path';
import { DIRS, appendLog, getSettings, listRawAssets } from '../store.js';
import { MODELS } from '../config/models.js';
import { generateVoiceoverForScenes } from '../tts.js';
import { mixVoiceAndBgm } from '../audio.js';
import { extractWordTimestamps, buildSubtitleCues } from '../stt.js';

export function formatSrtTime(sec) {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export async function ensureProjectAudio(project, plan) {
  const montageDir = path.join(DIRS.montage, project.id);
  if (!fs.existsSync(montageDir)) fs.mkdirSync(montageDir, { recursive: true });

  const rawAssets = listRawAssets();
  const selectedSet = new Set(project.selectedAssets || []);
  const userAudioAsset = rawAssets.find((a) => a.type === 'audio' && selectedSet.has(a.name));

  let voicePath = userAudioAsset ? path.join(DIRS.raw, userAudioAsset.name) : path.join(montageDir, 'voice.wav');
  let voiceUrl = userAudioAsset ? `/raw/${encodeURIComponent(userAudioAsset.name)}` : null;
  const audioOutPath = path.join(montageDir, 'audio.mp3');

  if (
    !userAudioAsset &&
    fs.existsSync(voicePath) &&
    fs.statSync(voicePath).size > 1000 &&
    fs.existsSync(audioOutPath) &&
    fs.statSync(audioOutPath).size > 1000 &&
    Array.isArray(plan.subtitleCues) &&
    plan.subtitleCues.length > 0
  ) {
    return {
      voiceUrl: `/projects/montage/${project.id}/voice.wav`,
      audioUrl: `/projects/montage/${project.id}/audio.mp3`,
      plan,
    };
  }

  if (!userAudioAsset && Array.isArray(plan.scenes) && plan.scenes.length > 0) {
    const settings = getSettings();
    const ttsResult = await generateVoiceoverForScenes({
      scenes: plan.scenes,
      outputDir: montageDir,
      ttsProvider: settings.ttsProvider || 'gemini',
      apiKey: settings.apiKey || process.env.GEMINI_API_KEY || '',
      voice: project.ttsVoice || settings.ttsVoice || MODELS.tts.defaultVoice,
      rate: project.ttsRate || settings.ttsRate || '+0%',
      style: settings.ttsStyle || MODELS.tts.defaultStyle,
    });

    voicePath = ttsResult.voicePath;
    plan.scenes = ttsResult.scenes;
    plan.totalDuration = ttsResult.totalDuration;
    voiceUrl = `/projects/montage/${project.id}/voice.wav`;
    if (project.stages.planning.output) {
      project.stages.planning.output.scenes = ttsResult.scenes;
      project.stages.planning.output.totalDuration = ttsResult.totalDuration;
    }
    appendLog(project, 'montage', `تم توليد التعليق الصوتي ومزامنة المشاهد (${ttsResult.totalDuration} ثانية).`, 'success');
  }

  let whisperWords = [];
  if (voicePath && fs.existsSync(voicePath)) {
    const sttRes = await extractWordTimestamps(voicePath, {
      language: MODELS.stt.language,
      modelSize: MODELS.stt.whisperSize,
    });
    whisperWords = sttRes.words;
    appendLog(
      project,
      'montage',
      `تم استخراج توقيت ${whisperWords.length} كلمة عبر faster-whisper ومطابقتها مع نص السيناريو الأصلي.`,
      'success'
    );
  }
  plan.subtitleCues = buildSubtitleCues(plan.scenes || [], whisperWords, 4);

  const audioSettings = project.audioSettings || {};
  const mixedPath = await mixVoiceAndBgm({
    voicePath: voicePath && fs.existsSync(voicePath) ? voicePath : null,
    bgmPreset: audioSettings.bgmPreset ?? 'none',
    customBgmAsset: audioSettings.customBgmAsset || '',
    bgmVolume: audioSettings.bgmVolume ?? 0.18,
    duration: plan.totalDuration || project.targetDuration || 30,
    workDir: montageDir,
    outputPath: audioOutPath,
  });

  const audioUrl = mixedPath ? `/projects/montage/${project.id}/audio.mp3` : voiceUrl;
  return { voiceUrl, audioUrl, plan };
}
