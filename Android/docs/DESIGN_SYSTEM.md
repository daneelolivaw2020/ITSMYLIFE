# Sistema visual global

Esta es la norma visual y técnica vigente. Diseñar para el viewport móvil de 411 px con el servidor local de ITSMYLIFE, Chrome y VS Code. Los HTML efectivos de los componentes y pantallas se editan en `web/components/` y `web/modules/`; la lógica de datos queda en los JS. No hay versiones de diseño duplicadas.

## Fuente única

- `web/design-system/design-system.css`: familia Titillium Web, escala rem, interlineados, espaciado, radios y roles de geometría.
- `web/design-system/colors.css`: paleta semántica, agrupada por identidad y acentos, superficies y contraste, estados y mensajes, transparencias, gemas y recompensas, marcador y bloques diarios, campañas y gráficas, sueño y trackers.
- `web/components/`: HTML real por componente, funciones compartidas, `components.css`, `ui-components.css`, `disclosure-and-forms.css` y `category-and-workflow.css`. Evitar crear variantes particulares sin necesidad.
- `web/modules/`: composición por funcionalidad, con HTML, CSS y JS en la misma carpeta.

Laboratorio local: http://127.0.0.1:5577/laboratory/index.html. Muestra los componentes reales y la paleta de la app, con datos de muestra y lectura de las plantillas HTML. CSS en vivo; HTML/JS recargan la página. No escribe los datos de ITSMYLIFE ni se empaqueta en el APK.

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

## Superficies y relieve

- Panel claro: `--color-panel-light: #eaeff5`; fondo de cabeceras desplegables y elementos interiores en estado neutro.
- Panel oscuro: `--color-panel-dark: #232730`; HUD, drawer, cabeceras de pantalla y barra de estado nativa. Android toma el valor de la paleta CSS empaquetada.
- Interior de los desplegables: `--color-block-background: #e2e7ee` y `--space-block-padding: 9px` en los cuatro lados. Las cabeceras no llevan franja vertical de color.
- Objetivos, trackers, acciones de rutina y filas elevadas: `--radius-panel` y `--shadow-outset`, con luz y sombra derivadas de la paleta. Se preservan los estados funcionales. El relieve utiliza los tokens globales.
- Self-messages conserva `--color-home-messages: #AEDBA4`, sin borde de acento.

### Inset y Outset

Las cabeceras desplegables y tarjetas reales de Inicio (objetivos, trackers, rutinas, tareas y quick records) comparten el token de elevación. También lo consumen filas reutilizadas de Forge, listas, gestores, Journal, configuración y nodos de campañas. Las pistas de progreso, controles de completado y emblemas de trackers emplean sombras inset. Campos y casillas usan el token inset; botones principales y de formulario incorporan bisel, variantes tintadas y estado presionado. Se conservan los radios existentes y los estados funcionales. En design-system.css, modificar --relief-offset y --relief-blur para cambiar la geometría de outset e inset; --shadow-outset incluye el filo superior. En colors.css se ajusta el contraste de --color-relief-shadow y --color-relief-highlight. Las utilidades neu-outset, neu-inset, neu-check-inset y neu-btn permiten aplicar el sistema a más elementos. El rosa se utiliza en la acción de continuación (Siguiente), el azul en guardar/aceptar y grafito en cancelar. El reward-pill sigue disponible en el laboratorio. Las cuatro referencias del 29/12/2026 definen el relieve suave, el progreso hundido, las cabeceras con iconos planos, el contenedor de modal redondeado y las filas navegables con icono plano. Se aclara el fondo interior a #e2e7ee para acercarlo a la superficie clara. No se altera la altura de las barras de Inicio (42 px), ni los datos. En objetivos, la tarjeta completada usa la superficie verde suave y la casilla se activa en Momentum con Check blanco.

Laboratorio: http://127.0.0.1:5577/laboratory/index.html#relief.

### Afinación de controles de Inicio

- Progreso desplegable: pista inset de 12 px con 4 px de separación interna; el relleno conserva el color semántico del bloque.
- Completar: círculo inset de 26 px en objetivos y 20 px en tareas, vacío o verde Momentum con Check blanco simple. Los objetivos completados usan la superficie verde suave. Las condiciones de rutina son círculos inset de 18 px, azules con Check blanco al activarse.
- Today’s To-Do, Due Tasks y Future Tasks comparten ancho, relleno, altura mínima de 39 px, casilla y acciones. El handle ocupa un lugar real en la fila; no se reserva un margen artificial. Add Task usa el botón azul común.
- Expenses presenta la suma del día en MXN y Food Log la cantidad de registros activos; no se calculan calorías sin datos nutricionales.
- Las acciones iconográficas del editor de tracker usan superficie blanca elevada, radio control y 34 px cuadrados. Sus avatares de recompensas tienen 25 px, sin alterar los avatares compactos de Inicio. Momentum y Resistance se colorean por separado.

### The Forge y editores de configuración

Las filas de navegación y gestores usan superficie clara elevada, separación entre tarjetas y --radius-control; los iconos de navegación son planos. Los editores completos y emergentes utilizan panel claro, campos inset y grupos de configuración elevados. Las casillas son circulares con fondo azul y Check blanco al activarse. El icono genérico de Blocks es PanelsTopLeft, sin cambiar las elecciones de iconos de cada rutina. El lienzo de campañas v2 utiliza una superficie clara punteada, nodos con anillo de progreso y conexiones curvas; la cabecera sigue siendo oscura. Sus inspectores y formularios consumen los estilos de edición compartidos. El mapa consume las reglas y tokens compartidos; su contrato funcional y visual está en CAMPAIGNS_V2.md.

## Composición e interacción

- Cabecera: regreso, icono y título, acciones y menú en el extremo.
- Secciones: título con icono, filas con destino claro, separadores y desplegables consistentes.
- Acciones: `components.action` para botones principales, secundarios, de consulta y selección.
- Formularios: `cutUI.dialog`, `field`, `group`, `submit` y `components.collection`; mismo editor para crear y modificar.
- Métricas y gráficas: jerarquía legible, alineación, periodo, unidades y ausencia de datos.
- Estandarizar progresivamente componentes existentes sin duplicar estilos ni alterar comportamiento.

## HUD de categorías

La parte superior de Inicio conserva Donna, Total Score, fecha, segmentos Momentum/Pending/Resistance, balance diario, proyección y menú. Se reemplaza la fila de nombres/iconos de reinos por el medidor de categorías:

- Una columna por cada una de las 27 categorías del catálogo, alineada con el personaje inferior.
- Puntuación de la fecha seleccionada: neto canónico de la categoría (Momentum − Resistance); Pending no participa. El número se centra horizontal y verticalmente en el medidor.
- Altura del relleno: `clamp(neto, 0, 5) / 5` del alto del medidor. El texto conserva el valor real aunque haya decimales, negativos o se supere 5. Un negativo no dibuja relleno; cuando no hay valor conocido se muestra el marcador de ausencia.
- Cinco líneas horizontales de base con 5, 5, 5, 6 y 6 columnas. Cada grupo sigue siendo el botón de acceso al tablero de su reino para la fecha seleccionada.
- Gemas encima del personaje: normal rosa y dorada en el color de gema dorada; ambas se pueden mostrar simultáneamente. La descripción de la columna conserva el número exacto de doradas.
- Gema normal concedida por el motor: sprite ON y fondo `--color-accent-pink` (rosa #FF005A, el mismo rol del balance diario). Una normal procedente de regla especial también activa al personaje. Dorada sola: icono dorado, sprite OFF y sin fondo rosa. Los sprites OFF tienen mayor contraste. Los estados son derivados de recompensas reales y no del dibujo de la barra.
- La preferencia Display → Reinos oculta el conjunto de medidores y personajes. No crea otra configuración de datos.
- La vista se repinta cuando cambia el resultado mediante `scoreUI.refreshHome`; también consulta la fecha seleccionada al navegar. No concede premios, no escribe puntos y no redefine umbrales.

Archivos de edición: `web/modules/home/view-home-hud.html` (estructura), `hud-layout.css` (geometría y estilos), `home-rows.js` (datos y navegación), `score-ui.js` (actualización de resultados). Reutilizar los tokens de color existentes: fondo rosa del balance, dorado de gemas y transparencias semánticas; no introducir la misma paleta dentro del HUD.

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

Conservar los identificadores de plantilla y los atributos `data-hook` al editar HTML. Mover o envolver elementos completos modifica la jerarquía real del DOM sin tocar JavaScript. Los formularios generados desde configuraciones conservan sus campos dinámicos enlazados desde JS y usan la plantilla de campo común.


## Vistas accesibles desde el drawer

Las cabeceras principales mantienen panel dark. Los selectores de fecha y segmentos de contenido usan panel light, con relieve inset para la base y estado activo visible. Las tarjetas de Journal, Gem Hunting, Listas, Display, Huawei, registros, documentación, configuración y las fichas de categoría reutilizan las reglas de superficie compartidas en `components/components.css`: panel light, `--shadow-outset`, `--radius-control` y `--space-card-gap`. Los interiores desplegados utilizan `--color-block-background` y `--space-block-padding`. Los botones internos y las casillas conservan sus roles semánticos; las filas de listas fuera de la pantalla Lists no deben alterar el estilo de las tareas de Home.

Las tablas, el calendario de gemas, los colores de reino, las gráficas y el mapa de campañas conservan su geometría funcional. La prueba `Android/tests/css-system.mjs` recorre los 16 destinos a través del drawer real a 411 CSS px, además de las rutas directas y los editores Forge. Se comprueba el estilo computado, ausencia de desbordamiento y ausencia de errores de JavaScript, sin usar el perfil persistente del usuario.

Gem Board: las cinco cabeceras de reino utilizan la superficie de desplegable elevada y conservan sus iconos de color. Las 27 categorías usan la tarjeta elevada de tamaño small; las gemas de días disponibles usan `--shadow-inset-small`, las obtenidas mantienen su color semántico y los días futuros tienen menor contraste. El selector de periodo usa inset y el día actual tiene un contorno de acento. La leyenda y las filas comparten las mismas columnas y se comprueba su alineación en la prueba CSS.

## Verificación

Usar las referencias originales de `Design refs` y comprobar a 411 px. La prueba `node Android/tests/css-system.mjs` valida las 38 rutas, el laboratorio, la estructura editable y los casos del HUD (0, 3, 5, 12, -3, 2.5, normal, dorada y ambas). Las pruebas usan un contexto aislado y no modifican la base del teléfono. `node Android/tests/visual-release.mjs` verifica el editor de campañas y genera capturas. Las evidencias son regenerables; no guardar copias por entrega.

## Particularidades de componentes

- Objectives y sus referencias en Today's To-Do usan el control de tres estados: vacío inset, verde Momentum con Check blanco, Resistance con X blanca. Las tareas independientes usan el mismo patrón visual binario con el tamaño compacto.
- Campaigns: tanto las filas de Inicio como el listado principal muestran a la derecha el porcentaje calculado con la misma función que el nodo raíz (nodos completados / total). Sin información duplicada.
- Expenses y Food Log ocupan una fila compacta del bloque de trackers cada uno, con total a la derecha en negrita. Las pantallas de registro consumen la tabla común, botones de icono elevados y el total destacado.
- Inicio incorpora una barra inferior fija de nueve accesos iconográficos sobre panel oscuro. Los destinos y acciones son los mismos del Drawer; Gem Board usa LayoutGrid en lugar de Gem. Se reserva espacio inferior para desplazar hasta el final de Inicio.
- Listas: el texto puede ocupar varias líneas y la fila crece verticalmente.
- Huawei: tarjetas compactas elevadas con cabecera en tamaño md, lecturas en filas inset con texto sm y valor md, y dos acciones iconográficas cuadradas de 34 px (el control compartido de registros) alineadas a la derecha. Sin botones principales azules de ancho completo. Tablas, filtros e históricos conservan sus funciones y usan la misma escala tipográfica.

## Plantillas completas y mantenimiento

Todos los HTML de components/, core/ y modules/ usan plantillas completas (<template id="..."> con data-hook) clonadas por viewTemplates.clone o viewTemplates.fragment. El cargador histórico de fragmentos data-view/data-place/data-order fue retirado; node/place ya no forman parte de la API. La estructura, los textos fijos y el orden pertenecen al HTML; JS conecta datos, condiciones, filas repetidas y acciones. Conservar esta separación en nuevos módulos.

components.completionButton centraliza la clase ui-completion, icono, estado, aria-pressed y disabled; el módulo conserva sus transiciones y consecuencias de dominio. ui-task-row (components/task/task.html) es la estructura común de las tareas Today, Due, Future y estratégicas. Las acciones y las transiciones de cada variante se conectan desde su módulo. Las filas navegables aceptan un elemento trailing opcional, por ejemplo el porcentaje de Campaigns. Las tarjetas de contenido de Journal, Lists, Sleep, Huawei, fichas, desarrollo y tablas marcan su superficie con ui-page-card. Los estilos de geometría, indicadores y estados propios permanecen en cada módulo; no redefinir la superficie común en esas hojas.

Auditar con node Android/dev/audit-ui.mjs --details y --grouped. El informe detecta declaraciones repetidas con igual selector y propiedad, y declaraciones cubiertas por listas de selectores posteriores. Es un límite inferior: no evalúa toda la cascada, especificidades, selectores parcialmente coincidentes, media queries ni compatibilidad del WebView. Revisar las familias de componentes y ejecutar las pruebas tras cada modificación.
