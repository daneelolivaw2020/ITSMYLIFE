'use strict';
window.helpCenter=(()=>{
 const {n,dialog}=cutUI;
 const topics=[
  ['inicio','Inicio rápido, jornada y Display','La fecha de Inicio usa la jornada civil de Ciudad de México. Cambiarla consulta registros de ese día. Abre Display desde el menú lateral para mostrar, ocultar y arrastrar los bloques para ordenarlos. En la cabecera, el número discreto junto al balance estima el cierre con los registros actuales. Las flechas y el selector de fecha no trasladan tareas automáticamente.',['objetivos','bloques','puntos']],
  ['objetivos','Objectives','Hay seis espacios diarios. Toca el texto para editar. Cada pulsación de la casilla alterna pendiente → completado (premio) → fallido (retira el premio y aplica la penalización) → pendiente (retira la penalización). Los pendientes siguen evaluándose al cierre del día. Los objetivos enlazados en Today comparten ese mismo estado. Forge cambia recompensas generales. Una configuración guardada en la jornada es una excepción. Un objetivo vacío no suma Pending. Una casilla sin marcar se muestra como pendiente; la evaluación de cierre y la generación de Due siguen las reglas del día.\n'+dailyPlan.slots.slice(0,4).map(([,name,help])=>name+' · '+help).join('\n'),['tareas','forge']],
  ['bloques','Bloques, rutinas y Daily Actions','Marca una acción para guardar su cumplimiento. Apply y Deny resuelven el premio o penalización configurada del bloque. Undo corrige esa resolución sin desmarcar automáticamente sus acciones. Daily Actions agrupa acciones y no tiene premio propio de bloque.',['trackers','puntos']],
  ['trackers','Allies & Enemies','Toca el centro para registrar y usa el menos para corregir incrementos. Mantén pulsado el centro o toca el nombre para editar. Los tipos y reglas se configuran en Forge. Cero es un dato; Sin registro es ausencia. Los umbrales compatibles pueden combinar evaluación inmediata y al cierre. Pasos y sueño se consultan en Datos Huawei.',['forge','salud','puntos']],
  ['tareas','Today, Due, Future y Strategic To-Do','Today contiene tareas puntuales y referencias a objetivos. Due conserva compromisos no completados al cierre. Future guarda tareas voluntarias sin fecha. Restablecer requiere confirmar su editor. Strategic To-Do vive en la ficha y Add to Today comparte la misma tarea. Completar y deshacer recalcula un único hecho. Los separadores se pueden arrastrar; Done no mueve tareas automáticamente.',['objetivos','evolucion','wins']],
  ['puntos','Momentum, Resistance y Pending','Momentum suma puntos positivos. Resistance es la magnitud de las penalizaciones. Daily Score es Momentum menos Resistance y Pending se cierra a cero. Category Score suma Momentum histórico de la categoría y Total Score agrega las categorías. Corregir una fecha usa su configuración histórica y puede cambiar balances y gemas de esa jornada.',['gemas','forge']],
  ['gemas','Gemas, tablero y Gem Hunting','Una categoría puede tener como máximo una normal al día por umbral neto o regla directa. Las doradas admiten varias por día y pueden coexistir con la normal. El tablero muestra periodos de 14 días. Toca una gema para consultar su origen. Gem Hunting muestra oportunidades derivadas de reglas y registros vigentes.',['puntos','fichas','wins']],
  ['fichas','Reinos, fichas y Overview','Desde un reino abre el tablero y elige una categoría. Sus seis pestañas reúnen documento, acciones, tareas, progreso y notas. Overview enlaza a la ficha, próxima evolución, tareas, árbol e historial. Puedes ocultar o reordenar bloques con la configuración de Overview.',['tareas','evolucion','arbol']],
  ['evolucion','Character Evolution y plantilla universal','Forge edita la plantilla compartida y la siguiente evolución de cada categoría. Cada requisito activo debe cumplirse. Desde la última evolución usa el corte confirmado. Histórico consulta todos los hechos válidos. Confirmar guarda el resultado y su celebración; corregir un hecho no baja un nivel confirmado.',['arbol','wins','forge']],
  ['arbol','Development Tree','Empieza con la raíz del personaje. Crea ramas y nodos de tarea, Win o dirección futura. Un vínculo muestra el estado de su registro original. Las conexiones no bloquean tareas ni conceden premios. Quitar un nodo conserva la tarea o el Win.',['tareas','wins']],
  ['wins','Wins, Golden Legacy y celebraciones','Registra un Win manualmente o desde una tarea configurada. Puedes asociar varias tareas y guardar evidencia local. Un Win no da premio salvo configuración explícita. Golden Legacy sigue mostrando las doradas. Forge configura la celebración del siguiente ascenso y Settings controla el audio general.',['evolucion','arbol','respaldo']],
  ['forge','The Forge, reglas y editores','Forge configura cada mecanismo en su lugar: bloques, objetivos, trackers, gemas, evolución y sus gestores. Los premios pueden pertenecer a una categoría distinta de la clasificación de la actividad. El umbral de gema normal se configura por categoría. Guardar cambios no vuelve a premiar automáticamente una jornada cerrada.',['bloques','trackers','puntos']],
  ['listas','Lists y su gestor','En la cabecera de Listas, Eliminar completados y Vaciar lista piden confirmación con la cantidad. Vaciar conserva la configuración. El engranaje abre Administrar listas. Puedes crear listas y editar, ordenar o quitar entradas. Los checklists permiten marcar; los registros conservan la captura. El botón Copiar toma los textos en orden.',['backlog','respaldo']],
  ['backlog','Backlog','El botón + captura un asunto. Puedes editarlo, descartarlo o procesarlo como nota de categoría, tarea estratégica o entrada de una lista activa. La conversión retira el asunto cuando crea el destino. La tarea convertida trae sus premios vacíos. Si no hay asuntos pendientes, la vista queda vacía.',['listas','tareas','fichas']],
  ['journal','Bullet Journal y Revisión de ayer','Bullet Journal muestra el resumen y las entradas de una fecha. Revisión de ayer abre el mismo diario preseleccionando ayer en Ciudad de México, con acceso a la revisión de esa fecha. Daily Win registra o edita el mismo Win que Wins Manager. La captura rápida permite indicar texto y hora opcional; administra los vínculos, evidencias y premios en Wins Manager. Todavía no hay un flujo separado de planificación.',['inicio','wins','backlog']],
  ['salud','Food Log, Expenses y Datos Huawei','Food Log y Expenses abren pantallas completas desde el menú, conservan la fecha seleccionada y permiten consultar un día, copiarlo en TSV y exportar el histórico. Food Log registra también la casilla Trash Food y la incluye en las tablas y exportaciones. En el alta, Siguiente guarda y conserva la fecha para otra captura. Guardar termina. En Datos Huawei puedes registrar los pasos y el estrés de hoy directamente y ver la última noche disponible.\nRegistro diario abre en ayer y permite guardar pasos, frecuencia cardíaca o estrés juntos para la fecha elegida. Completa solo los campos disponibles.\nAbre Sleep Log desde Datos Huawei. Sincroniza el sueño desde la hoja configurada y después consúltalo sin conexión. En el histórico puedes elegir otra fecha, corregir valores y consultar estadísticas. Los registros Huawei son independientes del motor de premios.',['respaldo','solucion']],
  ['respaldo','Exportaciones, respaldo y restauración','Abre Respaldo local desde Settings. CSV y ZIP sirven para análisis. El respaldo JSON conserva registros, configuraciones, evidencias y preferencias compatibles. Valida una vista previa antes de restaurar. Restaurar reemplaza la base actual. El APK aporta fichas y recursos base, por lo que el JSON guarda ediciones y referencias a esos recursos.',['salud','listas','solucion']],
  ['solucion','Settings y solución de problemas','Settings guarda sonido y volumen, y permite abrir Respaldo local. Display se abre desde el menú lateral. Display y Overview controlan la presentación; las metas de pasos y sueño se editan en sus pantallas. Si Sync falla, revisa la conexión y el acceso lector a la hoja; el caché permanece. Si no ves un bloque, consulta Display. Un día sin medición no equivale a cero.',['inicio','salud','respaldo']]
 ];
 for(const topic of helpEditorial){
  const index=topics.findIndex(row=>row[0]===topic[0]);
  if(index===-1)topics.push(topic);else topics[index]=topic;
 }
 topics.push(['donna','Donna y el intercambio privado','**Read** guarda los mensajes que Dany ya publicó. **Write** envía el estado real actual y los recibos pendientes. Pide el análisis a Dany fuera de ITSMYLIFE.\n\nEn **Conexión de Donna** puedes guardar la credencial privada de Android, autorizar el envío y elegir el contenido opcional. La app activa envía cambios cada 15 minutos y al abrir o reanudar. Prioriza 07:59, 13:59, 16:59 y 21:59 de Ciudad de México si hay cambios.\n\nEl lector abre el mensaje no leído más reciente. Read abre el más reciente recibido si hay mensajes nuevos. Las flechas recorren del más antiguo al más reciente; usa el **Índice** para saltar. Puedes copiar o eliminar el mensaje. Cada aportación estructurada admite evaluación y comentario opcionales, con Save para conservarlos localmente. Pendiente, Enviada y Procesada indican etapas distintas; solo Procesada confirma un recibo de Donna. Las evaluaciones sobreviven al borrado del mensaje y quedan en los respaldos; la credencial queda en el teléfono.',['respaldo','inicio']]);
 topics.push(['challenges','Challenges, Discovery e Ignition','Discovery propone experiencias y permite aceptarlas como desafío independiente, objetivo de hoy o tarea opcional. Antes de reemplazar un objetivo, verás su contenido actual. Ignition ofrece una intervención immediata y registra el resultado sin penalizar. Puedes guardar propuestas y reformular sin perder la anterior. Evalúa cada alternativa con Me interesa, Modificar o Descartar y un motivo o comentario opcional. La evaluación no acepta, inicia ni completa una propuesta ni concede puntos.\n\nPide a Dany que procese tus solicitudes de Challenges. Usa Leer respuestas cuando Dany las publique. La espera se conserva al salir. The Forge permite editar modalidades y premios opcionales.',['donna','tareas','forge']]);
 const map=new Map(topics.map(row=>[row[0],row]));
 const groups=[
  ['Jornada y hábitos','CalendarDays',['inicio','objetivos','bloques','daily-actions','trackers','tareas','due-tasks','future-tasks','strategic-todo','journal']],
  ['Juego y personajes','Gem',['puntos','gemas','fichas','evolucion','arbol','wins','challenges']],
  ['Organización y configuración','SlidersHorizontal',['forge','listas','backlog','donna']],
  ['Salud y datos','HeartPulse',['salud','respaldo','solucion']]
 ];
 const topicGlyphs={
  inicio:'House',objetivos:'Target',bloques:'PanelsTopLeft',trackers:'Activity',tareas:'ListChecks',journal:'NotebookPen',
  puntos:'Gauge',gemas:'Gem',fichas:'BookOpen',evolucion:'TrendingUp',arbol:'GitBranch',wins:'Trophy',
  forge:'Anvil',listas:'List',backlog:'Inbox',donna:'MessageCircle','daily-actions':'Zap','due-tasks':'Clock','future-tasks':'CalendarPlus','strategic-todo':'ListChecks',salud:'HeartPulse',respaldo:'Archive',solucion:'Settings'
 };
 const groupFor=id=>groups.find(([, ,ids])=>ids.includes(id));
 const route=()=>location.hash.split('/')[2]||null,isRoute=()=>/^#\/ayuda(?:\/[a-z-]+)?$/.test(location.hash);
 let origin=null,history=[],query='';
 function open(){if(isRoute())return;origin=location.hash||'#/';history=[];query='';location.hash='/ayuda';}
 function back(){if(!isRoute())return false;location.hash=route()?history.pop()||'/ayuda':origin||'/';return true;}
 const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
 function content(host,id,go,searchText,remember){
  const {sectionTitle,navRow,search}=components,{clone,fragment,hook}=viewTemplates;
  host.replaceChildren();
  if(map.has(id)){
   const [,title,text,links]=map.get(id),[group]=groupFor(id),article=fragment('help-article');
   hook(article,'group').textContent=group;hook(article,'title').textContent=title;hook(article,'reading').append(markdownFragment(text));
   const nav=hook(article,'related');
   for(const link of links)nav.append(navRow(map.get(link)[1],topicGlyphs[link],()=>go(link)));
   hook(article,'related-heading').replaceWith(sectionTitle('Temas relacionados','Link'));host.append(article);return;
  }
  const index=fragment('help-index'),list=hook(index,'list'),count=hook(index,'count');
  const draw=value=>{
   remember(value);
   const words=normalize(value.trim()).split(/\s+/);list.replaceChildren();let matches=0;
   for(const [label,glyph,ids] of groups){
    const nav=clone('help-group');nav.setAttribute('aria-label',label);
    for(const id of ids){
     const [,name,text]=map.get(id);
     if(words.every(word=>normalize(name+' '+text+' '+label).includes(word))){nav.append(navRow(name,topicGlyphs[id],()=>go(id)));matches++;}
    }
    if(nav.childElementCount)list.append(sectionTitle(label,glyph),nav);
   }
   count.textContent=value.trim()?matches+' de '+topics.length+' temas':topics.length+' temas';
   if(!matches)list.append(clone('help-empty'));
  };
  const searchBox=search('Buscar en la ayuda',draw);searchBox.input.value=searchText;
  hook(index,'search').replaceWith(searchBox.wrap);host.append(index);draw(searchText);
 }
 function contextual(id){
  const form=dialog('Documentación',{glyph:'BookOpen',nested:true}),{clone,hook}=viewTemplates,trail=[];
  let localQuery='';
  const go=key=>{trail.push(key);draw();};
  let body=null;
  function draw(){
   const next=clone('help-contextual'),previous=components.action('Volver en la ayuda',()=>{trail.pop();draw();},'ArrowLeft');previous.disabled=trail.length<2;
   hook(next,'previous').replaceWith(previous);hook(next,'index').replaceWith(components.action('Índice',()=>go(null),'BookOpen'));
   if(body)body.replaceWith(next);else form.append(next);body=next;
   content(hook(body,'page'),trail.at(-1),go,localQuery,value=>{localQuery=value;});
  }
  go(id);
 }
 function topic(title,glyph){
  if(title==='Documentación')return null;
  if(/Donna/i.test(title))return 'donna';
  if(/Objective|Intention|Integrity|Will|Transformation|Task [12]/i.test(title))return 'objetivos';
  if(/Win|Celebration/i.test(title)||glyph==='Trophy')return 'wins';
  if(/Evolu/i.test(title)||glyph==='TrendingUp')return 'evolucion';
  if(/Tree|nodo|rama/i.test(title)||['GitBranch','GitFork'].includes(glyph))return 'arbol';
  if(/Huawei|Sleep Log|Food Log|Expenses|sueño|estrés|pasos|frecuencia/i.test(title))return 'salud';
  if(/Tracker|Allies|Enemies/.test(title)||glyph==='Activity')return 'trackers';
  if(/Backlog|asunto/i.test(title))return 'backlog';
  if(/regla|recompensa|Forge/i.test(title))return 'forge';
  if(/tarea|To-Do/i.test(title)||glyph==='ListChecks')return 'tareas';
  if(/rutina|bloque/i.test(title)||['Repeat','PanelsTopLeft'].includes(glyph))return 'bloques';
  return null;
 }
 function mount(host){
  const shell=viewTemplates.clone('help-page'),top=components.pageHeader('Documentación','BookOpen',back);
  const main=viewTemplates.hook(shell,'main');viewTemplates.hook(shell,'header').replaceWith(top);host.replaceChildren(shell);
  content(main,route(),id=>{history.push(location.hash);location.hash='/ayuda/'+id;},query,value=>{query=value;});
 }
 return {open,back,isRoute,mount,contextual,topic,topics};
})();
