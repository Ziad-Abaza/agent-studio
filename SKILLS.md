# المهارات المثبتة والتراخيص (Installed Skills & Licenses)

هذا الملف يوثق المهارات المثبتة على مستوى المشروع فقط في `.agents/skills/` وملف القفل `skills-lock.json`.

## 1. المهارات المثبتة

| المصدر | المهارات | الإصدار / الـ Commit | الرخصة |
|---|---|---|---|
| `remotion-dev/skills` | 14 مهارة: `remotion-best-practices`, `remotion-captions`, `remotion-create`, `remotion-docs`, `remotion-elements`, `remotion-interactivity`, `remotion-license`, `remotion-maps`, `remotion-markup`, `remotion-multimedia`, `remotion-render`, `remotion-saas`, `remotion-studio`, `remotion-upgrade` | `4.0.551` (commit `2d814248b8204fd4ee081ec67a8d334f020a3b88`) | **Remotion License** (Source-available / رخصة تجارية خاصة) |
| `google-gemini/gemini-skills` | `gemini-api-dev` | commit `f4f25e3c8b55af599231b0a00f97dfd56d031cb2` | غير مرفق ملف `LICENSE` داخل المجلد المنسوخ؛ يرجى مراجعة مستودع `google-gemini/gemini-skills` |
| محلي (المشروع) | `studio-production` (`.agents/skills/studio-production/SKILL.md`) | خاص بالمشروع | خاص بالمشروع (`agent-studio`) |

## 2. مراجعة رخصة Remotion وهل تنطبق عليك؟

وفقاً لملف `.agents/skills/remotion-license/SKILL.md` (النسخة `4.0.551`):
- **الاستخدام المجاني:** يُسمح باستخدام Remotion مجاناً **للأفراد** وللمؤسسات/الشركات التي يبلغ عدد موظفيها **3 أشخاص أو أقل** (headcount of up to 3 people).
- **الاستخدام التجاري المدفوع (Company License):** تنطبق عليك الرخصة المدفوعة فقط إذا كنت تستخدم Remotion ضمن شركة أو فريق يضم **4 أشخاص فأكثر** (أو في حال توزيع تطبيق SaaS يقدم رندرة للمستخدمين وفق شروط Remotion).
- **الخلاصة لك:**
  - إذا كنت تعمل **فردياً** أو ضمن فريق من **1 إلى 3 أشخاص**: الاستخدام **مجاني** ولا تحتاج لشراء رخصة.
  - إذا كان فريقك/شركتك **4 أشخاص فأكثر**: يلزم شراء رخصة شركة (`Company License`) وإضافة مفتاح الرخصة العام (`Config.setPublicLicenseKey(...)`).
