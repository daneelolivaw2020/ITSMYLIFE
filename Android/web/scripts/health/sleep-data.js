'use strict';
window.sleepData=(()=>{
  const {store,validDay,today,shift}=cutData;
  const fields=[
    ['day','Fecha de despertar'],['bed','Hora de dormir'],['wake','Hora de despertar'],
    ['minutes','Sueño efectivo (min)'],['score','Puntuación de sueño'],['awakenings','Despertares'],
    ['deep','Sueño profundo (porcentaje)'],['light','Sueño liviano (porcentaje)'],['rem','Sueño REM (porcentaje)'],
    ['continuity','Continuidad del sueño profundo'],['breathing','Calidad de la respiración']
  ];
  const metaKey='sleepMeta:local';
  const invalid=message=>{throw Error(message);};
  function csv(text){
    const rows=[];let row=[],field='',quoted=false,closed=false;
    text=text.replace(/^\uFEFF/,'');
    for(let i=0;i<=text.length;i++){
      const c=text[i];
      if(quoted){
        if(c===undefined)invalid('CSV incompleto.');
        if(c!=='"'){field+=c;continue;}
        if(text[i+1]==='"'){field+='"';i++;continue;}
        quoted=false;closed=true;continue;
      }
      if(c===','||c==='\r'||c==='\n'||c===undefined){
        row.push(field);field='';closed=false;
        if(c===',')continue;
        if(c==='\r'&&text[i+1]==='\n')i++;
        if(row.some(v=>v.trim()))rows.push(row);
        row=[];
      }else if(!closed&&c==='"'&&!field)quoted=true;
      else if(closed||c==='"')invalid('CSV inválido.');
      else field+=c;
    }
    return rows;
  }
  function date(text){
    const native=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const day=native?native[3]+'-'+native[2].padStart(2,'0')+'-'+native[1].padStart(2,'0'):text;
    if(!validDay(day))invalid('Fecha inválida.');
    return day;
  }
  function value(key,text){
    if(!text)return null;
    if(key==='bed'||key==='wake'){
      if(!/^(?:[01]?\d|2[0-3]):[0-5]\d(?::00)?$/.test(text))invalid('Hora inválida.');
      const [hour,minute]=text.split(':');return hour.padStart(2,'0')+':'+minute;
    }
    if(!/^\d+(?:[.,]\d+)?$/.test(text))invalid('Valor numérico inválido.');
    const number=Number(text.replace(',','.'));
    if(!Number.isFinite(number)||['minutes','awakenings'].includes(key)&&!Number.isSafeInteger(number)||
      key==='minutes'&&number>1440||['deep','light','rem','score'].includes(key)&&number>100)invalid('Valor fuera de rango.');
    return number;
  }
  const stretch=row=>JSON.stringify(fields.map(([key])=>row[key]));
  function parse(text){
    const [head,...rows]=csv(text),norm=v=>v?.trim().normalize('NFC').toLocaleLowerCase('es-MX');
    if(!head||!fields.every(([,label],index)=>norm(head[index])===norm(label)))invalid('La hoja no respondió con los encabezados esperados.');
    const nights=new Map(),conflicts=new Set();let skipped=0,duplicates=0;
    for(const raw of rows){
      try{
        const day=date(raw[0].trim());
        if(day>today())invalid('Fecha futura.');
        const row={kind:'sleepNight',key:'sleepNight:'+day,day};
        for(let index=1;index<fields.length;index++){
          const [key]=fields[index];row[key]=value(key,(raw[index]??'').trim());
        }
        if(conflicts.has(day)){duplicates++;continue;}
        const previous=nights.get(day);
        if(previous){
          duplicates++;
          if(stretch(previous)!==stretch(row)){nights.delete(day);conflicts.add(day);}
        }else nights.set(day,row);
      }catch{skipped++;}
    }
    if(rows.length&&!nights.size)invalid('No hubo filas válidas para sincronizar.');
    return {nights:[...nights.values()],skipped,duplicates,conflicts:conflicts.size};
  }
  function validate(row){
    if(row.kind==='sleepMeta'){
      if(row.key!==metaKey||!Number.isSafeInteger(row.goal)||row.goal<1||row.goal>1440||
        row.syncedAt!==null&&(!row.summary||!Number.isFinite(Date.parse(row.syncedAt)))||
        row.summary&&['added','updated','skipped','duplicates','conflicts'].some(k=>!Number.isSafeInteger(row.summary[k])||row.summary[k]<0))invalid('Preferencia de sueño inválida.');
      return;
    }
    if(row.kind!=='sleepNight'||!validDay(row.day)||row.key!=='sleepNight:'+row.day)invalid('Registro de sueño inválido.');
    for(const [key] of fields.slice(1))if(row[key]!==null&&row[key]!==value(key,String(row[key])))invalid('Campo de sueño inválido.');
  }
  const meta=rows=>rows.find(row=>row.key===metaKey)||{key:metaKey,kind:'sleepMeta',goal:480,syncedAt:null,summary:null};
  const nights=rows=>rows.filter(row=>row.kind==='sleepNight').sort((a,b)=>b.day.localeCompare(a.day));
  async function apply(text){
    const result=parse(text);
    return store.change(rows=>{
      const current=new Map(nights(rows).map(row=>[row.day,row])),changed=[];
      const summary={added:0,updated:0,skipped:result.skipped,duplicates:result.duplicates,conflicts:result.conflicts};
      for(const row of result.nights){
        const prior=current.get(row.day);
        if(prior&&stretch(prior)===stretch(row))continue;
        summary[prior?'updated':'added']++;changed.push(row);
      }
      return {put:[...changed,{...meta(rows),syncedAt:new Date().toISOString(),summary}],result:summary};
    });
  }
  function setGoal(goal){
    return store.change(rows=>{const row={...meta(rows),goal};validate(row);return {put:[row]};});
  }
  function days(rows,size,end=today()){
    const byDay=new Map(nights(rows).map(row=>[row.day,row]));
    return Array.from({length:size},(_,i)=>{const day=shift(end,i-size+1);return byDay.get(day)||{day};});
  }
  function mean(rows,key){
    const values=rows.map(row=>row[key]).filter(Number.isFinite);
    return {count:values.length,value:values.length?values.reduce((a,b)=>a+b,0)/values.length:null};
  }
  const duration=minutes=>Number.isFinite(minutes)?Math.floor(Math.round(minutes)/60)+' h '+Math.round(minutes)%60+' min':'Sin registro';
  return {fields,csv,parse,validate,meta,nights,apply,setGoal,days,mean,duration};
})();
