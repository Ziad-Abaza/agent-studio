import fs from 'fs';
import path from 'path';
import { DIRS, getProject, saveProject, appendLog } from './store.js';
import { validateStageOutput } from './schemas/stages.js';
import { runPlanningAgent } from './agents/planning.js';
import { runMotionAgent } from './agents/motion.js';
import { runMontageAgent } from './agents/montage.js';
import { runCoversAgent } from './agents/covers.js';
import { runExportAgent } from './agents/export.js';
import { runResearcherAgent } from './agents/researcher.js';
import { runWriterAgent } from './agents/writer.js';
import { runCriticAgent } from './agents/critic.js';
import { runDirectorAgent } from './agents/director.js';
import { runAssetManagerAgent } from './agents/assetManager.js';
import { runQaAgent } from './agents/qa.js';

export const STAGE_ORDER = ['planning', 'director', 'motion', 'montage', 'covers', 'export'];

export const PRODUCTION_ORDER = [
  'research',
  'writer',
  'critic',
  'audio',
  'timing',
  'director',
  'assets',
  'render',
  'auto_check',
  'qa',
];

const AGENT_JSON_FILES = {
  research: 'research.json',
  writer: 'script.json',
  critic: 'review.json',
  director: 'storyboard.json',
  assets: 'assets.json',
  qa: 'qa.json',
};

export function readAgentJson(projectId, agentKey) {
  const filename = AGENT_JSON_FILES[agentKey] || `${agentKey}.json`;
  const filePath = path.join(DIRS.studioProjects, projectId, 'stages', filename);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

export function writeAgentJson(projectId, agentKey, data) {
  const filename = AGENT_JSON_FILES[agentKey] || `${agentKey}.json`;
  const filePath = path.join(DIRS.studioProjects, projectId, 'stages', filename);
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  return filePath;
}

/**
 * Runs the Writer <-> Critic loop (max 2 retries) and returns { research, script, review }.
 * Throws an explicit error with the critic's issues if it still fails after 2 retries.
 */
export async function runScriptWithCriticLoop(projectId) {
  const project = getProject(projectId);
  if (!project) throw new Error('Project not found');

  let research = readAgentJson(projectId, 'research');
  if (!research) {
    research = await runResearcherAgent({ project });
    writeAgentJson(projectId, 'research', research);
  }

  let feedback = '';
  let script = null;
  let review = null;
  const maxCycles = 3; // initial + max 2 retries

  for (let cycle = 1; cycle <= maxCycles; cycle++) {
    script = await runWriterAgent({ project, research, feedback });
    writeAgentJson(projectId, 'writer', script);

    review = await runCriticAgent({ project, script, research });
    writeAgentJson(projectId, 'critic', review);

    if (review.pass) {
      saveProject(project);
      return { research, script, review, cycles: cycle };
    }

    feedback = review.issues.map((i) => `- "${i.quote}": ${i.problem} -> ${i.fix}`).join('\n');
    appendLog(project, 'critic', `دورة المراجعة ${cycle}/${maxCycles} لم تنجح؛ إعادة التوجيه للكاتب...`, 'warn');
  }

  saveProject(project);
  const summary = review.issues.map((i) => `${i.problem} (${i.fix})`).join(' | ');
  throw new Error(`توقف خط الإنتاج بعد دورتي إعادة محاولة للناقد: ${summary}`);
}

export {
  runResearcherAgent,
  runWriterAgent,
  runCriticAgent,
  runDirectorAgent,
  runAssetManagerAgent,
  runQaAgent,
};

const STAGE_RUNNERS = {
  planning: runPlanningAgent,
  director: runDirectorAgent,
  motion: runMotionAgent,
  montage: runMontageAgent,
  covers: runCoversAgent,
  export: runExportAgent,
};

const activeRuns = new Map(); // projectId -> { paused: boolean }

function getStageFilePath(projectId, stage) {
  return path.join(DIRS.studioProjects, projectId, 'stages', `${stage}.json`);
}

export function readStageJson(projectId, stage) {
  const filePath = getStageFilePath(projectId, stage);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

export function writeStageJson(projectId, stage, data) {
  const filePath = getStageFilePath(projectId, stage);
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  return filePath;
}

function hydrateStagesFromDisk(project) {
  for (const s of STAGE_ORDER) {
    if (!project.stages[s]) {
      project.stages[s] = { status: 'pending', updatedAt: null, output: null, error: null };
    }
    if (!project.stages[s]?.output) {
      const diskOut = readStageJson(project.id, s);
      if (diskOut) {
        project.stages[s].output = diskOut;
      }
    }
  }
}

export function pauseProjectPipeline(projectId) {
  const run = activeRuns.get(projectId);
  if (run) run.paused = true;
  const project = getProject(projectId);
  if (project) {
    project.status = 'paused';
    appendLog(project, project.currentStage, 'تم إيقاف خط الإنتاج مؤقتاً بناءً على طلبك.', 'warn');
    saveProject(project);
  }
  return project;
}

export async function executeStage(projectId, stage, feedback = '') {
  const project = getProject(projectId);
  if (!project) throw new Error('Project not found');
  const runner = STAGE_RUNNERS[stage];
  if (!runner) throw new Error(`Unknown stage: ${stage}`);

  hydrateStagesFromDisk(project);

  project.currentStage = stage;
  project.status = 'running';
  project.stages[stage].status = 'running';
  project.stages[stage].error = null;
  saveProject(project);

  try {
    const rawOutput = await runner(project, feedback);
    const validatedOutput = validateStageOutput(stage, rawOutput);

    writeStageJson(projectId, stage, validatedOutput);
    if (stage !== 'planning' && project.stages.planning?.output) {
      // Persist any timing/asset updates made to planning during motion/montage
      writeStageJson(projectId, 'planning', project.stages.planning.output);
    }

    project.stages[stage] = {
      status: 'completed',
      updatedAt: new Date().toISOString(),
      output: validatedOutput,
      error: null,
    };

    const nextIdx = STAGE_ORDER.indexOf(stage) + 1;
    if (nextIdx >= STAGE_ORDER.length) {
      project.status = 'completed';
    } else if (project.approvalMode === 'manual') {
      project.status = 'waiting_approval';
      project.currentStage = STAGE_ORDER[nextIdx];
    }

    saveProject(project);
    return project;
  } catch (err) {
    project.stages[stage].status = 'error';
    project.stages[stage].error = err.message;
    project.status = 'error';
    appendLog(project, stage, `حدث خطأ: ${err.message}`, 'error');
    saveProject(project);
    throw err;
  }
}

export async function runPipeline(projectId, startFromStage = null) {
  const runState = { paused: false };
  activeRuns.set(projectId, runState);

  try {
    let project = getProject(projectId);
    if (!project) throw new Error('Project not found');

    const startIdx = startFromStage
      ? Math.max(0, STAGE_ORDER.indexOf(startFromStage))
      : Math.max(0, STAGE_ORDER.findIndex((s) => project.stages[s].status !== 'completed'));

    for (let i = startIdx; i < STAGE_ORDER.length; i++) {
      if (runState.paused) break;
      const stage = STAGE_ORDER[i];
      project = await executeStage(projectId, stage);
      if (project.approvalMode === 'manual' && i < STAGE_ORDER.length - 1) {
        break;
      }
    }
    return getProject(projectId);
  } finally {
    activeRuns.delete(projectId);
  }
}
