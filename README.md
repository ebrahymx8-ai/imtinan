# امتنان (Imtinan) 🌸 — النظام السحابي ولوحة الليدر (بدون Firebase Auth)

تطبيق ويب عربي (RTL) أنيق لمتابعة العادات اليومية والمؤقتات التنازلية بتصميم أنثوي ناعم (الوردي الهادئ والأبيض)، مبني بـ **Next.js (App Router) + TypeScript + Cloud Firestore** مع دخول مباشر بالاسم فقط ولوحة تحكم لليدر (`/leader`) محمية برمز PIN بسيط.

## المميزات الرئيسية

1. **دخول مباشر بدون مصادقة (No Firebase Auth)**:
   - عند فتح التطبيق لأول مرة يكتب المستخدم اسمه فقط (بدون إيميل أو كلمة مرور).
   - يُولَّد معرّف فريد (`UUID`) ويُحفظ مع الاسم في `localStorage` للدخول المباشر إلى شاشة العادات.

2. **مزامنة لحظية في Firestore + نسخة احتياطية في `localStorage`**:
   - حفظ العادات اليومية (**الماء**، **القهوة** + منع 3 أيام، **المذاكرة** بقفل صارم، **النوم** مرحلتان 1:30 ص + 8 ساعات، والأقسام المخصصة)، **النقاط**، والعقوبات العشوائية تحت `users/{uid}` و`users/{uid}/days/{YYYY-MM-DD}` و`users/{uid}/logs` بتحديث فوري (`onSnapshot`).

3. **لوحة الليدر المحمية برمز PIN (`/leader`)**:
   - شاشة دخول بسيطة بحقل واحد لإدخال الرمز السري (`NEXT_PUBLIC_LEADER_PIN` والافتراضي `"2026"`).
   - تعرض جدولاً مباشراً بجميع المشتركين في Firestore (الاسم، العادات المكتملة اليوم، النقاط، العقوبات، وآخر تحديث) بالإضافة إلى بطاقات تفاصيل لحظية وتصفير العقوبات وإرسال الملاحظات.

## متغيرات البيئة (`.env.local` و Vercel)

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=imtinan-5574d.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=imtinan-5574d
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=imtinan-5574d.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=112058049305
NEXT_PUBLIC_FIREBASE_APP_ID=1:112058049305:web:d392ac331df76806625b88
NEXT_PUBLIC_LEADER_PIN=2026
```

> تأكد من نشر قواعد [firestore.rules](./firestore.rules) في Cloud Firestore للسماح بالقراءة والكتابة المباشرة دون Firebase Auth.

## التشغيل والتحقق

```bash
npm install
npm run dev
npx tsc --noEmit
npm run lint
npm run build
npm test
```
