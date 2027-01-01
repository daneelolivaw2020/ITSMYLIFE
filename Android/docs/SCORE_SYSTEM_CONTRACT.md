# Scores, reglas y gemas

## Fuente y cálculo

El motor operativo es scoreEngine (core/cut-score.js). Los registros viven en el repositorio IndexedDB común (categoryRepository.daily); cutData valida configuraciones y hechos. El catálogo contiene 27 categorías con ID estable 01–27 y cinco reinos. El día civil es YYYY-MM-DD en America/Mexico_City; no resolverlo a partir de medianoche UTC.

Las reglas son cutRule, con identificador estable, sourceType/sourceId, categoryId, condition, timing, operator, target, points, penalty, cap, normal/gold y active. Los validadores de cutData establecen las combinaciones admitidas: fuentes action, block, tracker y objective; condiciones checked, threshold, units, confirmed, none, bedtime; timing immediate, close, next, manual y split. split admite los umbrales correspondientes a un mínimo Ally o un máximo Enemy; block usa checked/manual y objective checked/immediate. No es un catálogo de borradores desconectado: las reglas activas se evalúan en el motor. Los editores de Forge cambian la configuración por la API canónica.

scoreEngine.calculate deriva orígenes de premios a partir de hechos, objetivos, reglas, tareas, challenges, wins, campaignAward y concesiones manuales. Momentum es el acumulado positivo; Resistance la penalización; neto diario = Momentum − Resistance; Pending no participa en el neto y es cero en jornada cerrada. Los orígenes llevan identidad determinista y categoría. No incrementar contadores de puntuación en una vista.

## Cierre y correcciones

scoreHistory registra cutClosedDay (resultado cerrado y tareas) y cutPolicy (configuración de vigencia) para que cambiar reglas de hoy no reinterprete automáticamente jornadas cerradas. Las mutaciones autorizadas se hacen mediante scoreEngine.mutate, changeConfiguration y reconcile; una corrección de hecho recalcula el resultado pertinente. Las ganancias de campañas se derivan de campaignAward no retirados; al revocar el premio debe recalcularse la fecha atribuida, sin duplicarlo al reconquistar. Véase el contrato de campañas.

## Gemas

Cada categoría tiene umbral de normal (cutCategory.threshold; valor por defecto 5). Al alcanzar el neto se genera una normal por categoría/día como máximo, incluso si varias reglas conceden gemas normales. Las doradas son concesiones explícitas, no se generan por múltiplos del umbral; se cuentan todas las distintas. scoreEngine.gemRecords/gemRows y dayGemRecords proporcionan la lectura común de gemas para tablero, historial e Inicio.

El HUD muestra el neto real de cada categoría y limita visualmente el relleno a 0–5; no modifica el cálculo. Las normales y doradas pueden coexistir; la normal activa el personaje y el fondo rosa. El tablero usa periodos de 14 días, totales derivados y categorías por reino. El formato visual corresponde al [sistema de diseño](DESIGN_SYSTEM.md).

## Verificación

Fuentes normativas ejecutables: core/cut-data.js, cut-score.js, score-history.js, day-gem-records.js, task-records.js; objectives/daily-plan.js y campaigns/campaign-data.js. Verificar ausencia frente a cero/false, límites de gemas, cierre y corrección, coherencia entre HUD y registros, y ausencia de duplicación al reconciliar. Pruebas: css-system.mjs y visual-release.mjs.
