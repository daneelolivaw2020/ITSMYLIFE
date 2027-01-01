# Objetivos, trackers y registros diarios

## Objetivos

Los seis lugares son Intention, Integrity, Will, Transformation, Task 1 y Task 2; identidades estables definidas en daily-plan.js. El registro canónico es dayRecord (clave day:YYYY-MM-DD), con objectives[role] y propiedades text, nextStep, completed, completedAt opcional y recompensas específicas opcionales. Los valores permitidos de completed son null, true, false. La configuración inicial de recompensas se obtiene de las reglas cutRule del rol; el editor diario puede sustituirla para esa jornada. Base y adicionales permiten distintas categorías.

Tanto Objectives como su referencia en Today's To-Do llaman a dailyPlan.write: pendiente → completado → fallido → pendiente. Completado acredita, fallido retira la recompensa y aplica penalización, pendiente retira la penalización explícita. Los pendientes se evalúan automáticamente al cerrar el día según la política vigente. Deshacer un Challenge devuelve el objetivo a pendiente. No se mantienen dos marcas independientes.

## Trackers

cutTracker define identidad, nombre, icono, categoría, naturaleza (positive/negative), modo, incremento y orden. Los modos se validan en cut-data.js: number, boolean, event, expense, food, time y description. cutTrackerDay contiene el hecho diario cuando corresponde; cutEvent contiene los registros individuales. La ausencia de dato no se interpreta como cero o false. Los modos y reglas determinan cómo se deriva la lectura, no las etiquetas visuales.

El editor de Forge y el de consulta de tracker usan la misma definición y transacciones. Los hechos existentes no deben reinterpretarse al cambiar tipo ni duplicarse al vincularlos a acciones. Los vínculos de rutinas a trackers boolean/time acceden a la misma fuente. Las vistas de historial y de categoría consultan el motor en lugar de crear registros paralelos.

## Expenses y Food Log

Las filas de Inicio muestran el total diario alineado a la derecha: importe MXN de Expenses, cantidad de registros Food Log (# reg). Cada log tiene registros por hora, descripción y campos propios; Expenses conserva importe y Necessary; Food Log admite trashFood booleano opcional, editable desde el formulario y la tabla e incluido en exportaciones tabulares. Ausencia previa de trashFood no equivale a false. No se calculan calorías sin datos nutricionales.

Crear/editar/eliminar registros a través de cutData.writeEvent/eraseEvent y sus controles del motor; si cambia Expenses se invalida la confirmación anterior cuando corresponde. La puntuación se deriva de los hechos y las reglas, no de modificar el total mostrado.

## Referencias

- web/modules/objectives/daily-plan.js, daily-plan-ui.js, view-daily-plan-ui.html
- web/core/cut-data.js, cut-score.js; web/modules/home/daily-modules.js y cut-home.js
- web/modules/trackers/ y tools/tabular-export.js
- [Reglas, scores y gemas](SCORE_SYSTEM_CONTRACT.md), [rutinas](ROUTINES_CONTRACT.md), [diseño](DESIGN_SYSTEM.md)

Verificar con css-system.mjs y visual-release.mjs, incluyendo los tres estados de un objetivo, sus referencias, los totales y la diferencia entre ausencia y valor explícito.
