<div dir="rtl">

# Agent Team

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

Agent Team هي منصة حوكمة لمشاريع البرمجيات متعددة الوكلاء، مخصصة لـ **مسابقة Huawei ICT Competition الحادية عشرة، مسار الابتكار، الموضوع 2: تصميم وتطبيقات الوكلاء على Huawei Cloud AgentArts**.

لا تستبدل المنصة AgentArts، بل تنظّم وكلاء AgentArts في فريق حقيقي لتسليم البرمجيات، وتضيف طبقة إدارة المشروع:

- تنظيم من ثلاثة مستويات: القائد → القسم → الفريق؛
- إسناد تكيفي للأقسام والفرق؛
- حزم مهام ونطاقات كتابة واضحة؛
- عقود موحدة للتصميم وواجهات API والاعتماديات؛
- ثلاث مراجعات وعمليتا دمج؛
- سجلات العمل والقرارات والمخاطر والأدلة؛
- ربط runtime وtrace الخاصين بـ AgentArts؛
- لوحة Mission Control اختيارية.

## حدود المسؤولية

| الطبقة | المسؤولية |
|---|---|
| AgentArts | بناء الوكلاء وتنسيقهم وتشغيلهم، والنماذج والأدوات والمعرفة وMCP/Skills وAgentOps |
| Agent Team | حالة المشروع، وحزم المهام، والإسناد، وعقود الاتساق، والمراجعة، وإعادة العمل، والدمج، والأدلة، والتصور |

## الحالة الحالية

يحتوي المستودع على أساس عملي لحوكمة المشاريع ولوحة Mission Control. يتم الاحتفاظ بمنفذ Codex كـ**محول تاريخي/محلي**، بينما أُزيل ZCode في 2026-12-02. ويمثل محول AgentArts هدف التكامل الرئيسي الحالي.

لا يجوز الإعلان عن نشر AgentArts عبر الإنترنت قبل توفر endpoint حقيقي وruntime ودليل trace.

## البدء السريع

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

سير العمل المحلي:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

إعداد AgentArts:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

يُقرأ API Key فقط من متغير البيئة المحدد في `apiKeyEnv`، ولا يُحفظ أبداً في `agentarts.json`.

## الوثائق الرئيسية

- [قواعد المنافسة وسياسة التنفيذ](../competition/COMPETITION_RULES.md)
- [خطة المنتج](../策划案.md)
- [معمارية AgentArts](../competition/agentarts-architecture.md)
- [خطة التنفيذ](../competition/roadmap.md)
- [قائمة التسليم](../competition/submission-checklist.md)
- [العرض والتقييم](../competition/demo-and-evaluation.md)
- [بروتوكول AgentArts](../protocol/agentarts.md)
- [سجل التطوير](../competition/development-record.md)

## المبادئ

- AgentArts مسؤولة عن الوكلاء، وAgent Team مسؤولة عن المشروع.
- لا يبدأ سير العمل إلا بشكل صريح.
- مقابلة واحدة للمتطلبات وموافقة واحدة على الخطة.
- لكل مهمة نطاق كتابة ومعايير قبول وأدلة.
- لا يمكن تخطي المراجعات الثلاث وعمليتي الدمج.
- اللوحة اختيارية وهي للقراءة فقط في هذا الإصدار.
- لا يتم عرض مفاتيح API أو التفكير المخفي أو البيانات الحساسة.
- لا تُدرج ادعاءات غير موثقة في مواد المسابقة.

</div>
