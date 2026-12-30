# ITSMYLIFE — Briefing de diseño de campañas v2

## Encargo
Diseñar una experiencia móvil atractiva, clara y ágil para usar campañas durante el día. **El motor ya existe y funciona; no se necesita inventar otro sistema, modificar el modelo de datos ni reconstruir la aplicación.** Esta fase es de rediseño visual y experiencia de usuario. Proponer las pantallas antes de tocar el código. La campaña de prueba HEALTH permite observar el funcionamiento.

## Concepto y flujo
- XMind sirve para planear una campaña; Google Sheets, para definir sus elementos; JSON v2 transfiere el diseño a ITSMYLIFE. La app ejecuta y permite editar la campaña. No importa XMind o Sheets directamente.
- Una campaña contiene varios caminos. Un camino contiene nodos. Se admiten conexiones dentro del mismo camino y entre caminos; la red no está limitada a un árbol.
- Al abrir Campaigns, el usuario elige una campaña. En consulta accede a su vista general, a los mapas de caminos y al detalle de nodos.
- El modo ejecución debe priorizar próximos pasos, progreso y recompensas. El modo edición contiene crear, editar, eliminar, conectar, buscar, filtrar, mover, hacer zoom y ajustar el mapa; no deben interferir durante el uso cotidiano.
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
1. **Vista general de campaña:** nombre/estado, Campaign Score, avance global, lista de caminos con progreso, milestones y acceso a oportunidades. Permitir entrar rápidamente al camino o revisar próximos nodos.
2. **Mapa de un camino:** grafo visual móvil con zoom/pan, conexiones distinguibles, nodos seleccionables, estado y progreso. Mantener legibles las relaciones entre caminos; las posiciones iniciales son automáticas y las manuales se guardan. En modo edición ofrecer herramientas compactas y separadas, no ocupar permanentemente media pantalla con botones.
3. **Detalle de nodo:** título, tipo/categoría, instrucciones, progreso, checklist y niveles si existen, vínculos, rewards y control de completado. Mostrar primero lo necesario para realizar el nodo y no confundir consulta con edición. Si está bloqueado o por validar, explicar qué falta.
4. **Accesorias, si se necesitan:** editor de nodo, editor de conexiones, importación, tarjetas de oportunidad y configuración de campaña. No inventar funcionalidades nuevas: proponerlas como pendientes separados.

## Estética y restricciones
- Resolución objetivo: **411 px CSS**, teléfono, no desktop ni adaptación multiresolución.
- Identidad ITSMYLIFE ya establecida: Titillium Web; panel claro #eaeff5; panel oscuro #232730 en barra de título; accent pink #FF005A; azul de acción; Momentum #168653 y Resistance #AA0041. Reutilizar iconos, avatares y Design System.
- Neumorfismo sutil: superficies elevadas (outset), campos/pistas/checks inset, radios y sombras centralizados. No crear paletas, tipografías ni tamaños de letra locales.
- La referencia de mapa punteado con nodos circulares, anillos, iconos y conexiones curvas es inspiración estética, no una plantilla literal. La interfaz actual es provisional: se puede replantear completamente el layout respetando el funcionamiento.
- Evitar texto decorativo, identificadores técnicos expuestos, grandes espacios desaprovechados, complejidad visual innecesaria y un mapa que solo se entienda con mucho zoom. Priorizar acciones útiles, contraste, distinción de estados que no dependa solo del color y controles táctiles.
- Diseño con datos ficticios: utilizar la campaña HEALTH de prueba v2 para mostrar nodos disponibles/completados/bloqueados, checklists, conexiones y distintas categorías de rewards. No se requiere acceder a datos personales reales.

## Entregables sugeridos a Chat
Proponer varias alternativas visuales, elegir una dirección y preparar referencias de las tres vistas principales en 411 px. Documentar la disposición de elementos, estados y flujo de apertura de nodos. No modificar archivos ni introducir nuevas capacidades del motor mientras se está diseñando.

## Fuentes técnicas locales
- Android/docs/CAMPAIGNS_V2.md — contrato JSON, motor y pruebas.
- Android/docs/DESIGN_SYSTEM.md y CSS_STYLE_GUIDE.md — estilos globales.
- Android/web/modules/campaigns/view-campaign-screen.html, view-campaign-editor.html, campaign.css — plantillas y presentación actuales.
- campaign-model.js, campaign-data.js, campaign-screen.js y campaign-editor.js — lógica y controles existentes.
- Android/docs/examples/HEALTH-campana-prueba-v2.json — campaña ficticia validada, 12 nodos y 3 caminos; se importa desde Campaigns.

El diseñador necesita conocer estas reglas, pero no necesita reproducir la arquitectura ni editar JavaScript. El objetivo es una propuesta visual que el implementador pueda adaptar al funcionamiento real.
