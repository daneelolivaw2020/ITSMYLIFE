'use strict';

window.dailyModules=(()=>{
 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
 const button=(label,glyph,action,cls='')=>{const b=n('button',cls);b.type='button';b.setAttribute('aria-label',label);if(glyph)b.append(icon(glyph));else b.textContent=label;b.onclick=action;return b;};
 const error=(host,e)=>{let status=host.querySelector('.daily-error');if(!status){status=n('p','daily-error');status.setAttribute('role','alert');host.append(status);}status.textContent=e.message;};
 let catalog,home=null,day=null,onDay=null,drawId=0,historyView=null;
 const selectedDay=()=>day||dailyEngine.today();
 const go=path=>{location.hash='/daily/'+path;};
 const goalText=d=>d.goal===null?'—':d.type==='boolean'?(d.goal?'Sí':'No'):({'<=':'≤','>=':'≥','=':'='}[d.operator]||d.operator)+d.goal;
 const field=(...args)=>cutUI.field(...args);
 function dateControl(host,value,callback){const input=field(host,'Fecha','date',value);input.max=dailyEngine.today();input.onchange=()=>{if(dayGemRecords.validDay(input.value)&&input.value<=dailyEngine.today())callback(input.value);else error(host,new Error('Elige hoy o una fecha anterior'));};return input;}
 function chooseDate(){
   const form=cutUI.dialog('Elegir fecha',{glyph:'CalendarDays'}),bar=n('div','ui-date-picker');
   const input=dateControl(bar,selectedDay(),()=>{sync();});
   const prev=button('Día anterior','ChevronLeft',()=>step(-1)),next=button('Día siguiente','ChevronRight',()=>step(1));
   function sync(){next.disabled=!input.value||input.value>=cutData.today();}
   function step(offset){input.value=cutData.shift(input.value||cutData.today(),offset);sync();}
   input.required=true;bar.prepend(prev);bar.append(next);form.append(bar);
   const today=button('Hoy',null,()=>{input.value=cutData.today();sync();},'ui-more');form.append(today);
   cutUI.submit(form,'Aceptar',()=>onDay(input.value));sync();
 }
 function header(host,title,back){const bar=n('div','daily-page-header journal-header');bar.append(button('Volver','ArrowLeft',back),icon('ChartLine'),n('h1','',title),cutUI.button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));host.append(bar);}
 function chart(host,result){
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 390 160');svg.classList.add('daily-history-chart');svg.setAttribute('role','img');svg.setAttribute('aria-label','Valores diarios; huecos indican días sin registro');
   const values=result.rows.filter(r=>r.recorded&&Number.isFinite(Number(r.value))).map(r=>Number(r.value)),goal=result.definition.goal;if(goal!==null)values.push(Number(goal));const min=Math.min(0,...values),max=Math.max(1,...values),y=value=>140-(value-min)/(max-min)*120,x=index=>20+index/Math.max(1,result.rows.length-1)*350;
   const element=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));svg.append(e);return e;};
   if(goal!==null)element('line',{x1:20,x2:370,y1:y(Number(goal)),y2:y(Number(goal)),stroke:'var(--color-muted-dark)','stroke-dasharray':'4 3','stroke-width':1});
   for(let i=0;i<result.rows.length;i++){const row=result.rows[i];if(!row.recorded||!Number.isFinite(Number(row.value)))continue;const value=Number(row.value);if(i>0&&result.rows[i-1].recorded&&Number.isFinite(Number(result.rows[i-1].value)))element('line',{x1:x(i-1),x2:x(i),y1:y(Number(result.rows[i-1].value)),y2:y(value),stroke:'var(--color-chart)','stroke-width':2});const point=element('circle',{cx:x(i),cy:y(value),r:3,fill:'var(--color-chart)'}),title=document.createElementNS(ns,'title');title.textContent=row.day+': '+String(row.value);point.append(title);}
   for(const value of [min,max]){const t=element('text',{x:2,y:y(value),fill:'var(--color-muted-dark)','font-size':'var(--font-size-10)'});t.textContent=String(value);}host.append(svg);
 }
 function analysisOrigin(){const query=new URLSearchParams(location.hash.split('?')[1]||''),from=query.get('from')||'',path=from.split('?')[0];if(/^#\/log\/(expenses|food-log)$/.test(path))return from;const match=path.match(/^#\/board\/(R0[1-5])\/(\d{2})$/);return match&&catalog.categories.some(c=>c.id===match[2]&&c.realm===match[1])?from:null;}
 async function history(host,id){
   const query=new URLSearchParams(location.hash.split('?')[1]||''),returnTo=analysisOrigin();
   let end=query.get('end')||selectedDay(),start=query.get('start')||new Date(Date.parse(end)-13*86400000).toISOString().slice(0,10),revision=0;
   if(!dayGemRecords.validDay(start)||!dayGemRecords.validDay(end)||start>end||end>dailyEngine.today()||Date.parse(end)-Date.parse(start)>366*86400000)throw new Error('Periodo del enlace no válido');
   const render=async()=>{const version=++revision;host.replaceChildren();header(host,'Historial del tracker',()=>{if(returnTo)location.hash=returnTo;else location.hash='/';});const controls=n('div','daily-form'),from=field(controls,'Desde','date',start),to=field(controls,'Hasta','date',end),apply=button('Consultar periodo',null,async()=>{start=from.value;end=to.value;try{await render();}catch(e){error(host,e);}});controls.append(apply);host.append(controls);
     const result=await dailyEngine.history(id,start,end);
     if(!host.isConnected||version!==revision)return;
     const definition=result.definition,s=result.stats;
     const comparable=['number','boolean'].includes(definition.type)&&!definition.mixedUnits;
     const goalLine=comparable&&!definition.historicalGoal&&definition.goal!==null;
     const section=n('h2','daily-explanation',definition.name);section.prepend(icon('ChartLine'));host.append(section);
     if(goalLine)host.append(n('p','daily-explanation','Meta: '+goalText(definition)+(definition.unit?' '+definition.unit:'')+' · línea discontinua'));
     if(definition.mixedUnits)host.append(n('p','daily-explanation','Las unidades cambian durante el periodo. Consulta cada registro.'));
     else if(definition.historicalGoal)host.append(n('p','daily-explanation','Las metas se muestran según la configuración de cada fecha.'));
     if(comparable)chart(host,{...result,definition:{...definition,goal:goalLine?definition.goal:null}});
     const stats=n('div','daily-history-stats');
     const summary=[['Días registrados',s.recordedDays+'/'+s.periodDays],['Sin registro',s.missingDays]];
     if(definition.type==='number'&&!definition.mixedUnits)summary.push(['Total del periodo',s.total??'—'],['Promedio por día registrado',s.average===null?'—':Number(s.average.toFixed(4))]);
     if(s.goalDays!==null)summary.push(['Días con meta alcanzada',s.goalDays],['Cumplimiento en días evaluados',s.goalPercent.toFixed(1)+'%']);
     if(definition.type==='boolean')summary.push(['Sí sobre días registrados',s.yesPercent===null?'—':s.yesPercent.toFixed(1)+'%']);
     for(const [label,value] of summary)stats.append(n('p','',label+' · '+value));
     host.append(stats);
     const table=n('table','daily-history-table'),thead=n('thead',''),heading=n('tr','');
     for(const label of ['Fecha','Registro','Nota'])heading.append(n('th','',label));
     thead.append(heading);table.append(thead);const body=n('tbody','');
     for(const row of [...result.rows].reverse()){
       const tr=n('tr',''),date=n('td','');
       const openDay=button(row.day,null,async()=>{try{await onDay(row.day);location.hash='/';}catch(e){error(host,e);}});
       openDay.disabled=row.day>dailyEngine.today();date.append(openDay);
       const value=!row.recorded?'Sin registro':typeof row.value==='boolean'?(row.value?'Sí':'No'):
         row.events?.length?row.events.join(' · '):String(row.value)+(typeof row.value==='number'&&row.unit?' '+row.unit:'');
       const evaluated=row.goalReached===null?'':row.goalReached?' · cumple':' · no cumple';
       tr.append(date,n('td','',value+evaluated),n('td','',row.note));body.append(tr);
     }
     table.append(body);host.append(table);
   };historyView={host,refresh:render};await render();
 }

 async function drawHome(){
  const host=home,token=++drawId,plan=await scoreEngine.plan(selectedDay());if(!host?.isConnected||token!==drawId)return;
  const details=n('details','cut-section daily-plan-block'),total=plan.rows.length,done=plan.rows.filter(r=>r.done).length;
  components.homeDisclosure(details,'objectives');
  components.disclosure(details,{title:'Objectives',glyph:'Target',color:'var(--color-accent)',done,total,
    settings:()=>{location.hash='#/forge/objectives?from=home';},
    help:()=>dailyPlanUI.help(plan)});
  const active=document.activeElement?.getAttribute('aria-label');
  dailyPlanUI.renderRows(details,plan,catalog);host.replaceChildren(details);
  if(active)[...host.querySelectorAll('[aria-label]')].find(el=>el.getAttribute('aria-label')===active)?.focus({preventScroll:true});
 }
 async function mountHome(host,configuration,{day:date,onDay:callback}){
  historyView=null;catalog=configuration;day=date;onDay=callback;home=n('section','daily-modules');host.append(home);await drawHome();
 }
 async function mountPage(host,configuration,{day:date,onDay:callback}){
  catalog=configuration;day=date;onDay=callback;home=null;
  const root=n('section','daily-page');host.replaceChildren(root);
  const parts=location.hash.split('?')[0].split('/');
  try{if(parts[2]==='history')await history(root,decodeURIComponent(parts[3]||''));else location.hash='/forge/trackers';}catch(e){error(root,e);}
 }
 function back(){

  if(location.hash.startsWith('#/daily/')){location.hash=analysisOrigin()||'/';return true;}
  return false;
 }

 window.addEventListener('gamify-daily-changed',()=>{if(home?.isConnected)drawHome().catch(e=>error(home,e));else if(historyView?.host.isConnected)historyView.refresh().catch(e=>error(historyView.host,e));});
 return {mountHome,mountPage,chooseDate,back,isRoute:()=>location.hash.startsWith('#/daily/')};
})();
