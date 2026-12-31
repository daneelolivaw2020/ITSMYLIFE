# ITSMYLIFE

Android application for personal gamification, version 0.57.0 (67), with offline WebView, categories, trackers, objectives, routines, tasks, scores, gems, lists, evolution, campaigns and private Donna exchange.

This public source snapshot excludes personal records, personal configuration, real category documentation, private campaigns, backups, signing material and private integration endpoints. It uses the public sample resource catalogue and empty or synthetic fixtures.

## Run the web interface

Serve `Android/web` with a local static HTTP server (for example, `python -m http.server 8000 --directory Android/web`).

For visual editing, run `node Android/prepare.mjs` and `node Android/dev/server.mjs` (http://127.0.0.1:5577/). Use a 411 CSS px mobile viewport. Edit `Android/web/modules/` by feature (HTML, CSS and JavaScript), `components/` for shared controls, `design-system/colors.css` for the palette and `design-system/design-system.css` for typography, spacing and relief. The component laboratory is at http://127.0.0.1:5577/laboratory/index.html. Preserve data-hook, data-view, data-place and data-order when editing.

See [CSS guide](Android/docs/CSS_STYLE_GUIDE.md) and [design system](Android/docs/DESIGN_SYSTEM.md).

## Android build

Windows, Node.js, JDK 17+, Android SDK platform 36 and build-tools 36.0.0. Set ANDROID_SDK_ROOT and JAVA_HOME (or GAMIFY_JAVA_HOME), plus GAMIFY_KEYSTORE, GAMIFY_KEY_ALIAS, GAMIFY_STORE_PASS and GAMIFY_KEY_PASS for your own signing key. Run `node Android/build.mjs`. Configure private integrations locally; do not commit credentials or real data.

## Tests

`node Android/tests/donna-partitions.mjs`; with Playwright installed and the design server running, `node Android/tests/css-system.mjs`. For campaign visual checks run `node Android/prepare.mjs` and `node Android/tests/visual-release.mjs` (set CODEX_NODE_MODULES if Playwright is installed in a different node_modules folder).

The private APK and its original signing key are not distributed.