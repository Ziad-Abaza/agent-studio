export function buildCriticPrompt({ sources }) {
  return `أنت مشاهد ملول ومحرر صارم. قيّم من 1 إلى 10:
- hook (الخطاف)
- clarity (الوضوح)
- dialect (طبيعية العامية المصرية)
- pacing (الإيقاع)
- truthfulness (صدق الادعاءات مقارنة بالمصادر)

المصادر المرجعية:
${JSON.stringify(sources, null, 2)}

لكل درجة أقل من 8 اقتبس الجملة المسببة واقترح بديلها. لا تجامل.
pass = true فقط إذا كانت كل الدرجات 8 أو أكثر.
أخرج JSON فقط بالبنية التالية:
{
  "scores": { "hook": 0, "clarity": 0, "dialect": 0, "pacing": 0, "truthfulness": 0 },
  "issues": [{ "quote": "الجملة المقتبسة", "problem": "وصف العيب", "fix": "البديل المقترح" }],
  "pass": false
}`;
}
