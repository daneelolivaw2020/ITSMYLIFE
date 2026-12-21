# Lucide local

Distribución oficial **lucide 1.8.0**, fijada en `lucide.lock.json`. El proyecto no tiene gestor de paquetes ni lockfile previo; se incorpora el UMD publicado para navegador, sin instalar otro árbol npm. La copia del runtime ya tenía 1.8.0 pero carecía del bundle UMD, por lo que se obtuvo el paquete oficial completo.

- Guía oficial: https://lucide.dev/guide/lucide
- Registro de la versión: https://registry.npmjs.org/lucide/1.8.0
- Paquete: https://registry.npmjs.org/lucide/-/lucide-1.8.0.tgz
- Repositorio: https://github.com/lucide-icons/lucide/tree/main/packages/lucide
- Licencia: https://lucide.dev/license

Se comprobó el SHA-512 del tarball contra `dist.integrity` del registro npm. El bundle y la licencia son copias exactas de `package/dist/umd/lucide.min.js` y `package/LICENSE`. Sus SHA-256, tamaño y procedencia constan en el lock. La licencia local incluye las condiciones ISC y los avisos MIT de Feather que acompañan la distribución oficial.

## Integración

`web/index.html` carga `lucide-1.8.0.min.js` como recurso local antes de `app.js`. Esto ofrece `window.lucide`, pero la app **no llama a `createIcons`**: no se cambian los iconos visibles ni los SVG originales. `prepare.mjs` comprueba los hashes fijados; su copia existente de archivos `web/` incorpora el bundle y `lucide-1.8.0-LICENSE.txt` en los assets de una compilación futura y registra la versión en `build/dependencies.json`.

No hay CDN, descarga en ejecución, nueva ruta del cargador nativo ni permiso adicional. La biblioteca funciona con la carga local de JavaScript que ya admite la WebView. Los APK existentes y la app instalada no se han modificado.

## Comprobación limitada

```powershell
node Android/tests/lucide-offline.mjs
```

La prueba usa solo un documento aislado en Chrome/Chromium con la red desactivada, carga el bundle desde disco y renderiza un icono Menu. Verifica API global, SVG, ausencia de reemplazo automático al cargar y cero peticiones de red. No abre la app, el catálogo ni fichas personales; no ejecuta la preparación general, la compilación Android ni ADB.

Resultado: `artifacts/lucide-offline-check.json`. La WebView física y el empaquetado en un APK nuevo quedan sin probar, ya que no se compiló ni se tocó el teléfono en este encargo.
