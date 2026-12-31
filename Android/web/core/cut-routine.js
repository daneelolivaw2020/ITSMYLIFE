'use strict';
window.routineEngine=(()=>{
  const {store,find,list,fact,key,applies,require,today}=cutData;
  function projectDay(rows,day){
    rows=scoreHistory.forDay(rows,day);
    return list(rows,'cutBlock').filter(block=>applies(block,day)).map(block=>scoreEngine.blockView(rows,block,day));
  }
  function setValue(id,day,value){
    require(cutData.validDay(day)&&day<=today()&&[null,true,false].includes(value),'Fecha o estado inválido');
    return scoreEngine.mutate(day,async()=>{
      const rows=scoreHistory.forDay(await store.readAll(),day),ref=find(rows,'cutAction',id);
      require(ref&&applies(ref,day),'Acción inexistente o desactivada');
      const block=find(rows,'cutBlock',ref.blockId);
      require(block&&applies(block,day),'Acción fuera del bloque programado');
      if(ref.trackerId){
        require(find(rows,'cutTracker',ref.trackerId)?.mode==='boolean','Usa la revisión del día para registrar sueño');
        return cutData.writeTracker(ref.trackerId,day,{value});
      }
      await store.change(current=>{
        if(fact(current,'cutActionDay',id,day)?.value===value)return {};
        if(value===null)return {remove:[key('cutActionDay',id,day)]};
        return {put:[{kind:'cutActionDay',key:key('cutActionDay',id,day),id,day,value,at:new Date().toISOString()}]};
      });
    },{undo:value===null,positive:value===true,negative:value===false});
  }
  function setResolution(id,day,state,condition=null,value=null){
    require(cutData.validDay(day)&&day<=today(),'Fecha inválida');
    return scoreEngine.mutate(day,()=>store.change(rows=>{
      const config=scoreHistory.forDay(rows,day),block=find(config,'cutBlock',id);
      require(block&&applies(block,day),'Bloque fuera de la fecha');
      const row=fact(rows,'cutBlockDay',id,day)||{key:key('cutBlockDay',id,day),kind:'cutBlockDay',id,day,state:'pending',conditions:{}};
      if(condition!==null){
        require(row.state==='pending'&&block.conditions.some(c=>c.id===condition),'Deshaz la resolución para editar condiciones');
        if(row.conditions[condition]===Boolean(value))return {};
        row.conditions[condition]=Boolean(value);
      }else if(state==='pending'){
        if(row.state==='pending')return {};
        row.state=state;
      }else{
        require(['applied','denied'].includes(state),'Resolución inválida');
        if(row.state===state)return {};
        require(row.state==='pending','Deshaz la resolución anterior');
        require(id!=='DA','Daily Actions se registra por acción');
        row.state=state;
      }
      row.at=new Date().toISOString();
      return {put:[row]};
    }),{undo:state==='pending'});
  }
  return {projectDay,forDay:async day=>projectDay(await store.readAll(),day),setValue,setResolution};
})();
