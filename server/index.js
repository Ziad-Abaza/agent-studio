import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  ROOT_DIR,
  DIRS,
  ensureDirs,
  getSettings,
  saveSettings,
  sanitizeSettingsForClient,
  isValidId,
  parseBrandMd,
  saveBrandMd,
  listRawAssets,
  updateRawAssetMeta,
  deleteRawAsset,
  listProjects,
  getProject,
  createProject,
  saveProject,
  deleteProject,
  appendLog,
} from './store.js';
import { checkFfmpeg } from './ffmpeg.js';
import { executeStage, runPipeline, pauseProjectPipeline, STAGE_ORDER, writeStageJson } from './orchestrator.js';
import { getMotionAssetsDir, generateSceneVisual, syncRawImageToAssets } from './media.js';

ensureDirs();
const app = express();
const PORT = process.env.PORT || 3847;
const HOST = '127.0.0.1';

const ALLOWED_ORIGINS = new Set([
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.FRONTEND_ORIGIN ? [process.env.FRONTEND_ORIGIN] : []),
]);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
  }),
);
app.use(express.json({ limit: '10mb' }));

// Static serving for previews & exports (never expose studio-projects/)
const staticRawHeaders = (_res) => {
  _res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; img-src 'self' data:; media-src 'self'; script-src 'none'; object-src 'none'"
  );
};
const staticPreviewHeaders = (_res) => {
  _res.setHeader(
    'Content-Security-Policy',
    "default-src 'self' 'unsafe-inline' data: blob: https://fonts.googleapis.com https://fonts.gstatic.com; connect-src 'none'; object-src 'none'"
  );
};

app.use('/projects/studio-projects', (_req, res) => {
  res.status(403).json({ error: 'Forbidden' });
});
app.use('/projects/motion', express.static(DIRS.motion, { setHeaders: staticPreviewHeaders }));
app.use('/projects/montage', express.static(DIRS.montage, { setHeaders: staticRawHeaders }));
app.use('/projects/covers', express.static(DIRS.covers, { setHeaders: staticPreviewHeaders }));
app.use('/exports', express.static(DIRS.exports, { setHeaders: staticRawHeaders }));
app.use('/raw', express.static(DIRS.raw, { setHeaders: staticRawHeaders }));

// Simple in-memory rate limiter for expensive AI/upload endpoints
const rateBuckets = new Map();
function rateLimit(maxHits, windowMs) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.baseUrl}${req.route?.path || req.path}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxHits) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات، حاول بعد قليل.' });
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  };
}

app.param('id', (req, res, next, id) => {
  if (!isValidId(id)) {
    return res.status(400).json({ error: 'Invalid project id' });
  }
  next();
});

// Multer for raw asset uploads (strict extension allowlist & size limit)
const ALLOWED_UPLOAD_EXTS = new Set([
  '.mp4', '.mov', '.webm', '.mkv',
  '.mp3', '.wav', '.m4a', '.aac', '.ogg',
  '.png', '.jpg', '.jpeg', '.webp', '.svg',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, DIRS.raw),
    filename: (_req, file, cb) => {
      const base = path.basename(file.originalname).replace(/[^\w.\-\u0600-\u06FF]/g, '_');
      const safeName = base === 'README.md' || base === '.gitkeep' ? `asset_${Date.now()}_${base}` : base;
      cb(null, safeName);
    },
  }),
  limits: {
    fileSize: 200 * 1024 * 1024, // 200 MB max per file
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_UPLOAD_EXTS.has(ext)) {
      return cb(new Error(`نوع الملف غير مدعوم أو غير آمن: ${ext || 'unknown'}`));
    }
    cb(null, true);
  },
});

// Health & capabilities
app.get('/api/health', async (_req, res) => {
  const ffmpeg = await checkFfmpeg();
  res.json({ ok: true, ffmpeg, rootDir: ROOT_DIR });
});

// Settings
app.get('/api/settings', (_req, res) => {
  res.json(sanitizeSettingsForClient(getSettings()));
});

app.put('/api/settings', (req, res) => {
  const updated = saveSettings(req.body);
  res.json(sanitizeSettingsForClient(updated));
});

// Brand guidelines (brand.md)
app.get('/api/brand', (_req, res) => {
  res.json(parseBrandMd());
});

app.put('/api/brand', (req, res) => {
  res.json(saveBrandMd(req.body));
});

// Raw assets
app.get('/api/assets', (_req, res) => {
  res.json(listRawAssets());
});

app.post('/api/assets/upload', rateLimit(20, 60_000), upload.array('files', 10), (req, res) => {
  const uploadedNames = req.files?.map((f) => f.filename) || [];
  const current = listRawAssets();
  for (const name of uploadedNames) {
    const asset = current.find((a) => a.name === name);
    if (asset && asset.type === 'image') {
      updateRawAssetMeta(name, {
        assetType: asset.assetType,
        description: asset.description,
        tags: asset.tags,
        faceFocus: asset.faceFocus,
      });
    }
  }
  res.json({ uploaded: uploadedNames, assets: listRawAssets() });
});

app.patch('/api/assets/:name', (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const updated = updateRawAssetMeta(name, req.body || {});
  if (!updated) return res.status(400).json({ error: 'Invalid asset name' });
  res.json({ updated, assets: listRawAssets() });
});

app.delete('/api/assets/:name', (req, res) => {
  const deleted = deleteRawAsset(decodeURIComponent(req.params.name));
  res.json({ deleted, assets: listRawAssets() });
});

// Projects CRUD
app.get('/api/projects', (_req, res) => {
  res.json(listProjects());
});

app.post('/api/projects', (req, res) => {
  const project = createProject(req.body);
  res.status(201).json(project);
});

app.get('/api/projects/:id', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

app.patch('/api/projects/:id', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const allowed = [
    'title',
    'idea',
    'script',
    'audience',
    'tone',
    'promoPreset',
    'hashtags',
    'format',
    'mode',
    'targetDuration',
    'approvalMode',
    'ttsVoice',
    'ttsRate',
    'audioSettings',
    'selectedAssets',
    'selectedCover',
    'brand',
    'motionSettings',
    'renderSettings',
    'coverOverrides',
    'analytics',
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) project[key] = req.body[key];
  }
  saveProject(project);
  res.json(project);
});

// Allow editing a stage's output directly (e.g., edited plan/scenes or SRT)
app.patch('/api/projects/:id/stages/:stage', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const { stage } = req.params;
  if (!STAGE_ORDER.includes(stage)) return res.status(400).json({ error: 'Invalid stage' });

  if (req.body.output !== undefined) {
    project.stages[stage].output = req.body.output;
    project.stages[stage].updatedAt = new Date().toISOString();
    writeStageJson(project.id, stage, req.body.output);
    if (stage === 'montage') {
      const montageDir = path.join(DIRS.montage, project.id);
      fs.mkdirSync(montageDir, { recursive: true });
      if (req.body.output.srtContent !== undefined) {
        fs.writeFileSync(path.join(montageDir, 'subs.srt'), req.body.output.srtContent, 'utf-8');
      }
      if (req.body.output.cutPlan !== undefined) {
        fs.writeFileSync(path.join(montageDir, 'cut-plan.json'), JSON.stringify(req.body.output.cutPlan, null, 2), 'utf-8');
      }
    }
    appendLog(project, stage, 'تم حفظ تعديلاتك اليدوية على مخرجات المرحلة.', 'info');
    saveProject(project);
  }
  res.json(project);
});

app.post('/api/projects/:id/duplicate', (req, res) => {
  const orig = getProject(req.params.id);
  if (!orig) return res.status(404).json({ error: 'Project not found' });
  const copy = createProject({
    title: `${orig.title} (نسخة)`,
    idea: orig.idea,
    script: orig.script,
    format: orig.format,
    mode: orig.mode,
    targetDuration: orig.targetDuration,
    approvalMode: orig.approvalMode,
    ttsVoice: orig.ttsVoice,
    ttsRate: orig.ttsRate,
    selectedAssets: orig.selectedAssets,
    brand: orig.brand,
  });
  res.status(201).json(copy);
});

app.delete('/api/projects/:id', (req, res) => {
  const ok = deleteProject(req.params.id);
  res.json({ deleted: ok });
});

app.get('/api/projects/:id/motion-code', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const indexPath = path.join(DIRS.motion, project.id, 'index.html');
  if (!fs.existsSync(indexPath)) return res.json({ code: '' });
  res.json({ code: fs.readFileSync(indexPath, 'utf-8') });
});

app.put('/api/projects/:id/motion-code', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const motionDir = path.join(DIRS.motion, project.id);
  fs.mkdirSync(motionDir, { recursive: true });
  const indexPath = path.join(motionDir, 'index.html');
  fs.writeFileSync(indexPath, req.body?.code || '', 'utf-8');
  project.stages.motion.updatedAt = new Date().toISOString();
  appendLog(project, 'motion', 'تم حفظ التعديلات اليدوية على كود الموشن جرافيك.', 'info');
  saveProject(project);
  res.json(project);
});

app.delete('/api/projects/:id/logs', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  project.logs = [];
  saveProject(project);
  res.json(project);
});

app.post('/api/projects/:id/analytics', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const { retention3s, completionRate, notes } = req.body || {};
  project.analytics = {
    retention3s: retention3s !== undefined && retention3s !== null ? Number(retention3s) : null,
    completionRate: completionRate !== undefined && completionRate !== null ? Number(completionRate) : null,
    notes: String(notes || '').trim(),
    recordedAt: new Date().toISOString(),
  };
  appendLog(
    project,
    'system',
    `تم تسجيل مؤشرات الأداء: الاستمرار بعد 3 ثوانٍ (${project.analytics.retention3s ?? '-'}%)، الإكمال (${project.analytics.completionRate ?? '-'}%).`,
    'info'
  );
  saveProject(project);
  res.json(project);
});

// Pipeline orchestration endpoints
app.post('/api/projects/:id/run', rateLimit(20, 60_000), (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const { stage, approvalMode, feedback } = req.body || {};
  if (approvalMode) {
    project.approvalMode = approvalMode;
    saveProject(project);
  }

  // Run asynchronously so UI stays responsive and polls/updates live
  if (stage) {
    executeStage(req.params.id, stage, feedback).catch((e) => console.error(e));
  } else {
    runPipeline(req.params.id).catch((e) => console.error(e));
  }
  res.json({ started: true, project: getProject(req.params.id) });
});

app.post('/api/projects/:id/approve', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const nextStage = req.body?.nextStage || project.currentStage;
  appendLog(project, nextStage, 'تم اعتماد المرحلة السابقة. جاري الانتقال للمرحلة التالية...', 'info');
  saveProject(project);

  runPipeline(req.params.id, nextStage).catch((e) => console.error(e));
  res.json({ approved: true, project: getProject(req.params.id) });
});

app.post('/api/projects/:id/pause', (req, res) => {
  const project = pauseProjectPipeline(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

// Generate or assign visual asset for a specific scene
app.post('/api/projects/:id/scenes/:sceneIdx/image', rateLimit(30, 60_000), async (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const scenes = project.stages?.planning?.output?.scenes;
  const idx = Number(req.params.sceneIdx);
  if (!Array.isArray(scenes) || !scenes[idx]) {
    return res.status(404).json({ error: 'Scene not found' });
  }

  const assetsDir = getMotionAssetsDir(project.id);
  const { assetName, imagePrompt } = req.body || {};

  if (assetName) {
    const rel = syncRawImageToAssets(assetName, assetsDir);
    scenes[idx].assetName = assetName;
    scenes[idx].resolvedImage = rel;
    scenes[idx].imageUrl = `/projects/motion/${project.id}/assets/${path.basename(rel)}`;
    scenes[idx].imageSource = 'raw-asset';
  } else {
    if (imagePrompt) scenes[idx].imagePrompt = imagePrompt;
    const gen = await generateSceneVisual({
      project,
      scene: scenes[idx],
      sceneIndex: idx,
      assetsDir,
      forceAi: true,
    });
    scenes[idx].assetName = '';
    scenes[idx].resolvedImage = gen.relPath;
    scenes[idx].imageUrl = gen.publicUrl;
    scenes[idx].imageSource = gen.source;
  }

  saveProject(project);
  res.json({ scene: scenes[idx], project });
});

// Serve built frontend in production
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err, _req, res, next) => {
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS' });
  }
  if (err && (err.name === 'MulterError' || err.message?.includes('نوع الملف'))) {
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    console.error('Unhandled server error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
  return next();
});

if (process.env.STUDIO_NO_LISTEN !== '1') {
  app.listen(PORT, HOST, () => {
    console.log(`🎬 Agent Studio Server running at http://${HOST}:${PORT}`);
  });
}

export { app };
