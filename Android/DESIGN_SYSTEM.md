# Sistema visual global

> **Convención vigente:** [Guía CSS](CSS_STYLE_GUIDE.md). La escala en rem y los tokens semánticos sustituyen las convenciones tipográficas de los cortes anteriores descritos abajo.

Actualización 0.13.0: gris neutro `--color-neutral` (748EB5), gris claro 2 `--color-surface-soft` (D6D6D6) y rojo de fecha `--color-date`, alias del rojo existente. El rol local `--font-size-lists-item` vuelve ítem/editor inline a 14 px; Registrar y Ficha conservan el rol de contenido de 15 px. Títulos estáticos de pantalla en mayúsculas mediante una regla compartida en `light-surfaces.css`, sin transformar datos dinámicos. Drawer explícitamente oscuro; HUD con dos indicadores separados dentro de su reserva existente. Estado y evidencia vigentes: `artifacts/release-0.13.0/REPORT.md`; las notas de cortes anteriores de este documento son históricas.

Actualización 0.12.0: `web/light-surfaces.css`, cargada después de las hojas de módulo, aplica superficies claras y tinta oscura conservando encabezados/paneles y colores semánticos. El único rol de contenido `--font-size-content` equivale a 15 CSS px y lo comparten Listas (entrada/editor/captura) y el cuerpo/editor documental de Ficha. No se aplica a títulos, iconos o fechas. El tab seleccionado de Listas permanece blanco sobre `--color-accent` por decisión explícita de Luis (excepción de contraste documentada). Véase `artifacts/release-0.12.0/REPORT.md` para el estado vigente instalado; las secciones de pruebas anteriores de este documento son evidencia histórica.

Fuente única: `web/design-system.css`, cargada antes de las hojas de cada módulo en el único shell `web/index.html`. Todas las rutas comparten ese shell: Inicio/HUD, drawer, Tablero, simulación, categoría, Forge, Listas y administrador.

## Edición

- Cambiar el acento general exclusivamente en `--color-accent`. Su valor aprobado es `#1E90FF`; solo se declara allí. `--color-accent-strong`, `--color-accent-deep` y `--color-accent-soft` se derivan con `color-mix`, sin otro literal de acento.
- El azul base lleva tinta oscura para etiquetas pequeñas; las superficies derivadas oscuras permiten texto blanco. Los iconos blancos sobre el azul base superan 3:1. La prueba registra los contrastes calculados.
- Reinos (`--realm-current` / `--realm-fill`), gemas, dorado, notificaciones, errores y eliminación conservan tokens semánticos independientes. La navegación de categoría no redefine el acento general.
- Fondos: encabezado negro, panel oscuro, superficie media, fondo claro y campos blancos. Los tokens de detalle conservan opacidades/separadores existentes.
- Tamaños de texto en CSS px conservan la escala de cada vista; el HUD conserva sus unidades `cqw` para responder al ancho del contenedor. Interlineados proporcionales y los dos interlineados fijos existentes tienen tokens propios. Pesos: 400, 600 y 700. Familia/fallback únicos: `"Titillium Web", sans-serif`. No se fija todo a un tamaño común.
- Fuera de Listas solo se normalizan fuentes y tokens, sin cambiar estructuras ni flujos. El ajuste de títulos de reino se vuelve a medir al terminar de cargar la fuente.

## Fuente local y licencia

Titillium Web procede del [repositorio oficial Google Fonts](https://github.com/google/fonts/tree/main/ofl/titilliumweb), revisión `9e135c84ab86370cbb9f06fe4c583b6df979798a`.

`titillium-web.lock.json` fija procedencia, bytes, pesos y SHA-256 de Regular, SemiBold, Bold y licencia. Los archivos `web/TitilliumWeb-*.ttf` y `web/TitilliumWeb-OFL.txt` se empaquetan localmente; licencia SIL OFL 1.1. No hay CSS remoto ni CDN. `prepare.mjs` ya copia todos los archivos planos de `web`; no se ejecutó en este corte. MainActivity reconoce `.ttf` como `font/ttf` en su origen local; no se añade permiso de Internet ni se cambia el bloqueo de red.

## Listas

Referencia observada: `Design refs/04-List.jpg`. Encabezado negro, selector horizontal oscuro/azul con nombre sobre icono, descripción de una línea, cuerpo claro, filas compactas, fecha opcional y registro blanco fijo con flecha azul. No se dibujan las muestras de color ni las barras de Android de la imagen.

Edición inline usa el mismo formulario y repositorio; Escape cancela y devuelve foco, Enter guarda desde el título. Check, orden con asa, eliminación/deshacer, fecha y administrador conservan su motor. En listas de registro el check permanece visible e inactivo: no cambia su semántica. `--list-color` mantiene los colores configurados en los datos, pero el estado activo del selector usa el acento global.

## Verificación y límites

Ejecutar desde la raíz del proyecto: `node Android/tests/design-system.mjs`. Es una prueba focalizada con almacenamiento desechable y Markdown interceptado sintético; no consulta las fichas privadas. Requiere el Playwright/Sharp y Chrome ya disponibles en este entorno.

Evidencia: `artifacts/design-system/check.json`, `lists-390.png` y `lists-reference-comparison.png` (JPG a la izquierda, render real a la derecha). La imagen original permanece intacta. La captura compara el área web, excluyendo barras nativas; conserva las muestras de color únicamente en la copia de referencia.

Se comprueban fuente personalizada real mediante Chrome DevTools en ocho vistas, pesos locales 400/600/700, contraste, anchos 360/390, edición/check/arrastre/deshacer/recarga, administrador y navegación representativa. Un contexto frío con `navigator.onLine=false` recibe los recursos exclusivamente desde disco mediante interceptación de pruebas, sin servidor/CDN de respaldo; allí se sustituye una sola declaración de acento, sin escribir la variante al proyecto ni alterar el dorado. Esto prueba disponibilidad de recursos sin red, no un mecanismo de instalación/PWA.

No se compiló ni instaló un APK, ni se usó ADB o el teléfono. El MIME de fuentes y el render en la WebView Android quedan pendientes de una futura build autorizada. No se comprobó físicamente la captura Android; sigue ausente el bloqueo propio de capturas. La app instalada 0.10.0 y su APK congelado no cambian. No se repiten suites de contenido ni las 27 fichas.

## Criterios vigentes de composición (0.37)

Los Templates 01–05 y `00-Instrucciones-Work.md` del ZIP en `Design refs` son la referencia de composición e interacción. Las decisiones posteriores registradas en WORK prevalecen en el detalle que modifiquen. El Template 06 no es referencia universal. Los apartados 0.12/0.13 de este archivo describen su corte histórico. La paleta y los roles vigentes salen de `web/design-system.css`.

| Elemento | API o clase compartida | Criterio de uso |
|---|---|---|
| Pantalla fija y cabecera | `components.pageHeader`, `.ui-page`, `.forge-header` | Regreso, icono y título, acciones a la derecha y menú al extremo. Mantener la cabecera fija al desplazar contenido. |
| Secciones y navegación | `sectionTitle`, `navRow`, `disclosure`, `homeDisclosure` | Título con icono y mayúsculas sin banda añadida. Filas con un destino claro y separador fino. Los desplegables conservan los roles de las barras aprobadas. |
| Acciones | `components.action` | `primary` para la acción principal, `secondary` para una alternativa de peso similar, `quiet` para navegación o consulta, `field` para abrir un selector. El + de administración sigue el patrón cuadrado compartido. |
| Captura y configuración | `cutUI.dialog`, `field`, `group`, `submit`, `components.collection` | Emergente oscuro con borde de 6 px y radio de 3 px, campos claros compactos, cancelar oscuro y guardar azul. Crear y editar comparten el editor. Tipografía y foco accesible compartidos. |
| Selección y consulta | `picker`, `dateButton`, `segments`, `search`, `dataTable` | Personalizar la interacción visible. Usar el selector existente para valores y el calendario del sistema de diseño para fechas. Las tablas anchas desplazan solo su región y fijan la primera columna. Distinguir ausencia de cero. |
| Lectura, métricas y gráficas | `.ui-reading-copy`, `.ui-metrics`, `sleepScreen.chart` | La lectura privilegia jerarquía y legibilidad; las métricas alinean etiquetas y valores. Una gráfica debe indicar periodo, unidades y ausencia de datos cuando corresponda. |

Consolidar variantes en `components.js` y `components.css`. Usar estilos locales para composición y contenido específicos, como los gráficos de Salud. Evitar redefinir estilos de botones, controles, paleta o escala desde un módulo. Los elementos HTML semánticos pueden ser la base del control; aplicar visualización, estados y foco del sistema antes de exponerlos. Los diálogos del sistema operativo, como Guardar archivo, permanecen identificados como interfaces del sistema.

## Protocolo obligatorio antes de cualquier APK de entrega

1. Al comenzar, identificar el template o pantalla aprobada y los componentes que se reutilizan. Para una pantalla sin plantilla propia, citar el patrón existente aplicable y extender su componente sin abrir otro sistema visual.
2. Añadir en `tests/visual-release.mjs` la ruta y los estados relevantes que cambian en la entrega. Comprobar normal, activo, completado, vacío y deshabilitado cuando apliquen, así como legibilidad, contraste, alineación, área táctil, foco, teclado y desbordamiento. Usar exclusivamente el viewport del Samsung autorizado y datos sintéticos aislados.
3. Desde la raíz ejecutar `node Android/prepare.mjs` y `node Android/tests/visual-release.mjs`. La evidencia queda en `Android/build/visual-release`. Abrir las capturas y compararlas con los templates o referencias aprobadas; el responsable de la entrega verifica jerarquía, composición e interacción y corrige y repite cuando detecte diferencias. Los chequeos automáticos cubren condiciones medibles y no sustituyen esta evaluación.
4. Solo después de revisar las imágenes, ejecutar `node Android/tests/visual-release.mjs --reviewed`. Esto registra el recibo local de la versión y las huellas de fuentes, recursos preparados, referencias y capturas. La confirmación es responsabilidad de Work y no requiere una aprobación intermedia de Luis.
5. `Android/build.mjs` vuelve a ejecutar el control en modo `--verify` antes de empaquetar. La build falla si el recibo falta, la fuente o capturas ya no coinciden, o una prueba falla. Un cambio obliga a regenerar la evidencia y revisar de nuevo. Tras instalar, comprobar un recorrido focalizado en el Samsung sin modificar registros reales y registrar resultados y límites en WORK.
