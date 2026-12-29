# ITSMYLIFE

Android application for personal gamification, version 0.48.0 (58), with offline WebView, categories, trackers, objectives, routines, tasks, scores, gems, lists, evolution, campaigns and private Donna exchange.

This public source snapshot contains the app's code and runtime resources. Personal Markdown, task catalogue, personal rule configuration, campaign Health, actual records, signing material, private Notion page IDs and private spreadsheet URLs are excluded. The public seed is empty apart from the category catalogue; a synthetic campaign example is supplied in Android/tests/fixtures. Private app data and its original source stay local. The original artwork and included third-party dependencies retain their respective rights and license notices.

## Run the web interface

Serve `Android/web` with any local static HTTP server (for example, `python -m http.server 8000 --directory Android/web`). Native Android integrations require the Android host and your own configuration.

For visual editing, run `node Android/prepare.mjs` and then `node Android/dev/server.mjs` (http://127.0.0.1:5577/). The source is grouped into `Android/web/views/` (HTML templates by feature), `styles/` (design tokens and CSS by feature), `scripts/` (behavior and data bindings), `assets/` and `data/`. `views/home/view-home-hud.html` and `views/home/view-record-editor.html` are editable templates, and `views/components/view-ui.html` defines shared controls. Preserve `data-hook`, `data-view`, `data-place` and `data-order` when editing. See the [CSS guide](Android/docs/CSS_STYLE_GUIDE.md).

## Android build

Windows, Node.js, JDK 17+, Android SDK platform 36 and build-tools 36.0.0. Set ANDROID_SDK_ROOT and JAVA_HOME (or GAMIFY_JAVA_HOME), plus GAMIFY_KEYSTORE, GAMIFY_KEY_ALIAS, GAMIFY_STORE_PASS and GAMIFY_KEY_PASS for your own signing key. Run `node Android/build.mjs`. The public copy has placeholder Donna page IDs and a disabled sleep-sheet source. Configure your own private endpoints locally before using these integrations. Do not commit credential files or real data.

## Focused test

`node Android/tests/donna-partitions.mjs`

The original private build and its update signature are not distributed here.
