import fs from 'fs';
import path from 'path';
import { DIRS, ensureDirs } from '../store.js';

export const DEFAULT_WPS = 2.3;
const CALIBRATION_FILE = path.join(DIRS.privateData, 'voice-calibration.json');

function readCalibrationMap() {
  ensureDirs();
  if (!fs.existsSync(CALIBRATION_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(CALIBRATION_FILE, 'utf-8'));
  } catch {
    return {};
  }
}

export function getCalibratedWps(voice = 'Sulafat') {
  const map = readCalibrationMap();
  const entry = map[voice];
  if (entry && typeof entry.wps === 'number' && entry.wps >= 1.5 && entry.wps <= 3.5) {
    return Number(entry.wps.toFixed(2));
  }
  return DEFAULT_WPS;
}

export function updateVoiceCalibration(voice = 'Sulafat', totalWords, totalSpeakingSec) {
  if (!totalWords || !totalSpeakingSec || totalSpeakingSec <= 1) return getCalibratedWps(voice);
  const measuredWps = totalWords / totalSpeakingSec;
  if (measuredWps < 1.2 || measuredWps > 4.0) return getCalibratedWps(voice);

  const map = readCalibrationMap();
  const prev = map[voice]?.wps || DEFAULT_WPS;
  const blended = Number((prev * 0.6 + measuredWps * 0.4).toFixed(2));

  map[voice] = {
    wps: blended,
    lastMeasured: Number(measuredWps.toFixed(2)),
    samples: (map[voice]?.samples || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(CALIBRATION_FILE, JSON.stringify(map, null, 2), 'utf-8');
  return blended;
}
