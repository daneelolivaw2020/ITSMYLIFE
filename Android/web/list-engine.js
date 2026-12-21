'use strict';

// Lists are one additional domain in the canonical records store, not copies of notes/tasks.
window.listEngine=(()=>{
 const store=categoryRepository.daily,marker='list-meta:defaults-v1';
 const id=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,200}$/.test(value);
 const text=value=>typeof value==='string',time=value=>text(value)&&Number.isFinite(Date.parse(value));
 const ordered=rows=>rows.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 const notify=()=>window.dispatchEvent(new Event('gamify-lists-changed'));
 function validateRecord(row,all){
   const common=['key','kind','id'],extra=row.kind==='list'?['name','description','icon','mode','order','active','createdAt','updatedAt','showDate']:row.kind==='listEntry'?['listId','title','body','order','active','createdAt','updatedAt','done']:row.kind==='listTombstone'?['deletedAt']:[];
   if(!row||!['list','listEntry','listMeta','listTombstone'].includes(row.kind)||Object.keys(row).some(k=>![...common,...extra].includes(k))||!id(row.id))throw new Error('Registro de lista inválido');
   if(row.kind==='listMeta'){if(!['defaults-v1','defaults-v2'].includes(row.id)||row.key!=='list-meta:'+row.id)throw new Error('Metadatos de listas inválidos');return;}
   if(row.kind==='listTombstone'){if(row.key!=='list-deleted:'+row.id||!time(row.deletedAt))throw new Error('Marca de lista eliminada inválida');return;}
   if(!Number.isFinite(row.order)||typeof row.active!=='boolean'||!time(row.createdAt)||!time(row.updatedAt))throw new Error('Estado u orden de lista inválido');
   if(row.kind==='list'){
     if(Object.hasOwn(row,'showDate')&&typeof row.showDate!=='boolean')throw new Error('Visibilidad de fecha inválida');
     if(row.key!=='list:'+row.id||!text(row.name)||!row.name.trim()||!text(row.description)||!Array.isArray(lucide[row.icon])||!['record','checklist'].includes(row.mode))throw new Error('Configuración de lista inválida');
   }else if(row.key!=='list-entry:'+row.id||!id(row.listId)||!all.some(r=>r.kind==='list'&&r.id===row.listId)||!text(row.title)||!row.title.trim()||!text(row.body)||Object.hasOwn(row,'done')&&typeof row.done!=='boolean')throw new Error('Entrada o referencia de lista inválida');
 }
 async function initialize(){
   await store.change(rows=>{
     const now=new Date().toISOString(),put=[],batches=[['defaults-v1',[['shopping','Compras','ShoppingCart','checklist'],['decisions','Decisiones','Signpost','record'],['biases','Prejuicios','ScanEye','record'],['loose-ends','Cabos sueltos','Unplug','record']]],['defaults-v2',[['avoids','Avoids','Shield','record','Todo lo que estoy evadiendo…'],['ideas','Ideas','Lightbulb','record'],['likes','Likes','Heart','record'],['workflow','Workflow','Workflow','record'],['wants','Wants','Sparkles','record'],['proofs','Proofs','BadgeCheck','record'],['insights','Insights','ScanEye','record']]]];
     for(const [version,defaults]of batches){if(rows.some(r=>r.key==='list-meta:'+version))continue;
       let order=Math.max(-1,...[...rows,...put].filter(r=>r.kind==='list').map(r=>r.order))+1;
       for(const [suffix,name,icon,mode,description='']of defaults){const identity='observatory-'+suffix;if(rows.some(r=>r.key==='list:'+identity||r.key==='list-deleted:'+identity))continue;put.push({key:'list:'+identity,id:identity,kind:'list',name,icon,mode,description,order:order++,active:true,showDate:false,createdAt:now,updatedAt:now});}
       put.push({key:'list-meta:'+version,kind:'listMeta',id:version});
     }for(const row of put)validateRecord(row,[...rows,...put]);return {put};});
 }
 async function lists(){return ordered((await store.readAll()).filter(r=>r.kind==='list'));}
 async function entries(listId){return ordered((await store.readAll()).filter(r=>r.kind==='listEntry'&&r.listId===listId));}
 async function saveList(data){
   const result=await store.change(rows=>{
     const existing=data.id?rows.find(r=>r.key==='list:'+data.id):null;if(data.id&&!existing)throw new Error('Lista no disponible');
     const listId=existing?.id||crypto.randomUUID(),now=new Date().toISOString();
     const row={key:'list:'+listId,id:listId,kind:'list',name:String(data.name||'').trim(),description:String(data.description||''),icon:data.icon,mode:data.mode,order:data.order??existing?.order??Math.max(-1,...rows.filter(r=>r.kind==='list').map(r=>r.order))+1,active:existing?.active??true,showDate:data.showDate??existing?.showDate??false,createdAt:existing?.createdAt||now,updatedAt:now};validateRecord(row,rows);return {put:[row],result:row};});notify();return result;
 }
 async function saveEntry(listId,data){
   const result=await store.change(rows=>{
     const list=rows.find(r=>r.kind==='list'&&r.id===listId);if(!list?.active)throw new Error('Lista archivada o no disponible');
     const existing=data.id?rows.find(r=>r.key==='list-entry:'+data.id):null;if(data.id&&(!existing||existing.listId!==listId))throw new Error('Entrada no disponible en esta lista');
     const entryId=existing?.id||crypto.randomUUID(),now=new Date().toISOString();
     const row={key:'list-entry:'+entryId,id:entryId,kind:'listEntry',listId,title:String(data.title||'').trim(),body:String(data.body||''),order:existing?.order??rows.filter(r=>r.kind==='listEntry'&&r.listId===listId).length,active:existing?.active??true,createdAt:existing?.createdAt||now,updatedAt:now};
     if(existing&&Object.hasOwn(existing,'done'))row.done=existing.done;else if(list.mode==='checklist')row.done=false;
     validateRecord(row,[...rows,row]);return {put:[row],result:row};});notify();return result;
 }
 async function archive(kind,entityId,active){if(!['list','listEntry'].includes(kind)||typeof active!=='boolean')throw new Error('Estado inválido');await store.change(rows=>{const row=rows.find(r=>r.kind===kind&&r.id===entityId);if(!row)throw new Error('Registro no disponible');const next={...row,active,updatedAt:new Date().toISOString()};validateRecord(next,rows);return {put:[next]};});notify();}
 async function toggle(entryId){await store.change(rows=>{const entry=rows.find(r=>r.kind==='listEntry'&&r.id===entryId),list=rows.find(r=>r.kind==='list'&&r.id===entry?.listId);if(!entry?.active||!list?.active||list.mode!=='checklist')throw new Error('Solo se marcan entradas activas de checklist');return {put:[{...entry,done:!entry.done,updatedAt:new Date().toISOString()}]};});notify();}
 async function move(listId,direction){if(![-1,1].includes(direction))throw new Error('Dirección inválida');await store.change(rows=>{const sorted=ordered(rows.filter(r=>r.kind==='list')),index=sorted.findIndex(r=>r.id===listId),other=index+direction;if(index<0||other<0||other>=sorted.length)return {};[sorted[index],sorted[other]]=[sorted[other],sorted[index]];return {put:sorted.map((row,order)=>({...row,order}))};});notify();}
 async function reorder(kind,identity,targetId,after=false){if(!['list','listEntry'].includes(kind))throw new Error('Tipo de orden inválido');await store.change(rows=>{const source=rows.find(r=>r.kind===kind&&r.id===identity),target=rows.find(r=>r.kind===kind&&r.id===targetId);if(!source||!target||kind==='listEntry'&&source.listId!==target.listId)throw new Error('Destino de orden inválido');if(identity===targetId)return {};const sorted=ordered(rows.filter(r=>r.kind===kind&&(kind!=='listEntry'||r.listId===source.listId))).filter(r=>r.id!==identity),index=sorted.findIndex(r=>r.id===targetId);sorted.splice(index+(after?1:0),0,source);return {put:sorted.map((row,order)=>({...row,order}))};});notify();}
 async function removeEntry(listId,identity){const record=await store.change(rows=>{const row=rows.find(r=>r.kind==='listEntry'&&r.id===identity&&r.listId===listId);if(!row)throw new Error('Entrada no disponible');return {remove:[row.key],result:row};});notify();return record;}
 async function undoEntry(record){await store.change(rows=>{if(!rows.some(r=>r.kind==='list'&&r.id===record.listId)||rows.some(r=>r.key===record.key))throw new Error('No se puede deshacer: la lista cambió o fue eliminada');validateRecord(record,rows);return {put:[record]};});notify();}
 function deletionPlan(rows,identity){const list=rows.find(r=>r.kind==='list'&&r.id===identity);if(!list)throw new Error('Lista no disponible');const entries=rows.filter(r=>r.kind==='listEntry'&&r.listId===identity).sort((a,b)=>a.key.localeCompare(b.key));return {id:identity,name:list.name,count:entries.length,signature:JSON.stringify([list,entries])};}
 async function previewDelete(identity){return deletionPlan(await store.readAll(),identity);}
 function clearPlan(rows,id,completed){
  const list=rows.find(r=>r.kind==='list'&&r.id===id);
  if(!list?.active||completed&&list.mode!=='checklist')throw Error('La operación no aplica a esta lista');
  const keys=rows.filter(r=>r.kind==='listEntry'&&r.listId===id&&(!completed||r.done===true)).map(r=>r.key).sort();
  return {id,completed,name:list.name,keys};
 }
 async function previewClear(id,completed){return clearPlan(await store.readAll(),id,completed);}
 async function clearEntries(expected){
  await store.change(rows=>{
   const plan=clearPlan(rows,expected.id,expected.completed);
   if(plan.name!==expected.name||JSON.stringify(plan.keys)!==JSON.stringify(expected.keys))throw Error('La lista cambió; vuelve a revisar la confirmación');
   return {remove:plan.keys};
  });
  notify();
 }
 async function deleteList(expected){await store.change(rows=>{const actual=deletionPlan(rows,expected.id);if(actual.signature!==expected.signature)throw new Error('La lista cambió; vuelve a revisar la confirmación');return {remove:rows.filter(r=>r.kind==='list'&&r.id===expected.id||r.kind==='listEntry'&&r.listId===expected.id).map(r=>r.key),put:[{key:'list-deleted:'+expected.id,kind:'listTombstone',id:expected.id,deletedAt:new Date().toISOString()}]};});notify();}
 return {initialize,lists,entries,saveList,saveEntry,archive,toggle,move,reorder,removeEntry,undoEntry,previewDelete,deleteList,previewClear,clearEntries,validateRecord};
})();
