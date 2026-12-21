package com.luis.ultimategamify.local;

import android.app.Activity;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** The only network bridge. It accepts no URL or credentials from JavaScript. */
public final class SleepSheet {
    private static final String SOURCE = "https://example.invalid/health-data";
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private final Activity activity;
    private final WebView web;
    private boolean running;

    SleepSheet(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    @JavascriptInterface public void read(String ticket) {
        if (ticket == null || !ticket.matches("[a-fA-F0-9-]{36}")) return;
        activity.runOnUiThread(() -> {
            Uri uri = Uri.parse(web.getUrl() == null ? "" : web.getUrl());
            if (!"https".equals(uri.getScheme()) || !"gamify.invalid".equals(uri.getHost()) ||
                    !"/index.html".equals(uri.getPath())) return;
            if (running) { complete(ticket, null, "Ya se está sincronizando."); return; }
            running = true;
            new Thread(() -> {
                String csv = null;
                String error = null;
                try { csv = download(); }
                catch (SecurityException denied) { error = "La hoja no permite lectura con enlace."; }
                catch (Exception failure) { error = "No se pudo leer la hoja. Se conservó el registro local."; }
                String result = csv;
                String message = error;
                activity.runOnUiThread(() -> {
                    running = false;
                    if (!activity.isDestroyed()) complete(ticket, result, message);
                });
            }, "sleep-sheet-read").start();
        });
    }

    private static String download() throws Exception {
        URL target = new URL(SOURCE);
        for (int redirects = 0; redirects < 4; redirects++) {
            String host = target.getHost();
            if (!"https".equals(target.getProtocol()) || target.getUserInfo() != null ||
                (target.getPort() != -1 && target.getPort() != 443) ||
                (!"docs.google.com".equals(host) && !host.matches("[a-z0-9-]+[.]googleusercontent[.]com"))) {
                throw new SecurityException();
            }
            HttpsURLConnection connection = (HttpsURLConnection) target.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(6500);
            connection.setReadTimeout(8000);
            connection.setRequestProperty("Accept", "text/csv");
            connection.setUseCaches(false);
            try {
                int status = connection.getResponseCode();
                if (status == 401 || status == 403) throw new SecurityException();
                if (status >= 300 && status < 400) {
                    String location = connection.getHeaderField("Location");
                    if (location == null) throw new IllegalStateException();
                    target = new URL(target, location);
                    continue;
                }
                if (status != 200) throw new IllegalStateException();
                String type = connection.getContentType();
                if (type == null || !type.toLowerCase(java.util.Locale.ROOT).startsWith("text/csv")) throw new SecurityException();
                try (InputStream input = connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    byte[] buffer = new byte[8192];
                    int count;
                    while ((count = input.read(buffer)) != -1) {
                        if (output.size() + count > MAX_BYTES) throw new IllegalStateException();
                        output.write(buffer, 0, count);
                    }
                    return new String(output.toByteArray(), StandardCharsets.UTF_8);
                }
            } finally { connection.disconnect(); }
        }
        throw new IllegalStateException();
    }

    private void complete(String ticket, String csv, String error) {
        web.evaluateJavascript("window.sleepScreen && sleepScreen.complete(" +
            JSONObject.quote(ticket) + "," + (csv == null ? "null" : JSONObject.quote(csv)) + "," +
            (error == null ? "null" : JSONObject.quote(error)) + ")", null);
    }
}
