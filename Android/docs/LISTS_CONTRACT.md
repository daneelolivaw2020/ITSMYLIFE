# Listas locales

El motor `listEngine` utiliza exclusivamente IndexedDB `itsmylife-cut03`, store `records`, mediante las transacciones canónicas de categoryRepository. No copia ni lee contenidos de Tareas/Notas para crear entradas.

- `list:<id>` / kind `list`: name, description, icon Lucide local, color HEX, mode (`record` o `checklist`), order, active, createdAt, updatedAt y showDate booleano opcional (ausencia: ocultar fecha).
- `list-entry:<id>` / kind `listEntry`: listId, title, body opcional como cadena, order, active, createdAt, updatedAt; done booleano solo cuando corresponde o se conserva de un modo anterior.
- `list-meta:defaults-v1` y defaults-v2 / kind `listMeta`: marcadores de inicialización única por lote.
- `list-deleted:<id>` / kind `listTombstone`: id y deletedAt; marca actual de borrado para no resembrar listas eliminadas.

IDs estables, escrituras atómicas, estado actual sin auditoría, snapshots ni registros diarios adicionales. Las listas no son objetivos diarios y no dependen de la fecha seleccionada en Inicio. En las listas activas todas las entradas activas se pueden marcar y desmarcar, tanto en el modo legado record como checklist. El modo se conserva por compatibilidad, no condiciona el check. Eliminar completados funciona en ambos. Las marcas preexistentes se conservan. El archivo legado se conserva, pero no se ofrece Archivar en la interfaz nueva. Por nueva autorización, la papelera confirma nombre/count y borra atómicamente lista+entradas propias, con comprobación de cambios desde la confirmación. X borra una entrada y Deshacer restaura el mismo registro mientras exista la lista. Nunca borra tareas/notas canónicas.

Al visitar Listas o su administrador por primera vez, una transacción crea solo las cuatro listas vacías confirmadas: `observatory-shopping` Compras (checklist), `observatory-decisions` Decisiones, `observatory-biases` Prejuicios y `observatory-loose-ends` Cabos sueltos (registro). El marcador impide resembrar; IDs ya presentes se conservan. Las configuraciones e iconos son editables; no se precargan entradas, protocolos ni campos específicos de observatorio. No se infieren categorías.

El lote posterior defaults-v2 agrega, vacíos y en modo registro, `observatory-avoids`, ideas, likes, workflow, wants, proofs e insights con sus nombres aprobados. Si existen se conservan; si tienen listTombstone no se recrean. Incluso sin marcador del lote, la marca de borrado prevalece. No se incluye To-do como lista paralela: queda pendiente de consulta canónica de tareas.

Inicio → botón Listas lleva a `#/lists`; drawer → Administrar listas a `#/lists/manage`; una lista usa `#/lists/<id>`. El administrador y uso comparten IDs y motor. Atrás conserva origen dentro de la sesión; tras recarga directa sin origen conocido vuelve a Listas/Inicio. The Forge sigue primero en el drawer. Los textos se renderizan con textContent; no hay HTML, URLs embebidas o acceso remoto.

Respaldo operativo: version 5, importacion compatible con v4/v5 del mismo catalogo. Valida los cuatro kinds y referencias listEntry a list; no omite registros desconocidos. Ver [MODULES.md](MODULES.md). La comprobacion vigente utiliza css-system.mjs y un contexto sintetico independiente.
