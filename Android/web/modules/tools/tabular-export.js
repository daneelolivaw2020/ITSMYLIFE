'use strict';
window.tabularExport=(()=>{
 const csv=rows=>'\uFEFF'+rows.map(row=>row.map(value=>{
  if(value===null||value===undefined)return '';
  const text=String(value);return /[",\r\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
 }).join(',')).join('\r\n')+'\r\n';
 const sorted=rows=>[...rows].sort((a,b)=>a.day.localeCompare(b.day)||(a.time||'').localeCompare(b.time||''));
 function logs(rows,id){
  const spend=id==='expenses',events=sorted(rows.filter(r=>r.kind==='cutEvent'&&r.trackerId===id));
  const headers=['Fecha','Hora',spend?'Concepto':'Alimento y cantidad',...(spend?['Importe MXN','Necessary']:['Trash Food']),'Captura','Anulado','Corrección','Fecha corrección'];
  return {[spend?'expenses.csv':'food-log.csv']:csv([headers,...events.map(r=>[
   r.day,r.time,r.description,...(spend?[r.amount,typeof r.necessary==='boolean'?(r.necessary?'Sí':'No'):null]:[r.trashFood===undefined?null:r.trashFood?'Sí':'No']),
   r.at,r.voidedAt,r.reversedAmount,r.reversedAt
  ])])};
 }
 function healthFiles(rows){
  const result={};
  for(const [id,name] of [['steps','pasos'],['heart','frecuencia-cardiaca'],['stress','estres']]){
   const columns=healthData.fields[id],data=sorted(rows.filter(r=>r.kind===healthData.kinds[id]));
   result[name+'.csv']=csv([['Fecha',...columns.map(([,label,unit])=>label+' ('+unit+')'),'Procedencia','Método','Captura','Actualización'],
    ...data.map(row=>[row.day,...columns.map(([key])=>healthData.values(row)[key]),row.source,row.method,row.recordedAt,row.updatedAt])]);
  }
  result['sueno.csv']=csv([sleepData.fields.map(([,name])=>name).concat(['Procedencia','Método']),
    ...sorted(sleepData.nights(rows)).map(row=>sleepData.fields.map(([key])=>row[key]).concat(['Registro de sueño en Sheets','Importado']))]);
  return result;
 }
 const huawei=rows=>localBackupFiles.saveTables(healthFiles(rows));
 const log=(rows,id)=>localBackupFiles.saveTables(logs(rows,id));
 return {csv,logs,healthFiles,huawei,log};
})();
