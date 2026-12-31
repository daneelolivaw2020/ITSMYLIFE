# ITSMYLIFE — Autoría de campañas (Google Sheets → JSON v2)

## Concepto

Una campaña es un grafo de objetivos, no un calendario ni una colección de campañas por categoría. HEALTH es una sola campaña con tres ramas principales: Salud conocida y protegida, Diet y Fitness. El mapa sintetiza la raíz a partir de los datos de la campaña; no hay que crear una fila de nodo raíz ni conexiones artificiales hacia ella. La raíz muestra el porcentaje de nodos conquistados y abre la configuración. Los caminos agrupan nodos; su nombre sirve de etiqueta de la rama principal. Las conexiones reales expresan relaciones entre nodos, incluso de ramas distintas.

XMind es para idear la estructura visual. Sheets es la fuente editable del diseño. Chat transforma el contenido a JSON; ITSMYLIFE importa el JSON y gestiona la ejecución. No se guardan evidencias, estados, porcentajes, scores ni recompensas acreditadas en el archivo de diseño.

## Pestañas de Google Sheets

Usar los nombres de columnas del contrato para facilitar la conversión. Una fila por entidad; IDs estables como texto (por ejemplo `HEALTH-P01-N001`, `HEALTH-E001`). Los IDs no se regeneran al ordenar, cambiar título o editar. Las categorías siempre son texto con dos dígitos (`01`, `07`), no números. Separar categorías múltiples con coma. Una celda vacía significa que el campo es opcional y se omite del JSON. No escribir `[]`, `null`, diagramas ni JSON serializado en las celdas normales.

| Pestaña | Columnas recomendadas |
|---|---|
| CAMPAIGN | `id`, `name`, `start`, `end`, `primaryCategory` (una fila) |
| BRANCHES | `id`, `name`, `categories`, `goal` |
| NODES | `id`, `path`, `name`, `type`, `categories`, `description`, `purpose`, `condition`, `bigDream`, `axes`, `gls`, `completionKind`, `target`, `sourceType`, `sourceId`, `operator`, `value`, `windowDays`, `expression` |
| CONNECTIONS | `id`, `from`, `to`, `type`, `group`, `mode`, `levelId`, `criterion` |
| REWARDS | `id`, `nodeId`, `category`, `type`, `amount`, `levelId`, `description` |
| CHECKLIST (si se usa) | `id`, `nodeId`, `text`, `required`, `evidenceType`, `order` |
| BINDINGS (si se usa) | `id`, `nodeId`, `stepId`, `sourceType`, `sourceId`, `name`, `mode` |
| LEVELS (si se usa) | `id`, `nodeId`, `name`, `completionKind`, `target`, `sourceType`, `sourceId`, `operator`, `value`, `windowDays`, `expression`, `order` |
| STANDARDS (si se usa) | id, name, description |
| CARDS (más adelante) | `id`, `nodeId`, `stepId`, `text`, `minutes`, `effort`, `context`, `destination` |

Las pestañas opcionales se crean solo cuando aporten algo. No duplicar el catálogo de categorías en cada campaña; usar los IDs oficiales de ITSMYLIFE como validación de datos. Las columnas de completado avanzado se dejan vacías si no aplican.

## Conversión al JSON canónico

- `schema` es `itsmylife.campaign.v2`. La fila CAMPAIGN se convierte a `id`, `name`, `period: {start,end}`, `primaryCategory`.
- BRANCHES → `paths`. Cada rama tiene `id`, `name`; categorías y objetivo opcionales. No crear ramas anidadas.
- NODES → `nodes`. Cada nodo declara un `path` que existe en `paths`, un nombre concreto, tipo conceptual, categorías, instrucciones y `completion`. `type` puede ser `action`, `milestone`, `tracker`, `learning`, `awareness`, `skill`, etc. El tipo visual es independiente de cómo se completa.
- `completionKind` se convierte en `completion.kind`. Para `manual` y `checklist` no inventar metas numéricas. Para reglas automáticas escribir `target` y `source: {type,id}` o `expression` sin duplicarlos. Reglas admitidas: `manual`, `checklist`, `distinctDays`, `trackerValue`, `trackerRecord`, `eventCount`, `streak`, `composite`, `maintenance`. Ver el contrato técnico para las variantes avanzadas; no inventar expresiones ni fuentes.
- CHECKLIST, REWARDS, BINDINGS, LEVELS y CARDS se agrupan por `nodeId` y se insertan dentro de su nodo como `checklist`, `rewards`, `bindings`, `levels` y `cards`; no repetir el propietario `nodeId` dentro de esos objetos. Checklist requerido por defecto; `required: "optional"` o `"conditional"` son opciones. Los niveles usan `completion` y una meta numérica positiva.
- Cada premio tiene un ID y una categoría, con un único campo `points`, `gold` o `normal` (este último vale 1). En Sheets `type`/`amount` se transforman en ese campo. No sumar puntos y gemas en la misma fila de premio. Un premio de nivel se vincula con `levelId`.
- CONNECTIONS → `connections`, sin anidar dependencias dentro de los nodos. `prerequisite` bloquea; `facilitates`, `contains`, `related` no son prerequisitos. Una dependencia simple no necesita grupo. Para AND/OR utilizar el mismo `group` y `mode` en las conexiones que llegan al mismo nodo; todos los grupos deben cumplirse. Evitar ciclos de prerequisitos o pertenencia. Una conexión puede relacionar ramas distintas.
- IDs de fuentes externas: `action`, `tracker`, `task`, `objective`, `block`, `win`. `sourceId` tiene que ser el ID real de un elemento existente. Si todavía no existe, definir la necesidad en Sheets, mantener la regla pendiente o no exportar su automatización hasta identificar el ID. La importación no fabrica trackers o tareas.
- Se puede omitir `position` para el layout automático. Si se necesita una disposición inicial explícita, añadir x,y,width,height como columnas opcionales y convertirlas en `position`; no exportar las posiciones para un diseño normal. Las posiciones manuales del usuario se conservan.

## Ejemplo mínimo válido

```json
{
  "schema": "itsmylife.campaign.v2",
  "id": "health-2027",
  "name": "HEALTH",
  "period": {"start": "2027-01-01", "end": "2027-12-31"},
  "primaryCategory": "01",
  "paths": [
    {"id": "P01", "name": "Salud conocida y protegida"},
    {"id": "P02", "name": "Diet"},
    {"id": "P03", "name": "Fitness"}
  ],
  "nodes": [
    {"id": "N01", "path": "P01", "name": "Preparar expediente", "type": "action",
     "categories": ["01", "07"], "description": "Organizar los documentos del expediente.",
     "completion": {"kind": "checklist"},
     "checklist": [{"id": "S01", "text": "Crear índice"}, {"id": "S02", "text": "Verificar documentos"}],
     "rewards": [{"id": "R01", "category": "01", "points": 3}]},
    {"id": "N02", "path": "P01", "name": "Expediente listo", "type": "milestone",
     "categories": ["07"], "completion": {"kind": "manual"},
     "rewards": [{"id": "R02", "category": "07", "gold": 1}]}
  ],
  "connections": [{"id": "E01", "from": "N01", "to": "N02", "type": "prerequisite"}]
}
```

Antes de exportar, comprobar que los IDs son únicos en sus colecciones, referencias válidas, categorías oficiales, fechas coherentes, reglas y premios completos y ausencia de ciclos. No añadir campos desconocidos. Usar el [ejemplo HEALTH](examples/HEALTH-campana-prueba-v2.json) y el [contrato v2](CAMPAIGNS_V2.md) como referencias del motor actual. Los datos de ejecución se calculan en ITSMYLIFE; no se editan desde Sheets.

## Instrucciones obligatorias para Chat al generar el JSON

**Exportar fielmente el diseño completo, no resumirlo ni reconstruirlo a partir del nombre de cada nodo.** Leer todas las pestañas y las notas de XMind/Sheets que el usuario haya autorizado. Revisar individualmente cada nodo. No limitarse a nombre, categoría y tipo.

| Columna de NODES | Campo JSON exacto | Contenido |
|---|---|---|
| description | description | Qué hacer, instrucciones concretas |
| purpose | purpose | Para qué importa el nodo |
| condition | condition | Condición de conquista en lenguaje natural |
| bigDream | bigDream | Contribución a la visión de vida |
| axes | axes | Ejes de desarrollo relacionados |
| gls | gls | IDs o referencias textuales a Good Life Standards |

Los seis campos son cadenas de texto distintas, no arrays, objetos ni aliases como descriptionText, objective, big_dream o GLS. Conservar el contenido, los saltos de línea y las referencias reales. Ejes y GLS múltiples pueden separarse por coma o salto de línea. Si no existe el dato en el diseño, reportarlo como pendiente o excluir ese campo explícitamente; no inventarlo ni omitir información disponible. La condición descriptiva no sustituye a completion. STANDARDS se convierte en standards a nivel de campaña, con objetos id, name, description; gls del nodo conserva las referencias.

### Recompensas múltiples: no confundir categorías del nodo con categorías de recompensa

- categories contiene las categorías del nodo, en orden; no necesariamente coinciden con las categorías premiadas.
- Cada fila de REWARDS produce exactamente un objeto dentro de rewards del nodo propietario. Cada ID es único y estable en toda la campaña, incluso entre nodos.
- Para dos categorías y tres premios generar tres objetos: uno por categoría y tipo. No usar un array de categorías dentro de reward, omitir category ni trasladar premios a la categoría principal.
- points: número no negativo; gold: entero positivo; normal: exactamente 1. No combinar points y gold/normal en el mismo objeto. El formato compacto no lleva type ni amount. Los premios simbólicos/personales usan type y amount. Las penalizaciones de rutinas/objetivos no son premios soportados por campañas.
- La hoja puede contener type/amount, pero al exportar convertir a points, gold o normal. Ejemplo: categoría 07, tipo gold, cantidad 1 → {"id":"N01-R01","category":"07","gold":1}.
- Los IDs de categoría son cadenas de dos dígitos ("07"), no números (7). No regenerar IDs al exportar ni reciclar uno para dos premios distintos.

### Ejemplo canónico completo de un nodo

```json
{
  "id": "N01",
  "path": "P01",
  "name": "Expediente médico",
  "type": "action",
  "categories": ["01", "07"],
  "description": "Reunir, clasificar y verificar los documentos médicos.",
  "purpose": "Tener acceso rápido a la información de salud.",
  "condition": "Todos los documentos del checklist están recuperables.",
  "bigDream": "Mantener una salud conocida y protegida.",
  "axes": "Prevención, organización",
  "gls": "GLS-01, GLS-07",
  "completion": {"kind": "checklist"},
  "checklist": [
    {"id": "N01-S01", "text": "Reunir documentos"},
    {"id": "N01-S02", "text": "Verificar archivo"}
  ],
  "rewards": [
    {"id": "N01-R01", "category": "07", "gold": 1},
    {"id": "N01-R02", "category": "01", "points": 3},
    {"id": "N01-R03", "category": "07", "points": 2}
  ]
}
```

El nodo tiene dos categorías, pero su conquista produce 5 puntos (3 categoría 01, 2 categoría 07) y una gema dorada (07). Los GLS son ilustrativos; en una campaña real usar las referencias acordadas, no inventarlas.

### Auditoría previa a entregar el archivo

1. Comparar IDs y nombres de NODES con nodes. Verificar que cada celda no vacía de description, purpose, condition, bigDream, axes y gls llega al nodo con la clave exacta.
2. Conciliar cada fila de REWARDS con el objeto exportado por ID, nodo propietario, categoría, tipo y cantidad. Incluir los premios de nivel. Informar recuento total, suma de puntos y gemas por categoría tanto en Sheets como en JSON; deben coincidir exactamente.
3. Comparar checklist, conexiones, niveles, vínculos y tarjetas. Validar dependencias AND/OR, referencias existentes y ausencia de duplicados. Confirmar reglas manuales y automáticas.
4. Reportar campos ausentes por nodo y causas (no definidos, falta información o no aplican). No declarar completo si hay datos de origen omitidos. Si faltan columnas en la hoja, incorporarlas y completar con notas aprobadas en vez de descartar información.
5. Entregar un único JSON válido (UTF-8), sin Markdown, sin datos de ejecución ni claves extra a nivel raíz; no añadir SHA-256 inventado. Mostrar la auditoría de correspondencia por separado.

La app admite los seis campos y los muestra en el detalle del nodo; las recompensas se acreditan por su propia categoría, no por la categoría visual.
