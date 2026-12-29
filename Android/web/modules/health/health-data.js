'use strict';
window.healthData=(()=>{
 const {store,validDay,today,require}=cutData;
 const fields={
  steps:[['value','Pasos','pasos',0,Number.MAX_SAFE_INTEGER]],
  heart:[['rest','Reposo','ppm',1,300],['min','Mínima','ppm',1,300],['max','Máxima','ppm',1,300],
   ['highAlerts','Alertas altas','alertas',0,Number.MAX_SAFE_INTEGER],['lowAlerts','Alertas bajas','alertas',0,Number.MAX_SAFE_INTEGER]],
  stress:[['value','Promedio','puntos',0,100],['min','Mínimo','puntos',0,100],['max','Máximo','puntos',0,100],
   ['low','Bajo','%',0,100],['normal','Normal','%',0,100],['medium','Intermedio','%',0,100],['high','Alto','%',0,100]]
 };
 const kinds={steps:'huaweiSteps',heart:'huaweiHeart',stress:'huaweiStress'};
 const names={steps:'Pasos',heart:'Frecuencia cardíaca',stress:'Estrés'};
 const key=(id,day)=>kinds[id]+':'+day;
 const goalKey='huaweiGoal:steps',goal=rows=>rows.find(r=>r.key===goalKey)?.value??null;
 function validate(row){
  if(row.kind==='huaweiGoal'){
   require(row.key===goalKey&&(row.value===null||Number.isSafeInteger(row.value)&&row.value>0),'Meta inválida');return;
  }
  const id=Object.keys(kinds).find(id=>kinds[id]===row.kind);
  require(id&&validDay(row.day)&&row.key===key(id,row.day),'Registro de salud inválido');
  const raw=row.values??{value:row.value};
  for(const [field,,unit,min,max] of fields[id]){
   const val=raw[field];
   require(val==null||Number.isFinite(val)&&val>=min&&val<=max&&(['pasos','alertas'].includes(unit)?
    Number.isSafeInteger(val):true),'Valor fuera de rango');
  }
  require(raw.min==null||raw.max==null||raw.min<=raw.max,'El mínimo no puede superar el máximo');
  require(row.source===undefined||row.source==='Huawei Health'&&row.method==='manual'&&
   Number.isFinite(Date.parse(row.recordedAt))&&Number.isFinite(Date.parse(row.updatedAt)),'Procedencia inválida');
 }
 const rowAt=(rows,id,day)=>rows.find(r=>r.key===key(id,day));
 const values=row=>row?.values??(row?{value:row.value}:{});
 function save(day,measurements,{partial=false}={}){
  require(validDay(day)&&day<=today(),'Elige hoy o una fecha anterior');
  return store.change(rows=>{
   const put=[],remove=[];
   for(const [id,raw] of Object.entries(measurements)){
    require(fields[id],'Módulo inválido');
    const old=rowAt(rows,id,day),input=partial?{...values(old),...raw}:raw;
    const clean=Object.fromEntries(fields[id].map(([field])=>[field,input[field]??null]));
    if(!Object.values(clean).some(v=>v!==null)){if(old)remove.push(old.key);continue;}
    const timestamp=new Date().toISOString(),row={key:key(id,day),kind:kinds[id],day,values:clean,
     source:'Huawei Health',method:'manual',recordedAt:old?.recordedAt||timestamp,updatedAt:timestamp};
    validate(row);put.push(row);
   }
   return {put,remove};
  });
 }
 const setGoal=value=>{const row={kind:'huaweiGoal',key:goalKey,value};validate(row);return store.change(()=>({put:[row]}));};
 return {fields,kinds,names,validate,values,rowAt,save,goal,setGoal};
})();
