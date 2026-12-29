'use strict';
window.taskRecords=(()=>{
  const {store,find,key,today,validDay,require}=cutData;
  async function seed(){
    if((await store.get('cutMeta:catalog'))?.strategic013===1)return;
    const response=await fetch('data/strategic-013.json');
    if(!response.ok)throw Error('No se encontró el catálogo estratégico');
    const entries=await response.json();
    if(!Array.isArray(entries)||new Set(entries.map(row=>row.id)).size!==entries.length)throw Error('Catálogo estratégico incompleto');
    const match=(id,name)=>id+':'+name.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-MX');
    await store.change(rows=>{
      const meta=find(rows,'cutMeta','catalog');
      if(meta.strategic013===1)return {};
      const strategic=rows.filter(r=>r.kind==='cutTask'&&r.scope==='strategic');
      const ids=new Set(strategic.map(r=>r.id));
      const texts=new Set(strategic.flatMap(r=>[match(r.categoryId,r.name),match(r.categoryId,[r.name,r.description].filter(Boolean).join(' '))]));
      const put=[{...meta,strategic013:1,taskWorkflowFrom:today()}];
      for(const {id,categoryId,name,order} of entries){
        if(ids.has(id)||texts.has(match(categoryId,name)))continue;
        const row={kind:'cutTask',key:key('cutTask',id),id,scope:'strategic',categoryId,name,order,
          description:'',day:null,done:false,moves:[],rewards:[{id:id+'-reward',categoryId,points:5,penalty:0,normal:false,gold:1}]};
        cutData.validateRecord(row,rows);put.push(row);
      }
      return {put};
    });
  }
  function dayTasks(rows,day){return scoreEngine.taskRows(scoreHistory.forDay(rows,day),day);}
  function withHistory(rows,day,task){
    const closed=rows.find(r=>r.key==='closed:'+day);
    if(!closed)return [];
    const others=closed.tasks.filter(t=>t.id!==task.id);
    return [{...closed,needsResult:true,tasks:[...others,task]}];
  }
  function save(day,data){
    return store.change(rows=>{
      const id=data.id||crypto.randomUUID(),old=find(rows,'cutTask',id),scope=old?.scope||data.scope||'single';
      require(scope!=='permanent','Las tareas permanentes solo conservan sus registros históricos');
      const row={...old,...data,kind:'cutTask',scope,id,key:key('cutTask',id),day:scope==='single'?(data.reserve?.kind==='future'?null:day):null,
        done:old?.done??false,moves:old?.moves??[],rewards:data.rewards??old?.rewards??[],
        order:old?.order??data.order??(Math.max(0,...rows.filter(r=>r.kind==='cutTask').map(r=>r.order))+1)};
      delete row.treeVisible;
      cutData.validateRecord(row,rows);
      const tree=developmentData.taskFields(rows,row,data);
      return {put:[row,...(tree.put||[]),...(scope==='single'&&!row.reserve?withHistory(rows,day,row):[])],remove:tree.remove,result:row};
    });
  }
  async function resolveReserved(id,day){
    return scoreEngine.mutate(day,()=>store.change(rows=>{
      const task=find(rows,'cutTask',id);
      require(task?.reserve&&!task.deleted&&!task.done,'Tarea no disponible');
      const rewards=task.reserveRewards||task.rewards;
      const changed={...task,resolvedReserve:{reserve:task.reserve,rewards:task.rewards,reserveRewards:task.reserveRewards,day:task.day},reserve:null,reserveRewards:null,done:true,completedAt:new Date().toISOString(),
        completedDay:day,completionRewards:rewards,
        ...(task.scope==='strategic'?{}:{day,rewards})};
      return {put:[changed,...developmentData.taskWinUpdates(rows,changed,true),...withHistory(rows,day,changed)],result:changed};
    }));
  }
  async function toggle(id,day,value,confirmed=false){
    if(!value&&!confirmed&&window.developmentUI&&developmentData.needsWinCheck(await store.readAll(),id)){
      return developmentUI.confirmTaskUndo(()=>toggle(id,day,false,true));
    }
    const changed=await toggleRecord(id,day,value);
    if(value&&changed?.scope==='strategic'&&changed.winOnComplete)await window.developmentUI?.offerWin(changed);
    return changed;
  }
  async function toggleRecord(id,day,value){
    const current=await store.get(key('cutTask',id));
    if(value&&current?.reserve)return resolveReserved(id,day);
    if(current?.scope==='strategic'&&current.completedDay)day=current.completedDay;
    return scoreEngine.mutate(day,()=>store.change(rows=>{
      const live=find(rows,'cutTask',id),historical=dayTasks(rows,day).find(r=>r.id===id),task=historical||live;
      require(task&&typeof value==='boolean','Tarea no disponible');
      const at=new Date().toISOString();
      if(!value&&live?.resolvedReserve&&live.completedDay===day){
        const {resolvedReserve,...remaining}=live;
        const restored={...remaining,...resolvedReserve,done:false,completedAt:null,completedDay:null,completionRewards:null};
        const snapshot=resolvedReserve.reserve.day===day?{...restored,reserve:null}:restored;
        return {put:[restored,...developmentData.taskWinUpdates(rows,restored,false),...withHistory(rows,day,snapshot)],result:restored};
      }
      if(task.scope==='permanent'){
        const previous=rows.find(r=>r.key===key('cutTaskDay',id,day));
        require(historical&&previous,'No hay un registro histórico para esa tarea');
        if(previous.done===value)return {};
        const row={kind:'cutTaskDay',id,key:key('cutTaskDay',id,day),day,done:value,at};
        return {put:[row]};
      }
      if(task.scope==='strategic'){
        require(live&&!live.deleted,'Tarea estratégica no disponible');
        if(live.done===value)return {};
        const completedDay=live.completedDay||day;
        const rewards=task.commitments?.[day]||task.rewards;
        const result={...live,done:value,completedDay:value?completedDay:null,completedAt:value?live.completedAt||at:null,
          completionRewards:value?rewards:null,reserve:value?null:live.reserve};
        if(!value)delete result.hiddenToday;
        const closed=rows.find(r=>r.key==='closed:'+day),snapshot=closed?.tasks.find(t=>t.id===id)??result;
        const references=withHistory(rows,day,{...snapshot,done:value,completedDay:result.completedDay,completedAt:result.completedAt,completionRewards:result.completionRewards,reserve:null});
        return {put:[result,...developmentData.taskWinUpdates(rows,result,value),...references],result};
      }
      if(task.done===value)return {};
      const changed={...task,done:value,completedAt:value?at:null};
      return {put:[...(live?.day===day?[{...live,done:value,completedAt:changed.completedAt}]:[]),...withHistory(rows,day,changed)]};
    }),{undo:!value});
  }
  async function retire(id,day=today()){
    await scoreEngine.reconcile();
    return scoreEngine.mutate(day,()=>store.change(rows=>{
      const task=find(rows,'cutTask',id);require(task&&!task.deleted,'Tarea no disponible');
      const current={...task,deleted:true};
      if(task.scope==='single'&&task.done)current.through=task.day;
      return {put:[current,...(task.scope==='single'&&task.done?withHistory(rows,day,task):[])]};
    }),{undo:true});
  }
  function leaveToday(id,day,future=false){
    return scoreEngine.mutate(day,()=>store.change(rows=>{
      const task=find(rows,'cutTask',id),entry=dayTasks(rows,day).find(r=>r.id===id);
      require(task&&!task.deleted&&task.scope!=='permanent'&&(entry||task.scope==='strategic'&&task.completedDay===day||task.reserve?.day===day),'Tarea no disponible');
      require(!future||!task.done,'Solo puedes mover una tarea pendiente');
      const closed=rows.find(r=>r.key==='closed:'+day);
      const uncommit=closed&&{...closed,needsResult:true,tasks:closed.tasks.filter(t=>t.id!==id)};
      if(task.scope==='single'&&task.done)return {put:[{...task,deleted:true,through:day},...withHistory(rows,day,entry||task)]};
      const next={...task};
      if(task.scope==='strategic'){
        next.days=(task.days||[]).filter(date=>date!==day);
        next.commitments={...task.commitments};
        delete next.commitments[day];
        if(task.done)next.hiddenToday=true;
        if(future)require(!next.days.some(date=>date>=today()),'La tarea ya tiene otro compromiso activo');
      }else if(!future)next.deleted=true;
      if(future){
        next.reserve={kind:'future'};
        next.reserveRewards=entry?.rewards||task.reserveRewards||task.rewards;
        if(task.scope==='single')next.day=null;
      }else if(task.reserve?.day===day){next.reserve=null;next.reserveRewards=null;}
      cutData.validateRecord(next,rows);
      return {put:[next,...(uncommit?[uncommit]:[])]};
    }),{undo:true});
  }
  function attach(id,day,rewards){
    require(validDay(day)&&day===today(),'Fecha inválida');
    return store.change(rows=>{
      const task=find(rows,'cutTask',id);require(task?.scope==='strategic'&&!task.deleted&&!task.done,'Tarea estratégica no disponible');
      if(task.days?.includes(day)&&!task.reserve&&rewards===undefined)return {};
      const row={...task,reserve:null,reserveRewards:null,days:[...new Set([...(task.days||[]),day])],
        commitments:{...task.commitments,[day]:rewards??task.reserveRewards??task.rewards}};
      cutData.validateRecord(row,rows);
      const historical=rows.find(r=>r.key==='closed:'+day)?.tasks.find(t=>t.id===id);
      const attachment=historical?{...historical,days:[...new Set([...(historical.days||[]),day])]}:row;
      return {put:[row,...withHistory(rows,day,attachment)]};
    });
  }
  function reorder(ids,id,target,after){
    return store.change(rows=>{
      const tasks=ids.map(i=>find(rows,'cutTask',i)).filter(Boolean);
      return {put:sortableRows.relative(tasks,id,target,after).map((r,order)=>({...r,order}))};
    });
  }
  return {dayTasks,save,toggle,retire,leaveToday,attach,reorder,seed};
})();
