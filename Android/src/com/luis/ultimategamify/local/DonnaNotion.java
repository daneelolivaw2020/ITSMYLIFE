package com.luis.ultimategamify.local;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.text.InputType;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.EditText;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class DonnaNotion {
    private static final String PARENT = "00000000-0000-0000-0000-000000000000";
    private static final String INPUT = "00000000-0000-0000-0000-000000000000";
    private static final String OUTPUT = "00000000-0000-0000-0000-000000000000";
    private static final String ALIAS = "itsmylife-donna-token";
    private static final int CHUNK = 1900, MAX_CHUNKS = 100;
    private final Activity activity;
    private final WebView view;
    private final SharedPreferences prefs;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private long lastRequest;

    DonnaNotion(Activity activity, WebView view) {
        this.activity = activity;
        this.view = view;
        prefs = activity.getSharedPreferences("donna-private", Activity.MODE_PRIVATE);
    }

    @JavascriptInterface public boolean configured() { return prefs.contains("ciphertext"); }
    @JavascriptInterface public String connectionSettings() { return prefs.getString("connection", ""); }
    @JavascriptInterface public boolean partitionedEnabled() { return prefs.getBoolean("partitioned", false); }
    @JavascriptInterface public boolean partitionRecoveryPending() { return !prefs.getStringSet("partWrites",new HashSet<>()).isEmpty(); }

    @JavascriptInterface public void probePartitions(String ticket) {
        worker.execute(() -> {
            try {
                if (!configured() || !connectionFlag("enabled")) throw new Problem("privacy");
                String token = token(), nonce = UUID.randomUUID().toString();
                privatePage(token, PARENT, false); privatePage(token, INPUT, true);
                Map<String,String> pages = partPages(token);
                String page = savePart(token, pages, "probe", new JSONObject().put("schema", "itsmylife.donna.probe").put("nonce", nonce));
                if (!prefs.edit().putString("probeNonce", nonce).commit()) throw new Problem("storage");
                reply(ticket, new JSONObject().put("pageId", page).put("nonce", nonce).toString(), null);
            } catch (Problem e) { reply(ticket, null, e.getMessage()); }
            catch (Exception e) { reply(ticket, null, "network"); }
        });
    }

    @JavascriptInterface public void activatePartitions(String ticket, String nonce) {
        activity.runOnUiThread(() -> {
            if (!localView() || nonce.isEmpty() || !nonce.equals(prefs.getString("probeNonce", ""))) {
                reply(ticket,null,"privacy");return;
            }
            if (!prefs.edit().putBoolean("partitioned", true).remove("probeNonce").commit()) {
                reply(ticket,null,"storage");return;
            }
            reply(ticket,"activated",null);
        });
    }

    @JavascriptInterface public boolean saveConnectionSettings(String value) {
        try {
            JSONObject obj = new JSONObject(value);
            JSONObject options = obj.getJSONObject("options");
            JSONObject clean = new JSONObject();
            for (String key : new String[]{"names", "objectives", "health", "logs"}) {
                if (!(options.get(key) instanceof Boolean)) return false;
                clean.put(key, options.getBoolean(key));
            }
            if (!(obj.get("enabled") instanceof Boolean) || !(obj.get("pausePending") instanceof Boolean)) return false;
            boolean enabled = obj.getBoolean("enabled"), paused = obj.getBoolean("pausePending");
            if (enabled && (!configured() || paused)) return false;
            return prefs.edit().putString("connection", new JSONObject().put("enabled", enabled)
                .put("pausePending", paused).put("options", clean).toString()).commit();
        } catch (Exception e) { return false; }
    }

    private boolean connectionFlag(String flag) throws Exception {
        String saved = connectionSettings();
        return !saved.isEmpty() && new JSONObject(saved).getBoolean(flag);
    }

    @JavascriptInterface public void configure(String ticket) {
        activity.runOnUiThread(() -> {
            if (!localView()) return;
            EditText input = new EditText(activity);
            input.setSingleLine(true);
            input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            input.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO);
            input.setHint("Credencial de la integración");
            AlertDialog dialog = new AlertDialog.Builder(activity).setTitle("Integración privada de Donna")
                .setMessage("Conecta la integración privada solo al buzón Donna en Notion. La credencial queda en este teléfono.")
                .setView(input)
                .setNegativeButton("Cancelar", (d,w) -> reply(ticket, null, "cancelled"))
                .setPositiveButton("Guardar", (d,w) -> {
                    String token = input.getText().toString().trim();
                    input.setText("");
                    if (!token.matches("[A-Za-z0-9_-]{20,250}")) { reply(ticket, null, "credential"); return; }
                    worker.execute(() -> {
                        try { save(token); reply(ticket, "configured", null); }
                        catch (Exception e) { reply(ticket, null, "storage"); }
                    });
                }).create();
            dialog.setOnCancelListener(d -> reply(ticket, null, "cancelled"));
            if (dialog.getWindow() != null) dialog.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            dialog.show();
        });
    }

    @JavascriptInterface public void exchange(String ticket, String publication, boolean read) {
        worker.execute(() -> {
            if (!configured()) { reply(ticket, null, "unconfigured"); return; }
            String result = null;
            try {
                String token = token();
                String writeError = null;
                if (!publication.isEmpty()) {
                    try { publish(token, publication); }
                    catch (Problem e) { writeError = e.getMessage(); }
                    catch (IOException e) { writeError = "network"; }
                    catch (Exception e) { writeError = "payload"; }
                }
                String readError = null, output = null;
                try {
                    if (read) {
                        privatePage(token, PARENT, false);
                        privatePage(token, OUTPUT, true);
                        output = readOutput(token);
                    }
                }
                catch (Problem e) { readError = e.getMessage(); }
                catch (IOException e) { readError = "network"; }
                catch (Exception e) { readError = "payload"; }
                result = new JSONObject().put("published", !publication.isEmpty() && writeError == null)
                    .put("writeError", writeError == null ? JSONObject.NULL : writeError)
                    .put("readError", readError == null ? JSONObject.NULL : readError)
                    .put("output", output == null ? JSONObject.NULL : output).toString();
                reply(ticket, result, null);
            } catch (Exception e) { reply(ticket, null, "storage"); }
        });
    }

    private void publish(String token, String publication) throws Exception {
        boolean pause = "pause".equals(publication);
        if (!connectionFlag(pause ? "pausePending" : "enabled")) throw new Problem("privacy");
        privatePage(token, PARENT, false);
        privatePage(token, INPUT, true);
        privatePage(token, OUTPUT, true);
        JSONObject existing = block(token, INPUT, "itsmylife.donna.input");
        JSONObject payload = new JSONObject(pause ? existing.getString("json") : publication);
        if (!"itsmylife.donna.input".equals(payload.getString("schema"))) throw new Problem("payload");
        if (pause) {
            if (!"live".equals(payload.optString("mode")) || !payload.getBoolean("enabled")) return;
            publication = payload.put("enabled", false).toString();
        } else if (!"live".equals(payload.optString("mode")) || !payload.getBoolean("enabled")) {
            throw new Problem("payload");
        }
        if (!pause && payload.optInt("partitionVersion") == 2) {
            if (!partitionedEnabled()) throw new Problem("privacy");
            publishParts(token, existing, payload);
            return;
        }
        writeBlock(token, existing.getString("id"), publication, pause);
    }

    private JSONObject codeBody(String publication) throws Exception {
        if (publication.length() > CHUNK * MAX_CHUNKS) throw new Problem("size");
        JSONArray rich = new JSONArray();
        for (int start = 0; start < publication.length();) {
            int end = Math.min(start + CHUNK, publication.length());
            if (end < publication.length() && Character.isHighSurrogate(publication.charAt(end - 1))) end--;
            rich.put(new JSONObject().put("type", "text").put("text", new JSONObject().put("content", publication.substring(start, end))));
            start = end;
        }
        if (rich.length() > MAX_CHUNKS) throw new Problem("size");
        JSONObject patch = new JSONObject().put("code", new JSONObject().put("rich_text", rich).put("language", "json"));
        if (patch.toString().getBytes(StandardCharsets.UTF_8).length > 480000) throw new Problem("size");
        return patch;
    }

    private void writeBlock(String token, String block, String publication, boolean pause) throws Exception {
        JSONObject patch = codeBody(publication);
        if (!connectionFlag(pause ? "pausePending" : "enabled")) throw new Problem("privacy");
        JSONObject saved = request(token, "PATCH", "/blocks/" + block, patch);
        if (!publication.equals(codeText(saved))) throw new Problem("payload");
    }

    private static final String PART_PREFIX = "Donna · part ";
    private static final String PART_SCHEMA = "itsmylife.donna.part";

    private JSONArray children(String token, String page) throws Exception {
        JSONArray all = new JSONArray();
        String cursor = "";
        do {
            JSONObject result = request(token, "GET", "/blocks/" + page + "/children?page_size=100" +
                (cursor.isEmpty() ? "" : "&start_cursor=" + Uri.encode(cursor)), null);
            JSONArray rows = result.getJSONArray("results");
            for (int i=0;i<rows.length();i++) all.put(rows.get(i));
            cursor = result.optBoolean("has_more") ? result.getString("next_cursor") : "";
        } while (!cursor.isEmpty());
        return all;
    }

    private Map<String,String> partPages(String token) throws Exception {
        Map<String,String> pages = new HashMap<>();
        JSONArray rows = children(token, INPUT);
        for (int i=0;i<rows.length();i++) {
            JSONObject row=rows.getJSONObject(i);
            if (!"child_page".equals(row.optString("type"))) continue;
            String title=row.getJSONObject("child_page").getString("title");
            if (title.startsWith(PART_PREFIX) && pages.put(title.substring(PART_PREFIX.length()), row.getString("id"))!=null)
                throw new Problem("payload");
        }
        return pages;
    }

    private String savePart(String token, Map<String,String> pages, String key, JSONObject envelope) throws Exception {
        if (!connectionFlag("enabled")) throw new Problem("privacy");
        String page=pages.get(key), raw=envelope.toString();
        if (page==null) {
            JSONObject title=new JSONObject().put("title",new JSONArray().put(new JSONObject().put("text",new JSONObject().put("content",PART_PREFIX+key))));
            JSONObject code=codeBody(raw).put("object","block").put("type","code");
            JSONObject created=request(token,"POST","/pages",new JSONObject().put("parent",new JSONObject().put("page_id",INPUT))
                .put("properties",title).put("children",new JSONArray().put(code)));
            page=created.getString("id"); pages.put(key,page);
            privatePart(token,page);
            if (!raw.equals(block(token,page,envelope.getString("schema")).getString("json"))) throw new Problem("payload");
        } else {
            privatePart(token,page);
            JSONObject old=block(token,page,envelope.getString("schema"));
            if (!raw.equals(old.getString("json"))) writeBlock(token,old.getString("id"),raw,false);
        }
        return page;
    }

    private void privatePart(String token,String page) throws Exception {
        privatePart(token,page,INPUT);
    }

    private void privatePart(String token,String page,String parent) throws Exception {
        privatePage(token,page,false);
        JSONObject info=request(token,"GET","/pages/"+page,null);
        if (!parent.equals(info.getJSONObject("parent").optString("page_id"))) throw new Problem("privacy");
    }

    private String readOutput(String token) throws Exception {
        String raw=block(token,OUTPUT,"itsmylife.donna.output").getString("json");
        JSONObject root=new JSONObject(raw);
        if(root.optInt("partitionVersion")!=2) return raw;
        JSONObject parts=root.getJSONObject("parts");
        for(Iterator<String> keys=parts.keys();keys.hasNext();) {
            String logical=keys.next();
            if(!"messages".equals(logical)&&!"challengeExchange".equals(logical)&&!"donnaFeedback".equals(logical)) throw new Problem("payload");
            JSONArray refs=parts.getJSONArray(logical);StringBuilder json=new StringBuilder();
            for(int i=0;i<refs.length();i++) {
                JSONObject ref=refs.getJSONObject(i);String page=ref.getString("pageId"),key=ref.getString("key");
                if(!key.equals(logical+"-"+i)||!page.matches("[a-f0-9-]{36}")) throw new Problem("payload");
                privatePart(token,page,OUTPUT);
                JSONObject part=new JSONObject(block(token,page,PART_SCHEMA).getString("json"));
                String fragment=part.getString("json"),hash=ref.getString("digest");
                if(!key.equals(part.getString("key"))||!hash.equals(part.getString("digest"))||!hash.equals(digest(fragment))) throw new Problem("payload");
                json.append(fragment);
            }
            root.put(logical,"messages".equals(logical)?new JSONArray(json.toString()):new JSONObject(json.toString()));
        }
        if(!raw.equals(block(token,OUTPUT,"itsmylife.donna.output").getString("json"))) throw new Problem("payload");
        root.remove("parts");return root.toString();
    }

    private String digest(String raw) throws Exception {
        StringBuilder out=new StringBuilder();
        for(byte b:MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8))) out.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
        return out.toString();
    }

    private void publishParts(String token,JSONObject existing,JSONObject payload) throws Exception {
        JSONObject prior=new JSONObject(existing.getString("json")).optJSONObject("parts"), incoming=payload.getJSONObject("partPayloads");
        boolean verify=payload.optBoolean("verifyParts");
        Map<String,String> pages=partPages(token);
        Map<String,JSONObject> previous=new HashMap<>();
        if(prior!=null) for(Iterator<String> keys=prior.keys();keys.hasNext();) {
            JSONArray parts=prior.getJSONArray(keys.next());
            for(int i=0;i<parts.length();i++) {JSONObject ref=parts.getJSONObject(i);previous.put(ref.getString("key"),ref);}
        }
        Set<String> uncertain=new HashSet<>(prefs.getStringSet("partWrites",new HashSet<>()));
        JSONObject manifest=new JSONObject(); Set<String> active=new HashSet<>();
        for(Iterator<String> keys=incoming.keys();keys.hasNext();) {
            String logical=keys.next(); JSONArray list=incoming.getJSONArray(logical), refs=new JSONArray();
            for(int i=0;i<list.length();i++) {
                JSONObject fragment=list.getJSONObject(i);String key=fragment.getString("key"), hash=fragment.getString("digest"), json=fragment.getString("json");
                if(!key.equals(logical+"-"+i)||!key.matches("[a-zA-Z0-9_-]{1,80}")||!active.add(key)||!digest(json).equals(hash)) throw new Problem("payload");
                JSONObject old=previous.get(key); String page=pages.get(key);
                boolean changed=old==null||!hash.equals(old.optString("digest"))||!old.optString("pageId").equals(page)||uncertain.contains(key);
                if(changed) {
                    uncertain.add(key);if(!prefs.edit().putStringSet("partWrites",new HashSet<>(uncertain)).commit()) throw new Problem("storage");
                }
                if(changed||verify) {
                    page=savePart(token,pages,key,new JSONObject().put("schema",PART_SCHEMA).put("key",key).put("digest",hash).put("json",json));
                }
                refs.put(new JSONObject().put("key",key).put("digest",hash).put("pageId",page));
            }
            manifest.put(logical,refs);
        }
        // Remove obsolete fragments' content, retaining only the stable empty page for reuse.
        for(String key:pages.keySet()) if(!active.contains(key)&&!"probe".equals(key)&&(previous.containsKey(key)||uncertain.contains(key))) {
            uncertain.add(key);if(!prefs.edit().putStringSet("partWrites",new HashSet<>(uncertain)).commit()) throw new Problem("storage");
            savePart(token,pages,key,new JSONObject().put("schema",PART_SCHEMA).put("key",key).put("digest",digest("null")).put("json","null"));
        }
        payload.remove("partPayloads");payload.remove("verifyParts");payload.put("parts",manifest);
        writeBlock(token,existing.getString("id"),payload.toString(),false);
        if(!prefs.edit().remove("partWrites").commit()) throw new Problem("storage");
    }

    private void privatePage(String token, String id, boolean child) throws Exception {
        JSONObject p = request(token, "GET", "/pages/" + id, null);
        if (!id.equals(p.optString("id")) || !p.has("public_url") || !p.isNull("public_url") || p.optBoolean("in_trash")
            || child && !PARENT.equals(p.getJSONObject("parent").optString("page_id"))) throw new Problem("privacy");
    }

    private JSONObject block(String token, String page, String schema) throws Exception {
        JSONArray children = children(token,page);
        JSONObject found = null;
        for (int i = 0; i < children.length(); i++) {
            JSONObject row = children.getJSONObject(i);
            if (!"code".equals(row.optString("type")) || !"json".equals(row.getJSONObject("code").optString("language"))) continue;
            String raw = codeText(row);
            if (!schema.equals(new JSONObject(raw).optString("schema"))) continue;
            String id = row.getString("id");
            if (found != null || !id.matches("[a-f0-9-]{36}")) throw new Problem("payload");
            found = new JSONObject().put("id", id).put("json", raw);
        }
        if (found == null) throw new Problem("payload");
        return found;
    }

    private String codeText(JSONObject block) throws Exception {
        JSONArray items = block.getJSONObject("code").getJSONArray("rich_text");
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < items.length(); i++) text.append(items.getJSONObject(i).getJSONObject("text").getString("content"));
        if (text.length() > CHUNK * MAX_CHUNKS) throw new Problem("size");
        return text.toString();
    }

    private JSONObject request(String token, String method, String path, JSONObject body) throws Exception {
        for (int attempt=0;;attempt++) {
            long delay=350-(android.os.SystemClock.elapsedRealtime()-lastRequest);
            if (delay>0) Thread.sleep(delay);
            lastRequest=android.os.SystemClock.elapsedRealtime();
            try { return requestOnce(token,method,path,body); }
            catch (Problem e) {
                if (!"rate".equals(e.getMessage()) || attempt>=2) throw e;
                Thread.sleep(2000L*(attempt+1));
            }
        }
    }

    private JSONObject requestOnce(String token, String method, String path, JSONObject body) throws Exception {
        HttpURLConnection conn = (HttpURLConnection)new URL("https://api.notion.com/v1" + path).openConnection();
        try {
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(7000);
            conn.setReadTimeout(9000);
            conn.setRequestMethod(method);
            conn.setRequestProperty("Authorization", "Bearer " + token);
            conn.setRequestProperty("Notion-Version", "2026-03-11");
            if (body != null) {
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setFixedLengthStreamingMode(bytes.length);
                try (java.io.OutputStream out = conn.getOutputStream()) { out.write(bytes); }
            }
            int status = conn.getResponseCode();
            if (status == 401) throw new Problem("credential");
            if (status == 403 || status == 404) throw new Problem("access");
            if (status == 429) throw new Problem("rate");
            if (status >= 500) throw new Problem("network");
            if (status < 200 || status >= 300) throw new Problem("payload");
            try (InputStream stream = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] bytes = new byte[8192];
                for (int n; (n = stream.read(bytes)) != -1;) {
                    if (out.size() + n > 1024 * 1024) throw new Problem("size");
                    out.write(bytes, 0, n);
                }
                return new JSONObject(out.toString("UTF-8"));
            }
        } finally { conn.disconnect(); }
    }

    private SecretKey key(boolean create) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey)ks.getKey(ALIAS, null);
        if (!create) throw new Problem("storage");
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    private void save(String token) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key(true));
        String encrypted = Base64.encodeToString(cipher.doFinal(token.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
        if (!prefs.edit().putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
            .putString("ciphertext", encrypted).commit()) throw new Problem("storage");
    }

    private String token() throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, Base64.decode(prefs.getString("iv", ""), Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(prefs.getString("ciphertext", ""), Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }

    private boolean localView() {
        Uri uri = Uri.parse(view.getUrl() == null ? "" : view.getUrl());
        return "https".equals(uri.getScheme()) && "gamify.invalid".equals(uri.getHost());
    }

    private void reply(String ticket, String result, String error) {
        activity.runOnUiThread(() -> {
            if (localView()) view.evaluateJavascript("window.donna?.complete(" + JSONObject.quote(ticket) + "," +
                (result == null ? "null" : JSONObject.quote(result)) + "," +
                (error == null ? "null" : JSONObject.quote(error)) + ")", null);
        });
    }

    private static final class Problem extends Exception {
        Problem(String code) { super(code); }
    }
}
