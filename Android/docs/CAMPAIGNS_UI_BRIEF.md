# ITSMYLIFE — Briefing de diseño de campañas v2

## Encargo
Diseñar una experiencia móvil atractiva, clara y ágil para usar campañas durante el día. **El motor ya existe y funciona; no se necesita inventar otro sistema, modificar el modelo de datos ni reconstruir la aplicación.** Esta fase es de rediseño visual y experiencia de usuario. Proponer las pantallas antes de tocar el código. La campaña de prueba HEALTH permite observar el funcionamiento.

## Concepto y flujo
- XMind sirve para planear una campaña; Google Sheets, para definir sus elementos; JSON v2 transfiere el diseño a ITSMYLIFE. La app ejecuta y permite editar la campaña. No importa XMind o Sheets directamente.
- Una campaña contiene varios caminos. Un camino contiene nodos. Se admiten conexiones dentro del mismo camino y entre caminos; la red no está limitada a un árbol.
- Al abrir Campaigns, el usuario elige una campaña y entra directamente al mapa completo; el resumen es una vista secundaria accesible desde el mapa. Los detalles de nodos y mapas de caminos se abren desde ahí.
- En ambos modos se puede arrastrar un nodo directamente (su posición se guarda), arrastrar el fondo para desplazar el lienzo, buscar, filtrar y ampliar. El modo edición permite modificar la estructura, crear, editar, eliminar y conectar nodos; el modo consulta abre el detalle al tocar un nodo. La posición puede deshacerse también en consulta.
- La campaña puede estar en borrador, activa, pausada, concluida o archivada. El borrador permite probar sin acreditar premios. En activa se registra evidencia real y se acreditan rewards autorizados. No hay que reclamar manualmente cada premio.
- La importación se realiza mediante JSON v2, con resumen, altas/modificaciones, conflictos y confirmación de autorizaciones. No crea trackers, acciones, objetivos ni tareas ausentes.

## Qué contiene un nodo
- Identificador estable, nombre, camino, tipo (acción, milestone, tracker, learning, awareness, habilidad, mejora, etc.), una o varias categorías e instrucciones.
- Tipo conceptual y regla de completado son diferentes. Una acción o milestone puede cumplirse manualmente, por checklist, por días distintos, eventos, racha, registros de tracker, valor numérico o combinación de nodos.
- El checklist puede incluir pasos obligatorios, opcionales y condicionales (se marcan cuando aplican). La evidencia puede ser manual o venir de elementos reales de la app.
- Los niveles internos representan umbrales progresivos de un nodo. También pueden diseñarse niveles como nodos independientes. Mostrar niveles cuando existan, no siempre.
- Un milestone es un nodo que representa un logro. Puede completarse manualmente o mediante reglas.
- Las relaciones son prerequisite (bloquea), facilitates (facilita), contains (pertenencia) y related (informativa). Los requisitos dentro de un grupo pueden ser AND u OR; todos los grupos deben cumplirse.
- Progreso: cumplido/objetivo cuando la regla tiene magnitudes; la confirmación manual es binaria. Si faltan datos o vínculos, mostrar situación sin inventar un valor.
- Estados operativos: bloqueado por requisitos, disponible, en curso, conquistado y por validar (regla/vínculo pendiente). Completar un nodo habilita sus dependientes cuando cumplen los requisitos, no todos los relacionados.
- Un nodo puede vincularse a un elemento existente: tracker, tarea, acción, objetivo, rutina/bloque o win. Una referencia permite navegar; un vínculo de evidencia puede contribuir al completado. Abrir un vínculo no debe otorgar puntos por sí solo.

## Recompensas
- Un nodo o nivel puede otorgar varias recompensas y de categorías diferentes. Los tipos con efecto en el score son puntos, gema normal y gema dorada. Hay recompensas personales/simbólicas que no tienen valor de score.
- Mostrar el avatar real de cada categoría junto al icono de gema o la cantidad de puntos. Diferenciar claramente categoría del nodo y categoría del reward.
- Los rewards autorizados se acreditan automáticamente una sola vez al completar los requisitos de una campaña activa. Las gemas normales respetan una por categoría/día.
- Campaign Score deriva del registro real de recompensas, no de lo que promete el diseño. Presenta puntos, gemas normales explícitas atribuidas y gemas doradas, con desglose por categoría. No contar gemas indirectas por umbral diario.

## Tarjetas de oportunidad
- Son propuestas asociadas a un nodo: texto de oportunidad, minutos, esfuerzo, contexto y destino sugerido; elegibilidad/cooldown aún informativos.
- Se pueden elegir, reservar, descartar, vincular a Today To Do o a un objetivo disponible y confirmar realizadas.
- Una tarjeta realizada **no necesariamente completa el nodo**. La creación de una tarea/objetivo se hace mediante una confirmación explícita.

## Pantallas que necesitamos diseñar
1. **Mapa de campaña (pantalla principal):** grafo visual móvil con zoom/pan, conexiones distinguibles, nodos seleccionables, estado y progreso; permite filtrar por camino. Mantener legibles las relaciones entre caminos; las posiciones iniciales son automáticas y las manuales se guardan. En modo edición ofrecer herramientas compactas y separadas, no ocupar permanentemente media pantalla con botones.
2. **Resumen de campaña (vista secundaria):** nombre/estado, Campaign Score, avance global, lista de caminos con progreso, milestones y acceso a oportunidades. Permitir entrar rápidamente al camino o revisar próximos nodos.
3. **Detalle de nodo:** título, tipo/categoría, instrucciones, progreso, checklist y niveles si existen, vínculos, rewards y control de completado. Mostrar primero lo necesario para realizar el nodo y no confundir consulta con edición. Si está bloqueado o por validar, explicar qué falta.
4. **Accesorias, si se necesitan:** editor de nodo, editor de conexiones, importación, tarjetas de oportunidad y configuración de campaña. No inventar funcionalidades nuevas: proponerlas como pendientes separados.

## Estética y restricciones
- Resolución objetivo: **411 px CSS**, teléfono, no desktop ni adaptación multiresolución.
- Identidad ITSMYLIFE ya establecida: Titillium Web; panel claro #eaeff5; panel oscuro #232730 en barra de título; accent pink #FF005A; azul de acción; Momentum #168653 y Resistance #AA0041. Reutilizar iconos, avatares y Design System.
- Neumorfismo sutil: superficies elevadas (outset), campos/pistas/checks inset, radios y sombras centralizados. No crear paletas, tipografías ni tamaños de letra locales.
- La referencia de mapa punteado con nodos circulares, anillos, iconos y conexiones curvas es inspiración estética, no una plantilla literal. La interfaz actual es provisional: se puede replantear completamente el layout respetando el funcionamiento.
- Evitar texto decorativo, identificadores técnicos expuestos, grandes espacios desaprovechados, complejidad visual innecesaria y un mapa que solo se entienda con mucho zoom. Priorizar acciones útiles, contraste, distinción de estados que no dependa solo del color y controles táctiles.
- Diseño con datos ficticios: utilizar la campaña HEALTH de prueba v2 para mostrar nodos disponibles/completados/bloqueados, checklists, conexiones y distintas categorías de rewards. No se requiere acceder a datos personales reales.

### Primera adaptación del concepto visual

- El mapa real usa nodos circulares elevados, anillos calculados desde la proyección del motor, porcentaje, estado, avatares de categorías y conexiones curvas; no se simulan conquistas ni recompensas para producir el diseño.
- La barra de título presenta puntos, gemas normales y doradas con desglose al tocar. El mapa mantiene búsqueda, filtros de categoría/estado, caminos, zoom, desplazamiento, ayuda y todas las herramientas de edición y deshacer existentes. En consulta se muestran menos controles.
- La vista general incorpora avance total y por camino. El detalle reutiliza el anillo, muestra categorías reales y agrupa checklist, niveles, vínculos, rewards y conexiones navegables cuando existen. El registro de evidencia permanece intacto.
- El espaciado automático inicial se ajustó para los círculos; las posiciones manuales guardadas no se recalculan. El mapa sigue permitiendo alejar/acercar y editar libremente.
- Pruebas de interfaz con HEALTH sintética: capturas de vista general, mapa y detalle a 411 px en el entorno aislado. La estética continúa abierta a iteraciones.

### Iteración del mapa como pantalla principal

- El mapa ocupa el alto disponible. Cabecera y herramientas superiores compactas; la leyenda y el resumen se abren bajo demanda, y las acciones del nodo seleccionado aparecen en una barra contextual del editor. Los controles de encuadre, zoom y deshacer posición flotan sobre el lienzo.
- Las conquistas reales se distinguen mediante relleno verde, anillo completo, porcentaje y palomita. No se modifica el estado de los nodos para destacar el diseño.
- Los nodos tienen un área táctil acotada a su representación visible, con arrastre independiente sin cambiar coordenadas de otros nodos. Es posible moverlos tanto en consulta como en edición; la persistencia y el deshacer usan el estado de ejecución existente.

### Raíz común y ramas principales

- La raíz es una proyección de la campaña: nombre, avatar de categoría principal, porcentaje de nodos conquistados y acceso a configuración. No se persiste como una acción, no tiene premios ni cuenta para el avance.
- Los caminos se dibujan como ramas principales gruesas, etiquetadas con su nombre, que unen la raíz con sus nodos de entrada (nodos sin prerequisitos provenientes de esa misma rama). No se dibujan recuadros envolventes ni se inventan conexiones de ejecución para este fin.
- Los nodos de acción son circulares, los milestones tienen un aro circular doble y bandera, los bloqueados tienen candado y superficie gris, los conquistados tienen relleno verde y palomita. Los premios de gema normal y dorada se señalan con sus iconos reales. La categoría del nodo y las gemas prometidas son independientes.
- El formato para diseñar campañas reales y convertir Google Sheets a JSON está documentado en [CAMPAIGN_AUTHORING.md](CAMPAIGN_AUTHORING.md).

## Entregables sugeridos a Chat
Proponer varias alternativas visuales, elegir una dirección y preparar referencias de las tres vistas principales en 411 px. Documentar la disposición de elementos, estados y flujo de apertura de nodos. No modificar archivos ni introducir nuevas capacidades del motor mientras se está diseñando.

## Fuentes técnicas locales
- Android/docs/CAMPAIGNS_V2.md — contrato JSON, motor y pruebas.
- Android/docs/DESIGN_SYSTEM.md y CSS_STYLE_GUIDE.md — estilos globales.
- Android/web/modules/campaigns/view-campaign-screen.html, view-campaign-editor.html, campaign.css — plantillas y presentación actuales.
- campaign-model.js, campaign-data.js, campaign-screen.js y campaign-editor.js — lógica y controles existentes.
- Android/docs/examples/HEALTH-campana-prueba-v2.json — campaña ficticia validada, 12 nodos y 3 caminos; se importa desde Campaigns.

El diseñador necesita conocer estas reglas, pero no necesita reproducir la arquitectura ni editar JavaScript. El objetivo es una propuesta visual que el implementador pueda adaptar al funcionamiento real.

## Filtros y acreditación
- Tres selectores con el mismo componente compartido: camino, estado y categoría. La búsqueda respeta los filtros; todos se pueden combinar.
- El botón de score del encabezado abre el desglose por categoría con avatares, puntos y gemas efectivamente acreditadas. Está también en la vista Resumen.
- Borrador indica simulación; Activar autoriza los hechos reales. Las gemas de los nodos acreditadas se distinguen con borde verde.

## Gramática visual y posición de la raíz
- Círculos para todos los tipos. Acción: aro azul; checklist: aro violeta; milestone: aro ámbar. Todos sólidos y de 3px. Cada nodo conserva etiqueta de tipo e icono, incluso bloqueado. Los candados y avisos son distintivos separados; el progreso y el verde siguen representando conquista.
- Checklist es la representación de una acción con evaluación checklist, sin cambiar el tipo conceptual del JSON. Otros tipos conservan su propia etiqueta.
- La raíz puede arrastrarse en modo mover, con ratón o touch; las ramas se actualizan en vivo y se conectan por el lado adecuado. Tocar sin mover abre configuración. La posición es parte del estado local de la campaña y se puede deshacer.

## Refinamiento del mapa
- Medallones claros con bisel y sombras del sistema compartido; los aros de progreso, colores de tipo y distintivos separados mantienen su significado. Los porcentajes son insignias circulares, los avatares y gemas son satélites del nodo. El nodo seleccionado tiene un panel translúcido con borde de su estado.
- Las ramas principales tienen etiquetas alineadas con la tangente de la curva, con letras siempre legibles al mover la raíz. La cuadrícula de puntos, el panel flotante de filtros y los controles agrupados mantienen el área de mapa como foco.

## Interacción actual del mapa
- Barra superior compacta: Creación, Filtros, Encuadrar, Ayuda, Resumen y Tarjetas. Las dos primeras abren paneles flotantes y no quitan altura al mapa; Resumen es un popup. No existe modo de edición global.
- Tocar un nodo abre su detalle; mantenerlo pulsado (500 ms) abre el inspector; arrastrarlo modifica su posición. Tocar la raíz abre directamente la configuración de campaña. Mantener pulsada una conexión permite editar su leyenda, tipo, requisitos o eliminarla; una rama permite cambiar su nombre.
- Los bloqueados son grises y conservan candado; los conquistados tienen centro verde, icono blanco, bordes y texto de estado verdes. Se conserva el tipo visual, incluida la etiqueta Milestone.
- El detalle incluye descripción, información adicional desplegable, recompensas, tarjetas cuando existen, acceso a edición y un botón de completado reversible para reglas manuales. El checklist se modifica por paso.

## Ajuste de gramática visual
Todos los tipos tienen aro exterior sólido de 3px, sin versiones punteadas ni dobles. Los ocho colores viven en colors.css como roles de tipo; el verde de conquista y gris de bloqueo prevalecen sobre el tipo. La eliminación está también en el detalle/inspector y las campañas se pueden eliminar desde su lista o configuración.
