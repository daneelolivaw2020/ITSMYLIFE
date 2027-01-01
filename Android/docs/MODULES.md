# Módulos operativos complementarios

Los nombres de archivo son relativos a Android/web. Los motores, validadores y rutas son la autoridad ejecutable; esta especificación describe las responsabilidades y los límites de integración.

## Tareas (Today, Due, Future y estratégicas)

core/task-records.js administra cutTask y cutTaskDay mediante el repositorio común. Las tareas simples corresponden a una fecha; las permanentes usan hechos diarios; las estratégicas conservan identidad y fechas de participación. Las reservas due/future son la misma tarea en otra ubicación, no copias. dayTasks, save, toggle, retire, leaveToday, attach y reorder son las operaciones compartidas. Las recompensas se derivan de su ejecución y de los compromisos pertinentes. Un objetivo referenciado en Today no es una tarea independiente: su estado se escribe con dailyPlan. Las vistas Home y categoría consultan la misma fuente y reutilizan ui-task-row.

## Journal y mensajes

modules/journal/bullet-journal.js presenta la jornada y los resúmenes provenientes del motor: gemas, tareas, bloques y trackers, con cada elemento en su propio renglón. cutNote y cutReview registran notas y revisiones; core/note-links.js gestiona vínculos. modules/home/home-messages.js mantiene los mensajes locales de Inicio. Ninguna presentación debe replicar los hechos de otros módulos. La estructura de Journal vive en view-bullet-journal.html; objetivos y gemas comparten journal-category-line.

## Fichas, evolución, desarrollo y wins

modules/realms/category-repository.js abre IndexedDB itsmylife-cut03, versión 3, store records con clave key. Comparte las transacciones del dominio local. Las fichas, estadísticas, periodos de gemas y tareas estratégicas consultan por ID de categoría; no se crean copias por reino o ficha. character-evolution.js controla evolución y niveles; development-data.js y development-ui.js gestionan árboles, requisitos y wins. La configuración se hace desde Forge. La cabecera y las pestañas de la ficha viven en view-category-screen.html; sus paneles de resumen, acciones, tareas y evolución en view-category-six.html y view-development-ui.html. El árbol reutiliza su plantilla visual entre Overview y su administrador; las conexiones SVG se calculan a partir de los nodos y las ramas reales. No derivar recompensas por el color o posición visual de un gráfico. El tablero de gemas se alimenta de scoreEngine y dayGemRecords. Su HTML contiene la estructura de periodos, reinos, categorías, celdas y consulta de origen; la proyección y el manejo de fechas se mantienen en period-board.js.

## Challenges

modules/challenges/challenge-data.js, challenge-screen.js y challenge-exchange.js definen Discovery/Ignition, configuración, instancias, sugerencias y su intercambio. Pueden vincularse a un rol objetivo del día. La configuración, aceptación y completado son conceptos diferentes; una sugerencia no concede un premio por sí sola. El score deriva de los premios realmente acreditados. Al deshacer un desafío vinculado se restaura su objetivo a pendiente. Las tarjetas, detalle, cola de solicitudes, categorías y formularios viven en view-challenge-screen.html; las listas y acciones dependen del estado del motor. La prueba css-system.mjs incluye propuestas sintéticas Mystery e Ignition, revelado, completar/deshacer, cola y temporizador; no comunica con el buzón real de Donna.

## Huawei y Sleep

modules/health/health-data.js administra pasos, frecuencia cardíaca y estrés, con claves por tipo/día y campos validados. Fuente registrada Huawei Health, método manual; no se presupone una sincronización automática remota. La meta de pasos es una configuración independiente. Los valores ausentes no son ceros; el mínimo no puede superar al máximo. sleep-data.js gestiona importación, lecturas y agregados de sueño por día, con duración, metas y comprobación de campos. Huawei y Sleep muestran los datos almacenados con su unidad y procedencia, sin crear diagnósticos clínicos. Las pantallas consumen componentes de tabla, fecha y controles compartidos; las gráficas de Sleep y Huawei usan el mismo renderizador chart y sus plantillas completas. Las barras, rangos, metas y huecos de datos se calculan a partir de las lecturas reales.

## Donna

modules/donna/donna-data.js, donna.js, donna-feedback.js y donna-partitions.js contienen bandeja, intercambio y feedback local. Los mensajes tienen identidad estable y fecha; se validan y deduplican por ID. La partición de exportación contiene fragmentos y sus digests. No confundir la interfaz de intercambio con ejecución autónoma de servicios externos. Las solicitudes y registros de práctica no se mezclan con una definición de campaña. La bandeja, las contribuciones y las evaluaciones usan plantillas completas; el motor de intercambio permanece independiente. Verificar la serialización con donna-partitions.mjs.

## Display, herramientas y ayuda

modules/display/display-screen.js guarda preferencias locales de HUD/realm, mensajes, visibilidad y orden de Home. Ocultar un bloque mediante Display solo afecta su presentación, a diferencia de desactivar el bloque en Forge. Drawer y barra inferior comparten destinos; no duplicar rutas. modules/tools/extra-tools.js y tabular-export.js presentan herramientas y exportación de registros; Backlog, Gem Hunting y Golden Legacy usan view-extra-tools.html con plantillas completas; help-center.js y help-editorial.js proveen ayuda contextual. Display y Help usan plantillas completas en sus respectivos view-*.html y las cabeceras, iconos y filas del sistema de componentes.

## Respaldo y reinicio

modules/backup/local-backup.js: formato ultimate-gamify-local-backup; exportación v5, importación v4/v5 del mismo catálogo, límite 32 MiB. Valida campos, referencias, checksum y vista previa antes de escribir. Incluye records y preferencias autorizadas. Chrome y Android mantienen bases independientes. La interfaz se define en view-backup-screen.html mediante plantillas completas para la pantalla, el resumen de respaldo y la confirmación de reinicio; el motor local-backup.js permanece independiente.

Preparar reinicio permite ver qué se conservará y qué se eliminará. La confirmación explícita REINICIAR comprueba que los datos no cambiaron desde la vista previa y sustituye registros en una transacción. Conserva configuraciones, bloques/acciones y sus activaciones, recompensas configuradas, campañas y posiciones, definiciones de listas, metas, fichas, retos, árboles y preferencias. Las tareas permanentes, estratégicas y vinculadas conservan su definición sin ejecución. Las campañas quedan en borrador. Se retiran registros de actividad, jornadas y scores, premios, evidencias, entradas de listas, notas, mensajes y datos sanitarios/locales de Donna. No borra archivos de respaldo externos. No se debe ejecutar sobre datos reales en una prueba.

Verificación vigente: visual-release.mjs (datos sintéticos, respaldo/restauración, reinicio y campañas); css-system.mjs (rutas y componentes); donna-partitions.mjs (intercambio).
