package com.hozaifa.muslim;

/**
 * إعدادات التطبيق كلها في هذا الملف.
 *
 * لتغيير الموقع الذي يفتحه التطبيق: عدّل السطر الذي يبدأ بـ START_URL
 * ثم احفظ الملف (Commit changes) وسيُبنى ملف APK جديد تلقائيًا.
 */
public final class AppConfig {

    /**
     * العنوان الذي يفتحه التطبيق عند التشغيل.
     *
     * هذا العنوان لا يوجد على الإنترنت: شاشة التطبيق تعترض كل طلب له وتقرأ
     * الملفات من داخل التطبيق نفسه (assets/web)، فالتطبيق يعمل كاملًا بلا إنترنت
     * من أول تشغيل.
     */
    public static final String START_URL = "https://app.local/index.html";

    /** الصفحة التي تُعرض عند انقطاع الإنترنت (موجودة داخل التطبيق). */
    public static final String OFFLINE_PAGE = "file:///android_asset/offline.html";

    private AppConfig() {
    }
}
