package com.hozaifa.muslim;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;

/**
 * الشاشة الوحيدة: إطار WebView يفتح الموقع المحدَّد في AppConfig.START_URL.
 */
public class MainActivity extends Activity {

    /** المضيف الوهمي الذي تُقدَّم منه ملفات التطبيق من داخل الـ APK. */
    private static final String ASSET_HOST = "app.local";
    /** المجلد الذي نُسخت إليه ملفات التطبيق داخل assets. */
    private static final String ASSET_DIR = "web";

    private WebView web;

    /** التطبيق عربي من أول تشغيل، حتى على هاتف لغته إنجليزية. */
    @Override
    protected void attachBaseContext(Context base) {
        Locale arabic = new Locale("ar");
        Locale.setDefault(arabic);
        Configuration config = new Configuration(base.getResources().getConfiguration());
        config.setLocale(arabic);
        config.setLayoutDirection(arabic);
        super.attachBaseContext(base.createConfigurationContext(config));
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // تصحيح WebView عند الطلب فقط (يستخدمه فحص البناء الآلي)، وليس في التشغيل العادي.
        if (getIntent() != null && getIntent().getBooleanExtra("debug_webview", false)) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        web = new WebView(this);
        web.setBackgroundColor(0xFF0F5132);

        // من أندرويد 16 مع targetSdk 36 يرسم النظام التطبيق خلف أشرطة النظام،
        // فنحجز لها المساحة بأنفسنا ليبقى الشكل كما هو على كل الإصدارات.
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xFF0B3D26);
        frame.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override
                public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
                    android.graphics.Insets bars = insets.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                    return WindowInsets.CONSUMED;
                }
            });
        }
        setContentView(frame);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        web.addJavascriptInterface(new Bridge(), "AndroidApp");

        web.setWebViewClient(new WebViewClient() {
            /**
             * كل طلب إلى app.local يُقرأ من داخل التطبيق. لا يخرج أي طلب إلى
             * الشبكة: الملف الموجود يُقدَّم، والمفقود يرجع 404 من هنا.
             */
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url != null && ASSET_HOST.equals(url.getHost())) {
                    return serveAsset(url.getPath());
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutside(request.getUrl());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    web.loadUrl(AppConfig.OFFLINE_PAGE);
                }
            }
        });

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(AppConfig.START_URL);
        }
    }

    /** يقرأ ملفًا من assets/web ويقدّمه للصفحة، أو 404 إن لم يوجد. */
    private WebResourceResponse serveAsset(String path) {
        String name = path == null ? "" : path;
        if (name.startsWith("/")) {
            name = name.substring(1);
        }
        if (name.isEmpty()) {
            name = "index.html";
        }
        if (name.contains("..")) {
            return notFound();
        }
        try {
            InputStream in = getAssets().open(ASSET_DIR + "/" + name);
            String mime = mimeOf(name);
            String encoding = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("javascript") ? "utf-8" : null;
            return new WebResourceResponse(mime, encoding, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    private String mimeOf(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        int dot = lower.lastIndexOf('.');
        String ext = dot < 0 ? "" : lower.substring(dot + 1);
        switch (ext) {
            case "html": return "text/html";
            case "css": return "text/css";
            case "js": return "application/javascript";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg":
            case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "ico": return "image/x-icon";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    /** يرجع true إذا كان الرابط من نوع يُفتح في تطبيق آخر (واتساب، بريد، هاتف...). */
    private boolean openOutside(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme();
        if (scheme.equals("http") || scheme.equals("https")) {
            return false; // يبقى داخل التطبيق
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "لا يوجد تطبيق يفتح هذا الرابط", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    /** جسر الصفحة مع أندرويد: إعادة المحاولة، والمشاركة، والنسخ. */
    private class Bridge {
        /** يفتح قائمة المشاركة في أندرويد بنص الآية أو الحديث أو الذكر. */
        @JavascriptInterface
        public void share(final String text, final String title) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                    send.putExtra(Intent.EXTRA_TEXT, text);
                    if (title != null && !title.isEmpty()) {
                        send.putExtra(Intent.EXTRA_SUBJECT, title);
                    }
                    try {
                        startActivity(Intent.createChooser(send, "مشاركة"));
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this, "لا يوجد تطبيق للمشاركة", Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        /** ينسخ النص إلى حافظة أندرويد. */
        @JavascriptInterface
        public void copy(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    ClipboardManager clipboard =
                            (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (clipboard != null) {
                        clipboard.setPrimaryClip(ClipData.newPlainText("مسلم", text));
                    }
                }
            });
        }

        @JavascriptInterface
        public void retry() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    web.loadUrl(AppConfig.START_URL);
                }
            });
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) {
            web.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
