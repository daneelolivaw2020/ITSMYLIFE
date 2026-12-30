# Sistema de diseño CSS — guía vigente

La tipografía, espacios y geometría se definen en `Android/web/design-system/design-system.css`. Las hojas de pantalla mantienen la composición y consumen esos tokens. Esta guía sustituye las convenciones de tamaños en píxeles y los tokens `--font-size-N` de los cortes anteriores.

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

La unidad es `--space-unit: .25rem`. Usar los tokens space-2xs a space-4xl; space-pixel es una separación excepcional de 1 px (rejillas y sprites). Los márgenes negativos, cuando sean imprescindibles, se derivan del mismo token. Los radios se centralizan: small, control, panel, large, pill y circle. El padding de los bloques desplegables es `--space-block-padding: 9px`; el relieve inicial se centraliza en `--shadow-outset` (brillo y sombra), con `--radius-small` para los elementos interiores.

Los tamaños de hit targets, columnas, iconos, sprites, gráficas, paneles y fórmulas de adaptación son geometría de componentes: no deben redondearse mecánicamente a la escala tipográfica. Conservar los límites de los gráficos y de las áreas de interacción.

## Colores

Usar nombres por función: accent, background, field, ink, surface, border, momentum, resistance, warning, gem, etc. La única paleta CSS es `Android/web/design-system/colors.css`, agrupada en nueve familias. Las variantes de acento y otros alias derivan de colores base. Los colores de reino y los estados asignados por datos se mantienen mediante propiedades dinámicas existentes.

No definir hexadecimal, RGB ni HSL nuevos dentro de una hoja de módulo. Las transparencias comunes de blanco y negro tienen tokens de intensidad. No sustituir un estado semántico por otro solo porque tengan el mismo valor actual.

## Relieve

Las sombras de elevación y hundido se definen en design-system.css como shadow-outset y shadow-inset, con geometría compartida mediante relief-offset y relief-blur. La variante pequeña sirve para checkboxes y pistas de progreso; los elementos oscuros usan shadow-inset-dark. El outset incorpora el filo superior. Los colores derivan de la paleta central colors.css. Los controles compartidos en components.css utilizan estos tokens, sin crear otra escala de radios ni repetir sombras en cada módulo. Las variantes de botón usan bisel y sombra tintada: grafito cancelar, azul guardar/aceptar, rosa continuar y neutro para acciones auxiliares. Los controles de título y cabecera desplegable son planos. El progreso utiliza shadow-progress; los modales comparten shadow-dialog y space-dialog-inset. Consultar el laboratorio #relief.

## Convenciones de edición

- Una propiedad por línea, sin minificación de los archivos fuente.
- `components/components.css` y `components/ui-components.css` definen los controles compartidos; la hoja de cada pantalla define su composición.
- Los tokens globales se agregan solo cuando representan una función o escala reutilizable, no un valor aislado.
- No duplicar reglas de fuentes, botones, campos o estados sin una necesidad de especificidad demostrada.
- Preservar la cascada existente mientras se añaden nuevos componentes. Revisar en vivo a 411 px.
- No incluir perfiles del navegador, respaldos personales, datos de prueba privados ni APK en el repositorio.

Verificación: ejecutar `node Android/tests/css-system.mjs` desde la raíz con el servidor de diseño local en ejecución. La prueba no modifica la base de datos del perfil de diseño.

## Contrato de componentes HTML

1. **Primitivas:** botones de texto e icono, campos, estado, grupos y cabeceras de sección tienen plantillas en `components/`. Usar `cutUI.button`, `cutUI.field` y `cutUI.bindField` antes de crear variantes aisladas.
2. **Patrones:** diálogos, encabezados de página, filas navegables, selectores, recompensas, tablas y controles de orden deben reutilizar los HTML agrupados por tipo en `components/`, con lógica compartida en esa misma carpeta.
3. **Vistas:** ensamblar componentes en `modules/<área>/`; el JS enlaza datos, repeticiones, condiciones y acciones, no introduce nuevos diseños por pantalla. Para formularios de estructura fija, definir los campos completos en una plantilla y enlazarlos mediante `bindField` (ejemplo `modules/trackers/view-record-editor.html`).
4. **Identidad:** los estados, tamaños y variantes visuales consumen tokens de `design-system/design-system.css` y `design-system/colors.css`; una variante nueva debe representar una función repetible, no una apariencia inventada para una pantalla.
5. **Siguiente consolidación:** revisar progresivamente los encabezados particulares, tarjetas, tablas, filas y ventanas existentes contra los patrones compartidos. Conservar la cascada y el funcionamiento antes de reducir hojas históricas activas; no eliminar CSS por nombre sin comprobar sus usos.

Las conexiones `data-hook`, `data-view`, `data-place` y `data-order` se conservan al editar HTML. Un grupo `data-place` reserva componentes o datos dinámicos. El atributo `data-order` registra el orden original: mover el elemento completo en HTML modifica el orden sin tocar el valor del atributo. Los formularios generados a partir de configuraciones siguen teniendo campos dinámicos enlazados desde JS y usan la plantilla de campo común.

## Paleta y laboratorio para el trabajo diario

La paleta se consulta directamente en `web/design-system/colors.css` (cantidad de propiedades no fija). Los nueve grupos son: identidad y acentos; superficies y contraste; estados y mensajes; transparencias; gemas y recompensas; marcador y bloques diarios; campañas y gráficas; sueño; trackers. Mantener las variantes derivadas con `var()` / `color-mix()` cuando corresponda. Evitar crear alias redundantes, pero no unir funciones distintas solo por coincidir en el HEX.

Para comparar los componentes antes de editar páginas, abrir http://127.0.0.1:5577/laboratory/index.html. El laboratorio carga los HTML reales de `components/<tipo>/<tipo>.html` y los CSS registrados en la app. Los ejemplos y la paleta se actualizan en el servidor de diseño; no se conecta al almacenamiento de la aplicación. Si se registra una nueva hoja o plantilla compartida en `index.html`, comprobar que el laboratorio la carga también. Los estilos exclusivos del laboratorio deben limitarse a su disposición, no alterar el aspecto compartido.

Para el HUD, reutilizar `--color-accent-pink` para la activación y la gema normal en ese contexto, `--color-gem-gold` para doradas y los roles de fondo/transparencia para barras y líneas. No crear escalas tipográficas particulares. Valores de altura y ancho de la rejilla, sprites y barras son geometría del componente. Consultar [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) para su contrato visual.

## Vistas accesibles desde el drawer

Las cabeceras principales mantienen panel dark. Los selectores de fecha y segmentos de contenido usan panel light, con relieve inset para la base y estado activo visible. Las tarjetas de Journal, Gem Hunting, Listas, Display, Huawei, registros, documentación, configuración y las fichas de categoría reutilizan las reglas de superficie compartidas en `components/components.css`: panel light, `--shadow-outset`, `--radius-control` y `--space-card-gap`. Los interiores desplegados utilizan `--color-block-background` y `--space-block-padding`. Los botones internos y las casillas conservan sus roles semánticos; las filas de listas fuera de la pantalla Lists no deben alterar el estilo de las tareas de Home.

Las tablas, el calendario de gemas, los colores de reino, las gráficas y el mapa de campañas conservan su geometría funcional. La prueba `Android/tests/css-system.mjs` recorre los 16 destinos a través del drawer real a 411 CSS px, además de las rutas directas y los editores Forge. Se comprueba el estilo computado, ausencia de desbordamiento y ausencia de errores de JavaScript, sin usar el perfil persistente del usuario.

Gem Board: las cinco cabeceras de reino utilizan la superficie de desplegable elevada y conservan sus iconos de color. Las 27 categorías usan la tarjeta elevada de tamaño small; las gemas de días disponibles usan `--shadow-inset-small`, las obtenidas mantienen su color semántico y los días futuros tienen menor contraste. El selector de periodo usa inset y el día actual tiene un contorno de acento. La leyenda y las filas comparten las mismas columnas y se comprueba su alineación en la prueba CSS.
