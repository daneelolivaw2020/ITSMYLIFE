'use strict';
window.characterEvolution=(()=>{
  const {store,key,validCategory,validId,require,today}=cutData;
  const units={score:'Category Score',normal:'Gemas normales',gold:'Gemas doradas',tasks:'Tareas estratégicas',wins:'Wins'};
  const base={counts:{score:{value:50,scope:'new'},normal:{value:7,scope:'new'},gold:{value:2,scope:'new'},tasks:{value:2,scope:'new'}},
    specific:[],specificScope:'new',special:[]};
  const templateKey='cutEvolutionTemplate:universal';
  const get=(rows,id)=>rows.find(r=>r.key===id);
  const template=rows=>get(rows,templateKey)?.requirements||base;
  const ordered=(rows,id)=>rows.filter(r=>r.kind==='cutLevel'&&r.categoryId===id&&r.requirements&&Array.isArray(r.results)).sort((a,b)=>a.level-b.level);
  const nextKey=(id,level)=>key('cutEvolution',id+'-'+level);
  const levelKey=(id,level)=>key('cutLevel','development-'+id+'-'+level);
  const countShape=r=>r&&Number.isFinite(r.value)&&r.value>0&&['all','new'].includes(r.scope);
  function validateRequirements(config){
    require(config&&config.counts&&Object.entries(config.counts).every(([name,r])=>Object.hasOwn(units,name)&&countShape(r)&&Number.isSafeInteger(r.value))&&
      Array.isArray(config.special)&&config.special.every(r=>validId(r.id)&&cutData.text(r.label))&&new Set(config.special.map(r=>r.id)).size===config.special.length&&
      Array.isArray(config.specific)&&config.specific.every(validId)&&new Set(config.specific).size===config.specific.length&&['all','new'].includes(config.specificScope),'Requisitos inválidos');
  }
  const avatarValid=value=>!value||validCategory(value);
  function validate(row){
    require(validCategory(row.categoryId)&&Number.isSafeInteger(row.level)&&row.level>1&&row.key===nextKey(row.categoryId,row.level),'Nivel inválido');
    if(row.requirements){
      validateRequirements(row.requirements);
      require(avatarValid(row.avatarId)&&avatarValid(row.celebration?.imageId),'Avatar inválido');
    }else require(['score','normal','gold'].every(k=>row[k]===null||Number.isFinite(row[k])&&row[k]>=0)&&Array.isArray(row.special)&&
      row.special.every(r=>validId(r.id)&&cutData.text(r.label)),'Requisito anterior inválido');
  }
  function validateLevel(row){
    require(validCategory(row.categoryId)&&Number.isSafeInteger(row.level)&&row.level>=2&&[levelKey(row.categoryId,row.level),key('cutLevel',row.categoryId+'-'+row.level)].includes(row.key)&&
      cutData.validDay(row.day)&&(!row.at||Number.isFinite(Date.parse(row.at)))&&avatarValid(row.avatarId),'Nivel registrado inválido');
    if(row.requirements)validateRequirements(row.requirements);
  }
  function validateTemplate(row){
    require(row.key===templateKey,'Plantilla inválida');
    validateRequirements(row.requirements);
    require(row.requirements.specific.length===0,'Elige tareas específicas en el personaje');
  }
  function validateCheck(row){
    require(validCategory(row.categoryId)&&Number.isSafeInteger(row.level)&&row.level>=2&&row.key===key('cutEvolutionCheck',row.categoryId+'-'+row.level)&&
      row.checks&&Object.entries(row.checks).every(([id,v])=>validId(id)&&typeof v==='boolean'),'Confirmación inválida');
  }
  const make=(rows,id,level)=>({key:nextKey(id,level),kind:'cutEvolution',categoryId:id,level,name:'Nivel '+level,description:'',
    avatarId:null,celebration:{message:'',animation:false,sound:false,imageId:null},requirements:structuredClone(template(rows))});
  const configured=(rows,id,level)=>get(rows,nextKey(id,level))||make(rows,id,level);
  function ensure(catalog){
    return store.change(rows=>{
      const meta=get(rows,'cutMeta:catalog');
      if(meta?.developmentVersion===1)return {};
      const oldEvolution=new Set(['cutEvolution','cutEvolutionCheck','cutLevel','cutEvolutionTemplate']);
      const previous=rows.filter(row=>oldEvolution.has(row.kind));
      const put=catalog.categories.map(({id})=>make([],id,2));
      return {remove:previous.map(row=>row.key),put:[...put,{...meta,developmentVersion:1}]};
    });
  }
  const stampFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',dateStyle:'short',timeStyle:'medium'});
  const localStamp=stamp=>Number.isFinite(Date.parse(stamp))?stampFormat.format(new Date(stamp)).replace(' ','T'):'';
  function after(event,cut,seen){
    if(!cut)return true;
    if(seen.has(event.id)||event.source&&seen.has(event.source)||event.day<cut.day)return false;
    if(event.day>cut.day)return true;
    if(!event.at||!cut.at)return false;
    if(/(?:Z|[+-]\d\d:\d\d)$/i.test(event.at))return Date.parse(event.at)>Date.parse(cut.at);
    return event.at>localStamp(cut.at);
  }
  const eventSource=(day,kind,id,occurrence='')=>['fact',day,kind,id,occurrence].join(':');
  function factIdentities(rows,day){
    const seen=[],actions=listActions(rows);
    for(const row of rows){
      if((row.completedDay||row.day)!==day)continue;
      if(row.kind==='dayRecord'){
        for(const [role,entry] of Object.entries(row.objectives))if(entry.completed!==null)seen.push(eventSource(row.day,'objective',role));
      }else if(row.kind==='cutActionDay'||row.kind==='cutBlockDay'){
        seen.push(eventSource(row.day,row.kind==='cutActionDay'?'action':'block',row.id));
      }else if(row.kind==='cutTrackerDay'&&(Object.hasOwn(row,'value')||Object.hasOwn(row,'confirmed')||row.adjustedAt)){
        seen.push(eventSource(row.day,'tracker',row.id));
        for(const action of actions.get(row.id)||[])seen.push(eventSource(row.day,'action',action.id));
      }else if(row.kind==='cutEvent')seen.push(eventSource(row.day,'tracker',row.trackerId,row.id));
      else if(row.kind==='cutTask'&&row.done&&(row.completedDay||row.day))seen.push(eventSource(row.completedDay||row.day,'task',row.id));
    }
    return seen;
  }
  function listActions(rows){
    const index=new Map();
    for(const row of rows)if(row.kind==='cutAction'&&row.trackerId){
      if(!index.has(row.trackerId))index.set(row.trackerId,[]);
      index.get(row.trackerId).push(row);
    }
    return index;
  }
  function facts(rows,id,history){
    const all={score:[],normal:[],gold:[],tasks:[],wins:[]};
    for(const day of history.days){
      const category=history.result(day).categories[id];
      for(const origin of category.origins){
        const occurrence=origin.id.split(':').at(-2);
        const source=eventSource(day,origin.sourceKind,origin.sourceId,origin.sourceKind==='tracker'&&validId(occurrence)&&occurrence!=='adjustment'?occurrence:'');
        if(origin.score>0)all.score.push({id:origin.id,day,at:origin.at,value:origin.score,kind:'score',source});
        if(origin.gem==='gold')all.gold.push({id:origin.id,day,at:scoreEngine.goldTime(rows,origin)?.at,value:1,kind:'gold',source});
      }
      if(category.normal){
        const direct=category.origins.find(r=>r.gem==='normal'&&r.sourceKind!=='category'&&r.at);
        const affected=category.origins.filter(r=>r.score);
        const latest=affected.length&&affected.every(r=>r.at)?affected.reduce((a,b)=>
          (a.at.length<=19?a.at:localStamp(a.at))>(b.at.length<=19?b.at:localStamp(b.at))?a:b):null;
        const origin=direct||latest;
        const source=origin&&eventSource(day,origin.sourceKind,origin.sourceId,origin.sourceKind==='tracker'&&validId(origin.id.split(':').at(-2))?origin.id.split(':').at(-2):'');
        all.normal.push({id:'normal:'+id+':'+day,day,value:1,kind:'normal',at:origin?.at,source});
      }
    }
    for(const row of rows){
      if(row.categoryId!==id)continue;
      if(row.kind==='cutTask'&&row.scope==='strategic'&&row.done&&row.completedDay)
        all.tasks.push({id:row.id,day:row.completedDay,at:row.completedAt,value:1,kind:'tasks'});
      if(row.kind==='categoryWin'&&developmentData.winValid(rows,row))
        all.wins.push({id:row.id||row.key,day:row.day,at:row.time?row.day+'T'+row.time:null,value:1,kind:'wins'});
    }
    return all;
  }
  function progress(rows,categoryId,history=scoreEngine.timeline(rows)){
    const conquered=ordered(rows,categoryId),cut=conquered.at(-1),level=cut?.level??1;
    const next=configured(rows,categoryId,level+1);
    const all=facts(rows,categoryId,history),seen=new Set(conquered.flatMap(row=>row.seen||[]));
    const select=(kind,scope)=>scope==='all'?all[kind]:all[kind].filter(event=>after(event,cut,seen));
    const requirements=[];
    for(const [kind,{value,scope}] of Object.entries(next.requirements.counts)){
      const refs=select(kind,scope),current=refs.reduce((sum,event)=>dailyEngine.add(sum,event.value),0);
      requirements.push({kind,value,scope,current,done:current>=value,refs:refs.map(r=>r.id)});
    }
    const completed=new Set(select('tasks',next.requirements.specificScope).map(event=>event.id));
    for(const id of next.requirements.specific){
      const task=cutData.find(rows,'cutTask',id);
      requirements.push({kind:'task',id,label:task?.name||'Tarea retirada',scope:next.requirements.specificScope,done:completed.has(id),refs:completed.has(id)?[id]:[]});
    }
    const checks=get(rows,key('cutEvolutionCheck',categoryId+'-'+next.level))?.checks||{};
    for(const item of next.requirements.special)requirements.push({kind:'special',...item,done:checks[item.id]===true});
    const totals=Object.fromEntries(['score','normal','gold'].map(kind=>[kind,all[kind].reduce((sum,event)=>dailyEngine.add(sum,event.value),0)]));
    return {level,next,requirements,eligible:requirements.length>0&&requirements.every(r=>r.done),totals,conquered,
      currentAvatar:conquered.filter(r=>r.avatarId).at(-1)?.avatarId||null,seen:[...new Set([...Object.entries(all).flatMap(([kind,events])=>events.filter(e=>kind==='tasks'||kind==='wins'||e.day===today()).map(e=>e.id)),...factIdentities(rows,today())])]};
  }
  function saveTemplate(requirements){
    const row={key:templateKey,kind:'cutEvolutionTemplate',requirements};
    validateTemplate(row);
    return store.change(()=>({put:[row]}));
  }
  async function save(data){
    return store.change(rows=>{
      const level=(ordered(rows,data.categoryId).at(-1)?.level??1)+1;
      require(data.level===level,'La siguiente evolución cambió');
      const row={...data,kind:'cutEvolution',key:nextKey(data.categoryId,level)};
      validate(row);
      for(const id of row.requirements.specific)require(cutData.find(rows,'cutTask',id)?.categoryId===row.categoryId,'La tarea pertenece a otra categoría');
      return {put:[row]};
    });
  }
  function check(categoryId,id,value,expected){
    return store.change(rows=>{
      const level=(ordered(rows,categoryId).at(-1)?.level??1)+1;
      const next=configured(rows,categoryId,level);
      require((!expected||expected===level)&&next.requirements.special.some(r=>r.id===id),'Requisito desconocido');
      const recordKey=key('cutEvolutionCheck',categoryId+'-'+level),checks=get(rows,recordKey)?.checks||{};
      return {put:[{key:recordKey,kind:'cutEvolutionCheck',categoryId,level,checks:{...checks,[id]:Boolean(value)}}]};
    });
  }
  async function levelUp(categoryId,expected){
    await scoreEngine.reconcile();
    const earned=await store.change(rows=>{
      const model=progress(rows,categoryId);
      require(model.next.level===expected&&model.eligible,'Confirma la siguiente evolución con sus requisitos completos');
      const {name,description,avatarId,celebration,requirements}=model.next;
      const row={key:levelKey(categoryId,expected),kind:'cutLevel',categoryId,previousLevel:model.level,level:expected,
        day:today(),at:new Date().toISOString(),name,description,avatarId,celebration,requirements,
        results:model.requirements,seen:model.seen};
      const next=make(rows,categoryId,expected+1);
      validateLevel(row);return {put:[row,next],result:row};
    });
    applyAvatars(scoreEngine.catalog(),await store.readAll());
    window.cutFeedback?.evolution(earned);
    dailyEngine.notifyChanged('changed',{kind:'evolution'});
    return earned;
  }
  const missing=model=>!model.requirements.length?'Activa al menos un requisito':model.eligible?'Listo para evolucionar':
    model.requirements.filter(r=>!r.done).map(r=>r.label||units[r.kind]+' '+r.current+'/'+r.value).join(' · ');
  function avatar(id,rows,catalog=scoreEngine.catalog()){
    const history=ordered(rows,id);const active=history.filter(r=>r.avatarId).at(-1)?.avatarId||id;
    return (catalog.categories.find(c=>c.id===active)?.originalAvatar||catalog.categories.find(c=>c.id===active)?.avatar)||'';
  }
  function applyAvatars(catalog,rows){
    for(const category of catalog.categories)category.originalAvatar??=category.avatar;
    for(const category of catalog.categories)category.avatar=avatar(category.id,rows,catalog);
  }
  return {units,ensure,template,saveTemplate,progress,missing,save,check,levelUp,validate,validateLevel,validateTemplate,validateCheck,applyAvatars};
})();
