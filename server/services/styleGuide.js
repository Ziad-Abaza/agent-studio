import fs from 'fs';
import path from 'path';
import { ROOT_DIR } from '../store.js';

export function loadStyleGuideSummary() {
  const filePath = path.join(ROOT_DIR, 'style-guide.md');
  if (!fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf-8').trim();
}
