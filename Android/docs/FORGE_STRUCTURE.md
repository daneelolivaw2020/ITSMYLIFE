# The Forge

Forge es el acceso único de configuración; forgeRegistry (modules/forge/forge-screen.js) contiene los once destinos activos. No posee una base de datos independiente.

| Destino | Responsabilidad |
| --- | --- |
| Blocks | Bloques, condiciones, acciones, activación y reglas de recompensa |
| Objectives | Recompensas iniciales de los seis lugares diarios |
| Campaigns | Diseño, conexiones, reglas de conquista, recompensas y tarjetas |
| Challenges | Modalidades, instrucciones, premios y sugerencias Donna |
| Trackers | Tipos, categorías, incrementos y reglas de registro |
| Character Evolution Manager | Siguiente evolución por categoría |
| Universal Evolution Template | Requisitos base compartidos |
| Development Tree Manager | Ramas, nodos y conexiones de desarrollo |
| Wins Manager | Conquistas y evidencias |
| Celebrations | Presentación de la siguiente evolución |
| Gems | Umbrales normales por categoría |

Los editores usan las configuraciones canónicas de cada módulo, no copias. Las rutas son #/forge/<id>, salvo Challenges que usa #/challenges/forge. Campaigns abre su administrador mediante campaignScreen. El regreso de Forge restaura la vista de origen durante la sesión. Si se entra directamente, Inicio es el regreso predeterminado. Los cambios de configuración se validan y escriben mediante sus motores respectivos.

Estética: cabecera oscura y filas de navegación claras elevadas con icono plano, según [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Los formularios usan los componentes comunes. Prueba vigente: css-system.mjs recorre los once destinos y sus editores principales a 411 px.

Los editores de Forge emplean plantillas HTML completas; las cabeceras se crean con components.pageHeader, las filas administrativas con ui-manager-row y las operaciones reversibles con ui-undo-message. El JavaScript conecta los datos y eventos; no reconstruye estas estructuras fijas.
