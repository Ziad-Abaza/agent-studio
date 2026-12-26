export function buildAssetManagerPrompt({ library }) {
  return `لكل لقطة في storyboard اختر أصلاً من المكتبة التالية:
${JSON.stringify(library, null, 2)}

الأولوية: تسجيلات المستخدم، ثم لقطات مرخصة، ثم صور مولّدة.
لا تولّد صورة تدّعي أنها واجهة برنامج حقيقي. ما لا تجده اطلبه من المستخدم بوصف دقيق في requests.
أخرج JSON فقط بالبنية التالية:
{
  "assets": [{ "shot_id": 0, "path": "مسار الأصل المختار أو فارغ", "source": "user|licensed|generated|missing", "license": "رخصة الأصل" }],
  "requests": ["وصف دقيق لأي أصل مفقود يُطلب من المستخدم"]
}`;
}
