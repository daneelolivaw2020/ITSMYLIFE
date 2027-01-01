'use strict';
window.huaweiScreen=(()=>{
 const {n,button,dialog,field,submit,group,run}=cutUI;
 const {store,today,validDay,shift}=cutData,data=healthData;
 const iconAction=(label,handler,glyph)=>{const control=button(label,handler,glyph);control.title=label;return control;};
 const glyphs={steps:'Footprints',sleep:'Moon',heart:'HeartPulse',stress:'Activity'};
 const names={steps:'Pasos',sleep:'Sueño',heart:'Frecuencia cardíaca',stress:'Estrés'};
 const formatter=new Intl.NumberFormat('es-MX',{maximumFractionDigits:2});
 const dateFormatter=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long',timeZone:'UTC'});
 const displayDay=day=>dateFormatter.format(new Date(day+'T12:00:00Z'));
 const show=(value,unit='')=>Number.isFinite(value)?formatter.format(value)+(unit?' '+unit:''):'Sin registro';
 const measured=(rows,id,day)=>data.values(data.rowAt(rows,id,day));
 let origin=null,selected=null;
 const isRoute=()=>/^#\/huawei(?:\/(?:steps|heart|stress))?$/.test(location.hash);
 function open(){if(isRoute())return;origin=location.hash||'#/';selected=today();location.hash='/huawei';}
 function back(){if(!isRoute())return false;location.hash=location.hash==='#/huawei'?origin||'/':'/huawei';return true;}

 function inputs(host,id,values){
  return data.fields[id].map(([key,label,unit,min,max])=>{
   const input=field(host,label+' ('+unit+')','number',values[key]);input.min=min;input.max=max;
   const integer=['pasos','alertas'].includes(unit);
   input.step=integer?1:'any';input.inputMode=integer?'numeric':'decimal';input.required=false;
   return [key,input];
  });
 }
 const read=items=>Object.fromEntries(items.map(([key,input])=>[key,input.value===''?null:input.valueAsNumber]));
 async function edit(ids,initialDay,refresh,{fixedDate=false,quick=false}={}){
  const rows=await store.readAll();
  let day=initialDay;
  const {dateButton}=components;
  const title=ids.length>1?'Registro diario Huawei':'Registrar '+names[ids[0]].toLowerCase();
  const form=dialog(title,{glyph:glyphs[ids[0]]});
  const dateLabel=viewTemplates.clone('huawei-date-label');dateLabel.textContent='Medición del '+displayDay(day);form.append(dateLabel);
  const groups=[];
  if(!fixedDate)form.append(dateButton('Fecha de medición',day,today(),next=>{
   day=next;dateLabel.textContent='Medición del '+displayDay(day);
   for(const [id,controls] of groups){
    const v=measured(rows,id,day);
    for(const [key,input] of controls)input.value=v[key]??'';
   }
  }));
  if(ids.length>1)form.append(viewTemplates.clone('huawei-edit-context'));
  for(const id of ids){
   const host=group(form,ids.length>1?names[id]:'',{columns:quick?1:2});
   const controls=inputs(host,id,measured(rows,id,day));
   for(const [,input] of quick?controls.slice(1):[])input.parentElement.remove();
   groups.push([id,quick?controls.slice(0,1):controls]);
  }
  submit(form,'Guardar',async()=>{
   const changes={};
   for(const [id,controls] of groups){
    const next=read(controls),previous=measured(rows,id,day);
    if(Object.keys(next).some(k=>next[k] !== (previous[k]??null)))changes[id]=next;
   }
   if(Object.keys(changes).length)await data.save(day,changes,{partial:quick});
   await refresh();
  });
 }
 function goalEditor(current,refresh){
  const form=dialog('Meta de pasos',{glyph:'Target'}),input=field(form,'Pasos al día','number',current);
  input.min='1';input.step='1';input.required=false;
  form.append(viewTemplates.clone('huawei-goal-context'));
  submit(form,'Guardar',async()=>{await data.setGoal(input.value===''?null:input.valueAsNumber);await refresh();});
 }
 const periodRows=(rows,id,end,span)=>Array.from({length:span},(_,i)=>{
  const day=shift(end,i-span+1);return {day,...measured(rows,id,day)};
 });
 const labels=id=>Object.fromEntries(data.fields[id].map(([key,name,unit])=>[key,name+' ('+unit+')']));
 function metrics(values){
  const list=viewTemplates.clone('huawei-metrics');
  for(const [label,value] of values){const item=viewTemplates.clone('huawei-metric');viewTemplates.hook(item,'label').textContent=label;viewTemplates.hook(item,'value').textContent=value;list.append(item);}
  return list;
 }
 function stats(host,rows,id,goal,source,refresh){
  const editPoint=row=>edit([id],row.day,refresh),center=id==='heart'?'rest':'value',chartLabels=labels(id);
  const average=sleepData.mean(rows,center);
  const metricsList=[[id==='heart'?'Reposo promedio':'Promedio',show(average.value)],['Días con valor principal',average.count+'/'+rows.length]];
  if(id==='steps'&&goal!==null){
   const count=rows.filter(r=>Number.isFinite(r.value));
   metricsList.push(['Días que alcanzaron la meta',count.length?count.filter(r=>r.value>=goal).length+'/'+count.length:'Sin registro']);
  }
  host.append(metrics(metricsList));
  if(!rows.some(row=>data.fields[id].some(([key])=>Number.isFinite(row[key])))){
   host.append(viewTemplates.clone('huawei-no-measurements'));return;
  }
  sleepScreen.chart(host,rows,[center],id==='heart'?'Reposo':id==='stress'?'Estrés promedio':'Pasos diarios',
   {labels:chartLabels,goal:id==='steps'?goal:null,formatGoal:show,max:id==='stress'?100:0,show:editPoint});
  if(id==='steps'){
   const extended=periodRows(source,id,rows.at(-1).day,rows.length+6);
   const moving=rows.map((row,i)=>({day:row.day,value:sleepData.mean(extended.slice(i,i+7),'value').value}));
   sleepScreen.chart(host,moving,['value'],'Promedio móvil de 7 días con datos',{labels:chartLabels,show:editPoint});
  }else{
   sleepScreen.chart(host,rows,[center,'min','max'],'Rango diario',
    {mode:'range',labels:chartLabels,max:id==='stress'?100:0,show:editPoint});
  }
  if(id==='stress'){
   const distribution=['low','normal','medium','high'];
   if(rows.some(row=>distribution.some(key=>Number.isFinite(row[key])))){
    sleepScreen.chart(host,rows,distribution,'Distribución de estrés',{labels:chartLabels,max:100,show:editPoint});
   }else host.append(viewTemplates.clone('huawei-no-distribution'));
  }
 }
 function table(host,rows,id,refresh){
  const columns=['Fecha',...data.fields[id].map(([,label,unit])=>label+' ('+unit+')')];
  const values=[...rows].reverse().map(row=>[
   components.action(row.day.slice(8)+'/'+row.day.slice(5,7),()=>edit([id],row.day,refresh),null,'quiet'),
   ...data.fields[id].map(([key])=>Number.isFinite(row[key])?show(row[key]):'—')
  ]);
  const layout=viewTemplates.fragment('huawei-table');
  viewTemplates.hook(layout,'instructions').textContent=id==='steps'?'Toca una fecha para editar. El guion indica un dato sin registrar.':'Toca una fecha para editar. Desliza la tabla para ver más columnas. El guion indica un dato sin registrar.';
  viewTemplates.hook(layout,'table').replaceWith(components.dataTable('Mediciones de '+names[id].toLowerCase(),columns,values));host.append(layout);
 }
 function reading(host,id,facts){
  const panel=viewTemplates.clone('huawei-reading');
  viewTemplates.hook(panel,'title').replaceWith(components.sectionTitle(names[id],glyphs[id]));
  viewTemplates.hook(panel,'metrics').replaceWith(metrics(facts));host.append(panel);
  return viewTemplates.hook(panel,'actions');
 }
 async function mount(host){
  if(!selected)selected=today();
  const {action,dateNavigator,pageHeader,segments}=components;
  const section=location.hash.split('/')[2]||'',root=viewTemplates.clone('huawei-page');
  const head=pageHeader(names[section]||'Datos Huawei',glyphs[section]||'Activity',back,[
   button('Ayuda de Huawei',()=>helpCenter.contextual('salud'),'CircleHelp')
  ]);
  const body=viewTemplates.hook(root,'body');viewTemplates.hook(root,'header').replaceWith(head);host.replaceChildren(root);
  let span=14,view='records',syncMessage='',syncing=false,request=0;
  function select(day){if(validDay(day)&&day<=today()){selected=day;draw();}}
  const detail=id=>()=>{selected=today();location.hash='/huawei/'+id;};
  async function draw(){
   const ticket=++request,rows=await store.readAll();if(!root.isConnected||ticket!==request)return;
   body.replaceChildren();
   if(section){
    const controls=viewTemplates.fragment('huawei-detail-controls'),filters=viewTemplates.hook(controls,'filters');
    viewTemplates.hook(controls,'dates').replaceWith(dateNavigator('Fecha final',selected,today(),select));
    const period=field(filters,'Periodo','select',span,[7,14,30,90].map(n=>[n,n+' días']));
    viewTemplates.hook(controls,'period').replaceWith(period.closest('.cut-field'));
    period.onchange=()=>{span=Number(period.value);draw();};
    viewTemplates.hook(controls,'record').replaceWith(iconAction('Registrar',()=>edit([section],selected,draw),'SquarePen'));
    const goalSlot=viewTemplates.hook(controls,'goal');
    if(section==='steps')goalSlot.replaceWith(iconAction('Meta',()=>goalEditor(data.goal(rows),draw),'Target'));else goalSlot.remove();
    viewTemplates.hook(controls,'segments').replaceWith(segments('Vistas de '+names[section],[['records','Tabla'],['stats','Estadísticas']],view,id=>{if(id!==view){view=id;draw();}}));body.append(controls);
    const readings=periodRows(rows,section,selected,span);
    if(view==='stats')stats(body,readings,section,data.goal(rows),rows,draw);else table(body,readings,section,draw);
    return;
   }
   const day=today(),intro=viewTemplates.clone('huawei-overview'),hook=name=>viewTemplates.hook(intro,name);
   const date=hook('date');date.textContent=displayDay(day);date.dateTime=day;
   hook('title').replaceWith(components.sectionTitle('Resumen de hoy','CalendarDays'));
   hook('register').replaceWith(iconAction('Registro diario',()=>edit(['steps','heart','stress'],shift(today(),-1),draw),'ClipboardList'));
   hook('export').replaceWith(iconAction('Exportar datos',run(root,()=>tabularExport.huawei(rows)),'Download'));body.append(intro);

   const steps=measured(rows,'steps',day),goal=data.goal(rows);
   const stepsFacts=[['De hoy',show(steps.value,'pasos')]];
   if(goal!==null)stepsFacts.push(['Meta diaria',show(goal,'pasos')]);
   const stepActions=reading(body,'steps',stepsFacts);
   stepActions.append(iconAction('Registrar pasos',()=>edit(['steps'],day,draw,{fixedDate:true,quick:true}),'SquarePen'),
    iconAction('Histórico de pasos',detail('steps'),'ChartLine'));

   const night=sleepData.nights(rows).find(row=>row.day<=day),meta=sleepData.meta(rows);
   const sleepFacts=[[night?'Noche del '+displayDay(night.day):'Última noche',sleepData.duration(night?.minutes)]];
   if(Number.isFinite(night?.score))sleepFacts.push(['Puntuación',show(night.score,'/ 100')]);
   const sleepActions=reading(body,'sleep',sleepFacts),status=viewTemplates.clone('huawei-sync-status');
   const sync=iconAction('Sincronizar sueño',async()=>{
    if(syncing)return;
    syncing=true;sync.disabled=true;status.textContent='Leyendo hoja…';
    try{
     const result=await sleepScreen.syncData();
     syncMessage=result.added+' nuevas · '+result.updated+' actualizadas'+
      (result.skipped||result.duplicates?' · '+result.skipped+' inválidas · '+result.duplicates+' duplicadas':'');
    }catch(error){syncMessage=error.message;}
    finally{syncing=false;await draw();}
   },'RefreshCw');
   sync.disabled=syncing;
   sleepActions.append(sync,iconAction('Sleep Log',()=>sleepScreen.open(night?.day||day,'records'),'Moon'));
   const last=meta.syncedAt?'Sincronizado el '+new Intl.DateTimeFormat('es-MX',{
    dateStyle:'short',timeStyle:'short',timeZone:'America/Mexico_City'
   }).format(new Date(meta.syncedAt)):'';
   status.textContent=[last,syncMessage].filter(Boolean).join(' · ');
   sleepActions.after(status);

   const stress=measured(rows,'stress',day),stressFacts=[['Promedio de hoy',show(stress.value,'/ 100')]];
   if(Number.isFinite(stress.min)||Number.isFinite(stress.max))stressFacts.push(['Rango',show(stress.min)+' – '+show(stress.max)]);
   const stressActions=reading(body,'stress',stressFacts);
   stressActions.append(iconAction('Registrar estrés',()=>edit(['stress'],day,draw,{fixedDate:true,quick:true}),'SquarePen'),
    iconAction('Histórico de estrés',detail('stress'),'ChartLine'));

   const heart=measured(rows,'heart',day);
   const heartActions=reading(body,'heart',[['Reposo de hoy',show(heart.rest,'ppm')]]);
   heartActions.append(iconAction('Registrar frecuencia',()=>edit(['heart'],day,draw),'SquarePen'),
    iconAction('Histórico de frecuencia cardíaca',detail('heart'),'ChartLine'));
  }
  await draw();
 }
 return {isRoute,open,back,mount};
})();
