# حيدر 711 X — إعادة بناء أولية (الويب + Android)

## ما الذي تغير؟
- تنظيم المشروع باستخدام React وVite مع إعداد React plugin صريح.
- إضافة خادم Express منفصل بدلاً من نشر الواجهة الثابتة فقط.
- إضافة نقطة فحص `/api/health` ونقطة حالة الحساب `/api/me`.
- إضافة هيكل OAuth 2.0 Authorization Code مع PKCE لمنصة X والتحقق من state عبر جلسة خادمية محفوظة في PostgreSQL.
- إضافة مسار نشر منشور عبر X API يعتمد هوية الحساب من الجلسة الخادمية ولا يقبل معرّف الحساب من المتصفح.
- إضافة PostgreSQL لحفظ بيانات الحساب ورموز OAuth على الخادم، وليس في كود المتصفح.
- إضافة Capacitor وإعدادات Android.
- إضافة `.env.example` و`.gitignore` وتحديث إعداد Render ليشغّل الخادم.

## المتطلبات
- Node.js 20 أو أحدث.
- PostgreSQL.
- تطبيق X Developer مع OAuth 2.0 وصلاحيات `tweet.read users.read tweet.write offline.access`.
- Android Studio وAndroid SDK لإنتاج APK.

## تشغيل التطوير
1. انسخ `.env.example` إلى `.env` واملأ القيم.
2. نفّذ `npm install`.
3. شغّل الواجهة: `npm run dev`.
4. شغّل الخادم في نافذة أخرى: `npm run server`.
5. اختبر الخادم عبر `http://localhost:10000/api/health`.

## Android
بعد تثبيت Android Studio:
1. `npm run android:init` (مرة واحدة فقط).
2. `npm run android:sync`.
3. `npm run android:open` لفتح المشروع في Android Studio.
4. من Android Studio أنشئ APK من Build > Build Bundle(s) / APK(s) > Build APK(s). أو استخدم `npm run android:build` بعد تهيئة Android SDK وJava.

## نقاط لم تكتمل بعد — يجب عدم اعتبارها جاهزة للإنتاج
- واجهة React الأصلية ما زالت تحتاج ربط أزرار تسجيل الدخول والنشر بمسارات API، وتحتاج شاشات فعلية لعرض بيانات الحساب.
- جدولة المنشورات الدورية وعامل تنفيذ المهام (scheduler/worker) غير منفذين بعد.
- إدارة المتابعين ليست منفذة؛ لن نضيف أتمتة متابعة/إلغاء متابعة مخالفة لسياسات X.
- يتم تشفير رموز OAuth المخزنة في PostgreSQL باستخدام AES-256-GCM، وتخزين الجلسات في PostgreSQL. يجب توليد مفتاح تشفير مستقل قوي وحفظه في إعدادات الاستضافة وعدم تغييره دون خطة تدوير واستعادة. آلية تحديث الرموز وإبطالها وتسجيل الخروج ما زالت بحاجة إلى استكمال.
- OAuth callback يحتاج ضبط نطاقات CORS وCookie/HTTPS وعناوين Redirect لتطابق إعدادات X حرفياً. أضف عنوان الواجهة إلى `ALLOWED_ORIGINS`، واستخدم `credentials: include` عند استدعاء API من أصل مختلف. يفضّل أن تكون الواجهة والخادم تحت نفس النطاق أو إعداد reverse proxy.
- حدود النشر واشتراطات API وتكاليف X تتغير؛ تحقق من صلاحية التطبيق وخطته قبل الاعتماد على النشر.
- لا ترفع `.env` أو أي مفاتيح إلى GitHub.

هذه نسخة أساس هندسية قابلة للبناء والتطوير، وليست إعلاناً بأن التكامل مع X أصبح مفعلاً قبل إضافة بيانات المطور واختبار OAuth فعلياً.
