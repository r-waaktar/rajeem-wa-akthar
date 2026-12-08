# دليل تجهيز ورفع تطبيق «رجيم وأكثر» على متجر Google Play

تم تحويل النظام إلى تطبيق موبايل متكامل يحافظ على جميع تفاصيل **لوحة تحكم المطعم** (`/admin`) و**بوابة المشتركين** (`/portal`)، مع استيفاء متطلبات الاعتماد في Google Play Store.

## ما تم تجهيزه في المشروع
1. **تطبيق ويب تقدمي (PWA) + شريط تنقل سفلي للجوال (`MobileBottomNav`)**:
   - ملف البيان [public/manifest.webmanifest](public/manifest.webmanifest) مع أيقونات `192x192` و`512x512` (عادي و`maskable`).
   - ملف الخدمة [public/sw.js](public/sw.js) مع استثناء `/api/*` لضمان المزامنة اللحظية لقاعدة البيانات.
   - شريط تنقل سفلي مخصص للجوال في لوحة المطعم (`/admin`) وبوابة العميل (`/portal`).
2. **صفحات الامتثال الإلزامية لمتجر Google Play**:
   - **رابط سياسة الخصوصية**: `https://<your-domain>/privacy`
   - **رابط طلب حذف الحساب والبيانات**: `https://<your-domain>/account-deletion`
   - **ملف التحقق من النطاق (Digital Asset Links)**: [public/.well-known/assetlinks.json](public/.well-known/assetlinks.json)
3. **مشروع Android جاهز (Capacitor)**:
   - الإعدادات في [capacitor.config.ts](capacitor.config.ts) (`appId: "com.rajeemwaakthar.app"`, `appName: "رجيم وأكثر"`).
   - مجلد `android/` جاهز للفتح في Android Studio (`targetSdkVersion = 37`, `minSdkVersion = 26`) مع أيقونات الشعار.

## خطوات استخراج ملف `.aab` ورفعه على Google Play Console
1. تأكد من نشر الموقع على رابط HTTPS (مثل Vercel) وضبط `CAP_SERVER_URL` في `capacitor.config.ts` إذا تغير الرابط، ثم نفّذ:
   ```bash
   npx cap sync android
   ```
2. افتح مجلد `android/` داخل **Android Studio**:
   - من القائمة: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
   - أنشئ أو اختر مفتاح التوقيع (`keystore`) واحفظ نسخة آمنة منه.
3. انسخ بصمة `SHA-256` من **Google Play Console → App Integrity → App signing** وضعها في `public/.well-known/assetlinks.json` ثم ادفع التحديث للموقع.
4. في **Google Play Console**:
   - أضف رابط سياسة الخصوصية: `https://<your-domain>/privacy`
   - في قسم **Data safety** أضف رابط حذف الحساب: `https://<your-domain>/account-deletion`
   - ارفع ملف `app-release.aab` وقدم للمراجعة.
