'use strict';
window.dailyPlan=(()=>{
 const store=categoryRepository.daily;
 const slots=[['intention','Intention','Lo que quiero tener presente hoy'],['integrity','Integrity','La promesa que me hago y voy a cumplir hoy'],['will','Will','Un impulso que voy a resistir o algo que voy a empezar aunque me cueste'],['transformation','Transformation','Un paso hacia el cambio que quiero construir'],['task1','Task 1','Mi primera tarea prioritaria de hoy'],['task2','Task 2','Mi segunda tarea prioritaria de hoy']];
 const label=role=>slots.find(([id])=>id===role)?.[1]||role;
 const identity=role=>slots.some(([id])=>id===role)?'fixed-slot-'+role:null;
 const dayKey=day=>'day:'+day;
 function recordFor(all,role,day){
  return all.find(row=>row.key===dayKey(day))?.objectives[role];
 }
 function rewardsFor(entry){
  if(!entry)return null;
  return entry.rewards||null;
 }
 function newDay(day){
  return {key:dayKey(day),kind:'dayRecord',day,objectives:Object.fromEntries(slots.map(([role])=>[role,{text:'',nextStep:'',completed:null}]))};
 }
 function validateDay(row){
  if(row.key!==dayKey(row.day)||!dayGemRecords.validDay(row.day)||Object.keys(row.objectives||{}).length!==slots.length)throw Error('Registro del día inválido');
  for(const [role] of slots){
   const entry=row.objectives[role];
   if(!entry||typeof entry.text!=='string'||typeof entry.nextStep!=='string'||![null,true,false].includes(entry.completed))throw Error('Objetivo diario inválido');
   if(entry.rewards)validateRewards(entry.rewards);
   if(entry.challengeId!==undefined&&!cutData.validId(entry.challengeId))throw Error('Vínculo de objetivo inválido');
  }
 }
 function validateRewards(config){
  const validReward=reward=>reward&&Object.keys(reward).every(key=>['id','categoryId','score','penalty','gem'].includes(key))&&
   /^(0[1-9]|1[0-9]|2[0-7])$/.test(reward.categoryId)&&Number.isFinite(reward.score)&&reward.score>=0&&
   Number.isFinite(reward.penalty)&&reward.penalty>=0&&[null,'normal','gold'].includes(reward.gem);
  if(!config||Object.keys(config).some(key=>!['base','additional'].includes(key))||!validReward(config.base)||
   Object.hasOwn(config.base,'id')||!Array.isArray(config.additional))throw Error('Configuración diaria inválida');
  const seen=new Set();
  for(const reward of config.additional){
   if(!validReward(reward)||typeof reward.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(reward.id)||seen.has(reward.id))throw Error('Recompensa adicional inválida');
   seen.add(reward.id);
  }
 }
 async function write(role,day,patch){
  if(!identity(role)||!dayGemRecords.validDay(day)||day>dayGemRecords.civilDay())throw Error('Campo o fecha inválidos');
  await scoreEngine.mutate(day,()=>store.change(all=>{
   const record=all.find(row=>row.key===dayKey(day))||newDay(day,all);
   let entry=record.objectives[role];
   if(patch.challengeId&&entry.challengeId!==patch.challengeId)throw Error('El objetivo ya no corresponde al desafío');
   for(const field of ['text','nextStep'])if(Object.hasOwn(patch,field))entry[field]=String(patch[field]);
   if(Object.hasOwn(patch,'value')){
    if(![null,true,false].includes(patch.value))throw Error('Estado inválido');
    if(patch.value===null)delete entry.completedAt;
    else if(entry.completed!==patch.value)entry.completedAt=new Date().toISOString();
    entry.completed=patch.value;
   }
   if(Object.hasOwn(patch,'rewards')){
    if(entry.completed===true)throw Error('Desmarca el objetivo antes de configurar');
    validateRewards(patch.rewards);entry.rewards=patch.rewards;
   }
   record.objectives[role]=entry;
   validateDay(record);
   const due=all.find(row=>row.kind==='cutTask'&&row.objectiveOrigin?.role===role&&row.objectiveOrigin.day===day&&row.reserve?.day===day);
   return {put:[record,...(due&&entry.completed===true&&!due.done&&!due.deleted?[{...due,deleted:true}]:[])]};
  }),{undo:patch.value!==true});
 }
 async function saveDefaults(role,previous,rewards){
  if(!identity(role))throw Error('Campo inválido');
  const fields=['categoryId','points','penalty','normal','gold'];
  const unchanged=(a,b)=>a&&b&&a.id===b.id&&fields.every(field=>a[field]===b[field]);
  if(rewards.length===previous.length&&rewards.every((reward,index)=>unchanged(reward,previous[index])))return;
  if(!previous.length&&rewards.length===1&&fields.slice(1).every(field=>!rewards[0][field])&&
    rewards[0].categoryId===scoreEngine.defaultRewards(role,cutData.today(),[]).base.categoryId)return;

  return scoreEngine.changeConfiguration(rows=>{
   const current=scoreEngine.activeRules(rows,cutData.today(),'objective',role);
   if(JSON.stringify(current)!==JSON.stringify(previous))throw Error('Las recompensas cambiaron. Vuelve a abrir el editor.');
   const put=[];
   for(const [index,reward] of rewards.entries()){
    const prior=current.find(rule=>rule.id===reward.id);
    if(unchanged(reward,prior))continue;
    const record={
     label:label(role),criterion:'',condition:'checked',timing:'immediate',operator:'=',target:0,active:true,
     order:Math.max(0,...current.map(rule=>rule.order||0))+index+1,...prior,...reward,
     sourceType:'objective',sourceId:role,kind:'cutRule',key:cutData.key('cutRule',reward.id),
     cap:prior&&prior.cap!==prior.points?prior.cap:reward.points
    };
    cutData.validateRecord(record,rows);put.push(record);
   }
   const remove=current.filter(rule=>!rewards.some(reward=>reward.id===rule.id)).map(rule=>rule.key);
   return {put,remove};
  });
 }
 const nextState=value=>value===true?false:value===false?null:true;
 return {nextState,slots,label,identity,recordFor,rewardsFor,newDay,dayKey,validateDay,write,validateRewards,saveDefaults};
})();
