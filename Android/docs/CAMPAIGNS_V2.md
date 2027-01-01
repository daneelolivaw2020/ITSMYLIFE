# Campaigns v2 — contrato

## Modelo
- Formato de diseño canónico: itsmylife.campaign.v2. Los registros persistidos son campaignDesign (diseño), campaignState (ejecución y autorizaciones) y campaignAward (premios efectivos). No se admite v1 ni ZIP CSV. Los registros de campañas de prototipo v1 se descartan del almacenamiento de la app al detectar el formato antiguo, incluyendo únicamente su diseño, estado y premios. No se eliminan archivos de respaldo ni datos de otros módulos.
- Campos principales: id, name, period (start/end), primaryCategory, paths, nodes, connections. Listas vacías pueden omitirse. Cada nodo contiene completion, checklist, bindings, levels, rewards, cards y position opcionales. Se derivan participantes e hitos.
- El evaluador/editor utiliza una proyección calculada en memoria (campaign-model.js), no una segunda copia persistente. La evaluación indexa por ID y propietario del nodo, sin repetir búsquedas de pasos, reglas, vínculos y niveles. Se retiró el editor genérico de hojas y su definición de columnas.
- IDs permanentes únicos por colección en toda la campaña (incluidos pasos, niveles, rewards y tarjetas).
- Un milestone es un tipo de nodo. completion.kind puede ser manual, checklist, distinctDays, trackerValue, trackerRecord, eventCount, streak, composite, maintenance.
- Cada nivel también usa completion estructurado, con la misma nomenclatura de reglas que un nodo.
- Fuente: expression declarativa o source con type/id. Los contadores usan target; distinctDays admite operator y value para comparar un tracker numérico. Un tracker ausente no equivale a cero.
- Conexiones: id, from, to, type (prerequisite/facilitates/contains/related), group/mode opcionales (AND/OR), levelId opcional. Solo prerequisite bloquea; no se permiten ciclos de prerequisitos o pertenencia.
- Reward: id, category y un único points/gold/normal (normal:1). También admite type/amount para premios simbólicos/personales.
- Rewards autorizados se conceden automáticamente al cumplir requisitos de una campaña activa. La activación permite acreditar hoy hechos anteriores, no retrodatarlos. Identificador único campaña/reward. Campaign Score deriva de premios no retirados. Normales atribuidas: máximo una por categoría/día; no incluye gemas causadas indirectamente por el umbral diario.
- La importación nueva permite elegir Activar al importar (seleccionado por defecto); el mapa de un borrador también ofrece Activar, con confirmación de autorización. Un borrador solo simula y no acredita ni conserva las marcas simuladas.
- Importar no crea elementos externos. Autoriza reglas, vínculos existentes y rewards en bloque. Las actualizaciones por ID usan las mismas protecciones que el editor; si afectan la evidencia/conquista, se exige revisar el cambio desde el editor. Las aprobaciones afectadas se invalidan. Las posiciones manuales se conservan.
- Campaign Score se consulta en el encabezado y en Resumen. El desglose por categoría suma los registros campaignAward no retirados: puntos, normales (una por categoría/día) y doradas. Los premios pendientes no aumentan los totales.
- Posiciones iniciales por camino y profundidad de dependencias; las manuales tienen prioridad.
- La raíz del mapa es una proyección visual de la campaña (nombre, categoría principal y avance sobre los nodos), no un nodo de ejecución. Su posición manual opcional se guarda en el estado de campaña como rootPosition: {x,y}, no en el JSON de diseño. Se conserva en respaldos de estado y no afecta al progreso ni a las recompensas. Las ramas principales se derivan de paths y nodos de entrada; no añadas prerequisitos ficticios para dibujarlas. Consulta [la guía de autoría](CAMPAIGN_AUTHORING.md) para preparar Sheets y JSON.

## Implementación visual

- La estructura fija del mapa, raíz, nodos, filtros, lista, importación, resumen y Campaign Score está en `Android/web/modules/campaigns/view-campaign-screen.html`. El editor usa `view-campaign-editor.html`: sección desplegable, lista de fuentes, filas editables y encabezado del inspector.
- Los enlaces `data-hook` conectan valores y acciones. Las conexiones SVG, posiciones, listas repetidas y formularios que dependen del tipo de nodo se generan en JS a partir del mismo modelo. No modificar el motor para alterar presentación.
- Campañas no usa el cargador antiguo de elementos `data-view`/`data-place`. Conserva las superficies y tokens compartidos, con CSS propio para el grafo, estados visuales y controles de su mapa.
- Verificación: `node Android/tests/css-system.mjs` y las pruebas de campañas incluidas en `node Android/tests/visual-release.mjs`. Usar datos sintéticos en una sesión aislada.

## Ejemplo JSON
El ejemplo completo de prueba (12 nodos, 3 caminos, 14 conexiones) está en [examples/HEALTH-campana-prueba-v2.json](examples/HEALTH-campana-prueba-v2.json). Es sintético y no contiene registros personales ni datos de ejecución.
```json
{
  "schema": "itsmylife.campaign.v2",
  "id": "demo",
  "name": "Prueba sintética",
  "period": {"start": "2027-01-01", "end": "2027-07-15"},
  "primaryCategory": "01",
  "paths": [{"id": "p1", "name": "Camino de ejemplo"}],
  "nodes": [
    {"id": "n1", "path": "p1", "name": "Preparación", "type": "action",
     "categories": ["01"], "completion": {"kind": "manual"},
     "rewards": [{"id": "reward-n1", "category": "01", "points": 3}]},
    {"id": "n2", "path": "p1", "name": "Hito", "type": "milestone",
     "completion": {"kind": "checklist"},
     "checklist": [{"id": "step-n2-1", "text": "Verificar"}],
     "rewards": [{"id": "reward-n2", "category": "07", "gold": 1}]}
  ],
  "connections": [{"id": "edge-1", "from": "n1", "to": "n2", "type": "prerequisite"}]
}
```

## Verificación
- node Android/prepare.mjs
- node Android/tests/visual-release.mjs
- Prueba sintética de 10 nodos, 4 milestones, 33 puntos, 4 doradas, 2 premios normales de una categoría/día (contabilizados como una normal); reconciliación repetida sin duplicación.
- Tarjetas: editor específico, vínculo intencional a tarea y estado independiente de la conquista del nodo; protección de tarjetas vinculadas. Checklist condicional y categorías múltiples verificados.
- Regresión visual: editor, checklist, vínculos, niveles, rechazo de ciclos, tracker ausente/cero, zoom, arrastre, persistencia y exportación.
- Prueba adicional de OR entre caminos, tracker numérico que desbloquea un premio, reflejo en score general, reimportación idempotente, resumen/mapa/detalle y respaldo/restauración de datos sintéticos.
- Verificación Java con javac (SDK 36, release 17) sin empaquetar APK. Selector nativo de campañas solo JSON; la exportación ZIP de otros módulos se conserva.

## Reversibilidad y controles del mapa
- Los premios autorizados de campañas activas se retiran automáticamente cuando el nodo o nivel deja de cumplir requisitos, incluyendo dependientes y pasos condicionales. Se recalcula el score general en la jornada original. Si se reconquista, se usa el mismo identificador de premio y fecha de la nueva acreditación. No se duplican premios.
- La leyenda opcional de una conexión usa el campo existente criterion y no altera sus dependencias. Conectar desde la raíz a una entrada permite nombrar su rama; conectar a otro nodo permite crear una rama nueva sin inventar prerequisitos. Los caminos siguen agrupando nodos para filtrado y distribución.
- GLS (Good Life Standards) son referencias descriptivas, no reglas de completado. La exportación de estado separado incluye estado, evidencias, posiciones y registros de premios, con checksum; no se importa como diseño ni sustituye al respaldo completo de la app.

## Eliminación explícita y auditoría del JSON
La lista de campañas y la configuración de raíz permiten eliminar una campaña. El detalle/inspector y Creación → Borrar permiten eliminar un nodo. Ambas operaciones requieren confirmación, retiran registros de premios propios y recalculan el score de las jornadas afectadas; no borran tareas, trackers u otros elementos externos vinculados. Al borrar un nodo se eliminan sus conexiones, reglas, pasos y estado; los requisitos de los restantes se evalúan nuevamente. La previsualización de importación muestra cobertura de los seis campos descriptivos y totales previstos de premios por categoría. Véase CAMPAIGN_AUTHORING.md.

## Sistema visual del mapa
- Medallones claros con bisel y sombras del sistema compartido; los aros de progreso, colores de tipo y distintivos separados mantienen su significado. Los porcentajes son insignias circulares, los avatares y gemas son satélites del nodo. El nodo seleccionado tiene un panel translúcido con borde de su estado.
- Las ramas principales tienen etiquetas alineadas con la tangente de la curva, con letras siempre legibles al mover la raíz. La cuadrícula de puntos, el panel flotante de filtros y los controles agrupados mantienen el área de mapa como foco.

## Interacción actual del mapa
- Barra superior compacta: Creación, Filtros, Encuadrar, Ayuda, Resumen y Tarjetas. Las dos primeras abren paneles flotantes y no quitan altura al mapa; Resumen es un popup. No existe modo de edición global.
- Tocar un nodo abre su detalle; mantenerlo pulsado (500 ms) abre el inspector; arrastrarlo modifica su posición. Tocar la raíz abre directamente la configuración de campaña. Mantener pulsada una conexión permite editar su leyenda, tipo, requisitos o eliminarla; una rama permite cambiar su nombre.
- Los bloqueados son grises y conservan candado; los conquistados tienen centro verde, icono blanco, bordes y texto de estado verdes. Se conserva el tipo visual, incluida la etiqueta Milestone.
- El detalle incluye descripción, información adicional desplegable, recompensas, tarjetas cuando existen, acceso a edición y un botón de completado reversible para reglas manuales. El checklist se modifica por paso.

## Ajuste de gramática visual
Todos los tipos tienen aro exterior sólido de 3px, sin versiones punteadas ni dobles. Los ocho colores viven en colors.css como roles de tipo; el verde de conquista y gris de bloqueo prevalecen sobre el tipo. La eliminación está también en el detalle/inspector y las campañas se pueden eliminar desde su lista o configuración.


## Avance visible
La misma proporcion de nodos conquistados sobre el total, redondeada a porcentaje entero, se usa en la raiz, las filas de Inicio y el listado de campanas. Resumen y Campaign Score se calculan a partir de premios acreditados no retirados, con desglose por categoria.
