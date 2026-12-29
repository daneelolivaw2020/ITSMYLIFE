package com.luis.ultimategamify.local;

import android.app.Activity;
import android.content.Intent;
import android.content.ClipboardManager;
import android.content.ClipData;
import android.webkit.JavascriptInterface;
import android.os.Bundle;
import android.os.Build;
import android.graphics.Color;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.widget.LinearLayout;
import android.view.View;
import android.view.WindowInsetsController;
import java.io.ByteArrayInputStream;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.regex.Pattern;

/** Local-only shell; restricted backup document picker, no general file/network access. */
public final class MainActivity extends Activity {
    private WebView web;
    private LocalBackupFiles backupFiles;
    // The native status/navigation bars use the same packaged CSS palette as the HUD.
    private int panelDark() {
        Pattern token = Pattern.compile("^\\s*--color-panel-dark:\\s*(#[0-9a-fA-F]{6})\\s*;");
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(getAssets().open("design-system/colors.css"), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                java.util.regex.Matcher match = token.matcher(line);
                if (match.find()) return Color.parseColor(match.group(1));
            }
        } catch (Exception ignored) { /* Safe fallback for a missing or invalid palette. */ }
        return Color.rgb(35,39,48);
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        int dark = panelDark();
        getWindow().setStatusBarColor(dark);
        getWindow().setNavigationBarColor(dark);
        LinearLayout root = new LinearLayout(this);
        root.setFitsSystemWindows(true);
        root.setBackgroundColor(dark);
        web = new WebView(this);
        web.setBackgroundColor(dark);
        root.addView(web, new LinearLayout.LayoutParams(-1,-1));
        setContentView(root);
        // DecorView exists only after the window content is installed.
        applySystemBarAppearance();
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        backupFiles = new LocalBackupFiles(this, web);
        web.addJavascriptInterface(backupFiles, "LocalBackupFiles");
        web.addJavascriptInterface(new AppClipboard(), "AppClipboard");
        web.addJavascriptInterface(new AppSound(), "AppSound");
        web.addJavascriptInterface(new SleepSheet(this, web), "SleepSheet");
        web.addJavascriptInterface(new DonnaNotion(this, web), "DonnaNotion");
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setMixedContentMode(0);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                if ("https".equals(req.getUrl().getScheme()) && "gamify.invalid".equals(req.getUrl().getHost()) && "/open-external".equals(req.getUrl().getPath())) {
                    if (req.isForMainFrame() && req.hasGesture()) {
                        String target = req.getUrl().getQueryParameter("url");
                        if (validExternalUrl(target)) {
                            try { startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(target)).addCategory(Intent.CATEGORY_BROWSABLE)); }
                            catch (android.content.ActivityNotFoundException ignored) { android.widget.Toast.makeText(MainActivity.this, "No hay navegador disponible", android.widget.Toast.LENGTH_SHORT).show(); }
                        }
                    }
                    return true; // Never load external content in the app WebView.
                }
                return !"https".equals(req.getUrl().getScheme()) || !"gamify.invalid".equals(req.getUrl().getHost());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                String file = req.getUrl().getPath();
                if (!"https".equals(req.getUrl().getScheme()) || !"gamify.invalid".equals(req.getUrl().getHost()) || file == null || file.contains("..")) return denied();
                if (file.equals("/")) file = "/index.html";
                if (!(file.matches("/[a-zA-Z0-9_.-]+") || file.matches("/(core|design-system|components|modules|assets|data)/([a-zA-Z0-9_.-]+/)*[a-zA-Z0-9_.-]+") || file.matches("/(icons|fichas)/[^/]+") || file.matches("/pixelart/[0-9]{2}-[a-z0-9-]+[.](png|webp)"))) return denied();
                String mime = file.endsWith(".html") ? "text/html" : file.endsWith(".css") ? "text/css" : file.endsWith(".js") ? "application/javascript" : file.endsWith(".json") ? "application/json" : file.endsWith(".svg") ? "image/svg+xml" : file.endsWith(".jpg") ? "image/jpeg" : file.endsWith(".png") ? "image/png" : file.endsWith(".webp") ? "image/webp" : file.endsWith(".ttf") ? "font/ttf" : file.endsWith(".wav") ? "audio/wav" : "text/plain";
                try {
                    return new WebResourceResponse(mime, "UTF-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), getAssets().open(file.substring(1)));
                } catch (Exception ignored) { return denied(); }
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://gamify.invalid/index.html");
    }
    private void applySystemBarAppearance() {
        View decor = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = decor.getWindowInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(0, WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
                return;
            }
        }
        // Fallback while the window is not attached, and on Android 9/10.
        decor.setSystemUiVisibility(decor.getSystemUiVisibility() & ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR));
    }
    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applySystemBarAppearance();
    }
    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.dispatchEvent(new Event('donna-foreground'))", null);
    }
    private static boolean validExternalUrl(String text) {
        if (text == null || !text.matches("(?i)^https?://[^\\s\\\\\\x00-\\x1f\\x7f]+$")) return false;
        try {
            java.net.URI uri = new java.net.URI(text);
            String host = uri.getHost();
            if (host == null || host.isEmpty() || host.length() > 253 || uri.getRawUserInfo() != null || uri.getPort() > 65535) return false;
            if (host.startsWith("[")) return true; // URI parser already validates IPv6.
            for (String label : host.replaceFirst("\\.$", "").split("\\.", -1)) if (!label.matches("(?i)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")) return false;
            return true;
        } catch (java.net.URISyntaxException ignored) { return false; }
    }
    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        web.saveState(state);
        super.onSaveInstanceState(state);
    }
    /** Write-only clipboard access for the local Lists screen. */
    public final class AppClipboard {
        @JavascriptInterface
        public boolean copyText(String text) {
            if (text == null || text.isEmpty()) return false;
            ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            if (clipboard == null) return false;
            try {
                clipboard.setPrimaryClip(ClipData.newPlainText("ITSMYLIFE", text));
                return true;
            } catch (RuntimeException e) {
                return false;
            }
        }
    }

    /** Read system audio policy without requesting audio focus or changing any setting. */
    public final class AppSound {
        @JavascriptInterface
        public boolean allowed() {
            android.media.AudioManager audio = getSystemService(android.media.AudioManager.class);
            android.app.NotificationManager notifications = getSystemService(android.app.NotificationManager.class);
            if (audio == null || audio.getRingerMode() != android.media.AudioManager.RINGER_MODE_NORMAL) return false;
            if (notifications == null) return true;
            int filter = notifications.getCurrentInterruptionFilter();
            return filter == android.app.NotificationManager.INTERRUPTION_FILTER_ALL ||
                   filter == android.app.NotificationManager.INTERRUPTION_FILTER_UNKNOWN;
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.appBack ? window.appBack() : false", result -> {
            if (!"true".equals(result)) MainActivity.super.onBackPressed();
        });
    }
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (backupFiles == null || !backupFiles.handleResult(requestCode, resultCode, data)) super.onActivityResult(requestCode, resultCode, data);
    }
    @Override protected void onDestroy() {
        if (backupFiles != null) backupFiles.dispose();
        if (web != null) {
            web.removeJavascriptInterface("LocalBackupFiles");
            web.removeJavascriptInterface("SleepSheet");
        }
        if (web != null) { web.stopLoading(); web.destroy(); }
        super.onDestroy();
    }
}
