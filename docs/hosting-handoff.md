# تسليم نشر الباك على الاستضافة الحالية

الرابط الحالي هو [loobie.abdkrj.site](https://loobie.abdkrj.site). النسخة المطلوبة من [فرع dev](https://github.com/mohammdallou-lab/loobies-backend/tree/dev)، وعقدها العام Swagger `0.3.1`. اختَر commit مرّت فحوصه على GitHub، واحتفظ بمعرّف الإصدار الموجود والمستخدم في الاستضافة لتقدر ترجع إليه.

## قبل التحديث

- احتفظ بإعدادات الخدمة الحالية الخاصة وبنفس قاعدة PostgreSQL. خذ نسخة احتياطية قابلة للاستعادة من القاعدة، ومن الملفات المرفوعة إن كانت محلية.
- أبقِ مفاتيح JWT وOTP الحالية كي تبقى الجلسات القائمة صالحة. اضبط `CORS_ORIGIN` على عنوان الفرونت النهائي مع `https://`، بدون مسار أو شرطة مائلة في النهاية.
- إذا كان `STORAGE_DRIVER=local`، لازم النسخة الجديدة تستخدم نفس المجلد أو الـvolume الدائم المحدد بـ`STORAGE_ROOT`. إذا كان `s3`، احتفظ بإعدادات الـbucket ومفاتيح الملفات الحالية.
- للبريد استخدم `OTP_EMAIL_DRIVER=gmail` مع `GMAIL_USER` و`GMAIL_APP_PASSWORD` ضمن أسرار الاستضافة. تأكد إن السيرفر بيسمح بالاتصال بـ`smtp.gmail.com:465`. للواتساب احتفظ بإعدادات Evolution الحالية وافحص حالة اتصال الحساب.
- `DATABASE_URL` لاتصال التطبيق. `MIGRATION_DATABASE_URL` لاتصال مباشر بنفس القاعدة لتطبيق الـmigration. خزّن القيم في الاستضافة.

## بناء ونشر الإصدار

إذا الخدمة بتشتغل مباشرة بـNode، نفّذ الأوامر التالية من checkout الإصدار ضمن بيئة الاستضافة الخاصة.

```sh
export NODE_ENV=production
export APP_COMMIT="$(git rev-parse HEAD)"
npm ci --include=dev
npm run build
npm run check:release-config -- --migration
npm run migration:run:prod
```

شغّل `npm run start:prod` من نفس الـcheckout، أو أعد تشغيل عملية الباك عبر مدير الخدمة بالبيئة نفسها وبـ`APP_COMMIT` نفسه.

إذا الخدمة مُدارة بـDocker أو Deploy Dashboard، ابنِ نفس الإصدار من `Dockerfile` مع `--build-arg APP_COMMIT=<full-sha>`، أو اضبطه ضمن بيئة الخدمة. شغّل `npm run check:release-config -- --migration` ثم `npm run migration:run:prod` كأوامر release مرة واحدة من **الصورة الجديدة** مع بيئة الخدمة وشبكة القاعدة الحالية. بعد نجاح المسار شغّل الصورة عبر آلية النشر الموجودة وبنفس التخزين الدائم. سجل الترحيلات يمنع تطبيق الترحيل المطبق مرة أخرى.

## بعد التشغيل

من أي جهاز بإمكانه الوصول إلى الرابط، شغّل من checkout الإصدار:

```sh
API_BASE_URL=https://loobie.abdkrj.site \
DEPLOY_COMMIT="$(git rev-parse HEAD)" \
SWAGGER_VERSION=0.3.1 \
npm run check:deployment
```

أضف `FRONTEND_ORIGIN=https://<actual-frontend-host>` لفحص CORS قبل الربط. تأكد من فتح [Swagger](https://loobie.abdkrj.site/api/docs) وجرب تسجيل الدخول والتحقق عبر Gmail وواتساب باستخدام حسابات اختبار، ثم افحص فتح صورة منتج ووصول صاحب الحساب فقط لإثبات الحوالة.

إذا فشل الترحيل، أوقف النشر واترك الإصدار الحالي يعمل. إذا فشل الإصدار بعد نجاح الترحيل، أعد تشغيل الإصدار السابق من صورة أو checkout محفوظ بعد التأكد من توافقه مع schema الحالية. احتفظ بالنسخة الاحتياطية للاستعادة إذا احتجتها، وراجع أي بيانات كُتبت منذ أخذها قبل الاستعادة.
