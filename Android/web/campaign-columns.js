'use strict';
window.campaignColumns={
  "Caminos": [
    "id",
    "name",
    "categories",
    "axes",
    "gls",
    "why",
    "goal",
    "sequence",
    "designStatus",
    "source"
  ],
  "Nodos": [
    "id",
    "pathId",
    "name",
    "type",
    "description",
    "condition",
    "gls",
    "engine",
    "unit",
    "target",
    "countMode",
    "maintenance",
    "suggestedGold",
    "designStatus",
    "donnaWork",
    "order"
  ],
  "Pasos": [
    "id",
    "nodeId",
    "order",
    "text",
    "evidenceType",
    "bindingId",
    "designStatus",
    "observation",
    "required"
  ],
  "Relaciones": [
    "id",
    "from",
    "to",
    "type",
    "criterion",
    "designStatus"
  ],
  "Vínculos": [
    "id",
    "nodeId",
    "stepId",
    "sourceType",
    "sourceId",
    "name",
    "criterion",
    "designStatus"
  ],
  "Estándares": [
    "id",
    "name",
    "description"
  ],
  "Canvas y motor": [
    "id",
    "name",
    "description",
    "decision"
  ],
  "Campaña": [
    "field",
    "value",
    "criterion"
  ],
  "Niveles": [
    "id",
    "nodeId",
    "order",
    "name",
    "engine",
    "source",
    "condition",
    "target",
    "unit",
    "window",
    "criterion",
    "designStatus"
  ],
  "Recompensas": [
    "id",
    "nodeId",
    "levelId",
    "type",
    "amount",
    "categoryId",
    "condition",
    "description",
    "designStatus"
  ],
  "Tarjetas": [
    "id",
    "nodeId",
    "stepId",
    "text",
    "minutes",
    "effort",
    "context",
    "destination",
    "eligibility",
    "cooldown",
    "designStatus"
  ],
  "Layout": [
    "nodeId",
    "pathId",
    "x",
    "y",
    "width",
    "height",
    "designStatus"
  ],
  "Reglas": [
    "nodeId",
    "engine",
    "expression",
    "unit",
    "target",
    "window",
    "deduplication",
    "interpretation",
    "designStatus"
  ]
};
window.campaignHeaders={
  "Pasos": [
    "x",
    "ID paso",
    "ID nodo",
    "Orden",
    "Instrucción concreta",
    "Tipo de evidencia",
    "ID vinculado",
    "Estado de paso",
    "Evidencia / observación",
    "Requerido para conquista"
  ],
  "Niveles": [
    "x",
    "ID nivel",
    "ID nodo",
    "Orden",
    "Nombre",
    "Motor",
    "Fuente lógica",
    "Condición",
    "Umbral",
    "Unidad",
    "Ventana / acumulación",
    "Criterio",
    "Estado"
  ],
  "Estándares": [
    "x",
    "ID",
    "Estándar",
    "Implicación para la campaña"
  ],
  "Canvas y motor": [
    "x",
    "ID",
    "Componente",
    "Comportamiento",
    "Decisión"
  ],
  "Recompensas": [
    "x",
    "ID recompensa",
    "ID nodo",
    "ID nivel",
    "Tipo",
    "Cantidad",
    "Categoría",
    "Condición",
    "Descripción",
    "Estado"
  ],
  "Campaña": [
    "x",
    "Campo",
    "Valor",
    "Criterio"
  ],
  "Vínculos": [
    "x",
    "ID vínculo",
    "ID nodo",
    "ID paso",
    "Tipo fuente",
    "ID fuente",
    "Nombre / ubicación",
    "Regla de contribución",
    "Estado"
  ],
  "Relaciones": [
    "x",
    "ID relación",
    "Origen",
    "Destino",
    "Tipo",
    "Regla",
    "Estado"
  ],
  "Nodos": [
    "x",
    "ID nodo",
    "ID camino",
    "Nombre",
    "Tipo",
    "Propósito",
    "Condición de conquista",
    "GLS",
    "Motor",
    "Unidad",
    "Meta numérica",
    "Modo de conteo",
    "Mantenimiento",
    "Gemas doradas*",
    "Estado de diseño",
    "Trabajo de Donna",
    "Orden visual"
  ],
  "Tarjetas": [
    "x",
    "ID tarjeta",
    "ID nodo",
    "ID paso",
    "Acción concreta",
    "Minutos aprox.",
    "Esfuerzo",
    "Contexto",
    "Destino propuesto",
    "Elegibilidad",
    "Reaparición",
    "Estado"
  ],
  "Reglas": [
    "x",
    "ID nodo",
    "Motor",
    "Expresión declarativa",
    "Unidad",
    "Meta inicial",
    "Ventana",
    "Datos y deduplicación",
    "Interpretación",
    "Estado"
  ],
  "Caminos": [
    "x",
    "ID",
    "Camino",
    "Categorías",
    "Ejes Health",
    "GLS",
    "Obstáculo / por qué",
    "Meta al 24 feb",
    "Secuencia preliminar",
    "Estado de diseño",
    "Fuente"
  ],
  "Layout": [
    "x",
    "ID nodo",
    "ID camino",
    "X",
    "Y",
    "Ancho",
    "Alto",
    "Estado"
  ]
};
