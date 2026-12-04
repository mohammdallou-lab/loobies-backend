# ربط داشبورد عامل التوصيل

تسجيل الدخول من نفس شاشة الدخول لجميع الأدوار. بعد نجاح الدخول، قيمة `user.role` لحساب العامل هي `DELIVERY_WORKER`. الأدمن يفعّل حساباً مسجلاً ببريد مؤكّد بواسطة `POST /admin/delivery-workers` مع `{"email":"worker@example.com"}`. القائمة `GET /admin/delivery-workers` تعرض العمال المفعّلين.

في بيئة التجربة، يمكن ضبط `FRONTEND_TEST_DELIVERY_WORKER_EMAIL` على بريد الحساب المتفق عليه. الصلاحية تُحفظ عند تحقق البريد أو أول دخول بالإيميل بعد تأكيده. العامل والأدمن والمستخدم يحصلون على جلسة مباشرة عند الدخول بكلمة مرور صحيحة ووسيلة مؤكّدة. OTP مطلوب عند تأكيد الحساب لأول مرة أو استعادة كلمة المرور. تغيير البريد أو الهاتف يأخذ تحققاً للعنوان الجديد ضمن مسار أمان الحساب.

## بيع قطعة للمنصة

1. المستخدم يرسل القطعة وصورها من `POST /me/sale-requests`. الأدمن يوافق عبر `POST /admin/sale-requests/{id}/approve` مع `minPoints` و`maxPoints` كنصوص عشرية، أو يرفض مع السبب.
2. المستخدم يقبل عبر `POST /me/sale-requests/{id}/accept-price`. للاستلام من المنزل يرسل `{"handoverMethod":"home_pickup","address":"العنوان"}`. للتسليم بنقطة لوبي يرسل `{"handoverMethod":"drop_off_point","pickupPointId":"<UUID>"}`. الرفض عبر `POST /me/sale-requests/{id}/reject-price` وينهي الطلب بحالة `PRICE_REJECTED`. مسار `PUT /me/sale-requests/{id}/delivery` موجود لدعم الفلو السابق.
3. الأدمن يسند الطلب من `PUT /admin/sale-requests/{id}/assignment` مع `{"workerId":"<UUID>"}`. يمكن تغيير العامل قبل بدء المهمة.
4. العامل يفتح `GET /delivery/tasks` و`GET /delivery/tasks/{id}` ويقرأ المهام المسندة إليه فقط. الصور من `GET /delivery/tasks/{id}/images/{imageId}` أثناء المهمة. يبدأ المهمة عبر `POST /delivery/tasks/{id}/start`.
5. العامل بعد الفحص يؤكد الاستلام عبر `POST /delivery/tasks/{id}/confirm-receipt` مع `{"finalPoints":"15.55","notes":"اختياري"}`. القيمة ضمن النطاق وتُضاف إلى المحفظة مرة واحدة. إذا القطعة ما بتطابق الوصف، يرسل `POST /delivery/tasks/{id}/refuse-receipt` مع `{"reason":"السبب"}` وتصبح `PICKUP_REFUSED`.
6. بعد `RECEIVED` ينقل الأدمن القطعة عبر `PUT /admin/sale-requests/{id}/preparation` من `IN_WAREHOUSE` إلى `WASHING` ثم `PHOTOGRAPHED`. ينشرها عبر `POST /admin/sale-requests/{id}/publish` مع سعر بيع مستقل عن النقاط المدفوعة للبائع. الطلبات المستلمة قبل إضافة دور العامل تقبل النشر من الحالة السابقة.

## توصيل الشراء والإيجار

- في `POST /orders` و`POST /rentals` و`POST /checkout`، استخدم `deliveryAddress` للتوصيل أو `pickupLocationId` للاستلام من نقطة لوبي. الباك يحفظ العنوان من الـcheckout. الاشتراك وصندوقه يستخدمان نقطة لوبي. ما في رسوم توصيل.
- طلب المنزل يبدأ `PENDING_DELIVERY`. يسنده الأدمن من `PUT /admin/orders/{id}/assignment` أو `PUT /admin/rentals/{id}/assignment`. البدء من العامل يغيّر الحالة إلى `OUT_FOR_DELIVERY`. إتمام المهمة يتم من `POST /delivery/tasks/{id}/complete`. الشراء يصبح `DELIVERED` والإيجار `PICKED_UP` بمعنى أن القطعة مع الزبون. مدة الإيجار بالشهور تبدأ عند التسليم الفعلي.
- للإرجاع، الأدمن يستخدم `PUT /admin/rentals/{id}/return-assignment` بعد تنسيق الاستلام من عنوان الطلب. بدء المهمة ينقل الإيجار إلى `RETURN_IN_PROGRESS`، وتأكّد العامل من الاستلام ينقله إلى `INSPECTION`. الأدمن ينهي الإرجاع من `PATCH /admin/rentals/{id}` مع `{"status":"RETURNED"}`. القطعة ترجع متاحة بعد العناية.
- `GET /admin/delivery-tasks` للمتابعة الإدارية. قوائم المهام تقبل `kind` و`taskStatus` و`method` مع pagination. إتمام مهمة توصيل مكررة يرجع النتيجة المحفوظة.

## سجل الحالات والإشعارات

`GET /me/sale-requests/{id}/history` يعرض تسلسل الحالات لصاحب الطلب. `GET /notifications` يعرض إشعارات الحساب، و`GET /notifications/unread-count` للعداد. القراءة من `PATCH /notifications/{id}/read` أو `PATCH /notifications/read-all`. استخدم `kind` و`status` و`details` لصياغة النص بالواجهة.

راجع [Swagger 0.6.0](openapi/swagger.json) لهيكل الطلبات والردود. تشغيل هذا الفلو على الاستضافة يتطلب تطبيق migration `1796350000000`.
