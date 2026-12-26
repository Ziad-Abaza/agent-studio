import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);

  return candidates.find((p) => fs.existsSync(p)) || null;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (e) => reject(new Error(e.message || 'CDP WebSocket error')), { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || 'CDP command error'));
        else resolve(msg.result);
      } else if (msg.method && this.events.has(msg.method)) {
        for (const fn of this.events.get(msg.method)) fn(msg.params);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(eventMethod) {
    return new Promise((resolve) => {
      const list = this.events.get(eventMethod) || [];
      const wrapper = (params) => {
        this.events.set(
          eventMethod,
          (this.events.get(eventMethod) || []).filter((f) => f !== wrapper)
        );
        resolve(params);
      };
      list.push(wrapper);
      this.events.set(eventMethod, list);
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function launchBrowser(width, height) {
  const exe = findBrowserExecutable();
  if (!exe) {
    throw new Error('لم يتم العثور على متصفح Chrome أو Edge لتصيير مشاهد الموشن جرافيك.');
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-studio-chrome-'));
  const proc = spawn(
    exe,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--mute-audio',
      '--remote-debugging-port=0',
      `--window-size=${width},${height}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('انتهت مهلة تشغيل المتصفح المخفي')), 15000);
    let stderrBuf = '';
    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
      const match = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) {
        clearTimeout(timer);
        resolve(Number(match[1]));
      }
    });
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`توقف المتصفح بشكل مفاجئ (code ${code})`));
    });
  });

  const targetsRes = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = await targetsRes.json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error('تعذر الاتصال بصفحة المتصفح المخفي');
  }

  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.ready;

  return {
    cdp,
    cleanup: () => {
      cdp.close();
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    },
  };
}

/**
 * Renders a motion-graphics HTML file frame-by-frame in headless Chrome/Edge
 * and pipes JPEG frames into FFmpeg alongside an optional audio track.
 */
export async function renderHtmlToVideo({
  htmlPath,
  width,
  height,
  duration,
  fps = 24,
  audioPath = null,
  outputPath,
}) {
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const { cdp, cleanup } = await launchBrowser(width, height);

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const loaded = cdp.once('Page.loadEventFired');
    const fileUrl = 'file:///' + path.resolve(htmlPath).replace(/\\/g, '/');
    await cdp.send('Page.navigate', { url: fileUrl });
    await loaded;

    // Wait for fonts and initial layout, then pause auto-play and match target stage dimensions
    await cdp.send('Runtime.evaluate', {
      expression: `(async () => {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        if (typeof window.__setStageSize === 'function') window.__setStageSize(${width}, ${height});
        window.postMessage({ type: 'TOGGLE', playing: false }, '*');
        return true;
      })()`,
      awaitPromise: true,
    });

    const ffmpegArgs = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(fps),
      '-i', 'pipe:0',
    ];

    if (audioPath && fs.existsSync(audioPath)) {
      ffmpegArgs.push('-i', audioPath);
    } else {
      ffmpegArgs.push('-f', 'lavfi', '-i', `anullsrc=channel_layout=stereo:sample_rate=44100:d=${duration}`);
    }

    ffmpegArgs.push(
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '19',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '192k',
      ...(audioPath && fs.existsSync(audioPath) ? ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'] : []),
      '-t', String(duration),
      '-movflags', '+faststart',
      outputPath
    );

    const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', (d) => {
      ffErr += d.toString();
      if (ffErr.length > 4000) ffErr = ffErr.slice(-4000);
    });

    const ffDone = new Promise((resolve, reject) => {
      ff.once('error', reject);
      ff.once('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg exited with code ${code}: ${ffErr.slice(-500)}`));
      });
    });

    const totalFrames = Math.max(1, Math.ceil(duration * fps));
    for (let frame = 0; frame < totalFrames; frame++) {
      const t = Number((frame / fps).toFixed(3));
      await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          if (typeof window.__renderFrameAt === 'function') {
            window.__renderFrameAt(${t});
          } else {
            window.postMessage({ type: 'SEEK', time: ${t} }, '*');
          }
        })()`,
      });

      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 94,
      });

      const buf = Buffer.from(shot.data, 'base64');
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
    }

    ff.stdin.end();
    await ffDone;
    return outputPath;
  } finally {
    cleanup();
  }
}

/**
 * Renders a cover or social poster HTML file to a high-res PNG image.
 */
export async function renderHtmlToImage({ htmlPath, width = 1280, height = 720, outputPath }) {
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const { cdp, cleanup } = await launchBrowser(width, height);
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const loaded = cdp.once('Page.loadEventFired');
    const fileUrl = 'file:///' + path.resolve(htmlPath).replace(/\\/g, '/');
    await cdp.send('Page.navigate', { url: fileUrl });
    await loaded;

    await cdp.send('Runtime.evaluate', {
      expression: `(async () => {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        return true;
      })()`,
      awaitPromise: true,
    });

    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outputPath, Buffer.from(shot.data, 'base64'));
    return outputPath;
  } finally {
    cleanup();
  }
}
