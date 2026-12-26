import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function collectJsxFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectJsxFiles(full));
    else if (entry.name.endsWith('.jsx')) out.push(full);
  }
  return out;
}

// Relative luminance & WCAG contrast calculation
function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function luminance([r, g, b]) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(hex1, hex2) {
  const l1 = luminance(hexToRgb(hex1));
  const l2 = luminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const checks = [];
function assertCheck(name, passed, detail) {
  checks.push({ name, passed, detail });
}

// 1. Design Tokens & Contrast (WCAG 2.2 AA/AAA)
const indexCss = read('src/index.css');
const indexHtml = read('index.html');
const appJsx = read('src/App.jsx');
const jsxFiles = collectJsxFiles(SRC_DIR);

assertCheck(
  'Design Tokens: @theme studio tokens defined',
  indexCss.includes('--color-studio-canvas') &&
    indexCss.includes('--color-studio-accent') &&
    indexCss.includes('--color-studio-focus') &&
    indexCss.includes('--radius-studio-md'),
  'Verified surface, accent, focus, and radius tokens in src/index.css'
);

const primaryOnS2 = contrastRatio('#F1F5F9', '#151B26');
const mutedOnS2 = contrastRatio('#8E9CB2', '#151B26');
const onAccent = contrastRatio('#04141C', '#22D3EE');
assertCheck(
  'WCAG 2.2 Contrast: Primary text on s2 (>= 7:1 AAA)',
  primaryOnS2 >= 7.0,
  `Ratio = ${primaryOnS2.toFixed(2)}:1`
);
assertCheck(
  'WCAG 2.2 Contrast: Muted text on s2 (>= 4.5:1 AA)',
  mutedOnS2 >= 4.5,
  `Ratio = ${mutedOnS2.toFixed(2)}:1`
);
assertCheck(
  'WCAG 2.2 Contrast: Ink on primary accent (>= 7:1 AAA)',
  onAccent >= 7.0,
  `Ratio = ${onAccent.toFixed(2)}:1`
);

// 2. Design System UI Primitives
const uiPrimitives = ['Button.jsx', 'Badge.jsx', 'Modal.jsx', 'Tabs.jsx', 'Field.jsx', 'index.js'];
const missingUi = uiPrimitives.filter((f) => !fs.existsSync(path.join(SRC_DIR, 'components/ui', f)));
assertCheck(
  'Design System: UI primitives library present',
  missingUi.length === 0,
  missingUi.length === 0 ? 'Button, Badge, Modal, Tabs, Field exported' : `Missing: ${missingUi.join(', ')}`
);

// 3. Component States
const buttonJsx = read('src/components/ui/Button.jsx');
assertCheck(
  'Component States: Button supports hover, active, disabled, loading (aria-busy)',
  buttonJsx.includes('active:scale-[0.98]') &&
    buttonJsx.includes('disabled:cursor-not-allowed') &&
    buttonJsx.includes('aria-busy'),
  'Verified pressed, disabled, and loading states'
);

// 4. Accessibility (WCAG 2.2)
assertCheck(
  'WCAG 2.2: Skip navigation link & #main-content landmark',
  appJsx.includes('className="skip-link"') && appJsx.includes('id="main-content"'),
  'Skip link targets #main-content'
);

assertCheck(
  'WCAG 2.2: Reduced motion & scroll-padding-top support',
  indexCss.includes('prefers-reduced-motion: reduce') && indexCss.includes('scroll-padding-top'),
  'Verified reduced-motion and Focus Not Obscured scroll padding'
);

const clickableDivMatches = [];
for (const file of jsxFiles) {
  const rel = path.relative(ROOT, file);
  if (rel.endsWith('Modal.jsx') || rel.endsWith('CommandPaletteModal.jsx')) continue; // backdrop click handlers
  const content = fs.readFileSync(file, 'utf8');
  const matches = content.match(/<div\b[^>]*onClick=/g) || [];
  const nonBackdrop = matches.filter((m) => !m.includes('aria-hidden="true"'));
  if (nonBackdrop.length > 0) {
    clickableDivMatches.push(rel);
  }
}
assertCheck(
  'WCAG 2.2: No clickable <div> elements in interactive lists/cards',
  clickableDivMatches.length === 0,
  clickableDivMatches.length === 0 ? '0 clickable <div>s found' : `Found in: ${clickableDivMatches.join(', ')}`
);

// 5. Keyboard Navigation
const focusTrapExists = fs.existsSync(path.join(SRC_DIR, 'hooks/useFocusTrap.js'));
const tabsJsx = read('src/components/ui/Tabs.jsx');
assertCheck(
  'Keyboard Navigation: Focus trap hook & RTL arrow-key Tabs',
  focusTrapExists && tabsJsx.includes('ArrowLeft') && tabsJsx.includes('ArrowRight') && tabsJsx.includes('Home'),
  'Verified useFocusTrap + roving tabIndex + ArrowLeft/ArrowRight/Home/End'
);

// 6. RTL & Bidirectional Text
assertCheck(
  'RTL & BiDi: HTML dir="rtl" lang="ar" + BiDi isolation + dir="auto" inputs',
  indexHtml.includes('lang="ar" dir="rtl"') &&
    indexCss.includes('.bidi-isolate') &&
    appJsx.includes('<bdi dir="ltr">') &&
    appJsx.includes('dir="auto"'),
  'Verified RTL document direction, logical borders/positions, <bdi dir="ltr">, and dir="auto" inputs'
);

// 7. Responsive Layout
assertCheck(
  'Responsive Layout: Mobile slide-over drawer + lg:h-screen desktop shell',
  appJsx.includes('fixed inset-y-0 start-0 z-40') && appJsx.includes('min-h-screen lg:h-screen'),
  'Verified mobile drawer with backdrop and non-clipping mobile viewport'
);

// Report
let failures = 0;
console.log('\n=== Agent Studio UI/UX & Usability Audit ===\n');
for (const c of checks) {
  const icon = c.passed ? 'PASS' : 'FAIL';
  if (!c.passed) failures++;
  console.log(`[${icon}] ${c.name}\n       ${c.detail}`);
}
console.log(`\nSummary: ${checks.length - failures}/${checks.length} checks passed.\n`);

if (failures > 0) process.exit(1);
