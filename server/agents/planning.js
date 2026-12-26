import { appendLog, getPerformanceLessons, listRawAssets } from '../store.js';
import { callLLMJson } from '../services/llm.js';

export async function runPlanningAgent(project, feedback = '') {
  appendLog(project, 'planning', 'بدأ وكيل التخطيط والسيناريو في تحليل الفكرة ومتطلبات البراند...');

  const targetSec = Math.max(15, Number(project.targetDuration) || 30);
  const targetWordCount = Math.round(targetSec * 2.2);

  const systemPrompt = `أنت مخرج ومصمم موشن جرافيك وإعلانات ترويجية محترف. أعد مخرجاً بصيغة JSON فقط يحتوي على:
{
  "summary": "ملخص الخطة",
  "hook": "جملة الخطاف الأولى",
  "totalDuration": number,
  "scenes": [
    {
      "id": 1,
      "title": "اسم المشهد",
      "startSec": 0,
      "endSec": 6,
      "narration": "نص التعليق الصوتي كما يُنطق طبيعياً",
      "onScreenText": "عنوان قصير على الشاشة (بحد أقصى 6 كلمات)",
      "visualType": "hero-hook | product-showcase | before-after | stat-counter | process-flow | feature-grid | cta-outro",
      "visualDirection": "وصف دقيق للحركة والعناصر البصرية",
      "imagePrompt": "وصف بالإنجليزية لتوليد صورة أو رسمة بصرية احترافية تعبر عن المشهد بدون أي نصوص",
      "statNumber": "رقم حقيقي فقط إن وُجد في الفكرة أو النص، وإلا null",
      "beforeText": "اختياري لنمط before-after",
      "afterText": "اختياري لنمط before-after"
    }
  ]
}
قواعد مهمة:
1. اكتب التعليق الصوتي (narration) بالعامية المصرية الطبيعية كما تتكلم (مثال: "جهازك بقى تقيل فجأة؟ غالباً السبب واحد من التلاتة دول.") ولا تخلط الفصحى بلهجات غير مصرية.
2. استخدم علامات الترقيم (، . ؟) و <short pause> للتحكم في الوقفات الطبيعية.
3. التزم بالمدة المستهدفة (${targetSec} ثانية) بحيث يكون إجمالي كلمات التعليق الصوتي حوالي ${targetWordCount} كلمة فقط.
4. التزم بحد أقصى 6 كلمات في onScreenText ولا تخترع أرقاماً أو نسباً غير موجودة في طلب المستخدم.
5. نوّع في visualType بين المشاهد واجعل المشهد الأول hero-hook والمشهد الأخير cta-outro.`;

  const selectedSet = new Set(project.selectedAssets || []);
  const selectedAssetDetails = listRawAssets()
    .filter((a) => selectedSet.has(a.name))
    .map((a) => `- ${a.name} (${a.type}${a.description ? `: ${a.description}` : ''})`)
    .join('\n');

  const lessons = getPerformanceLessons();
  const lessonsText =
    lessons.length > 0
      ? lessons
          .map(
            (l) =>
              `- "${l.title}" | Hook: "${l.hook}" | Retention3s: ${l.retention3s ?? 'N/A'}% | Completion: ${l.completionRate ?? 'N/A'}%`
          )
          .join('\n')
      : 'لا توجد بيانات أداء سابقة';

  const brandInfo = project.brand
    ? `اسم القناة: ${project.brand.channelName || 'غير محدد'} | النبرة: ${project.brand.voiceTone || 'غير محدد'} | CTA: ${project.brand.cta || 'غير محدد'}`
    : 'غير محدد';

  const userPrompt = `العنوان: ${project.title}
الفكرة: ${project.idea}
نوع المحتوى الترويجي: ${project.promoPreset || 'general'}
الجمهور المستهدف: ${project.audience || 'الجمهور العام'}
نبرة الأسلوب: ${project.tone || 'educational'}
النص المبدئي: ${project.script || 'غير محدد'}
الصيغة: ${project.format}
المدة المستهدفة: ${targetSec} ثانية
الهاشتاجات: ${(project.hashtags || []).join(' ') || 'لا يوجد'}
هوية البراند: ${brandInfo}
الأصول المختارة:\n${selectedAssetDetails || 'لا يوجد أصول مختارة'}
دروس الأداء السابقة:\n${lessonsText}
ملاحظات إضافية: ${feedback || 'لا يوجد'}`;

  const { data: plan } = await callLLMJson(systemPrompt, userPrompt);
  if (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    throw new Error('أعاد نموذج الذكاء الاصطناعي خطة بدون مشاهد صالحة.');
  }
  plan.generatedBy = 'llm';

  appendLog(
    project,
    'planning',
    `تم إعداد خطة الإنتاج (${plan.scenes.length} مشاهد، المدة ${plan.totalDuration} ثانية).`,
    'success'
  );
  return plan;
}
