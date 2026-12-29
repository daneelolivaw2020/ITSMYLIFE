'use strict';

window.dailyModules=(()=>{
 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
 const button=(label,glyph,action,cls='')=>{const b=viewTemplates.node("daily-modules-button-b", { className: cls });b.setAttribute('aria-label',label);if(glyph)viewTemplates.place(b, "daily-modules-button-b-append", "append", icon(glyph));else b.textContent=label;b.onclick=action;return b;};
 const error=(host,e)=>{let status=host.querySelector('.daily-error');if(!status){status=viewTemplates.node("daily-modules-error-status");status.setAttribute('role','alert');host.append(status);}status.textContent=e.message;};
 let catalog,home=null,day=null,onDay=null,drawId=0,historyView=null;
 const selectedDay=()=>day||dailyEngine.today();
 const go=path=>{location.hash='/daily/'+path;};
 const goalText=d=>d.goal===null?'—':d.type==='boolean'?(d.goal?'Sí':'No'):({'<=':'≤','>=':'≥','=':'='}[d.operator]||d.operator)+d.goal;
 const field=(...args)=>cutUI.field(...args);
 function dateControl(host,value,callback){const input=field(host,'Fecha','date',value);input.max=dailyEngine.today();input.onchange=()=>{if(dayGemRecords.validDay(input.value)&&input.value<=dailyEngine.today())callback(input.value);else error(host,new Error('Elige hoy o una fecha anterior'));};return input;}
 function chooseDate(){
   const form=cutUI.dialog('Elegir fecha',{glyph:'CalendarDays'}),bar=viewTemplates.node("daily-modules-choose-date-bar");
   const input=dateControl(bar,selectedDay(),()=>{sync();});
   const prev=button('Día anterior','ChevronLeft',()=>step(-1)),next=button('Día siguiente','ChevronRight',()=>step(1));
   function sync(){next.disabled=!input.value||input.value>=cutData.today();}
   function step(offset){input.value=cutData.shift(input.value||cutData.today(),offset);sync();}
   input.required=true;viewTemplates.place(bar, "daily-modules-choose-date-bar-prepend", "prepend", prev);viewTemplates.place(bar, "daily-modules-choose-date-bar-append", "append", next);viewTemplates.place(form, "daily-modules-choose-date-content-append", "append", bar);
   const today=button('Hoy',null,()=>{input.value=cutData.today();sync();},'ui-more');form.append(today);
   cutUI.submit(form,'Aceptar',()=>onDay(input.value));sync();
 }
 function header(host,title,back){const bar=viewTemplates.node("daily-modules-header-bar");viewTemplates.place(bar, "daily-modules-header-bar-append", "append", button('Volver','ArrowLeft',back),icon('ChartLine'),viewTemplates.node("daily-modules-header-h1", { text: title }),cutUI.button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));viewTemplates.place(host, "daily-modules-header-content-append", "append", bar);}
 function chart(host,result){
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 390 160');svg.classList.add('daily-history-chart');svg.setAttribute('role','img');svg.setAttribute('aria-label','Valores diarios; huecos indican días sin registro');
   const values=result.rows.filter(r=>r.recorded&&Number.isFinite(Number(r.value))).map(r=>Number(r.value)),goal=result.definition.goal;if(goal!==null)values.push(Number(goal));const min=Math.min(0,...values),max=Math.max(1,...values),y=value=>140-(value-min)/(max-min)*120,x=index=>20+index/Math.max(1,result.rows.length-1)*350;
   const element=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));svg.append(e);return e;};
   if(goal!==null)element('line',{x1:20,x2:370,y1:y(Number(goal)),y2:y(Number(goal)),stroke:'var(--color-muted-dark)','stroke-dasharray':'4 3','stroke-width':1});
   for(let i=0;i<result.rows.length;i++){const row=result.rows[i];if(!row.recorded||!Number.isFinite(Number(row.value)))continue;const value=Number(row.value);if(i>0&&result.rows[i-1].recorded&&Number.isFinite(Number(result.rows[i-1].value)))element('line',{x1:x(i-1),x2:x(i),y1:y(Number(result.rows[i-1].value)),y2:y(value),stroke:'var(--color-chart)','stroke-width':2});const point=element('circle',{cx:x(i),cy:y(value),r:3,fill:'var(--color-chart)'}),title=document.createElementNS(ns,'title');title.textContent=row.day+': '+String(row.value);point.append(title);}
   for(const value of [min,max]){const t=element('text',{x:2,y:y(value),fill:'var(--color-muted-dark)','font-size':'var(--text-micro)'});t.textContent=String(value);}host.append(svg);
 }
 function analysisOrigin(){const query=new URLSearchParams(location.hash.split('?')[1]||''),from=query.get('from')||'',path=from.split('?')[0];if(/^#\/log\/(expenses|food-log)$/.test(path))return from;const match=path.match(/^#\/board\/(R0[1-5])\/(\d{2})$/);return match&&catalog.categories.some(c=>c.id===match[2]&&c.realm===match[1])?from:null;}
 async function history(host,id){
   const query=new URLSearchParams(location.hash.split('?')[1]||''),returnTo=analysisOrigin();
   let end=query.get('end')||selectedDay(),start=query.get('start')||new Date(Date.parse(end)-13*86400000).toISOString().slice(0,10),revision=0;
   if(!dayGemRecords.validDay(start)||!dayGemRecords.validDay(end)||start>end||end>dailyEngine.today()||Date.parse(end)-Date.parse(start)>366*86400000)throw new Error('Periodo del enlace no válido');
   const render=async()=>{const version=++revision;host.replaceChildren();header(host,'Historial del tracker',()=>{if(returnTo)location.hash=returnTo;else location.hash='/';});const controls=viewTemplates.node("daily-modules-render-controls"),from=field(controls,'Desde','date',start),to=field(controls,'Hasta','date',end),apply=button('Consultar periodo',null,async()=>{start=from.value;end=to.value;try{await render();}catch(e){error(host,e);}});viewTemplates.place(controls, "daily-modules-render-controls-append", "append", apply);viewTemplates.place(host, "daily-modules-render-content-append", "append", controls);
     const result=await dailyEngine.history(id,start,end);
     if(!host.isConnected||version!==revision)return;
     const definition=result.definition,s=result.stats;
     const comparable=['number','boolean'].includes(definition.type)&&!definition.mixedUnits;
     const goalLine=comparable&&!definition.historicalGoal&&definition.goal!==null;
     const section=viewTemplates.node("daily-modules-render-section", { text: definition.name });viewTemplates.place(section, "daily-modules-render-section-prepend", "prepend", icon('ChartLine'));viewTemplates.place(host, "daily-modules-render-content-append-2", "append", section);
     if(goalLine)viewTemplates.place(host, "daily-modules-render-content-append-3", "append", viewTemplates.node("daily-modules-render-daily-explanation", { text: 'Meta: '+goalText(definition)+(definition.unit?' '+definition.unit:'')+' · línea discontinua' }));
     if(definition.mixedUnits)viewTemplates.place(host, "daily-modules-render-content-append-4", "append", viewTemplates.node("daily-modules-render-daily-explanation-2"));
     else if(definition.historicalGoal)viewTemplates.place(host, "daily-modules-render-content-append-5", "append", viewTemplates.node("daily-modules-render-daily-explanation-3"));
     if(comparable)chart(host,{...result,definition:{...definition,goal:goalLine?definition.goal:null}});
     const stats=viewTemplates.node("daily-modules-render-stats");
     const summary=[['Días registrados',s.recordedDays+'/'+s.periodDays],['Sin registro',s.missingDays]];
     if(definition.type==='number'&&!definition.mixedUnits)summary.push(['Total del periodo',s.total??'—'],['Promedio por día registrado',s.average===null?'—':Number(s.average.toFixed(4))]);
     if(s.goalDays!==null)summary.push(['Días con meta alcanzada',s.goalDays],['Cumplimiento en días evaluados',s.goalPercent.toFixed(1)+'%']);
     if(definition.type==='boolean')summary.push(['Sí sobre días registrados',s.yesPercent===null?'—':s.yesPercent.toFixed(1)+'%']);
     for(const [label,value] of summary)viewTemplates.place(stats, "daily-modules-render-stats-append", "append", viewTemplates.node("daily-modules-render-p", { text: label+' · '+value }));
     viewTemplates.place(host, "daily-modules-render-content-append-6", "append", stats);
     const table=viewTemplates.node("daily-modules-render-table"),thead=viewTemplates.node("daily-modules-render-thead"),heading=viewTemplates.node("daily-modules-render-heading");
     for(const label of ['Fecha','Registro','Nota'])viewTemplates.place(heading, "daily-modules-render-heading-append", "append", viewTemplates.node("daily-modules-render-th", { text: label }));
     viewTemplates.place(thead, "daily-modules-render-thead-append", "append", heading);viewTemplates.place(table, "daily-modules-render-table-append", "append", thead);const body=viewTemplates.node("daily-modules-render-body");
     for(const row of [...result.rows].reverse()){
       const tr=viewTemplates.node("daily-modules-render-tr"),date=viewTemplates.node("daily-modules-render-date");
       const openDay=button(row.day,null,async()=>{try{await onDay(row.day);location.hash='/';}catch(e){error(host,e);}});
       openDay.disabled=row.day>dailyEngine.today();viewTemplates.place(date, "daily-modules-render-date-append", "append", openDay);
       const value=!row.recorded?'Sin registro':typeof row.value==='boolean'?(row.value?'Sí':'No'):
         row.events?.length?row.events.join(' · '):String(row.value)+(typeof row.value==='number'&&row.unit?' '+row.unit:'');
       const evaluated=row.goalReached===null?'':row.goalReached?' · cumple':' · no cumple';
       viewTemplates.place(tr, "daily-modules-render-tr-append", "append", date,viewTemplates.node("daily-modules-render-td", { text: value+evaluated }),viewTemplates.node("daily-modules-render-td-2", { text: row.note }));viewTemplates.place(body, "daily-modules-render-body-append", "append", tr);
     }
     viewTemplates.place(table, "daily-modules-render-table-append-2", "append", body);viewTemplates.place(host, "daily-modules-render-content-append-7", "append", table);
   };historyView={host,refresh:render};await render();
 }

 async function drawHome(){
  const host=home,token=++drawId,plan=await scoreEngine.plan(selectedDay());if(!host?.isConnected||token!==drawId)return;
  const details=viewTemplates.node("daily-modules-draw-home-details"),total=plan.rows.length,done=plan.rows.filter(r=>r.done).length;
  components.homeDisclosure(details,'objectives');
  components.disclosure(details,{title:'Objectives',glyph:'Target',color:'var(--color-accent)',done,total,
    settings:()=>{location.hash='#/forge/objectives?from=home';},
    help:()=>dailyPlanUI.help(plan)});
  const active=document.activeElement?.getAttribute('aria-label');
  dailyPlanUI.renderRows(details,plan,catalog);viewTemplates.place(host, "daily-modules-draw-home-content-replace-children", "replaceChildren", details);
  if(active)[...host.querySelectorAll('[aria-label]')].find(el=>el.getAttribute('aria-label')===active)?.focus({preventScroll:true});
 }
 async function mountHome(host,configuration,{day:date,onDay:callback}){
  historyView=null;catalog=configuration;day=date;onDay=callback;home=viewTemplates.node("daily-modules-mount-home-home");host.append(home);await drawHome();
 }
 async function mountPage(host,configuration,{day:date,onDay:callback}){
  catalog=configuration;day=date;onDay=callback;home=null;
  const root=viewTemplates.node("daily-modules-mount-page-root");viewTemplates.place(host, "daily-modules-mount-page-content-replace-children", "replaceChildren", root);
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
