# Contratos vigentes de ITSMYLIFE

Este índice sustituye la documentación por cortes y entregas. Cada tema tiene una fuente normativa, cotejada con el código local. Los nombres históricos de determinados archivos se mantienen exclusivamente como enlaces de compatibilidad. Los ejemplos son sintéticos; los respaldos y especificaciones personales no forman parte de esta documentación.

| Módulo o área | Especificación vigente | Código de referencia |
| --- | --- | --- |
| Interfaz, componentes, CSS, HUD | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | design-system/, components/ |
| Objetivos, trackers y registros | [DAILY_MODULES_CONTRACT.md](DAILY_MODULES_CONTRACT.md) | daily-plan.js, cut-data.js, daily-modules.js |
| Bloques, condiciones, acciones | [ROUTINES_CONTRACT.md](ROUTINES_CONTRACT.md) | cut-routine.js, cut-home.js, block-editor.js |
| Scores, reglas y gemas | [SCORE_SYSTEM_CONTRACT.md](SCORE_SYSTEM_CONTRACT.md) | cut-score.js, score-history.js, day-gem-records.js |
| Campañas y mapa | [CAMPAIGNS_V2.md](CAMPAIGNS_V2.md) | campaigns/ |
| Autoría Sheets/JSON de campañas | [CAMPAIGN_AUTHORING.md](CAMPAIGN_AUTHORING.md) | campaign-model.js, examples/ |
| Listas | [LISTS_CONTRACT.md](LISTS_CONTRACT.md) | list-engine.js, list-screen.js |
| Configuración Forge | [FORGE_STRUCTURE.md](FORGE_STRUCTURE.md) | forge-screen.js, cut-forge.js |
| Tareas, journal, health, Donna, preferencias, fichas, respaldo y demás herramientas | [MODULES.md](MODULES.md) | modules/ |
| Iconos | [LUCIDE.md](LUCIDE.md) | assets/ |
| Operación local y verificación | PROJECT_STATUS.md (solo local), [README de Android](../README.md) | dev/, tests/ |

Ante un cambio funcional, actualizar su contrato vigente y sus pruebas en la misma iteración. No añadir otra sección de 'corte posterior' que contradiga el texto anterior. Para cambios de diseño actualizar únicamente la especificación visual y los tokens o componentes afectados.

La documentación no sustituye a los validadores de importación ni a las pruebas. No interpretar datos históricos, versiones del APK ni estados de ejecución a partir de estos contratos.
