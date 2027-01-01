# Bloques, condiciones y acciones

El dominio de rutinas usa cutData y routineEngine (cut-routine.js); Forge configura y Home ejecuta. No hay un repositorio por pantalla. cutBlock contiene nombre, icono, color, condiciones y recurrencia; cutAction referencia al bloque, categoría, obligatoriedad y, opcionalmente, tracker. cutRule establece las recompensas y penalizaciones. Los hechos son cutBlockDay (resolución y condiciones) y cutActionDay (acciones básicas); la acción ligada a tracker usa el hecho cutTrackerDay o su proyección, no una segunda marca.

- Una acción puede quedar pendiente, completada o fallida. Las acciones y bloques respetan la recurrencia por día, días de semana o fecha definida. Las condiciones son marcas del bloque, distintas de completar una acción.
- Acciones vinculadas solo son válidas para trackers boolean o time. El segundo se evalúa con la regla de hora de sueño y el día pertinente; no se fabrica un booleano inmediato.
- Apply/Deny resuelve el bloque; se puede deshacer la resolución y volver a pendiente. Daily Actions (DA) se registra por acción.
- enabled:false en bloque o acción la desactiva sin eliminar su configuración, registros, condiciones, vínculos ni recompensas. La ausencia de enabled significa activa. Se excluye de la ejecución y progreso vigentes; reactivar restaura su participación. Las jornadas cerradas preservan su política histórica.
- El editor guarda los cambios conjuntamente y verifica conflictos concurrentes. No usar el estado de la marca como estado de activación ni borrar elementos para desactivarlos.

routineEngine.projectDay/forDay proyecta las rutinas en la fecha; scoreEngine.occurrence/blockView comparte el modelo de estado y cumplimiento. setValue y setResolution escriben por el motor y recalculan las consecuencias. Las vistas de categoría, campañas y journal leen hechos canónicos.

Fuentes: web/core/cut-routine.js, cut-data.js y cut-score.js; web/modules/forge/block-editor.js y cut-forge.js; web/modules/home/cut-home.js. Reglas y cierre: [SCORE_SYSTEM_CONTRACT.md](SCORE_SYSTEM_CONTRACT.md). Pruebas: css-system.mjs y visual-release.mjs.
