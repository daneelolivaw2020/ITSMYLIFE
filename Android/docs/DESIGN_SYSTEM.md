# Sistema visual global

La norma vigente es [CSS_STYLE_GUIDE.md](CSS_STYLE_GUIDE.md): una escala tipográfica en rem, interlineado proporcional, paleta semántica, espaciados y componentes compartidos. La fuente única de tokens es `web/styles/system/design-system.css`.

## Composición e interacción

- Cabecera fija: regreso, icono y título, acciones y menú en el extremo.
- Secciones: título con icono, filas con destino claro, separadores finos y desplegables consistentes.
- Acciones: `components.action` para botones principales, secundarios, de consulta y de selección.
- Formularios: `cutUI.dialog`, `field`, `group`, `submit` y `components.collection`; mismo editor para crear y modificar.
- Controles compartidos: `components.js`, `components.css` y `ui-components.css`. Evitar estilos particulares duplicados.
- Lectura, métricas y gráficas: jerarquía legible, alineación, periodo, unidades y ausencia de datos.

Usar las referencias originales de `Design refs` y comprobar a 411 px. En el entorno de diseño se verifica `tests/css-system.mjs`; la regresión de campañas se conserva en `tests/campaign-editor.mjs`. Los archivos de verificación son temporales. No se guardan copias de cada entrega en el proyecto.
