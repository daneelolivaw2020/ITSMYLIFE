'use strict';
window.scoreHistory=(()=>{
  const kinds=new Set(['cutBlock','cutAction','cutTracker','cutRule','cutCategory']);
  const config=rows=>rows.filter(r=>kinds.has(r.kind));
  const byKey=(rows,key)=>rows.find(r=>r.key===key);
  function forDay(rows,day){
    const closed=byKey(rows,'closed:'+day);
    if(!closed)return rows;
    const policy=byKey(rows,closed.policyKey);
    if(!policy)throw Error('No se encontró la configuración de la jornada '+day);
    const usable=rows.filter(r=>!kinds.has(r.kind)&&r.kind!=='cutTask');
    const frozen=policy.rows;
    return [...usable,...frozen,...closed.tasks];
  }
  function closeChange(rows,now,{include=null}={}){
    const index=new Map(rows.map(row=>[row.key,row]));
    const meta=index.get('cutMeta:catalog');
    if(!meta)return {};
    const {shift}=cutData,last=shift(now,-1);
    const missing=new Set();
    if(include&&include<=last&&!index.has('closed:'+include))missing.add(include);
    const from=meta.closedThrough?shift(meta.closedThrough,1):meta.day;
    for(let date=from;date<=last;date=shift(date,1))missing.add(date);
    for(const fact of rows)if(typeof fact.day==='string'&&fact.day<from&&fact.day<=last&&fact.kind!=='cutMeta'&&fact.kind!=='cutClosedDay'&&cutData.validDay(fact.day)&&!index.has('closed:'+fact.day))missing.add(fact.day);
    if(!missing.size)return {};
    const snapshot=config(rows).sort((a,b)=>a.key.localeCompare(b.key)),encoded=JSON.stringify(snapshot);
    const existing=rows.find(r=>r.kind==='cutPolicy'&&JSON.stringify(r.rows)===encoded);
    const policy=existing||{key:'policy:'+crypto.randomUUID(),kind:'cutPolicy',rows:snapshot};
    const put=existing?[]:[policy],reserveUpdates=new Map();
    const tasksByDay=new Map();
    const addTask=(day,task)=>{
      if(!missing.has(day))return;
      if(!tasksByDay.has(day))tasksByDay.set(day,[]);
      tasksByDay.get(day).push(task);
    };
    for(const row of rows){
      if(row.kind==='cutTaskDay'){
        const task=index.get(cutData.key('cutTask',row.id));
        if(task?.scope==='permanent')addTask(row.day,task);
      }
      if(row.kind!=='cutTask'||row.reserve)continue;
      if(row.scope==='single')addTask(row.day,row);
      if(row.scope==='strategic')for(const day of new Set([...(row.days||[]),row.completedDay]))addTask(day,row);
    }
    const contextBase=currentFacts(rows,snapshot);
    const recordedAt=new Date().toISOString();
    for(const day of [...missing].sort()){
      if(index.has('closed:'+day))continue;
      const tasks=(tasksByDay.get(day)||[]).filter(task=>!reserveUpdates.has(task.id));
      const closed={key:'closed:'+day,kind:'cutClosedDay',day,policyKey:policy.key,tasks,inferred:false,recordedAt};
      const calendar=[...contextBase,...tasks];
      closed.result=scoreEngine.calculate(calendar,day,now);
      put.push(closed);
      for(const task of dueOnClose(index,calendar,day,reserveUpdates))reserveUpdates.set(task.id,task);
    }
    put.push({...meta,closedThrough:meta.closedThrough>last?meta.closedThrough:last});
    return {put:[...put,...reserveUpdates.values()]};
  }
  function dueOnClose(index,calendar,day,updates){
    const start=index.get('cutMeta:catalog')?.taskWorkflowFrom;
    if(!start||day<start)return [];
    const due=[];
    for(const task of scoreEngine.taskRows(calendar,day)){
      if(task.scope==='permanent'||task.done||task.deleted||task.optionalChallenge)continue;
      if(task.scope==='strategic'&&task.days.some(date=>date>day))continue;
      due.push({...task,reserve:{kind:'due',day},reserveRewards:task.rewards,
        rewards:index.get(task.key).rewards});
    }
    for(const [role] of dailyPlan.slots){
      const entry=dailyPlan.recordFor(calendar,role,day);
      if(!entry?.text.trim()||entry.completed===true||entry.challengeId)continue;
      const id='due-'+role+'-'+day,key=cutData.key('cutTask',id);
      if(index.has(key)||updates.has(id))continue;
      const configured=dailyPlan.rewardsFor(entry);
      const rewards=configured?[configured.base,...configured.additional].map((r,i)=>({
        id:id+'-'+i,categoryId:r.categoryId,points:r.score,penalty:r.penalty,normal:r.gem==='normal',gold:Number(r.gem==='gold')
      })):scoreEngine.activeRules(calendar,day,'objective',role).map(r=>({
        id:r.id,categoryId:r.categoryId,points:Math.min(r.points,r.cap),penalty:r.penalty,normal:r.normal,gold:r.gold
      }));
      due.push({kind:'cutTask',key,id,day,scope:'single',name:entry.text,description:entry.nextStep,
        done:false,order:0,moves:[],rewards,reserve:{kind:'due',day},objectiveOrigin:{role,day}});
    }
    return due;
  }
  function currentFacts(rows,policy){
    return [...rows.filter(r=>!kinds.has(r.kind)&&!['cutTask','cutPolicy','cutClosedDay'].includes(r.kind)),...policy];
  }
  function validate(row,rows){
    if(row.kind==='cutPolicy'){
      if(!row.key.startsWith('policy:')||!Array.isArray(row.rows)||row.rows.some(r=>!r||!kinds.has(r.kind))||
        new Set(row.rows.map(r=>r.key)).size!==row.rows.length)throw Error('Configuración histórica inválida');
      for(const config of row.rows)cutData.validateRecord(config,row.rows);
    }else if(row.kind==='cutClosedDay'){
      if(!cutData.validDay(row.day)||row.key!=='closed:'+row.day||!rows.some(r=>r.kind==='cutPolicy'&&r.key===row.policyKey)||!Array.isArray(row.tasks)
        ||(row.needsResult!==undefined&&typeof row.needsResult!=='boolean'))throw Error('Jornada cerrada inválida');
      const ids=new Set();
      for(const task of row.tasks){
        if(!task||task.kind!=='cutTask'||ids.has(task.id))throw Error('Tarea histórica inválida');
        ids.add(task.id);cutData.validateRecord(task,rows);
      }
      validateResult(row.result,row.day);
    }
  }
  function validateResult(result,day){
    const {require}=cutData,add=dailyEngine.add,categories=result?.categories;
    require(result?.day===day&&result.status==='closed'&&result.pending===0&&categories&&
      Object.keys(categories).length===27&&Object.keys(categories).every(cutData.validCategory)&&Array.isArray(result.rewards),
    'Resultado histórico incompleto');
    const rewards=new Map(),byCategory=new Map();
    for(const reward of result.rewards){
      require(reward&&typeof reward.id==='string'&&!rewards.has(reward.id)&&reward.day===day&&cutData.validCategory(reward.categoryId)&&
        Number.isFinite(reward.score)&&[null,'normal','gold'].includes(reward.gem),'Origen histórico inválido');
      rewards.set(reward.id,reward);
      if(!byCategory.has(reward.categoryId))byCategory.set(reward.categoryId,[]);
      byCategory.get(reward.categoryId).push(reward);
    }
    let momentum=0,resistance=0,normal=0,gold=0;
    for(const [id,category] of Object.entries(categories)){
      const entries=byCategory.get(id)||[];
      const m=entries.reduce((total,r)=>add(total,Math.max(0,r.score)),0);
      const r=entries.reduce((total,row)=>add(total,Math.max(0,-row.score)),0);
      const n=Number(entries.some(row=>row.gem==='normal')),g=entries.filter(row=>row.gem==='gold').length;
      require(category&&category.momentum===m&&category.resistance===r&&category.net===add(m,-r)&&category.normal===n&&category.gold===g
        &&Array.isArray(category.origins)&&category.origins.length===entries.length&&category.origins.every((entry,i)=>
          entry?.id===entries[i].id&&entry.score===entries[i].score&&entry.gem===entries[i].gem),'Totales históricos de categoría incongruentes');
      momentum=add(momentum,m);resistance=add(resistance,r);normal+=n;gold+=g;
    }
    require(result.momentum===momentum&&result.resistance===resistance&&result.dailyScore===add(momentum,-resistance)&&
      result.normalGems===normal&&result.goldenGems===gold,'Totales históricos del día incongruentes');
  }
  return {forDay,closeChange,validate};
})();
