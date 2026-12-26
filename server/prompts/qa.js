export function buildQaPrompt() {
  return `شاهد الفيديو الناتج كاملاً بصوته. ابحث عن:
- عدم تطابق الصورة مع الكلام
- نص مقطوع أو غير مقروء أو خارج المنطقة الآمنة
- خطأ نطق أو تداخل صوتي
- ملل بصري (ثبات الصورة طويلاً)
- قفزات صوتية أو صمت طويل
حدد توقيت كل عيب وسببه وإصلاحه. لا تمدح.
أخرج JSON فقط بالبنية التالية:
{
  "issues": [{ "time": "00:05", "severity": "low|medium|high|critical", "problem": "وصف العيب", "fix": "الإصلاح المقترح", "stage": "writer|audio|timing|director|assets|render" }],
  "pass": false
}`;
}
