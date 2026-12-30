# Sistema visual global

Norma vigente: [CSS_STYLE_GUIDE.md](CSS_STYLE_GUIDE.md). Diseñar para el viewport móvil de 411 px con el servidor local de ITSMYLIFE, Chrome y VS Code. Los HTML efectivos de los componentes y pantallas se editan en `web/components/` y `web/modules/`; la lógica de datos queda en los JS. No hay versiones de diseño duplicadas.

## Fuente única

- `web/design-system/design-system.css`: familia Titillium Web, escala rem, interlineados, espaciado, radios y roles de geometría.
- `web/design-system/colors.css`: paleta semántica, agrupada por identidad y acentos, superficies y contraste, estados y mensajes, transparencias, gemas y recompensas, marcador y bloques diarios, campañas y gráficas, sueño y trackers.
- `web/components/`: HTML real por componente, funciones compartidas, `components.css`, `ui-components.css`, `disclosure-and-forms.css` y `category-and-workflow.css`. Evitar crear variantes particulares sin necesidad.
- `web/modules/`: composición por funcionalidad, con HTML, CSS y JS en la misma carpeta.

Laboratorio local: http://127.0.0.1:5577/laboratory/index.html. Muestra los componentes reales y la paleta de la app, con datos de muestra y lectura de las plantillas HTML. CSS en vivo; HTML/JS recargan la página. No escribe los datos de ITSMYLIFE ni se empaqueta en el APK.

## Superficies y relieve

- Panel claro: `--color-panel-light: #eaeff5`; fondo de cabeceras desplegables y elementos interiores en estado neutro.
- Panel oscuro: `--color-panel-dark: #232730`; HUD, drawer, cabeceras de pantalla y barra de estado nativa. Android toma el valor de la paleta CSS empaquetada.
- Interior de los desplegables: `--color-block-background: #e2e7ee` y `--space-block-padding: 9px` en los cuatro lados. Las cabeceras no llevan franja vertical de color.
- Objetivos, trackers, acciones de rutina y filas elevadas: `--radius-panel` y `--shadow-outset`, con luz y sombra derivadas de la paleta. Se preservan los estados funcionales. El relieve es una base inicial ajustable, sin referencia visual definitiva.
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

Las filas de navegación y gestores usan superficie clara elevada, separación entre tarjetas y --radius-control; los iconos de navegación son planos. Los editores completos y emergentes utilizan panel claro, campos inset y grupos de configuración elevados. Las casillas son circulares con fondo azul y Check blanco al activarse. El icono genérico de Blocks es PanelsTopLeft, sin cambiar las elecciones de iconos de cada rutina. El lienzo de campañas v2 utiliza una superficie clara punteada, nodos con anillo de progreso y conexiones curvas; la cabecera sigue siendo oscura. Sus inspectores y formularios consumen los estilos de edición compartidos. Esta composición es provisional: el rediseño visual se guiará por el briefing de campañas.

## Composición e interacción

- Cabecera: regreso, icono y título, acciones y menú en el extremo.
- Secciones: título con icono, filas con destino claro, separadores y desplegables consistentes.
- Acciones: `components.action` para botones principales, secundarios, de consulta y selección.
- Formularios: `cutUI.dialog`, `field`, `group`, `submit` y `components.collection`; mismo editor para crear y modificar.
- Métricas y gráficas: jerarquía legible, alineación, periodo, unidades y ausencia de datos.
- Estandarizar progresivamente componentes existentes sin duplicar estilos ni alterar comportamiento.

## HUD de categorías (0.49.0)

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

## Verificación

Usar las referencias originales de `Design refs` y comprobar a 411 px. La prueba `node Android/tests/css-system.mjs` valida las 35 rutas, el laboratorio, la estructura editable y los casos del HUD (0, 3, 5, 12, -3, 2.5, normal, dorada y ambas). Las pruebas usan un contexto aislado y no modifican la base del teléfono. `node Android/tests/visual-release.mjs` verifica el editor de campañas y genera capturas. Las evidencias son regenerables; no guardar copias por entrega.
