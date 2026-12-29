# Sistema de diseño CSS — guía vigente

La única fuente de tokens globales es `Android/web/styles/system/design-system.css`. Las hojas de pantalla mantienen la composición y consumen esos tokens. Esta guía sustituye las convenciones de tamaños en píxeles y los tokens `--font-size-N` de los cortes anteriores.

## Tipografía

La raíz usa `font-size: 100%` (16 px con la configuración habitual del navegador). Para texto se usa exclusivamente la escala en rem:

| Token | rem | A 16 px de raíz | Uso |
| --- | --- | --- | --- |
| `--text-micro` | 0.625 | 10 px | HUD, marcadores, anotaciones muy compactas |
| `--text-xs` | 0.75 | 12 px | Metadatos, etiquetas secundarias |
| `--text-sm` | 0.875 | 14 px | Filas, controles y texto compacto |
| `--text-md` | 1 | 16 px | Texto base y formularios |
| `--text-lg` | 1.125 | 18 px | Encabezados |
| `--text-xl` | 1.25 | 20 px | Títulos y valores destacados |
| `--text-2xl` | 1.5 | 24 px | Métricas principales |
| `--text-3xl` | 2 | 32 px | Valores y títulos de gran jerarquía |

El interlineado base es `--leading-normal: 1.4`. Las únicas excepciones son `--leading-tight: 1.2` para encabezados y controles compactos, `--leading-reading: 1.5` para lectura y `--leading-solid: 1` para cifras de una sola línea. Los pesos disponibles son regular (400), semibold (600) y bold (700), con la familia local Titillium Web. No introducir valores de texto en píxeles ni escalas en componentes. El tablero puede reducir un título mediante medición real si no cabe; no representa otra escala de diseño.

## Espaciado y geometría

La unidad es `--space-unit: .25rem`. Usar los tokens space-2xs a space-4xl; space-pixel es una separación excepcional de 1 px (rejillas y sprites). Los márgenes negativos, cuando sean imprescindibles, se derivan del mismo token. Los radios se centralizan: small, control, panel, large, pill y circle.

Los tamaños de hit targets, columnas, iconos, sprites, gráficas, paneles y fórmulas de adaptación son geometría de componentes: no deben redondearse mecánicamente a la escala tipográfica. Conservar los límites de los gráficos y de las áreas de interacción.

## Colores

Usar nombres por función: accent, background, field, ink, surface, border, success, danger, warning, gem, etc. Las paletas específicas de HUD, gemas, grafos de campañas, sueño y trackers están agrupadas en el mismo archivo. Los colores de reino y los estados asignados por datos se mantienen mediante propiedades dinámicas existentes.

No definir hexadecimal, RGB ni HSL nuevos dentro de una hoja de módulo. Las transparencias comunes de blanco y negro tienen tokens de intensidad. No sustituir un estado semántico por otro solo porque tengan el mismo valor actual.

## Convenciones de edición

- Una propiedad por línea, sin minificación de los archivos fuente.
- `styles/components/components.css` y `styles/components/ui-components.css` definen los controles compartidos; la hoja de cada pantalla define su composición.
- Los tokens globales se agregan solo cuando representan una función o escala reutilizable, no un valor aislado.
- No duplicar reglas de fuentes, botones, campos o estados sin una necesidad de especificidad demostrada.
- Preservar la cascada existente mientras se añaden nuevos componentes. Revisar en vivo a 411 px.
- No incluir perfiles del navegador, respaldos personales, datos de prueba privados ni APK en el repositorio.

Verificación: ejecutar `node Android/tests/css-system.mjs` desde la raíz con el servidor de diseño local en ejecución. La prueba no modifica la base de datos del perfil de diseño.

## Contrato de componentes HTML

1. **Primitivas:** botones de texto e icono, campos, estado, grupos y cabeceras de sección tienen plantillas en `views/components/view-ui.html`. Usar `cutUI.button`, `cutUI.field` y `cutUI.bindField` antes de crear variantes aisladas.
2. **Patrones:** diálogos, encabezados de página, filas navegables, selectores, recompensas, tablas y controles de orden deben reutilizar `view-ui.html` y `view-components.html`, con lógica en `scripts/components/`.
3. **Vistas:** ensamblar componentes en `views/<área>/`; el JS enlaza datos, repeticiones, condiciones y acciones, no introduce nuevos diseños por pantalla. Para formularios de estructura fija, definir los campos completos en una plantilla y enlazarlos mediante `bindField` (ejemplo `views/home/view-record-editor.html`).
4. **Identidad:** los estados, tamaños y variantes visuales consumen tokens de `styles/system/design-system.css`; una variante nueva debe representar una función repetible, no una apariencia inventada para una pantalla.
5. **Siguiente consolidación:** revisar progresivamente los encabezados particulares, tarjetas, tablas, filas y ventanas existentes contra los patrones compartidos. Conservar la cascada y el funcionamiento antes de reducir hojas históricas activas; no eliminar CSS por nombre sin comprobar sus usos.

Las conexiones `data-hook`, `data-view`, `data-place` y `data-order` se conservan al editar HTML. Un grupo `data-place` reserva componentes o datos dinámicos. El atributo `data-order` registra el orden original: mover el elemento completo en HTML modifica el orden sin tocar el valor del atributo. Los formularios generados a partir de configuraciones siguen teniendo campos dinámicos enlazados desde JS y usan la plantilla de campo común.
