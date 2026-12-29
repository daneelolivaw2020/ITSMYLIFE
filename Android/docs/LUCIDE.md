# Lucide local

Distribución oficial **lucide 1.8.0**, fijada en `lucide.lock.json`. El proyecto no tiene gestor de paquetes ni lockfile previo; se incorpora el UMD publicado para navegador, sin instalar otro árbol npm. La copia del runtime ya tenía 1.8.0 pero carecía del bundle UMD, por lo que se obtuvo el paquete oficial completo.

- Guía oficial: https://lucide.dev/guide/lucide
- Registro de la versión: https://registry.npmjs.org/lucide/1.8.0
- Paquete: https://registry.npmjs.org/lucide/-/lucide-1.8.0.tgz
- Repositorio: https://github.com/lucide-icons/lucide/tree/main/packages/lucide
- Licencia: https://lucide.dev/license

Se comprobó el SHA-512 del tarball contra `dist.integrity` del registro npm. El bundle y la licencia son copias exactas de `package/dist/umd/lucide.min.js` y `package/LICENSE`. Sus SHA-256, tamaño y procedencia constan en el lock. La licencia local incluye las condiciones ISC y los avisos MIT de Feather que acompañan la distribución oficial.

## Integración

`web/index.html` carga `assets/vendor/lucide-1.8.0.min.js` como recurso local antes de `scripts/core/app.js`. Esto ofrece `window.lucide`, pero la app **no llama a `createIcons`**. `prepare.mjs` comprueba y empaqueta los archivos fijados en el lock, incluida la licencia, y registra la versión en `build/dependencies.json`.

No hay CDN, descarga en ejecución ni permiso adicional. La biblioteca funciona con la carga local de JavaScript en la WebView y sus rutas organizadas. Los APK existentes y la app instalada no se han modificado.

## Comprobación vigente

```powershell
node Android/prepare.mjs
node Android/tests/css-system.mjs
```

La preparación comprueba los SHA-256 y la prueba de Chrome verifica la navegación y el menú con el recurso local. La WebView física y un APK nuevo deben comprobarse cuando se realice la compilación local.
