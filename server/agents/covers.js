import fs from 'fs';
import path from 'path';
import { DIRS, appendLog } from '../store.js';
import { renderHtmlToImage } from '../renderer.js';

function generateCoverHtml(project, variantIndex) {
  const colors = project.brand?.colors || {
    primary: '#0F172A',
    secondary: '#1E293B',
    accent: '#38BDF8',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    warning: '#F43F5E',
  };
  const ov = project.coverOverrides || {};
  const titleWords = (ov.headline || project.title || 'إنتاج فيديو بالذكاء الاصطناعي')
    .split(/\s+/)
    .slice(0, 6)
    .join(' ');
  const subText = ov.subheadline || project.idea?.slice(0, 70) || 'إنتاج احترافي متكامل بالذكاء الاصطناعي';
  const badgeText = ov.badge || '';
  const metricValue = ov.metricValue || '10X';
  const channelName = project.brand?.channelName || 'Agent Studio';

  const variantBodies = {
    1: `
      <div class="tag">${badgeText || 'فكرة مركّزة'}</div>
      <div class="big-icon">⚡</div>
      <h1 class="title">${titleWords}</h1>
      <p class="sub">${subText}</p>
    `,
    2: `
      <div class="tag">${badgeText || 'مقارنة سريعة'}</div>
      <div class="split">
        <div class="box before"><span class="lbl">قبل</span><strong>ساعات عمل يدوية</strong></div>
        <div class="box after"><span class="lbl">بعد</span><strong>دقائق بأمر واحد</strong></div>
      </div>
      <h1 class="title">${titleWords}</h1>
    `,
    3: `
      <div class="tag">${badgeText || 'نتيجة قياسية'}</div>
      <div class="giant-num">${metricValue}</div>
      <h1 class="title">${titleWords}</h1>
      <p class="sub">${ov.metricLabel || channelName}</p>
    `,
  };

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%;
      background: linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 100%);
      color: ${colors.textPrimary};
      font-family: 'Cairo', sans-serif;
      display: flex; align-items: center; justify-content: center;
      overflow: hidden; position: relative; padding: 28px; text-align: center;
    }
    .glow {
      position: absolute; width: 280px; height: 280px; border-radius: 50%;
      background: ${colors.accent}; opacity: 0.18; filter: blur(70px);
      top: -60px; left: -60px;
    }
    .logo {
      position: absolute; top: 18px; right: 20px;
      font-size: 13px; font-weight: 800; color: ${colors.accent};
      background: rgba(255,255,255,0.06); padding: 5px 12px; border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.12);
    }
    .wrap { position: relative; z-index: 2; max-width: 92%; }
    .tag {
      display: inline-block; padding: 4px 14px; border-radius: 999px;
      background: ${colors.accent}25; color: ${colors.accent};
      border: 1px solid ${colors.accent}; font-size: 12px; font-weight: 800; margin-bottom: 12px;
    }
    .title { font-size: 28px; font-weight: 900; line-height: 1.25; margin-bottom: 8px; }
    .sub { font-size: 14px; color: ${colors.textSecondary}; }
    .big-icon { font-size: 46px; margin-bottom: 6px; }
    .giant-num {
      font-size: 64px; font-weight: 900; color: ${colors.accent};
      line-height: 1; margin-bottom: 6px; text-shadow: 0 8px 30px ${colors.accent}55;
    }
    .split { display: flex; gap: 12px; justify-content: center; margin-bottom: 14px; }
    .box {
      padding: 12px 16px; border-radius: 14px; font-size: 13px; min-width: 120px;
      display: flex; flex-direction: column; gap: 4px;
    }
    .before { background: rgba(244,63,94,0.15); border: 1px solid ${colors.warning || '#F43F5E'}; }
    .after { background: ${colors.accent}22; border: 1px solid ${colors.accent}; }
    .lbl { font-size: 11px; opacity: 0.8; }
  </style>
</head>
<body>
  <div class="glow"></div>
  <div class="logo">${channelName}</div>
  <div class="wrap">${variantBodies[variantIndex]}</div>
</body>
</html>`;
}

export async function runCoversAgent(project) {
  appendLog(project, 'covers', 'بدأ وكيل الأغلفة والهوية في تصميم 3 بدائل أغلفة وتصييرها كصور PNG عالية الدقة...');
  const coversDir = path.join(DIRS.covers, project.id);
  if (!fs.existsSync(coversDir)) fs.mkdirSync(coversDir, { recursive: true });
  if (!fs.existsSync(DIRS.exportsCovers)) fs.mkdirSync(DIRS.exportsCovers, { recursive: true });

  const labels = [
    'البديل 1: عنصر واحد ضخم + عنوان بارز',
    'البديل 2: مقارنة قبل / بعد',
    'البديل 3: رقم أو نتيجة صادمة',
  ];

  const variants = [];
  for (const idx of [1, 2, 3]) {
    const filePath = path.join(coversDir, `cover-${idx}.html`);
    fs.writeFileSync(filePath, generateCoverHtml(project, idx), 'utf-8');
    const pngName = `${project.id}-cover-${idx}.png`;
    const pngPath = path.join(DIRS.exportsCovers, pngName);
    let pngUrl = null;
    try {
      await renderHtmlToImage({ htmlPath: filePath, width: 1280, height: 720, outputPath: pngPath });
      pngUrl = `/exports/covers/${pngName}`;
    } catch (err) {
      appendLog(project, 'covers', `تعذر تصيير صورة PNG للغلاف ${idx}: ${err.message}`, 'warn');
    }
    variants.push({
      id: idx,
      label: labels[idx - 1],
      url: `/projects/covers/${project.id}/cover-${idx}.html`,
      pngUrl,
    });
  }

  appendLog(project, 'covers', 'تم تصميم وتصيير 3 بدائل أغلفة بنجاح. اختر الغلاف المفضل لاعتماده في التصدير.', 'success');
  return { variants };
}
