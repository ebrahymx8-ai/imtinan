# امتنان (Imtinan) 🌸 — النظام السحابي ولوحة الليدر

تطبيق ويب عربي (RTL) أنيق لمتابعة العادات اليومية والمؤقتات التنازلية بتصميم أنثوي ناعم (الوردي الهادئ والأبيض)، مبني بـ **Next.js (App Router) + TypeScript + Firebase (Firestore & Authentication)** مع مزامنة سحابية لحظية ولوحة تحكم مباشرة للّيدر (`/leader`).

## المميزات الرئيسية

1. **الربط السحابي وحسابات المستخدمين (Firebase Auth + Firestore)**:
   - تسجيل دخول سريع (الاسم + الإيميل) أو إنشاء حساب / تسجيل دخول بالبريد وكلمة المرور.
   - حفظ بيانات كل مستخدم تلقائياً في `users/{uid}` مع `name`, `email`, `role: 'leader' | 'member'`, `createdAt`.
   - تحديد حساب الليدر تلقائياً عبر متغير البيئة `NEXT_PUBLIC_LEADER_EMAIL` أو عبر تعديل الحقل `role: 'leader'` في Firestore.

2. **حفظ نشاط المشتركين لحظياً**:
   - المهام اليومية الأربع الأساسية (**الماء** كل ساعة، **القهوة** كوب واحد + منع 3 أيام عند العقوبة، **المذاكرة** جلسة ساعة بقفل صارم، **النوم** مرحلتان 1:30 ص + 8 ساعات) والأقسام المخصصة.
   - عند أي إجراء (تسجيل "تم"، بدء/إكمال المذاكرة، تعديل الجدول، أو انتهاء الوقت وتطبيق عقوبة عشوائية) يُحدّث السجل فوراً في:
     - `users/{uid}/days/{YYYY-MM-DD}`
     - `users/{uid}/logs/{logId}`
     - ملخص اليوم المباشر داخل `users/{uid}.todaySummary` مع الطابع الزمني `updatedAt`.

3. **لوحة الليدر المباشرة (`/leader`)**:
   - متاحة فقط لحساب الليدر، وتعرض جميع المشتركين في بطاقات مباشرة عبر `onSnapshot`.
   - تعرض نسبة الإنجاز اليومي، وحالة كل مهمة مع علامة إنجاز خضراء أو تنبيه أحمر عند انتهاء الوقت دون إنجاز.
   - تعرض آخر نشاط وسجل العقوبات النشطة مع إمكانية إزالة عقوبة أو تصفير العقوبات وإرسال ملاحظات فورية تظهر على شاشة المشترك، بالإضافة إلى سجل النشاط الكامل لحظياً.

## إعداد Firebase ومتغيرات البيئة

1. انسخ ملف `.env.example` إلى `.env.local` (وأضف نفس القيم في إعدادات مشروعك على **Vercel**):

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_LEADER_EMAIL=leader@example.com
```

2. في **Firebase Console**:
   - فعّل **Authentication** → **Email/Password** و **Anonymous** (للدخول السريع).
   - أنشئ قاعدة **Cloud Firestore** وانسخ قواعد الحماية من ملف `firestore.rules`.

## التشغيل والتحقق

```bash
npm install
npm run dev
```

التحقق من الأنواع والتنسيق والبناء:

```bash
npx tsc --noEmit
npm run lint
npm run build
```
