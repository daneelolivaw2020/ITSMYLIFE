'use strict';

window.localBackup=(()=>{
 const FORMAT='ultimate-gamify-local-backup',LIMIT=32*1024*1024;
 const VERSION=5,IMPORT_VERSIONS=[4,VERSION];
 const compatibility='Exportación v'+VERSION+' · Importación '+IMPORT_VERSIONS.map(version=>'v'+version).join(' y ')+
   ' del mismo catálogo · Hasta '+LIMIT/(1024*1024)+' MiB.';
 const preferenceKeys=['cut-sound','itsmylife:display:v2','itsmylife:hidden-home-sections','itsmylife:home-order','development-overview'];
 const preferences=()=>Object.fromEntries(preferenceKeys.flatMap(key=>{const value=localStorage.getItem(key);return value===null?[]:[[key,value]];}));
 const stable=value=>Array.isArray(value)?'['+value.map(stable).join(',')+']':value&&typeof value==='object'?'{'+Object.keys(value).filter(key=>value[key]!==undefined).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}':JSON.stringify(value);
 const digest=async value=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(value))))].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
 const fail=message=>{throw new Error(message);};
 const object=value=>Boolean(value&&typeof value==='object'&&!Array.isArray(value));
 const string=value=>typeof value==='string';
 const id=value=>string(value)&&/^[a-zA-Z0-9_-]{1,200}$/.test(value);
 const category=value=>string(value)&&/^\d{2}$/.test(value)&&+value>=1&&+value<=27;
 const has=(o,key)=>Object.hasOwn(o,key);
 function fields(row,allowed,required){if(!object(row)||Object.keys(row).some(k=>!allowed.includes(k))||required.some(k=>!has(row,k)))fail('Estructura de registro no compatible');}
 function validateRecords(records){
   if(!Array.isArray(records))fail('Falta la colección de datos');const keys=new Set(),counts=new Map();
   for(const row of records){
     if(!object(row)||!string(row.key)||keys.has(row.key))fail('Clave inválida o duplicada');keys.add(row.key);
     counts.set(row.kind,(counts.get(row.kind)||0)+1);
     if(row.kind==='note'){
       fields(row,['key','id','kind','categoryId','title','body','noteType','url'],['key','id','kind','categoryId','title','body','noteType']);
       if(has(row,'url')&&!string(row.url))fail('URL de nota inválida');
       if(!id(row.id)||!category(row.categoryId)||row.key!==row.kind+':'+row.id||!string(row.title)||!row.title.trim()||!string(row.body))fail('Nota inválida');
       if(!['Nota','Idea','Observación','Enlace','Insight'].includes(row.noteType))fail('Tipo de nota inválido');
     }else if(row.kind==='section'){
       fields(row,['key','kind','categoryId','id','text'],['key','kind','categoryId','id','text']);
       if(!category(row.categoryId)||!string(row.text)||(!['identity','dream','desired','standards','transformations','introduction'].includes(row.id)&&!/^doc-[a-f0-9]{20}$/.test(row.id))||row.key!=='section:'+row.categoryId+':'+row.id)fail('Edición documental inválida');
     }else if(row.kind==='dayRecord'){
       dailyPlan.validateDay(row);
     }else if(cutData.allKinds.includes(row.kind)){
       cutData.validateRecord(row,records);
     }else if(row.kind==='categoryWin'){
       scoreEngine.validateRecord(row,records);
     }else if(row.kind==='cutEvolutionTemplate'){
       characterEvolution.validateTemplate(row);
     }else if(['developmentBranch','developmentNode'].includes(row.kind)){
       developmentData.validateGraphRow(row,records);
     }else if([...Object.values(healthData.kinds),'huaweiGoal'].includes(row.kind)){
       healthData.validate(row);
     }else if(['sleepNight','sleepMeta'].includes(row.kind)){
       sleepData.validate(row);
     }else if(row.kind==='localMessage'){
       homeMessages.validateRecord(row);
     }else if(row.kind==='donnaInbox'){
       donnaData.validateInbox(row);
     }else if(row.kind==='donnaFeedback'){
       donnaFeedback.validateRecord(row);
     }else if(['campaignDesign','campaignState','campaignAward'].includes(row.kind)){
       campaignData.validateRecord(row,records);
     }else if(challengeData.kinds.includes(row.kind)){
       challengeData.validate(row);
     }else if(['list','listEntry','listMeta','listTombstone'].includes(row.kind)){
       listEngine.validateRecord(row,records);
     }else fail('El respaldo contiene un tipo de registro no compatible; no se ha omitido');
   }
   for(let n=1;n<=27;n++)developmentData.checkGraph(developmentData.nodes(records,String(n).padStart(2,'0')));
   if(counts.get('cutMeta')!==1||counts.get('cutCategory')!==27)fail('Falta la configuración base de las 27 categorías');
   return Object.fromEntries([...counts].sort(([a],[b])=>a.localeCompare(b)));
 }
 async function validate(backup,catalogVersion){
   fields(backup,['format','version','createdAt','timeZone','catalogVersion','records','preferences','sha256'],['format','version','createdAt','timeZone','catalogVersion','records','sha256']);
   if(backup.format!==FORMAT||!IMPORT_VERSIONS.includes(backup.version)||backup.timeZone!=='America/Mexico_City'||backup.catalogVersion!==catalogVersion||!string(backup.createdAt)||!Number.isFinite(Date.parse(backup.createdAt)))fail('Se requiere un respaldo compatible ('+IMPORT_VERSIONS.map(version=>'v'+version).join(' o ')+') del mismo catálogo');
   const {sha256,...payload}=backup;if(!string(sha256)||sha256.toUpperCase()!==await digest(payload))fail('El respaldo no supera la comprobación SHA-256');validateRecords(backup.records);
   if(backup.version===5){
     if(!object(backup.preferences)||Object.entries(backup.preferences).some(([key,value])=>!preferenceKeys.includes(key)||!string(value)||value.length>12000))fail('Preferencias de respaldo inválidas');
     for(const value of Object.values(backup.preferences)){try{JSON.parse(value);}catch{fail('Preferencias de respaldo inválidas');}}
   }
   const records=healthMigration.transform(backup.records.map(categoryRepository.stripRetiredFields));
   return {counts:validateRecords(records),records};
 }
 async function create(catalogVersion){
   const records=await categoryRepository.daily.readAll(),counts=validateRecords(records);
   const payload={format:FORMAT,version:VERSION,createdAt:new Date().toISOString(),timeZone:'America/Mexico_City',catalogVersion,records,preferences:preferences()};
   const sha256=await digest(payload),text=JSON.stringify({...payload,sha256});
   if(new TextEncoder().encode(text).length>LIMIT)fail('El archivo supera el límite de transporte local de 32 MiB');
   return {text,counts,records:records.length,sha256};
 }
 async function preview(text,catalogVersion){if(!string(text)||new TextEncoder().encode(text).length>LIMIT)fail('Archivo no válido o superior a 32 MiB');let backup;try{backup=JSON.parse(text);}catch{fail('El archivo no es JSON válido');}const {counts,records}=await validate(backup,catalogVersion),current=await categoryRepository.daily.readAll();return {backup,records,counts,recordCount:records.length,expectedCurrentHash:await digest([current,preferences()]),catalogVersion};}
 async function restore(plan){
   const {records}=await validate(plan.backup,plan.catalogVersion);const current=await categoryRepository.daily.readAll();if(await digest([current,preferences()])!==plan.expectedCurrentHash)fail('Los datos locales cambiaron desde la vista previa. Vuelve a seleccionar el respaldo');const expected=stable(current);
   await categoryRepository.daily.change(rows=>{
     if(stable(rows)!==expected)fail('Otro cambio coincidió con la restauración; no se reemplazaron datos');
     const currentInbox=rows.find(r=>r.kind==='donnaInbox'),restoredInbox=records.find(r=>r.kind==='donnaInbox');
     let put=currentInbox||restoredInbox
       ? [...records.filter(r=>r.kind!=='donnaInbox'),donnaData.merge(currentInbox,restoredInbox)] : records;
     const currentFeedback=rows.find(r=>r.kind==='donnaFeedback'),restoredFeedback=records.find(r=>r.kind==='donnaFeedback');
     if(currentFeedback||restoredFeedback)put=[...put.filter(r=>r.kind!=='donnaFeedback'),donnaFeedback.merge(currentFeedback,restoredFeedback)];
     return {remove:rows.map(r=>r.key),put};
   });
   if(plan.backup.version===5)for(const key of preferenceKeys){
     if(has(plan.backup.preferences,key))localStorage.setItem(key,plan.backup.preferences[key]);
     else localStorage.removeItem(key);
   }
   await characterEvolution.ensure(scoreEngine.catalog());
   characterEvolution.applyAvatars(scoreEngine.catalog(),await categoryRepository.daily.readAll());
   await scoreEngine.reconcile();
   dailyEngine.notifyChanged('restored');return {restored:plan.recordCount};
 }
 // Keep definitions, not the evidence that earned progress. No old score policy is retained.
 const structuralKinds=new Set(['cutBlock','cutAction','cutTracker','cutRule','cutCategory','cutEvolution','cutEvolutionTemplate','developmentBranch','developmentNode','section','list','listMeta','listTombstone','challengeConfig','huaweiGoal']);
 function resetRecords(rows,day){
   validateRecords(rows);
   const campaigns=campaignData.designs(rows);
   const linkedTasks=new Set(rows.filter(r=>r.kind==='developmentNode'&&r.type==='task').map(r=>r.ref));
   for(const {design} of campaigns){
     for(const b of design.bindings)if(b.sourceType==='task')linkedTasks.add(b.sourceId);
     const encoded=JSON.stringify(design);
     for(const m of encoded.matchAll(/task:([a-zA-Z0-9_-]+)/g))linkedTasks.add(m[1]);
   }
   const put=[];
   for(const row of rows){
     if(structuralKinds.has(row.kind))put.push(structuredClone(row));
     else if(row.kind==='cutMeta'){
       const meta={...row,day,closureFrom:day,taskWorkflowFrom:day};
       delete meta.closedThrough;
       put.push(meta);
     }else if(row.kind==='sleepMeta'){
       put.push({...row,syncedAt:null,summary:null});
     }else if(row.kind==='cutTask'&&!row.deleted&&(row.scope!=='single'||linkedTasks.has(row.id)||linkedTasks.has(row.key))){
       const task={...row,done:false,moves:[],day:null};
       for(const key of ['completedAt','completedDay','completionRewards','reserveRewards','resolvedReserve','reserve','through','hiddenToday','objectiveOrigin','optionalChallenge','challengeId','commitments','days'])delete task[key];
       if(task.scope==='strategic')task.days=[];
       if(task.scope==='permanent')task.from=day;
       if(task.scope==='single')task.reserve={kind:'future'};
       put.push(task);
     }else if(row.kind==='campaignDesign'){
       put.push(structuredClone(row));
       const old=campaignData.state(rows,row.id),fresh=campaignData.blankState(row.id);
       for(const key of ['layout','rootPosition','approvedRules','approvedBindings','approvedRewards','share'])if(has(old,key))fresh[key]=structuredClone(old[key]);
       put.push(fresh);
     }
   }
   validateRecords(put);
   return put;
 }
 async function previewReset(){
   const rows=await categoryRepository.daily.readAll(),day=cutData.today(),put=resetRecords(rows,day);
   const keep=new Set(put.map(r=>r.key));
   const removed=rows.filter(r=>!keep.has(r.key)).length;
   const changed=rows.filter(r=>keep.has(r.key)&&stable(r)!==stable(put.find(p=>p.key===r.key))).length;
   return {day,expectedCurrentHash:await digest(rows),removed,changed,retained:put.length};
 }
 async function reset(plan){
   if(!plan||plan.day!==cutData.today())fail('Prepara de nuevo el reinicio.');
   const rows=await categoryRepository.daily.readAll();
   if(await digest(rows)!==plan.expectedCurrentHash)fail('Los datos cambiaron. Prepara de nuevo el reinicio.');
   const put=resetRecords(rows,plan.day),expected=stable(rows);
   await categoryRepository.daily.change(current=>{
     if(stable(current)!==expected)fail('Los datos cambiaron. No se borró nada.');
     return {remove:current.map(r=>r.key),put};
   });
   await characterEvolution.ensure(scoreEngine.catalog());
   characterEvolution.applyAvatars(scoreEngine.catalog(),await categoryRepository.daily.readAll());
   await scoreEngine.reconcile();
   dailyEngine.notifyChanged('restored');
   return {removed:plan.removed,retained:put.length};
 }
 return {create,preview,restore,previewReset,reset,limit:LIMIT,compatibility};
})();

window.localBackupFiles=(()=>{
 const pending=new Map();
 const native=()=>typeof window.LocalBackupFiles?.exportJson==='function';
 function request(method,...payload){return new Promise((resolve,reject)=>{const id=crypto.randomUUID();pending.set(id,{resolve,reject});try{LocalBackupFiles[method](id,...payload);}catch(e){pending.delete(id);reject(e);}});}
 async function save(text){if(native())return request('exportJson',text);const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='UltimateGamify-backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return 'Descarga iniciada';}
 async function pick(input){if(native())return request('importJson');return new Promise((resolve,reject)=>{input.value='';input.onchange=async()=>{const file=input.files?.[0];if(!file)return reject(new Error('Operación cancelada'));if(file.size>localBackup.limit)return reject(new Error('Archivo superior a 32 MiB'));try{resolve(await file.text());}catch{reject(new Error('No se pudo leer el archivo'));}};input.oncancel=()=>reject(new Error('Operación cancelada'));input.click();});}
 function complete(id,value,error){const task=pending.get(id);if(!task)return;pending.delete(id);if(error)task.reject(new Error(error));else task.resolve(value);}
 async function saveEvidence(file){
   if(native())return request('exportEvidence',file.name,file.data);
   const link=document.createElement('a');link.href=file.data;link.download=file.name;
   document.body.append(link);link.click();link.remove();return 'Descarga iniciada';
 }
 function pickEvidence(){return request('importEvidence').then(JSON.parse);}
 async function saveTables(files){
   if(native())return request('exportTables',JSON.stringify(files));
   for(const [name,text] of Object.entries(files)){
     const href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
     link.href=href;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
   }
 }
 async function pickCampaign(input){if(native())return request('importCampaign');return pick(input);}
 async function saveCampaign(text,name){if(native())return request('exportCampaignJson',text,name);const href=URL.createObjectURL(new Blob([text],{type:'application/json'})),link=document.createElement('a');link.href=href;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);}
 async function saveCampaignTables(files){if(native())return request('exportCampaignTables',JSON.stringify(files));return saveTables(files);}
 return {save,pick,complete,saveEvidence,pickEvidence,saveTables,pickCampaign,saveCampaign,isNative:native};
})();

