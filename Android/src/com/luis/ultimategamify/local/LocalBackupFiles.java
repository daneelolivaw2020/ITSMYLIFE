package com.luis.ultimategamify.local;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** One user-selected document per operation; no general path/file access. */
public final class LocalBackupFiles {
    private static final int CREATE = 8701, OPEN = 8702, EVIDENCE = 8703, CAMPAIGN = 8704, MAX_EVIDENCE = 2000000, MAX_BYTES = 32 * 1024 * 1024;
    private static final java.util.Set<String> CAMPAIGN_TABLES=new java.util.HashSet<>(java.util.Arrays.asList("Caminos.csv","Nodos.csv","Pasos.csv","Relaciones.csv","Vínculos.csv","Estándares.csv","Canvas y motor.csv","Campaña.csv","Niveles.csv","Recompensas.csv","Tarjetas.csv","Layout.csv","Reglas.csv"));
    private final Activity activity;
    private final WebView web;
    private String requestId;
    private byte[] pendingExport;

    LocalBackupFiles(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    private boolean trusted() {
        Uri url = Uri.parse(web.getUrl() == null ? "" : web.getUrl());
        return "https".equals(url.getScheme()) && "gamify.invalid".equals(url.getHost()) && "/index.html".equals(url.getPath());
    }

    @JavascriptInterface public void exportJson(String id, String text) {
        exportJsonNamed(id,text,"UltimateGamify-backup-" + System.currentTimeMillis() + ".json");
    }
    @JavascriptInterface public void exportCampaignJson(String id,String text,String name) {
        exportJsonNamed(id,text,name!=null&&name.matches("[A-Za-z0-9._-]{1,200}[.]json")?name:"Campaign.json");
    }
    private void exportJsonNamed(String id,String text,String filename) {
        activity.runOnUiThread(() -> {
            if (!trusted()) return;
            if (requestId != null) { complete(id, null, "Hay una selección de archivo pendiente"); return; }
            if (text == null || text.length() > MAX_BYTES) { complete(id, null, "Archivo superior a 32 MiB"); return; }
            byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_BYTES) { complete(id, null, "Archivo superior a 32 MiB"); return; }
            requestId = id; pendingExport = bytes;
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json");
            intent.putExtra(Intent.EXTRA_TITLE, filename);
            try { activity.startActivityForResult(intent, CREATE); }
            catch (Exception ignored) { finish(null, "No se pudo abrir el selector de archivos"); }
        });
    }

    @JavascriptInterface public void importJson(String id) {
        activity.runOnUiThread(() -> {
            if (!trusted()) return;
            if (requestId != null) { complete(id, null, "Hay una selección de archivo pendiente"); return; }
            requestId = id;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json");
            try { activity.startActivityForResult(intent, OPEN); }
            catch (Exception ignored) { finish(null, "No se pudo abrir el selector de archivos"); }
        });
    }
    @JavascriptInterface public void importCampaign(String id) {
        activity.runOnUiThread(() -> {
            if(!trusted())return;
            if(requestId!=null){complete(id,null,"Hay una selección pendiente");return;}
            requestId=id;
            Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","application/zip","application/x-zip-compressed","application/octet-stream"});
            try{activity.startActivityForResult(intent,CAMPAIGN);}catch(Exception e){finish(null,"No se pudo abrir el selector");}
        });
    }

    private static final String[] EVIDENCE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"};

    @JavascriptInterface public void importEvidence(String id) {
        activity.runOnUiThread(() -> {
            if (!trusted()) return;
            if (requestId != null) { complete(id, null, "Hay una selección pendiente"); return; }
            requestId = id;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, EVIDENCE_TYPES);
            try { activity.startActivityForResult(intent, EVIDENCE); }
            catch (Exception ignored) { finish(null, "No se pudo abrir el selector de archivos"); }
        });
    }

    @JavascriptInterface public void exportEvidence(String id, String name, String data) {
        activity.runOnUiThread(() -> {
            if (!trusted()) return;
            if (requestId != null) { complete(id, null, "Hay una selección pendiente"); return; }
            try {
                if (data == null || data.length() > 2800000) throw new IllegalArgumentException();
                int comma = data.indexOf(',');
                String metadata = data.substring(0, comma);
                String mime = null;
                for (String candidate : EVIDENCE_TYPES) if (metadata.equals("data:" + candidate + ";base64")) mime = candidate;
                if (mime == null) throw new IllegalArgumentException();
                byte[] bytes = android.util.Base64.decode(data.substring(comma + 1), android.util.Base64.DEFAULT);
                if (bytes.length > MAX_EVIDENCE) throw new IllegalArgumentException();
                requestId = id;
                pendingExport = bytes;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
                intent.putExtra(Intent.EXTRA_TITLE, name == null || name.trim().isEmpty() ? "Evidencia" : name);
                activity.startActivityForResult(intent, CREATE);
            } catch (Exception ignored) {
                if (id.equals(requestId)) finish(null, "No se pudo guardar la evidencia");
                else complete(id, null, "Evidencia no válida");
            }
        });
    }

    @JavascriptInterface public void exportTables(String id, String payload) {
        exportTablesInternal(id,payload,false);
    }
    @JavascriptInterface public void exportCampaignTables(String id,String payload) {
        exportTablesInternal(id,payload,true);
    }
    private void exportTablesInternal(String id,String payload,boolean campaign) {
        activity.runOnUiThread(() -> {
            if (!trusted()) return;
            if (requestId != null) { complete(id, null, "Ya hay una selección pendiente"); return; }
            try {
                if (payload == null || payload.length() > MAX_BYTES) throw new IllegalArgumentException();
                JSONObject tables = new JSONObject(payload);
                java.util.Set<String> allowed = new java.util.HashSet<>(java.util.Arrays.asList(
                    "pasos.csv", "sueno.csv", "frecuencia-cardiaca.csv", "estres.csv", "food-log.csv", "expenses.csv"));
                if(campaign)allowed=CAMPAIGN_TABLES;
                if (tables.length() == 0 || tables.length() > (campaign?13:4)) throw new IllegalArgumentException();
                java.util.Iterator<String> names = tables.keys();
                byte[] output;
                String filename, mime;
                if (tables.length() == 1) {
                    filename = names.next();
                    if (!allowed.contains(filename)) throw new IllegalArgumentException();
                    output = tables.getString(filename).getBytes(StandardCharsets.UTF_8);
                    mime = "text/csv";
                } else {
                    filename = campaign?"ITSMYLIFE-Campaign.zip":"ITSMYLIFE-Huawei.zip";
                    mime = "application/zip";
                    ByteArrayOutputStream result = new ByteArrayOutputStream();
                    int size = 0;
                    try (java.util.zip.ZipOutputStream zip = new java.util.zip.ZipOutputStream(result)) {
                        while (names.hasNext()) {
                            String name = names.next();
                            if (!allowed.contains(name)) throw new IllegalArgumentException();
                            byte[] bytes = tables.getString(name).getBytes(StandardCharsets.UTF_8);
                            size += bytes.length;
                            if (size > MAX_BYTES) throw new IllegalArgumentException();
                            zip.putNextEntry(new java.util.zip.ZipEntry(name));
                            zip.write(bytes);
                            zip.closeEntry();
                        }
                    }
                    output = result.toByteArray();
                }
                if (output.length > MAX_BYTES) throw new IllegalArgumentException();
                requestId = id;
                pendingExport = output;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                activity.startActivityForResult(intent, CREATE);
            } catch (Exception ignored) {
                if (id.equals(requestId)) finish(null, "No se pudo abrir el selector de archivos");
                else complete(id, null, "Exportación inválida o superior a 32 MiB");
            }
        });
    }

    boolean handleResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != CREATE && requestCode != OPEN && requestCode != EVIDENCE && requestCode != CAMPAIGN) return false;
        if (requestId == null) return true;
        if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) { finish(null, "Operación cancelada"); return true; }
        Uri uri = data.getData();
        byte[] output = pendingExport;
        new Thread(() -> performResult(requestCode, uri, output), "local-backup-io").start();
        return true;
    }

    private void performResult(int requestCode, Uri uri, byte[] output) {
        try {
            if (requestCode == CREATE) {
                if (output == null) throw new IllegalStateException();
                try (OutputStream stream = activity.getContentResolver().openOutputStream(uri, "wt")) {
                    if (stream == null) throw new IllegalStateException();
                    stream.write(output); stream.flush();
                }
                finish("Archivo guardado", null);
            } else {
                try (InputStream stream = activity.getContentResolver().openInputStream(uri); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                    if (stream == null) throw new IllegalStateException();
                    byte[] buffer = new byte[8192]; int count;
                    while ((count = stream.read(buffer)) != -1) {
                        if (bytes.size() + count > (requestCode == EVIDENCE ? MAX_EVIDENCE : MAX_BYTES)) { finish(null, "El archivo supera el tamaño permitido"); return; }
                        bytes.write(buffer, 0, count);
                    }
                    if(requestCode==CAMPAIGN&&bytes.size()>=4&&bytes.toByteArray()[0]==80&&bytes.toByteArray()[1]==75){
                        JSONObject tables=new JSONObject();int total=0;
                        try(java.util.zip.ZipInputStream zip=new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(bytes.toByteArray()))){
                            for(java.util.zip.ZipEntry entry;(entry=zip.getNextEntry())!=null;){
                                String name=entry.getName();if(entry.isDirectory()||!CAMPAIGN_TABLES.contains(name)||tables.has(name))throw new IllegalArgumentException();
                                ByteArrayOutputStream csv=new ByteArrayOutputStream();for(int n;(n=zip.read(buffer))!=-1;){total+=n;if(total>MAX_BYTES)throw new IllegalArgumentException();csv.write(buffer,0,n);}
                                tables.put(name,csv.toString("UTF-8"));zip.closeEntry();
                            }
                        }
                        if(tables.length()!=CAMPAIGN_TABLES.size())throw new IllegalArgumentException();
                        finish(new JSONObject().put("tables",tables).toString(),null);
                    }else if (requestCode != EVIDENCE) {
                        finish(new String(bytes.toByteArray(), StandardCharsets.UTF_8), null);
                    } else {
                        String mime = activity.getContentResolver().getType(uri);
                        if (!java.util.Arrays.asList(EVIDENCE_TYPES).contains(mime)) throw new IllegalArgumentException();
                        String name = "Evidencia";
                        try (android.database.Cursor cursor = activity.getContentResolver().query(uri,
                                new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) name = cursor.getString(0);
                        }
                        String encoded = android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP);
                        finish(new JSONObject().put("name", name).put("data", "data:" + mime + ";base64," + encoded).toString(), null);
                    }
                }
            }
        } catch (Exception ignored) { finish(null, "No se pudo leer o guardar el archivo seleccionado"); }
    }

    private void finish(String value, String error) {
        activity.runOnUiThread(() -> {
            String id = requestId; requestId = null; pendingExport = null;
            complete(id, value, error);
        });
    }

    private void complete(String id, String value, String error) {
        if (id == null) return;
        String script = "window.localBackupFiles && window.localBackupFiles.complete(" + JSONObject.quote(id) + ","
                + (value == null ? "null" : JSONObject.quote(value)) + "," + (error == null ? "null" : JSONObject.quote(error)) + ")";
        web.evaluateJavascript(script, null);
    }

    void dispose() { requestId = null; pendingExport = null; }
}
