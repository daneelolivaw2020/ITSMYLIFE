'use strict';
window.developmentData=(()=>{
  const {store,key,list,find,validId,validCategory,validDay,today,require}=cutData;
  const active=row=>row&&!row.deleted;
  const task=(rows,id)=>{const row=find(rows,'cutTask',id);return row?.scope==='strategic'?row:null;};
  const win=(rows,id)=>rows.find(row=>row.kind==='categoryWin'&&(row.id===id||row.key===id));
  const winValid=(rows,row)=>Boolean(row&&row.state!=='withdrawn'&&row.state!=='reversed'&&!row.deleted);
  const wins=(rows,id)=>rows.filter(r=>r.kind==='categoryWin'&&r.categoryId===id).sort((a,b)=>b.day.localeCompare(a.day)||(b.time||'').localeCompare(a.time||''));
  const branches=(rows,id)=>list(rows,'developmentBranch').filter(row=>row.categoryId===id);
  const nodes=(rows,id)=>list(rows,'developmentNode').filter(row=>row.categoryId===id);
  const refNode=(rows,id,type,ref)=>nodes(rows,id).find(n=>n.type===type&&n.ref===ref);
  const refOrigin=(rows,node)=>node.type==='task'?task(rows,node.ref):node.type==='win'?win(rows,node.ref):null;
  const limits={image:/^data:image\/(?:jpeg|png|webp|gif);base64,[a-z0-9+/=]+$/i,pdf:/^data:application\/pdf;base64,[a-z0-9+/=]+$/i};
  const localAttachment=(value)=>typeof value==='string'&&value.length<=2800000&&Object.values(limits).some(format=>format.test(value));
  function validateWin(row,rows){
    require(validCategory(row.categoryId)&&validDay(row.day)&&cutData.text(row.title||row.text),'Win inválido');
    if(!row.title)return;
    require(row.day<=today()&&validId(row.id)&&typeof row.key==='string'&&
      (row.time===null||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time))&&Number.isFinite(Date.parse(row.recordedAt))&&
      ['active','withdrawn','reversed'].includes(row.state)&&['manual','task'].includes(row.origin),'Identidad de Win inválida');
    require(Array.isArray(row.taskIds)&&new Set(row.taskIds).size===row.taskIds.length&&row.taskIds.every(validId)&&
      (!row.sourceTask||validId(row.sourceTask))&&(!row.branchId||validId(row.branchId)),'Vínculos de Win inválidos');
    if(row.evidence?.link)noteLinks.validate(row.evidence.link);
    if(row.evidence?.file)require(localAttachment(row.evidence.file.data)&&cutData.text(row.evidence.file.name),'Adjunto local inválido');
    if(row.rewards?.length)require(cutData.text(row.rewardReason)&&row.rewards.every(r=>validId(r.id)&&validCategory(r.categoryId)&&
      Number.isFinite(r.points)&&r.points>=0&&r.penalty===0&&Number.isInteger(r.gold)&&r.gold>=0&&r.gold<=999&&typeof r.normal==='boolean')&&
      new Set(row.rewards.map(r=>r.id)).size===row.rewards.length,'Premio de Win inválido');
  }
  function checkGraph(items){
    const map=new Map(items.map(n=>[n.id,n])),done=new Set(),path=new Set(),refs=new Set();
    function visit(id){
      if(done.has(id))return;
      require(map.has(id)&&!path.has(id),'No se permiten ciclos ni enlaces a otra categoría');
      path.add(id);
      for(const target of map.get(id).links)visit(target);
      path.delete(id);done.add(id);
    }
    for(const n of items){
      if(n.type!=='future'){
        const identity=n.type+':'+n.ref;
        require(!refs.has(identity),'Esta referencia ya tiene un nodo');
        refs.add(identity);
      }
      visit(n.id);
    }
  }
  function validateGraphRow(row,rows){
    require(validId(row.id)&&validCategory(row.categoryId)&&row.key===key(row.kind,row.id)&&Number.isFinite(row.order),'Elemento de árbol inválido');
    if(row.kind==='developmentBranch'){require(cutData.text(row.name),'Escribe un nombre de rama');return;}
    require(['task','win','future'].includes(row.type)&&(!row.branchId||find(rows,'developmentBranch',row.branchId)?.categoryId===row.categoryId)&&
      (row.type==='future'?cutData.text(row.title):typeof row.ref==='string'&&row.ref.length>0)&&Array.isArray(row.links)&&
      row.links.every(validId)&&new Set(row.links).size===row.links.length,'Nodo inválido');
    const origin=refOrigin(rows,row);
    if(origin)require(origin.categoryId===row.categoryId,'La referencia pertenece a otra categoría');
  }
  function saveBranch(data){
    return store.change(rows=>{
      const id=data.id||crypto.randomUUID();
      const previous=find(rows,'developmentBranch',id);
      require(!previous||previous.categoryId===data.categoryId,'La rama pertenece a otra categoría');
      const row={...previous,...data,id,key:key('developmentBranch',id),kind:'developmentBranch',
        order:previous?.order??Math.max(0,...branches(rows,data.categoryId).map(r=>r.order))+1};
      validateGraphRow(row,rows);return {put:[row],result:row};
    });
  }
  function nodeRow(rows,data){
    const id=data.id||crypto.randomUUID(),previous=find(rows,'developmentNode',id);
    require(!previous||previous.categoryId===data.categoryId,'El nodo pertenece a otra categoría');
    return {...previous,...data,id,key:key('developmentNode',id),kind:'developmentNode',
      links:data.links??previous?.links??[],order:previous?.order??Math.max(0,...nodes(rows,data.categoryId).map(r=>r.order))+1};
  }
  function saveNode(data){
    return store.change(rows=>{
      const row=nodeRow(rows,data);
      validateGraphRow(row,rows);
      require(row.type==='future'||refOrigin(rows,row),'Selecciona una referencia existente');
      checkGraph([...nodes(rows,row.categoryId).filter(n=>n.id!==row.id),row]);
      return {put:[row],result:row};
    });
  }
  function removeGraph(kind,id,destination=null){
    return store.change(rows=>{
      const row=find(rows,kind,id);if(!row)return {};
      const put=[];
      if(kind==='developmentBranch'){
        require(destination!==id&&(!destination||find(rows,kind,destination)?.categoryId===row.categoryId),'Destino inválido');
        for(const node of nodes(rows,row.categoryId))if(node.branchId===id)put.push({...node,branchId:destination});
        for(const origin of rows)if(origin.categoryId===row.categoryId&&['categoryWin','cutTask'].includes(origin.kind)&&origin.branchId===id)put.push({...origin,branchId:destination});
      }else for(const node of nodes(rows,row.categoryId))if(node.links.includes(id))put.push({...node,links:node.links.filter(link=>link!==id)});
      return {put,remove:[row.key]};
    });
  }
  function move(kind,id,target,after){
    return store.change(rows=>{
      const row=find(rows,kind,id),group=list(rows,kind).filter(r=>r.categoryId===row?.categoryId);
      return {put:sortableRows.relative(group,id,target,after).map((r,order)=>({...r,order}))};
    });
  }
  function reflectNode(rows,categoryId,type,ref,branchId,visible){
    const node=refNode(rows,categoryId,type,ref);
    if(!visible)return node?{
      remove:[node.key],put:nodes(rows,categoryId).filter(n=>n.links.includes(node.id)).map(n=>({...n,links:n.links.filter(id=>id!==node.id)}))
    }:{};
    if(node&&node.branchId===(branchId||null))return {};
    const record=nodeRow(rows,{...node,categoryId,type,ref,branchId:branchId||null});
    validateGraphRow(record,rows);
    return {put:[record]};
  }
  function taskFields(rows,row,data){
    if(row.scope!=='strategic'||!Object.hasOwn(data,'treeVisible'))return {};
    require(!row.branchId||find(rows,'developmentBranch',row.branchId)?.categoryId===row.categoryId,'Rama inválida');
    return reflectNode(rows,row.categoryId,'task',row.id,row.branchId,data.treeVisible);
  }
  function taskWinUpdates(rows,task,value){
    return wins(rows,task.categoryId).filter(row=>row.sourceTask===task.id&&row.state!=='withdrawn'&&row.state!==(value?'active':'reversed'))
      .map(row=>({...row,state:value?'active':'reversed'}));
  }
  function automaticFor(rows,taskId){
    return rows.find(row=>row.kind==='categoryWin'&&row.sourceTask===taskId);
  }
  async function saveWin(data,{replaceNote=null,silent=false}={}){
    const stored=await store.readAll(),old=win(stored,data.id||data.key);
    const rewardDay=old?.rewards?.length?old.day:data.day;
    return scoreEngine.mutate(rewardDay,()=>store.change(rows=>{
      const previous=data.id||data.key?win(rows,data.id||data.key):null;
      if(data.id||data.key)require(previous&&winValid(rows,previous),'El Win ya no está activo');
      if(replaceNote)require(rows.some(r=>r.key===replaceNote&&r.kind==='cutNote'&&r.day===data.day),'Entrada de Journal no disponible');
      const id=validId(previous?.id)?previous.id:data.id&&validId(data.id)?data.id:crypto.randomUUID();
      const draft={origin:'manual',taskIds:[],rewards:[],time:null,...previous,...data};
      require(previous||!draft.sourceTask||task(rows,draft.sourceTask)?.done,'La tarea ya no está completada');
      require(!draft.sourceTask||!automaticFor(rows,draft.sourceTask)||automaticFor(rows,draft.sourceTask)===previous,'La tarea ya tiene un Win');
      require(draft.taskIds.every(taskId=>task(rows,taskId)?.categoryId===draft.categoryId||previous?.taskIds?.includes(taskId)),'Elige tareas de esta categoría');
      require(!draft.branchId||find(rows,'developmentBranch',draft.branchId)?.categoryId===draft.categoryId,'Rama inválida');
      require(!previous?.rewards?.length||draft.day===previous.day,'Retira el premio adicional antes de cambiar la fecha');
      if(draft.rewards.length)require(draft.day===today()||previous?.rewards?.length&&draft.day===previous.day,'Un Win retrospectivo no obtiene premios nuevos');
      const row={...draft,id,kind:'categoryWin',key:previous?.key||key('categoryWin',id),text:draft.title,
        recordedAt:previous?.recordedAt||new Date().toISOString(),state:previous?.state||'active',edited:Boolean(previous)||Boolean(data.edited)};
      delete row.treeVisible;
      validateWin(row,rows);
      const existingNode=previous&&nodes(rows,row.categoryId).find(item=>item.type==='win'&&(item.ref===previous.id||item.ref===previous.key));
      const tree=Object.hasOwn(data,'treeVisible')?reflectNode(rows,row.categoryId,'win',existingNode?.ref||id,row.branchId,data.treeVisible):{};
      return {put:[row,...(tree.put||[])],remove:[...(tree.remove||[]),...(replaceNote?[replaceNote]:[])],result:row};
    }),{categoryFeedback:true,silent});
  }
  async function withdrawWin(id){
    const current=win(await store.readAll(),id);if(!current)return;
    return scoreEngine.mutate(current.day,()=>store.change(rows=>{
      const row=win(rows,id);if(!row||row.state==='withdrawn')return {};
      return {put:[{...row,state:'withdrawn',withdrawnAt:new Date().toISOString()}]};
    }),{undo:true,categoryFeedback:true});
  }
  const needsWinCheck=(rows,id)=>Boolean(automaticFor(rows,id)?.state==='active'&&(automaticFor(rows,id)?.edited||
    automaticFor(rows,id)?.evidence?.file||automaticFor(rows,id)?.evidence?.link||automaticFor(rows,id)?.evidence?.note));
  return {wins,win,winValid,saveWin,withdrawWin,validateWin,branches,nodes,refNode,refOrigin,active,task,saveBranch,saveNode,
    removeGraph,move,validateGraphRow,checkGraph,taskFields,taskWinUpdates,automaticFor,needsWinCheck};
})();
