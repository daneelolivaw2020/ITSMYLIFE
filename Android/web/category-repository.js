'use strict';

// Local records shared by every module.
window.categoryRepository = (() => {
  let database;
  const category = id => { if (!/^\d{2}$/.test(id) || +id < 1 || +id > 27) throw new Error('Categoría inválida'); };
  function stripRetiredFields(row){
    const unused=row.kind==='cutMeta'?['trackers010','pornTrackerConfigured']:
      row.kind==='cutCategory'?['momentum','resistance']:row.kind==='cutBlock'&&row.id==='DA'?['purpose']:[];
    if(!unused.some(key=>Object.hasOwn(row,key)))return row;
    const copy={...row};
    for(const key of unused)delete copy[key];
    return copy;
  }
  function db() {
    if (!database) database = new Promise((resolve, reject) => {
      const request = indexedDB.open('itsmylife-cut03', 3);
      request.onupgradeneeded = () => {
        if(!request.result.objectStoreNames.contains('records'))request.result.createObjectStore('records',{keyPath:'key'});
        if(request.result.objectStoreNames.contains('upgradeBackup'))request.result.deleteObjectStore('upgradeBackup');
        const cursor=request.transaction.objectStore('records').openCursor();
        cursor.onsuccess=()=>{
          const entry=cursor.result;if(!entry)return;
          const row=stripRetiredFields(entry.value);
          if(row!==entry.value)entry.update(row);
          entry.continue();
        };
      };
      request.onsuccess = () => { request.result.onversionchange = () => {request.result.close();database=null;}; resolve(request.result); };
      request.onerror = () => {database=null;reject(new Error('Almacenamiento local no disponible'));};
      request.onblocked = () => {database=null;reject(new Error('Cierra otra pestaña de la app para abrir el repositorio local'));};
    });
    return database;
  }
  async function transact(mode, operation, update) {
    const database = await db();
    return new Promise((resolve,reject) => {
      const tx=database.transaction('records',mode),store=tx.objectStore('records');let result,problem;
      tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(problem||new Error('No se pudo guardar o leer el cambio local'));
      const request=operation(store);
      if(request)request.onsuccess=()=>{
        try{result=update?update(request.result,store):request.result;}
        catch(error){problem=error;tx.abort();}
      };
    });
  }
  async function list(kind, categoryId) {
    category(categoryId);
    const rows=await transact('readonly',s=>s.getAll());
    return rows.filter(r=>r.kind===kind&&r.categoryId===categoryId);
  }
  async function save(kind, categoryId, data) {
    category(categoryId);
    if(kind!=='note') throw new Error('Tipo inválido');
    const title=String(data.title||'').trim();if(!title)throw new Error('Escribe un título');
    const id=data.id||crypto.randomUUID(),key=kind+':'+id;
    return transact('readwrite',s=>s.get(key),(existing,store)=>{
      if(existing&&(existing.categoryId!==categoryId||existing.kind!==kind))throw new Error('Registro de otra categoría');
      const record={key,id,kind,categoryId,title,body:String(data.body||''),
        noteType:['Nota','Idea','Observación','Enlace','Insight'].includes(data.noteType)?data.noteType:'Nota'};
      if(Object.hasOwn(data,'url'))record.url=String(data.url);
      else if(existing&&Object.hasOwn(existing,'url'))record.url=existing.url;
      if(record.noteType==='Enlace'){
        if(Object.hasOwn(record,'url'))noteLinks.validate(record.url);
        else if(!(existing?.noteType==='Enlace'))throw new Error('Escribe la URL del enlace');
      }
      if(!existing||Object.keys(record).some(field=>record[field]!==existing[field]))store.put(record);
      return record;
    });
  }
  async function remove(kind,categoryId,id) {
    category(categoryId);
    if(kind!=='note')throw new Error('Tipo inválido');
    const key=kind+':'+id;
    return transact('readwrite',s=>s.get(key),(existing,store)=>{
      if(!existing)return;
      if(existing.kind!==kind||existing.categoryId!==categoryId)throw new Error('Registro de otra categoría');
      store.delete(key);
    });
  }
  async function saveSection(categoryId, sectionId, text, original) {
    category(categoryId);if(!['identity','dream','desired','standards','transformations','introduction'].includes(sectionId)&&!/^doc-[a-f0-9]{20}$/.test(sectionId))throw new Error('Sección inválida');
    const key='section:'+categoryId+':'+sectionId;
    if(text===original)await transact('readwrite',s=>s.delete(key));
    else await transact('readwrite',s=>s.put({key,kind:'section',categoryId,id:sectionId,text}));
  }
  // Daily modules share this database/store. Atomic read/modify/write prevents
  // lost increments from rapid taps or another view. No parallel collections.
  const scoringFacts=new Set(['dayRecord','cutActionDay','cutBlockDay','cutTrackerDay','cutEvent','cutTaskDay','cutManualGold','categoryWin','challenge','campaignAward']);
  function withInvalidatedResults(rows,changes){
    const put=changes.put||[],remove=changes.remove||[];
    if(remove.includes('cutMeta:catalog'))return put;
    const deleted=new Set(remove);
    const moved=new Set(put.filter(row=>row.kind==='challenge'&&!row.day).map(row=>row.key));
    const dates=new Set([...put,...(deleted.size||moved.size?rows.filter(row=>deleted.has(row.key)||moved.has(row.key)):[])].filter(row=>scoringFacts.has(row.kind)&&row.day).map(row=>row.day));
    if(!dates.size)return put;
    const revised=new Map(put.map(row=>[row.key,row]));
    const reconciled=new Set(changes.reconciledDates||[]);
    for(const day of dates){
      if(reconciled.has(day))continue;
      const key='closed:'+day,row=revised.get(key)||rows.find(r=>r.key===key);
      if(row)revised.set(key,{...row,needsResult:true});
    }
    return [...revised.values()];
  }
  async function changeDaily(mutator) {
    const database=await db();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('records','readwrite'),store=tx.objectStore('records');let result,problem;
      tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(problem||new Error('No se pudo guardar el registro diario'));
      const request=store.getAll();request.onsuccess=()=>{
        try {
          const rows=request.result,changes=mutator(rows);
          for(const key of changes.remove||[])store.delete(key);
          for(const row of withInvalidatedResults(rows,changes))store.put(row);
          result=changes.result;
        }
        catch(e){problem=e;tx.abort();}
      };
    });
  }
  return {list,save,remove,saveSection,stripRetiredFields,daily:{get:key=>transact('readonly',s=>s.get(key)),readAll:()=>transact('readonly',s=>s.getAll()),change:changeDaily}};
})();
