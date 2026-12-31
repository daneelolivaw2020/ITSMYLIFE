# Campaigns v2 — contrato

## Modelo
- Único documento persistido: itsmylife.campaign.v2. No se admite v1 ni ZIP CSV. Los registros de campañas de prototipo v1 se descartan del almacenamiento de la app al detectar el formato antiguo, incluyendo únicamente su diseño, estado y premios. No se eliminan archivos de respaldo ni datos de otros módulos.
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

## Próxima iteración
- Reemplazar progresivamente la proyección transitoria en memoria por acceso directo al documento canónico cuando resulte útil. El editor específico admite condición numérica y grupos AND/OR independientes.
- Fortalecer la previsualización de conflictos de importación, pruebas de correcciones de evidencias y navegación de conexiones transversales. Los metadatos de elegibilidad/cooldown de tarjetas siguen siendo informativos.
- Pulir vista general, mapa y detalle en 411 px. No se ha compilado ni instalado APK, ni publicado GitHub.

## Reversibilidad y controles del mapa
- Los premios autorizados de campañas activas se retiran automáticamente cuando el nodo o nivel deja de cumplir requisitos, incluyendo dependientes y pasos condicionales. Se recalcula el score general en la jornada original. Si se reconquista, se usa el mismo identificador de premio y fecha de la nueva acreditación. No se duplican premios.
- La leyenda opcional de una conexión usa el campo existente criterion y no altera sus dependencias. Conectar desde la raíz a una entrada permite nombrar su rama; conectar a otro nodo permite crear una rama nueva sin inventar prerequisitos. Los caminos siguen agrupando nodos para filtrado y distribución.
- GLS (Good Life Standards) son referencias descriptivas, no reglas de completado. La exportación de estado separado incluye estado, evidencias, posiciones y registros de premios, con checksum; no se importa como diseño ni sustituye al respaldo completo de la app.

## Eliminación explícita y auditoría del JSON
La lista de campañas y la configuración de raíz permiten eliminar una campaña. El detalle/inspector y Creación → Borrar permiten eliminar un nodo. Ambas operaciones requieren confirmación, retiran registros de premios propios y recalculan el score de las jornadas afectadas; no borran tareas, trackers u otros elementos externos vinculados. Al borrar un nodo se eliminan sus conexiones, reglas, pasos y estado; los requisitos de los restantes se evalúan nuevamente. La previsualización de importación muestra cobertura de los seis campos descriptivos y totales previstos de premios por categoría. Véase CAMPAIGN_AUTHORING.md.
