/**
 * Single source of truth for all AI, TTS, Music, and STT model names used in Agent Studio.
 */
export const MODELS = {
  llm: {
    strong: 'gemini-3.1-pro-preview',
    fast: 'gemini-3-flash-preview',
    geminiDefault: 'gemini-3-flash-preview',
    geminiFallbacks: [
      'gemini-3-flash-preview',
      'gemini-3.1-flash-lite-preview',
    ],
    openaiDefault: 'gpt-4o-mini',
  },
  agents: {
    researcher: 'gemini-3-flash-preview',
    writer: 'gemini-3.1-pro-preview',
    critic: 'gemini-3-flash-preview',
    director: 'gemini-3.1-pro-preview',
    assetManager: 'gemini-3-flash-preview',
    qa: 'gemini-3.1-pro-preview',
  },
  tts: {
    gemini: 'gemini-3.8-flash-tts',
    defaultVoice: 'Sulafat',
    defaultStyle: 'warm, casual, conversational Egyptian Arabic',
  },
  music: {
    gemini: 'lyria-3-clip-preview',
  },
  stt: {
    whisperSize: 'small',
    language: 'ar',
  },
};
